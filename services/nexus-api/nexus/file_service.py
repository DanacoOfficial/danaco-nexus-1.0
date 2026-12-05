# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/file_service.py
# Responsibility:   Implements file_service.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Dostęp narzędzi do plików: odczyt po identyfikatorze i rejestracja wyników."""

from __future__ import annotations

import asyncio
import uuid
import weakref
from pathlib import Path
from typing import Any

from sqlalchemy import delete, func, select, update

from nexus.config import Settings
from nexus.db import Database, StoredFile
from nexus.storage import FileStorage, guess_mime
from nexus.tools.base import FileRef, OutputFile, ToolError


async def zajete_miejsce(database: Database, owner: uuid.UUID) -> int:
    """Zajęta przestrzeń konta w bajtach: pliki konta.

    Poczta nie ma przydziału miejsca i nie wlicza się do przestrzeni planu (ADR-0101
    Nexus
    Mail), więc zajętość skrzynek, także założonych wcześniej przez Nexusa, nie zmniejsza miejsca na pliki.
    """
    async with database.session() as session:
        pliki = await session.scalar(
            select(func.coalesce(func.sum(StoredFile.size), 0)).where(StoredFile.owner_id == owner)
        )
    return int(pliki or 0)


# Wysyłki i wyniki narzędzi jednego konta sprawdzają zajętość i zapisują rekord po kolei.
_BLOKADY_PRZESTRZENI: weakref.WeakValueDictionary[uuid.UUID, asyncio.Lock] = weakref.WeakValueDictionary()


def blokada_przestrzeni(owner: uuid.UUID) -> asyncio.Lock:
    blokada = _BLOKADY_PRZESTRZENI.get(owner)
    if blokada is None:
        blokada = _BLOKADY_PRZESTRZENI[owner] = asyncio.Lock()
    return blokada


class FileService:
    """Pliki rozmów widziane przez narzędzia agenta — wyłącznie pliki jednego konta.

    Wyniki zapisują się na konto, dla którego pracuje narzędzie. Wcześniej trafiały na
    konto właściciela instalacji (wartość domyślna kolumny), więc klient nie mógł pobrać
    wyników własnego zlecenia, a narzędzie przyjmowało plik dowolnego konta po numerze.
    """

    def __init__(
        self, database: Database, storage: FileStorage, owner_id: uuid.UUID, settings: Settings
    ) -> None:
        self._db = database
        self._settings = settings
        self._storage = storage
        self._owner_id = owner_id

    async def _record(self, file_id: uuid.UUID) -> StoredFile:
        async with self._db.session() as session:
            record = await session.get(StoredFile, file_id)
        if record is None or record.owner_id != self._owner_id:
            raise ToolError(f"Plik {file_id} nie istnieje.")
        return record

    async def ensure_exists(self, file_id: uuid.UUID) -> None:
        """Sprawdza, że plik jest tego konta i ma treść w magazynie, bez pobierania jej."""
        record = await self._record(file_id)
        if not await asyncio.to_thread(self._storage.exists, record):
            raise ToolError(f"Plik {record.name} nie jest już dostępny w magazynie.")

    async def resolve(self, file_id: uuid.UUID, directory: Path | None = None) -> FileRef:
        """Plik o podanym identyfikatorze jako ścieżka lokalna.

        Magazyn dyskowy oddaje sam plik; obiektowy pobiera kopię do ``directory``, którą sprząta
        właściciel tego katalogu (katalog roboczy narzędzia albo zadania).
        """
        record = await self._record(file_id)
        try:
            lokalny = await asyncio.to_thread(self._storage.fetch, record, directory)
        except FileNotFoundError as blad:
            raise ToolError(f"Plik {record.name} nie jest już dostępny w magazynie.") from blad
        meta = dict(record.meta or {})
        meta["conversation_id"] = record.conversation_id
        return FileRef(record.id, record.name, record.mime, record.size, lokalny.path, meta)

    async def mark_indexed(self, file_id: uuid.UUID) -> None:
        """Odnotowuje zaindeksowanie pliku w bazie wiedzy (wyłącznie pliku tego konta)."""
        async with self._db.session() as session:
            await session.execute(
                update(StoredFile)
                .where(StoredFile.id == file_id, StoredFile.owner_id == self._owner_id)
                .values(indexed=True)
            )

    async def discard_outputs(self, file_ids: list[uuid.UUID]) -> None:
        """Usuwa zapisane wyniki narzędzia (rekordy i pliki w magazynie), gdy wynik nie został przyjęty."""
        async with self._db.session() as session:
            records = (
                await session.scalars(
                    select(StoredFile).where(
                        StoredFile.id.in_(file_ids),
                        StoredFile.owner_id == self._owner_id,
                        StoredFile.origin == "result",
                    )
                )
            ).all()
            for record in records:
                await asyncio.to_thread(self._storage.delete, record)
            identyfikatory = [record.id for record in records]
            await session.execute(delete(StoredFile).where(StoredFile.id.in_(identyfikatory)))

    async def store_outputs(
        self, run_id: uuid.UUID | None, conversation_id: uuid.UUID | None, outputs: list[OutputFile]
    ) -> list[dict[str, Any]]:
        """Przenosi wyniki narzędzia do magazynu w granicy przestrzeni planu (całość albo nic)."""
        from nexus.payments.permissions import komunikat_braku_miejsca, limity_uzytkownika

        pliki = [output for output in outputs if output.path.is_file()]
        if not pliki:
            return []
        limity = await limity_uzytkownika(self._settings, self._owner_id)
        limit = limity.przestrzen_mb * 1024 * 1024
        stored: list[dict[str, Any]] = []
        async with blokada_przestrzeni(self._owner_id):
            if limit > 0:
                zajete = await zajete_miejsce(self._db, self._owner_id)
                if zajete + sum(output.path.stat().st_size for output in pliki) > limit:
                    raise ToolError(komunikat_braku_miejsca(limity, zajete, pliki[0].name))
            for output in pliki:
                file_id, relative, size, digest = await asyncio.to_thread(
                    self._storage.import_file, output.path, output.name
                )
                record = StoredFile(
                    id=file_id,
                    conversation_id=conversation_id,
                    run_id=run_id,
                    owner_id=self._owner_id,
                    origin="result",
                    name=output.name,
                    mime=guess_mime(output.name),
                    size=size,
                    sha256=digest,
                    storage_path=relative,
                    meta={"description": output.description, **output.meta},
                )
                try:
                    async with self._db.session() as session:
                        session.add(record)
                except BaseException:
                    # Plik bez rekordu nikt już nie zobaczy ani nie usunie.
                    await asyncio.to_thread(self._storage.delete, record)
                    raise
                stored.append({"id": str(file_id), "name": output.name, "mime": record.mime, "size": size})
        return stored

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
