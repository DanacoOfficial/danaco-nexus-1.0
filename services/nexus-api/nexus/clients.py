# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/clients.py
# Responsibility:   Implements clients.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wersje minimalne klientów Nexusa (Desktop, Android, rozszerzenie przeglądarki) i porównanie wersji."""

from __future__ import annotations

import re
from typing import Any

from nexus.config import Settings

KLIENT_DESKTOP = "desktop"
KLIENT_ANDROID = "android"
KLIENT_ROZSZERZENIE = "rozszerzenie"
KLIENCI = (KLIENT_DESKTOP, KLIENT_ANDROID, KLIENT_ROZSZERZENIE)
#: Plik instalatora, z którego klient pobiera nowszą wersję (``api/modules/download.py``).
PLIKI_KLIENTOW = {
    KLIENT_DESKTOP: "nexus-desktop-setup.exe",
    KLIENT_ANDROID: "nexus-android.apk",
    KLIENT_ROZSZERZENIE: "nexus-rozszerzenie.zip",
}
NAZWY_KLIENTOW = {
    KLIENT_DESKTOP: "Nexus Desktop",
    KLIENT_ANDROID: "Nexus dla Androida",
    KLIENT_ROZSZERZENIE: "Rozszerzenie Nexusa",
}
WZORZEC_WERSJI = re.compile(r"^\d{1,4}(\.\d{1,4}){0,3}([-+][0-9A-Za-z.-]{1,40})?$")


def czlony_wersji(wersja: str) -> tuple[int, ...]:
    """Człony numeryczne wersji (``1.2.3-beta`` → ``(1, 2, 3)``); przyrostek po ``-``/``+`` jest pomijany."""
    liczby = re.split(r"[-+]", wersja, maxsplit=1)[0].split(".")
    return tuple(int(czlon) for czlon in liczby if czlon.isdigit())


def starsza_wersja(a: str, b: str) -> bool:
    """Czy wersja ``a`` jest starsza niż ``b``; brakujące człony liczą się jako 0."""
    x, y = czlony_wersji(a), czlony_wersji(b)
    dlugosc = max(len(x), len(y))
    return x + (0,) * (dlugosc - len(x)) < y + (0,) * (dlugosc - len(y))


def wersja_minimalna(settings: Settings, klient: str) -> str:
    return {
        KLIENT_DESKTOP: settings.desktop_wersja_minimalna,
        KLIENT_ANDROID: settings.android_wersja_minimalna,
        KLIENT_ROZSZERZENIE: settings.rozszerzenie_wersja_minimalna,
    }[klient]


def ocena_wersji(settings: Settings, klient: str, wersja: str) -> dict[str, Any]:
    """Odpowiedź dla klienta: czy jego wersja jest poniżej minimalnej i co ma zrobić (komunikat, nie błąd)."""
    minimalna = wersja_minimalna(settings, klient)
    wymagana = starsza_wersja(wersja, minimalna)
    komunikat = (
        f"Ta wersja ({wersja}) aplikacji {NAZWY_KLIENTOW[klient]} jest za stara dla tego serwera. "
        f"Zaktualizuj ją do wersji {minimalna} lub nowszej."
        if wymagana
        else ""
    )
    return {
        "klient": klient,
        "wersja": wersja,
        "wersja_minimalna": minimalna,
        "wymagana_aktualizacja": wymagana,
        "komunikat": komunikat,
        "adres_pobierania": f"/download/{PLIKI_KLIENTOW[klient]}",
    }

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
