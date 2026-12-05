# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_preview_files.py
# Responsibility:   Implements test_preview_files.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Nagłówki ramek dla podglądu plików w czacie."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient
from test_api import client, settings  # noqa: F401
from test_files import przygotuj, wyslij

from nexus.config import Settings

PDF = b"%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n"


@pytest.mark.parametrize(
    ("nazwa", "tresc", "mime"),
    [("umowa.pdf", PDF, "application/pdf"), ("notatka.txt", "Treść notatki".encode(), "text/plain")],
)
def test_podglad_inline_pozwala_na_ramke_tej_samej_domeny(
    client: TestClient, settings: Settings, nazwa: str, tresc: bytes, mime: str  # noqa: F811
) -> None:
    przygotuj(client, settings)
    identyfikator = wyslij(client, nazwa, tresc, mime)
    odpowiedz = client.get(f"/api/files/{identyfikator}/download?inline=1")
    assert odpowiedz.status_code == 200
    assert odpowiedz.headers["content-type"].startswith(mime)
    assert odpowiedz.headers["x-frame-options"] == "SAMEORIGIN"
    assert odpowiedz.headers["content-security-policy"] == "frame-ancestors 'self'"
    assert odpowiedz.content == tresc


@pytest.mark.parametrize(
    ("nazwa", "tresc", "mime"),
    [("umowa.pdf", PDF, "application/pdf"), ("notatka.txt", "Treść".encode(), "text/plain")],
)
def test_pobranie_bez_inline_zachowuje_zakaz_osadzania(
    client: TestClient, settings: Settings, nazwa: str, tresc: bytes, mime: str  # noqa: F811
) -> None:
    przygotuj(client, settings)
    identyfikator = wyslij(client, nazwa, tresc, mime)
    odpowiedz = client.get(f"/api/files/{identyfikator}/download")
    assert odpowiedz.headers["x-frame-options"] == "DENY"
    assert "frame-ancestors 'none'" in odpowiedz.headers["content-security-policy"]


def test_dokument_html_nie_wyswietla_sie_inline(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings)
    identyfikator = wyslij(client, "strona.html", b"<script>1</script>", "text/html")
    odpowiedz = client.get(f"/api/files/{identyfikator}/download?inline=1")
    assert odpowiedz.headers["x-frame-options"] == "DENY"
    assert odpowiedz.headers["content-type"].startswith("application/octet-stream")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
