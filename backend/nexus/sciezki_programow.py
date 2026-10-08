"""Ścieżki programów serwera.

Programy leżą w ``/danaco-nexus/danaco-programs`` według dziedzin (``serwery/tika``, ``kod/node``,
``zasoby/web``…), a usługi, na których działa sam Nexus (PostgreSQL, Valkey, Qdrant, FrankenPHP,
LanguageTool), poza katalogiem programów — w ``/danaco-nexus/danaco-services/<usługa>``. Kod pyta o pozycję
i dostaje jej katalog. Katalogi ``bin/``, ``modele/`` i ``katalog/`` leżą wprost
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
    "tika": "serwery/tika",
    "node": "kod/node",
    "java": "kod/java/jdk-21",
    "java-uslugi": "/danaco-nexus/danaco-services/runtimes/java/jdk-21",
    "jdk-21": "kod/java/jdk-21",
    "android-sdk": "kod/android/sdk",
    "flutter": "kod/flutter",
    "uv-pythony": "kod/python/interpretery",
    "ffmpeg": "wideo/ffmpeg-9/program/bin",
    "realesrgan": "obraz/realesrgan/program",
    "playwright": "web/playwright",
    "mowa": "dzwiek/mowa/srodowisko",
    "web": "zasoby/web",
    "web-biblioteki": "zasoby/web-biblioteki",
    "kroje": "zasoby/kroje",
    "grafika": "zasoby/grafika",
    "ruch": "zasoby/motion",
    "media": "zasoby/media",
    "zasoby-3d": "zasoby/3d",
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
