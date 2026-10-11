"""Klient S3 w pamięci do testów magazynu plików: te same wywołania co ``boto3.client("s3")``, bez sieci."""

from __future__ import annotations

import io
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from botocore.exceptions import ClientError


def _brak(operacja: str) -> ClientError:
    return ClientError({"Error": {"Code": "NoSuchKey", "Message": "brak"}}, operacja)


class _Tresc(io.BytesIO):
    def iter_chunks(self, rozmiar: int) -> Any:
        while kawalek := self.read(rozmiar):
            yield kawalek


class KlientS3WPamieci:
    """Obiekty w słowniku ``klucz → (bajty, czas zmiany)``; kubełek jest jeden."""

    def __init__(self) -> None:
        self.obiekty: dict[str, tuple[bytes, datetime]] = {}

    def upload_file(self, Filename: str, Bucket: str, Key: str) -> None:  # noqa: N803 - nazwy z API boto3
        self.obiekty[Key] = (Path(Filename).read_bytes(), datetime.now(UTC))

    def download_file(self, Bucket: str, Key: str, Filename: str) -> None:  # noqa: N803
        if Key not in self.obiekty:
            raise _brak("GetObject")
        Path(Filename).write_bytes(self.obiekty[Key][0])

    def get_object(self, Bucket: str, Key: str) -> dict[str, Any]:  # noqa: N803
        if Key not in self.obiekty:
            raise _brak("GetObject")
        return {"Body": _Tresc(self.obiekty[Key][0])}

    def put_object(self, Bucket: str, Key: str, Body: bytes, **_: Any) -> None:  # noqa: N803
        self.obiekty[Key] = (Body, datetime.now(UTC))

    def head_object(self, Bucket: str, Key: str) -> dict[str, Any]:  # noqa: N803
        if Key not in self.obiekty:
            raise ClientError({"Error": {"Code": "404", "Message": "brak"}}, "HeadObject")
        return {"ContentLength": len(self.obiekty[Key][0])}

    def delete_object(self, Bucket: str, Key: str) -> None:  # noqa: N803
        self.obiekty.pop(Key, None)

    def get_paginator(self, operacja: str) -> KlientS3WPamieci:
        assert operacja == "list_objects_v2"
        return self

    def paginate(self, Bucket: str, Prefix: str) -> list[dict[str, Any]]:  # noqa: N803
        return [
            {
                "Contents": [
                    {"Key": klucz, "LastModified": zmiana}
                    for klucz, (_, zmiana) in sorted(self.obiekty.items())
                    if klucz.startswith(Prefix)
                ]
            }
        ]
