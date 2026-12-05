# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/storage_s3.py
# Responsibility:   Implements storage_s3.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Magazyn plików w usłudze zgodnej z S3: obiekty pod tymi samymi kluczami co ścieżki na dysku."""

from __future__ import annotations

import hashlib
import shutil
import tempfile
import uuid
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import TYPE_CHECKING, Any, BinaryIO, TypeVar

from nexus.db import StoredFile
from nexus.storage import (
    CHUNK,
    PREFIKS_MINIATUR,
    LocalFile,
    StorageError,
    new_location_key,
    sha256_of_path,
)

if TYPE_CHECKING:
    from nexus.config import Settings

_BRAK_OBIEKTU = frozenset({"404", "NoSuchKey", "NotFound"})
METADANA_SHA256 = "sha256"
_Wynik = TypeVar("_Wynik")


def read_credentials(path: Path) -> tuple[str, str]:
    """Para (identyfikator klucza, sekret) z pliku ``ACCESS_KEY_ID=…`` / ``SECRET_ACCESS_KEY=…`` (0600)."""
    try:
        tekst = path.read_text(encoding="utf-8")
    except OSError as blad:
        raise StorageError(f"Nie można odczytać poświadczeń magazynu S3 z pliku {path}: {blad}") from blad
    wartosci: dict[str, str] = {}
    for linia in tekst.splitlines():
        nazwa, rozdzielnik, wartosc = linia.partition("=")
        if rozdzielnik and not linia.lstrip().startswith("#"):
            wartosci[nazwa.strip()] = wartosc.strip().strip("\"'")
    try:
        return wartosci["ACCESS_KEY_ID"], wartosci["SECRET_ACCESS_KEY"]
    except KeyError as blad:
        raise StorageError(f"Plik poświadczeń {path} nie zawiera pola {blad.args[0]}.") from blad


class S3FileStorage:
    """Pliki w jednym kubełku; klucz obiektu to ``<prefiks><storage_path>``, miniatury pod ``miniatury/``.

    Treść trafia najpierw do pliku w katalogu tymczasowym (liczy się rozmiar i SHA-256), dopiero potem
    do kubełka; pobranie do ścieżki lokalnej wykonuje ``fetch``.
    """

    def __init__(self, client: Any, bucket: str, prefix: str, spool_dir: Path) -> None:
        self._client = client
        self._bucket = bucket
        self._prefix = prefix
        self._spool = spool_dir
        self._spool.mkdir(parents=True, exist_ok=True)

    def _key(self, relative: str) -> str:
        return f"{self._prefix}{relative}"

    def _thumbnail_key(self, file_id: uuid.UUID) -> str:
        return self._key(f"{PREFIKS_MINIATUR}/{file_id.hex}.jpg")

    @staticmethod
    def _code(blad: Exception) -> str:
        return str(getattr(blad, "response", {}).get("Error", {}).get("Code", ""))

    def _call(self, operation: Callable[[], _Wynik], key: str) -> _Wynik:
        """Wywołanie klienta: brak obiektu to ``FileNotFoundError``, reszta błędów to ``StorageError``."""
        from botocore.exceptions import BotoCoreError, ClientError

        try:
            return operation()
        except ClientError as blad:
            if self._code(blad) in _BRAK_OBIEKTU:
                raise FileNotFoundError(key) from blad
            raise StorageError(f"Magazyn S3: operacja na obiekcie {key} nie powiodła się: {blad}") from blad
        except BotoCoreError as blad:
            raise StorageError(f"Magazyn S3 jest niedostępny: {blad}") from blad

    def _upload(self, source: Path, relative: str, metadata: dict[str, str] | None = None) -> None:
        key = self._key(relative)
        if metadata:
            extra = {"Metadata": metadata}
            self._call(
                lambda: self._client.upload_file(str(source), self._bucket, key, ExtraArgs=extra), key
            )
        else:
            self._call(lambda: self._client.upload_file(str(source), self._bucket, key), key)

    def save_stream(self, stream: BinaryIO, name: str, limit_bytes: int) -> tuple[uuid.UUID, str, int, str]:
        file_id = uuid.uuid4()
        relative = new_location_key(file_id, name)
        digest = hashlib.sha256()
        size = 0
        spool = self._spool / f"{file_id.hex}.tmp"
        try:
            with spool.open("wb") as output:
                while chunk := stream.read(CHUNK):
                    size += len(chunk)
                    if size > limit_bytes:
                        raise ValueError(f"Plik przekracza limit {limit_bytes // CHUNK} MB.")
                    digest.update(chunk)
                    output.write(chunk)
            self._upload(spool, relative)
        finally:
            spool.unlink(missing_ok=True)
        return file_id, relative, size, digest.hexdigest()

    def import_file(self, source: Path, name: str) -> tuple[uuid.UUID, str, int, str]:
        file_id = uuid.uuid4()
        relative = new_location_key(file_id, name)
        digest = sha256_of_path(source)
        size = source.stat().st_size
        self._upload(source, relative)
        source.unlink(missing_ok=True)
        return file_id, relative, size, digest

    def delete(self, record: StoredFile) -> None:
        key = self._key(record.storage_path)
        self._call(lambda: self._client.delete_object(Bucket=self._bucket, Key=key), key)
        self.delete_thumbnail(record.id)

    def exists(self, record: StoredFile) -> bool:
        key = self._key(record.storage_path)
        try:
            self._call(lambda: self._client.head_object(Bucket=self._bucket, Key=key), key)
        except FileNotFoundError:
            return False
        return True

    def read_bytes(self, record: StoredFile) -> bytes:
        key = self._key(record.storage_path)
        return self._call(
            lambda: self._client.get_object(Bucket=self._bucket, Key=key)["Body"].read(), key
        )

    def fetch(self, record: StoredFile, directory: Path | None = None) -> LocalFile:
        key = self._key(record.storage_path)
        katalog = Path(tempfile.mkdtemp(prefix="pobrany_", dir=directory or self._spool))
        cel = katalog / Path(record.storage_path).name

        def zwolnij() -> None:
            shutil.rmtree(katalog, ignore_errors=True)

        try:
            self._call(lambda: self._client.download_file(self._bucket, key, str(cel)), key)
        except BaseException:
            zwolnij()
            raise
        return LocalFile(cel, zwolnij)

    def temporary_path(self, record: StoredFile) -> Path:
        return self._spool / f"{uuid.uuid4().hex}.tmp"

    def replace_content(self, record: StoredFile, source: Path) -> None:
        try:
            self._upload(source, record.storage_path)
        finally:
            source.unlink(missing_ok=True)

    def read_thumbnail(self, file_id: uuid.UUID) -> bytes | None:
        key = self._thumbnail_key(file_id)
        try:
            return self._call(
                lambda: self._client.get_object(Bucket=self._bucket, Key=key)["Body"].read(), key
            )
        except FileNotFoundError:
            return None

    def write_thumbnail(self, file_id: uuid.UUID, data: bytes) -> None:
        key = self._thumbnail_key(file_id)
        self._call(
            lambda: self._client.put_object(
                Bucket=self._bucket, Key=key, Body=data, ContentType="image/jpeg"
            ),
            key,
        )

    def delete_thumbnail(self, file_id: uuid.UUID) -> None:
        key = self._thumbnail_key(file_id)
        self._call(lambda: self._client.delete_object(Bucket=self._bucket, Key=key), key)

    def _list(self, prefix: str) -> Iterator[dict[str, Any]]:
        """Obiekty pod przedrostkiem, strona po stronie: duży kubełek nie ładuje się do pamięci naraz."""
        paginator = self._client.get_paginator("list_objects_v2")
        strony = iter(paginator.paginate(Bucket=self._bucket, Prefix=prefix))
        while (strona := self._call(lambda: next(strony, None), prefix)) is not None:
            yield from strona.get("Contents", [])

    def thumbnail_ids(self) -> list[str]:
        prefix = self._key(f"{PREFIKS_MINIATUR}/")
        return [Path(obiekt["Key"]).stem for obiekt in self._list(prefix) if obiekt["Key"].endswith(".jpg")]

    def list_keys(self, prefix: str = "") -> Iterator[tuple[str, float]]:
        for obiekt in self._list(self._key(prefix)):
            yield obiekt["Key"].removeprefix(self._prefix), obiekt["LastModified"].timestamp()

    def delete_key(self, key: str) -> None:
        pelny = self._key(key)
        self._call(lambda: self._client.delete_object(Bucket=self._bucket, Key=pelny), pelny)

    def put_object(self, key: str, source: Path) -> None:
        self._upload(source, key)

    def get_object(self, key: str, target: Path) -> bool:
        pelny = self._key(key)
        try:
            self._call(lambda: self._client.download_file(self._bucket, pelny, str(target)), pelny)
        except FileNotFoundError:
            return False
        return True

    def sha256_of_key(self, relative: str) -> str:
        """SHA-256 obiektu odczytanego z kubełka (weryfikacja migracji)."""
        key = self._key(relative)
        digest = hashlib.sha256()

        def policz() -> None:
            tresc = self._client.get_object(Bucket=self._bucket, Key=key)["Body"]
            for kawalek in tresc.iter_chunks(CHUNK):
                digest.update(kawalek)

        self._call(policz, key)
        return digest.hexdigest()

    def put_key(self, relative: str, source: Path, sha256: str | None = None) -> None:
        """Wysyła plik lokalny pod podanym kluczem, bez usuwania źródła (migracja z dysku).

        Podana suma trafia do metadanych obiektu (``METADANA_SHA256``), więc wznowiona migracja
        nie musi pobierać obiektu ponownie.
        """
        self._upload(source, relative, {METADANA_SHA256: sha256} if sha256 else None)

    def sha256_z_metadanych(self, relative: str) -> str | None:
        """Suma SHA-256 zapisana w metadanych obiektu; ``None``, gdy obiekt jej nie niesie."""
        key = self._key(relative)
        odpowiedz = self._call(lambda: self._client.head_object(Bucket=self._bucket, Key=key), key)
        return (odpowiedz.get("Metadata") or {}).get(METADANA_SHA256)


def create_s3_storage(settings: Settings) -> S3FileStorage:
    """Klient S3 z ustawień ``DANACO_NEXUS_1_S3_*``; poświadczenia wyłącznie z pliku sekretów."""
    import boto3
    from botocore.config import Config

    if not settings.s3_bucket or settings.s3_credentials_file is None:
        raise StorageError("Magazyn S3 wymaga DANACO_NEXUS_1_S3_BUCKET i DANACO_NEXUS_1_S3_CREDENTIALS_FILE.")
    klucz, sekret = read_credentials(settings.s3_credentials_file)
    klient = boto3.client(
        "s3",
        endpoint_url=settings.s3_endpoint_url or None,
        region_name=settings.s3_region,
        aws_access_key_id=klucz,
        aws_secret_access_key=sekret,
        config=Config(
            signature_version="s3v4",
            s3={"addressing_style": "path" if settings.s3_path_style else "virtual"},
            retries={"max_attempts": 5, "mode": "standard"},
            connect_timeout=settings.s3_connect_timeout_s,
            read_timeout=settings.s3_read_timeout_s,
        ),
    )
    prefix = settings.s3_prefix.strip("/")
    return S3FileStorage(
        klient, settings.s3_bucket, f"{prefix}/" if prefix else "", settings.cache_dir / "magazyn-s3"
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
