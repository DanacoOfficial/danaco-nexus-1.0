# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/migrations/__init__.py
# Responsibility:   Implements __init__.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Migracje schematu bazy (Alembic): wykonanie jako krok wdrożenia i kontrola aktualności.

Schemat PostgreSQL tworzą i zmieniają wyłącznie rewizje z ``versions/``. Procesy usług (API,
proces roboczy, CLI, ``doctor``) schematu nie zmieniają: sprawdzają, czy baza jest na ostatniej
rewizji kodu. Migrację wykonuje krok wdrożenia (``nexus-cli schemat --migruj``) kodem nowej
wersji, zanim ta przejmie ruch, więc rewizje są wyłącznie dodające — poprzednia wersja musi
działać na nowszym schemacie (cofnięcie wydania nie cofa bazy).
"""

from __future__ import annotations

import asyncio
import io
import logging
from dataclasses import dataclass
from pathlib import Path

from alembic import command
from alembic.config import Config
from alembic.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy import text
from sqlalchemy.engine import Connection
from sqlalchemy.exc import DBAPIError

from nexus.db import Database

logger = logging.getLogger(__name__)

KATALOG = Path(__file__).resolve().parent
#: Blokada doradcza PostgreSQL: jedna migracja naraz, także przy równoległych wdrożeniach.
BLOKADA_MIGRACJI_ID = 7_314_225
POLECENIE_MIGRACJI = "deploy/nexus-cli.sh schemat --migruj"
LOCK_TIMEOUT_MIGRACJI = "5s"
PROBY_MIGRACJI = 5
PRZERWA_MIGRACJI_S = 3.0
#: Kod błędu PostgreSQL ``lock_not_available`` (przekroczony ``lock_timeout``).
BLAD_CZASU_BLOKADY = "55P03"


class SchematNieaktualny(RuntimeError):
    """Baza nie ma schematu albo jest na starszej rewizji, niż wymaga kod."""


@dataclass(frozen=True, slots=True)
class WynikMigracji:
    """Rewizje bazy przed i po migracji (``None``: baza bez schematu)."""

    przed: str | None
    po: str | None

    @property
    def zmieniono(self) -> bool:
        return self.przed != self.po


def konfiguracja(url: str | None = None) -> Config:
    """Konfiguracja Alembic bez pliku ``alembic.ini``: rewizje leżą w pakiecie."""
    konf = Config()
    konf.set_main_option("script_location", str(KATALOG))
    konf.set_main_option("version_locations", str(KATALOG / "versions"))
    if url:
        konf.set_main_option("sqlalchemy.url", url.replace("%", "%%"))
    return konf


def katalog_rewizji() -> ScriptDirectory:
    return ScriptDirectory.from_config(konfiguracja())


def rewizja_docelowa() -> str:
    """Ostatnia rewizja kodu; wiele głów (rozgałęzienie historii) to błąd, nie wybór."""
    glowa = katalog_rewizji().get_current_head()
    if glowa is None:
        raise RuntimeError("Kod nie zawiera żadnej rewizji migracji.")
    return glowa


def rewizja_polaczenia(polaczenie: Connection) -> str | None:
    """Rewizja zapisana w bazie albo ``None``, gdy tabeli rewizji jeszcze nie ma."""
    return MigrationContext.configure(polaczenie).get_current_revision()


async def rewizja_bazy(database: Database) -> str | None:
    async with database.engine.connect() as polaczenie:
        return await polaczenie.run_sync(rewizja_polaczenia)


def kod_obsluzy_rewizje(biezaca: str | None, docelowa: str) -> bool:
    """Czy kod w rewizji ``docelowa`` może pracować na bazie w rewizji ``biezaca``.

    Baza starsza od kodu nie ma jeszcze tabel i kolumn, których kod używa. Baza w rewizji
    nieznanej kodowi jest nowsza (wydanie zostało cofnięte po migracji) i dzięki rewizjom
    wyłącznie dodającym nadal się nadaje.
    """
    if biezaca is None:
        return False
    if biezaca == docelowa:
        return True
    starsze = {rewizja.revision for rewizja in katalog_rewizji().walk_revisions("base", docelowa)}
    return biezaca not in starsze


async def wymagaj_aktualnego(database: Database) -> None:
    """Start procesu na gotowym schemacie; SQLite (testy, rozwój) dostaje tabele z modeli."""
    if database.engine.dialect.name != "postgresql":
        await database.create_schema()
        return
    docelowa = rewizja_docelowa()
    biezaca = await rewizja_bazy(database)
    if not kod_obsluzy_rewizje(biezaca, docelowa):
        raise SchematNieaktualny(
            f"Schemat bazy jest w rewizji {biezaca or 'brak'}, a kod wymaga {docelowa}. "
            f"Wykonaj migrację: {POLECENIE_MIGRACJI}"
        )
    if biezaca != docelowa:
        logger.info(
            "Schemat bazy (rewizja %s) jest nowszy od kodu (%s) — wydanie po cofnięciu.", biezaca, docelowa
        )


def _uruchom(polaczenie: Connection, konf: Config) -> WynikMigracji:
    konf.attributes["connection"] = polaczenie
    przed = rewizja_polaczenia(polaczenie)
    command.upgrade(konf, "head")
    return WynikMigracji(przed, rewizja_polaczenia(polaczenie))


def _przekroczono_czas_blokady(blad: DBAPIError) -> bool:
    return getattr(blad.orig, "sqlstate", None) == BLAD_CZASU_BLOKADY or "lock timeout" in str(blad.orig)


async def _migruj_raz(database: Database, konf: Config) -> WynikMigracji:
    async with database.engine.begin() as polaczenie:
        if polaczenie.dialect.name == "postgresql":
            await polaczenie.execute(text("SELECT pg_advisory_xact_lock(:id)"), {"id": BLOKADA_MIGRACJI_ID})
            await polaczenie.execute(text(f"SET LOCAL lock_timeout = '{LOCK_TIMEOUT_MIGRACJI}'"))
        return await polaczenie.run_sync(_uruchom, konf)


async def migruj(database: Database) -> WynikMigracji:
    """Doprowadza bazę do ostatniej rewizji w jednej transakcji pod blokadą doradczą.

    DDL czeka na blokadę tabeli najwyżej ``LOCK_TIMEOUT_MIGRACJI`` (nie tamuje ruchu); po przekroczeniu
    migracja startuje od nowa, do ``PROBY_MIGRACJI`` razy.
    """
    konf = konfiguracja()
    for proba in range(1, PROBY_MIGRACJI + 1):
        try:
            wynik = await _migruj_raz(database, konf)
            break
        except DBAPIError as blad:
            if not _przekroczono_czas_blokady(blad) or proba == PROBY_MIGRACJI:
                raise
            logger.warning(
                "Migracja schematu: blokada tabeli zajęta, próba %d z %d, ponowienie za %.0f s",
                proba,
                PROBY_MIGRACJI,
                PRZERWA_MIGRACJI_S,
            )
            await asyncio.sleep(PRZERWA_MIGRACJI_S)
    if wynik.zmieniono:
        logger.info("Migracja schematu: %s → %s", wynik.przed or "brak", wynik.po)
    return wynik


def sql_migracji(url: str) -> str:
    """Instrukcje SQL migracji od pustej bazy do ostatniej rewizji, bez łączenia się z bazą."""
    konf = konfiguracja(url)
    konf.output_buffer = io.StringIO()
    command.upgrade(konf, "head", sql=True)
    return konf.output_buffer.getvalue()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
