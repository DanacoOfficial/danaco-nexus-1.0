"""Adres konta jest skrzynką Nexus Mail: nazwa, dostępność i założenie skrzynki przy rejestracji (ADR-0010).

Przy rejestracji użytkownik wybiera nazwę, a konto dostaje adres ``<nazwa>@<poczta_domena_kont>`` — to jego login
i skrzynka. Zasady nazwy są te same co w płaszczyźnie sterowania Nexus Mail
(``serwer/apps/control-plane/src/mailboxes/address-policy.ts``): 3–40 znaków, małe litery, cyfry, ``.``, ``-``
i ``_``, bez separatorów na brzegach i obok siebie, z co najmniej jedną literą, poza nazwami zastrzeżonymi
i łudząco podobnymi do nich. Dostępność sprawdza Home (konta) i — gdy etap ma adres Nexus Mail — płaszczyzna
sterowania (``GET /v1/mailboxes/availability``).

Skrzynkę zakłada Mail na żądanie Home (umowa ``umowy/skrzynki``): ``POST <MAIL_URL>/v1/service/accounts/<sub>/mailbox``
z ``Authorization: Bearer <klucz usługi Home>`` i treścią ``{"nazwa", "nazwa_wyswietlana"}``. Home woła ją raz,
przy rejestracji, zanim zapisze konto: gdy poczta nie odpowiada, konto nie powstaje (``PocztaNiedostepna``).
"""

from __future__ import annotations

import re
import unicodedata
import uuid
from typing import Any

import httpx
from sqlalchemy import func, select

from nexus_home import zdarzenia_aplikacji
from nexus_home.config import Settings
from nexus_home.db import Database
from nexus_home.konta import BladKonta
from nexus_home.models.konta import PortalUser
from nexus_home.models.zdarzenia_aplikacji import CEL_MAIL

MIN_NAZWA = 3
MAKS_NAZWA = 40
CZAS_ZAPYTANIA_S = 5.0
CZAS_ZALOZENIA_S = 15.0
DOZWOLONE = re.compile(r"^[a-z0-9._-]+$")
#: Nazwy ról, bezpieczeństwa i marki; lista jak ``RESERVED_LOCAL_PARTS`` w płaszczyźnie sterowania Mail.
ZASTRZEZONE = frozenset(
    (
        "abuse admin administrator hostmaster postmaster webmaster security noc root sysadmin support help info "
        "noreply no-reply donotreply do-not-reply mailer-daemon daemon bounce bounces dmarc tlsrpt mta-sts "
        "autoconfig autodiscover billing payments legal privacy gdpr rodo compliance sales marketing press jobs "
        "careers contact kontakt biuro office team staff system service services account accounts verify "
        "verification login signin password reset recovery notifications alerts status www mail email smtp imap "
        "pop pop3 jmap caldav carddav ftp api test owner nexus nexusmail nexus-mail danaco danaco-nexus "
        "danaconexus copilot assistant"
    ).split()
)

KOMUNIKATY = {
    "za-krotka": f"Nazwa musi mieć co najmniej {MIN_NAZWA} znaki.",
    "za-dluga": f"Nazwa może mieć najwyżej {MAKS_NAZWA} znaków.",
    "znaki": "Użyj małych liter bez polskich znaków, cyfr oraz znaków . - _",
    "separatory": "Kropka, myślnik i podkreślnik nie mogą stać na początku ani na końcu nazwy ani obok siebie.",
    "tylko-cyfry": "Nazwa musi zawierać literę.",
    "zastrzezona": "Ta nazwa jest zastrzeżona.",
    "podobna": "Ta nazwa jest zbyt podobna do nazwy zastrzeżonej.",
    "zajeta": "Ten adres jest niedostępny.",
    "odrzucona": "Nexus Mail nie przyjął tej nazwy. Wybierz inną.",
}
#: Powód odrzucenia nazwy w odpowiedzi dostępności (umowa ``konta``: ``zajety``, ``zastrzezony``, ``zla_nazwa``).
POWOD_UMOWY = {
    "za-krotka": "zla_nazwa",
    "za-dluga": "zla_nazwa",
    "znaki": "zla_nazwa",
    "separatory": "zla_nazwa",
    "tylko-cyfry": "zla_nazwa",
    "zastrzezona": "zastrzezony",
    "podobna": "zastrzezony",
    "zajeta": "zajety",
    "odrzucona": "zla_nazwa",
}
#: Odrzucenia, które rejestracja zgłasza jako 409 (adres zajęty albo zastrzeżony), a nie błąd formularza.
KODY_KONFLIKTU = frozenset({"zastrzezona", "podobna", "zajeta"})


class BladNazwy(BladKonta):
    """Nazwa skrzynki nie spełnia zasad albo jest zajęta; ``kod`` wskazuje powód."""

    def __init__(self, kod: str) -> None:
        super().__init__(KOMUNIKATY[kod])
        self.kod = kod


class PocztaNiedostepna(RuntimeError):
    """Nexus Mail nie odpowiada albo odrzuca wywołanie usługowe; konto nie powstaje."""


def normalizuj(nazwa: str) -> str:
    """Nazwa po NFKC, bez spacji na brzegach, małymi literami (jak ``normalizeLocalPart`` w Mail)."""
    return unicodedata.normalize("NFKC", nazwa).strip().lower()


def _szkielet(nazwa: str) -> str:
    """Znaki wyglądające podobnie zwija do jednego (``rn``/``m``, ``0``/``o``, ``1``/``l``/``i``)."""
    wynik = nazwa.lower().replace("rn", "m").replace("vv", "w").replace("cl", "d")
    wynik = wynik.replace("0", "o").replace("5", "s")
    wynik = re.sub(r"[1il|]", "l", wynik)
    return re.sub(r"[._-]", "", wynik)


_SZKIELETY_ZASTRZEZONYCH = frozenset(_szkielet(nazwa) for nazwa in ZASTRZEZONE)


def powod_odrzucenia(nazwa: str) -> str | None:
    """Kod powodu, dla którego nazwy nie wolno zająć, albo ``None``."""
    n = normalizuj(nazwa)
    if len(n) < MIN_NAZWA:
        return "za-krotka"
    if len(n) > MAKS_NAZWA:
        return "za-dluga"
    if not DOZWOLONE.match(n):
        return "znaki"
    if re.search(r"^[._-]|[._-]$|[._-]{2}", n):
        return "separatory"
    if re.fullmatch(r"[0-9._-]+", n):
        return "tylko-cyfry"
    if n in ZASTRZEZONE:
        return "zastrzezona"
    if _szkielet(n) in _SZKIELETY_ZASTRZEZONYCH:
        return "podobna"
    return None


def sprawdz_nazwe(nazwa: str) -> str:
    """Nazwa po normalizacji albo ``BladNazwy``."""
    powod = powod_odrzucenia(nazwa)
    if powod is not None:
        raise BladNazwy(powod)
    return normalizuj(nazwa)


def w_domenie_kont(email: str, settings: Settings) -> bool:
    """Czy adres należy do domeny kont Home (``@nexus.mail.pl``)."""
    domena = settings.poczta_domena_kont
    return bool(domena) and email.strip().lower().endswith(f"@{domena}")


async def _zajety_w_home(database: Database, adres_konta: str) -> bool:
    async with database.session() as session:
        wynik = await session.scalar(
            select(func.count()).select_from(PortalUser).where(PortalUser.email == adres_konta)
        )
    return bool(wynik)


async def _zajety_w_mail(
    settings: Settings, nazwa: str, transport: httpx.AsyncBaseTransport | None
) -> bool | None:
    """Odpowiedź płaszczyzny sterowania Mail: ``True`` zajęty, ``False`` wolny, ``None`` — brak odpowiedzi."""
    if not zdarzenia_aplikacji.cele_dostepne(settings)[CEL_MAIL]:
        return None
    token = zdarzenia_aplikacji.sekret(settings.mail_sekret_plik)
    try:
        async with httpx.AsyncClient(timeout=CZAS_ZAPYTANIA_S, transport=transport) as http:
            odpowiedz = await http.get(
                f"{settings.mail_url}/v1/mailboxes/availability",
                params={"localPart": nazwa, "domain": settings.poczta_domena_kont},
                headers={"Authorization": f"Bearer {token}", "X-Nexus-Actor": "nexus-home"},
            )
        dane: Any = odpowiedz.json() if odpowiedz.status_code == 200 else None
    except (httpx.HTTPError, ValueError):
        return None
    if not isinstance(dane, dict) or "available" not in dane:
        return None
    return not bool(dane["available"])


async def dostepnosc(
    settings: Settings,
    database: Database,
    nazwa: str,
    transport: httpx.AsyncBaseTransport | None = None,
) -> str | None:
    """Kod odrzucenia nazwy (zasady, konta Home, a przy skonfigurowanym Mail także jego rejestr) albo ``None``.

    „Zajęta” nie zdradza, czy blokuje konto, karencja skrzynki czy rejestr Mail.
    """
    n = normalizuj(nazwa)
    powod = powod_odrzucenia(n)
    if powod is not None:
        return powod
    if await _zajety_w_home(database, f"{n}@{settings.poczta_domena_kont}"):
        return "zajeta"
    if await _zajety_w_mail(settings, n, transport):
        return "zajeta"
    return None


async def zaloz_skrzynke(
    settings: Settings,
    konto: uuid.UUID,
    nazwa: str,
    nazwa_wyswietlana: str,
    transport: httpx.AsyncBaseTransport | None = None,
) -> str:
    """Prosi Nexus Mail o skrzynkę konta; zwraca adres skrzynki albo rzuca wyjątek.

    ``BladNazwy`` (409 ``adres_zajety`` i ``konto_ma_skrzynke``, 422 — reguły nazw Mail), ``PocztaNiedostepna``
    (brak adresu lub klucza usługi, błąd połączenia, 401, 5xx).
    """
    if not zdarzenia_aplikacji.cele_dostepne(settings)[CEL_MAIL]:
        raise PocztaNiedostepna("Nexus Mail nie jest skonfigurowany (adres i klucz usługi)")
    tresc: dict[str, str] = {"nazwa": nazwa}
    if nazwa_wyswietlana.strip():
        tresc["nazwa_wyswietlana"] = nazwa_wyswietlana.strip()[:200]
    try:
        async with httpx.AsyncClient(timeout=CZAS_ZALOZENIA_S, transport=transport) as http:
            odpowiedz = await http.post(
                f"{settings.mail_url}/v1/service/accounts/{konto}/mailbox",
                headers={
                    "Authorization": f"Bearer {zdarzenia_aplikacji.sekret(settings.mail_sekret_plik)}",
                    "X-Nexus-Actor": "nexus-home",
                },
                json=tresc,
            )
    except httpx.HTTPError as blad:
        raise PocztaNiedostepna(f"brak połączenia z Nexus Mail ({type(blad).__name__})") from blad
    if odpowiedz.status_code in (200, 201):
        try:
            adres = str(odpowiedz.json()["adres"]).lower()
        except (ValueError, KeyError, TypeError) as blad:
            raise PocztaNiedostepna("odpowiedź Nexus Mail bez adresu skrzynki") from blad
        if adres != f"{nazwa}@{settings.poczta_domena_kont}":
            raise PocztaNiedostepna("Nexus Mail założył skrzynkę o innym adresie niż zamówiony")
        return adres
    if odpowiedz.status_code == 409:
        raise BladNazwy("zajeta")
    if odpowiedz.status_code == 422:
        raise BladNazwy("odrzucona")
    raise PocztaNiedostepna(f"Nexus Mail odpowiedział {odpowiedz.status_code}")
