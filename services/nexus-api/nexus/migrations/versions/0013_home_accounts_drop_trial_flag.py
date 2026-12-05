# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/migrations/versions/0013_home_accounts_drop_trial_flag.py
# Responsibility:   Implements 0013_home_accounts_drop_trial_flag.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Pamięć kont Home bez kolumny ``konto_probne``.

Kolumnę ``konta_home.konto_probne`` (``NOT NULL``, bez wartości domyślnej) założył dawny ``create_all``
w bazach produkcji i stagingu; model stracił ją razem z kontami próbnymi, a rewizja ``0001`` jej nie zna.
Zapis nowego konta Home kończył się więc błędem ``NotNullViolationError`` (HTTP 500 przy pierwszym
logowaniu; doraźnie kolumna dostała w obu bazach ``DEFAULT false``). Rewizja usuwa kolumnę tylko tam,
gdzie istnieje; pusta baza jej nie ma. Żadne wydanie od ``nr-10`` kolumny nie czyta ani nie zapisuje, więc
cofnięcie wydania działa na nowym schemacie. Wycofanie rewizji kolumny nie odtwarza: jej wartości
dotyczyły kont próbnych, których już nie ma.
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import context, op

revision = "0013"
down_revision = "0012"
branch_labels = None
depends_on = None

TABLE = "konta_home"
COLUMN = "konto_probne"


def upgrade() -> None:
    # Tryb offline (``--sql``) opisuje pustą bazę, w której kolumny nie ma.
    if context.is_offline_mode():
        return
    columns = {c["name"] for c in sa.inspect(op.get_bind()).get_columns(TABLE)}
    if COLUMN in columns:
        op.drop_column(TABLE, COLUMN)


def downgrade() -> None:
    pass

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
