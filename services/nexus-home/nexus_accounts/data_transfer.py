# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/data_transfer.py
# Responsibility:   Implements data_transfer.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Jednorazowe przeniesienie danych kont z bazy Nexus Home do bazy programu kont (P1 krok 4e).

Kopiuje wiersze tabel ``ACCOUNT_TABLES`` w kolejności kluczy obcych, w jednej transakcji bazy docelowej.
Baza docelowa musi mieć aktualny schemat i puste tabele kont, inaczej przeniesienie odmawia
(``TransferRefused``) bez zmian. Baza źródłowa jest tylko czytana. Na PostgreSQL licznik kolumny
autonumerowanej (``portal_proby_logowania.id``) dostaje wartość po skopiowanych wierszach.
"""

from __future__ import annotations

from sqlalchemy import func, inspect, select, text

from nexus_accounts.schema import ACCOUNT_TABLES, accounts_metadata
from nexus_home.db import Database

BATCH_SIZE = 1000


class TransferRefused(RuntimeError):
    """Baza programu kont ma już dane kont; przeniesienie wykonuje się raz, na pustą bazę."""


async def transfer_accounts(source: Database, target: Database) -> dict[str, int]:
    """Kopiuje tabele kont; wynik: liczba wierszy na tabelę (tabela nieobecna w źródle — 0)."""
    metadane = accounts_metadata()
    async with source.engine.connect() as zrodlo, target.engine.begin() as cel:
        w_zrodle = set(await zrodlo.run_sync(lambda polaczenie: inspect(polaczenie).get_table_names()))
        for nazwa in ACCOUNT_TABLES:
            zapytanie = select(func.count()).select_from(metadane.tables[nazwa])
            if (await cel.execute(zapytanie)).scalar_one():
                raise TransferRefused(f"tabela {nazwa} w bazie programu kont nie jest pusta")
        wynik: dict[str, int] = {}
        for nazwa in ACCOUNT_TABLES:
            tabela = metadane.tables[nazwa]
            wiersze: list[dict[str, object]] = []
            if nazwa in w_zrodle:
                wiersze = [dict(w) for w in (await zrodlo.execute(select(tabela))).mappings()]
            for poczatek in range(0, len(wiersze), BATCH_SIZE):
                await cel.execute(tabela.insert(), wiersze[poczatek : poczatek + BATCH_SIZE])
            wynik[nazwa] = len(wiersze)
            kolumna = tabela.autoincrement_column
            if kolumna is not None and cel.dialect.name == "postgresql":
                await cel.execute(
                    text(
                        f"SELECT setval(pg_get_serial_sequence('{nazwa}', '{kolumna.name}'), "
                        f"COALESCE(MAX({kolumna.name}), 1), MAX({kolumna.name}) IS NOT NULL) FROM {nazwa}"
                    )
                )
    return wynik

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
