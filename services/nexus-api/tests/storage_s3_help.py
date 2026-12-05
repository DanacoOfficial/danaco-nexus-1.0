# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/storage_s3_help.py
# Responsibility:   Implements storage_s3_help.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Klient S3 w pamięci do testów magazynu plików: te same wywołania co ``boto3.client("s3")``, bez sieci."""

from __future__ import annotations

import io
from collections.abc import Iterable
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
        self.metadane: dict[str, dict[str, str]] = {}
        self.odczytane: list[str] = []

    def upload_file(
        self,
        Filename: str,  # noqa: N803 - nazwy z API boto3
        Bucket: str,  # noqa: N803
        Key: str,  # noqa: N803
        ExtraArgs: dict[str, Any] | None = None,  # noqa: N803
    ) -> None:
        self.obiekty[Key] = (Path(Filename).read_bytes(), datetime.now(UTC))
        self.metadane[Key] = dict((ExtraArgs or {}).get("Metadata", {}))

    def download_file(self, Bucket: str, Key: str, Filename: str) -> None:  # noqa: N803
        if Key not in self.obiekty:
            raise _brak("GetObject")
        Path(Filename).write_bytes(self.obiekty[Key][0])

    def get_object(self, Bucket: str, Key: str) -> dict[str, Any]:  # noqa: N803
        if Key not in self.obiekty:
            raise _brak("GetObject")
        self.odczytane.append(Key)
        return {"Body": _Tresc(self.obiekty[Key][0])}

    def put_object(self, Bucket: str, Key: str, Body: bytes, **_: Any) -> None:  # noqa: N803
        self.obiekty[Key] = (Body, datetime.now(UTC))

    def head_object(self, Bucket: str, Key: str) -> dict[str, Any]:  # noqa: N803
        if Key not in self.obiekty:
            raise ClientError({"Error": {"Code": "404", "Message": "brak"}}, "HeadObject")
        return {"ContentLength": len(self.obiekty[Key][0]), "Metadata": self.metadane.get(Key, {})}

    def delete_object(self, Bucket: str, Key: str) -> None:  # noqa: N803
        self.obiekty.pop(Key, None)

    def get_paginator(self, operacja: str) -> KlientS3WPamieci:
        assert operacja == "list_objects_v2"
        return self

    def paginate(self, Bucket: str, Prefix: str) -> Iterable[dict[str, Any]]:  # noqa: N803
        return [
            {
                "Contents": [
                    {"Key": klucz, "LastModified": zmiana}
                    for klucz, (_, zmiana) in sorted(self.obiekty.items())
                    if klucz.startswith(Prefix)
                ]
            }
        ]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
