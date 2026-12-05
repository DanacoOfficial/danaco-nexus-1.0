# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/migrations/__init__.py
# Responsibility:   Implements __init__.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Migracje schematu bazy Nexus Home (Alembic): krok wdrożenia i kontrola aktualności.

Schemat PostgreSQL zmieniają wyłącznie rewizje z ``versions/`` (hak wydania ``schemat --migruj``);
procesy usługi tylko sprawdzają rewizję. Rewizje są wyłącznie dodające.
"""

from __future__ import annotations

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

from nexus_home.db import Database

logger = logging.getLogger(__name__)

KATALOG = Path(__file__).resolve().parent
#: Blokada doradcza PostgreSQL migracji (inna niż ``SCHEMA_LOCK_ID`` dawnego ``create_schema``).
BLOKADA_MIGRACJI_ID = 7_314_227
POLECENIE_MIGRACJI = "tools/nexus-home/nexus-home-cli.sh <etap> schemat --migruj"


class SchematNieaktualny(RuntimeError):
    """Baza nie ma schematu albo jest na starszej rewizji, niż wymaga kod."""


@dataclass(frozen=True, slots=True)
class WynikMigracji:
    """Rewizje bazy przed i po migracji (``None``: baza bez tabeli rewizji)."""

    przed: str | None
    po: str | None

    @property
    def zmieniono(self) -> bool:
        return self.przed != self.po


def konfiguracja(url: str | None = None, katalog: Path = KATALOG) -> Config:
    """Konfiguracja Alembic bez pliku ``alembic.ini``: rewizje leżą w pakiecie (Home albo programu kont)."""
    konf = Config()
    konf.set_main_option("script_location", str(katalog))
    konf.set_main_option("version_locations", str(katalog / "versions"))
    if url:
        konf.set_main_option("sqlalchemy.url", url.replace("%", "%%"))
    return konf


def katalog_rewizji(katalog: Path = KATALOG) -> ScriptDirectory:
    return ScriptDirectory.from_config(konfiguracja(katalog=katalog))


def rewizja_docelowa(katalog: Path = KATALOG) -> str:
    """Ostatnia rewizja kodu; wiele głów (rozgałęzienie historii) to błąd, nie wybór."""
    glowa = katalog_rewizji(katalog).get_current_head()
    if glowa is None:
        raise RuntimeError("Kod nie zawiera żadnej rewizji migracji.")
    return glowa


def rewizja_polaczenia(polaczenie: Connection) -> str | None:
    """Rewizja zapisana w bazie albo ``None``, gdy tabeli rewizji jeszcze nie ma."""
    return MigrationContext.configure(polaczenie).get_current_revision()


async def rewizja_bazy(database: Database) -> str | None:
    async with database.engine.connect() as polaczenie:
        return await polaczenie.run_sync(rewizja_polaczenia)


def kod_obsluzy_rewizje(biezaca: str | None, docelowa: str, katalog: Path = KATALOG) -> bool:
    """Czy kod w rewizji ``docelowa`` pracuje na bazie w ``biezaca``; rewizja nieznana kodowi jest nowsza."""
    if biezaca is None:
        return False
    if biezaca == docelowa:
        return True
    starsze = {rewizja.revision for rewizja in katalog_rewizji(katalog).walk_revisions("base", docelowa)}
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
            f"Schemat bazy Nexus Home jest w rewizji {biezaca or 'brak'}, a kod wymaga {docelowa}. "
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


async def migruj(
    database: Database, katalog: Path = KATALOG, blokada: int = BLOKADA_MIGRACJI_ID, nazwa: str = "Nexus Home"
) -> WynikMigracji:
    """Doprowadza bazę do ostatniej rewizji w jednej transakcji (PostgreSQL: pod blokadą doradczą)."""
    konf = konfiguracja(katalog=katalog)
    async with database.engine.begin() as polaczenie:
        if polaczenie.dialect.name == "postgresql":
            await polaczenie.execute(text("SELECT pg_advisory_xact_lock(:id)"), {"id": blokada})
        wynik = await polaczenie.run_sync(_uruchom, konf)
    if wynik.zmieniono:
        logger.info("Migracja schematu %s: %s → %s", nazwa, wynik.przed or "brak", wynik.po)
    return wynik


def sql_migracji(url: str, katalog: Path = KATALOG) -> str:
    """Instrukcje SQL migracji od pustej bazy do ostatniej rewizji, bez łączenia się z bazą."""
    konf = konfiguracja(url, katalog)
    konf.output_buffer = io.StringIO()
    command.upgrade(konf, "head", sql=True)
    return konf.output_buffer.getvalue()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
