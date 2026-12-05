# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/migrations/versions/0007_run_scopes_key.py
# Responsibility:   Implements 0007_run_scopes_key.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zakresy klucza urządzenia, którym zlecono przebieg (ograniczenie narzędzi agenta do zakresu klucza).

Rewizja wyłącznie dodająca: kolumna ``runs.zakresy_klucza`` jest opcjonalna, więc poprzednia wersja kodu
działa na tym
schemacie bez zmian (przebieg bez wartości nie ma ograniczenia, jak dotąd).
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("runs", sa.Column("zakresy_klucza", sa.String(length=200), nullable=True))


def downgrade() -> None:
    op.drop_column("runs", "zakresy_klucza")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
