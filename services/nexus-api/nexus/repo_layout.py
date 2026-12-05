# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/repo_layout.py
# Responsibility:   Implements repo_layout.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Położenie plików repozytorium i wydania względem kodu usługi.

Korzeń kodu to korzeń repozytorium albo katalog wydania zbudowanego z jego fragmentów
(``services/nexus-api``, ``apps/nexus-web/dist``, ``contracts``).
Moduł korzysta tylko z biblioteki standardowej.
"""

from __future__ import annotations

from pathlib import Path

#: Korzeń repozytorium albo wydania: ``<korzeń>/services/nexus-api/nexus/<ten moduł>``.
CODE_ROOT = Path(__file__).resolve().parents[3]
#: Klient webowy: źródła w repozytorium, zbudowany interfejs (``dist``) w wydaniu.
WEB_APP_DIR = CODE_ROOT / "apps" / "nexus-web"
#: Skrypty i pliki wdrożeniowe aplikacji Nexus.
TOOLS_DIR = CODE_ROOT / "tools" / "nexus"
#: Dokumentacja produktu (treści startowe portalu, opisy modułów).
DOCS_DIR = CODE_ROOT / "docs" / "architecture" / "nexus"
#: Nowości dla klienta (plik Markdown).
RELEASE_NOTES_FILE = CODE_ROOT / "services" / "nexus-api" / "content" / "release-notes.md"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
