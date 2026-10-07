"""Zasady profilu przeglądarki Nexus One dla konta (``GET /api/nexus-one/zasady-profilu``).

Kształt odpowiedzi jest ten sam co ``GET /v1/browser/profile-policy`` w nexus-account (ADR-0037
Nexus One): ``kind`` (``personal`` | ``business`` | ``family``), ``organization`` (``{id, name}``
albo ``null``) i ``policies`` — zasady Chromium o nazwach 1:1 (``URLAllowlist``, ``URLBlocklist``,
``ExtensionInstallForcelist``, ``IncognitoModeAvailability``…), które przeglądarka stosuje bez
tłumaczenia jako zasady obowiązkowe profilu.

Rozstrzygnięcie jak w nexus-account: członkostwo w organizacji ma pierwszeństwo przed rodziną,
konto dziecka w rodzinie dostaje zasady ustawione przez rodzica, pozostałe — profil zwykły bez zasad.
Organizacje i rodziny to etap E5; do tego czasu każde konto ma profil zwykły. Pusty słownik
``policies`` (a nie puste listy) nie ustawia w przeglądarce żadnej zasady obowiązkowej.
"""

from __future__ import annotations

import uuid
from typing import Any

from nexus.db import Database

RODZAJ_ZWYKLY = "personal"
RODZAJ_FIRMOWY = "business"
RODZAJ_RODZINNY = "family"


async def zasady_profilu(database: Database, owner: uuid.UUID) -> dict[str, Any]:
    """Rodzaj profilu, organizacja i zasady Chromium konta ``owner``."""
    organizacja = await _organizacja(database, owner)
    if organizacja is not None:
        return {"kind": RODZAJ_FIRMOWY, **organizacja}
    zasady_dziecka = await _zasady_dziecka(database, owner)
    if zasady_dziecka is not None:
        return {"kind": RODZAJ_RODZINNY, "organization": None, "policies": zasady_dziecka}
    return {"kind": RODZAJ_ZWYKLY, "organization": None, "policies": {}}


async def _organizacja(database: Database, owner: uuid.UUID) -> dict[str, Any] | None:
    """E5: ``{"organization": {"id", "name"}, "policies": {…}}`` organizacji konta; dziś żadnej."""
    del database, owner
    return None


async def _zasady_dziecka(database: Database, owner: uuid.UUID) -> dict[str, Any] | None:
    """E5: zasady Chromium profilu dziecka z ustawień rodzica; dziś Nexus nie ma rodzin."""
    del database, owner
    return None
