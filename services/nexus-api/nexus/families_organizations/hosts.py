# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/families_organizations/hosts.py
# Responsibility:   Implements hosts.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Normalizacja nazw hostów filtra dziecka do postaci hosta w przeglądarce (małe litery, punycode)."""

from __future__ import annotations

import ipaddress
import re
from urllib.parse import urlsplit

NAJWIECEJ_HOSTOW = 500
_NAZWA_DNS = re.compile(r"^[a-z0-9.-]+$")


def normalizuj_host(wartosc: str) -> str | None:
    """Małe litery, bez schematu, ścieżki, portu i ``www.``; ``None``, gdy to nie nazwa hosta WWW."""
    tekst = wartosc.strip()
    if not tekst:
        return None
    try:
        adres = urlsplit(tekst if "://" in tekst else f"https://{tekst}")
        host = (adres.hostname or "").lower()
    except ValueError:
        return None
    if adres.scheme not in {"http", "https"} or not host:
        return None
    try:
        ipaddress.ip_address(host)
    except ValueError:
        pass
    else:
        return None
    host = host.removeprefix("www.")
    try:
        # Przeglądarka porównuje hosty w ASCII, więc nazwy z polskimi znakami trafiają do zasad jako punycode.
        host = host.encode("idna").decode("ascii")
    except UnicodeError:
        return None
    if "." not in host or not _NAZWA_DNS.fullmatch(host):
        return None
    return host


def normalizuj_hosty(wartosci: list[str], pole: str) -> tuple[list[str], dict[str, str]]:
    """Posortowane hosty bez powtórzeń i błędy po polsku (klucz: ``pole/numer``)."""
    bledy: dict[str, str] = {}
    hosty: set[str] = set()
    for numer, wartosc in enumerate(wartosci):
        host = normalizuj_host(wartosc) if isinstance(wartosc, str) else None
        if host is None:
            bledy[f"{pole}/{numer}"] = "To nie jest nazwa strony, na przykład wikipedia.org."
        else:
            hosty.add(host)
    return sorted(hosty), bledy

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
