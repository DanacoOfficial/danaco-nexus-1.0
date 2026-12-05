# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/storage.py
# Responsibility:   Implements storage.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Magazyn plików: interfejs, implementacja dyskowa i wybór implementacji z konfiguracji."""

from __future__ import annotations

import hashlib
import mimetypes
import os
import re
import shutil
import unicodedata
import uuid
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import TYPE_CHECKING, BinaryIO, Protocol

from nexus.db import StoredFile

if TYPE_CHECKING:
    from nexus.config import Settings

CHUNK = 1024 * 1024
EXTRA_MIME_TYPES: dict[str, str] = {
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ".odt": "application/vnd.oasis.opendocument.text",
    ".webp": "image/webp",
    ".heic": "image/heic",
    ".md": "text/markdown",
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
    ".wav": "audio/wav",
    ".mp4": "video/mp4",
    ".zip": "application/zip",
    ".tif": "image/tiff",
    ".tiff": "image/tiff",
}
#: Nazwa katalogu (dysk) i przedrostka klucza (S3) miniatur.
PREFIKS_MINIATUR = "miniatury"
#: Przedrostek migawek zapisów sesji CLI (``sesje-cli/<konto>/<sesja>.tar.gz``).
PREFIKS_SESJI_CLI = "sesje-cli"
#: Zapis tymczasowy w magazynie dyskowym ma ten przyrostek; spis obiektów go pomija.
PRZYROSTEK_TYMCZASOWY = ".tmp"


def guess_mime(name: str) -> str:
    """Typ MIME na podstawie rozszerzenia nazwy pliku."""
    suffix = Path(name).suffix.lower()
    if suffix in EXTRA_MIME_TYPES:
        return EXTRA_MIME_TYPES[suffix]
    guessed, _ = mimetypes.guess_type(name)
    return guessed or "application/octet-stream"


def safe_filename(name: str, default: str = "plik") -> str:
    """Bezpieczna nazwa pliku (bez ścieżek i znaków sterujących), z polskimi literami."""
    # Ukośniki (na przykład „FV 1/2026”) zamieniane są na „_” – nazwa nigdy nie wskazuje katalogu.
    name = unicodedata.normalize("NFC", name.replace("/", "_").replace("\\", "_"))
    name = re.sub(r"[\x00-\x1f\x7f<>:\"/\\|?*]+", "_", name).strip(" .")
    if not name:
        return default
    stem, suffix = os.path.splitext(name)
    return stem[:180] + suffix[:20]


def katalog_miniatur(cache_dir: Path) -> Path:
    """Katalog miniatur (``<id.hex>.jpg``) w pamięci podręcznej etapu."""
    return cache_dir / "thumbnails"


def new_location_key(file_id: uuid.UUID, name: str) -> str:
    """Klucz nowego pliku: ``ab/<uuid.hex>.<rozszerzenie>``."""
    suffix = Path(name).suffix.lower()[:20]
    return f"{file_id.hex[:2]}/{file_id.hex}{suffix}"


def sha256_of_path(path: Path) -> str:
    """SHA-256 pliku lokalnego, liczone strumieniowo."""
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        while chunk := handle.read(CHUNK):
            digest.update(chunk)
    return digest.hexdigest()


class StorageError(OSError):
    """Błąd magazynu, który nie jest brakiem pliku (łączność, uprawnienia, odpowiedź usługi)."""


class LocalFile:
    """Plik z magazynu widoczny jako ścieżka lokalna.

    W magazynie dyskowym to sam plik i zwolnienie niczego nie usuwa; w obiektowym to kopia
    pobrana do katalogu tymczasowego, którą ``release`` usuwa.
    """

    def __init__(self, path: Path, cleanup: Callable[[], None] | None = None) -> None:
        self.path = path
        self._cleanup = cleanup

    def release(self) -> None:
        cleanup, self._cleanup = self._cleanup, None
        if cleanup is not None:
            cleanup()

    def __enter__(self) -> Path:
        return self.path

    def __exit__(self, *_: object) -> None:
        self.release()


class FileStorage(Protocol):
    """Interfejs magazynu plików konta. Metody są synchroniczne — wołać przez ``asyncio.to_thread``.

    Klucz obiektu to ``StoredFile.storage_path`` (``ab/<uuid.hex>.<rozszerzenie>``), więc zmiana
    implementacji nie zmienia rekordów w bazie.
    """

    def save_stream(
        self, stream: BinaryIO, name: str, limit_bytes: int
    ) -> tuple[uuid.UUID, str, int, str]:
        """Zapisuje strumień; zwraca identyfikator, klucz, rozmiar i SHA-256.

        Przekroczenie ``limit_bytes`` zgłasza ``ValueError`` i nie zostawia śladu.
        """
        ...

    def import_file(self, source: Path, name: str) -> tuple[uuid.UUID, str, int, str]:
        """Przenosi plik lokalny do magazynu (źródło znika); wynik jak ``save_stream``."""
        ...

    def delete(self, record: StoredFile) -> None: ...

    def exists(self, record: StoredFile) -> bool: ...

    def read_bytes(self, record: StoredFile) -> bytes:
        """Cała treść; ``FileNotFoundError``, gdy jej brak."""
        ...

    def fetch(self, record: StoredFile, directory: Path | None = None) -> LocalFile:
        """Plik jako ścieżka lokalna; obiektowy magazyn pobiera kopię do ``directory``."""
        ...

    def temporary_path(self, record: StoredFile) -> Path:
        """Ścieżka na nową treść pliku (w dyskowym obok pliku, by podmiana była atomowa)."""
        ...

    def replace_content(self, record: StoredFile, source: Path) -> None: ...

    def read_thumbnail(self, file_id: uuid.UUID) -> bytes | None: ...

    def write_thumbnail(self, file_id: uuid.UUID, data: bytes) -> None: ...

    def delete_thumbnail(self, file_id: uuid.UUID) -> None: ...

    def thumbnail_ids(self) -> list[str]:
        """Identyfikatory (``uuid.hex``) plików z miniaturą."""
        ...

    def list_keys(self, prefix: str = "") -> Iterator[tuple[str, float]]:
        """Klucze obiektów o podanym przedrostku z czasem ostatniej zmiany (sekundy epoki)."""
        ...

    def delete_key(self, key: str) -> None: ...

    def put_object(self, key: str, source: Path) -> None:
        """Kopiuje plik lokalny pod dowolny klucz (migawki sesji CLI); źródło zostaje."""
        ...

    def get_object(self, key: str, target: Path) -> bool:
        """Pobiera obiekt do pliku lokalnego; ``False``, gdy go nie ma."""
        ...


def file_keys(storage: FileStorage) -> Iterator[tuple[str, float]]:
    """Klucze plików kont: bez miniatur i migawek sesji, które mają własne przedrostki."""
    for key, modified in storage.list_keys():
        if not key.startswith((f"{PREFIKS_MINIATUR}/", f"{PREFIKS_SESJI_CLI}/")):
            yield key, modified


class DiskFileStorage:
    """Zapis plików w katalogu danych, rozproszonych w podkatalogach.

    ``miniatury`` — katalog miniatur: usunięcie pliku kasuje też jego miniaturę, bo pomniejszony
    obraz to ta sama treść, a obietnica usunięcia danych dotyczy całości.
    """

    def __init__(self, root: Path, miniatury: Path | None = None) -> None:
        self.root = root
        self.miniatury = miniatury
        self.root.mkdir(parents=True, exist_ok=True)

    def path_of(self, record: StoredFile) -> Path:
        """Ścieżka pliku na dysku."""
        return self.root / record.storage_path

    def _new_location(self, file_id: uuid.UUID, name: str) -> tuple[Path, str]:
        relative = new_location_key(file_id, name)
        target = self.root / relative
        target.parent.mkdir(parents=True, exist_ok=True)
        return target, relative

    def save_stream(self, stream: BinaryIO, name: str, limit_bytes: int) -> tuple[uuid.UUID, str, int, str]:
        file_id = uuid.uuid4()
        target, relative = self._new_location(file_id, name)
        digest = hashlib.sha256()
        size = 0
        try:
            with target.open("wb") as output:
                while chunk := stream.read(CHUNK):
                    size += len(chunk)
                    if size > limit_bytes:
                        raise ValueError(f"Plik przekracza limit {limit_bytes // CHUNK} MB.")
                    digest.update(chunk)
                    output.write(chunk)
        except BaseException:
            target.unlink(missing_ok=True)
            raise
        return file_id, relative, size, digest.hexdigest()

    def import_file(self, source: Path, name: str) -> tuple[uuid.UUID, str, int, str]:
        file_id = uuid.uuid4()
        target, relative = self._new_location(file_id, name)
        digest = sha256_of_path(source)
        shutil.move(str(source), target)
        return file_id, relative, target.stat().st_size, digest

    def delete(self, record: StoredFile) -> None:
        self.path_of(record).unlink(missing_ok=True)
        self.delete_thumbnail(record.id)

    def exists(self, record: StoredFile) -> bool:
        return self.path_of(record).is_file()

    def read_bytes(self, record: StoredFile) -> bytes:
        return self.path_of(record).read_bytes()

    def fetch(self, record: StoredFile, directory: Path | None = None) -> LocalFile:
        path = self.path_of(record)
        if not path.is_file():
            raise FileNotFoundError(record.storage_path)
        return LocalFile(path)

    def temporary_path(self, record: StoredFile) -> Path:
        path = self.path_of(record)
        return path.with_name(f".{path.name}.{uuid.uuid4().hex}{PRZYROSTEK_TYMCZASOWY}")

    def replace_content(self, record: StoredFile, source: Path) -> None:
        os.replace(source, self.path_of(record))

    def _thumbnail_path(self, file_id: uuid.UUID) -> Path | None:
        return None if self.miniatury is None else self.miniatury / f"{file_id.hex}.jpg"

    def read_thumbnail(self, file_id: uuid.UUID) -> bytes | None:
        path = self._thumbnail_path(file_id)
        if path is None:
            return None
        try:
            return path.read_bytes()
        except FileNotFoundError:
            return None

    def write_thumbnail(self, file_id: uuid.UUID, data: bytes) -> None:
        path = self._thumbnail_path(file_id)
        if path is None:
            return
        path.parent.mkdir(parents=True, exist_ok=True)
        # Zapis przez plik tymczasowy i podmianę: równoległy odczyt nigdy nie zobaczy obciętego JPEG-a.
        temporary = path.with_name(f".{path.name}.{uuid.uuid4().hex}{PRZYROSTEK_TYMCZASOWY}")
        try:
            with temporary.open("wb") as handle:
                handle.write(data)
            os.replace(temporary, path)
        finally:
            temporary.unlink(missing_ok=True)

    def delete_thumbnail(self, file_id: uuid.UUID) -> None:
        path = self._thumbnail_path(file_id)
        if path is not None:
            path.unlink(missing_ok=True)

    def thumbnail_ids(self) -> list[str]:
        if self.miniatury is None or not self.miniatury.is_dir():
            return []
        return [path.stem for path in self.miniatury.glob("*.jpg")]

    def list_keys(self, prefix: str = "") -> Iterator[tuple[str, float]]:
        for path in self.root.rglob("*"):
            if path.name.endswith(PRZYROSTEK_TYMCZASOWY) or not path.is_file():
                continue
            key = path.relative_to(self.root).as_posix()
            try:
                if key.startswith(prefix):
                    yield key, path.stat().st_mtime
            except FileNotFoundError:
                continue

    def delete_key(self, key: str) -> None:
        (self.root / key).unlink(missing_ok=True)

    def put_object(self, key: str, source: Path) -> None:
        target = self.root / key
        target.parent.mkdir(parents=True, exist_ok=True)
        temporary = target.with_name(f".{target.name}.{uuid.uuid4().hex}{PRZYROSTEK_TYMCZASOWY}")
        try:
            shutil.copyfile(source, temporary)
            os.replace(temporary, target)
        finally:
            temporary.unlink(missing_ok=True)

    def get_object(self, key: str, target: Path) -> bool:
        source = self.root / key
        if not source.is_file():
            return False
        shutil.copyfile(source, target)
        return True


def create_storage(settings: Settings) -> FileStorage:
    """Magazyn plików wybrany konfiguracją ``DANACO_NEXUS_1_STORAGE_BACKEND`` (``disk`` albo ``s3``)."""
    if settings.storage_backend == "s3":
        from nexus.storage_s3 import create_s3_storage

        return create_s3_storage(settings)
    return DiskFileStorage(settings.files_dir, katalog_miniatur(settings.cache_dir))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
