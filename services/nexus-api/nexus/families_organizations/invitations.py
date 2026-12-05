# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/families_organizations/invitations.py
# Responsibility:   Implements invitations.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Jednorazowe kody zaproszeń do rodziny i organizacji; w bazie leży tylko skrót SHA-256."""

from __future__ import annotations

import hashlib
import re
import secrets
from datetime import timedelta

#: Bez znaków łatwych do pomylenia (0/O, 1/I/L).
ALFABET_KODU = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
DLUGOSC_KODU = 10
WAZNOSC_RODZINY = timedelta(minutes=15)
WAZNOSC_ORGANIZACJI = timedelta(days=7)
#: Najwięcej nieprzeterminowanych zaproszeń grupy naraz — chroni tabelę przed zalewem.
NAJWIECEJ_AKTYWNYCH = 20


def nowy_kod() -> str:
    return "".join(secrets.choice(ALFABET_KODU) for _ in range(DLUGOSC_KODU))


def normalizuj_kod(kod: str) -> str:
    """Wielkie litery i cyfry bez spacji i myślników, jak w kodzie wpisanym przez człowieka."""
    return re.sub(r"[^A-Z0-9]", "", kod.upper())


def skrot_kodu(kod: str) -> str:
    return hashlib.sha256(normalizuj_kod(kod).encode("ascii", "ignore")).hexdigest()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
