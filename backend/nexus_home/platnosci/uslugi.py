"""Operacje sprzedaży: zakup planu, portal rozliczeniowy, subskrypcja, faktury i kupony.

Cała arytmetyka cen dzieje się tutaj – klient przekazuje wyłącznie kod planu i okres
rozliczeniowy, a identyfikator ceny Stripe bierze się z konfiguracji środowiska.
"""

from __future__ import annotations

import logging
import uuid
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from nexus.api.auth import DEFAULT_USERNAME, GOSC_DOMENA, USERNAME_KEY
from nexus.config import get_settings
from nexus.db import ADMIN_OWNER, Database, Setting, utcnow
from nexus.models.portal import PortalUser
from nexus.platnosci.grupy import plan_grupy_czlonka
from nexus.platnosci.klient import CZAS_ODPOWIEDZI, BladStripe, KlientStripe
from nexus.platnosci.konfiguracja import OKRESY, AdresyPowrotu, UstawieniaPlatnosci
from nexus.platnosci.model import (
    STATUS_AKTYWNA,
    STATUS_ANULOWANA,
    STATUS_BRAK,
    STATUS_NIEPELNA,
    STATUS_PROBNA,
    STATUS_ZALEGLA,
    STATUSY_UPRAWNIAJACE,
    Faktura,
    Kupon,
    Subskrypcja,
)
from nexus.platnosci.plany import PLAN_DOMYSLNY, PlanKatalogu, do_kupienia, pozycja_katalogu
from nexus.platnosci.stany import (
    KOMUNIKATY_KUPONU,
    STATUSY_FAKTURY_DO_ZAPLATY,
    odmowa_doladowania_w_grupie,
    odmowa_zakupu_w_grupie,
    zapis_daty,
)

logger = logging.getLogger(__name__)

# Tryby rozpoczęcia zakupu: nowa sesja Checkout albo zmiana planu w portalu.
TRYB_CHECKOUT = "checkout"
TRYB_PORTAL = "portal"

# Stany subskrypcji Stripe przełożone na stany Nexusa.
STATUSY_STRIPE = {
    "trialing": STATUS_PROBNA,
    "active": STATUS_AKTYWNA,
    "past_due": STATUS_ZALEGLA,
    "unpaid": STATUS_ZALEGLA,
    "canceled": STATUS_ANULOWANA,
    "incomplete": STATUS_NIEPELNA,
    "incomplete_expired": STATUS_ANULOWANA,
    "paused": STATUS_ANULOWANA,
}


def czas(wartosc: Any) -> datetime | None:
    """Znacznik czasu Stripe (sekundy uniksowe) jako data ze strefą UTC."""
    if isinstance(wartosc, int | float) and wartosc > 0:
        return datetime.fromtimestamp(int(wartosc), UTC)
    return None


def _identyfikator(wartosc: Any) -> str:
    """Identyfikator obiektu Stripe podanego wprost albo rozwiniętego do słownika."""
    if isinstance(wartosc, str):
        return wartosc
    if isinstance(wartosc, dict):
        return str(wartosc.get("id", ""))
    return ""


def _pozycja_subskrypcji(dane: dict[str, Any]) -> str:
    """Identyfikator pierwszej pozycji subskrypcji (Stripe wymaga go przy zmianie planu)."""
    pozycje = (dane.get("items") or {}).get("data") or []
    return _identyfikator(pozycje[0]) if pozycje else ""


async def nazwa_uzytkownika(database: Database) -> str:
    """Login właściciela instalacji – klucz subskrypcji w bazie."""
    async with database.session() as session:
        rekord = await session.get(Setting, USERNAME_KEY)
    return rekord.value if rekord else DEFAULT_USERNAME


async def subskrypcja_uzytkownika(database: Database, uzytkownik: str) -> Subskrypcja:
    """Zwraca subskrypcję użytkownika; przy pierwszym wywołaniu zakłada plan bezpłatny."""
    async with database.session() as session:
        rekord = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == uzytkownik))
        if rekord is None:
            rekord = Subskrypcja(uzytkownik=uzytkownik, plan_kod=PLAN_DOMYSLNY, status=STATUS_BRAK)
            session.add(rekord)
    return rekord


def _starsze_niz_zastosowane(rekord: Subskrypcja, kiedy: datetime | None) -> bool:
    """Czy zdarzenie jest starsze od ostatnio zastosowanego zdarzenia subskrypcji.

    Stripe nie gwarantuje kolejności doręczeń, a ponowienie po błędzie przychodzi nawet
    godziny później — starszy obraz subskrypcji nie może wtedy nadpisać nowszego.
    """
    return kiedy is not None and rekord.zdarzenie_at is not None and kiedy < rekord.zdarzenie_at


async def _zmien_w_transakcji(
    database: Database, uzytkownik: str, zmiana: Callable[[Subskrypcja], bool]
) -> tuple[Subskrypcja, bool]:
    async with database.session() as session:
        rekord = await session.scalar(
            select(Subskrypcja).where(Subskrypcja.uzytkownik == uzytkownik).with_for_update()
        )
        if rekord is None:
            rekord = Subskrypcja(uzytkownik=uzytkownik, plan_kod=PLAN_DOMYSLNY, status=STATUS_BRAK)
            session.add(rekord)
            # Wartości domyślne kolumn (np. pusty okres) obiekt dostaje przy zapisie wiersza,
            # a ``zmiana`` może z nich korzystać.
            await session.flush()
        zastosowano = zmiana(rekord)
        if zastosowano:
            rekord.updated_at = utcnow()
    return rekord, zastosowano


async def zmien_rekord_subskrypcji(
    database: Database, uzytkownik: str, zmiana: Callable[[Subskrypcja], bool]
) -> tuple[Subskrypcja, bool]:
    """Zmienia subskrypcję konta w jednej transakcji: odczyt z blokadą wiersza, zapis zmienionych pól.

    ``SELECT … FOR UPDATE`` trzyma wiersz od odczytu do zatwierdzenia, więc równoległe zapisy tej
    samej subskrypcji (webhook i powrót z kasy, dwa webhooki) idą po kolei i każdy widzi stan
    zostawiony przez poprzedni. Odczyt w jednej sesji i zapis odłączonej kopii przez ``merge``
    w drugiej przywracałby pola, które między nimi zmienił inny zapis.

    ``zmiana`` dostaje obiekt związany z sesją, więc UPDATE obejmuje tylko pola, które zmieniła,
    i zwraca, czy coś zastosowała — wtedy przesuwa się też ``updated_at``. To zwykła funkcja:
    pod blokadą nie ma wywołań Stripe. Na SQLite ``FOR UPDATE`` nie ma skutku (zapisy idą tam
    kolejno), zapis tylko zmienionych pól — tak.

    Brakujący wiersz zakłada. Gdy w tej samej chwili założył go równoległy zapis, pierwsza próba
    kończy się naruszeniem unikalności, a druga blokuje wiersz już istniejący.
    """
    try:
        return await _zmien_w_transakcji(database, uzytkownik, zmiana)
    except IntegrityError:
        return await _zmien_w_transakcji(database, uzytkownik, zmiana)


async def dane_nabywcy(database: Database, uzytkownik: str) -> tuple[str, str] | None:
    """Adres e-mail i nazwa nabywcy z konta portalu; nazwą jest firma, a bez niej nazwa konta.

    ``None`` znaczy, że konto nie ma danych nabywcy: właściciel instalacji (``ADMIN_OWNER``,
    bez rekordu w portalu), klucz niebędący identyfikatorem konta i konto próbne, którego
    adres jest techniczny i nie odbiera poczty.
    """
    try:
        konto = uuid.UUID(uzytkownik)
    except ValueError:
        return None
    if konto == ADMIN_OWNER:
        return None
    async with database.session() as session:
        rekord = await session.get(PortalUser, konto)
    if rekord is None or rekord.email.strip().lower().endswith(f"@{GOSC_DOMENA}"):
        return None
    return rekord.email.strip(), rekord.company.strip() or rekord.name.strip()


async def uzupelnij_klienta(
    database: Database, klient: KlientStripe, uzytkownik: str, identyfikator: str
) -> None:
    """Dopisuje klientowi Stripe brakujący adres i nazwę konta, niczego nie nadpisując.

    Adres trafia tylko do klienta bez adresu, więc zmieniony w portalu rozliczeniowym zostaje.
    Nazwa zastępuje pustą albo klucz konta, który wpisywała tu wcześniejsza wersja. Błąd
    Stripe nie zatrzymuje zakupu: uzupełnienie danych nie jest warunkiem płatności.
    """
    if not identyfikator:
        return
    nabywca = await dane_nabywcy(database, uzytkownik)
    if nabywca is None:
        return
    email, nazwa = nabywca
    try:
        obecny = await klient.pobierz_klienta(identyfikator)
        if obecny.get("deleted"):
            return
        nowy_email = "" if str(obecny.get("email") or "").strip() else email
        nowa_nazwa = nazwa if str(obecny.get("name") or "").strip() in ("", uzytkownik) else ""
        if nowy_email or nowa_nazwa:
            await klient.aktualizuj_klienta(identyfikator, nowy_email, nowa_nazwa)
    except BladStripe:
        logger.warning("Nie uzupełniono adresu i nazwy klienta Stripe %s; zakup trwa dalej.", identyfikator)


async def zapewnij_klienta(database: Database, klient: KlientStripe, uzytkownik: str) -> Subskrypcja:
    """Zapewnia istnienie klienta Stripe powiązanego z użytkownikiem, z adresem i nazwą konta.

    Klient założony wcześniej dostaje brakujące dane przy następnym zakupie. Konto bez danych
    nabywcy (``dane_nabywcy``) zakłada klienta jak dotąd: bez adresu, z kluczem konta jako nazwą.
    """
    rekord = await subskrypcja_uzytkownika(database, uzytkownik)
    if rekord.stripe_customer_id:
        await uzupelnij_klienta(database, klient, uzytkownik, rekord.stripe_customer_id)
        return rekord
    nabywca = await dane_nabywcy(database, uzytkownik)
    email, nazwa = nabywca if nabywca is not None else ("", uzytkownik)
    utworzony = await klient.utworz_klienta(email, nazwa, {"uzytkownik": uzytkownik})
    identyfikator = _identyfikator(utworzony)
    if not identyfikator:
        raise BladStripe("Stripe nie zwrócił identyfikatora klienta.")

    def powiaz(biezacy: Subskrypcja) -> bool:
        # Klient zapisany w tej samej chwili przez równoległy zakup zostaje: obie kasy
        # prowadzą wtedy do tego samego klienta Stripe, a nowo założony nie jest używany.
        if biezacy.stripe_customer_id:
            return False
        biezacy.stripe_customer_id = identyfikator
        return True

    rekord, _ = await zmien_rekord_subskrypcji(database, uzytkownik, powiaz)
    return rekord


def _rabat_kodu(kod_promocyjny: dict[str, Any]) -> dict[str, Any]:
    """Kupon kodu promocyjnego: ``coupon`` (API do 2025-08-27) albo ``promotion.coupon``
    (od 2025-09-30.clover). Sam identyfikator zamiast obiektu daje słownik z ``id``."""
    rabat = kod_promocyjny.get("coupon") or (kod_promocyjny.get("promotion") or {}).get("coupon")
    if isinstance(rabat, dict):
        return rabat
    return {"id": rabat} if isinstance(rabat, str) and rabat else {}


def powod_odrzucenia_kuponu(kod_promocyjny: dict[str, Any], teraz: datetime | None = None) -> str:
    """Powód, dla którego kodu rabatowego nie można użyć (pusty = kod jest ważny)."""
    rabat = _rabat_kodu(kod_promocyjny)
    if not kod_promocyjny.get("active", True) or not rabat.get("valid", True):
        return "nieaktywny"
    wygasa = czas(kod_promocyjny.get("expires_at"))
    if wygasa is not None and wygasa < (teraz or utcnow()):
        return "wygasl"
    limit = kod_promocyjny.get("max_redemptions")
    if isinstance(limit, int) and limit > 0 and int(kod_promocyjny.get("times_redeemed") or 0) >= limit:
        return "wyczerpany"
    return ""


async def sprawdz_kupon(database: Database, klient: KlientStripe, kod: str) -> Kupon:
    """Sprawdza kod rabatowy w Stripe i zapisuje jego opis w bazie."""
    kod = kod.strip()
    if not kod:
        raise BladStripe("Podaj kod rabatowy albo kup plan bez kodu.", 400)
    znaleziony = await klient.znajdz_kod_promocyjny(kod)
    if not znaleziony:
        raise BladStripe(KOMUNIKATY_KUPONU["nieznany"], 400)
    powod = powod_odrzucenia_kuponu(znaleziony)
    if powod:
        wygasa = zapis_daty(czas(znaleziony.get("expires_at")))
        koniec = f" Kod był ważny do {wygasa}." if powod == "wygasl" and wygasa else ""
        raise BladStripe(f"{KOMUNIKATY_KUPONU[powod]}{koniec}", 400)
    rabat = _rabat_kodu(znaleziony)
    procent = rabat.get("percent_off") or 0
    kwota = rabat.get("amount_off") or 0
    async with database.session() as session:
        rekord = await session.scalar(select(Kupon).where(Kupon.kod == kod))
        if rekord is None:
            rekord = Kupon(kod=kod)
            session.add(rekord)
        rekord.stripe_promotion_id = _identyfikator(znaleziony)
        rekord.stripe_coupon_id = _identyfikator(rabat)
        rekord.rabat_procent = int(procent)
        rekord.rabat_gr = int(kwota)
        rekord.waluta = str(rabat.get("currency") or "pln")[:3]
        rekord.opis = str(rabat.get("name") or "")[:200]
        rekord.aktywny = bool(znaleziony.get("active", True))
        rekord.wygasa_at = czas(znaleziony.get("expires_at"))
        rekord.sprawdzony_at = utcnow()
    return rekord


@dataclass(frozen=True)
class Zakup:
    """Wynik rozpoczęcia zakupu: adres do przejścia i tryb, w jakim się to dzieje."""

    adres: str
    tryb: str
    plan: str
    okres: str


def przeplyw_zmiany_planu(
    subskrypcja: str, pozycja: str, cena: str, adresy: AdresyPowrotu, promocja: str = ""
) -> dict[str, Any]:
    """Przepływ portalu z wybranym planem: Stripe pokazuje od razu potwierdzenie zmiany.

    Bez pozycji i ceny portal otwierałby ogólną listę planów z panelu Stripe, więc wybór
    z cennika Nexusa trzeba by powtórzyć. Kod rabatowy idzie tą samą drogą co w Checkoucie.
    """
    zmiana: dict[str, Any] = {
        "subscription": subskrypcja,
        "items": [{"id": pozycja, "price": cena, "quantity": 1}],
    }
    if promocja:
        zmiana["discounts"] = [{"promotion_code": promocja}]
    return {
        "type": "subscription_update_confirm",
        "subscription_update_confirm": zmiana,
        "after_completion": {"type": "redirect", "redirect": {"return_url": adresy.portal}},
    }


def przeplyw_rezygnacji(subskrypcja: str, adresy: AdresyPowrotu) -> dict[str, Any]:
    """Przepływ portalu rozliczeniowego otwarty od razu na rezygnacji z planu."""
    return {
        "type": "subscription_cancel",
        "subscription_cancel": {"subscription": subskrypcja},
        "after_completion": {"type": "redirect", "redirect": {"return_url": adresy.portal}},
    }


def ma_platna_subskrypcje(rekord: Subskrypcja) -> bool:
    """Czy konto ma opłaconą subskrypcję Stripe, którą można zmienić albo zakończyć."""
    return bool(rekord.stripe_subscription_id) and rekord.status in STATUSY_UPRAWNIAJACE


#: Plan rozliczany także za każdego użytkownika — kupujący sam ustala liczbę miejsc w kasie.
PLAN_ZA_UZYTKOWNIKA = "zespol"
MIEJSC_MIN = 2
MIEJSC_MAX = 20

#: Odpowiedź kasy na przejście z Grupą, dopóki zmiana w aplikacji (S52) jest wyłączona.
KOMUNIKAT_ZMIANA_GRUPY_WYLACZONA = (
    "Przejście na plan Grupa i z planu Grupa przygotujemy bez podwójnej opłaty — "
    "napisz do nas na support@danaco-nexus.pl."
)
#: To samo przejście przy włączonej zmianie w aplikacji: prowadzi przez podgląd kosztu.
KOMUNIKAT_ZMIANA_GRUPY_W_APLIKACJI = (
    "Zmianę na plan Grupa i z planu Grupa potwierdzasz w module Twój plan, po sprawdzeniu kosztu zmiany."
)
#: Rozliczenie zmiany planu w Stripe: proporcjonalne pozycje trafiają na najbliższą fakturę
#: (odnowienie). Faktura od razu (``always_invoice``) dałaby pełny przydział zakresu za samą
#: dopłatę, bo ``zdarzenia._faktura`` przydziela plan za każdą opłaconą fakturę subskrypcji.
ROZLICZENIE_ZMIANY = "create_prorations"
#: Jak długo podgląd kosztu zmiany jest ważny. Potem kwoty mogłyby się rozejść z fakturą,
#: bo rozliczenie liczy się od chwili podglądu (``proration_date``).
WAZNOSC_PODGLADU_S = 3600


@dataclass(frozen=True)
class ZgodyKasy:
    """Zgody i dane nabywcy zbierane w sesji kasy Stripe (S29, za przełącznikiem Z37)."""

    #: ``custom_text.terms_of_service_acceptance.message`` — akceptacja regulaminu z odsyłaczem.
    tekst_regulaminu: str


def parametry_kasy(zgody: ZgodyKasy) -> dict[str, Any]:
    """Pola sesji Checkout: akceptacja regulaminu w kasie, NIP i adres nabywcy zapisane u klienta.

    Klient Stripe istnieje przed kasą (``zapewnij_klienta``), więc nazwa firmy, NIP i adres
    z kasy trafiają do niego (``customer_update``) i stamtąd na tę i kolejne faktury. Stripe
    wymaga ``name=auto`` przy zbieraniu NIP od istniejącego klienta. Akceptacja regulaminu
    w kasie wymaga adresu regulaminu w ustawieniach konta Stripe (panel, dane publiczne).
    """
    return {
        "consent_collection": {"terms_of_service": "required"},
        "custom_text": {"terms_of_service_acceptance": {"message": zgody.tekst_regulaminu}},
        "tax_id_collection": {"enabled": True},
        "billing_address_collection": "required",
        "customer_update": {"name": "auto", "address": "auto"},
    }


def przejscie_grupy(biezacy_kod: str, docelowy: PlanKatalogu) -> bool:
    """Czy zmiana planu dotyczy planu Grupa: subskrypcja ma wtedy dwie pozycje (plan i miejsca)."""
    biezacy = pozycja_katalogu(biezacy_kod)
    return docelowy.oplata_za_miejsce or (biezacy is not None and biezacy.oplata_za_miejsce)


def _pozycje_zakupu(pozycja: PlanKatalogu, cena: str, cena_miejsca: str = "") -> list[dict[str, Any]]:
    """Pozycje kasy Stripe. Grupa to opłata za plan i osobno za każde miejsce (użytkownika).

    Według cennika Grupa kosztuje tyle co plan Pro plus 49 zł za każdego użytkownika,
    co najmniej dwóch. ``adjustable_quantity`` pozwala ustalić liczbę miejsc w kasie i zmienić
    ją później w portalu rozliczeniowym; liczbę zapisuje webhook z pozycji miejsc.
    """
    if not pozycja.oplata_za_miejsce:
        return [{"price": cena, "quantity": 1}]
    return [
        {"price": cena, "quantity": 1},
        {
            "price": cena_miejsca,
            "quantity": MIEJSC_MIN,
            "adjustable_quantity": {"enabled": True, "minimum": MIEJSC_MIN, "maximum": MIEJSC_MAX},
        },
    ]


def _faktura_subskrypcji(faktura: dict[str, Any]) -> bool:
    """Czy faktura Stripe pochodzi z subskrypcji (pole starego i nowego API)."""
    szczegoly = (faktura.get("parent") or {}).get("subscription_details") or {}
    return bool(faktura.get("subscription") or szczegoly.get("subscription"))


async def probny_wykorzystany(
    database: Database, rekord: Subskrypcja, klient: KlientStripe | None = None
) -> bool:
    """Czy konto albo jego klient Stripe miał już subskrypcję — okres próbny tylko raz (S26).

    Lokalnie: identyfikator subskrypcji Stripe, początek okresu, faktury konta albo zakres
    okresu próbnego w księdze. W Stripe (gdy podano ``klient``): faktury subskrypcji klienta —
    ten sam klient Stripe mógł kupować wcześniej, zanim rekord konta cokolwiek zapisał.
    """
    if rekord.stripe_subscription_id or rekord.okres_od is not None:
        return True
    async with database.session() as session:
        faktura = await session.scalar(
            select(Faktura.id).where(Faktura.uzytkownik == rekord.uzytkownik).limit(1)
        )
    if faktura is not None:
        return True
    try:
        konto: uuid.UUID | None = uuid.UUID(rekord.uzytkownik)
    except ValueError:
        konto = None
    if konto is not None:
        from nexus.platnosci import kredyty

        if await kredyty.mial_przydzial(database, konto, "okres-probny"):
            return True
    if klient is not None and rekord.stripe_customer_id:
        faktury = await klient.lista_faktur(rekord.stripe_customer_id, 10)
        return any(_faktura_subskrypcji(faktura_stripe) for faktura_stripe in faktury)
    return False


async def rozpocznij_zakup(
    database: Database,
    klient: KlientStripe,
    ustawienia: UstawieniaPlatnosci,
    adresy: AdresyPowrotu,
    uzytkownik: str,
    plan: str,
    okres: str,
    kupon: str = "",
    zgody_kasy: ZgodyKasy | None = None,
) -> Zakup:
    """Prowadzi do zakupu planu: nowa sesja Checkout albo zmiana planu w portalu.

    Członek opłaconej grupy nie kupuje ani nie zmienia planu (odmowa 409, zanim cokolwiek
    trafi do Stripe) — po wyjściu z grupy albo wygaśnięciu jej planu kupuje jak każdy.
    ``zgody_kasy`` (przełącznik Z37) dopisuje do sesji Checkout akceptację regulaminu, NIP
    i adres nabywcy; zmiana planu w portalu ich nie ma — to zmiana zawartej już umowy.
    """
    grupowy = await plan_grupy_czlonka(database, uzytkownik)
    if grupowy is not None:
        # Plan członka kupił założyciel dla całej grupy, a limity idą za nim, nie za planem
        # członka (``limity_uzytkownika``) — własny zakup byłby drugą opłatą za to samo.
        raise BladStripe(
            odmowa_zakupu_w_grupie(grupowy.subskrypcja, grupowy.grupa, grupowy.opis_zalozyciela), 409
        )
    if okres not in OKRESY:
        raise BladStripe("Nieznany okres rozliczeniowy. Wybierz rozliczenie miesięczne albo roczne.", 400)
    pozycja = pozycja_katalogu(plan)
    if pozycja is None:
        raise BladStripe("Nie znamy takiego planu. Wybierz plan z cennika.", 400)
    kwota = ustawienia.kwoty_groszy.get(f"{pozycja.kod}:{okres}", 0)
    if not do_kupienia(pozycja, okres, ustawienia, kwota):
        raise BladStripe(
            f"Plan {pozycja.nazwa} nie jest jeszcze w sprzedaży. Zostań przy planie Osobistym — "
            "damy znać, gdy ruszy sprzedaż.",
            409,
        )
    biezaca = await subskrypcja_uzytkownika(database, uzytkownik)
    zmiana_planu = ma_platna_subskrypcje(biezaca)
    if zmiana_planu and biezaca.plan_kod == pozycja.kod and biezaca.okres == okres:
        raise BladStripe(f"Plan {pozycja.nazwa} jest już aktywny na tym koncie.", 409)
    if zmiana_planu and przejscie_grupy(biezaca.plan_kod, pozycja):
        # Portal Stripe zmienia jedną pozycję subskrypcji, a Grupa ma dwie (plan i miejsca):
        # zmiana w portalu zostawiłaby opłatę za miejsca albo Grupę bez miejsc. Przy włączonej
        # zmianie w aplikacji (S52) idzie ona osobną drogą: podgląd kosztu i potwierdzenie.
        if ustawienia.zmiana_grupy:
            raise BladStripe(KOMUNIKAT_ZMIANA_GRUPY_W_APLIKACJI, 409)
        raise BladStripe(KOMUNIKAT_ZMIANA_GRUPY_WYLACZONA, 409)
    cena = ustawienia.cena_stripe(pozycja.kod, okres)
    promocja = ""
    if kupon.strip():
        promocja = (await sprawdz_kupon(database, klient, kupon)).stripe_promotion_id
    if zmiana_planu:
        # Druga sesja Checkout założyłaby drugą subskrypcję – zmiana planu idzie portalem.
        dane_subskrypcji = await klient.pobierz_subskrypcje(biezaca.stripe_subscription_id)
        element = _pozycja_subskrypcji(dane_subskrypcji)
        if not element:
            raise BladStripe(
                "Stripe nie podał pozycji bieżącej subskrypcji, więc nie można od razu "
                "potwierdzić zmiany planu. Spróbuj ponownie za chwilę.",
            )
        # Zmiana planu też jest zakupem: klient sprzed dopisywania adresu dostaje go i tutaj.
        await uzupelnij_klienta(database, klient, uzytkownik, biezaca.stripe_customer_id)
        adres = await otworz_portal(
            database,
            klient,
            adresy,
            uzytkownik,
            przeplyw_zmiany_planu(biezaca.stripe_subscription_id, element, cena, adresy, promocja),
        )
        return Zakup(adres, TRYB_PORTAL, pozycja.kod, okres)
    rekord = await zapewnij_klienta(database, klient, uzytkownik)
    dane: dict[str, Any] = {
        "mode": "subscription",
        "customer": rekord.stripe_customer_id,
        "client_reference_id": uzytkownik,
        "locale": "pl",
        "line_items": _pozycje_zakupu(pozycja, cena, ustawienia.cena_miejsca(okres)),
        "success_url": adresy.sukces,
        "cancel_url": adresy.anulowanie,
        "metadata": {"uzytkownik": uzytkownik, "plan": pozycja.kod, "okres": okres},
        "subscription_data": {"metadata": {"uzytkownik": uzytkownik, "plan": pozycja.kod, "okres": okres}},
    }
    # Okres próbny tylko raz na konto i klienta Stripe (NEXUS_PROBNY_JEDEN_RAZ): konto, które
    # miało już subskrypcję, kupuje od razu okres płatny.
    probny = pozycja.okres_probny_dni > 0 and not (
        get_settings().probny_jeden_raz and await probny_wykorzystany(database, rekord, klient)
    )
    if probny:
        # Karta jest podawana od razu, a po okresie próbnym subskrypcja przechodzi w płatną
        # bez dodatkowego kroku. Bez pobrania karty Stripe pozwoliłby skończyć okres próbny
        # bez płatności, a wtedy nie da się sprawdzić, czy rozliczenie działa.
        dane["subscription_data"]["trial_period_days"] = pozycja.okres_probny_dni
        dane["subscription_data"]["trial_settings"] = {
            "end_behavior": {"missing_payment_method": "cancel"}
        }
        dane["payment_method_collection"] = "always"
    if promocja:
        dane["discounts"] = [{"promotion_code": promocja}]
    else:
        dane["allow_promotion_codes"] = True
    if zgody_kasy is not None:
        dane.update(parametry_kasy(zgody_kasy))
    sesja = await klient.utworz_sesje_checkout(dane)
    adres = str(sesja.get("url") or "")
    if not adres:
        raise BladStripe("Stripe nie zwrócił adresu płatności. Spróbuj ponownie za chwilę.")
    return Zakup(adres, TRYB_CHECKOUT, pozycja.kod, okres)


# --- Zmiana planu z Grupą w aplikacji (S52) -------------------------------------------------
#
# Grupa ma w subskrypcji dwie pozycje (opłata za plan i miejsca), a portal Stripe zmienia tylko
# jedną — dlatego przejście Pro ↔ Grupa idzie przez API subskrypcji: najpierw podgląd kosztu
# (faktura, jaką wystawi Stripe), potem zmiana z tym samym ``proration_date``, więc faktura
# zgadza się z podglądem co do grosza. Stan subskrypcji i wiadomość „plan zmieniony” przynosi
# webhook, tak jak po zmianie w portalu rozliczeniowym.


@dataclass(frozen=True)
class ZmianaPlanu:
    """Zmiana subskrypcji z Grupą: plan docelowy i pozycje subskrypcji do wysłania do Stripe."""

    subskrypcja: str
    klient: str
    pozycja: PlanKatalogu
    okres: str
    miejsca: int
    pozycje: list[dict[str, Any]]
    #: Koniec bieżącego okresu — wtedy Stripe wystawi fakturę z rozliczeniem zmiany.
    okres_do: datetime | None
    #: Przejście z planu Grupa: grupa założyciela zostanie rozwiązana.
    z_grupy: bool


@dataclass(frozen=True)
class PodgladZmiany:
    """Koszt zmiany planu według podglądu faktury Stripe (kwoty w groszach)."""

    zmiana: ZmianaPlanu
    #: Chwila rozliczenia (``proration_date``) — ta sama wraca przy potwierdzeniu.
    znacznik: int
    #: Rozliczenie pozostałych dni okresu: dodatnie — dopłata, ujemne — zwrot na poczet faktury.
    kwota_zmiany_gr: int
    #: Opłata za kolejny okres w nowym planie.
    kwota_odnowienia_gr: int
    #: Cała najbliższa faktura (rozliczenie zmiany i kolejny okres).
    kwota_faktury_gr: int
    waluta: str


def pozycje_zmiany(
    dane_subskrypcji: dict[str, Any],
    ustawienia: UstawieniaPlatnosci,
    docelowy: PlanKatalogu,
    okres: str,
    miejsca: int,
) -> list[dict[str, Any]]:
    """Pozycje subskrypcji po zmianie: pozycja planu dostaje nową cenę, pozycja miejsc — nową
    liczbę osób, a przy wyjściu z Grupy znika. Nowa pozycja miejsc nie ma identyfikatora."""
    ceny_miejsc = ustawienia.ceny_miejsc()
    obecne = [pozycja or {} for pozycja in ((dane_subskrypcji.get("items") or {}).get("data")) or []]
    planu = next((p for p in obecne if _identyfikator(p.get("price")) not in ceny_miejsc), None)
    miejsc = next((p for p in obecne if _identyfikator(p.get("price")) in ceny_miejsc), None)
    if planu is None or not _identyfikator(planu):
        raise BladStripe(
            "Stripe nie podał pozycji planu w subskrypcji, więc nie można przygotować zmiany. "
            "Spróbuj ponownie za chwilę."
        )
    wynik: list[dict[str, Any]] = [
        {"id": _identyfikator(planu), "price": ustawienia.cena_stripe(docelowy.kod, okres), "quantity": 1}
    ]
    if docelowy.oplata_za_miejsce:
        pozycja_miejsc: dict[str, Any] = {"price": ustawienia.cena_miejsca(okres), "quantity": miejsca}
        if miejsc is not None:
            pozycja_miejsc = {"id": _identyfikator(miejsc), **pozycja_miejsc}
        wynik.append(pozycja_miejsc)
    elif miejsc is not None:
        wynik.append({"id": _identyfikator(miejsc), "deleted": True})
    return wynik


async def przygotuj_zmiane_grupy(
    database: Database,
    klient: KlientStripe,
    ustawienia: UstawieniaPlatnosci,
    uzytkownik: str,
    plan: str,
    okres: str,
    miejsca: int,
) -> ZmianaPlanu:
    """Sprawdza, czy konto może przejść na plan Grupa albo z niego, i układa pozycje zmiany."""
    if not ustawienia.zmiana_grupy:
        raise BladStripe(KOMUNIKAT_ZMIANA_GRUPY_WYLACZONA, 409)
    grupowy = await plan_grupy_czlonka(database, uzytkownik)
    if grupowy is not None:
        raise BladStripe(
            odmowa_zakupu_w_grupie(grupowy.subskrypcja, grupowy.grupa, grupowy.opis_zalozyciela), 409
        )
    if okres not in OKRESY:
        raise BladStripe("Nieznany okres rozliczeniowy. Wybierz rozliczenie miesięczne albo roczne.", 400)
    docelowy = pozycja_katalogu(plan)
    if docelowy is None:
        raise BladStripe("Nie znamy takiego planu. Wybierz plan z cennika.", 400)
    kwota = ustawienia.kwoty_groszy.get(f"{docelowy.kod}:{okres}", 0)
    if not do_kupienia(docelowy, okres, ustawienia, kwota):
        raise BladStripe(f"Plan {docelowy.nazwa} nie jest jeszcze w sprzedaży.", 409)
    biezaca = await subskrypcja_uzytkownika(database, uzytkownik)
    if not ma_platna_subskrypcje(biezaca):
        raise BladStripe("Na tym koncie nie ma opłaconego planu do zmiany. Wybierz plan w cenniku.", 409)
    if not przejscie_grupy(biezaca.plan_kod, docelowy):
        raise BladStripe("Tę zmianę planu potwierdzisz w rozliczeniach Stripe — wybierz plan w cenniku.", 409)
    if biezaca.plan_kod == docelowy.kod and biezaca.okres == okres:
        raise BladStripe(f"Plan {docelowy.nazwa} jest już aktywny na tym koncie.", 409)
    liczba = miejsca if docelowy.oplata_za_miejsce else 1
    if docelowy.oplata_za_miejsce and not MIEJSC_MIN <= liczba <= MIEJSC_MAX:
        raise BladStripe(f"Plan {docelowy.nazwa} obejmuje od {MIEJSC_MIN} do {MIEJSC_MAX} osób.", 400)
    dane = await klient.pobierz_subskrypcje(biezaca.stripe_subscription_id)
    biezacy = pozycja_katalogu(biezaca.plan_kod)
    return ZmianaPlanu(
        subskrypcja=biezaca.stripe_subscription_id,
        klient=biezaca.stripe_customer_id or _identyfikator(dane.get("customer")),
        pozycja=docelowy,
        okres=okres,
        miejsca=liczba,
        pozycje=pozycje_zmiany(dane, ustawienia, docelowy, okres, liczba),
        okres_do=_okres_subskrypcji(dane)[1] or biezaca.okres_do,
        z_grupy=biezacy is not None and biezacy.oplata_za_miejsce,
    )


def _linia_rozliczenia(linia: dict[str, Any]) -> bool:
    """Czy pozycja faktury to rozliczenie zmiany (proration) — pole starego i nowego API."""
    if linia.get("proration"):
        return True
    rodzic = linia.get("parent") or {}
    return any(
        bool((rodzic.get(klucz) or {}).get("proration"))
        for klucz in ("subscription_item_details", "invoice_item_details")
    )


def _kwota(wartosc: Any) -> int:
    return int(wartosc) if isinstance(wartosc, int | float) and not isinstance(wartosc, bool) else 0


async def podglad_zmiany_planu(
    database: Database,
    klient: KlientStripe,
    ustawienia: UstawieniaPlatnosci,
    uzytkownik: str,
    plan: str,
    okres: str,
    miejsca: int,
    teraz: datetime | None = None,
) -> PodgladZmiany:
    """Koszt zmiany planu z Grupą według podglądu najbliższej faktury Stripe."""
    zmiana = await przygotuj_zmiane_grupy(database, klient, ustawienia, uzytkownik, plan, okres, miejsca)
    znacznik = int((teraz or utcnow()).timestamp())
    faktura = await klient.podglad_faktury(
        {
            "customer": zmiana.klient,
            "subscription": zmiana.subskrypcja,
            "subscription_details": {
                "items": zmiana.pozycje,
                "proration_behavior": ROZLICZENIE_ZMIANY,
                "proration_date": znacznik,
            },
        }
    )
    rozliczenie = odnowienie = 0
    for wpis in ((faktura.get("lines") or {}).get("data")) or []:
        linia = wpis or {}
        if _linia_rozliczenia(linia):
            rozliczenie += _kwota(linia.get("amount"))
        else:
            odnowienie += _kwota(linia.get("amount"))
    return PodgladZmiany(
        zmiana=zmiana,
        znacznik=znacznik,
        kwota_zmiany_gr=rozliczenie,
        kwota_odnowienia_gr=odnowienie,
        kwota_faktury_gr=_kwota(faktura.get("total")),
        waluta=str(faktura.get("currency") or ustawienia.waluta),
    )


async def zmien_plan_z_grupa(
    database: Database,
    klient: KlientStripe,
    ustawienia: UstawieniaPlatnosci,
    uzytkownik: str,
    plan: str,
    okres: str,
    miejsca: int,
    znacznik: int,
    teraz: datetime | None = None,
) -> ZmianaPlanu:
    """Zmienia subskrypcję po podglądzie: te same pozycje i ta sama chwila rozliczenia.

    Nowy stan subskrypcji zapisze webhook (``customer.subscription.updated``) — on też wysyła
    wiadomość o zmianie planu, porównując stan sprzed zdarzenia z nowym.
    """
    zmiana = await przygotuj_zmiane_grupy(database, klient, ustawienia, uzytkownik, plan, okres, miejsca)
    chwila = int((teraz or utcnow()).timestamp())
    koniec = int(zmiana.okres_do.timestamp()) if zmiana.okres_do is not None else None
    swiezy = chwila - WAZNOSC_PODGLADU_S <= znacznik <= chwila + 60
    if not swiezy or (koniec is not None and znacznik >= koniec):
        raise BladStripe("Podgląd kosztu zmiany jest już nieaktualny. Sprawdź koszt jeszcze raz.", 409)
    klucz = (
        f"nexus-zmiana-planu-{zmiana.subskrypcja}-{zmiana.pozycja.kod}-{zmiana.okres}-"
        f"{zmiana.miejsca}-{znacznik}"
    )
    await klient.zmien_subskrypcje(
        zmiana.subskrypcja,
        {
            "items": zmiana.pozycje,
            "proration_behavior": ROZLICZENIE_ZMIANY,
            "proration_date": znacznik,
            "metadata": {"uzytkownik": uzytkownik, "plan": zmiana.pozycja.kod, "okres": zmiana.okres},
        },
        klucz,
    )
    return zmiana


async def rozpocznij_doladowanie(
    database: Database,
    klient: KlientStripe,
    ustawienia: UstawieniaPlatnosci,
    adresy: AdresyPowrotu,
    uzytkownik: str,
    kwota_gr: int,
) -> Zakup:
    """Jednorazowe doładowanie dostępu kwotą wpisaną przez użytkownika.

    Nie ma tu gotowej ceny w Stripe: kwotę wybiera użytkownik z cennika (``KWOTY_DOLADOWANIA_GR``),
    więc pozycję składamy w locie (``price_data``). Kredyty dopisuje webhook po
    potwierdzeniu wpłaty, a nie powrót z przeglądarki — adres powrotu da się otworzyć
    ponownie. Ile kredytów przypada na tę kwotę, liczy serwer; nie trafia to ani na
    ekran, ani na fakturę, bo użytkownik kupuje dostęp, nie sztuki jednostek.

    Członkowi opłaconej grupy kasa odmawia: zakres pracy grupy przedłuża założyciel.
    """
    from nexus.platnosci import kredyty as ksiega

    grupowy = await plan_grupy_czlonka(database, uzytkownik)
    if grupowy is not None:
        raise BladStripe(odmowa_doladowania_w_grupie(grupowy.grupa, grupowy.opis_zalozyciela), 409)
    if kwota_gr not in ksiega.KWOTY_DOLADOWANIA_GR:
        kwoty = ", ".join(f"{gr // 100}" for gr in ksiega.KWOTY_DOLADOWANIA_GR)
        raise BladStripe(f"Wybierz jedną z kwot doładowania: {kwoty} zł.", 400)
    ile_kredytow = ksiega.kredyty_za_kwote(kwota_gr)
    if ile_kredytow <= 0:
        raise BladStripe("Ta kwota jest za niska, żeby przedłużyć dostęp.")

    rekord = await zapewnij_klienta(database, klient, uzytkownik)
    dane: dict[str, Any] = {
        "mode": "payment",
        "customer": rekord.stripe_customer_id,
        "client_reference_id": uzytkownik,
        "locale": "pl",
        "line_items": [
            {
                "quantity": 1,
                "price_data": {
                    "currency": ustawienia.waluta,
                    "unit_amount": kwota_gr,
                    "product_data": {"name": "Danaco Nexus — przedłużenie dostępu"},
                },
            }
        ],
        "success_url": adresy.sukces,
        "cancel_url": adresy.anulowanie,
        "invoice_creation": {"enabled": True},
        "metadata": {
            "uzytkownik": uzytkownik,
            "doladowanie": "1",
            "kwota_gr": str(kwota_gr),
            "kredyty": str(ile_kredytow),
        },
    }
    sesja = await klient.utworz_sesje_checkout(dane)
    adres = str(sesja.get("url") or "")
    if not adres:
        raise BladStripe("Stripe nie zwrócił adresu płatności. Spróbuj ponownie za chwilę.")
    return Zakup(adres, TRYB_CHECKOUT, "doladowanie", "jednorazowo")


async def otworz_portal(
    database: Database,
    klient: KlientStripe,
    adresy: AdresyPowrotu,
    uzytkownik: str,
    przeplyw: dict[str, Any] | None = None,
) -> str:
    """Tworzy sesję Billing Portal (zmiana metody płatności, rezygnacja, faktury)."""
    rekord = await subskrypcja_uzytkownika(database, uzytkownik)
    if not rekord.stripe_customer_id:
        raise BladStripe(
            "Nie masz jeszcze żadnego zakupu, więc rozliczenia są puste. Wybierz plan, "
            "a portal otworzy się po pierwszej płatności.",
            409,
        )
    sesja = await klient.utworz_sesje_portalu(rekord.stripe_customer_id, adresy.portal, przeplyw)
    adres = str(sesja.get("url") or "")
    if not adres:
        raise BladStripe("Stripe nie zwrócił adresu portalu rozliczeniowego. Spróbuj ponownie za chwilę.")
    return adres


async def rozpocznij_rezygnacje(
    database: Database, klient: KlientStripe, adresy: AdresyPowrotu, uzytkownik: str
) -> str:
    """Otwiera portal rozliczeniowy na rezygnacji z bieżącego planu."""
    rekord = await subskrypcja_uzytkownika(database, uzytkownik)
    if not ma_platna_subskrypcje(rekord):
        raise BladStripe(
            "Nie masz wykupionego planu, z którego można zrezygnować.",
            409,
        )
    if rekord.anuluj_na_koniec:
        koniec = zapis_daty(rekord.okres_do)
        kiedy = f" {koniec}" if koniec else " wraz z opłaconym okresem"
        raise BladStripe(f"Rezygnacja jest już złożona — plan kończy się{kiedy}.", 409)
    return await otworz_portal(
        database, klient, adresy, uzytkownik, przeplyw_rezygnacji(rekord.stripe_subscription_id, adresy)
    )


def _okres_subskrypcji(dane: dict[str, Any]) -> tuple[datetime | None, datetime | None]:
    """Początek i koniec bieżącego okresu – z subskrypcji albo z jej pierwszej pozycji.

    Od wersji API 2025-03-31 („basil”) okres stoi wyłącznie na pozycjach (``items.data[]``).
    """
    od, do = czas(dane.get("current_period_start")), czas(dane.get("current_period_end"))
    if od and do:
        return od, do
    pozycje = (dane.get("items") or {}).get("data") or []
    if pozycje:
        pierwsza = pozycje[0]
        return czas(pierwsza.get("current_period_start")) or od, czas(
            pierwsza.get("current_period_end")
        ) or do
    return od, do


def _ceny_subskrypcji(dane: dict[str, Any]) -> list[str]:
    """Identyfikatory cen wszystkich pozycji subskrypcji, w kolejności Stripe."""
    pozycje = (dane.get("items") or {}).get("data") or []
    return [cena for pozycja in pozycje if (cena := _identyfikator((pozycja or {}).get("price")))]


def _ilosc(pozycja: dict[str, Any]) -> int:
    try:
        return max(1, int(pozycja.get("quantity") or 1))
    except (TypeError, ValueError):
        return 1


def _miejsca_subskrypcji(dane: dict[str, Any], ceny_miejsc: set[str] | None = None) -> int:
    """Liczba opłaconych miejsc: ilość w pozycji ceny miejsca (Grupa), inaczej w pierwszej pozycji.

    Grupa ma dwie pozycje — opłatę za plan (ilość 1) i miejsca (ilość = liczba użytkowników).
    Subskrypcje z poprzedniego cennika mają jedną pozycję z ceną za osobę, więc bez rozpoznanej
    pozycji miejsc liczy się pierwsza pozycja. Brak pozycji albo ilość mniejsza od 1 to jedno
    miejsce — nie zgadujemy w górę, bo to byłoby rozdanie miejsc, za które nikt nie zapłacił.
    """
    pozycje = [pozycja or {} for pozycja in ((dane.get("items") or {}).get("data")) or []]
    if not pozycje:
        return 1
    for pozycja in pozycje:
        if ceny_miejsc and _identyfikator(pozycja.get("price")) in ceny_miejsc:
            return _ilosc(pozycja)
    return _ilosc(pozycje[0])


async def zastosuj_subskrypcje(
    database: Database,
    ustawienia: UstawieniaPlatnosci,
    uzytkownik: str,
    dane: dict[str, Any],
    zdarzenie_at: datetime | None = None,
    *,
    tylko_nowsze: bool = False,
) -> tuple[Subskrypcja, bool]:
    """Przepisuje stan subskrypcji Stripe do bazy (plan rozpoznany po cenie); drugi element wyniku
    mówi, czy stan zastosowano.

    ``zdarzenie_at`` — czas zdarzenia webhooka, z którego pochodzi stan; znacznik wiersza
    przesuwa się tylko do przodu. ``tylko_nowsze`` pomija stan starszy od ostatnio zastosowanego
    (``_starsze_niz_zastosowane``) — rekord zostaje bez zmian, wynik ``False``. Porównanie i zapis
    idą w jednej transakcji pod blokadą wiersza (``zmien_rekord_subskrypcji``), więc równoległe
    zdarzenie nie zapisze niczego między nimi.
    """
    klient_id = _identyfikator(dane.get("customer"))
    status = STATUSY_STRIPE.get(str(dane.get("status") or ""), STATUS_NIEPELNA)
    rozpoznany = next(
        (plan for cena in _ceny_subskrypcji(dane) if (plan := ustawienia.plan_dla_ceny(cena))), None
    )
    metadane = dane.get("metadata") or {}
    okres_od, okres_do = _okres_subskrypcji(dane)
    # W trybie rozliczeń „flexible” (od 2025-09-30.clover domyślnym) Stripe odradza
    # cancel_at_period_end na rzecz cancel_at z datą, więc rezygnację znaczy każde z nich.
    anuluj_na_koniec = bool(dane.get("cancel_at_period_end")) or bool(czas(dane.get("cancel_at")))
    miejsca = _miejsca_subskrypcji(dane, ustawienia.ceny_miejsc())

    def przepisz(rekord: Subskrypcja) -> bool:
        if tylko_nowsze and _starsze_niz_zastosowane(rekord, zdarzenie_at):
            return False
        if zdarzenie_at is not None and (rekord.zdarzenie_at is None or zdarzenie_at > rekord.zdarzenie_at):
            rekord.zdarzenie_at = zdarzenie_at
        rekord.stripe_subscription_id = _identyfikator(dane)
        if klient_id:
            rekord.stripe_customer_id = klient_id
        rekord.status = status
        if rozpoznany:
            rekord.plan_kod, rekord.okres = rozpoznany
        else:
            rekord.plan_kod = str(metadane.get("plan") or rekord.plan_kod or PLAN_DOMYSLNY)
            rekord.okres = str(metadane.get("okres") or rekord.okres)
        rekord.okres_od, rekord.okres_do = okres_od, okres_do
        rekord.anuluj_na_koniec = anuluj_na_koniec
        rekord.miejsca = miejsca
        if status == STATUS_ANULOWANA:
            rekord.plan_kod = PLAN_DOMYSLNY
            rekord.okres = ""
        return True

    return await zmien_rekord_subskrypcji(database, uzytkownik, przepisz)


async def zapisz_subskrypcje(
    database: Database,
    ustawienia: UstawieniaPlatnosci,
    uzytkownik: str,
    dane: dict[str, Any],
    zdarzenie_at: datetime | None = None,
) -> Subskrypcja:
    """Przepisuje stan subskrypcji Stripe do bazy (plan rozpoznany po cenie) i zwraca rekord.

    ``zdarzenie_at`` — czas, na który stan jest aktualny; starsze zdarzenie nie nadpisze potem
    tego stanu (webhook: ``zastosuj_subskrypcje`` z ``tylko_nowsze``). Sam zapis stanu nie zależy
    od znacznika wiersza — to stan pobrany wprost ze Stripe.
    """
    rekord, _ = await zastosuj_subskrypcje(database, ustawienia, uzytkownik, dane, zdarzenie_at)
    return rekord


async def zapisz_fakture(database: Database, uzytkownik: str, dane: dict[str, Any]) -> Faktura:
    """Zapisuje (albo odświeża) fakturę Stripe w bazie."""
    identyfikator = _identyfikator(dane)
    async with database.session() as session:
        rekord = await session.scalar(select(Faktura).where(Faktura.stripe_invoice_id == identyfikator))
        if rekord is None:
            rekord = Faktura(stripe_invoice_id=identyfikator)
            session.add(rekord)
        rekord.uzytkownik = uzytkownik
        rekord.numer = str(dane.get("number") or "")[:60]
        rekord.kwota_gr = int(dane.get("amount_due") or dane.get("total") or 0)
        rekord.waluta = str(dane.get("currency") or "pln")[:3]
        rekord.status = str(dane.get("status") or "")[:20]
        rekord.pdf_url = str(dane.get("invoice_pdf") or "")
        rekord.strona_url = str(dane.get("hosted_invoice_url") or "")
        rekord.wystawiona_at = czas(dane.get("created"))
        oplacona = (dane.get("status_transitions") or {}).get("paid_at")
        rekord.oplacona_at = czas(oplacona)
        if rekord.oplacona_at is None and dane.get("status") == "paid":
            rekord.oplacona_at = czas(dane.get("created"))
    return rekord


async def odswiez_faktury(database: Database, klient: KlientStripe, uzytkownik: str) -> list[Faktura]:
    """Pobiera faktury klienta ze Stripe i zapisuje je w bazie."""
    rekord = await subskrypcja_uzytkownika(database, uzytkownik)
    if not rekord.stripe_customer_id:
        return []
    for pozycja in await klient.lista_faktur(rekord.stripe_customer_id):
        await zapisz_fakture(database, uzytkownik, pozycja)
    return await faktury_uzytkownika(database, uzytkownik)


async def faktury_uzytkownika(database: Database, uzytkownik: str, limit: int = 50) -> list[Faktura]:
    """Faktury użytkownika zapisane w bazie, od najnowszej."""
    async with database.session() as session:
        wynik = await session.scalars(
            select(Faktura)
            .where(Faktura.uzytkownik == uzytkownik)
            .order_by(Faktura.wystawiona_at.desc().nullslast(), Faktura.created_at.desc())
            .limit(limit)
        )
        return list(wynik.all())


async def faktura_do_zaplaty(database: Database, uzytkownik: str) -> Faktura | None:
    """Najnowsza faktura użytkownika czekająca na zapłatę (albo ``None``)."""
    async with database.session() as session:
        return await session.scalar(
            select(Faktura)
            .where(Faktura.uzytkownik == uzytkownik)
            .where(Faktura.status.in_(tuple(STATUSY_FAKTURY_DO_ZAPLATY)))
            .order_by(Faktura.wystawiona_at.desc().nullslast(), Faktura.created_at.desc())
            .limit(1)
        )


async def zsynchronizuj_po_powrocie(
    database: Database,
    klient: KlientStripe,
    ustawienia: UstawieniaPlatnosci,
    uzytkownik: str,
    identyfikator_sesji: str,
) -> Subskrypcja:
    """Uzgadnia stan po powrocie z Checkoutu, nie czekając na webhook."""
    sesja = await klient.pobierz_sesje_checkout(identyfikator_sesji)
    # Sesja bez oznaczenia konta też jest odrzucana: każdą zakłada tutejszy zakup, więc brak
    # oznaczenia znaczy, że sesja powstała poza tą drogą i nie może przypisać planu do konta.
    if str(sesja.get("client_reference_id") or "") != uzytkownik:
        raise BladStripe("Sesja zakupu należy do innego konta.", 403)
    subskrypcja = _identyfikator(sesja.get("subscription"))
    if not subskrypcja:
        return await subskrypcja_uzytkownika(database, uzytkownik)
    # Stan pobrany wprost ze Stripe jest aktualny na chwilę pobrania, więc zdarzenie z wcześniejszej
    # sekundy ponowione później (``zdarzenia.ponow_zdarzenia``, nawet po godzinach) nie może go nadpisać;
    # zdarzenie z tej samej sekundy przechodzi (ścisłe ``<`` w ``_starsze_niz_zastosowane``).
    # Chwila według zegara Stripe — nagłówek ``Date`` odpowiedzi, jak ``created`` zdarzeń, minus sekunda,
    # bo nagłówek powstaje po odczycie; bez nagłówka — zegar serwera sprzed żądania, do pełnej sekundy.
    teraz = utcnow().replace(microsecond=0)
    dane = await klient.pobierz_subskrypcje(subskrypcja)
    czas_stripe = czas(dane.pop(CZAS_ODPOWIEDZI, None))
    kiedy = czas_stripe - timedelta(seconds=1) if czas_stripe else teraz
    return await zapisz_subskrypcje(database, ustawienia, uzytkownik, dane, zdarzenie_at=kiedy)
