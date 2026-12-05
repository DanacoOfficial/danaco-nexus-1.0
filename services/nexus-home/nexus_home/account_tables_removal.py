# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/account_tables_removal.py
# Responsibility:   Implements account_tables_removal.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Usunięcie tabel kont z bazy Nexus Home po przeniesieniu do programu kont (P1 krok 4e, część 2c).

Rewizja leży w osobnym łańcuchu Alembic (``migrations/account_tables``, tabela rewizji
``alembic_version_tabele_kont``), więc hak wydania (``schemat --migruj``) jej nie stosuje. Wykonuje ją
``nexus-home-cli schemat --usun-tabele-kont --baza-kont <adres> --wykonaj`` po kontroli zgodności z bazą
programu kont; ``--odtworz-tabele-kont`` cofa rewizję (puste tabele kont).
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass

from alembic import command
from alembic.config import Config
from alembic.migration import MigrationContext
from sqlalchemy import inspect, text
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import AsyncConnection

from nexus_accounts import migrations as migracje_kont
from nexus_accounts.schema import ACCOUNT_TABLES
from nexus_home import migrations
from nexus_home.db import Database

KATALOG_REWIZJI = migrations.KATALOG / "account_tables"
TABELA_REWIZJI = "alembic_version_tabele_kont"
#: ``administracja_czynnosci`` zostaje w obu bazach (czynności administratora każdego programu).
TABELE = tuple(tabela for tabela in ACCOUNT_TABLES if tabela != "administracja_czynnosci")
BAZA_KONT_NIEAKTUALNA = (
    "Baza programu kont nie jest w ostatniej rewizji: nexus-accounts-cli schemat --migruj."
)


class BladUsuniecia(RuntimeError):
    """Usunięcia nie wykonano: baza programu kont nie jest gotowa."""


@dataclass(frozen=True, slots=True)
class Porownanie:
    tabela: str
    w_home: int
    w_kontach: int

    @property
    def zgodne(self) -> bool:
        return self.w_kontach >= self.w_home


@dataclass(frozen=True, slots=True)
class Raport:
    porownania: tuple[Porownanie, ...] = ()
    brakujace_konta: int = 0
    wykonano: bool = False
    juz_usuniete: bool = False

    @property
    def zgodne(self) -> bool:
        return self.brakujace_konta == 0 and all(p.zgodne for p in self.porownania)


def konfiguracja() -> Config:
    """Konfiguracja Alembic łańcucha usunięcia: środowisko Home, własny katalog i tabela rewizji."""
    konf = migrations.konfiguracja()
    konf.set_main_option("version_locations", str(KATALOG_REWIZJI))
    konf.attributes["version_table"] = TABELA_REWIZJI
    return konf


def _rewizja(polaczenie: Connection) -> str | None:
    return MigrationContext.configure(
        polaczenie, opts={"version_table": TABELA_REWIZJI}
    ).get_current_revision()


def _liczby(polaczenie: Connection) -> tuple[dict[str, int], set[uuid.UUID]]:
    istniejace = set(inspect(polaczenie).get_table_names())
    liczby = {
        tabela: int(polaczenie.execute(text(f"SELECT count(*) FROM {tabela}")).scalar_one())
        for tabela in TABELE
        if tabela in istniejace
    }
    konta: set[uuid.UUID] = set()
    if "portal_users" in istniejace:
        konta = {uuid.UUID(str(w)) for w in polaczenie.execute(text("SELECT id FROM portal_users")).scalars()}
    return liczby, konta


def _zastosuj(polaczenie: Connection, wstecz: bool) -> None:
    konf = konfiguracja()
    konf.attributes["connection"] = polaczenie
    if wstecz:
        command.downgrade(konf, "base")
    else:
        command.upgrade(konf, "head")


async def _blokada(polaczenie: AsyncConnection) -> None:
    if polaczenie.dialect.name == "postgresql":
        await polaczenie.execute(
            text("SELECT pg_advisory_xact_lock(:id)"), {"id": migrations.BLOKADA_MIGRACJI_ID}
        )


async def tabele_kont_usuniete(database: Database) -> bool:
    async with database.engine.connect() as polaczenie:
        return await polaczenie.run_sync(_rewizja) is not None


async def usun_tabele_kont(
    home: Database, konta: Database, wykonaj: bool, mimo_roznic: bool = False
) -> Raport:
    """Porównuje tabele kont obu baz; przy zgodności (albo ``mimo_roznic``) i ``wykonaj`` usuwa je z Home.

    Zgodność: każde konto z Home jest w bazie programu kont, a żadna tabela kont nie ma tam mniej wierszy.
    """
    if await migracje_kont.rewizja_bazy(konta) != migracje_kont.rewizja_docelowa():
        raise BladUsuniecia(BAZA_KONT_NIEAKTUALNA)
    async with konta.engine.connect() as polaczenie:
        liczby_kont, konta_kont = await polaczenie.run_sync(_liczby)
    async with home.engine.begin() as polaczenie:
        await _blokada(polaczenie)
        if await polaczenie.run_sync(_rewizja) is not None:
            return Raport(juz_usuniete=True)
        liczby_home, konta_home = await polaczenie.run_sync(_liczby)
        raport = Raport(
            tuple(Porownanie(t, n, liczby_kont.get(t, 0)) for t, n in liczby_home.items()),
            len(konta_home - konta_kont),
        )
        if wykonaj and (raport.zgodne or mimo_roznic):
            await polaczenie.run_sync(_zastosuj, False)
            return Raport(raport.porownania, raport.brakujace_konta, wykonano=True)
    return raport


async def odtworz_tabele_kont(home: Database) -> bool:
    """Cofa usunięcie: puste tabele kont w bazie Home; ``False``, gdy tabel nie usuwano."""
    async with home.engine.begin() as polaczenie:
        await _blokada(polaczenie)
        if await polaczenie.run_sync(_rewizja) is None:
            return False
        await polaczenie.run_sync(_zastosuj, True)
    return True


def opis(raport: Raport) -> str:
    if raport.juz_usuniete:
        return "Tabele kont są już usunięte z bazy Nexus Home."
    wiersze = [
        f"{p.tabela}: Home {p.w_home}, program kont {p.w_kontach}{'' if p.zgodne else ' — MNIEJ'}"
        for p in raport.porownania
    ]
    wiersze.append(f"Konta z Home nieobecne w bazie programu kont: {raport.brakujace_konta}")
    if raport.wykonano:
        wiersze.append(f"Usunięto {len(raport.porownania)} tabel kont z bazy Nexus Home.")
    elif raport.zgodne:
        wiersze.append("Zgodne. Usunięcie: ta sama komenda z --wykonaj.")
    else:
        wiersze.append("Niezgodne — nic nie usunięto (świadome usunięcie: --wykonaj --mimo-roznic).")
    return "\n".join(wiersze)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
