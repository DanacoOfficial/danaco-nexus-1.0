# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/mailboxes.py
# Responsibility:   Implements mailboxes.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Adres konta jest skrzynką Nexus Mail: nazwa, dostępność, rezerwacja i założenie skrzynki (ADR-0010).

Przy rejestracji użytkownik wybiera nazwę, a konto dostaje adres ``<nazwa>@<poczta_domena_kont>`` — to jego
login i skrzynka. **Reguły nazw ma jedno źródło: Nexus Mail.** Home sprawdza lokalnie tylko format (długość,
znaki, separatory, litera) i pyta płaszczyznę sterowania Mail o resztę — nazwy zastrzeżone, łudząco podobne
i zajęte (``GET /v1/service/addresses/<nazwa>``); komunikaty po polsku są w Home.

Rejestracja nie trzyma otwartej transakcji podczas wywołań HTTP: ``zarezerwuj`` zapisuje nazwę w krótkiej
transakcji (klucz główny rozstrzyga równoległe zgłoszenia), potem Home woła Mail
(``POST <MAIL_URL>/v1/service/accounts/<sub>/mailbox`` z ``Authorization: Bearer <klucz usługi Home>``
i treścią ``{"nazwa", "nazwa_wyswietlana"}``), a konto zapisuje drugą krótką transakcją, która zwalnia
rezerwację. Gdy zapis konta się nie powiedzie po założeniu skrzynki, Home natychmiast woła
``DELETE <MAIL_URL>/v1/service/accounts/<sub>`` (``usun_skrzynke``); uzgodnienie Mail (``konto_nieznane``)
zostaje drugą linią.
"""

from __future__ import annotations

import logging
import re
import unicodedata
import uuid
from collections.abc import Awaitable, Callable
from datetime import timedelta
from typing import Any
from urllib.parse import quote

import httpx
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_accounts import accounts as konta
from nexus_accounts import app_events as zdarzenia_aplikacji
from nexus_accounts.accounts import BladKonta
from nexus_home.config import Settings
from nexus_home.db import Database, utcnow
from nexus_home.models.accounts import PortalUser
from nexus_home.models.reservations_names import RezerwacjaNazwy

logger = logging.getLogger(__name__)

MIN_NAZWA = 3
MAKS_NAZWA = 40
CZAS_ZAPYTANIA_S = 5.0
CZAS_ZALOZENIA_S = 15.0
#: Jak długo rezerwacja nazwy blokuje ją innym, jeśli proces rejestracji przerwie się bez zwolnienia.
WAZNOSC_REZERWACJI = timedelta(minutes=2)
DOZWOLONE = re.compile(r"^[a-z0-9._-]+$")

KOMUNIKATY = {
    "za-krotka": f"Nazwa musi mieć co najmniej {MIN_NAZWA} znaki.",
    "za-dluga": f"Nazwa może mieć najwyżej {MAKS_NAZWA} znaków.",
    "znaki": "Użyj małych liter bez polskich znaków, cyfr oraz znaków . - _",
    "separatory": "Kropka, myślnik i podkreślnik nie mogą stać na brzegach nazwy ani obok siebie.",
    "tylko-cyfry": "Nazwa musi zawierać literę.",
    "zastrzezona": "Ta nazwa jest zastrzeżona.",
    "podobna": "Ta nazwa jest zbyt podobna do nazwy zastrzeżonej.",
    "zajeta": "Ten adres jest niedostępny. Adres usuniętego konta pozostaje zarezerwowany przez 365 dni.",
    "odrzucona": "Nexus Mail nie przyjął tej nazwy. Wybierz inną.",
}
#: Powód w odpowiedzi dostępności (umowa ``konta``): ``zajety``, ``zastrzezony``, ``zla_nazwa``.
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
#: ``reasonCode`` płaszczyzny sterowania Mail → kod Home.
KODY_MAIL = {
    "too-short": "za-krotka",
    "too-long": "za-dluga",
    "invalid-characters": "znaki",
    "invalid-dots": "separatory",
    "numeric-only": "tylko-cyfry",
    "reserved": "zastrzezona",
    "confusable": "podobna",
    "taken": "zajeta",
}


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


def powod_formatu(nazwa: str) -> str | None:
    """Kod błędu formatu nazwy (jedyna kontrola lokalna) albo ``None``; resztę ocenia Nexus Mail."""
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
    return None


def w_domenie_kont(email: str, settings: Settings) -> bool:
    """Czy adres należy do domeny kont Home (``@nexus.mail.pl``)."""
    domena = settings.poczta_domena_kont
    return bool(domena) and email.strip().lower().endswith(f"@{domena}")


def mail_skonfigurowany(settings: Settings) -> bool:
    """Czy etap ma adres Nexus Mail i klucz usługi Home (zakładanie skrzynek, dostępność)."""
    return bool(settings.mail_url) and bool(zdarzenia_aplikacji.sekret(settings.mail_sekret_plik))


def _naglowki_mail(settings: Settings) -> dict[str, str]:
    token = zdarzenia_aplikacji.sekret(settings.mail_sekret_plik)
    return {"Authorization": f"Bearer {token}", "X-Nexus-Actor": "nexus-home"}


async def _zajety_w_home(database: Database, adres_konta: str, nazwa: str, sub: uuid.UUID | None) -> bool:
    """Czy adres ma konto Home albo cudzą, ważną rezerwację (rejestracja w toku)."""
    async with database.session() as session:
        konta = await session.scalar(
            select(func.count()).select_from(PortalUser).where(PortalUser.email == adres_konta)
        )
        rezerwacja = await session.get(RezerwacjaNazwy, nazwa)
    if konta:
        return True
    return rezerwacja is not None and rezerwacja.wygasa_at > utcnow() and rezerwacja.sub != sub


async def _powod_mail(
    settings: Settings, nazwa: str, transport: httpx.AsyncBaseTransport | None
) -> str | None:
    """Kod Home z odpowiedzi Mail albo ``None``, gdy nazwa jest wolna lub Mail nie odpowiada.

    Wywołuje ``GET <MAIL_URL>/v1/service/addresses/<nazwa>`` (klucz usługi Home): odpowiedź
    ``{"dostepny", "powod"}`` z kodami ``too-short``, ``too-long``, ``invalid-characters``, ``invalid-dots``,
    ``numeric-only``, ``reserved``, ``confusable``, ``taken``. Adres usuniętego konta jest zarezerwowany
    365 dni i Mail zgłasza go jako ``taken`` albo ``reserved``. Brak odpowiedzi nie blokuje
    podpowiedzi dostępności; rejestracja i tak zależy od Mail (503).
    """
    if not mail_skonfigurowany(settings):
        return None
    try:
        async with httpx.AsyncClient(timeout=CZAS_ZAPYTANIA_S, transport=transport) as http:
            odpowiedz = await http.get(
                f"{settings.mail_url}/v1/service/addresses/{quote(nazwa, safe='')}",
                headers=_naglowki_mail(settings),
            )
        dane: Any = odpowiedz.json() if odpowiedz.status_code == 200 else None
    except (httpx.HTTPError, ValueError):
        return None
    if not isinstance(dane, dict) or "dostepny" not in dane or dane["dostepny"]:
        return None
    return KODY_MAIL.get(str(dane.get("powod")), "zajeta")


async def dostepnosc(
    settings: Settings,
    database: Database,
    nazwa: str,
    transport: httpx.AsyncBaseTransport | None = None,
    sub: uuid.UUID | None = None,
) -> str | None:
    """Kod odrzucenia nazwy (format, konta i rezerwacje Home, reguły i rejestr Mail) albo ``None``.

    ``sub`` to konto, które właśnie rezerwuje nazwę: jego rezerwacja nie blokuje samej siebie.
    „Zajęta” nie zdradza, czy blokuje konto, karencja skrzynki czy rejestr Mail.
    """
    n = normalizuj(nazwa)
    powod = powod_formatu(n)
    if powod is not None:
        return powod
    if await _zajety_w_home(database, f"{n}@{settings.poczta_domena_kont}", n, sub):
        return "zajeta"
    return await _powod_mail(settings, n, transport)


async def zarezerwuj(database: Database, nazwa: str, sub: uuid.UUID) -> None:
    """Rezerwuje nazwę krótką transakcją; zajęta (cudza rezerwacja) daje ``BladNazwy("zajeta")``."""
    teraz = utcnow()
    try:
        async with database.session() as session:
            await session.execute(delete(RezerwacjaNazwy).where(RezerwacjaNazwy.wygasa_at < teraz))
            session.add(
                RezerwacjaNazwy(
                    nazwa=nazwa, sub=sub, utworzona_at=teraz, wygasa_at=teraz + WAZNOSC_REZERWACJI
                )
            )
    except IntegrityError as blad:
        raise BladNazwy("zajeta") from blad


async def zwolnij(database: Database, nazwa: str, sub: uuid.UUID) -> None:
    """Zwalnia rezerwację tego konta (idempotentnie)."""
    async with database.session() as session:
        await session.execute(
            delete(RezerwacjaNazwy).where(RezerwacjaNazwy.nazwa == nazwa, RezerwacjaNazwy.sub == sub)
        )


async def zaloz_skrzynke(
    settings: Settings,
    konto: uuid.UUID,
    nazwa: str,
    nazwa_wyswietlana: str,
    transport: httpx.AsyncBaseTransport | None = None,
) -> str:
    """Prosi Nexus Mail o skrzynkę konta; zwraca adres skrzynki albo rzuca wyjątek.

    ``BladNazwy`` (409 ``adres_zajety`` i ``konto_ma_skrzynke``, 422 — reguły nazw Mail),
    ``PocztaNiedostepna`` (brak adresu lub klucza usługi, błąd połączenia, 401, 5xx).
    """
    if not mail_skonfigurowany(settings):
        raise PocztaNiedostepna("Nexus Mail nie jest skonfigurowany (adres i klucz usługi)")
    tresc: dict[str, str] = {"nazwa": nazwa}
    if nazwa_wyswietlana.strip():
        tresc["nazwa_wyswietlana"] = nazwa_wyswietlana.strip()[:200]
    try:
        async with httpx.AsyncClient(timeout=CZAS_ZALOZENIA_S, transport=transport) as http:
            odpowiedz = await http.post(
                f"{settings.mail_url}/v1/service/accounts/{konto}/mailbox",
                headers=_naglowki_mail(settings),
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


async def usun_skrzynke(
    settings: Settings, konto: uuid.UUID, transport: httpx.AsyncBaseTransport | None = None
) -> bool:
    """Natychmiast usuwa skrzynkę założoną dla konta, które nie powstało; ``True``, gdy skrzynki już nie ma.

    Wywołuje ``DELETE <MAIL_URL>/v1/service/accounts/<sub>`` (204, idempotentne; 200 i 404 = już nie ma).
    Błąd nie przerywa obsługi rejestracji: skrzynkę usunie wtedy uzgodnienie Mail (``konto_nieznane``).
    """
    if not mail_skonfigurowany(settings):
        return False
    try:
        async with httpx.AsyncClient(timeout=CZAS_ZALOZENIA_S, transport=transport) as http:
            odpowiedz = await http.delete(
                f"{settings.mail_url}/v1/service/accounts/{konto}", headers=_naglowki_mail(settings)
            )
    except httpx.HTTPError as blad:
        logger.warning("Nie usunięto osieroconej skrzynki konta %s: %s", konto, type(blad).__name__)
        return False
    if odpowiedz.status_code in (200, 202, 204, 404):
        return True
    logger.warning("Nexus Mail nie usunął osieroconej skrzynki konta %s (%s)", konto, odpowiedz.status_code)
    return False


async def zaloz_konto_ze_skrzynka(
    database: Database,
    settings: Settings,
    *,
    adres: str,
    nazwa: str,
    haslo: str,
    imie: str = "",
    firma: str = "",
    kontaktowy: str = "",
    transport: httpx.AsyncBaseTransport | None = None,
    po_utworzeniu: Callable[[AsyncSession, PortalUser], Awaitable[None]] | None = None,
) -> PortalUser:
    """Jedyna ścieżka założenia konta: rejestracja (``api/account``) i ``nexus-home-cli konta-startowe``.

    Z domeną kont: rezerwacja nazwy (krótka transakcja), skrzynka w Nexus Mail, zapis konta
    (krótka transakcja).
    Błąd w dowolnym kroku zwalnia rezerwację i usuwa założoną skrzynkę, więc nie zostaje ani konto bez
    skrzynki, ani skrzynka bez konta. Bez domeny kont (etap bez Nexus Mail) zapisuje samo konto.
    ``po_utworzeniu`` dopisuje do tej samej transakcji dalsze zapisy (zgody, dziennik, sesję).
    """
    domena = bool(settings.poczta_domena_kont)
    sub = uuid.uuid4()
    zarezerwowana = skrzynka_zalozona = konto_zapisane = False
    try:
        if domena:
            await zarezerwuj(database, nazwa, sub)
            zarezerwowana = True
            # Flaga przed wywołaniem: po przekroczeniu czasu albo błędzie 5xx Mail mógł już założyć skrzynkę,
            # więc kompensacja (DELETE po świeżym ``sub``, idempotentne) obejmuje także nieudane wywołanie.
            skrzynka_zalozona = True
            await zaloz_skrzynke(settings, sub, nazwa, imie, transport)
        async with database.session() as session:
            konto = await konta.utworz_konto(session, adres, haslo, imie, firma, sub)
            konto.adres_kontaktowy = kontaktowy
            if domena:
                # Adres jest skrzynką, więc nie ma czego potwierdzać odsyłaczem na ten sam adres.
                konto.email_confirmed_at = utcnow()
            if po_utworzeniu is not None:
                await po_utworzeniu(session, konto)
        konto_zapisane = True
        return konto
    finally:
        # Po niepowodzeniu: osierocona skrzynka znika od razu (drugą linią jest uzgodnienie Mail),
        # a rezerwacja zawsze się zwalnia — po sukcesie nazwę trzyma już konto.
        if skrzynka_zalozona and not konto_zapisane:
            await usun_skrzynke(settings, sub, transport)
        if zarezerwowana:
            await zwolnij(database, nazwa, sub)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
