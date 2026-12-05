# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/indexes.py
# Responsibility:   Implements indexes.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Uzgadnianie indeksów schematu z bazą — poza startem API i procesu roboczego.

Migracje zakładają indeksy wyłącznie razem z nową tabelą. Tabela, która istniała, zanim
model dostał ``index=True`` albo ``Index(...)``, zostaje bez indeksu, a zapytania po właścicielu
czytają wtedy całą tabelę. Tak na produkcji zostały bez indeksu ``owner_id`` rozmowy, pliki i sesje.

Brakujące indeksy zakłada osobne polecenie (``nexus-cli schemat --indeksy``), a nie migracja:
budowa indeksu na dużej tabeli trwa, a migracja trzyma transakcję. W PostgreSQL indeks powstaje
``CONCURRENTLY`` (bez
blokady zapisu), na połączeniu bez transakcji, pod sesyjną blokadą doradczą (jeden
uzgadniający naraz), z ``lock_timeout`` i ``statement_timeout``. Indeks, którego budowa się
nie udała, zostaje w PostgreSQL jako nieważny (``indisvalid = false``) — jest wtedy usuwany
i budowany drugi raz; druga porażka kończy się ostrzeżeniem, bez nieważnego indeksu w bazie.
SQLite (testy, rozwój): zwykłe ``CREATE INDEX IF NOT EXISTS``.
"""

from __future__ import annotations

import logging
import re
import time
from dataclasses import dataclass, field
from typing import Any

from sqlalchemy import Index, inspect, text
from sqlalchemy.exc import DBAPIError
from sqlalchemy.ext.asyncio import AsyncConnection
from sqlalchemy.schema import CreateIndex

from nexus.db import Base, Database

logger = logging.getLogger(__name__)

#: Blokada doradcza uzgadniania indeksów — inna niż blokada migracji (``migracje.BLOKADA_MIGRACJI_ID``).
INDEKSY_LOCK_ID = 7_314_226
#: Tyle czeka instrukcja na blokadę tabeli, zanim się podda (długa transakcja innej usługi).
LOCK_TIMEOUT = "5s"
#: Górna granica budowy jednego indeksu.
STATEMENT_TIMEOUT = "30min"
#: Ile prób budowy jednego indeksu (nieważny po pierwszej jest usuwany przed drugą).
PROBY = 2

_CREATE = re.compile(r"^CREATE (UNIQUE )?INDEX ")


@dataclass(slots=True)
class WynikIndeksu:
    """Co stało się z jednym indeksem: ``zalozony`` albo ``blad`` (z opisem)."""

    tabela: str
    nazwa: str
    stan: str
    sekundy: float = 0.0
    opis: str = ""


@dataclass(slots=True)
class Uzgodnienie:
    """Wynik uzgadniania: indeksy przetworzone i nieważne, które zostały w bazie."""

    wyniki: list[WynikIndeksu] = field(default_factory=list)
    niewazne: list[str] = field(default_factory=list)
    zajete: bool = False

    @property
    def udane(self) -> bool:
        return not self.zajete and not self.niewazne and all(w.stan == "zalozony" for w in self.wyniki)


def zadeklarowane() -> list[Index]:
    """Indeksy z modeli wszystkich modułów: ``index=True``, ``Index(...)``, unikalne i częściowe."""
    from nexus.models import zaladuj_modele

    zaladuj_modele()
    return [
        indeks
        for tabela in Base.metadata.sorted_tables
        for indeks in sorted(tabela.indexes, key=lambda pozycja: pozycja.name or "")
        if indeks.name
    ]


def _indeksy_w_bazie(polaczenie: Any, tabele: set[str]) -> dict[str, set[str]]:
    inspektor = inspect(polaczenie)
    istniejace = set(inspektor.get_table_names())
    return {
        tabela: {wpis["name"] for wpis in inspektor.get_indexes(tabela) if wpis.get("name")}
        for tabela in tabele & istniejace
    }


async def _niewazne(polaczenie: AsyncConnection) -> list[str]:
    if polaczenie.dialect.name != "postgresql":
        return []
    wiersze = await polaczenie.execute(
        text(
            "SELECT c.relname FROM pg_index i JOIN pg_class c ON c.oid = i.indexrelid "
            "JOIN pg_namespace n ON n.oid = c.relnamespace "
            "WHERE NOT i.indisvalid AND n.nspname = current_schema() ORDER BY c.relname"
        )
    )
    return [str(wiersz[0]) for wiersz in wiersze]


async def brakujace(database: Database) -> list[Index]:
    """Indeksy zadeklarowane w modelach, których nie ma w bazie (tylko na istniejących tabelach).

    Nieważny indeks PostgreSQL (po nieudanej budowie) liczy się jako brakujący: istnieje
    z nazwy, ale zapytania go nie używają.
    """
    indeksy = zadeklarowane()
    async with database.engine.connect() as polaczenie:
        w_bazie = await polaczenie.run_sync(_indeksy_w_bazie, {indeks.table.name for indeks in indeksy})
        niewazne = set(await _niewazne(polaczenie))
    return [
        indeks
        for indeks in indeksy
        if indeks.table.name in w_bazie
        and (indeks.name not in w_bazie[indeks.table.name] or indeks.name in niewazne)
    ]


async def niewazne(database: Database) -> list[str]:
    """Nazwy nieważnych indeksów PostgreSQL w schemacie (SQLite: zawsze pusto)."""
    async with database.engine.connect() as polaczenie:
        return await _niewazne(polaczenie)


def instrukcja(indeks: Index, dialekt: Any) -> str:
    """``CREATE INDEX … IF NOT EXISTS`` dla dialektu; w PostgreSQL z ``CONCURRENTLY``."""
    ddl = str(CreateIndex(indeks, if_not_exists=True).compile(dialect=dialekt)).strip()
    if dialekt.name == "postgresql":
        ddl = _CREATE.sub(lambda wynik: f"CREATE {wynik.group(1) or ''}INDEX CONCURRENTLY ", ddl, count=1)
    return ddl


async def _wazny(polaczenie: AsyncConnection, nazwa: str) -> bool | None:
    """Czy indeks jest ważny: ``None`` — nie istnieje (PostgreSQL)."""
    return await polaczenie.scalar(
        text("SELECT i.indisvalid FROM pg_index i WHERE i.indexrelid = to_regclass(:nazwa)"),
        {"nazwa": nazwa},
    )


async def _usun_niewazny(polaczenie: AsyncConnection, nazwa: str) -> None:
    cytowana = polaczenie.dialect.identifier_preparer.quote(nazwa)
    await polaczenie.execute(text(f"DROP INDEX CONCURRENTLY IF EXISTS {cytowana}"))


async def _zbuduj_postgres(polaczenie: AsyncConnection, indeks: Index, niewazne: set[str]) -> WynikIndeksu:
    nazwa, tabela = str(indeks.name), indeks.table.name
    if nazwa in niewazne:
        await _usun_niewazny(polaczenie, nazwa)
    ddl = instrukcja(indeks, polaczenie.dialect)
    opis = ""
    start = time.monotonic()
    for proba in range(1, PROBY + 1):
        start = time.monotonic()
        try:
            await polaczenie.execute(text(ddl))
        except DBAPIError as blad:
            opis = str(blad.orig or blad).strip().splitlines()[0][:300]
        if await _wazny(polaczenie, nazwa):
            return WynikIndeksu(tabela, nazwa, "zalozony", time.monotonic() - start)
        # Nieudana budowa CONCURRENTLY zostawia indeks nieważny: zapisy dalej go utrzymują,
        # a zapytania z niego nie korzystają — usuwamy go przed ponowną próbą i po ostatniej.
        await _usun_niewazny(polaczenie, nazwa)
        logger.warning("Indeks %s (%s): próba %d nieudana: %s", nazwa, tabela, proba, opis or "nieważny")
    return WynikIndeksu(tabela, nazwa, "blad", time.monotonic() - start, opis or "indeks nieważny")


async def uzgodnij(database: Database) -> Uzgodnienie:
    """Zakłada brakujące indeksy; każdy z czasem budowy w dzienniku i wyniku.

    W PostgreSQL drugi uzgadniający w tym samym czasie nie czeka, tylko kończy z ``zajete``.
    """
    wynik = Uzgodnienie()
    do_zbudowania = await brakujace(database)
    if database.engine.dialect.name != "postgresql":
        async with database.engine.begin() as polaczenie:
            for indeks in do_zbudowania:
                start = time.monotonic()
                await polaczenie.execute(text(instrukcja(indeks, polaczenie.dialect)))
                wynik.wyniki.append(
                    WynikIndeksu(indeks.table.name, str(indeks.name), "zalozony", time.monotonic() - start)
                )
        return wynik
    async with database.engine.connect() as surowe:
        polaczenie = await surowe.execution_options(isolation_level="AUTOCOMMIT")
        await polaczenie.execute(text(f"SET lock_timeout = '{LOCK_TIMEOUT}'"))
        await polaczenie.execute(text(f"SET statement_timeout = '{STATEMENT_TIMEOUT}'"))
        if not await polaczenie.scalar(text("SELECT pg_try_advisory_lock(:id)"), {"id": INDEKSY_LOCK_ID}):
            wynik.zajete = True
            return wynik
        try:
            niewazne_przed = set(await _niewazne(polaczenie))
            for indeks in do_zbudowania:
                pozycja = await _zbuduj_postgres(polaczenie, indeks, niewazne_przed)
                logger.info(
                    "Indeks %s (%s): %s w %.1f s %s",
                    pozycja.nazwa,
                    pozycja.tabela,
                    pozycja.stan,
                    pozycja.sekundy,
                    pozycja.opis,
                )
                wynik.wyniki.append(pozycja)
            wynik.niewazne = await _niewazne(polaczenie)
        finally:
            await polaczenie.execute(text("SELECT pg_advisory_unlock(:id)"), {"id": INDEKSY_LOCK_ID})
    return wynik

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
