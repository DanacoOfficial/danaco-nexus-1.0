# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/portal/queue_mail.py
# Responsibility:   Implements queue_mail.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kolejka korespondencji: zapis wiadomości w bazie i wysyłka przez proces roboczy z ponowieniami.

Wiadomości ze zdarzeń Stripe, grupy, zużycia dostępu, nowego logowania i zmian dokumentów nie
wychodzą w chwili zdarzenia. Webhook Stripe ma odpowiedzieć szybko, a serwer poczty bywa
chwilowo niedostępny — wiadomość czeka więc w tabeli ``poczta_kolejka`` i wysyła ją proces
roboczy (``nexus.worker``), ponawiając nieudane próby z rosnącą przerwą. Klucz jednoznaczności
sprawia, że dwa zdarzenia o tym samym fakcie nie dają dwóch wiadomości.

Wiadomości portalu wywołane żądaniem użytkownika (odsyłacz potwierdzenia, odzyskanie hasła,
zmiana hasła, usunięcie konta) idą jak dotąd od razu, w wątku żądania.
"""

from __future__ import annotations

import asyncio
import logging
import uuid
from collections import Counter
from datetime import timedelta
from typing import Any

from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError

from nexus.config import Settings
from nexus.db import Database, utcnow
from nexus.logging_setup import bez_adresow, maskuj_adres, slad_bez_adresow
from nexus.models.correspondence import (
    STAN_BLAD,
    STAN_CZEKA,
    STAN_DZIENNIK,
    STAN_WYSLANA,
    STAN_WYSYLANA,
    WiadomoscWKolejce,
)
from nexus.portal import correspondence as korespondencja
from nexus.portal import mail_portal as poczta_portalu
from nexus.portal.settings import portal_settings

logger = logging.getLogger("nexus.portal.poczta")

#: Po tylu nieudanych próbach wiadomość zostaje w stanie błędu (ok. doby ponawiania).
PROBY_MAX = 8
#: Przerwa po kolejnej nieudanej próbie, w minutach.
PRZERWY_MIN = (1, 5, 15, 60, 180, 360, 720)
#: Ile wiadomości proces roboczy wysyła w jednym kroku — tempo wysyłki masowej.
PACZKA = 20
#: Wiadomość podjęta przez proces, który przestał działać, wraca do kolejki po tym czasie.
ZAWIESZONA_PO = timedelta(minutes=15)
#: Wiadomość czekająca dłużej niż tyle jest dla diagnostyki zaległością.
ZALEGLOSC_PO = timedelta(minutes=30)
#: Zmienna techniczna wiersza kolejki (nie szablonu): nagłówek Reply-To tej jednej wiadomości,
#: np. powiadomienie zespołu o zgłoszeniu z odpowiedzią wprost do nadawcy.
ZMIENNA_ODPOWIEDZ_DO = "_odpowiedz_do"


def _zmienne_szablonu(zmienne: dict[str, Any]) -> dict[str, Any]:
    """Zmienne bez technicznych (z podkreśleniem na początku) — tylko te trafiają do szablonu."""
    return {nazwa: wartosc for nazwa, wartosc in zmienne.items() if not nazwa.startswith("_")}


async def dodaj(
    database: Database,
    kod: str,
    odbiorca: str,
    zmienne: dict[str, Any],
    klucz: str,
    konto: uuid.UUID | None = None,
) -> bool:
    """Zapisuje wiadomość w kolejce; ``False``, gdy wiadomość o tym kluczu już jest."""
    korespondencja.sprawdz_zmienne(kod, _zmienne_szablonu(zmienne))
    try:
        async with database.session() as session:
            session.add(
                WiadomoscWKolejce(klucz=klucz[:200], kod=kod, odbiorca=odbiorca, konto=konto, zmienne=zmienne)
            )
    except IntegrityError:
        return False
    return True


def _do_dziennika(rekord: WiadomoscWKolejce) -> str:
    """Odbiorca we wpisie dziennika: konto (jeśli wiadomość go dotyczy) i adres zamaskowany."""
    adres = maskuj_adres(rekord.odbiorca)
    return f"konto {rekord.konto} ({adres})" if rekord.konto else adres


async def zakolejkuj(
    database: Database,
    kod: str,
    odbiorca: str,
    zmienne: dict[str, Any],
    klucz: str,
    konto: uuid.UUID | None = None,
) -> bool:
    """Jak ``dodaj``, ale bez wyjątku: powiadomienie nie może cofnąć zdarzenia, które je wywołało.

    Webhook Stripe oznacza zdarzenie z wyjątkiem jako błędne, a ponowne doręczenie odrzuca jako
    duplikat — wyjątek z kolejki zabrałby więc zapis faktury albo przydział dostępu.
    """
    try:
        return await dodaj(database, kod, odbiorca, zmienne, klucz, konto)
    except Exception as blad:  # noqa: BLE001 - wiadomość jest dodatkiem do zdarzenia, nie jego warunkiem
        # Błąd bazy danych powtarza parametry zapytania, a wśród nich adres odbiorcy.
        logger.error("Wiadomość %s (%s) nie trafiła do kolejki.\n%s", kod, klucz, slad_bez_adresow(blad))
        return False


async def jest(database: Database, klucz: str) -> bool:
    """Czy wiadomość o tym kluczu jest już w kolejce (w dowolnym stanie)."""
    async with database.session() as session:
        return (
            await session.scalar(select(WiadomoscWKolejce.id).where(WiadomoscWKolejce.klucz == klucz[:200]))
        ) is not None


def _przerwa(proby: int) -> timedelta:
    return timedelta(minutes=PRZERWY_MIN[min(max(proby, 1), len(PRZERWY_MIN)) - 1])


async def _odzyskaj_zawieszone(database: Database) -> int:
    async with database.session() as session:
        wynik = await session.execute(
            update(WiadomoscWKolejce)
            .where(
                WiadomoscWKolejce.stan == STAN_WYSYLANA,
                WiadomoscWKolejce.podjeta_at < utcnow() - ZAWIESZONA_PO,
            )
            .values(stan=STAN_CZEKA)
        )
    return wynik.rowcount or 0


async def _podejmij(database: Database, limit: int) -> list[uuid.UUID]:
    """Oznacza najstarsze wiadomości do wysłania jako podjęte (kilka procesów nie weźmie tej samej)."""
    teraz = utcnow()
    async with database.session() as session:
        identyfikatory = list(
            (
                await session.scalars(
                    select(WiadomoscWKolejce.id)
                    .where(WiadomoscWKolejce.stan == STAN_CZEKA, WiadomoscWKolejce.nastepna_proba_at <= teraz)
                    .order_by(WiadomoscWKolejce.utworzona_at)
                    .limit(limit)
                    .with_for_update(skip_locked=True)
                )
            ).all()
        )
        if identyfikatory:
            await session.execute(
                update(WiadomoscWKolejce)
                .where(WiadomoscWKolejce.id.in_(identyfikatory))
                .values(stan=STAN_WYSYLANA, podjeta_at=teraz, proby=WiadomoscWKolejce.proby + 1)
            )
    return identyfikatory


async def _zamknij(database: Database, identyfikator: uuid.UUID, stan: str, blad: str = "") -> None:
    """Stan końcowy; zmienne (a z nimi odsyłacze i dane zdarzenia) znikają z wiersza."""
    async with database.session() as session:
        rekord = await session.get(WiadomoscWKolejce, identyfikator)
        if rekord is None:
            return
        rekord.stan = stan
        rekord.zmienne = {}
        rekord.blad = blad[:2000]
        if stan in (STAN_WYSLANA, STAN_DZIENNIK):
            rekord.wyslana_at = utcnow()


async def _odloz(database: Database, identyfikator: uuid.UUID, proby: int, blad: str) -> None:
    async with database.session() as session:
        rekord = await session.get(WiadomoscWKolejce, identyfikator)
        if rekord is not None:
            rekord.stan = STAN_CZEKA
            rekord.blad = blad[:2000]
            rekord.nastepna_proba_at = utcnow() + _przerwa(proby)


async def _zwolnij(database: Database, identyfikatory: list[uuid.UUID]) -> None:
    """Podjęte, a niewysłane wiadomości wracają do kolejki od razu (zatrzymanie procesu roboczego)."""
    async with database.session() as session:
        await session.execute(
            update(WiadomoscWKolejce)
            .where(WiadomoscWKolejce.id.in_(identyfikatory), WiadomoscWKolejce.stan == STAN_WYSYLANA)
            .values(stan=STAN_CZEKA)
        )


async def wyslij_oczekujace(
    settings: Settings, database: Database, limit: int = PACZKA, zatrzymaj: asyncio.Event | None = None
) -> dict[str, int]:
    """Wysyła paczkę wiadomości z kolejki; zwraca liczby według wyniku.

    ``zatrzymaj`` przerywa paczkę między wiadomościami: bieżąca wychodzi do końca, a reszta wraca
    do kolejki. Wiadomość przerwana w połowie wyszłaby drugi raz po odzyskaniu zawieszonych.
    """
    await _odzyskaj_zawieszone(database)
    identyfikatory = await _podejmij(database, limit)
    if not identyfikatory:
        return {}
    portal = portal_settings(settings)
    nadawca = poczta_portalu.nadawca(settings, portal)
    wynik: Counter[str] = Counter()
    for numer, identyfikator in enumerate(identyfikatory):
        if zatrzymaj is not None and zatrzymaj.is_set():
            await _zwolnij(database, identyfikatory[numer:])
            break
        async with database.session() as session:
            rekord = await session.get(WiadomoscWKolejce, identyfikator)
        if rekord is None:
            continue
        zmienne = dict(rekord.zmienne or {})
        odpowiedz_do = str(zmienne.get(ZMIENNA_ODPOWIEDZ_DO) or "")
        try:
            wiadomosc = korespondencja.zbuduj(rekord.kod, portal, **_zmienne_szablonu(zmienne))
        except Exception as blad:  # noqa: BLE001 - zły szablon albo zmienne nie naprawią się same
            logger.error(
                "Wiadomość %s (%s) nie daje się złożyć: %s", rekord.kod, rekord.klucz, bez_adresow(blad)
            )
            await _zamknij(database, identyfikator, STAN_BLAD, str(blad))
            wynik[STAN_BLAD] += 1
            continue
        if isinstance(nadawca, poczta_portalu.NadawcaDoDziennika):
            # Bez skonfigurowanej poczty wiadomość nie czeka: włączenie wysyłki po miesiącach
            # wypuściłoby naraz stare przypomnienia o terminach, które dawno minęły.
            nadawca.wyslij(rekord.odbiorca, wiadomosc)
            await _zamknij(database, identyfikator, STAN_DZIENNIK)
            wynik[STAN_DZIENNIK] += 1
            continue
        try:
            if odpowiedz_do:
                await asyncio.to_thread(nadawca.wyslij, rekord.odbiorca, wiadomosc, odpowiedz_do=odpowiedz_do)
            else:
                await asyncio.to_thread(nadawca.wyslij, rekord.odbiorca, wiadomosc)
        except Exception as blad:  # noqa: BLE001 - każda przyczyna daje ponowienie
            opis = str(blad) or blad.__class__.__name__
            if rekord.proby >= PROBY_MAX:
                logger.error(
                    "Wiadomość %s do %s nie wyszła po %d próbach: %s",
                    rekord.kod,
                    _do_dziennika(rekord),
                    rekord.proby,
                    bez_adresow(opis),
                )
                await _zamknij(database, identyfikator, STAN_BLAD, opis)
                wynik[STAN_BLAD] += 1
            else:
                logger.warning(
                    "Wiadomość %s do %s nie wyszła (próba %d): %s",
                    rekord.kod,
                    _do_dziennika(rekord),
                    rekord.proby,
                    bez_adresow(opis),
                )
                await _odloz(database, identyfikator, rekord.proby, opis)
                wynik["ponowienie"] += 1
            continue
        await _zamknij(database, identyfikator, STAN_WYSLANA)
        wynik[STAN_WYSLANA] += 1
    return dict(wynik)


async def stan(database: Database) -> dict[str, int]:
    """Zaległe (czekające ponad ``ZALEGLOSC_PO``) i nieudane w ostatnim tygodniu — dla diagnostyki."""
    teraz = utcnow()
    async with database.session() as session:
        zalegle = await session.scalar(
            select(func.count())
            .select_from(WiadomoscWKolejce)
            .where(
                WiadomoscWKolejce.stan.in_((STAN_CZEKA, STAN_WYSYLANA)),
                WiadomoscWKolejce.utworzona_at < teraz - ZALEGLOSC_PO,
            )
        )
        nieudane = await session.scalar(
            select(func.count())
            .select_from(WiadomoscWKolejce)
            .where(
                WiadomoscWKolejce.stan == STAN_BLAD,
                WiadomoscWKolejce.utworzona_at > teraz - timedelta(days=7),
            )
        )
    return {"zalegle": int(zalegle or 0), "nieudane": int(nieudane or 0)}

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
