# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/app_events.py
# Responsibility:   Implements app_events.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zdarzenia konta Home do aplikacji platformy (Nexus, Sync, Mail), trwała kolejka i ponowienia (ADR-0011).

Umowa ``umowy/konta/openapi.yaml`` (webhook ``zdarzeniaKonta``). Dwa zdarzenia:

* ``konto_usuniete`` (Nexus, Mail): konto usunięte na prośbę użytkownika, aplikacja natychmiast usuwa
  wszystkie jego dane, także wpisy własnego dziennika audytowego. Dla Sync wykonaniem jest istniejąca
  kolejka ``sync_usuwanie`` (``/wewnetrzne/konta/<sub>/usun``), więc w tej kolejce Sync dostaje tylko drugie
  zdarzenie;
* ``dane_ponad_plan_do_usuniecia`` (Nexus, Sync, Mail): 30 dni po utracie płatnego planu
  (``zachowanie_danych``) konto przechodzi na plan ``free``, a aplikacja usuwa dane ponad jego limity
  (``plan_docelowy`` i ``limity`` w treści). Konto, skrzynka i poczta zostają.

Home wysyła ``POST <adres aplikacji><SCIEZKI[cel]>`` z nagłówkiem ``X-Nexus-Sekret`` (osobny sekret każdej
aplikacji) i treścią ``{"id", "zdarzenie", "sub", "czas", "plan_docelowy"?, "limity"?}``. Adres to jej
adres wewnętrzny (pętla zwrotna; publiczny serwer Caddy tych tras nie wystawia):
``DANACO_NEXUS_1_HOME_NEXUS_URL``,
``DANACO_NEXUS_1_HOME_SYNC_URL``, ``DANACO_NEXUS_1_HOME_MAIL_URL``. ``id`` jest ten sam przy każdej próbie.
Aplikacja odpowiada
200 (albo 202/204) po wykonaniu — także 200 z ``wykonano: false`` (konto właściciela instalacji) to
dostarczenie; każda inna odpowiedź i błąd połączenia to ponowienie po 1, 10 i 60 minutach, a potem co godzinę
do skutku. Usunięcie danych jest obowiązkiem, więc wpis nie wypada z kolejki po żadnej liczbie prób (po
``MAKS_PROB`` dziennik dostaje błąd). Kontrola: ``nexus-home-cli zdarzenia-aplikacji kontrola``.
"""

from __future__ import annotations

import asyncio
import logging
import uuid
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

import httpx
from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_home.config import Settings
from nexus_home.db import Database, utcnow
from nexus_home.models.events_app import CEL_MAIL, CEL_NEXUS, CEL_SYNC, CELE, ZdarzenieAplikacji

logger = logging.getLogger(__name__)

NAGLOWEK_SEKRETU = "X-Nexus-Sekret"
#: Trasa odbioru zdarzeń w każdej aplikacji; Nexus ma ją pod prefiksem ``/api`` (umowa ``konta``).
SCIEZKI = {
    CEL_NEXUS: "/api/wewnetrzne/zdarzenia-konta",
    CEL_SYNC: "/wewnetrzne/zdarzenia-konta",
    CEL_MAIL: "/wewnetrzne/zdarzenia-konta",
}
POTWIERDZENIA = frozenset({200, 202, 204})
CZAS_ZADANIA_S = 10.0
#: Po tylu nieudanych próbach dziennik dostaje błąd, a kontrola zgłasza wpis; ponawianie trwa dalej.
MAKS_PROB = 20
ZAJECIE = timedelta(minutes=5)
ALARM_PO = timedelta(hours=48)
ZACHOWAJ_WYKONANE = timedelta(days=30)
PACZKA = 100
PRZERWY_MIN = (1, 10, 60)


#: Odpowiedzi aplikacji, po których ponawianie nie ma sensu: zdarzenie jest błędne albo nieznane.
ODMOWY_TRWALE = frozenset({400, 404, 410, 422})


class BladZdarzenia(RuntimeError):
    """Aplikacja nie potwierdziła zdarzenia (ponowienie)."""


class OdmowaTrwala(BladZdarzenia):
    """Aplikacja odmówiła na stałe: wpis kończy ponawianie, a kontrola go zgłasza."""


class Wstrzymanie(BladZdarzenia):
    """Aplikacja częściowo wykonała zdarzenie i wstrzymała resztę (409, ``legal-hold``).

    Nexus Mail przy ``konto_usuniete`` usuwa już całe konto poza skrzynką pod blokadą prawną, a 409 mówi,
    że skrzynka została. To nie jest „nic nie zrobiono” ani awaria: Home ponawia zdarzenie raz na dobę
    wyłącznie do zdjęcia blokady (wtedy Mail usuwa skrzynkę i odpowiada 200), nie zwiększa licznika prób
    i nie wywołuje alarmu kontroli — blokadę zdejmuje prawnik, a nie operator.
    """


#: Początek komunikatu wpisu wstrzymanego; po nim kontrola odróżnia wstrzymanie od awarii.
ZNACZNIK_WSTRZYMANIA = "wstrzymane:"
PRZERWA_WSTRZYMANIA = timedelta(hours=24)


def przerwa(proby: int) -> timedelta:
    """Przerwa po ``proby`` nieudanych próbach: 1, 10 i 60 minut, potem co godzinę."""
    return timedelta(minutes=PRZERWY_MIN[min(max(proby, 1), len(PRZERWY_MIN)) - 1])


def sekret(plik: Path) -> str:
    """Sekret z pliku; pusty, gdy pliku nie ma albo nie da się go czytać."""
    try:
        return plik.read_text(encoding="utf-8").strip()
    except OSError:
        return ""


def _adres_bazowy(settings: Settings, cel: str) -> str:
    return {CEL_NEXUS: settings.nexus_url, CEL_SYNC: settings.sync_url, CEL_MAIL: settings.mail_url}[cel]


def _plik_sekretu(settings: Settings, cel: str) -> Path:
    """Osobny sekret odbioru zdarzeń konta aplikacji (nie sekret pozostałych tras)."""
    return {
        CEL_NEXUS: settings.zdarzenia_nexus_sekret_plik,
        CEL_SYNC: settings.zdarzenia_sync_sekret_plik,
        CEL_MAIL: settings.zdarzenia_mail_sekret_plik,
    }[cel]


def cele_dostepne(settings: Settings) -> dict[str, bool]:
    """Które aplikacje mają adres i sekret; zdarzenia do pozostałych czekają w kolejce."""
    return {
        cel: bool(_adres_bazowy(settings, cel)) and bool(sekret(_plik_sekretu(settings, cel))) for cel in CELE
    }


def klucz_zdarzenia(cel: str, typ: str, konto: uuid.UUID, okres: str = "") -> str:
    """Klucz wpisu; ``okres`` odróżnia powtarzalne zdarzenia (np. kolejny koniec zachowania danych)."""
    return f"{cel}:{typ}:{konto}:{okres}"[:160]


async def zglos(
    session: AsyncSession,
    cel: str,
    typ: str,
    konto: uuid.UUID,
    tresc: dict[str, Any] | None = None,
    okres: str = "",
) -> bool:
    """Zapisuje zdarzenie w kolejce (w transakcji zdarzenia konta); ``False``, gdy taki wpis już jest."""
    klucz = klucz_zdarzenia(cel, typ, konto, okres)
    if await session.scalar(select(ZdarzenieAplikacji.id).where(ZdarzenieAplikacji.klucz == klucz)):
        return False
    teraz = utcnow()
    session.add(
        ZdarzenieAplikacji(
            id=uuid.uuid4(),
            klucz=klucz,
            cel=cel,
            typ=typ,
            konto_id=konto,
            tresc=dict(tresc or {}),
            utworzone_at=teraz,
            nastepna_at=teraz,
        )
    )
    return True


async def zglos_wszystkim(
    session: AsyncSession,
    typ: str,
    konto: uuid.UUID,
    tresc: dict[str, Any] | None = None,
    okres: str = "",
    cele: tuple[str, ...] = CELE,
) -> int:
    """Zgłasza zdarzenie każdej z aplikacji ``cele``; zwraca liczbę nowych wpisów."""
    liczba = 0
    for cel in cele:
        liczba += int(await zglos(session, cel, typ, konto, tresc, okres))
    return liczba


def tresc_webhooka(wpis: ZdarzenieAplikacji) -> dict[str, Any]:
    """Treść ``ZdarzenieKonta`` z umowy: ``id``, ``zdarzenie``, ``sub``, ``czas`` i pola zdarzenia."""
    return {
        **(wpis.tresc or {}),
        "id": str(wpis.id),
        "zdarzenie": wpis.typ,
        "sub": str(wpis.konto_id),
        "czas": wpis.utworzone_at.isoformat(),
    }


async def wyslij(
    settings: Settings, wpis: ZdarzenieAplikacji, transport: httpx.AsyncBaseTransport | None = None
) -> int:
    """Wysyła zdarzenie; zwraca status potwierdzenia albo rzuca ``BladZdarzenia``."""
    adres = f"{_adres_bazowy(settings, wpis.cel)}{SCIEZKI[wpis.cel]}"
    naglowki = {NAGLOWEK_SEKRETU: sekret(_plik_sekretu(settings, wpis.cel))}
    try:
        async with httpx.AsyncClient(timeout=CZAS_ZADANIA_S, transport=transport) as http:
            odpowiedz = await http.post(adres, headers=naglowki, json=tresc_webhooka(wpis))
    except httpx.HTTPError as blad:
        raise BladZdarzenia(f"brak połączenia z aplikacją {wpis.cel} ({type(blad).__name__})") from blad
    if odpowiedz.status_code in POTWIERDZENIA:
        return odpowiedz.status_code
    if odpowiedz.status_code in ODMOWY_TRWALE:
        raise OdmowaTrwala(
            f"aplikacja {wpis.cel} odmówiła zdarzenia ({odpowiedz.status_code}), ponawianie nic nie zmieni"
        )
    if odpowiedz.status_code == 409:
        raise Wstrzymanie(
            f"{ZNACZNIK_WSTRZYMANIA} aplikacja {wpis.cel} wstrzymała zdarzenie (409): "
            "reszta konta usunięta, zostaje skrzynka pod blokadą prawną"
        )
    if odpowiedz.status_code in (401, 403):
        raise BladZdarzenia(f"aplikacja {wpis.cel} odrzuciła sekret ({odpowiedz.status_code})")
    raise BladZdarzenia(f"aplikacja {wpis.cel} odpowiedziała {odpowiedz.status_code}")


async def _przejmij(database: Database, identyfikator: uuid.UUID, teraz: datetime, wszystkie: bool) -> bool:
    warunki = [ZdarzenieAplikacji.id == identyfikator, ZdarzenieAplikacji.wykonane_at.is_(None)]
    if not wszystkie:
        warunki.append(ZdarzenieAplikacji.nastepna_at <= teraz)
    async with database.session() as session:
        wynik = await session.execute(
            update(ZdarzenieAplikacji).where(*warunki).values(nastepna_at=teraz + ZAJECIE)
        )
    return wynik.rowcount == 1


async def _zakoncz(
    database: Database,
    identyfikator: uuid.UUID,
    blad: str | None,
    *,
    trwale: bool = False,
    wstrzymane: bool = False,
) -> None:
    async with database.session() as session:
        wpis = await session.get(ZdarzenieAplikacji, identyfikator)
        if wpis is None:
            return
        teraz = utcnow()
        if blad is None:
            wpis.wykonane_at = teraz
            wpis.ostatni_blad = ""
            wpis.odrzucone = False
            return
        if trwale:
            # Odmowa trwała: koniec ponawiania; wpis zostaje w tabeli i w kontroli (kod 1) do ręcznej decyzji.
            wpis.odrzucone = True
            wpis.proby += 1
            wpis.ostatni_blad = blad[:300]
            logger.error(
                "Zdarzenie %s konta %s do %s odrzucone na stałe: %s", wpis.typ, wpis.konto_id, wpis.cel, blad
            )
            return
        if wstrzymane:
            # Wstrzymanie nie zwiększa licznika prób (nie jest awarią) i wraca raz na dobę.
            wpis.ostatni_blad = blad[:300]
            wpis.nastepna_at = teraz + PRZERWA_WSTRZYMANIA
            return
        wpis.proby += 1
        wpis.ostatni_blad = blad[:300]
        wpis.nastepna_at = teraz + przerwa(wpis.proby)
        if wpis.proby == MAKS_PROB:
            logger.error(
                "Zdarzenie %s konta %s (%s) nie dotarło po %d próbach; ponawiam co godzinę",
                wpis.typ,
                wpis.konto_id,
                wpis.cel,
                wpis.proby,
            )


async def ponow_oczekujace(
    settings: Settings,
    database: Database,
    transport: httpx.AsyncBaseTransport | None = None,
    *,
    wszystkie: bool = False,
) -> dict[str, int]:
    """Wysyła terminowe zdarzenia aplikacjom z adresem i sekretem; zwraca liczby według wyniku.

    Wpisy odrzucone na stałe pomija; ``wszystkie`` (polecenie ``ponow``) próbuje także je, np. po wdrożeniu
    odbiorcy w aplikacji.
    """
    wynik = {"wykonane": 0, "bledy": 0, "odrzucone": 0}
    dostepne = [cel for cel, wlaczony in cele_dostepne(settings).items() if wlaczony]
    if not dostepne:
        return wynik
    teraz = utcnow()
    zapytanie = select(ZdarzenieAplikacji.id).where(
        ZdarzenieAplikacji.wykonane_at.is_(None), ZdarzenieAplikacji.cel.in_(dostepne)
    )
    if not wszystkie:
        zapytanie = zapytanie.where(
            ZdarzenieAplikacji.nastepna_at <= teraz, ZdarzenieAplikacji.odrzucone.is_(False)
        )
    async with database.session() as session:
        kandydaci = list(
            (await session.scalars(zapytanie.order_by(ZdarzenieAplikacji.utworzone_at).limit(PACZKA))).all()
        )
    for identyfikator in kandydaci:
        if not await _przejmij(database, identyfikator, utcnow(), wszystkie):
            continue
        async with database.session() as session:
            wpis = await session.get(ZdarzenieAplikacji, identyfikator)
        if wpis is None:
            continue
        try:
            await wyslij(settings, wpis, transport)
        except OdmowaTrwala as blad:
            await _zakoncz(database, identyfikator, str(blad), trwale=True)
            wynik["odrzucone"] += 1
            continue
        except Wstrzymanie as blad:
            logger.info("Zdarzenie %s konta %s do %s wstrzymane: %s", wpis.typ, wpis.konto_id, wpis.cel, blad)
            await _zakoncz(database, identyfikator, str(blad), wstrzymane=True)
            wynik["bledy"] += 1
            continue
        except BladZdarzenia as blad:
            logger.warning(
                "Zdarzenie %s konta %s do %s nie dotarło: %s", wpis.typ, wpis.konto_id, wpis.cel, blad
            )
            await _zakoncz(database, identyfikator, str(blad))
            wynik["bledy"] += 1
            continue
        await _zakoncz(database, identyfikator, None)
        wynik["wykonane"] += 1
    async with database.session() as session:
        await session.execute(
            delete(ZdarzenieAplikacji).where(ZdarzenieAplikacji.wykonane_at < teraz - ZACHOWAJ_WYKONANE)
        )
    return wynik


async def stan_kolejki(database: Database, teraz: datetime | None = None) -> dict[str, int]:
    """Liczby wpisów: oczekujące, zaległe, po ``MAKS_PROB`` próbach, odrzucone na stałe, wykonane."""
    teraz = teraz or utcnow()
    oczekujace = ZdarzenieAplikacji.wykonane_at.is_(None) & ZdarzenieAplikacji.odrzucone.is_(False)
    # Awaria = wpis oczekujący, który nie jest wstrzymany przez aplikację (blokada prawna nie daje alarmu).
    awaria = ~ZdarzenieAplikacji.ostatni_blad.startswith(ZNACZNIK_WSTRZYMANIA)
    async with database.session() as session:

        async def policz(*warunki: object) -> int:
            zapytanie = select(func.count()).select_from(ZdarzenieAplikacji).where(*warunki)
            return int(await session.scalar(zapytanie) or 0)

        return {
            "oczekujace": await policz(oczekujace),
            "zalegle": await policz(oczekujace, awaria, ZdarzenieAplikacji.utworzone_at < teraz - ALARM_PO),
            "po_limicie": await policz(oczekujace, awaria, ZdarzenieAplikacji.proby >= MAKS_PROB),
            "wstrzymane": await policz(oczekujace, ~awaria),
            "odrzucone": await policz(ZdarzenieAplikacji.odrzucone.is_(True)),
            "wykonane": await policz(ZdarzenieAplikacji.wykonane_at.is_not(None)),
        }


async def petla(settings: Settings, database: Database) -> None:
    """Proces roboczy usługi: co ``zdarzenia_odstep_s`` wysyła terminowe zdarzenia, aż do anulowania."""
    while True:
        await asyncio.sleep(settings.zdarzenia_odstep_s)
        try:
            wynik = await ponow_oczekujace(settings, database)
        except Exception:  # noqa: BLE001 - błąd bazy nie może zatrzymać procesu roboczego usługi
            logger.exception("Błąd wysyłki zdarzeń do aplikacji")
            continue
        if any(wynik.values()):
            logger.info("Zdarzenia do aplikacji: %s", wynik)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
