"""Kolejka przebiegów: priorytet, ponowienia po błędach przejściowych, zadania martwe i pula rozmowy.

Rewizja wyłącznie dodająca: poprzednia wersja kodu działa na tym schemacie bez zmian.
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
    op.add_column("conversations", sa.Column("pula", sa.String(length=40), nullable=False, server_default=""))
    op.add_column("runs", sa.Column("priorytet", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("runs", sa.Column("proby", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("runs", sa.Column("nastepna_proba_at", CZAS, nullable=True))
    op.add_column("runs", sa.Column("rodzaj_bledu", sa.String(length=20), nullable=True))
    op.add_column("runs", sa.Column("martwe_at", CZAS, nullable=True))
    op.create_index("ix_runs_kolejka", "runs", ["status", "priorytet", "created_at"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_runs_kolejka", table_name="runs")
    op.drop_column("runs", "martwe_at")
    op.drop_column("runs", "rodzaj_bledu")
    op.drop_column("runs", "nastepna_proba_at")
    op.drop_column("runs", "proby")
    op.drop_column("runs", "priorytet")
    op.drop_column("conversations", "pula")
