# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/payments/services.py
# Responsibility:   Implements services.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Operacje sprzedaży: zakup planu, portal rozliczeniowy, subskrypcja, faktury i kupony.

Klient przekazuje wyłącznie kod planu i okres rozliczeniowy; cenę Stripe wskazuje klucz
wyszukiwania z konfiguracji (``UstawieniaPlatnosci.klucz_ceny``), a kwotę — katalog planów.
"""

from __future__ import annotations

import logging
import uuid
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from nexus_home import account_directory
from nexus_home import funnel as lejek
from nexus_home.db import Database, utcnow
from nexus_home.payments.client import CZAS_ODPOWIEDZI, BladStripe, KlientStripe
from nexus_home.payments.configuration import OKRESY, AdresyPowrotu, UstawieniaPlatnosci
from nexus_home.payments.model import (
    STATUS_AKTYWNA,
    STATUS_ANULOWANA,
    STATUS_BRAK,
    STATUS_NIEPELNA,
    STATUS_ZALEGLA,
    STATUSY_UPRAWNIAJACE,
    Faktura,
    Kupon,
    Subskrypcja,
)
from nexus_home.payments.permissions import limity_uzytkownika
from nexus_home.payments.plans import (
    PLAN_DOMYSLNY,
    USLUGA_AGENT,
    brutto,
    do_kupienia,
    obecny_kod,
    plan_dla_ceny,
    pozycja_katalogu,
    zapamietaj_cene,
)
from nexus_home.payments.states import KOMUNIKATY_KUPONU, STATUSY_FAKTURY_DO_ZAPLATY, zapis_daty

logger = logging.getLogger(__name__)

# Tryby rozpoczęcia zakupu: nowa sesja Checkout albo zmiana planu w portalu.
TRYB_CHECKOUT = "checkout"
TRYB_PORTAL = "portal"

# Stripe Tax jest wyłączony (bez ``automatic_tax``), więc kasa nie zależy od rejestracji VAT
# w Stripe. VAT doliczają Nexus Home (cennik netto, stawka z konfiguracji), a do Stripe idzie kwota brutto
# (ceny planów brutto, doładowanie ``price_data`` brutto). Adres i NIP firmy nadal trafiają na fakturę.
DANE_NABYWCY_W_KASIE: dict[str, Any] = {
    "billing_address_collection": "required",
    "customer_update": {"address": "auto", "name": "auto"},
    "tax_id_collection": {"enabled": True},
}

# Stany subskrypcji Stripe przełożone na stany Nexusa. Okresu próbnego w sprzedaży nie ma;
# subskrypcja w nim (założona przed 07.10.2026) działa jak opłacona.
STATUSY_STRIPE = {
    "trialing": STATUS_AKTYWNA,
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
            # Wartości domyślne kolumn (na przykład pusty okres) obiekt dostaje przy zapisie wiersza,
            # a ``zmiana`` może z nich korzystać.
            await session.flush()
        przed = lejek.stan_subskrypcji(rekord)
        zastosowano = zmiana(rekord)
        if zastosowano:
            rekord.updated_at = utcnow()
            # Zakup, zmiana planu, rezygnacja i koniec planu do zestawienia lejka, w tej samej transakcji.
            lejek.zapisz_zmiane_subskrypcji(session, przed, lejek.stan_subskrypcji(rekord))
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


@dataclass(frozen=True)
class DaneNabywcy:
    """Dane konta, które trafiają do klienta Stripe i na fakturę."""

    email: str
    nazwa: str
    nip: str = ""
    adres: dict[str, str] = field(default_factory=dict)


KRAJ_NABYWCY = "PL"


async def dane_nabywcy(database: Database, uzytkownik: str) -> DaneNabywcy | None:
    """Dane nabywcy z konta; nazwą jest firma, a bez niej nazwa konta.

    ``None`` znaczy, że klucz nie wskazuje istniejącego konta Nexus Home. Adres (pola Stripe) jest
    pusty, dopóki klient nie podał go w całości.
    """
    try:
        konto = uuid.UUID(uzytkownik)
    except ValueError:
        return None
    async with database.session() as session:
        rekord = await account_directory.konto(session, konto)
    if rekord is None:
        return None
    adres = (
        {
            "line1": rekord.adres_linia,
            "postal_code": rekord.adres_kod_pocztowy,
            "city": rekord.adres_miasto,
            "country": KRAJ_NABYWCY,
        }
        if rekord.adres_linia and rekord.adres_kod_pocztowy and rekord.adres_miasto
        else {}
    )
    return DaneNabywcy(rekord.email.strip(), rekord.company.strip() or rekord.name.strip(), rekord.nip, adres)


async def _dopisz_nip(klient: KlientStripe, identyfikator: str, nip: str) -> None:
    """Dodaje NIP klientowi Stripe, jeśli jeszcze go nie ma (ponowny zakup nie dubluje numerów)."""
    if not nip:
        return
    znane = {str(wpis.get("value") or "").upper() for wpis in await klient.lista_nip(identyfikator)}
    if f"PL{nip}" not in znane:
        await klient.dodaj_nip(identyfikator, nip)


async def uzupelnij_klienta(
    database: Database, klient: KlientStripe, uzytkownik: str, identyfikator: str
) -> None:
    """Dopisuje klientowi Stripe brakujący adres e-mail, nazwę, adres i NIP konta, niczego nie nadpisując.

    Adres i nazwa trafiają tylko do klienta, który ich nie ma, więc zmienione w portalu rozliczeniowym
    zostają. Nazwa zastępuje pustą albo klucz konta, który wpisywała tu wcześniejsza wersja. Błąd
    Stripe nie zatrzymuje zakupu: uzupełnienie danych nie jest warunkiem płatności.
    """
    if not identyfikator:
        return
    nabywca = await dane_nabywcy(database, uzytkownik)
    if nabywca is None:
        return
    try:
        obecny = await klient.pobierz_klienta(identyfikator)
        if obecny.get("deleted"):
            return
        nowy_email = "" if str(obecny.get("email") or "").strip() else nabywca.email
        nowa_nazwa = nabywca.nazwa if str(obecny.get("name") or "").strip() in ("", uzytkownik) else ""
        nowy_adres = {} if (obecny.get("address") or {}).get("line1") else nabywca.adres
        if nowy_email or nowa_nazwa or nowy_adres:
            await klient.aktualizuj_klienta(identyfikator, nowy_email, nowa_nazwa, nowy_adres or None)
        await _dopisz_nip(klient, identyfikator, nabywca.nip)
    except BladStripe:
        logger.warning("Nie uzupełniono danych klienta Stripe %s; zakup trwa dalej.", identyfikator)


async def zapewnij_klienta(database: Database, klient: KlientStripe, uzytkownik: str) -> Subskrypcja:
    """Zapewnia istnienie klienta Stripe powiązanego z użytkownikiem, z adresem i nazwą konta.

    Klient założony wcześniej dostaje brakujące dane przy następnym zakupie. Konto bez danych
    nabywcy (``dane_nabywcy``) zakłada klienta jak dotąd: bez adresu, z kluczem konta jako nazwą.
    """
    rekord = await subskrypcja_uzytkownika(database, uzytkownik)
    if rekord.stripe_customer_id:
        await uzupelnij_klienta(database, klient, uzytkownik, rekord.stripe_customer_id)
        return rekord
    nabywca = await dane_nabywcy(database, uzytkownik) or DaneNabywcy("", uzytkownik)
    utworzony = await klient.utworz_klienta(
        nabywca.email, nabywca.nazwa, {"uzytkownik": uzytkownik}, nabywca.adres or None
    )
    identyfikator = _identyfikator(utworzony)
    if not identyfikator:
        raise BladStripe("Stripe nie zwrócił identyfikatora klienta.")
    try:
        await _dopisz_nip(klient, identyfikator, nabywca.nip)
    except BladStripe:
        logger.warning("Nie dodano NIP klientowi Stripe %s; zakup trwa dalej.", identyfikator)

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


async def _cena_planu(
    database: Database, klient: KlientStripe, ustawienia: UstawieniaPlatnosci, plan: str, okres: str
) -> str:
    """Identyfikator ceny Stripe planu, wyszukany po kluczu z konfiguracji i zapamiętany w bazie.

    Cena w Stripe jest brutto i musi zgadzać się z kwotą netto z katalogu powiększoną
    o VAT ze stawki z konfiguracji — inaczej kasa pobrałaby inną kwotę niż ta, którą użytkownik zatwierdził.
    """
    klucz = ustawienia.klucz_ceny(plan, okres)
    znaleziona = await klient.znajdz_cene(klucz)
    cena = _identyfikator(znaleziona) if znaleziona else ""
    if not cena:
        raise BladStripe("Ten plan nie jest jeszcze w sprzedaży. Spróbuj później albo napisz do nas.", 409)
    pozycja = pozycja_katalogu(plan)
    kwota = (znaleziona or {}).get("unit_amount")
    oczekiwana = brutto(pozycja.cena_gr(okres), ustawienia.stawka_vat) if pozycja is not None else None
    if oczekiwana is not None and kwota is not None and kwota != oczekiwana:
        logger.warning(
            "Cena Stripe %s (%s): %s gr zamiast %s gr brutto z katalogu.", cena, klucz, kwota, oczekiwana
        )
        raise BladStripe(
            "Ten plan jest chwilowo niedostępny w kasie. Spróbuj później albo napisz do nas.", 409
        )
    await zapamietaj_cene(database, plan, okres, cena)
    return cena


async def rozpocznij_zakup(
    database: Database,
    klient: KlientStripe,
    ustawienia: UstawieniaPlatnosci,
    adresy: AdresyPowrotu,
    uzytkownik: str,
    plan: str,
    okres: str,
    kupon: str = "",
    zatwierdzona_brutto_gr: int | None = None,
) -> Zakup:
    """Prowadzi do zakupu planu: nowa sesja Checkout albo zmiana planu w portalu.

    ``zatwierdzona_brutto_gr`` to kwota brutto z ekranu potwierdzenia. Gdy jest podana,
    musi równać się kwocie z katalogu i stawki VAT z konfiguracji — inaczej zakup się nie zaczyna, bo
    użytkownik zatwierdził inną kwotę niż ta, którą pobrałaby kasa.
    """
    if okres not in OKRESY:
        raise BladStripe("Nieznany okres rozliczeniowy. Wybierz rozliczenie miesięczne albo roczne.", 400)
    pozycja = pozycja_katalogu(plan)
    if pozycja is None or pozycja.wewnetrzny:
        raise BladStripe("Nie znamy takiego planu. Wybierz plan z cennika.", 400)
    if zatwierdzona_brutto_gr is not None and zatwierdzona_brutto_gr != brutto(
        pozycja.cena_gr(okres), ustawienia.stawka_vat
    ):
        raise BladStripe(
            "Cena planu zmieniła się od chwili jej zatwierdzenia. Odśwież stronę i sprawdź kwotę.", 409
        )
    if pozycja.bezplatny:
        raise BladStripe(
            f"Plan {pozycja.nazwa} jest bezpłatny i nie wymaga zakupu. Z płatnego planu zrezygnujesz "
            "w rozliczeniach.",
            409,
        )
    if not do_kupienia(pozycja, okres, ustawienia):
        raise BladStripe(f"Plan {pozycja.nazwa} nie jest jeszcze w sprzedaży — damy znać, gdy ruszy.", 409)
    biezaca = await subskrypcja_uzytkownika(database, uzytkownik)
    zmiana_planu = ma_platna_subskrypcje(biezaca)
    if zmiana_planu and biezaca.plan_kod == pozycja.kod and biezaca.okres == okres:
        raise BladStripe(f"Plan {pozycja.nazwa} jest już aktywny na tym koncie.", 409)
    cena = await _cena_planu(database, klient, ustawienia, pozycja.kod, okres)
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
        "line_items": [{"price": cena, "quantity": 1}],
        "success_url": adresy.sukces,
        "cancel_url": adresy.anulowanie,
        **DANE_NABYWCY_W_KASIE,
        "metadata": {"uzytkownik": uzytkownik, "plan": pozycja.kod, "okres": okres},
        "subscription_data": {"metadata": {"uzytkownik": uzytkownik, "plan": pozycja.kod, "okres": okres}},
    }
    if promocja:
        dane["discounts"] = [{"promotion_code": promocja}]
    else:
        dane["allow_promotion_codes"] = True
    sesja = await klient.utworz_sesje_checkout(dane)
    adres = str(sesja.get("url") or "")
    if not adres:
        raise BladStripe("Stripe nie zwrócił adresu płatności. Spróbuj ponownie za chwilę.")
    return Zakup(adres, TRYB_CHECKOUT, pozycja.kod, okres)


async def rozpocznij_doladowanie(
    database: Database,
    klient: KlientStripe,
    ustawienia: UstawieniaPlatnosci,
    adresy: AdresyPowrotu,
    uzytkownik: str,
    kwota_gr: int,
    zatwierdzona_brutto_gr: int | None = None,
) -> Zakup:
    """Jednorazowe doładowanie dostępu kwotą wpisaną przez użytkownika.

    Kwota z cennika doładowań jest netto; do Stripe idzie kwota brutto (VAT ze stawki z konfiguracji),
    a ``zatwierdzona_brutto_gr`` z ekranu potwierdzenia, gdy podana, musi jej odpowiadać.

    Nie ma tu gotowej ceny w Stripe: kwotę wybiera użytkownik z cennika (``KWOTY_DOLADOWANIA_GR``),
    więc pozycję składamy w locie (``price_data``). Kredyty dopisuje webhook po
    potwierdzeniu wpłaty, a nie powrót z przeglądarki — adres powrotu da się otworzyć
    ponownie. Ile kredytów przypada na tę kwotę, liczy serwer; nie trafia to ani na
    ekran, ani na fakturę, bo użytkownik kupuje dostęp, nie sztuki jednostek.

    Przedłużenie dotyczy pracy asystenta, więc jest tylko w planach z asystentem Nexus.
    """
    from nexus_home.payments import credits as ksiega

    if kwota_gr not in ksiega.KWOTY_DOLADOWANIA_GR:
        kwoty = ", ".join(f"{gr // 100}" for gr in ksiega.KWOTY_DOLADOWANIA_GR)
        raise BladStripe(f"Wybierz jedną z kwot doładowania: {kwoty} zł.", 400)
    if USLUGA_AGENT not in (await limity_uzytkownika(database, uzytkownik)).uslugi:
        raise BladStripe(
            "Przedłużenie dostępu dotyczy pracy asystenta Nexus. Wybierz plan z asystentem, "
            "a zakres pracy przyjdzie razem z nim.",
            409,
        )
    ile_kredytow = ksiega.kredyty_za_kwote(kwota_gr)
    if ile_kredytow <= 0:
        raise BladStripe("Ta kwota jest za niska, żeby przedłużyć dostęp.")
    kwota_brutto_gr = brutto(kwota_gr, ustawienia.stawka_vat)
    if zatwierdzona_brutto_gr is not None and zatwierdzona_brutto_gr != kwota_brutto_gr:
        raise BladStripe(
            "Kwota doładowania zmieniła się od chwili jej zatwierdzenia. Odśwież stronę i sprawdź kwotę.",
            409,
        )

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
                    # Kwota brutto: netto z cennika doładowań plus VAT ze stawki z konfiguracji.
                    "unit_amount": kwota_brutto_gr,
                    "product_data": {"name": "Danaco Nexus — przedłużenie dostępu"},
                },
            }
        ],
        "success_url": adresy.sukces,
        "cancel_url": adresy.anulowanie,
        **DANE_NABYWCY_W_KASIE,
        "invoice_creation": {"enabled": True},
        "metadata": {
            "uzytkownik": uzytkownik,
            "doladowanie": "1",
            "kwota_gr": str(kwota_gr),
            "kwota_brutto_gr": str(kwota_brutto_gr),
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


async def _plan_subskrypcji(
    database: Database, ustawienia: UstawieniaPlatnosci, dane: dict[str, Any]
) -> tuple[str, str] | None:
    """Plan i okres z cen pozycji subskrypcji: po kluczu wyszukiwania, a bez niego po identyfikatorze.

    Cena rozpoznana po kluczu zostaje zapamiętana — faktury w nowszym API niosą sam identyfikator.
    """
    rozpoznany: tuple[str, str] | None = None
    for pozycja in (dane.get("items") or {}).get("data") or []:
        cena = (pozycja or {}).get("price")
        klucz = str(cena.get("lookup_key") or "") if isinstance(cena, dict) else ""
        plan = ustawienia.plan_dla_klucza(klucz) if klucz else None
        if plan is not None:
            await zapamietaj_cene(database, *plan, _identyfikator(cena))
        else:
            plan = await plan_dla_ceny(database, _identyfikator(cena))
        rozpoznany = rozpoznany or plan
    return rozpoznany


async def zastosuj_subskrypcje(
    database: Database,
    ustawienia: UstawieniaPlatnosci,
    uzytkownik: str,
    dane: dict[str, Any],
    zdarzenie_at: datetime | None = None,
    *,
    tylko_nowsze: bool = False,
) -> tuple[Subskrypcja, bool]:
    """Przepisuje stan subskrypcji Stripe do bazy (plan rozpoznany po kluczu ceny); drugi element wyniku
    mówi, czy stan zastosowano.

    ``zdarzenie_at`` — czas zdarzenia webhooka, z którego pochodzi stan; znacznik wiersza
    przesuwa się tylko do przodu. ``tylko_nowsze`` pomija stan starszy od ostatnio zastosowanego
    (``_starsze_niz_zastosowane``) — rekord zostaje bez zmian, wynik ``False``. Porównanie i zapis
    idą w jednej transakcji pod blokadą wiersza (``zmien_rekord_subskrypcji``), więc równoległe
    zdarzenie nie zapisze niczego między nimi.
    """
    klient_id = _identyfikator(dane.get("customer"))
    status = STATUSY_STRIPE.get(str(dane.get("status") or ""), STATUS_NIEPELNA)
    rozpoznany = await _plan_subskrypcji(database, ustawienia, dane)
    metadane = dane.get("metadata") or {}
    okres_od, okres_do = _okres_subskrypcji(dane)
    # W trybie rozliczeń „flexible” (od 2025-09-30.clover domyślnym) Stripe odradza
    # cancel_at_period_end na rzecz cancel_at z datą, więc rezygnację znaczy każde z nich.
    anuluj_na_koniec = bool(dane.get("cancel_at_period_end")) or bool(czas(dane.get("cancel_at")))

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
            rekord.plan_kod = obecny_kod(str(metadane.get("plan") or rekord.plan_kod)) or PLAN_DOMYSLNY
            rekord.okres = str(metadane.get("okres") or rekord.okres)
        rekord.okres_od, rekord.okres_do = okres_od, okres_do
        rekord.anuluj_na_koniec = anuluj_na_koniec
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
    """Przepisuje stan subskrypcji Stripe do bazy (plan rozpoznany po kluczu ceny) i zwraca rekord.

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

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
