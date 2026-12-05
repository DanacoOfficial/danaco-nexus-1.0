# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/clients.py
# Responsibility:   Implements clients.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wersje minimalne klientów: Desktop, Android i rozszerzenie pytają, czy ich wersja nadal jest obsługiwana.

Punkt jest publiczny: klient sprawdza wersję przed zalogowaniem (np. przy starcie aplikacji), a odpowiedź
niesie tylko numery wersji i adres instalatora. Wersja poniżej minimalnej to odpowiedź 200 z komunikatem
(``wymagana_aktualizacja``), nie błąd — klient decyduje, jak poprosić użytkownika o aktualizację.
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException, Query, Request, status

from nexus.clients import KLIENCI, WZORZEC_WERSJI, ocena_wersji

router = APIRouter(prefix="/api/klienci", tags=["klienci"])


@router.get("/wersja-minimalna")
async def minimum_version(
    request: Request,
    klient: str = Query(..., description="desktop, android albo rozszerzenie"),
    wersja: str = Query(..., max_length=60, description="Wersja zainstalowanego klienta, np. 1.0.0"),
) -> dict[str, Any]:
    """Ocena wersji klienta względem minimum ustawionego na serwerze."""
    if klient not in KLIENCI:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nieznany rodzaj klienta.")
    if not WZORZEC_WERSJI.fullmatch(wersja):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Nieprawidłowy numer wersji.")
    return ocena_wersji(request.app.state.settings, klient, wersja)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
