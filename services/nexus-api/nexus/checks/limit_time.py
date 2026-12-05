# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/checks/limit_time.py
# Responsibility:   Implements limit_time.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kontrola „limit czasu zadania”: wartość w konfiguracji etapu zgodna z decyzją zapisaną w repozytorium.

Limit przebiegu agenta (``DANACO_NEXUS_1_RUN_TIMEOUT_MINUTES``) ma w kodzie wartość domyślną — dobę — a na
serwerze bywa ustawiony w ``nexus.env`` inaczej. Sama różnica nie jest błędem, ale bez zapisu decyzji
nie wiadomo, czy to wybór, czy pozostałość; a od limitu zależą obietnice planów (zadania trwające
dobę) i krótsze limity kont bez opłaconego planu. Decyzję zapisuje się w pliku wartości serwera
(``platforma/kontrole/wartosci-<serwer>.env`` repozytorium głównego, ``LIMIT_CZASU_ZADANIA_MIN``).
"""

from __future__ import annotations

import re
from pathlib import Path
from typing import TYPE_CHECKING

from nexus.checks import LEKKA, Check, kontrola
from nexus.config import KATALOG_PLATFORMY

if TYPE_CHECKING:
    from nexus.config import Settings

NAZWA = "limit czasu zadania"
KLUCZ = "LIMIT_CZASU_ZADANIA_MIN"
#: Pliki wartości serwera: platforma/kontrole repozytorium głównego.
KATALOG_WARTOSCI = KATALOG_PLATFORMY / "checks"
_WPIS = re.compile(rf"^{KLUCZ}=(\d*)\s*$", re.MULTILINE)


def decyzja(serwer: str, katalog: Path = KATALOG_WARTOSCI) -> int | None:
    """Limit w minutach z pliku wartości serwera ``serwer``; ``None``, gdy zapisu nie ma albo jest pusty.

    Plik innego serwera z tego samego katalogu nie jest brany pod uwagę — jego decyzja tu nie obowiązuje.
    """
    plik = katalog / f"wartosci-{serwer}.env"
    if not plik.is_file():
        return None
    wpis = _WPIS.search(plik.read_text(encoding="utf-8"))
    return int(wpis.group(1)) if wpis and wpis.group(1) else None


@kontrola(LEKKA, kolejnosc=34)
def sprawdz(settings: Settings, katalog: Path = KATALOG_WARTOSCI) -> Check:
    from nexus.config import Settings as Ustawienia

    minuty = settings.run_timeout_minutes
    domyslny = Ustawienia.model_fields["run_timeout_minutes"].default
    opis = f"{minuty} min (tryb badawczy {max(minuty, settings.run_timeout_research_minutes)} min)"
    zapisany = decyzja(settings.serwer, katalog)
    if zapisany is None:
        if minuty == domyslny:
            return Check(NAZWA, True, f"{opis} — wartość domyślna")
        return Check(
            NAZWA,
            True,
            f"{opis} — inny niż domyślny ({domyslny} min), "
            f"a decyzji nie zapisano ({KLUCZ} w platforma/kontrole)",
            ostrzezenie=True,
        )
    if zapisany == minuty:
        return Check(NAZWA, True, f"{opis} — zgodny z decyzją")
    return Check(NAZWA, True, f"{opis} — decyzja w platforma/kontrole: {zapisany} min", ostrzezenie=True)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
