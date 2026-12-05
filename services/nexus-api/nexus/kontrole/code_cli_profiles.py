# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Kontrola profili Code CLI funkcji pomocniczych modelu: czy broker przyjmie profil i czy gniazdo istnieje.

Szybkie pytanie z rozszerzenia, tłumacz i kontrola kont uruchamiają profile ``nexus/*`` przez broker
(``nexus.code_cli_profile``). Brak gniazda brokera wychodzi tu jako błąd, zanim użytkownik dostanie odmowę.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from nexus.code_cli_profile import ProfileError, profile_command
from nexus.kontrole import LEKKA, Check, kontrola

if TYPE_CHECKING:
    from nexus.config import Settings


@kontrola(LEKKA, kolejnosc=216)
def check_profiles(settings: Settings) -> list[Check]:
    profiles = (
        settings.code_cli_miejsce_szybkie_pytanie,
        settings.code_cli_miejsce_tlumacz,
        settings.code_cli_miejsce_kontrola_kont,
    )
    results: list[Check] = []
    for profile in profiles:
        name = f"profil Code CLI {profile}"
        try:
            command = profile_command(settings, profile)
        except ProfileError as error:
            results.append(Check(name, False, str(error)[:300]))
            continue
        results.append(Check(name, True, f"broker {settings.code_cli_socket}, klient {command.arguments[1]}"))
    return results
