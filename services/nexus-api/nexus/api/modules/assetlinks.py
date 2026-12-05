# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/assetlinks.py
# Responsibility:   Implements assetlinks.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Digital Asset Links aplikacji Android: ``/.well-known/assetlinks.json`` (bez logowania).

Android sprawdza ten plik na domenie aplikacji (``app.danaco-nexus.pl``), zanim uzna aplikację za
właściciela jej adresów. Lista składa się z odcisków SHA-256 certyfikatów podpisu:

* ``pl.danaco.nexus`` — odcisk opublikowanej aplikacji z ``apps/nexus-android/scripts/fingerprint-
certificate.txt``;
* pozostałe pakiety (``pl.danaco.nexusone``) — z pliku konfiguracji etapu ``assetlinks.json``
  (``DANACO_NEXUS_1_ASSETLINKS_FILE``, domyślnie w katalogu konfiguracji etapu), który właściciel uzupełnia po
  dostarczeniu klucza podpisu: ``{"pl.danaco.nexusone": ["AA:BB:…"]}``. Wpis z pliku zastępuje
  odcisk pakietu z repozytorium; pakiet może mieć kilka odcisków (rotacja klucza).

Bez żadnego odcisku punkt odpowiada 404; plik konfiguracji o błędnej treści jest zapisywany w dzienniku
i też daje 404, bo częściowa lista dałaby aplikacji wrażenie, że domena ją uznała.
"""

from __future__ import annotations

import asyncio
import json
import logging
import re
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException, Request, status
from fastapi.responses import JSONResponse

from nexus.config import Settings
from nexus.layout import katalog_konfiguracji
from nexus.repo_layout import CODE_ROOT

router = APIRouter(prefix="/.well-known", tags=["assetlinks"])
logger = logging.getLogger(__name__)

PAKIET_NEXUS = "pl.danaco.nexus"
NAZWA_PLIKU = "assetlinks.json"
RELACJA = "delegate_permission/common.handle_all_urls"
ODCISK_OPUBLIKOWANY = CODE_ROOT / "apps" / "nexus-android" / "scripts" / "fingerprint-certificate.txt"
_PAKIET = re.compile(r"^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$")
_ODCISK = re.compile(r"^[0-9A-F]{64}$")


class BladKonfiguracji(ValueError):
    """Plik odcisków ma złą treść."""


def odcisk_znormalizowany(wartosc: str) -> str:
    """Odcisk SHA-256 jako 32 pary wielkich liter szesnastkowych rozdzielone dwukropkiem."""
    cyfry = re.sub(r"[\s:]", "", wartosc).upper()
    if not _ODCISK.fullmatch(cyfry):
        raise BladKonfiguracji("odcisk SHA-256 to 64 cyfry szesnastkowe, z dwukropkami albo bez")
    return ":".join(cyfry[i : i + 2] for i in range(0, 64, 2))


def odcisk_z_repozytorium(plik: Path = ODCISK_OPUBLIKOWANY) -> str | None:
    """Odcisk opublikowanej aplikacji Nexus; ``None``, gdy pliku nie ma w wydaniu."""
    try:
        tresc = plik.read_text(encoding="utf-8")
    except OSError:
        return None
    wartosc = "".join(wiersz for wiersz in tresc.splitlines() if not wiersz.lstrip().startswith("#"))
    return odcisk_znormalizowany(wartosc) if wartosc.strip() else None


def odciski_z_pliku(plik: Path) -> dict[str, list[str]]:
    """Pakiet → odciski z pliku konfiguracji; brak pliku to pusty słownik."""
    try:
        tresc = plik.read_text(encoding="utf-8")
    except FileNotFoundError:
        return {}
    try:
        dane = json.loads(tresc)
    except ValueError as blad:
        raise BladKonfiguracji(f"{plik}: to nie jest JSON ({blad})") from blad
    if not isinstance(dane, dict):
        raise BladKonfiguracji(f"{plik}: oczekiwano obiektu {{pakiet: [odciski]}}")
    wynik: dict[str, list[str]] = {}
    for pakiet, odciski in dane.items():
        if not _PAKIET.fullmatch(pakiet):
            raise BladKonfiguracji(f"{plik}: nieprawidłowa nazwa pakietu „{pakiet}”")
        lista = [odciski] if isinstance(odciski, str) else odciski
        if not isinstance(lista, list) or not lista or not all(isinstance(o, str) for o in lista):
            raise BladKonfiguracji(f"{plik}: pakiet {pakiet} wymaga odcisku albo listy odcisków")
        wynik[pakiet] = [odcisk_znormalizowany(o) for o in lista]
    return wynik


def zlacz_odciski(repozytorium: str | None, z_pliku: dict[str, list[str]]) -> dict[str, list[str]]:
    odciski = {PAKIET_NEXUS: [repozytorium]} if repozytorium else {}
    odciski.update(z_pliku)
    return odciski


def oswiadczenia(odciski: dict[str, list[str]]) -> list[dict[str, Any]]:
    """Lista Digital Asset Links w kolejności nazw pakietów."""
    return [
        {
            "relation": [RELACJA],
            "target": {"namespace": "android_app", "package_name": pakiet, "sha256_cert_fingerprints": lista},
        }
        for pakiet, lista in sorted(odciski.items())
    ]


def plik_konfiguracji(settings: Settings) -> Path:
    return settings.assetlinks_plik or katalog_konfiguracji(settings.data_dir) / NAZWA_PLIKU


def _zbuduj(settings: Settings) -> list[dict[str, Any]]:
    odciski = zlacz_odciski(odcisk_z_repozytorium(), odciski_z_pliku(plik_konfiguracji(settings)))
    return oswiadczenia(odciski)


@router.api_route("/assetlinks.json", methods=["GET", "HEAD"])
async def assetlinks(request: Request) -> JSONResponse:
    """Powiązania aplikacji Android z domeną."""
    try:
        lista = await asyncio.to_thread(_zbuduj, request.app.state.settings)
    except (BladKonfiguracji, OSError):
        logger.exception("assetlinks.json: konfiguracja odcisków nie do odczytu")
        lista = []
    if not lista:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Brak powiązań aplikacji Android z tą domeną.")
    return JSONResponse(lista, headers={"Cache-Control": "public, max-age=3600"})

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
