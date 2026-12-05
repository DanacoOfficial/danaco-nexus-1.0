# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/snapshots_session.py
# Responsibility:   Implements snapshots_session.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Migawki zapisów sesji CLI w magazynie plików: sesja rozmowy przeżywa utratę maszyny procesu roboczego.

Zapis sesji (``<id>.jsonl`` i katalog ``<id>/`` z zapisami podagentów) leży w profilu CLI na dysku
maszyny. Po każdym przebiegu trafia do magazynu jako ``sesje-cli/<konto>/<id>.tar.gz``; gdy proces na
innej maszynie (inna pula) nie znajdzie zapisu lokalnie, odtwarza go z migawki zamiast zastępować
kontekst streszczeniem (metryka ``nexus_utrata_sesji_cli_total``).
"""

from __future__ import annotations

import asyncio
import logging
import tarfile
import tempfile
import time
import uuid
from pathlib import Path

from sqlalchemy import select

from nexus.config import Settings
from nexus.db import Conversation, Database
from nexus.storage import PREFIKS_SESJI_CLI, FileStorage

logger = logging.getLogger(__name__)

SUFIKS_MIGAWKI = ".tar.gz"
DNI_W_SEKUNDACH = 86400
#: Młodsze migawki nie są sprzątane.
MINIMALNY_WIEK_SPRZATANIA_S = 3600


def klucz_migawki(wlasciciel: uuid.UUID, sesja: str) -> str:
    return f"{PREFIKS_SESJI_CLI}/{wlasciciel.hex}/{sesja}{SUFIKS_MIGAWKI}"


def usun_migawke(storage: FileStorage, wlasciciel: uuid.UUID, sesja: str | None) -> None:
    """Kasuje migawkę sesji rozmowy; brak sesji albo migawki nie jest błędem."""
    if sesja:
        storage.delete_key(klucz_migawki(wlasciciel, sesja))


def usun_migawki_konta(storage: FileStorage, wlasciciel: uuid.UUID) -> int:
    """Kasuje wszystkie migawki sesji konta; zwraca ich liczbę."""
    klucze = [klucz for klucz, _ in storage.list_keys(f"{PREFIKS_SESJI_CLI}/{wlasciciel.hex}/")]
    for klucz in klucze:
        storage.delete_key(klucz)
    return len(klucze)


def zrob_migawke(storage: FileStorage, katalog_tymczasowy: Path, wlasciciel: uuid.UUID, plik: Path) -> None:
    """Pakuje zapis sesji (plik i katalog obok o tej samej nazwie) i wysyła go do magazynu."""
    sesja = plik.stem
    katalog_tymczasowy.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=katalog_tymczasowy) as roboczy:
        archiwum = Path(roboczy) / f"{sesja}{SUFIKS_MIGAWKI}"
        with tarfile.open(archiwum, "w:gz") as tar:
            tar.add(plik, arcname=plik.name)
            podagenci = plik.with_suffix("")
            if podagenci.is_dir():
                tar.add(podagenci, arcname=podagenci.name)
        storage.put_object(klucz_migawki(wlasciciel, sesja), archiwum)


def odtworz(
    storage: FileStorage, katalog_tymczasowy: Path, wlasciciel: uuid.UUID, sesja: str, cel: Path
) -> bool:
    """Rozpakowuje migawkę sesji do katalogu sesji konta ``cel``; ``False``, gdy migawki nie ma.

    Rozpakowanie z filtrem ``data`` odrzuca ścieżki absolutne, wyjście poza katalog, dowiązania
    i pliki specjalne, więc uszkodzona migawka nie zapisze nic poza ``cel``.
    """
    katalog_tymczasowy.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=katalog_tymczasowy) as roboczy:
        archiwum = Path(roboczy) / f"{sesja}{SUFIKS_MIGAWKI}"
        if not storage.get_object(klucz_migawki(wlasciciel, sesja), archiwum):
            return False
        cel.mkdir(parents=True, exist_ok=True)
        with tarfile.open(archiwum, "r:gz") as tar:
            tar.extractall(cel, filter="data")
    return (cel / f"{sesja}.jsonl").is_file()


async def sprzataj(settings: Settings, database: Database, storage: FileStorage) -> int:
    """Migawki sesji, których nie wskazuje żadna rozmowa, znikają; lokalne zapisy z migawką po 30 dniach.

    Zwraca liczbę usuniętych migawek i lokalnych zapisów. Lokalny profil sprzątany jest ten, który
    widzi proces porządków (profil jego maszyny); zapis odtwarza się z migawki przy następnym użyciu.
    Spis kluczy poprzedza odczyt rozmów, a młodsze migawki zostają (rozmowa mogła powstać po spisie).
    """
    from nexus.agent.runner import find_session_file, usun_zapis_sesji

    spis = await asyncio.to_thread(lambda: dict(storage.list_keys(f"{PREFIKS_SESJI_CLI}/")))
    async with database.session() as session:
        rozmowy = (
            await session.execute(
                select(Conversation.owner_id, Conversation.claude_session_id).where(
                    Conversation.claude_session_id.is_not(None)
                )
            )
        ).tuples().all()
    aktywne = {klucz_migawki(wlasciciel, sesja) for wlasciciel, sesja in rozmowy if sesja}
    istniejace = set(spis)
    dojrzale = time.time() - MINIMALNY_WIEK_SPRZATANIA_S
    usuniete = 0
    for klucz in istniejace - aktywne:
        if spis[klucz] >= dojrzale:
            continue
        await asyncio.to_thread(storage.delete_key, klucz)
        usuniete += 1
    granica = time.time() - settings.migawki_lokalne_dni * DNI_W_SEKUNDACH
    for wlasciciel, sesja in rozmowy:
        if not sesja or klucz_migawki(wlasciciel, sesja) not in istniejace:
            continue
        plik = await asyncio.to_thread(find_session_file, settings.claude_profile_dir, sesja)
        if plik is not None and plik.stat().st_mtime < granica:
            if await asyncio.to_thread(usun_zapis_sesji, settings.claude_profile_dir, sesja):
                usuniete += 1
    return usuniete

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
