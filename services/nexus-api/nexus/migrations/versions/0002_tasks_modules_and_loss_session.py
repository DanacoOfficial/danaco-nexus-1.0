# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/migrations/versions/0002_tasks_modules_and_loss_session.py
# Responsibility:   Implements 0002_tasks_modules_and_loss_session.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zadania modułów w bazie (``module_jobs``) i znacznik utraty sesji CLI w przebiegu (``runs``).

Rewizja wyłącznie dodająca: poprzednia wersja kodu działa na tym schemacie bez zmian.
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

JSON = sa.JSON().with_variant(postgresql.JSONB(), "postgresql")
CZAS = sa.DateTime(timezone=True)


def upgrade() -> None:
    op.create_table(
        "module_jobs",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("owner_id", sa.Uuid(), nullable=False),
        sa.Column("konto_id", sa.Uuid(), nullable=False),
        sa.Column("koszt", sa.Integer(), nullable=False),
        sa.Column("kind", sa.String(length=100), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("cancel_requested", sa.Boolean(), nullable=False),
        sa.Column("arguments", JSON, nullable=False),
        sa.Column("file_ids", JSON, nullable=False),
        sa.Column("extra_files", JSON, nullable=False),
        sa.Column("progress", sa.Text(), nullable=False),
        sa.Column("result", JSON, nullable=True),
        sa.Column("error", sa.Text(), nullable=False),
        sa.Column("worker_id", sa.String(length=100), nullable=False),
        sa.Column("wznowienia", sa.Integer(), nullable=False),
        sa.Column("created_at", CZAS, nullable=False),
        sa.Column("started_at", CZAS, nullable=True),
        sa.Column("heartbeat_at", CZAS, nullable=True),
        sa.Column("finished_at", CZAS, nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_module_jobs_konto_id"), "module_jobs", ["konto_id"], unique=False)
    op.create_index(op.f("ix_module_jobs_owner_id"), "module_jobs", ["owner_id"], unique=False)
    op.create_index("ix_module_jobs_status_created", "module_jobs", ["status", "created_at"], unique=False)
    op.add_column("runs", sa.Column("utrata_sesji", sa.Boolean(), nullable=False, server_default=sa.false()))


def downgrade() -> None:
    op.drop_column("runs", "utrata_sesji")
    op.drop_table("module_jobs")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
