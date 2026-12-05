# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/migration_files.py
# Responsibility:   Implements migration_files.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Przeniesienie plików z magazynu dyskowego do magazynu S3 z weryfikacją SHA-256 każdego pliku.

Polecenie ``nexus-cli migracja-plikow`` jest wznawialne: obiekt, który już jest w kubełku i ma sumę
z bazy (zapisaną w jego metadanych albo policzoną z treści), zostaje pominięty. Pliki na dysku nie są
usuwane żadną opcją polecenia — o przełączeniu (``DANACO_NEXUS_1_STORAGE_BACKEND=s3``) i o dalszych losach
katalogu na dysku rozstrzyga operator po sprawdzeniu raportu.
"""

from __future__ import annotations

import asyncio
import logging
import uuid
from dataclasses import dataclass, field

from sqlalchemy import select

from nexus.config import Settings
from nexus.db import Database, StoredFile
from nexus.storage import DiskFileStorage, sha256_of_path
from nexus.storage_s3 import S3FileStorage, create_s3_storage

logger = logging.getLogger(__name__)

PARTIA = 200


@dataclass(slots=True)
class WynikMigracji:
    """Liczniki przebiegu; ``niezgodne`` i ``brak_na_dysku`` wymagają decyzji operatora."""

    razem: int = 0
    skopiowane: int = 0
    juz_w_magazynie: int = 0
    do_skopiowania: int = 0
    bajty: int = 0
    brak_na_dysku: list[uuid.UUID] = field(default_factory=list)
    niezgodne: list[uuid.UUID] = field(default_factory=list)

    @property
    def udana(self) -> bool:
        return not self.brak_na_dysku and not self.niezgodne

    def raport(self, wykonaj: bool) -> str:
        wiersze = [
            f"Pliki w bazie: {self.razem}.",
            f"Już w magazynie S3 z poprawną sumą: {self.juz_w_magazynie}.",
            (
                f"Skopiowane i zweryfikowane: {self.skopiowane} ({self.bajty} B)."
                if wykonaj
                else f"Do skopiowania: {self.do_skopiowania} ({self.bajty} B); podgląd, nic nie przeniesiono."
            ),
            f"Bez pliku na dysku: {len(self.brak_na_dysku)}.",
            f"Z sumą niezgodną z bazą (pominięte): {len(self.niezgodne)}.",
        ]
        wiersze += [f"  brak na dysku: {identyfikator}" for identyfikator in self.brak_na_dysku]
        wiersze += [f"  niezgodna suma: {identyfikator}" for identyfikator in self.niezgodne]
        return "\n".join(wiersze)


def _suma_w_magazynie(s3: S3FileStorage, rekord: StoredFile) -> str:
    """Suma obiektu z jego metadanych; obiekt bez nich (wysłany inaczej) jest czytany w całości."""
    return s3.sha256_z_metadanych(rekord.storage_path) or s3.sha256_of_key(rekord.storage_path)


def _przenies(
    rekord: StoredFile, dysk: DiskFileStorage, s3: S3FileStorage, wykonaj: bool, wynik: WynikMigracji
) -> None:
    sciezka = dysk.path_of(rekord)
    if not sciezka.is_file():
        wynik.brak_na_dysku.append(rekord.id)
        return
    try:
        if s3.exists(rekord) and _suma_w_magazynie(s3, rekord) == rekord.sha256:
            wynik.juz_w_magazynie += 1
            return
    except FileNotFoundError:
        pass
    if sha256_of_path(sciezka) != rekord.sha256:
        wynik.niezgodne.append(rekord.id)
        return
    wynik.bajty += rekord.size
    if not wykonaj:
        wynik.do_skopiowania += 1
        return
    s3.put_key(rekord.storage_path, sciezka, rekord.sha256)
    if s3.sha256_of_key(rekord.storage_path) != rekord.sha256:
        s3.delete_key(rekord.storage_path)
        wynik.niezgodne.append(rekord.id)
        return
    wynik.skopiowane += 1


async def migruj_pliki(settings: Settings, database: Database, wykonaj: bool) -> WynikMigracji:
    """Kopiuje pliki z ``files_dir`` do kubełka S3 z ustawień; bez ``wykonaj`` tylko liczy."""
    dysk = DiskFileStorage(settings.files_dir)
    s3 = create_s3_storage(settings)
    wynik = WynikMigracji()
    ostatni: uuid.UUID | None = None
    while True:
        zapytanie = select(StoredFile).order_by(StoredFile.id).limit(PARTIA)
        if ostatni is not None:
            zapytanie = zapytanie.where(StoredFile.id > ostatni)
        async with database.session() as session:
            rekordy = (await session.scalars(zapytanie)).all()
        if not rekordy:
            return wynik
        for rekord in rekordy:
            wynik.razem += 1
            await asyncio.to_thread(_przenies, rekord, dysk, s3, wykonaj, wynik)
        ostatni = rekordy[-1].id
        logger.info("Migracja plików: przetworzono %d", wynik.razem)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
