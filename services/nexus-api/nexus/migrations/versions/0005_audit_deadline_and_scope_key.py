# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/migrations/versions/0005_audit_deadline_and_scope_key.py
# Responsibility:   Implements 0005_audit_deadline_and_scope_key.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Dziennik audytowy oraz termin ważności i zakres klucza urządzenia.

Rewizja wyłącznie dodająca: poprzednia wersja kodu działa na tym schemacie bez zmian. Klucze
wydane przed tą rewizją dostają termin 180 dni od jej wykonania i zakresy swojego rodzaju
(``nexus.api.scopes.ZAKRESY_RODZAJU``). Na PostgreSQL wyzwalacz odrzuca zmianę i usunięcie
wpisów dziennika.
"""

from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None

CZAS = sa.DateTime(timezone=True)
ID = sa.BigInteger().with_variant(sa.Integer(), "sqlite")
WAZNOSC_STARYCH_KLUCZY_DNI = 180
ZAKRESY_RODZAJU = {
    "desktop": "czat pulpit urzadzenia",
    "android": "czat urzadzenia",
    "rozszerzenie": "czat rozszerzenie",
    "inne": "czat pliki poczta kalendarz strony badania",
}


def upgrade() -> None:
    op.add_column("device_tokens", sa.Column("expires_at", CZAS, nullable=True))
    op.add_column(
        "device_tokens",
        sa.Column("scope", sa.String(length=200), nullable=False, server_default=sa.text("''")),
    )
    polaczenie = op.get_bind()
    if polaczenie.dialect.name == "postgresql":
        polaczenie.execute(
            sa.text("UPDATE device_tokens SET expires_at = now() + make_interval(days => :dni)"),
            {"dni": WAZNOSC_STARYCH_KLUCZY_DNI},
        )
    else:
        polaczenie.execute(
            sa.text("UPDATE device_tokens SET expires_at = datetime('now', :przesuniecie)"),
            {"przesuniecie": f"+{WAZNOSC_STARYCH_KLUCZY_DNI} days"},
        )
    for rodzaj, zakres in ZAKRESY_RODZAJU.items():
        if rodzaj == "inne":
            polaczenie.execute(
                sa.text("UPDATE device_tokens SET scope = :zakres WHERE kind NOT IN (:a, :b, :c)"),
                {"zakres": zakres, "a": "desktop", "b": "android", "c": "rozszerzenie"},
            )
        else:
            polaczenie.execute(
                sa.text("UPDATE device_tokens SET scope = :zakres WHERE kind = :rodzaj"),
                {"zakres": zakres, "rodzaj": rodzaj},
            )

    op.create_table(
        "audit_log",
        sa.Column("id", ID, primary_key=True, autoincrement=True),
        sa.Column("czas", CZAS, nullable=False),
        sa.Column("podmiot_rodzaj", sa.String(length=20), nullable=False),
        sa.Column("podmiot_id", sa.String(length=64), nullable=False),
        sa.Column("owner_id", sa.Uuid(), nullable=True),
        sa.Column("dzialanie", sa.String(length=60), nullable=False),
        sa.Column("przedmiot", sa.String(length=300), nullable=False),
        sa.Column("wynik", sa.String(length=10), nullable=False),
        sa.Column("adres", sa.String(length=64), nullable=False),
        sa.Column("run_id", sa.Uuid(), nullable=True),
        sa.Column("szczegoly", sa.JSON().with_variant(postgresql.JSONB(), "postgresql"), nullable=False),
    )
    op.create_index("ix_audit_log_konto_czas", "audit_log", ["owner_id", "czas"])
    op.create_index("ix_audit_log_dzialanie_czas", "audit_log", ["dzialanie", "czas"])
    if polaczenie.dialect.name == "postgresql":
        op.execute(
            """
            CREATE FUNCTION audit_log_tylko_dopisywanie() RETURNS trigger AS $$
            BEGIN
                RAISE EXCEPTION 'audit_log jest dziennikiem tylko do dopisywania';
            END;
            $$ LANGUAGE plpgsql
            """
        )
        op.execute(
            "CREATE TRIGGER audit_log_bez_zmian BEFORE UPDATE OR DELETE ON audit_log "
            "FOR EACH ROW EXECUTE FUNCTION audit_log_tylko_dopisywanie()"
        )


def downgrade() -> None:
    polaczenie = op.get_bind()
    if polaczenie.dialect.name == "postgresql":
        op.execute("DROP TRIGGER IF EXISTS audit_log_bez_zmian ON audit_log")
        op.execute("DROP FUNCTION IF EXISTS audit_log_tylko_dopisywanie()")
    op.drop_index("ix_audit_log_dzialanie_czas", table_name="audit_log")
    op.drop_index("ix_audit_log_konto_czas", table_name="audit_log")
    op.drop_table("audit_log")
    op.drop_column("device_tokens", "scope")
    op.drop_column("device_tokens", "expires_at")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
