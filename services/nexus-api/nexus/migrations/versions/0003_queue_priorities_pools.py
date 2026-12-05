# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/migrations/versions/0003_queue_priorities_pools.py
# Responsibility:   Implements 0003_queue_priorities_pools.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kolejka przebiegów: priorytet, ponowienia po błędach przejściowych, zadania martwe i pula rozmowy.

Rewizja wyłącznie dodająca: poprzednia wersja kodu działa na tym schemacie bez zmian. Indeks
``ix_runs_kolejka`` jest zadeklarowany w modelu ``Run`` i powstaje poleceniem ``schemat --indeksy``
(``CONCURRENTLY``): budowa indeksu na dużej tabeli ``runs`` w migracji trzymałaby blokadę zapisu.
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None

CZAS = sa.DateTime(timezone=True)


def upgrade() -> None:
    op.add_column(
        "conversations", sa.Column("pula", sa.String(length=40), nullable=False, server_default=sa.text("''"))
    )
    op.add_column("runs", sa.Column("priorytet", sa.Integer(), nullable=False, server_default=sa.text("0")))
    op.add_column("runs", sa.Column("proby", sa.Integer(), nullable=False, server_default=sa.text("0")))
    op.add_column("runs", sa.Column("nastepna_proba_at", CZAS, nullable=True))
    op.add_column("runs", sa.Column("rodzaj_bledu", sa.String(length=20), nullable=True))
    op.add_column("runs", sa.Column("martwe_at", CZAS, nullable=True))


def downgrade() -> None:
    op.drop_index("ix_runs_kolejka", table_name="runs", if_exists=True)
    op.drop_column("runs", "martwe_at")
    op.drop_column("runs", "rodzaj_bledu")
    op.drop_column("runs", "nastepna_proba_at")
    op.drop_column("runs", "proby")
    op.drop_column("runs", "priorytet")
    op.drop_column("conversations", "pula")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
