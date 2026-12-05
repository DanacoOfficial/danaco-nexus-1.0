# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/api/auth.py
# Responsibility:   Implements auth.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wspólne mechanizmy uwierzytelniania: Argon2, skróty tokenów, ochrona CSRF i limity prób."""

from __future__ import annotations

import hashlib
import ipaddress
import secrets

from argon2 import PasswordHasher
from fastapi import Request

CSRF_HEADER = "x-nexus-request"
SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})

hasher = PasswordHasher()
# Skrót dla loginu bez konta: czas odpowiedzi nie zdradza, czy adres jest zarejestrowany.
HASLO_ZASTEPCZE = hasher.hash(secrets.token_urlsafe(32))
ZA_DUZO_PROB = "Zbyt wiele nieudanych prób logowania. Spróbuj za 15 minut."


def token_hash(token: str) -> str:
    """Skrót tokenu sesji przechowywany w bazie."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


# Odwrotne proxy (Caddy) stoi na tej samej maszynie, więc tylko z pętli zwrotnej nagłówek
# ``X-Forwarded-For`` może pochodzić od proxy.
SIECI_PROXY = tuple(ipaddress.ip_network(zapis) for zapis in ("127.0.0.0/8", "::1/128"))


def _proxy_zaufane(adres: str) -> bool:
    try:
        return any(ipaddress.ip_address(adres) in siec for siec in SIECI_PROXY)
    except ValueError:
        return False


def client_ip(request: Request) -> str:
    """Adres klienta odporny na podszycie nagłówkiem ``X-Forwarded-For``.

    Nagłówek liczy się wyłącznie w żądaniu z pętli zwrotnej i brany jest jego ostatni wpis –
    ten dopisuje proxy z adresu, który samo zobaczyło; wcześniejsze przysyła klient.
    """
    peer = request.client.host if request.client else ""
    if not _proxy_zaufane(peer):
        return peer or "?"
    wpisy = [wpis.strip() for wpis in request.headers.get("x-forwarded-for", "").split(",") if wpis.strip()]
    return wpisy[-1][:64] if wpisy else peer


def grupa_adresu(ip: str) -> str:
    """Adres licznika prób: IPv4 cały, IPv6 — sieć /64 (operator daje łączu całą sieć /64)."""
    try:
        adres = ipaddress.ip_address(ip)
    except ValueError:
        return ip
    if isinstance(adres, ipaddress.IPv6Address) and adres.ipv4_mapped is not None:
        return str(adres.ipv4_mapped)
    if isinstance(adres, ipaddress.IPv6Address):
        return str(ipaddress.IPv6Network(f"{adres}/64", strict=False))
    return str(adres)


def klucz_konta(login: str) -> str:
    """Klucz licznika prób dla loginu; liczy się każdy login, więc blokada nie zdradza, czy konto jest."""
    return login.strip().lower()[:320]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
