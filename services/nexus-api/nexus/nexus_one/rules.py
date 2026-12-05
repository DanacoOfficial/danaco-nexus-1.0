# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/nexus_one/rules.py
# Responsibility:   Implements rules.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zasady profilu przeglądarki Nexus One dla konta (``GET /api/nexus-one/zasady-profilu``).

Kształt odpowiedzi jest ten sam co ``GET /v1/browser/profile-policy`` w nexus-account (ADR-0037
Nexus One): ``kind`` (``personal`` | ``business`` | ``family``), ``organization`` (``{id, name}``
albo ``null``) i ``policies`` — zasady Chromium o nazwach 1:1 (``URLAllowlist``, ``URLBlocklist``,
``ExtensionInstallForcelist``, ``IncognitoModeAvailability``…), które przeglądarka stosuje bez
tłumaczenia jako zasady obowiązkowe profilu.

Członkostwo w organizacji ma pierwszeństwo przed rodziną, konto dziecka w rodzinie dostaje zasady ustawione
przez rodzica, pozostałe — profil zwykły bez zasad. Pusty słownik ``policies`` (a nie puste listy) nie ustawia
w przeglądarce żadnej zasady obowiązkowej.

Profil dziecka może mieć też ``access_windows`` — godziny dostępu ``[{"days": [1..7], "from": "HH:MM",
"to": "HH:MM"}]`` w czasie lokalnym przeglądarki (ADR-0060 Nexus One); poza oknem przeglądarka kończy
nawigację stroną blokady. Brak pola oznacza brak limitu (pole opisują umowy ``nexus-one``
i ``rodzina-firma``).
"""

from __future__ import annotations

import uuid
from typing import Any

from nexus.db import Database
from nexus.families_organizations import family as rodziny
from nexus.families_organizations import organizations as organizacje

RODZAJ_ZWYKLY = "personal"
RODZAJ_FIRMOWY = "business"
RODZAJ_RODZINNY = "family"


async def zasady_profilu(database: Database, konto: uuid.UUID) -> dict[str, Any]:
    """Rodzaj profilu, organizacja i zasady Chromium konta Home ``konto``."""
    profil_organizacji = await organizacje.profil(database, konto)
    if profil_organizacji is not None:
        return {"kind": RODZAJ_FIRMOWY, **profil_organizacji}
    zasady_dziecka = await rodziny.zasady_chromium(database, konto)
    if zasady_dziecka is not None:
        profil: dict[str, Any] = {"kind": RODZAJ_RODZINNY, "organization": None, "policies": zasady_dziecka}
        okna = await rodziny.godziny_dostepu(database, konto)
        if okna:
            # Godziny dostępu (ADR-0060): osobne pole odpowiedzi, nie zasada Chromium; brak pola = bez limitu.
            profil["access_windows"] = okna
        return profil
    return {"kind": RODZAJ_ZWYKLY, "organization": None, "policies": {}}

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
