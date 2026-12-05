# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/agent/errors.py
# Responsibility:   Implements errors.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Klasyfikacja błędów przebiegu: tylko błąd przejściowy wraca do kolejki (``nexus.queue_tasks``)."""

from __future__ import annotations

import re

from nexus.agent import accounts as konta
from nexus.queue_tasks import RODZAJ_MODEL, RODZAJ_PRZEJSCIOWY, RODZAJ_WEWNETRZNY

WZORCE_PRZEJSCIOWE = (
    "overloaded",
    "service unavailable",
    "bad gateway",
    "gateway timeout",
    "temporarily unavailable",
    "internal server error",
    "connection reset",
    "connection refused",
    "connection error",
    "socket hang up",
    "econnreset",
    "econnrefused",
    "etimedout",
    "enotfound",
    "eai_again",
    "network error",
    "fetch failed",
    "timed out",
    "kod wyjścia -",
    "kod wyjścia 137",
    "kod wyjścia 143",
)
KODY_PRZEJSCIOWE = ("500", "502", "503", "504", "529")
_KOD_HTTP = re.compile(r"(?<![\d.])(\d{3})(?![\d.])")
WZORCE_MODELU = (
    "invalid_request",
    "prompt is too long",
    "context length",
    "context window",
    "content policy",
    "usage policy",
    "max_tokens",
    "error_max_turns",
    "error_during_execution",
)


def klasyfikuj(tekst: str) -> str:
    """``przejsciowy``, ``model`` albo ``wewnetrzny`` według treści błędu CLI.

    Błąd konta (limit, logowanie) nie jest przejściowy: konta nie odzyskają się w czasie ponowienia.
    """
    maly = tekst.lower()
    if konta.rodzaj_bledu(tekst) is not None:
        return RODZAJ_WEWNETRZNY
    if any(wzor in maly for wzor in WZORCE_MODELU):
        return RODZAJ_MODEL
    if any(wzor in maly for wzor in WZORCE_PRZEJSCIOWE):
        return RODZAJ_PRZEJSCIOWY
    if any(kod in KODY_PRZEJSCIOWE for kod in _KOD_HTTP.findall(maly)):
        return RODZAJ_PRZEJSCIOWY
    return RODZAJ_WEWNETRZNY

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
