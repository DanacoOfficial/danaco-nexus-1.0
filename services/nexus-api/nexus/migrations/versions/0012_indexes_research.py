# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/migrations/versions/0012_indexes_research.py
# Responsibility:   Implements 0012_indexes_research.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Indeksy kluczy obcych w tabelach research.

Rewizja wyłącznie dodająca: indeksy ``research_sources.file_id``, ``research_notes.source_id``
i ``research_reports.collection_id``. PostgreSQL nie zakłada indeksów dla kluczy obcych, więc
usunięcie pliku, źródła albo kolekcji (``ON DELETE SET NULL``) skanowało te tabele w całości.
Nazwy są zgodne z konwencją SQLAlchemy (``ix_<tabela>_<kolumna>``), tak jak ``index=True`` w modelach;
``IF NOT EXISTS`` pozwala przejść po bazie, w której indeks założył już ``schemat --indeksy`` albo
``create_all``. Poprzednia wersja kodu nie zna tych indeksów i działa na tym schemacie bez zmian.
"""

from __future__ import annotations

from alembic import op

revision = "0012"
down_revision = "0011"
branch_labels = None
depends_on = None

#: (nazwa indeksu, tabela, kolumna)
INDEKSY = (
    ("ix_research_sources_file_id", "research_sources", "file_id"),
    ("ix_research_notes_source_id", "research_notes", "source_id"),
    ("ix_research_reports_collection_id", "research_reports", "collection_id"),
)


def upgrade() -> None:
    for nazwa, tabela, kolumna in INDEKSY:
        op.create_index(nazwa, tabela, [kolumna], if_not_exists=True)


def downgrade() -> None:
    for nazwa, tabela, _kolumna in reversed(INDEKSY):
        op.drop_index(nazwa, table_name=tabela, if_exists=True)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
