# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/migrations/versions/0006_keys_mode_warning.py
# Responsibility:   Implements 0006_keys_mode_warning.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Tryb ostrzegawczy kluczy urządzeń istniejących przed wprowadzeniem terminu i zakresu.

Rewizja wyłącznie dodająca: kolumna ``device_tokens.tryb_ostrzegawczy`` (domyślnie fałsz, więc poprzednia
wersja kodu
działa na tym schemacie bez zmian). Wszystkie klucze, które istnieją w chwili migracji, dostają wartość
prawda: dopóki
``NEXUS_KLUCZE_OSTRZEGAJ=1``, ich wygaśnięcie i wyjście poza zakres nie kończą się odrzuceniem, tylko wpisem
``klucz_ostrzezenie`` w dzienniku audytowym (ROADMAPA, ryzyko „zakresy kluczy urządzeń”). Klucze wydane po
migracji mają
wartość fałsz i podlegają terminowi oraz zakresowi od pierwszego dnia.
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "device_tokens",
        sa.Column("tryb_ostrzegawczy", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.execute(sa.text("UPDATE device_tokens SET tryb_ostrzegawczy = :wartosc").bindparams(wartosc=True))


def downgrade() -> None:
    op.drop_column("device_tokens", "tryb_ostrzegawczy")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
