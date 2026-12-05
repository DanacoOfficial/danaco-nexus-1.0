# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/code_cli_profile.py
# Responsibility:   Implements code_cli_profile.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Polecenie funkcji pomocniczych modelu z profilu Code CLI (``nexus/<profil>``).

Szybkie pytanie z rozszerzenia, tłumacz i kontrola kont uruchamiają profil przez broker
(``nexus.code_cli_broker``) i jednostkę ``danaco-nexus-code-cli``, która woła launcher ``--profile``.
Program, konfigurację systemową, model, ustawienia, token konta (brama API) i izolację launcher bierze
z pliku uruchomienia profilu; aplikacja dokłada tylko treść żądania i schemat wyniku. Gdy broker jest
niedostępny, funkcja nie startuje.
"""

from __future__ import annotations

import logging
import os
import sys
from dataclasses import dataclass
from pathlib import Path

from nexus import code_cli_broker
from nexus.config import Settings

logger = logging.getLogger(__name__)

NO_API_KEY_VARIABLES = (
    "ANTHROPIC_API_KEY",
    "ANTHROPIC_AUTH_TOKEN",
    "CLAUDE_CODE_USE_BEDROCK",
    "CLAUDE_CODE_USE_VERTEX",
)
BROKER_SCRIPT = Path(code_cli_broker.__file__).resolve()


class ProfileError(RuntimeError):
    """Profil Code CLI niedostępny; treść jest dla dziennika, nie dla użytkownika."""


@dataclass(frozen=True)
class ProfileCommand:
    profile: str
    program: str
    arguments: tuple[str, ...]

    def command(self, *extra: str) -> list[str]:
        """Klient brokera z profilem i argumentami żądania dla programu Claude Code."""
        return [self.program, *self.arguments, *extra]


def load(socket_path: str, profile: str) -> ProfileCommand:
    """Polecenie klienta brokera dla profilu albo ``ProfileError`` z opisem dla dziennika."""
    if profile not in code_cli_broker.PROFILES:
        raise ProfileError(f"profil Code CLI {profile} nie jest obsługiwany przez broker")
    if not os.path.exists(socket_path):
        raise ProfileError(f"broker Code CLI niedostępny: brak gniazda {socket_path}")
    return ProfileCommand(profile, sys.executable, ("-I", str(BROKER_SCRIPT), "client", profile))


def profile_command(settings: Settings, profile: str) -> ProfileCommand:
    """Polecenie profilu funkcji; przyczynę niedostępności zapisuje w dzienniku i zgłasza wyjątek."""
    try:
        return load(str(settings.code_cli_socket), profile)
    except ProfileError as error:
        logger.warning("Profil Code CLI %s niedostępny: %s", profile, error)
        raise


def environment(settings: Settings, directory: Path) -> dict[str, str]:
    """Środowisko klienta brokera bez tokenów i kluczy: token konta dokłada launcher przez bramę API."""
    return {
        "PATH": os.environ.get("PATH", "/usr/bin:/bin"),
        "LANG": "C.UTF-8",
        "TMPDIR": str(directory),
        code_cli_broker.SOCKET_VARIABLE: str(settings.code_cli_socket),
    }

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
