"""Godziny dostępu dziecka w ustawieniach rodziny (decyzja właściciela 50, ADR-0060 Nexus One).

Rewizja wyłącznie dodająca: kolumna ``rodziny_zasady_dzieci.godziny_dostepu`` jest opcjonalna (``NULL`` — bez limitu),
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
