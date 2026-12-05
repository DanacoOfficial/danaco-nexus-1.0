# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/two_factor/secret.py
# Responsibility:   Implements secret.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Szyfrowanie sekretów TOTP w bazie (AES-256-GCM, klucz z pliku konfiguracji etapu)."""

from __future__ import annotations

import base64
import os
import secrets
from pathlib import Path

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

DLUGOSC_KLUCZA = 32
NAGLOWEK = "v1"


class BrakKluczaMfa(Exception):
    """Plik klucza szyfrującego sekrety MFA nie istnieje albo jest nieczytelny."""


class BladSzyfrogramu(Exception):
    """Szyfrogram uszkodzony albo zaszyfrowany innym kluczem."""


def _b64(dane: bytes) -> str:
    return base64.urlsafe_b64encode(dane).rstrip(b"=").decode("ascii")


def _b64_odwrotnie(tekst: str) -> bytes:
    return base64.urlsafe_b64decode(tekst + "=" * (-len(tekst) % 4))


def wczytaj_klucz(plik: Path) -> bytes:
    try:
        klucz = _b64_odwrotnie(plik.read_text(encoding="ascii").strip())
    except (OSError, ValueError, UnicodeDecodeError) as blad:
        raise BrakKluczaMfa(f"Brak klucza szyfrującego MFA w {plik}.") from blad
    if len(klucz) != DLUGOSC_KLUCZA:
        raise BrakKluczaMfa(f"Klucz szyfrujący MFA w {plik} musi mieć {DLUGOSC_KLUCZA} bajty.")
    return klucz


def utworz_klucz(plik: Path) -> None:
    """Zapisuje nowy klucz z prawami 0600; istniejącego nie nadpisuje (nowy klucz unieważniłby sekrety)."""
    plik.parent.mkdir(parents=True, exist_ok=True)
    deskryptor = os.open(plik, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
    with os.fdopen(deskryptor, "w", encoding="ascii") as wyjscie:
        wyjscie.write(_b64(secrets.token_bytes(DLUGOSC_KLUCZA)) + "\n")


def zaszyfruj(klucz: bytes, tekst: str, kontekst: str) -> str:
    """Szyfrogram ``v1.<nonce>.<dane>``; ``kontekst`` (identyfikator konta) wiąże go z kontem."""
    nonce = secrets.token_bytes(12)
    dane = AESGCM(klucz).encrypt(nonce, tekst.encode("utf-8"), kontekst.encode("utf-8"))
    return f"{NAGLOWEK}.{_b64(nonce)}.{_b64(dane)}"


def odszyfruj(klucz: bytes, szyfrogram: str, kontekst: str) -> str:
    try:
        naglowek, nonce, dane = szyfrogram.split(".")
        if naglowek != NAGLOWEK:
            raise ValueError("wersja")
        return (
            AESGCM(klucz)
            .decrypt(_b64_odwrotnie(nonce), _b64_odwrotnie(dane), kontekst.encode("utf-8"))
            .decode("utf-8")
        )
    except (ValueError, InvalidTag) as blad:
        raise BladSzyfrogramu("Sekretu MFA nie da się odszyfrować.") from blad

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
