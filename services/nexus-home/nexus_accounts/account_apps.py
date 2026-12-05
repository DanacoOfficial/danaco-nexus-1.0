# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/account_apps.py
# Responsibility:   Implements account_apps.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wykaz aplikacji platformy z ich stanem w panelu konta.

Aplikacja jest dostępna, gdy konfiguracja etapu podaje adres jej wejścia (``DANACO_NEXUS_1_HOME_APPS_INPUTS``,
a dla Nexusa także ``DANACO_NEXUS_1_HOME_ADDRESSES_APP``). Bez adresu panel pokazuje „W przygotowaniu” i
żadnego
odsyłacza: stan zmienia wydanie aplikacji, nie edycja strony.
"""

from __future__ import annotations

from nexus_accounts.oidc.clients import APLIKACJE
from nexus_home.config import Settings

NAZWY = {"nexus": "Nexus", "nexus-one": "Nexus One", "nexus-mail": "Nexus Mail"}


def wykaz(settings: Settings) -> list[dict[str, str | bool]]:
    """Aplikacje w kolejności platformy: kod, nazwa, czy dostępna i adres wejścia (pusty, gdy niedostępna)."""
    wynik: list[dict[str, str | bool]] = []
    for kod in APLIKACJE:
        adres = settings.aplikacje_wejscia.get(kod) or settings.adresy_aplikacji.get(kod, "")
        wynik.append({"kod": kod, "nazwa": NAZWY[kod], "dostepna": bool(adres), "adres": adres})
    return wynik

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
