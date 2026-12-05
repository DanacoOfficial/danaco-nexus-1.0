# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/paths_programs.py
# Responsibility:   Implements paths_programs.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Ścieżki programów serwera.

Programy leżą w katalogu ``DANACO_NEXUS_1_PROGRAMS_DIR`` według dziedzin (``servers/tika``, ``code/node``,
``assets/web``…), a usługi, na których działa sam Nexus (PostgreSQL, Valkey, Qdrant, FrankenPHP,
LanguageTool), poza katalogiem programów — w katalogu ``DANACO_NEXUS_1_SERVICES_DIR/<usługa>``. Kod pyta o
pozycję
i dostaje jej katalog. Katalogi ``bin/``, ``models/`` i ``catalog/`` leżą wprost
w katalogu programów, więc ich tu nie ma.

Moduł korzysta tylko z biblioteki standardowej — wczytują go też skrypty spoza pakietu
``nexus`` (``frontend/scripts``) i testy plików wartości jednostek systemd.
"""

from __future__ import annotations

import os
from pathlib import Path

from nexus.host_paths import host_dir

#: Wspólny katalog programów serwera.
PROGRAMY = host_dir("DANACO_NEXUS_1_PROGRAMS_DIR")
#: Usługi infrastruktury Nexusa — poza katalogiem programów, niewidoczne dla agenta.
USLUGI = host_dir("DANACO_NEXUS_1_SERVICES_DIR")

#: Pozycja → katalog względem ``PROGRAMY`` albo (przedrostek ``@services/``) względem ``USLUGI``.
#: ``java`` to JDK agenta i narzędzi (Tika), ``java-uslugi`` — własny JDK usług Nexusa (LanguageTool).
UKLAD: dict[str, str] = {
    "postgresql": "@services/postgresql",
    "frankenphp": "@services/frankenphp",
    "valkey": "@services/valkey",
    "qdrant": "@services/qdrant",
    "languagetool": "@services/languagetool",
    "tika": "servers/tika",
    "node": "code/node",
    "java": "code/java/jdk-21",
    "java-uslugi": "@services/runtimes/java/jdk-21",
    "jdk-21": "code/java/jdk-21",
    "android-sdk": "code/android/sdk",
    "flutter": "code/flutter",
    "uv-pythony": "code/python/interpretery",
    "ffmpeg": "video/ffmpeg-9/program/bin",
    "realesrgan": "images/realesrgan/program",
    "playwright": "web/playwright",
    "mowa": "audio/mowa/srodowisko",
    "web": "assets/web",
    "web-biblioteki": "assets/web-biblioteki",
    "kroje": "assets/typefaces",
    "grafika": "assets/grafika",
    "ruch": "assets/motion",
    "media": "assets/media",
    "zasoby-3d": "assets/3d",
}


def katalog_programu(pozycja: str, korzen: Path | None = None, uslugi: Path | None = None) -> Path:
    """Katalog pozycji, bez zaglądania na dysk.

    ``korzen`` zastępuje ``PROGRAMY``, a ``uslugi`` — ``USLUGI`` (testy na katalogu tymczasowym).
    """
    sciezka = UKLAD[pozycja]
    if sciezka.startswith("@services/"):
        return (uslugi or USLUGI) / sciezka.removeprefix("@services/")
    return (korzen or PROGRAMY) / sciezka


def sciezka_programu(
    pozycja: str,
    *czesci: str,
    nadpisanie: str | os.PathLike[str] | None = None,
    korzen: Path | None = None,
    uslugi: Path | None = None,
) -> Path:
    """Ścieżka w katalogu pozycji (``czesci`` względem niego).

    ``nadpisanie`` — wartość ustawienia albo zmiennej środowiska; niepusta wygrywa z katalogiem
    pozycji.
    """
    if nadpisanie:
        return Path(nadpisanie)
    return katalog_programu(pozycja, korzen, uslugi).joinpath(*czesci)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
