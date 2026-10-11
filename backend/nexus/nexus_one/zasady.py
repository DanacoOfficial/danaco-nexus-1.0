"""Zasady profilu przeglądarki Nexus One dla konta (``GET /api/nexus-one/zasady-profilu``).

Kształt odpowiedzi jest ten sam co ``GET /v1/browser/profile-policy`` w nexus-account (ADR-0037
Nexus One): ``kind`` (``personal`` | ``business`` | ``family``), ``organization`` (``{id, name}``
albo ``null``) i ``policies`` — zasady Chromium o nazwach 1:1 (``URLAllowlist``, ``URLBlocklist``,
``ExtensionInstallForcelist``, ``IncognitoModeAvailability``…), które przeglądarka stosuje bez
tłumaczenia jako zasady obowiązkowe profilu.

Członkostwo w organizacji ma pierwszeństwo przed rodziną, konto dziecka w rodzinie dostaje zasady ustawione
przez rodzica, pozostałe — profil zwykły bez zasad. Pusty słownik ``policies`` (a nie puste listy) nie ustawia
w przeglądarce żadnej zasady obowiązkowej.
"""

from __future__ import annotations

import uuid
from typing import Any

from nexus.db import Database
from nexus.rodziny_organizacje import organizacje, rodziny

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
        return {"kind": RODZAJ_RODZINNY, "organization": None, "policies": zasady_dziecka}
    return {"kind": RODZAJ_ZWYKLY, "organization": None, "policies": {}}
