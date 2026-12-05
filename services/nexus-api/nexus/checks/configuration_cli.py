# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/checks/configuration_cli.py
# Responsibility:   Implements configuration_cli.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kontrola „konfiguracja CLI agenta”: pliki wydania, zasady serwera i instrukcja przebiegu.

Wiążące ustalenia trafiają do agenta przez pliki: ``--settings`` i zmienne profilu z wydania
(``tools/nexus/agent-config``), zasady serwera z instrukcją właściciela (plik ``nexus.md`` w katalogu
zasad serwera).
Brak któregoś pliku nie zatrzymuje pracy agenta (runner pisze ostrzeżenie), ale agent pracuje
wtedy bez części ustaleń — to ma być widać w diagnostyce. Kontrola składa też instrukcję tak jak
przebieg i sprawdza, że granica cache stoi w niej dokładnie raz.
"""

from __future__ import annotations

import json
from typing import TYPE_CHECKING

from nexus.checks import LEKKA, Check, kontrola

if TYPE_CHECKING:
    from nexus.config import Settings

NAZWA = "konfiguracja CLI agenta"


@kontrola(LEKKA, kolejnosc=215)
def sprawdz(settings: Settings) -> list[Check]:
    from nexus.agent.runner import (
        PROFIL_CZAT,
        PROFIL_KOD,
        ZNACZNIK_GRANICY,
        RunOptions,
        instrukcja_przebiegu,
        katalog_konfiguracji_cli,
    )

    wyniki: list[Check] = []
    katalog = katalog_konfiguracji_cli(settings)
    braki: list[str] = []
    for profil in (PROFIL_CZAT, PROFIL_KOD):
        for plik in (katalog / f"nexus-{profil}.settings.json", katalog / f"nexus-{profil}.zmienne.txt"):
            if not plik.is_file():
                braki.append(plik.name)
            elif plik.suffix == ".json":
                try:
                    dane = json.loads(plik.read_text(encoding="utf-8"))
                except (OSError, ValueError):
                    braki.append(f"{plik.name} (nieczytelny JSON)")
                    continue
                if dane.get("attribution") is not False or "permissions" not in dane:
                    braki.append(f"{plik.name} (bez attribution/permissions)")
                # Model spoza availableModels CLI w -p zamienia po cichu na domyślny (próba wtyczki).
                modele = set(dane.get("availableModels") or ())
                obce = {settings.claude_model, settings.claude_fallback_model} - modele - {""}
                if modele and obce:
                    braki.append(f"{plik.name} (availableModels bez {', '.join(sorted(obce))})")
    if not (katalog / "hooks" / "consent_bash.py").is_file():
        braki.append("hooks/consent_bash.py")
    wyniki.append(
        Check(NAZWA, not braki, f"{katalog}: " + (f"brak {', '.join(braki)}" if braki else "komplet plików"))
    )
    zasady = settings.claude_zasady_serwera
    try:
        rozmiar = len(zasady.read_text(encoding="utf-8").strip())
    except OSError as blad:
        wyniki.append(
            Check(
                "zasady serwera dla agenta", False, f"{zasady}: {blad.__class__.__name__} — agent bez zasad"
            )
        )
    else:
        wyniki.append(
            Check(
                "zasady serwera dla agenta",
                rozmiar > 0,
                f"{zasady}: {rozmiar} znaków",
                ostrzezenie=not rozmiar,
            )
        )
    instrukcja = instrukcja_przebiegu(settings, RunOptions())
    wyniki.append(
        Check(
            "instrukcja przebiegu",
            instrukcja.glowna.count(ZNACZNIK_GRANICY) == 1,
            ", ".join(f"{klucz}={wartosc}" for klucz, wartosc in instrukcja.opis.items()),
        )
    )
    return wyniki

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
