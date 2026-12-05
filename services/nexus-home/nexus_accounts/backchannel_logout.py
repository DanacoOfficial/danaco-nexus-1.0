# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/backchannel_logout.py
# Responsibility:   Implements backchannel_logout.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wylogowanie jednokrotne wywołaniem zwrotnym (OpenID Connect Back-Channel Logout 1.0).

Gdy sesja albo logowanie aplikacji kończy się poza aplikacją (zakończenie sesji w panelu, zmiana hasła,
blokada, zmiana adresu, usunięcie konta, cofnięcie urządzenia), ``oidc.serwis`` zapisuje wpis w kolejce
``wylogowania_zaplecza`` w tej samej transakcji. Proces roboczy usługi (``petla``, start w ``api.app``)
wysyła ``POST`` z polem formularza ``logout_token`` pod adres klienta z
``DANACO_NEXUS_1_HOME_OIDC_LOGOUT_BACKEND``.

Zasady zgodne z odbiorcą Nexus Mail (ADR-0040 w repozytorium Nexus Mail):

* ``aud`` to identyfikator konkretnego klienta, więc na jedno zdarzenie wychodzi osobny token
  do każdego klienta;
* powody dotyczące całego konta (``POWODY_KONTA``) dają token z samym ``sub`` — jeden na klienta, powody
  dotyczące jednej sesji — token z ``sub`` i ``sid`` (identyfikator rodziny, ten sam co w tokenach);
* ``iat`` i ``jti`` są stałe przez wszystkie próby, a token ważny jest ``WAZNOSC_TOKENU``;
* 2xx kończy wpis, 400 oznacza odrzucenie bez ponawiania, każda inna odpowiedź i błąd połączenia — ponowienie
  po 1, 10 i 60 minutach, a potem porzucenie (odbiorcy nie przyjmują tokenu starszego niż dwie godziny).

Pewność daje zawsze sprawdzenie pełne przy odświeżeniu tokenu (``/api/access``); wywołanie skraca czas
do sekund, ale nie blokuje operacji na koncie. Kilka procesów uvicorn przejmuje wpis warunkową zmianą terminu.
Kontrola: ``nexus-home-cli wylogowania-zaplecza kontrola``.
"""

from __future__ import annotations

import asyncio
import logging
import uuid
from collections.abc import Iterable
from datetime import datetime, timedelta

import httpx
from sqlalchemy import delete, func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_accounts.oidc.keys import BrakKlucza
from nexus_home.config import Settings
from nexus_home.db import Database, utcnow
from nexus_home.logging_setup import bez_adresow
from nexus_home.models.logout_backoffice import (
    STAN_BEZ_ODBIORCY,
    STAN_CZEKA,
    STAN_ODRZUCONE,
    STAN_PORZUCONE,
    STAN_WYSLANE,
    WylogowanieZaplecza,
)

logger = logging.getLogger(__name__)

#: Powody unieważnienia obejmujące całe konto: token z samym ``sub``, jeden na klienta.
POWODY_KONTA = frozenset({"haslo", "blokada", "zmiana_adresu", "usuniecie", "drugi_skladnik"})
#: Ponowne zalogowanie tego samego urządzenia zastępuje rodzinę, a nie wylogowuje — bez wywołania.
POWODY_BEZ_WYWOLANIA = frozenset({"nowe_logowanie"})
CZAS_ZADANIA_S = 10.0
#: Przerwy po pierwszej, drugiej i trzeciej nieudanej próbie; czwarta nieudana porzuca wpis.
PRZERWY = (timedelta(minutes=1), timedelta(minutes=10), timedelta(minutes=60))
MAKS_PROB = len(PRZERWY) + 1
#: Ważność tokenu (``exp``); odbiorca Nexus Mail nie przyjmuje starszych niż dwie godziny.
WAZNOSC_TOKENU = timedelta(hours=2)
#: Wpis przejęty przez proces nie wraca do innych procesów przez ten czas (dłuższy niż ``CZAS_ZADANIA_S``).
ZAJECIE = timedelta(minutes=2)
ZACHOWAJ_ZAKONCZONE = timedelta(days=30)
PACZKA = 100


def zakolejkuj(
    session: AsyncSession, rodziny: Iterable[tuple[uuid.UUID, str, uuid.UUID]], powod: str, kiedy: datetime
) -> None:
    """Dopisuje do transakcji wywołania dla unieważnionych rodzin: ``(id rodziny, klient, konto)``."""
    if powod in POWODY_BEZ_WYWOLANIA:
        return
    if powod in POWODY_KONTA:
        for klient, konto in sorted({(klient, konto) for _, klient, konto in rodziny}, key=str):
            session.add(
                WylogowanieZaplecza(
                    klient=klient, konto_id=konto, powod=powod, zdarzenie_at=kiedy, nastepna_at=kiedy
                )
            )
        return
    for rodzina, klient, konto in rodziny:
        session.add(
            WylogowanieZaplecza(
                klient=klient,
                konto_id=konto,
                sesja_id=rodzina,
                powod=powod,
                zdarzenie_at=kiedy,
                nastepna_at=kiedy,
            )
        )


def przerwa(proby: int) -> timedelta:
    """Przerwa po ``proby`` nieudanych próbach."""
    return PRZERWY[min(max(proby, 1), len(PRZERWY)) - 1]


async def _przejmij(database: Database, identyfikator: uuid.UUID, teraz: datetime, wszystkie: bool) -> bool:
    warunki = [WylogowanieZaplecza.id == identyfikator, WylogowanieZaplecza.stan == STAN_CZEKA]
    if not wszystkie:
        warunki.append(WylogowanieZaplecza.nastepna_at <= teraz)
    async with database.session() as session:
        wynik = await session.execute(
            update(WylogowanieZaplecza)
            .where(*warunki)
            .values(nastepna_at=teraz + ZAJECIE, proby=WylogowanieZaplecza.proby + 1)
        )
    return wynik.rowcount == 1


async def _zakoncz(database: Database, identyfikator: uuid.UUID, stan: str, blad: str = "") -> None:
    async with database.session() as session:
        wpis = await session.get(WylogowanieZaplecza, identyfikator)
        if wpis is not None:
            wpis.stan = stan
            wpis.ostatni_blad = bez_adresow(blad)[:300]
            wpis.zakonczona_at = utcnow()


async def _odloz(database: Database, identyfikator: uuid.UUID, proby: int, blad: str) -> None:
    async with database.session() as session:
        wpis = await session.get(WylogowanieZaplecza, identyfikator)
        if wpis is not None:
            wpis.ostatni_blad = bez_adresow(blad)[:300]
            wpis.nastepna_at = utcnow() + przerwa(proby)


async def _wyslij_wpis(
    settings: Settings, wpis: WylogowanieZaplecza, adres: str, transport: httpx.AsyncBaseTransport | None
) -> httpx.Response:
    # Import w funkcji: ``oidc.tokeny`` importuje ``oidc.serwis``, który zapisuje wpisy tego modułu.
    from nexus_accounts.oidc.tokens import token_wylogowania

    token = token_wylogowania(
        settings,
        klient=wpis.klient,
        konto=wpis.konto_id,
        sesja=wpis.sesja_id,
        wydano=wpis.zdarzenie_at,
        jti=wpis.jti,
        wazny_do=wpis.zdarzenie_at + WAZNOSC_TOKENU,
    )
    async with httpx.AsyncClient(timeout=CZAS_ZADANIA_S, transport=transport, follow_redirects=False) as http:
        return await http.post(adres, data={"logout_token": token})


async def wyslij_oczekujace(
    settings: Settings,
    database: Database,
    transport: httpx.AsyncBaseTransport | None = None,
    *,
    wszystkie: bool = False,
) -> dict[str, int]:
    """Wysyła terminowe wywołania (``wszystkie``: także te w przerwie); zwraca liczby według wyniku."""
    wynik: dict[str, int] = {
        STAN_WYSLANE: 0,
        STAN_ODRZUCONE: 0,
        STAN_PORZUCONE: 0,
        STAN_BEZ_ODBIORCY: 0,
        "ponowienie": 0,
    }
    teraz = utcnow()
    zapytanie = select(WylogowanieZaplecza.id).where(WylogowanieZaplecza.stan == STAN_CZEKA)
    if not wszystkie:
        zapytanie = zapytanie.where(WylogowanieZaplecza.nastepna_at <= teraz)
    async with database.session() as session:
        kandydaci = list(
            (await session.scalars(zapytanie.order_by(WylogowanieZaplecza.zdarzenie_at).limit(PACZKA))).all()
        )
    for identyfikator in kandydaci:
        if not await _przejmij(database, identyfikator, utcnow(), wszystkie):
            continue
        async with database.session() as session:
            wpis = await session.get(WylogowanieZaplecza, identyfikator)
        if wpis is None:
            continue
        adres = settings.oidc_wylogowanie_zaplecza.get(wpis.klient, "")
        if not adres:
            await _zakoncz(database, identyfikator, STAN_BEZ_ODBIORCY)
            wynik[STAN_BEZ_ODBIORCY] += 1
            continue
        if utcnow() > wpis.zdarzenie_at + WAZNOSC_TOKENU:
            await _zakoncz(database, identyfikator, STAN_PORZUCONE, "token starszy niż przyjmują odbiorcy")
            wynik[STAN_PORZUCONE] += 1
            continue
        try:
            odpowiedz = await _wyslij_wpis(settings, wpis, adres, transport)
        except BrakKlucza:
            logger.error(
                "Wylogowanie zaplecza: brak klucza podpisu — uruchom nexus-home-cli oidc-klucze pokaz."
            )
            await _odloz(database, identyfikator, 1, "brak klucza podpisu")
            wynik["ponowienie"] += 1
            continue
        except httpx.HTTPError as blad:
            opis = f"brak połączenia ({type(blad).__name__})"
        else:
            if 200 <= odpowiedz.status_code < 300:
                await _zakoncz(database, identyfikator, STAN_WYSLANE)
                wynik[STAN_WYSLANE] += 1
                continue
            if odpowiedz.status_code == 400:
                logger.warning("Klient %s odrzucił token wylogowania (400).", wpis.klient)
                await _zakoncz(database, identyfikator, STAN_ODRZUCONE, "odpowiedź 400")
                wynik[STAN_ODRZUCONE] += 1
                continue
            opis = f"odpowiedź {odpowiedz.status_code}"
        if wpis.proby >= MAKS_PROB:
            logger.error("Wylogowanie klienta %s nie doszło po %d próbach: %s", wpis.klient, wpis.proby, opis)
            await _zakoncz(database, identyfikator, STAN_PORZUCONE, opis)
            wynik[STAN_PORZUCONE] += 1
        else:
            logger.warning(
                "Wylogowanie klienta %s nie doszło (próba %d), ponowię: %s", wpis.klient, wpis.proby, opis
            )
            await _odloz(database, identyfikator, wpis.proby, opis)
            wynik["ponowienie"] += 1
    return wynik


async def usun_stare(session: AsyncSession) -> None:
    await session.execute(
        delete(WylogowanieZaplecza).where(WylogowanieZaplecza.zakonczona_at < utcnow() - ZACHOWAJ_ZAKONCZONE)
    )


async def stan_kolejki(database: Database, teraz: datetime | None = None) -> dict[str, int]:
    """Oczekujące, zaległe (starsze niż ważność tokenu) i z ostatniej doby: porzucone, odrzucone."""
    teraz = teraz or utcnow()
    doba = teraz - timedelta(days=1)
    async with database.session() as session:

        async def policz(*warunki: object) -> int:
            zapytanie = select(func.count()).select_from(WylogowanieZaplecza).where(*warunki)
            return int(await session.scalar(zapytanie) or 0)

        czeka = WylogowanieZaplecza.stan == STAN_CZEKA
        return {
            "oczekujace": await policz(czeka),
            "zalegle": await policz(czeka, WylogowanieZaplecza.zdarzenie_at < teraz - WAZNOSC_TOKENU),
            "porzucone": await policz(
                WylogowanieZaplecza.stan == STAN_PORZUCONE, WylogowanieZaplecza.zakonczona_at >= doba
            ),
            "odrzucone": await policz(
                WylogowanieZaplecza.stan == STAN_ODRZUCONE, WylogowanieZaplecza.zakonczona_at >= doba
            ),
        }


async def petla(settings: Settings, database: Database) -> None:
    """Proces roboczy usługi: co ``wylogowanie_odstep_s`` wysyła terminowe wywołania, aż do anulowania."""
    while True:
        await asyncio.sleep(settings.wylogowanie_odstep_s)
        try:
            wynik = await wyslij_oczekujace(settings, database)
        except Exception:  # noqa: BLE001 - błąd bazy nie może zatrzymać procesu roboczego usługi
            logger.exception("Błąd wysyłki wylogowań zaplecza")
            continue
        if any(wynik.values()):
            logger.info("Wylogowania zaplecza: %s", wynik)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
