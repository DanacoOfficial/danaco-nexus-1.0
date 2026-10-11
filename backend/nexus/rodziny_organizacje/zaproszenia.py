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
