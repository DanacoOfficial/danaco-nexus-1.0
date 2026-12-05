# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/two_factor/totp.py
# Responsibility:   Implements totp.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""TOTP (RFC 6238, HMAC-SHA1, 6 cyfr, krok 30 s) — format zgodny z aplikacjami uwierzytelniającymi."""

from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
import struct
import time
from urllib.parse import quote

KROK_S = 30
CYFRY = 6
# Tolerancja rozjazdu zegara telefonu: poprzedni i następny krok.
OKNO_KROKOW = 1
WYSTAWCA = "Danaco Nexus"


def nowy_sekret() -> str:
    """Sekret 160 bitów w base32 bez dopełnienia (tak go wpisuje się w aplikacji)."""
    return base64.b32encode(secrets.token_bytes(20)).decode("ascii").rstrip("=")


def krok(chwila: float | None = None) -> int:
    return int((time.time() if chwila is None else chwila) // KROK_S)


def kod(sekret: str, numer_kroku: int) -> str:
    klucz = base64.b32decode(sekret + "=" * (-len(sekret) % 8), casefold=True)
    skrot = hmac.new(klucz, struct.pack(">Q", numer_kroku), hashlib.sha1).digest()
    przesuniecie = skrot[-1] & 0x0F
    liczba = struct.unpack(">I", skrot[przesuniecie : przesuniecie + 4])[0] & 0x7FFFFFFF
    return str(liczba % 10**CYFRY).zfill(CYFRY)


def sprawdz(sekret: str, podany: str, ostatni_krok: int, chwila: float | None = None) -> int | None:
    """Numer kroku, którego kod pasuje i nie był użyty (większy od ``ostatni_krok``); inaczej ``None``."""
    tekst = "".join(podany.split())
    if len(tekst) != CYFRY or not tekst.isascii() or not tekst.isdigit():
        return None
    teraz = krok(chwila)
    dopasowany: int | None = None
    # Porównanie zawsze przez wszystkie kroki okna: czas odpowiedzi nie zdradza, który krok pasował.
    for numer in range(teraz - OKNO_KROKOW, teraz + OKNO_KROKOW + 1):
        if hmac.compare_digest(kod(sekret, numer), tekst) and numer > ostatni_krok:
            dopasowany = numer
    return dopasowany


def uri(sekret: str, email: str) -> str:
    """Adres ``otpauth://`` do dodania konta w aplikacji uwierzytelniającej."""
    etykieta = quote(f"{WYSTAWCA}:{email}", safe="")
    wystawca = quote(WYSTAWCA, safe="")
    return (
        f"otpauth://totp/{etykieta}?secret={sekret}&issuer={wystawca}"
        f"&algorithm=SHA1&digits={CYFRY}&period={KROK_S}"
    )


def sekret_do_wpisania(sekret: str) -> str:
    """Sekret w grupach po cztery znaki — czytelniej przy ręcznym przepisywaniu."""
    return " ".join(sekret[i : i + 4] for i in range(0, len(sekret), 4))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
