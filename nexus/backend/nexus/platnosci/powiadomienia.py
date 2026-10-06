"""Wiadomości o planie, płatnościach, dostępie i grupie (korespondencja stała).

Zdarzenie Stripe, zmiana w grupie albo przebieg agenta nie wysyłają poczty same: tu powstają
zmienne wiadomości i wpis w kolejce (``nexus.portal.kolejka_poczty``), a wysyła proces roboczy.
Kwoty planów pochodzą z ``NEXUS_PLATNOSCI_KWOTY`` i z faktur Stripe, nazwy i zakres — z katalogu
planów. Konto właściciela instalacji i konta próbne nie mają adresu, więc wiadomości nie dostają.

Zdarzenia Stripe nie niosą danych karty, a sesja zakupu — odsyłaczy do faktury; wiadomości
pomijają wtedy te wiersze, co szablony przewidują. Żadna funkcja nie zgłasza wyjątku wyżej:
wiadomość jest dodatkiem do zdarzenia, nie jego warunkiem.
"""

from __future__ import annotations

import hashlib
import logging
import uuid
from dataclasses import dataclass, fields
from datetime import datetime, timedelta
from typing import Any, NamedTuple

from sqlalchemy import func, select

from nexus.api.auth import GOSC_DOMENA
from nexus.db import ADMIN_OWNER, Database, utcnow
from nexus.models.grupy import WAZNOSC_ZAPROSZENIA_DNI, Grupa
from nexus.models.portal import PortalUser
from nexus.platnosci import kredyty
from nexus.platnosci.konfiguracja import UstawieniaPlatnosci
from nexus.platnosci.model import STATUS_BRAK, STATUSY_UPRAWNIAJACE, Subskrypcja
from nexus.platnosci.plany import PLAN_DOMYSLNY, PlanKatalogu, pozycja_katalogu
from nexus.portal import formaty_poczty as formaty
from nexus.portal import kolejka_poczty

logger = logging.getLogger(__name__)

PLAN_GRUPY = "zespol"
MIEJSC_MIN = 2


class Okres(NamedTuple):
    """Okres rozliczeniowy w formach, których potrzebują zdania wiadomości."""

    co_ile: str
    nazwa: str
    przyslowek: str
    rozliczenie: str


OKRESY = {
    "miesiac": Okres("co miesiąc", "miesięczny", "miesięcznie", "rozliczenie miesięczne"),
    "rok": Okres("co rok", "roczny", "rocznie", "rozliczenie roczne"),
}
#: Zakres planu w wiadomości o zakupie: trzy punkty katalogu bez odesłań do innego planu
#: i bez funkcji w przygotowaniu.
PUNKTY_ZAKRESU = 3


@dataclass(frozen=True)
class Migawka:
    """Stan subskrypcji konta przed zdarzeniem — do rozpoznania zmiany planu i rezygnacji."""

    status: str = STATUS_BRAK
    plan_kod: str = ""
    okres: str = ""
    miejsca: int = 1
    anuluj_na_koniec: bool = False
    okres_od: datetime | None = None
    okres_do: datetime | None = None
    stripe_subscription_id: str = ""


@dataclass(frozen=True)
class Odbiorca:
    """Konto klienta z adresem, na który idzie wiadomość."""

    konto: uuid.UUID
    email: str
    imie: str


async def migawka(database: Database, uzytkownik: str) -> Migawka | None:
    """Stan subskrypcji bez zakładania rekordu; ``None``, gdy odczyt się nie udał."""
    try:
        async with database.session() as session:
            rekord = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == uzytkownik))
    except Exception:  # noqa: BLE001 - brak migawki odbiera wyłącznie wiadomość, nie zdarzenie
        logger.exception("Nie udało się odczytać subskrypcji %s przed zdarzeniem.", uzytkownik)
        return None
    if rekord is None:
        return Migawka()
    return Migawka(
        status=rekord.status,
        plan_kod=rekord.plan_kod,
        okres=rekord.okres,
        miejsca=rekord.miejsca,
        anuluj_na_koniec=rekord.anuluj_na_koniec,
        okres_od=rekord.okres_od,
        okres_do=rekord.okres_do,
        stripe_subscription_id=rekord.stripe_subscription_id,
    )


def migawka_do_zapisu(stan: Migawka) -> dict[str, Any]:
    """Migawka w postaci JSON (dziennik zdarzeń Stripe): daty jako napisy ISO."""
    return {
        pole.name: wartosc.isoformat() if isinstance(wartosc, datetime) else wartosc
        for pole in fields(stan)
        for wartosc in (getattr(stan, pole.name),)
    }


def migawka_z_zapisu(dane: dict[str, Any]) -> Migawka:
    """Migawka odczytana z dziennika zdarzeń; nieznane pola są pomijane."""
    znane = {pole.name for pole in fields(Migawka)}
    wartosci = {nazwa: wartosc for nazwa, wartosc in dane.items() if nazwa in znane}
    for nazwa in ("okres_od", "okres_do"):
        if isinstance(wartosci.get(nazwa), str):
            wartosci[nazwa] = datetime.fromisoformat(wartosci[nazwa])
    return Migawka(**wartosci)


async def odbiorca(database: Database, konto: uuid.UUID | None) -> Odbiorca | None:
    """Adres i imię konta klienta; ``None`` dla właściciela instalacji, konta próbnego i nieaktywnego."""
    if konto is None or konto == ADMIN_OWNER:
        return None
    async with database.session() as session:
        uzytkownik = await session.get(PortalUser, konto)
    if uzytkownik is None or not uzytkownik.active or uzytkownik.email.endswith(f"@{GOSC_DOMENA}"):
        return None
    return Odbiorca(konto, uzytkownik.email, formaty.imie(uzytkownik.name))


async def _do_kolejki(
    database: Database, kod: str, kto: Odbiorca, zmienne: dict[str, Any], klucz: str
) -> bool:
    return await kolejka_poczty.zakolejkuj(
        database, kod, kto.email, {"email": kto.email, "imie": kto.imie, **zmienne}, klucz, kto.konto
    )


# --- plan i kwoty ---------------------------------------------------------------------------------


def nazwa_planu(kod: str) -> str:
    pozycja = pozycja_katalogu(kod or PLAN_DOMYSLNY)
    return pozycja.nazwa if pozycja else kod


def kwota_planu(ustawienia: UstawieniaPlatnosci, plan_kod: str, okres: str, miejsca: int = 1) -> int:
    """Kwota odnowienia planu w groszach z ``NEXUS_PLATNOSCI_KWOTY`` (Grupa: plan i miejsca)."""
    kwoty = ustawienia.kwoty_groszy
    kwota = kwoty.get(f"{plan_kod}:{okres}", 0)
    pozycja = pozycja_katalogu(plan_kod)
    if kwota and pozycja is not None and pozycja.oplata_za_miejsce:
        kwota += max(miejsca, MIEJSC_MIN) * kwoty.get(f"miejsca:{okres}", 0)
    return kwota


def opis_planu(ustawienia: UstawieniaPlatnosci, plan_kod: str, okres: str, miejsca: int = 1) -> str:
    """„Pro, 249,00 zł miesięcznie”; Grupa z liczbą miejsc; bez kwoty — sam plan i okres."""
    forma = OKRESY.get(okres, OKRESY["miesiac"])
    czesci = [nazwa_planu(plan_kod)]
    pozycja = pozycja_katalogu(plan_kod)
    if pozycja is not None and pozycja.oplata_za_miejsce:
        czesci.append(formaty.liczebnik(max(miejsca, MIEJSC_MIN), "miejsce", "miejsca", "miejsc"))
    kwota = kwota_planu(ustawienia, plan_kod, okres, miejsca)
    czesci.append(f"{formaty.kwota(kwota)} {forma.przyslowek}" if kwota else forma.rozliczenie)
    return ", ".join(czesci)


def zakres_planu(pozycja: PlanKatalogu) -> list[str]:
    punkty = [
        punkt
        for punkt in pozycja.zawartosc
        if not punkt.startswith("Wszystko z planu") and "w przygotowaniu" not in punkt
    ]
    return punkty[:PUNKTY_ZAKRESU]


_ZADANIA_SLOWNIE = (
    "jedno zadanie",
    "dwa zadania",
    "trzy zadania",
    "cztery zadania",
    "pięć zadań",
    "sześć zadań",
    "siedem zadań",
    "osiem zadań",
    "dziewięć zadań",
    "dziesięć zadań",
)


def zadania_naraz(liczba: int) -> str:
    """„cztery zadania naraz” — do dziesięciu słownie, jak w katalogu planów, dalej cyframi."""
    if 1 <= liczba <= len(_ZADANIA_SLOWNIE):
        return f"{_ZADANIA_SLOWNIE[liczba - 1]} naraz"
    return f"{formaty.liczebnik(liczba, 'zadanie', 'zadania', 'zadań')} naraz"


def zakres_bez_planu() -> str:
    """Zakres konta bez opłaconego planu, np. „100 MB przestrzeni, cztery zadania naraz, …”."""
    from nexus.platnosci.uprawnienia import limity_planu, opis_przestrzeni

    limity = limity_planu(PLAN_DOMYSLNY, STATUS_BRAK)
    czesci = [
        f"{opis_przestrzeni(limity.przestrzen_mb)} przestrzeni",
        zadania_naraz(limity.zadania_rownolegle),
    ]
    if not limity.synchronizacja and not limity.wersjonowanie:
        czesci.append("bez synchronizacji i wersji plików")
    return ", ".join(czesci)


def zakres_probny(pozycja: PlanKatalogu) -> str:
    from nexus.platnosci.uprawnienia import opis_przestrzeni

    return (
        f"{opis_przestrzeni(pozycja.probny_przestrzen_mb)} przestrzeni zamiast "
        f"{opis_przestrzeni(pozycja.przestrzen_mb)} i mniejszy zakres pracy"
    )


async def _grupa_zalozyciela(database: Database, konto: uuid.UUID) -> tuple[bool, str]:
    """Czy konto zakładało grupę, i jej nazwa (pusta, gdy grupa jej nie ma)."""
    from nexus.platnosci.grupy import grupa_uzytkownika

    grupa = await grupa_uzytkownika(database, konto)
    if grupa is None or grupa.zalozyciel_id != konto:
        return False, ""
    return True, grupa.nazwa


# --- dane z obiektów Stripe -------------------------------------------------------------------------


def _czas(wartosc: Any) -> datetime | None:
    from nexus.platnosci.uslugi import czas

    return czas(wartosc)


def _id(wartosc: Any) -> str:
    if isinstance(wartosc, dict):
        return str(wartosc.get("id") or "")
    return str(wartosc or "")


def _linie(obiekt: dict[str, Any]) -> list[dict[str, Any]]:
    return [linia or {} for linia in ((obiekt.get("lines") or {}).get("data")) or []]


def _cena_linii(linia: dict[str, Any]) -> str:
    return _id(linia.get("price")) or _id(
        ((linia.get("pricing") or {}).get("price_details") or {}).get("price")
    )


def _okres_linii(linia: dict[str, Any]) -> tuple[datetime | None, datetime | None]:
    okres = linia.get("period") or {}
    return _czas(okres.get("start")), _czas(okres.get("end"))


def okres_faktury(obiekt: dict[str, Any]) -> tuple[datetime | None, datetime | None]:
    """Opłacony okres z pierwszej dodatniej pozycji faktury (albo z pól faktury)."""
    for linia in _linie(obiekt):
        if int(linia.get("amount") or 0) >= 0:
            od, do = _okres_linii(linia)
            if od and do:
                return od, do
    return _czas(obiekt.get("period_start")), _czas(obiekt.get("period_end"))


def _metadane_subskrypcji(obiekt: dict[str, Any]) -> dict[str, Any]:
    for szczegoly in (
        obiekt.get("subscription_details"),
        (obiekt.get("parent") or {}).get("subscription_details"),
    ):
        metadane = (szczegoly or {}).get("metadata") or {}
        if metadane:
            return dict(metadane)
    return dict(obiekt.get("metadata") or {})


def okres_rozliczenia(ustawienia: UstawieniaPlatnosci, obiekt: dict[str, Any], przed: Migawka) -> str:
    """„miesiac” albo „rok”: z ceny pozycji, metadanych subskrypcji albo zapisu w bazie."""
    for linia in _linie(obiekt):
        rozpoznany = ustawienia.plan_dla_ceny(_cena_linii(linia))
        if rozpoznany:
            return rozpoznany[1]
    for pozycja in ((obiekt.get("items") or {}).get("data")) or []:
        rozpoznany = ustawienia.plan_dla_ceny(_id((pozycja or {}).get("price")))
        if rozpoznany:
            return rozpoznany[1]
    okres = str(_metadane_subskrypcji(obiekt).get("okres") or przed.okres or "miesiac")
    return okres if okres in OKRESY else "miesiac"


def miejsca_faktury(ustawienia: UstawieniaPlatnosci, obiekt: dict[str, Any]) -> int:
    """Liczba miejsc z pozycji ceny miejsca (Grupa); 0, gdy faktura jej nie ma."""
    ceny = ustawienia.ceny_miejsc()
    for linia in _linie(obiekt):
        if _cena_linii(linia) in ceny:
            return max(1, int(linia.get("quantity") or 1))
    return 0


def _stawka(podatek: int, razem: int) -> str:
    netto = razem - podatek
    return f"{round(podatek * 100 / netto)}{formaty.NBSP}%" if podatek > 0 and netto > 0 else ""


def rachunek(ustawienia: UstawieniaPlatnosci, obiekt: dict[str, Any], plan_kod: str) -> dict[str, Any]:
    """Zmienne rachunku z faktury Stripe: pozycje, rabat, VAT, suma, numer i odsyłacze."""
    waluta = str(obiekt.get("currency") or "pln")
    okres = okres_rozliczenia(ustawienia, obiekt, Migawka())
    forma = OKRESY[okres]
    ceny_miejsc = ustawienia.ceny_miejsc()
    pozycje = []
    for linia in _linie(obiekt):
        kwota = int(linia.get("amount") or 0)
        cena = _cena_linii(linia)
        ilosc = max(1, int(linia.get("quantity") or 1))
        od, do = _okres_linii(linia)
        rozpoznany = ustawienia.plan_dla_ceny(cena) if cena else None
        if cena and cena in ceny_miejsc:
            opis = f"Miejsca w planie {nazwa_planu(PLAN_GRUPY)}"
            szczegol = (
                f"{formaty.liczebnik(ilosc, 'miejsce', 'miejsca', 'miejsc')} × "
                f"{formaty.kwota(kwota // ilosc, waluta)} {forma.przyslowek}"
            )
        elif kwota < 0:
            opis, szczegol = "Rozliczenie zmiany planu", "zwrot za niewykorzystany okres"
        elif rozpoznany or plan_kod:
            opis = f"Danaco Nexus — plan {nazwa_planu(rozpoznany[0] if rozpoznany else plan_kod)}"
            szczegol = forma.rozliczenie + (f", {formaty.zakres_dat(od, do)}" if od and do else "")
        else:
            opis, szczegol = str(linia.get("description") or "Danaco Nexus")[:120], ""
        pozycje.append({"opis": opis, "szczegol": szczegol, "kwota": formaty.kwota(kwota, waluta)})
    razem = int(
        obiekt.get("total") if isinstance(obiekt.get("total"), int) else obiekt.get("amount_paid") or 0
    )
    podatek = obiekt.get("tax")
    if not isinstance(podatek, int):
        podatek = sum(int((wpis or {}).get("amount") or 0) for wpis in obiekt.get("total_taxes") or [])
    rabat = sum(int((wpis or {}).get("amount") or 0) for wpis in obiekt.get("total_discount_amounts") or [])
    oplacona = _czas((obiekt.get("status_transitions") or {}).get("paid_at")) or _czas(obiekt.get("created"))
    return {
        "pozycje": pozycje,
        "rabat": formaty.kwota(rabat, waluta) if rabat > 0 else "",
        "rabat_opis": "",
        "kwota": formaty.kwota(razem, waluta),
        "podatek": formaty.kwota(podatek, waluta) if podatek > 0 else "",
        "podatek_stawka": _stawka(podatek, razem),
        "metoda_platnosci": "",
        "data_platnosci": formaty.data_czas(oplacona or utcnow()),
        "numer_faktury": str(obiekt.get("number") or ""),
        "link_faktury": str(obiekt.get("hosted_invoice_url") or ""),
        "link_pdf": str(obiekt.get("invoice_pdf") or ""),
    }


def _odsylacz_planu() -> str:
    """Moduł Twój plan w aplikacji — zapasowy cel przycisku, gdy faktura nie ma swojej strony."""
    from nexus.config import get_settings
    from nexus.portal.ustawienia import portal_settings

    return f"{portal_settings(get_settings()).base_url}/m/platnosci"


# --- zdarzenia Stripe --------------------------------------------------------------------------------


@dataclass(frozen=True)
class Kontekst:
    """Zdarzenie Stripe z kontem, odbiorcą i stanem subskrypcji sprzed zdarzenia."""

    database: Database
    ustawienia: UstawieniaPlatnosci
    zdarzenie: str
    uzytkownik: str
    obiekt: dict[str, Any]
    przed: Migawka
    kto: Odbiorca


async def po_zdarzeniu(
    database: Database,
    ustawienia: UstawieniaPlatnosci,
    zdarzenie: dict[str, Any],
    uzytkownik: str,
    przed: Migawka | None,
) -> None:
    """Wiadomość po przetworzonym zdarzeniu Stripe (o ile zdarzenie jej wymaga)."""
    typ = str(zdarzenie.get("type") or "")
    identyfikator = str(zdarzenie.get("id") or "")
    obsluga = _OBSLUGA.get(typ)
    if obsluga is None or przed is None:
        return
    try:
        from nexus.platnosci.zdarzenia import _wlasciciel_konta

        kto = await odbiorca(database, await _wlasciciel_konta(database, uzytkownik))
        if kto is None:
            return
        obiekt = dict((zdarzenie.get("data") or {}).get("object") or {})
        await obsluga(Kontekst(database, ustawienia, identyfikator, uzytkownik, obiekt, przed, kto))
    except Exception:  # noqa: BLE001 - zdarzenie jest już przetworzone; brak wiadomości idzie do dziennika
        logger.exception("Wiadomość po zdarzeniu Stripe %s (%s) nie trafiła do kolejki.", identyfikator, typ)


async def _oplacona_faktura(k: Kontekst) -> None:
    from nexus.platnosci import zdarzenia

    obiekt = k.obiekt
    if str(obiekt.get("status") or "") != "paid" or not zdarzenia._subskrypcja_faktury(obiekt):
        return
    plan_kod = zdarzenia._plan_z_faktury(k.ustawienia, obiekt) or k.przed.plan_kod or PLAN_DOMYSLNY
    pozycja = pozycja_katalogu(plan_kod)
    if pozycja is None:
        return
    okres = okres_rozliczenia(k.ustawienia, obiekt, k.przed)
    if zdarzenia._otwiera_okres_probny(obiekt, k.przed, plan_kod):
        await _okres_probny_start(k, pozycja, okres)
        return
    kwota_gr = zdarzenia._kwota_faktury(obiekt)
    powod = str(obiekt.get("billing_reason") or "")
    if kwota_gr <= 0 or powod not in ("subscription_create", "subscription_cycle"):
        return
    od, do = okres_faktury(obiekt)
    odnowienie = do or k.przed.okres_do
    if odnowienie is None:
        logger.warning("Faktura %s bez okresu — wiadomość o płatności pominięta.", obiekt.get("id"))
        return
    miejsca = miejsca_faktury(k.ustawienia, obiekt) or k.przed.miejsca
    kwota_odnowienia = kwota_planu(k.ustawienia, plan_kod, okres, miejsca) or kwota_gr
    wspolne = {
        "plan": pozycja.nazwa,
        "data_odnowienia": formaty.data(odnowienie),
        "kwota_odnowienia": formaty.kwota(kwota_odnowienia),
        **rachunek(k.ustawienia, obiekt, plan_kod),
    }
    if powod == "subscription_create":
        miejsca_opis = (
            formaty.liczebnik(miejsca, "miejsce", "miejsca", "miejsc") if pozycja.oplata_za_miejsce else ""
        )
        zmienne = {
            **wspolne,
            "zakres_planu": zakres_planu(pozycja),
            "okres_nazwa": OKRESY[okres].nazwa,
            "miejsca_opis": miejsca_opis,
        }
        await _do_kolejki(k.database, "plan-aktywny", k.kto, zmienne, f"plan-aktywny:{obiekt.get('id')}")
        return
    zmienne = {
        **wspolne,
        "po_okresie_probnym": pozycja.okres_probny_dni > 0
        and await _liczba_odnowien(k.database, k.kto.konto) <= 1,
        "okres_od": formaty.data(od or k.przed.okres_od or utcnow()),
        "okres_do": formaty.data(odnowienie),
    }
    await _do_kolejki(
        k.database, "platnosc-przyjeta", k.kto, zmienne, f"platnosc-przyjeta:{obiekt.get('id')}"
    )


async def _liczba_odnowien(database: Database, konto: uuid.UUID) -> int:
    """Ile razy konto dostało przydział z opłaconej faktury planu (księga przydziałów)."""
    async with database.session() as session:
        return int(
            await session.scalar(
                select(func.count())
                .select_from(kredyty.RuchKredytow)
                .where(
                    kredyty.RuchKredytow.owner_id == konto,
                    kredyty.RuchKredytow.powod == "odnowienie",
                    kredyty.RuchKredytow.zmiana > 0,
                )
            )
            or 0
        )


async def _okres_probny_start(k: Kontekst, pozycja: PlanKatalogu, okres: str) -> None:
    _, koniec = okres_faktury(k.obiekt)
    koniec = koniec or k.przed.okres_do or utcnow() + timedelta(days=pozycja.okres_probny_dni)
    kwota = kwota_planu(k.ustawienia, pozycja.kod, okres)
    if kwota <= 0:
        logger.warning(
            "Brak kwoty %s:%s w NEXUS_PLATNOSCI_KWOTY — wiadomość o okresie próbnym pominięta.",
            pozycja.kod,
            okres,
        )
        return
    zmienne = {
        "plan": pozycja.nazwa,
        "dni_probne": pozycja.okres_probny_dni,
        "data_konca": formaty.data(koniec),
        "data_konca_krotka": formaty.data_krotka(koniec),
        "kwota": formaty.kwota(kwota),
        "okres_opis": OKRESY[okres].co_ile,
        "metoda_platnosci": "",
        "zakres_probny": zakres_probny(pozycja),
    }
    await _do_kolejki(
        k.database, "okres-probny-start", k.kto, zmienne, f"okres-probny-start:{k.obiekt.get('id')}"
    )


async def _nieudana_platnosc(k: Kontekst) -> None:
    from nexus.platnosci import zdarzenia

    obiekt = k.obiekt
    if not zdarzenia._subskrypcja_faktury(obiekt):
        return
    plan_kod = zdarzenia._plan_z_faktury(k.ustawienia, obiekt) or k.przed.plan_kod or PLAN_DOMYSLNY
    nastepna = _czas(obiekt.get("next_payment_attempt"))
    zmienne = {
        "plan": nazwa_planu(plan_kod),
        "kwota": formaty.kwota(int(obiekt.get("amount_due") or 0), str(obiekt.get("currency") or "pln")),
        "metoda_platnosci": "",
        "numer_faktury": str(obiekt.get("number") or ""),
        "czas": formaty.data_czas(utcnow()),
        "powod_odmowy": "",
        "nastepna_proba": formaty.data(nastepna) if nastepna else "",
        "link_faktury": str(obiekt.get("hosted_invoice_url") or "") or _odsylacz_planu(),
    }
    klucz = f"platnosc-nieudana:{obiekt.get('id')}:{obiekt.get('attempt_count') or 0}"
    await _do_kolejki(k.database, "platnosc-nieudana", k.kto, zmienne, klucz)


async def _wymaga_potwierdzenia(k: Kontekst) -> None:
    from nexus.platnosci import zdarzenia

    obiekt = k.obiekt
    strona = str(obiekt.get("hosted_invoice_url") or "")
    if not zdarzenia._subskrypcja_faktury(obiekt) or not strona:
        return
    plan_kod = zdarzenia._plan_z_faktury(k.ustawienia, obiekt) or k.przed.plan_kod or PLAN_DOMYSLNY
    zmienne = {
        "plan": nazwa_planu(plan_kod),
        "kwota": formaty.kwota(int(obiekt.get("amount_due") or 0), str(obiekt.get("currency") or "pln")),
        "link_faktury": strona,
        "numer_faktury": str(obiekt.get("number") or ""),
        "metoda_platnosci": "",
    }
    klucz = f"platnosc-wymaga-potwierdzenia:{obiekt.get('id')}"
    await _do_kolejki(k.database, "platnosc-wymaga-potwierdzenia", k.kto, zmienne, klucz)


async def _nadchodzace_odnowienie(k: Kontekst) -> None:
    """``invoice.upcoming``: zapowiedź wyłącznie dla planu rocznego (miesięczny nie dostaje)."""
    from nexus.platnosci import zdarzenia

    obiekt = k.obiekt
    subskrypcja = zdarzenia._subskrypcja_faktury(obiekt)
    if not subskrypcja or okres_rozliczenia(k.ustawienia, obiekt, k.przed) != "rok":
        return
    plan_kod = zdarzenia._plan_z_faktury(k.ustawienia, obiekt) or k.przed.plan_kod or PLAN_DOMYSLNY
    kiedy = _czas(obiekt.get("next_payment_attempt")) or okres_faktury(obiekt)[0] or k.przed.okres_do
    if kiedy is None:
        return
    zmienne = {
        "plan": nazwa_planu(plan_kod),
        "data_krotka": formaty.data_krotka(kiedy),
        "data_odnowienia": formaty.data(kiedy),
        "kwota": formaty.kwota(int(obiekt.get("amount_due") or obiekt.get("total") or 0)),
        "metoda_platnosci": "",
    }
    klucz = f"odnowienie-wkrotce:{subskrypcja}:{kiedy.date().isoformat()}"
    await _do_kolejki(k.database, "odnowienie-wkrotce", k.kto, zmienne, klucz)


def _plan_subskrypcji(ustawienia: UstawieniaPlatnosci, obiekt: dict[str, Any], przed: Migawka) -> str:
    for pozycja in ((obiekt.get("items") or {}).get("data")) or []:
        rozpoznany = ustawienia.plan_dla_ceny(_id((pozycja or {}).get("price")))
        if rozpoznany:
            return rozpoznany[0]
    plan = str((obiekt.get("metadata") or {}).get("plan") or "")
    return plan if pozycja_katalogu(plan) else przed.plan_kod or PLAN_DOMYSLNY


async def _koniec_okresu_probnego(k: Kontekst) -> None:
    """``customer.subscription.trial_will_end`` — trzy dni przed pierwszym obciążeniem karty."""
    obiekt = k.obiekt
    if (
        str(obiekt.get("status") or "") != "trialing"
        or obiekt.get("cancel_at_period_end")
        or obiekt.get("cancel_at")
    ):
        return
    koniec = _czas(obiekt.get("trial_end")) or k.przed.okres_do
    if koniec is None:
        return
    plan_kod = _plan_subskrypcji(k.ustawienia, obiekt, k.przed)
    okres = okres_rozliczenia(k.ustawienia, obiekt, k.przed)
    kwota = kwota_planu(k.ustawienia, plan_kod, okres, k.przed.miejsca)
    if kwota <= 0:
        logger.warning(
            "Brak kwoty %s:%s w NEXUS_PLATNOSCI_KWOTY — przypomnienie o końcu okresu próbnego pominięte.",
            plan_kod,
            okres,
        )
        return
    from nexus.portal import cykl_zycia

    # Bilans próby (S41, za przełącznikiem): liczba zadań od początku próby albo odsyłacz do przykładu.
    poczatek = _czas(obiekt.get("trial_start")) or k.przed.okres_od
    zmienne = {
        "plan": nazwa_planu(plan_kod),
        "data_konca": formaty.data(koniec),
        "data_konca_krotka": formaty.data_krotka(koniec),
        "kwota": formaty.kwota(kwota),
        "okres_opis": OKRESY[okres].co_ile,
        "metoda_platnosci": "",
        **await cykl_zycia.bilans_proby(k.database, k.kto.konto, poczatek),
    }
    klucz = f"okres-probny-konczy-sie:{_id(obiekt)}:{koniec.date().isoformat()}"
    await _do_kolejki(k.database, "okres-probny-konczy-sie", k.kto, zmienne, klucz)


async def _zmiana_subskrypcji(k: Kontekst) -> None:
    """Zmiana planu albo miejsc, rezygnacja i jej cofnięcie — z porównania stanu przed i po zapisie."""
    po = await migawka(k.database, k.uzytkownik)
    przed = k.przed
    if po is None or przed.status not in STATUSY_UPRAWNIAJACE or po.status not in STATUSY_UPRAWNIAJACE:
        return
    if (przed.plan_kod, przed.okres, przed.miejsca) != (po.plan_kod, po.okres, po.miejsca):
        await _plan_zmieniony(k, przed, po)
    if not przed.anuluj_na_koniec and po.anuluj_na_koniec:
        await _rezygnacja(k, po)
    elif przed.anuluj_na_koniec and not po.anuluj_na_koniec:
        await _wznowienie(k, po)


async def _plan_zmieniony(k: Kontekst, przed: Migawka, po: Migawka) -> None:
    kwota = kwota_planu(k.ustawienia, po.plan_kod, po.okres, po.miejsca)
    if po.okres_do is None or kwota <= 0:
        logger.warning("Zmiana planu %s bez daty odnowienia albo kwoty — wiadomość pominięta.", po.plan_kod)
        return
    zmienne = {
        "plan": nazwa_planu(po.plan_kod),
        "poprzedni_plan": nazwa_planu(przed.plan_kod) if przed.plan_kod != po.plan_kod else "",
        "czas": formaty.data_czas(utcnow()),
        "poprzedni_opis": opis_planu(k.ustawienia, przed.plan_kod, przed.okres or po.okres, przed.miejsca),
        "obecny_opis": opis_planu(k.ustawienia, po.plan_kod, po.okres, po.miejsca),
        "rozliczenie_zmiany": "",
        "data_odnowienia": formaty.data(po.okres_do),
        "kwota_odnowienia": formaty.kwota(kwota),
        "link_faktury": "",
    }
    await _do_kolejki(k.database, "plan-zmieniony", k.kto, zmienne, f"plan-zmieniony:{k.zdarzenie}")


async def _rezygnacja(k: Kontekst, po: Migawka) -> None:
    koniec = _czas(k.obiekt.get("cancel_at")) or po.okres_do
    if koniec is None:
        return
    grupa, nazwa = (
        await _grupa_zalozyciela(k.database, k.kto.konto) if po.plan_kod == PLAN_GRUPY else (False, "")
    )
    zmienne = {
        "plan": nazwa_planu(po.plan_kod),
        "data_konca": formaty.data(koniec),
        "zakres_bez_planu": zakres_bez_planu(),
        "grupa": grupa,
        "nazwa_grupy": nazwa,
    }
    await _do_kolejki(k.database, "rezygnacja-przyjeta", k.kto, zmienne, f"rezygnacja-przyjeta:{k.zdarzenie}")


async def _wznowienie(k: Kontekst, po: Migawka) -> None:
    kwota = kwota_planu(k.ustawienia, po.plan_kod, po.okres, po.miejsca)
    if po.okres_do is None or kwota <= 0:
        logger.warning(
            "Wznowienie planu %s bez daty odnowienia albo kwoty — wiadomość pominięta.", po.plan_kod
        )
        return
    zmienne = {
        "plan": nazwa_planu(po.plan_kod),
        "data_odnowienia": formaty.data(po.okres_do),
        "kwota_odnowienia": formaty.kwota(kwota),
        "metoda_platnosci": "",
    }
    await _do_kolejki(k.database, "plan-wznowiony", k.kto, zmienne, f"plan-wznowiony:{k.zdarzenie}")


async def _koniec_subskrypcji(k: Kontekst) -> None:
    """``customer.subscription.deleted`` — plan wybiera się ze stanu sprzed zdarzenia."""
    if k.przed.status not in STATUSY_UPRAWNIAJACE:
        return
    plan_kod = k.przed.plan_kod or _plan_subskrypcji(k.ustawienia, k.obiekt, k.przed)
    powod = str((k.obiekt.get("cancellation_details") or {}).get("reason") or "")
    grupa, nazwa = (
        await _grupa_zalozyciela(k.database, k.kto.konto) if plan_kod == PLAN_GRUPY else (False, "")
    )
    zmienne = {
        "plan": nazwa_planu(plan_kod),
        "data_konca": formaty.data(_czas(k.obiekt.get("ended_at")) or utcnow()),
        "powod_konca": "platnosc" if powod == "payment_failed" else "rezygnacja",
        "zakres_bez_planu": zakres_bez_planu(),
        "grupa": grupa,
        "nazwa_grupy": nazwa,
    }
    await _do_kolejki(k.database, "plan-zakonczony", k.kto, zmienne, f"plan-zakonczony:{_id(k.obiekt)}")


async def _zakup_jednorazowy(k: Kontekst) -> None:
    """Przedłużenie dostępu kwotą (``metadata.doladowanie``) po potwierdzonej wpłacie."""
    obiekt = k.obiekt
    metadane = obiekt.get("metadata") or {}
    if str(metadane.get("doladowanie") or "") != "1":
        return
    if str(obiekt.get("payment_status") or "") not in ("paid", "no_payment_required"):
        return
    kwota_gr = int(obiekt.get("amount_total") or metadane.get("kwota_gr") or 0)
    if kredyty.kredyty_za_kwote(kwota_gr) <= 0:
        return
    waluta = str(obiekt.get("currency") or "pln")
    podsumowanie = obiekt.get("total_details") or {}
    podatek = int(podsumowanie.get("amount_tax") or 0)
    rabat = int(podsumowanie.get("amount_discount") or 0)
    grupa, nazwa = await _grupa_zalozyciela(k.database, k.kto.konto)
    pozycja = {
        "opis": "Danaco Nexus — przedłużenie dostępu",
        "szczegol": "płatność jednorazowa",
        "kwota": formaty.kwota(int(obiekt.get("amount_subtotal") or kwota_gr), waluta),
    }
    zmienne = {
        "grupa": grupa,
        "nazwa_grupy": nazwa,
        "pozycje": [pozycja],
        "rabat": formaty.kwota(rabat, waluta) if rabat > 0 else "",
        "rabat_opis": "",
        "kwota": formaty.kwota(kwota_gr, waluta),
        "podatek": formaty.kwota(podatek, waluta) if podatek > 0 else "",
        "podatek_stawka": _stawka(podatek, kwota_gr),
        "metoda_platnosci": "",
        "data_platnosci": formaty.data_czas(_czas(obiekt.get("created")) or utcnow()),
        "numer_faktury": "",
        "link_faktury": "",
        "link_pdf": "",
    }
    await _do_kolejki(k.database, "dostep-przedluzony", k.kto, zmienne, f"dostep-przedluzony:{_id(obiekt)}")


_OBSLUGA = {
    "invoice.paid": _oplacona_faktura,
    "invoice.payment_failed": _nieudana_platnosc,
    "invoice.payment_action_required": _wymaga_potwierdzenia,
    "invoice.upcoming": _nadchodzace_odnowienie,
    "customer.subscription.trial_will_end": _koniec_okresu_probnego,
    "customer.subscription.updated": _zmiana_subskrypcji,
    "customer.subscription.deleted": _koniec_subskrypcji,
    "checkout.session.completed": _zakup_jednorazowy,
}


# --- zużycie dostępu ---------------------------------------------------------------------------------


async def po_obciazeniu(database: Database, konto: uuid.UUID) -> None:
    """Dostęp dobiega końca (85 %) albo się wyczerpał — najwyżej jedna wiadomość na okres.

    Okresem jest opłacony okres subskrypcji konta rozliczeniowego (``okres_do``); bez opłaconej
    subskrypcji wiadomości nie ma, bo nie ma czego odnowić.
    """
    if konto == ADMIN_OWNER:
        return
    try:
        stan = await kredyty.stan(database, konto)
        wyczerpany = stan.saldo < kredyty.PROG_ZLECENIA
        udzial = kredyty.udzial_zuzycia(stan)
        if not wyczerpany and udzial < kredyty.PROG_OSTRZEZENIA:
            return
        async with database.session() as session:
            subskrypcja = await session.scalar(
                select(Subskrypcja).where(Subskrypcja.uzytkownik == str(konto))
            )
        if (
            subskrypcja is None
            or subskrypcja.status not in STATUSY_UPRAWNIAJACE
            or subskrypcja.okres_do is None
        ):
            return
        kod = "dostep-wyczerpany" if wyczerpany else "dostep-konczy-sie"
        klucz = f"{kod}:{konto}:{subskrypcja.okres_do.date().isoformat()}"
        if await kolejka_poczty.jest(database, klucz):
            return
        kto = await odbiorca(database, konto)
        if kto is None:
            return
        zmienne: dict[str, Any] = {
            "plan": nazwa_planu(subskrypcja.plan_kod),
            "data_odnowienia": formaty.data(subskrypcja.okres_do),
            "minimum": formaty.kwota(kredyty.MINIMUM_DOLADOWANIA_GR),
        }
        if not wyczerpany:
            grupa, nazwa = await _grupa_zalozyciela(database, konto)
            zmienne.update(procent=formaty.procent(udzial), grupa=grupa, nazwa_grupy=nazwa)
        await _do_kolejki(database, kod, kto, zmienne, klucz)
    except Exception:  # noqa: BLE001 - wiadomość nie może zatrzymać naliczenia ani odmowy zlecenia
        logger.exception("Wiadomość o dostępie konta %s nie trafiła do kolejki.", konto)


# --- grupa ---------------------------------------------------------------------------------------------


def _skrot(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


async def zaproszenie_do_grupy(
    database: Database, grupa: Grupa, zapraszajacy: uuid.UUID, email: str, token: str, odsylacz: str
) -> bool:
    """Zaproszenie na adres z odsyłaczem z usługi zaproszeń; ``True``, gdy trafiło do kolejki."""
    try:
        async with database.session() as session:
            zalozyciel = await session.get(PortalUser, zapraszajacy)
        if zalozyciel is None:
            return False
        pozycja = pozycja_katalogu(PLAN_GRUPY)
        from nexus.platnosci.uprawnienia import opis_przestrzeni

        wygasa = utcnow() + timedelta(days=WAZNOSC_ZAPROSZENIA_DNI)
        zmienne = {
            "email": email,
            "zapraszajacy": (zalozyciel.name or "").strip() or zalozyciel.email,
            "zapraszajacy_email": zalozyciel.email,
            "nazwa_grupy": grupa.nazwa,
            "przestrzen": opis_przestrzeni(pozycja.przestrzen_mb if pozycja else 0),
            "link": odsylacz,
            "waznosc": formaty.liczebnik(WAZNOSC_ZAPROSZENIA_DNI, "dzień", "dni", "dni"),
            "data_waznosci": formaty.data(wygasa),
        }
        return await kolejka_poczty.zakolejkuj(
            database,
            "zaproszenie-do-grupy",
            email,
            zmienne,
            f"zaproszenie-do-grupy:{_skrot(token)}",
            zapraszajacy,
        )
    except Exception:  # noqa: BLE001 - zaproszenie działa i bez wiadomości: odsyłacz wraca do interfejsu
        logger.exception("Zaproszenie do grupy %s nie trafiło do kolejki poczty.", grupa.id)
        return False


async def grupa_opuszczona(
    database: Database, nazwa_grupy: str, grupa_id: uuid.UUID, czlonek: uuid.UUID, rozwiazana: bool
) -> None:
    """Członek odłączony przez założyciela albo grupa rozwiązana (nie przy własnym wyjściu)."""
    try:
        kto = await odbiorca(database, czlonek)
        if kto is None:
            return
        teraz = utcnow()
        zmienne = {
            "nazwa_grupy": nazwa_grupy,
            "rozwiazana": rozwiazana,
            "czas": formaty.data_czas(teraz),
            "zakres_bez_planu": zakres_bez_planu(),
        }
        klucz = f"grupa-opuszczona:{grupa_id}:{czlonek}:{teraz.isoformat()}"
        await _do_kolejki(database, "grupa-opuszczona", kto, zmienne, klucz)
    except Exception:  # noqa: BLE001 - zmiana w grupie już zaszła
        logger.exception("Wiadomość o odłączeniu od grupy %s nie trafiła do kolejki.", grupa_id)


async def grupa_nowy_zalozyciel(
    database: Database, grupa: Grupa, poprzedni: uuid.UUID, nowy: uuid.UUID
) -> None:
    """Nowy założyciel dowiaduje się, że praca grupy schodzi teraz z jego planu i puli."""
    from nexus.platnosci.grupy import czlonkowie, miejsca_grupy

    try:
        kto = await odbiorca(database, nowy)
        if kto is None:
            return
        async with database.session() as session:
            dawny = await session.get(PortalUser, poprzedni)
            subskrypcja = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == str(nowy)))
        if subskrypcja is None or subskrypcja.okres_do is None:
            logger.warning("Nowy założyciel grupy %s bez okresu planu — wiadomość pominięta.", grupa.id)
            return
        opis_dawnego = ""
        if dawny is not None:
            opis_dawnego = (
                f"{dawny.name.strip()} ({dawny.email})" if (dawny.name or "").strip() else dawny.email
            )
        teraz = utcnow()
        skladu = len(await czlonkowie(database, grupa.id))
        zmienne = {
            "nazwa_grupy": grupa.nazwa,
            "poprzedni_zalozyciel": opis_dawnego or "poprzedni założyciel",
            "czas": formaty.data_czas(teraz),
            "czlonkowie_opis": formaty.liczebnik(skladu, "osoba", "osoby", "osób"),
            "miejsca_opis": formaty.liczebnik(
                await miejsca_grupy(database, nowy), "miejsce", "miejsca", "miejsc"
            ),
            "data_odnowienia": formaty.data(subskrypcja.okres_do),
        }
        klucz = f"grupa-nowy-zalozyciel:{grupa.id}:{nowy}:{teraz.isoformat()}"
        await _do_kolejki(database, "grupa-nowy-zalozyciel", kto, zmienne, klucz)
    except Exception:  # noqa: BLE001 - rola jest już przekazana
        logger.exception("Wiadomość o nowym założycielu grupy %s nie trafiła do kolejki.", grupa.id)
