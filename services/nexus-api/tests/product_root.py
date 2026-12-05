# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/product_root.py
# Responsibility:   Implements product_root.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Katalog produktu Nexus w układzie repozytorium: ścieżki dawnego katalogu ``nexus/`` mapują się na nowe."""

from __future__ import annotations

from pathlib import Path

REPOSITORY = Path(__file__).resolve().parents[3]
#: Pierwszy segment ścieżki dawnego katalogu produktu → ścieżka w repozytorium.
SEGMENTS = {
    "frontend": "apps/nexus-web",
    "desktop": "apps/nexus-desktop",
    "android": "apps/nexus-android",
    "extension": "apps/nexus-extension",
    "design-tokens": "packages/nexus-design-tokens",
    "deploy": "tools/nexus",
    "dokumentacja": "docs/architecture/nexus",
    "marka": "design/brand/nexus",
    "narzedzia": "tools/nexus",
    "backend": "services/nexus-api",
    "NOWOSCI.md": "docs/release-notes/nexus.md",
    "CHANGELOG.md": "docs/changelog/nexus.md",
    "README.md": "docs/architecture/nexus/overview.md",
}


class ProductRoot(type(Path())):  # type: ignore[misc]
    """Korzeń produktu: pierwszy segment dołączanej ścieżki wskazuje nowe położenie."""

    def __truediv__(self, key):  # noqa: ANN001, ANN204
        parts = Path(key).parts
        if parts and parts[0] in SEGMENTS:
            return REPOSITORY.joinpath(SEGMENTS[parts[0]], *parts[1:])
        return REPOSITORY / key


def product_root() -> Path:
    """Korzeń produktu (dawny katalog ``nexus/``) jako obiekt mapujący pierwszy segment ścieżki."""
    return ProductRoot(REPOSITORY)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
