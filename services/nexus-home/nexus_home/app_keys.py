# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/app_keys.py
# Responsibility:   Implements app_keys.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Klucze serwerów aplikacji (``Authorization: Bearer nxa_…``): rozpoznanie aplikacji po kluczu.

Wspólne dla programu kont (``/oauth/token`` bez limitu prób dla serwera aplikacji) i Nexus Home
(``/api/access``, usługi aplikacji). Skróty kluczy są w ``Settings.klucze_aplikacji``.
"""

from __future__ import annotations

import hashlib
import hmac

from fastapi import Request

from nexus_home.config import Settings

PREFIKS_KLUCZA = "nxa_"


def skrot_klucza(klucz: str) -> str:
    return hashlib.sha256(klucz.encode("utf-8")).hexdigest()


def aplikacja_klucza(settings: Settings, klucz: str) -> str | None:
    """Aplikacja, której przypisano klucz; porównanie w stałym czasie, bez wcześniejszego wyjścia."""
    skrot = skrot_klucza(klucz)
    aplikacja: str | None = None
    for nazwa, oczekiwany in settings.klucze_aplikacji.items():
        if hmac.compare_digest(skrot, oczekiwany):
            aplikacja = nazwa
    return aplikacja


def aplikacja_zadania(settings: Settings, request: Request) -> str | None:  # quality-check: no-mutation — typ
    """Aplikacja wskazana kluczem z ``Authorization: Bearer nxa_…``; ``None`` bez ważnego klucza."""
    naglowek = request.headers.get("authorization", "")
    klucz = naglowek[7:].strip() if naglowek.lower().startswith("bearer ") else ""
    return aplikacja_klucza(settings, klucz) if klucz.startswith(PREFIKS_KLUCZA) else None

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
