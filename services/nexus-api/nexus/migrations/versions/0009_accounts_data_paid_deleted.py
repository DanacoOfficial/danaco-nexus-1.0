# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/migrations/versions/0009_accounts_data_paid_deleted.py
# Responsibility:   Implements 0009_accounts_data_paid_deleted.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Pamięć kont Home: kiedy usunięto dane funkcji płatnych konta.

Rewizja wyłącznie dodająca: kolumna ``konta_home.dane_platne_usuniete_at`` jest opcjonalna, więc poprzednia
wersja
kodu działa na tym schemacie bez zmian (nie zna kolumny i jej nie wypełnia). Wartość zapisuje
``nexus.deletion_accounts.usun_dane_ponad_plan`` po zdarzeniu Home „dane ponad plan bezpłatny do usunięcia” i
pokazuje ją
interfejs, żeby użytkownik wiedział, dlaczego rozmów i części plików już nie ma.
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0009"
down_revision = "0008"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "konta_home", sa.Column("dane_platne_usuniete_at", sa.DateTime(timezone=True), nullable=True)
    )


def downgrade() -> None:
    op.drop_column("konta_home", "dane_platne_usuniete_at")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
