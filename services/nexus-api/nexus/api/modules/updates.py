# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/updates.py
# Responsibility:   Implements updates.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kanał automatycznej aktualizacji Nexus Desktop: pliki dla ``electron-updater`` (dostawca „generic”).

Klient pobiera ``latest.yml`` (wersja, nazwa instalatora i jego suma SHA-512), a potem instalator i
plik ``.blockmap`` (aktualizacja różnicowa). Serwowane są wyłącznie pliki o nazwach, które buduje
``electron-builder`` dla tego produktu, z katalogu ``aktualizacje_dir``; publikację nowej wersji
stanowi położenie tam kompletu plików z wydania (po podpisaniu instalatora).
"""

from __future__ import annotations

import re

from fastapi import APIRouter, HTTPException, Request, status
from fastapi.responses import FileResponse

router = APIRouter(prefix="/aktualizacje/desktop", tags=["aktualizacje"])

DOZWOLONE_PLIKI = re.compile(r"^(latest\.yml|Nexus-Desktop-Setup-\d{1,4}(\.\d{1,4}){1,3}\.exe(\.blockmap)?)$")
TYPY = {
    ".yml": "text/yaml; charset=utf-8",
    ".exe": "application/vnd.microsoft.portable-executable",
    ".blockmap": "application/octet-stream",
}


@router.get("/{plik}")
async def update_file(plik: str, request: Request) -> FileResponse:
    """Plik kanału aktualizacji; ``latest.yml`` bez buforowania, żeby klient widział nową wersję od razu."""
    if not DOZWOLONE_PLIKI.fullmatch(plik):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono pliku.")
    sciezka = request.app.state.settings.aktualizacje_dir / plik
    if not sciezka.is_file():
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono pliku.")
    rozszerzenie = sciezka.suffix
    return FileResponse(
        sciezka,
        media_type=TYPY[rozszerzenie],
        headers={
            "Cache-Control": "no-cache" if plik == "latest.yml" else "public, max-age=3600",
            "X-Content-Type-Options": "nosniff",
        },
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
