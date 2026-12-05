# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/mail/queue.py
# Responsibility:   Implements queue.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kolejka wiadomości systemowych: zapis w transakcji zdarzenia i wysyłka w procesie roboczym usługi.

Żądanie (rejestracja, prośba o odsyłacz, zmiana hasła, usunięcie konta) zapisuje wiadomość w tabeli
``poczta_kolejka`` razem ze zdarzeniem i budzi proces roboczy (``app.state.poczta_budzik``), więc nie czeka
na serwer poczty, a awaria serwera poczty nie cofa zdarzenia. Proces roboczy (``petla``, start w ``api.app``)
wysyła wiadomości co ``DANACO_NEXUS_1_HOME_MAIL_INTERVAL_S`` albo zaraz po przebudzeniu. Nieudana próba wraca
po 1, 2, 5, 15, 30, 60, 120 minutach; po ``MAKS_PROB`` próbach wiadomość dostaje stan błędu, a dziennik —
wpis. Wiadomość po terminie ważności (np. odsyłacz odzyskiwania hasła, który już wygasł) nie wychodzi.
Kilka procesów uvicorn przejmuje wiadomość warunkową zmianą terminu, więc nie wychodzi ona dwa razy.
Bez pliku konta SMTP wiadomości czekają do terminu ważności. Kontrola: ``nexus-home-cli poczta kontrola``.
"""

from __future__ import annotations

import asyncio
import logging
import ssl
import uuid
from collections import Counter
from datetime import datetime, timedelta
from email.message import EmailMessage
from typing import Any

from sqlalchemy import delete, func, select, update
from sqlalchemy.dialects import postgresql, sqlite
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_accounts.mail import messages as wiadomosci
from nexus_accounts.mail import smtp
from nexus_home.config import Settings
from nexus_home.db import Database, utcnow
from nexus_home.logging_setup import bez_adresow, maskuj_adres
from nexus_home.models.accounts import PortalUser
from nexus_home.models.mail import (
    STAN_BLAD,
    STAN_CZEKA,
    STAN_PRZETERMINOWANA,
    STAN_WYSLANA,
    WiadomoscPoczty,
)

logger = logging.getLogger(__name__)

MAKS_PROB = 8
PRZERWY_MIN = (1, 2, 5, 15, 30, 60, 120)
#: Wiadomość przejęta przez proces nie wraca do innych procesów przez ten czas (dłuższy niż wysyłka).
ZAJECIE = timedelta(minutes=5)
#: Ważność wiadomości bez odsyłacza: po tym czasie powiadomienie traci sens.
WAZNOSC_POWIADOMIENIA = timedelta(days=3)
#: Wiadomość czekająca dłużej jest dla kontroli zaległością (kod 1).
ZALEGLOSC_PO = timedelta(hours=1)
ZACHOWAJ_ZAKONCZONE = timedelta(days=30)
PACZKA = 50


def przerwa(proby: int) -> timedelta:
    """Przerwa po ``proby`` nieudanych próbach (najdłuższa z listy dla dalszych)."""
    return timedelta(minutes=PRZERWY_MIN[min(max(proby, 1), len(PRZERWY_MIN)) - 1])


def zakolejkuj(
    session: AsyncSession,
    kod: str,
    odbiorca: str,
    zmienne: dict[str, Any],
    *,
    konto_id: uuid.UUID | None = None,
    wazna_do: datetime | None = None,
    klucz: str | None = None,
) -> None:
    """Dodaje wiadomość do kolejki w transakcji ``session``; zmienne sprawdza od razu (błąd = wyjątek)."""
    wiadomosci.sprawdz_zmienne(kod, zmienne)
    teraz = utcnow()
    session.add(
        WiadomoscPoczty(
            kod=kod,
            odbiorca=odbiorca,
            konto_id=konto_id,
            zmienne=zmienne,
            utworzona_at=teraz,
            nastepna_at=teraz,
            wazna_do=wazna_do or teraz + WAZNOSC_POWIADOMIENIA,
            klucz=klucz,
        )
    )


async def zakolejkuj_raz(
    database: Database,
    klucz: str,
    kod: str,
    odbiorca: str,
    zmienne: dict[str, Any],
    *,
    konto_id: uuid.UUID | None = None,
) -> bool:
    """Kolejkuje wiadomość zdarzenia tylko raz: ponowione zdarzenie o tym samym ``klucz`` nic nie dodaje.

    Zwraca ``True``, gdy wiadomość dodano. Jedyność pilnuje częściowy indeks unikalny na ``klucz``, więc
    równoległe zdarzenia nie zdublują wiadomości; klucz pamięta wiersz do sprzątnięcia
    (``ZACHOWAJ_ZAKONCZONE``).
    """
    wiadomosci.sprawdz_zmienne(kod, zmienne)
    teraz = utcnow()
    wstaw = postgresql.insert if database.engine.dialect.name == "postgresql" else sqlite.insert
    zapytanie = (
        wstaw(WiadomoscPoczty)
        .values(
            id=uuid.uuid4(),
            kod=kod,
            odbiorca=odbiorca,
            konto_id=konto_id,
            zmienne=zmienne,
            stan=STAN_CZEKA,
            proby=0,
            ostatni_blad="",
            utworzona_at=teraz,
            nastepna_at=teraz,
            wazna_do=teraz + WAZNOSC_POWIADOMIENIA,
            klucz=klucz,
        )
        .on_conflict_do_nothing()
    )
    async with database.session() as session:
        wynik = await session.execute(zapytanie)
    return wynik.rowcount == 1


def obudz(budzik: asyncio.Event | None) -> None:
    """Budzi proces roboczy po zatwierdzeniu transakcji z nową wiadomością."""
    if budzik is not None:
        budzik.set()


async def _przeterminuj(database: Database, teraz: datetime) -> int:
    async with database.session() as session:
        wynik = await session.execute(
            update(WiadomoscPoczty)
            .where(WiadomoscPoczty.stan == STAN_CZEKA, WiadomoscPoczty.wazna_do < teraz)
            .values(stan=STAN_PRZETERMINOWANA, zmienne={}, zakonczona_at=teraz)
        )
    return wynik.rowcount or 0


async def _przejmij(database: Database, identyfikator: uuid.UUID, teraz: datetime, wszystkie: bool) -> bool:
    warunki = [WiadomoscPoczty.id == identyfikator, WiadomoscPoczty.stan == STAN_CZEKA]
    if not wszystkie:
        warunki.append(WiadomoscPoczty.nastepna_at <= teraz)
    async with database.session() as session:
        wynik = await session.execute(
            update(WiadomoscPoczty)
            .where(*warunki)
            .values(nastepna_at=teraz + ZAJECIE, proby=WiadomoscPoczty.proby + 1)
        )
    return wynik.rowcount == 1


async def _zakoncz(database: Database, identyfikator: uuid.UUID, stan: str, blad: str = "") -> None:
    async with database.session() as session:
        rekord = await session.get(WiadomoscPoczty, identyfikator)
        if rekord is not None:
            rekord.stan = stan
            rekord.zmienne = {}
            rekord.ostatni_blad = bez_adresow(blad)[:300]
            rekord.zakonczona_at = utcnow()


async def _odloz(database: Database, identyfikator: uuid.UUID, proby: int, blad: str) -> None:
    async with database.session() as session:
        rekord = await session.get(WiadomoscPoczty, identyfikator)
        if rekord is not None:
            rekord.ostatni_blad = bez_adresow(blad)[:300]
            rekord.nastepna_at = utcnow() + przerwa(proby)


async def _adres_dostawy(database: Database, rekord: WiadomoscPoczty) -> str:
    """Adres, na który wiadomość wychodzi: kontaktowy konta, gdy wiadomość szła na adres konta (login).

    Wiadomość na inny adres (np. potwierdzenie zmiany adresu na nowy) zostaje, jak była.
    """
    if rekord.konto_id is None:
        return rekord.odbiorca
    async with database.session() as session:
        konto = await session.get(PortalUser, rekord.konto_id)
    if konto is None or not konto.adres_kontaktowy or konto.email != rekord.odbiorca:
        return rekord.odbiorca
    return konto.adres_kontaktowy


def _zbuduj(
    settings: Settings, konto: smtp.KontoSmtp, rekord: WiadomoscPoczty, adres: str = ""
) -> EmailMessage:
    zmienne = dict(rekord.zmienne or {})
    tresc = wiadomosci.zbuduj(rekord.kod, settings, zmienne)
    autor = wiadomosci.ODPOWIEDZ_DO_ZMIENNEJ.get(rekord.kod)
    odpowiedz_do = str(zmienne[autor]) if autor else settings.poczta_odpowiedz_do
    return wiadomosci.wiadomosc_email(
        tresc, adres or rekord.odbiorca, wiadomosci.nadawca(settings, konto.adres), odpowiedz_do
    )


async def wyslij_oczekujace(
    settings: Settings,
    database: Database,
    *,
    wszystkie: bool = False,
    kontekst_tls: ssl.SSLContext | None = None,
) -> dict[str, int]:
    """Wysyła terminowe wiadomości (``wszystkie``: także te w przerwie); zwraca liczby według wyniku.

    Brak konfiguracji poczty zwraca ``{"bez_konfiguracji": <oczekujące>}`` — wiadomości czekają.
    Błąd serwera poczty kończy paczkę: kolejne wiadomości poszłyby tą samą, niedziałającą drogą.
    """
    wynik: Counter[str] = Counter()
    teraz = utcnow()
    if przeterminowane := await _przeterminuj(database, teraz):
        wynik[STAN_PRZETERMINOWANA] = przeterminowane
    zapytanie = select(WiadomoscPoczty.id).where(WiadomoscPoczty.stan == STAN_CZEKA)
    if not wszystkie:
        zapytanie = zapytanie.where(WiadomoscPoczty.nastepna_at <= teraz)
    async with database.session() as session:
        kandydaci = list(
            (await session.scalars(zapytanie.order_by(WiadomoscPoczty.utworzona_at).limit(PACZKA))).all()
        )
    if not kandydaci:
        return dict(wynik)
    try:
        konto = smtp.wczytaj_konto(settings.poczta_plik)
    except smtp.BrakKonfiguracji:
        wynik["bez_konfiguracji"] = len(kandydaci)
        return dict(wynik)
    for numer, identyfikator in enumerate(kandydaci):
        if not await _przejmij(database, identyfikator, utcnow(), wszystkie):
            continue
        async with database.session() as session:
            rekord = await session.get(WiadomoscPoczty, identyfikator)
        if rekord is None:
            continue
        try:
            gotowa = _zbuduj(settings, konto, rekord, await _adres_dostawy(database, rekord))
        except Exception as blad:  # noqa: BLE001 - zły szablon albo zmienne nie naprawią się same
            logger.error(
                "Wiadomość %s (%s) nie daje się złożyć: %s", rekord.kod, rekord.id, bez_adresow(blad)
            )
            await _zakoncz(database, identyfikator, STAN_BLAD, str(blad))
            wynik[STAN_BLAD] += 1
            continue
        try:
            await asyncio.to_thread(
                smtp.wyslij, konto, gotowa, settings.poczta_czas_polaczenia_s, kontekst_tls
            )
        except smtp.BladPoczty as blad:
            opis = str(blad)
            if rekord.proby >= MAKS_PROB:
                logger.error(
                    "Wiadomość %s do %s nie wyszła po %d próbach: %s",
                    rekord.kod,
                    maskuj_adres(rekord.odbiorca),
                    rekord.proby,
                    bez_adresow(opis),
                )
                await _zakoncz(database, identyfikator, STAN_BLAD, opis)
                wynik[STAN_BLAD] += 1
            else:
                logger.warning(
                    "Wiadomość %s do %s nie wyszła (próba %d), ponowię: %s",
                    rekord.kod,
                    maskuj_adres(rekord.odbiorca),
                    rekord.proby,
                    bez_adresow(opis),
                )
                await _odloz(database, identyfikator, rekord.proby, opis)
                wynik["ponowienie"] += 1
            if pozostale := len(kandydaci) - numer - 1:
                wynik["czeka"] = pozostale
            break
        await _zakoncz(database, identyfikator, STAN_WYSLANA)
        wynik[STAN_WYSLANA] += 1
        # Ślad wiadomości przyjętej przez serwer poczty, bez treści (niesie jednorazowy odsyłacz).
        logger.info(
            "Wiadomość %s przekazana serwerowi SMTP — do %s, %s",
            rekord.kod,
            maskuj_adres(rekord.odbiorca),
            gotowa["Message-ID"],
        )
    async with database.session() as session:
        await session.execute(
            delete(WiadomoscPoczty).where(WiadomoscPoczty.zakonczona_at < teraz - ZACHOWAJ_ZAKONCZONE)
        )
    return dict(wynik)


async def stan_kolejki(database: Database, teraz: datetime | None = None) -> dict[str, int]:
    """Oczekujące, zaległe (ponad ``ZALEGLOSC_PO``) oraz z ostatniej doby: wysłane, błędy, przeterminowane."""
    teraz = teraz or utcnow()
    doba = teraz - timedelta(days=1)
    async with database.session() as session:

        async def policz(*warunki: object) -> int:
            zapytanie = select(func.count()).select_from(WiadomoscPoczty).where(*warunki)
            return int(await session.scalar(zapytanie) or 0)

        czeka = WiadomoscPoczty.stan == STAN_CZEKA
        return {
            "oczekujace": await policz(czeka),
            "zalegle": await policz(czeka, WiadomoscPoczty.utworzona_at < teraz - ZALEGLOSC_PO),
            "wyslane": await policz(
                WiadomoscPoczty.stan == STAN_WYSLANA, WiadomoscPoczty.zakonczona_at >= doba
            ),
            "bledy": await policz(WiadomoscPoczty.stan == STAN_BLAD, WiadomoscPoczty.zakonczona_at >= doba),
            "przeterminowane": await policz(
                WiadomoscPoczty.stan == STAN_PRZETERMINOWANA, WiadomoscPoczty.zakonczona_at >= doba
            ),
        }


async def petla(settings: Settings, database: Database, budzik: asyncio.Event) -> None:
    """Proces roboczy usługi: wysyła co ``poczta_odstep_s`` albo po przebudzeniu, aż do anulowania."""
    ostatni_brak = False
    while True:
        try:
            await asyncio.wait_for(budzik.wait(), timeout=settings.poczta_odstep_s)
        except TimeoutError:
            pass
        budzik.clear()
        try:
            wynik = await wyslij_oczekujace(settings, database)
        except Exception as blad:  # noqa: BLE001 - błąd bazy nie może zatrzymać procesu roboczego usługi
            logger.error("Błąd wysyłki wiadomości systemowych:\n%s", bez_adresow(repr(blad)))
            continue
        brak = "bez_konfiguracji" in wynik
        if brak and not ostatni_brak:
            logger.warning(
                "Wiadomości systemowe czekają (%d): brak konta SMTP w pliku DANACO_NEXUS_1_HOME_MAIL_FILE.",
                wynik["bez_konfiguracji"],
            )
        ostatni_brak = brak
        if any(wartosc for klucz, wartosc in wynik.items() if klucz != "bez_konfiguracji"):
            logger.info("Wiadomości systemowe: %s", wynik)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
