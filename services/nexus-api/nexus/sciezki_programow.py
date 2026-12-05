# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Ścieżki programów serwera.

Programy leżą w ``/danaco-nexus/danaco-programs`` według dziedzin (``servers/tika``, ``code/node``,
``assets/web``…), a usługi, na których działa sam Nexus (PostgreSQL, Valkey, Qdrant, FrankenPHP,
LanguageTool), poza katalogiem programów — w ``/danaco-nexus/danaco-services/<usługa>``. Kod pyta o pozycję
i dostaje jej katalog. Katalogi ``bin/``, ``models/`` i ``catalog/`` leżą wprost
w ``/danaco-nexus/danaco-programs``, więc ich tu nie ma.

Moduł korzysta tylko z biblioteki standardowej — wczytują go też skrypty spoza pakietu
``nexus`` (``frontend/scripts``) i testy plików wartości jednostek systemd.
"""

from __future__ import annotations

import os
from pathlib import Path

#: Wspólny katalog programów serwera.
PROGRAMY = Path("/danaco-nexus/danaco-programs")
#: Usługi infrastruktury Nexusa — poza katalogiem programów, niewidoczne dla agenta.
USLUGI = Path("/danaco-nexus/danaco-services")

#: Pozycja → katalog względem ``PROGRAMY`` albo bezwzględnie w ``USLUGI``. ``java`` to JDK agenta
#: i narzędzi (Tika), ``java-uslugi`` — własny JDK usług Nexusa (LanguageTool).
UKLAD: dict[str, str] = {
    "postgresql": "/danaco-nexus/danaco-services/postgresql",
    "frankenphp": "/danaco-nexus/danaco-services/frankenphp",
    "valkey": "/danaco-nexus/danaco-services/valkey",
    "qdrant": "/danaco-nexus/danaco-services/qdrant",
    "languagetool": "/danaco-nexus/danaco-services/languagetool",
    "tika": "servers/tika",
    "node": "code/node",
    "java": "code/java/jdk-21",
    "java-uslugi": "/danaco-nexus/danaco-services/runtimes/java/jdk-21",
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
    "kroje": "assets/kroje",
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
    if sciezka.startswith("/"):
        return (uslugi or USLUGI) / Path(sciezka).relative_to(USLUGI)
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
