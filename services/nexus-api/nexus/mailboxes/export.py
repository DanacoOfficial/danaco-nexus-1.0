# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/mailboxes/export.py
# Responsibility:   Implements export.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Eksport korespondencji skrzynki do plików konta (archiwum ZIP z wiadomościami ``.eml``).

Eksport idzie przez IMAP hasłem skrzynki z pliku kont modułu Poczta — tak jak czyta ją
moduł Poczta, bez dostępu do katalogów serwera poczty. Wstrzymana skrzynka pozwala się
zalogować i czytać, więc archiwum da się zrobić do końca karencji. Plik trafia do przestrzeni
plików konta (``files``), skąd użytkownik go pobiera; skasowanie skrzynki go nie rusza.
Bez tego skasowanie po karencji nie byłoby do obrony ani wobec użytkownika, ani wobec
art. 20 RODO.
"""

from __future__ import annotations

import asyncio
import re
import shutil
import tempfile
import uuid
import zipfile
from pathlib import Path

from nexus.config import Settings
from nexus.db import Database, StoredFile, utcnow
from nexus.mail import MAX_LIST, MailClient, MailConfig
from nexus.mailboxes.model import Skrzynka
from nexus.storage import create_storage

POCHODZENIE = "skrzynka"
_ZNAKI_NAZWY = re.compile(r"[^\w.\- ]+")


def nazwa_katalogu(folder: str) -> str:
    """Nazwa folderu IMAP bezpieczna jako katalog w archiwum."""
    return _ZNAKI_NAZWY.sub("_", folder).strip(" .") or "folder"


def archiwum_skrzynki(konto: MailConfig, cel: Path, timeout: float) -> int:
    """Zapisuje wszystkie wiadomości wszystkich folderów do ZIP; zwraca ich liczbę.

    Każda wiadomość w postaci źródłowej (``.eml``) — otwiera ją każdy program pocztowy,
    a Thunderbird wczytuje cały katalog. Wiadomości nie są oznaczane jako przeczytane.
    """
    liczba = 0
    with MailClient(konto, timeout) as klient, zipfile.ZipFile(cel, "w", zipfile.ZIP_DEFLATED) as archiwum:
        uzyte: set[str] = set()
        for folder in klient.folders():
            nazwa = folder["name"]
            katalog = nazwa_katalogu(nazwa)
            while katalog in uzyte:
                katalog += "_"
            uzyte.add(katalog)
            # Strony od najnowszej do najstarszej (``before_uid``), jak lista w module Poczta.
            granica: int | None = None
            while True:
                strona = klient.list_messages(nazwa, limit=MAX_LIST, before_uid=granica)
                uids = [int(naglowek["uid"]) for naglowek in strona["messages"]]
                for uid in uids:
                    archiwum.writestr(f"{katalog}/{uid:08d}.eml", klient.fetch_raw(nazwa, uid))
                    liczba += 1
                if not strona["more"] or not uids:
                    break
                granica = min(uids)
    return liczba


async def eksportuj(
    settings: Settings, database: Database, skrzynka: Skrzynka, konto: MailConfig
) -> uuid.UUID:
    """Archiwum skrzynki w plikach konta; zwraca identyfikator pliku.

    Zapis do pliku tymczasowego obok magazynu plików i przeniesienie — przerwany eksport
    nie zostawia w przestrzeni konta połowy archiwum.
    """
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    katalog = Path(tempfile.mkdtemp(prefix="eksport-skrzynki-", dir=settings.data_dir))
    try:
        cel = katalog / "archiwum.zip"
        liczba = await asyncio.to_thread(archiwum_skrzynki, konto, cel, settings.poczta_timeout_s)
        nazwa = f"Poczta {skrzynka.adres} {utcnow():%Y-%m-%d}.zip"
        magazyn = create_storage(settings)
        plik_id, sciezka, rozmiar, skrot = await asyncio.to_thread(magazyn.import_file, cel, nazwa)
    finally:
        shutil.rmtree(katalog, ignore_errors=True)
    async with database.session() as session:
        session.add(
            StoredFile(
                id=plik_id,
                owner_id=skrzynka.owner_id,
                origin=POCHODZENIE,
                name=nazwa,
                mime="application/zip",
                size=rozmiar,
                sha256=skrot,
                storage_path=sciezka,
                meta={"skrzynka": skrzynka.adres, "wiadomosci": liczba},
            )
        )
        rekord = await session.get(Skrzynka, skrzynka.id)
        if rekord is not None:
            rekord.eksport_at = utcnow()
            rekord.eksport_plik_id = plik_id
            rekord.eksport_zlecony_at = None
    return plik_id

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
