# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/indexer_client.py
# Responsibility:   Implements indexer_client.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Klient procesu indeksującego: operacje ``KnowledgeBase`` wykonywane w osobnym procesie.

Proces, który ma ustawione ``DANACO_NEXUS_1_INDEXER_SOCKET``, nie wczytuje modelu osadzeń ani nie łączy się
z Qdrantem — przekazuje żądania do ``nexus.process_indexing``. Metody są synchroniczne, jak w
``KnowledgeBase``.
"""

from __future__ import annotations

import uuid
from typing import Any

import httpx

from nexus.config import Settings
from nexus.services_socket import klient_gniazda


class BladIndeksera(RuntimeError):
    """Proces indeksujący jest niedostępny albo odrzucił żądanie."""


class ZdalnaBazaWiedzy:
    """Baza wiedzy dostępna przez gniazdo procesu indeksującego."""

    def __init__(self, settings: Settings) -> None:
        self._klient = klient_gniazda(settings.indexer_gniazdo, settings.indexer_limit_czasu_s)

    def _wyslij(self, sciezka: str, tresc: dict[str, Any]) -> Any:
        try:
            odpowiedz = self._klient.post(sciezka, json=tresc)
            odpowiedz.raise_for_status()
        except httpx.HTTPError as blad:
            raise BladIndeksera(f"Proces indeksujący nie wykonał operacji {sciezka}: {blad}") from blad
        return odpowiedz.json()

    def index(
        self,
        file_id: uuid.UUID,
        name: str,
        conversation_id: uuid.UUID | None,
        pages: list[tuple[int | None, str]],
        *,
        owner_id: uuid.UUID,
    ) -> int:
        wynik = self._wyslij(
            "/indeksuj",
            {
                "file_id": str(file_id),
                "name": name,
                "conversation_id": str(conversation_id) if conversation_id else None,
                "pages": [[strona, tekst] for strona, tekst in pages],
                "owner_id": str(owner_id),
            },
        )
        return int(wynik["fragmenty"])

    def usun_konto(self, owner_id: uuid.UUID) -> None:
        self._wyslij("/usun-konto", {"owner_id": str(owner_id)})

    def delete(self, file_id: uuid.UUID) -> None:
        self._wyslij("/usun", {"file_id": str(file_id)})

    def file_ids(self) -> set[str]:
        return set(self._wyslij("/identyfikatory", {})["file_ids"])

    def search(
        self,
        query: str,
        limit: int = 8,
        file_ids: list[str] | None = None,
        *,
        owner_id: uuid.UUID,
    ) -> list[dict[str, Any]]:
        wynik = self._wyslij(
            "/szukaj",
            {"query": query, "limit": limit, "file_ids": file_ids, "owner_id": str(owner_id)},
        )
        return list(wynik["wyniki"])

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
