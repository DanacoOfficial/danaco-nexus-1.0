# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/migrations/account_tables/0001_drop_account_tables.py
# Responsibility:   Implements 0001_drop_account_tables.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Usunięcie tabel kont z bazy Nexus Home (P1 krok 4e, część 2c): wyjątek od rewizji wyłącznie dodających.

Osobny łańcuch (tabela rewizji ``alembic_version_tabele_kont``); stosuje go wyłącznie
``nexus-home-cli schemat --usun-tabele-kont --wykonaj`` po kontroli zgodności z bazą programu kont
(``nexus_home.account_tables_removal``). Wycofanie zakłada puste tabele kont w postaci z rewizji ``0001``
programu kont; dane wracają do Home tylko kopią z bazy programu kont.

Rewizja: 0001
Poprzednia: brak
"""

from __future__ import annotations

import importlib.util
from types import ModuleType

import sqlalchemy as sa
from alembic import op

from nexus_accounts.migrations import KATALOG as KATALOG_KONT

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

ZOSTAJE = "administracja_czynnosci"


def _rewizja_kont() -> ModuleType:
    """Rewizja ``0001`` programu kont: tabele kont w kolejności kluczy obcych i ich definicje."""
    plik = KATALOG_KONT / "versions" / "0001_initial_accounts.py"
    opis = importlib.util.spec_from_file_location("nexus_accounts_rewizja_0001", plik)
    assert opis is not None and opis.loader is not None
    modul = importlib.util.module_from_spec(opis)
    opis.loader.exec_module(modul)
    return modul


def upgrade() -> None:
    istniejace = set(sa.inspect(op.get_bind()).get_table_names())
    for tabela in reversed(_rewizja_kont().TABELE):
        if tabela != ZOSTAJE and tabela in istniejace:
            op.drop_table(tabela)


def downgrade() -> None:
    _rewizja_kont().upgrade()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
