# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/migrations/versions/0008_audit_deletion_accounts.py
# Responsibility:   Implements 0008_audit_deletion_accounts.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Dziennik audytowy: kontrolowane usunięcie wpisów konta przy usunięciu konta.

Rewizja wyłącznie dodająca w sensie zgodności wstecznej: tabela i wyzwalacz ``audit_log_bez_zmian`` zostają,
zmienia
się tylko ciało funkcji wyzwalacza (``CREATE OR REPLACE``), a starsza wersja kodu nigdy nie usuwa wpisów,
więc działa
na tym schemacie bez zmian. Poza usunięciem konta wyzwalacz nadal odrzuca każdą zmianę i każde usunięcie.

Funkcja dopuszcza ``DELETE`` wyłącznie wtedy, gdy transakcja ustawiła zmienną ``nexus.deletion_accounts`` na
identyfikator
konta usuwanego wiersza (``set_config(..., true)`` — zmienna ważna tylko do końca transakcji). Ustawia ją
jedna
funkcja aplikacji, ``nexus.audit.usun_wpisy_konta``, wołana z ``nexus.deletion_accounts``. ``UPDATE`` nie ma
wyjątku.
Na SQLite (testy, rozwój) wyzwalacza nie ma.
"""

from __future__ import annotations

from alembic import op

revision = "0008"
down_revision = "0007"
branch_labels = None
depends_on = None

NOWA_FUNKCJA = """
CREATE OR REPLACE FUNCTION audit_log_tylko_dopisywanie() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'DELETE'
       AND OLD.owner_id IS NOT NULL
       AND current_setting('nexus.deletion_accounts', true) = OLD.owner_id::text THEN
        RETURN OLD;
    END IF;
    RAISE EXCEPTION 'audit_log jest dziennikiem tylko do dopisywania';
END;
$$ LANGUAGE plpgsql
"""

STARA_FUNKCJA = """
CREATE OR REPLACE FUNCTION audit_log_tylko_dopisywanie() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'audit_log jest dziennikiem tylko do dopisywania';
END;
$$ LANGUAGE plpgsql
"""


def upgrade() -> None:
    if op.get_bind().dialect.name == "postgresql":
        op.execute(NOWA_FUNKCJA)


def downgrade() -> None:
    if op.get_bind().dialect.name == "postgresql":
        op.execute(STARA_FUNKCJA)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
