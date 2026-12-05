# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/migrations/versions/0004_families_organizations_supervision.py
# Responsibility:   Implements 0004_families_organizations_supervision.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Rodziny, organizacje i dziennik nadzoru: członkostwo, zaproszenia, zasady profilu przeglądarki.

Rewizja wyłącznie dodająca (nowe tabele): poprzednia wersja kodu działa na tym schemacie bez zmian.
Klucze obce do ``rodziny`` i ``organizacje`` mają ``ON DELETE CASCADE``.
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None

JSON = sa.JSON().with_variant(postgresql.JSONB(), "postgresql")
ID = sa.BigInteger().with_variant(sa.Integer(), "sqlite")
CZAS = sa.DateTime(timezone=True)


def _klucz_do(tabela: str, kolumna: str) -> sa.ForeignKeyConstraint:
    return sa.ForeignKeyConstraint([kolumna], [f"{tabela}.id"], ondelete="CASCADE")


def upgrade() -> None:
    op.create_table(
        "rodziny",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("nazwa", sa.String(length=120), nullable=False),
        sa.Column("utworzona_at", CZAS, nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_table(
        "rodziny_czlonkowie",
        sa.Column("konto_id", sa.Uuid(), nullable=False),
        sa.Column("rodzina_id", sa.Uuid(), nullable=False),
        sa.Column("rola", sa.String(length=20), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("nazwa", sa.String(length=200), nullable=False),
        sa.Column("dolaczyl_at", CZAS, nullable=False),
        _klucz_do("rodziny", "rodzina_id"),
        sa.PrimaryKeyConstraint("konto_id"),
    )
    op.create_index(
        op.f("ix_rodziny_czlonkowie_rodzina_id"), "rodziny_czlonkowie", ["rodzina_id"], unique=False
    )
    op.create_table(
        "rodziny_zaproszenia",
        sa.Column("kod_hash", sa.String(length=64), nullable=False),
        sa.Column("rodzina_id", sa.Uuid(), nullable=False),
        sa.Column("rola", sa.String(length=20), nullable=False),
        sa.Column("utworzyl_konto", sa.Uuid(), nullable=False),
        sa.Column("wygasa_at", CZAS, nullable=False),
        _klucz_do("rodziny", "rodzina_id"),
        sa.PrimaryKeyConstraint("kod_hash"),
    )
    op.create_index(
        op.f("ix_rodziny_zaproszenia_rodzina_id"), "rodziny_zaproszenia", ["rodzina_id"], unique=False
    )
    op.create_index(
        op.f("ix_rodziny_zaproszenia_wygasa_at"), "rodziny_zaproszenia", ["wygasa_at"], unique=False
    )
    op.create_table(
        "rodziny_zasady_dzieci",
        sa.Column("konto_id", sa.Uuid(), nullable=False),
        sa.Column("rodzina_id", sa.Uuid(), nullable=False),
        sa.Column("tryb_filtra", sa.String(length=20), nullable=False),
        sa.Column("hosty_dozwolone", JSON, nullable=False),
        sa.Column("hosty_blokowane", JSON, nullable=False),
        sa.Column("bezpieczne_wyszukiwanie", sa.Boolean(), nullable=False),
        sa.Column("blokada_incognito", sa.Boolean(), nullable=False),
        sa.Column("zmieniono_at", CZAS, nullable=False),
        sa.Column("zmienil_konto", sa.Uuid(), nullable=True),
        _klucz_do("rodziny", "rodzina_id"),
        sa.PrimaryKeyConstraint("konto_id"),
    )
    op.create_index(
        op.f("ix_rodziny_zasady_dzieci_rodzina_id"), "rodziny_zasady_dzieci", ["rodzina_id"], unique=False
    )

    op.create_table(
        "organizacje",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("nazwa", sa.String(length=120), nullable=False),
        sa.Column("utworzona_at", CZAS, nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_table(
        "organizacje_czlonkowie",
        sa.Column("konto_id", sa.Uuid(), nullable=False),
        sa.Column("organizacja_id", sa.Uuid(), nullable=False),
        sa.Column("rola", sa.String(length=20), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("nazwa", sa.String(length=200), nullable=False),
        sa.Column("dolaczyl_at", CZAS, nullable=False),
        _klucz_do("organizacje", "organizacja_id"),
        sa.PrimaryKeyConstraint("konto_id"),
    )
    op.create_index(
        op.f("ix_organizacje_czlonkowie_organizacja_id"),
        "organizacje_czlonkowie",
        ["organizacja_id"],
        unique=False,
    )
    op.create_table(
        "organizacje_zaproszenia",
        sa.Column("kod_hash", sa.String(length=64), nullable=False),
        sa.Column("organizacja_id", sa.Uuid(), nullable=False),
        sa.Column("rola", sa.String(length=20), nullable=False),
        sa.Column("utworzyl_konto", sa.Uuid(), nullable=False),
        sa.Column("wygasa_at", CZAS, nullable=False),
        _klucz_do("organizacje", "organizacja_id"),
        sa.PrimaryKeyConstraint("kod_hash"),
    )
    op.create_index(
        op.f("ix_organizacje_zaproszenia_organizacja_id"),
        "organizacje_zaproszenia",
        ["organizacja_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_organizacje_zaproszenia_wygasa_at"), "organizacje_zaproszenia", ["wygasa_at"], unique=False
    )
    op.create_table(
        "organizacje_zasady",
        sa.Column("organizacja_id", sa.Uuid(), nullable=False),
        sa.Column("zasady", JSON, nullable=False),
        sa.Column("zmieniono_at", CZAS, nullable=False),
        sa.Column("zmienil_konto", sa.Uuid(), nullable=True),
        _klucz_do("organizacje", "organizacja_id"),
        sa.PrimaryKeyConstraint("organizacja_id"),
    )

    op.create_table(
        "nadzor_zdarzenia",
        sa.Column("id", ID, autoincrement=True, nullable=False),
        sa.Column("grupa_id", sa.Uuid(), nullable=False),
        sa.Column("konto_id", sa.Uuid(), nullable=False),
        sa.Column("cel_id", sa.Uuid(), nullable=True),
        sa.Column("rodzaj", sa.String(length=50), nullable=False),
        sa.Column("szczegoly", JSON, nullable=False),
        sa.Column("utworzone_at", CZAS, nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_nadzor_zdarzenia_grupa_id"), "nadzor_zdarzenia", ["grupa_id"], unique=False)
    op.create_index(op.f("ix_nadzor_zdarzenia_konto_id"), "nadzor_zdarzenia", ["konto_id"], unique=False)
    op.create_index(op.f("ix_nadzor_zdarzenia_cel_id"), "nadzor_zdarzenia", ["cel_id"], unique=False)
    op.create_index(
        op.f("ix_nadzor_zdarzenia_utworzone_at"), "nadzor_zdarzenia", ["utworzone_at"], unique=False
    )


def downgrade() -> None:
    op.drop_table("nadzor_zdarzenia")
    op.drop_table("organizacje_zasady")
    op.drop_table("organizacje_zaproszenia")
    op.drop_table("organizacje_czlonkowie")
    op.drop_table("organizacje")
    op.drop_table("rodziny_zasady_dzieci")
    op.drop_table("rodziny_zaproszenia")
    op.drop_table("rodziny_czlonkowie")
    op.drop_table("rodziny")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
