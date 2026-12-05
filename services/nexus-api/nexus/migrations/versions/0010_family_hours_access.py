# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/migrations/versions/0010_family_hours_access.py
# Responsibility:   Implements 0010_family_hours_access.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Godziny dostępu dziecka w ustawieniach rodziny (ADR-0060 Nexus One).

Rewizja wyłącznie dodająca: kolumna ``rodziny_zasady_dzieci.godziny_dostepu`` jest opcjonalna (``NULL`` — bez
limitu),
więc poprzednia wersja kodu działa na tym schemacie bez zmian (nie zna kolumny i jej nie wypełnia).
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0010"
down_revision = "0009"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "rodziny_zasady_dzieci",
        sa.Column("godziny_dostepu", sa.JSON().with_variant(postgresql.JSONB(), "postgresql"), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("rodziny_zasady_dzieci", "godziny_dostepu")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
