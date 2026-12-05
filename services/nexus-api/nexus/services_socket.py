# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/services_socket.py
# Responsibility:   Implements services_socket.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wspólne elementy usług wewnętrznych dostępnych przez gniazdo uniksowe (proces mowy, proces indeksujący).

Gniazdo leży w katalogu uruchomieniowym jednostki (``RuntimeDirectory=``) z prawami grupy usług, więc
dostęp do usługi mają tylko procesy Nexusa na tej maszynie (jednostka ma UMask=0007); osobne
uwierzytelnianie nie jest potrzebne.
"""

from __future__ import annotations

import logging
import stat
from pathlib import Path

import httpx
import uvicorn
from fastapi import FastAPI

logger = logging.getLogger(__name__)

#: Nazwa hosta w adresach żądań; przy gnieździe uniksowym liczy się tylko ścieżka gniazda.
HOST_LOKALNY = "http://usluga-lokalna"


def klient_gniazda(gniazdo: str, limit_czasu_s: float) -> httpx.Client:
    """Klient HTTP łączący się z usługą przez gniazdo uniksowe ``gniazdo``."""
    return httpx.Client(
        transport=httpx.HTTPTransport(uds=gniazdo),
        base_url=HOST_LOKALNY,
        timeout=httpx.Timeout(limit_czasu_s, connect=5.0),
    )


def uruchom_na_gniazdie(aplikacja: FastAPI, gniazdo: str, nazwa_uslugi: str) -> None:
    """Uruchamia aplikację na gnieździe uniksowym; stare gniazdo po awarii procesu jest zastępowane."""
    if not gniazdo:
        raise SystemExit(f"Usługa {nazwa_uslugi} wymaga ustawionej ścieżki gniazda (NEXUS_*_GNIAZDO).")
    sciezka = Path(gniazdo)
    sciezka.parent.mkdir(parents=True, exist_ok=True)
    if sciezka.exists() and stat.S_ISSOCK(sciezka.stat().st_mode):
        sciezka.unlink()
    logger.info("Usługa %s nasłuchuje na gnieździe %s", nazwa_uslugi, sciezka)
    uvicorn.run(aplikacja, uds=str(sciezka), log_config=None, access_log=False)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
