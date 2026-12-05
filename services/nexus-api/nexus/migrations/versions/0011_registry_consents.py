# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/migrations/versions/0011_registry_consents.py
# Responsibility:   Implements 0011_registry_consents.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Rejestr zgód użytkownika (zgoda na przetwarzanie wizerunku).

Rewizja wyłącznie dodająca: nowa tabela ``zgody`` (konto, rodzaj zgody, wersja treści, daty udzielenia i
wycofania). Poprzednia wersja kodu jej nie zna i działa na tym schemacie bez zmian.
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0011"
down_revision = "0010"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "zgody",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("owner_id", sa.Uuid(), nullable=False),
        sa.Column("rodzaj", sa.String(40), nullable=False),
        sa.Column("wersja_tresci", sa.String(40), nullable=False),
        sa.Column("udzielona_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("wycofana_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("zrodlo", sa.String(40), nullable=False, server_default="sesja"),
    )
    op.create_index("ix_zgody_owner_id", "zgody", ["owner_id"])
    op.create_index("ix_zgody_konto_rodzaj", "zgody", ["owner_id", "rodzaj"])


def downgrade() -> None:
    op.drop_index("ix_zgody_konto_rodzaj", table_name="zgody")
    op.drop_index("ix_zgody_owner_id", table_name="zgody")
    op.drop_table("zgody")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
