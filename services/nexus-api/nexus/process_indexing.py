# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/process_indexing.py
# Responsibility:   Implements process_indexing.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Proces indeksujący: osadzenia (fastembed) i operacje Qdrant bazy wiedzy poza innymi procesami.

Model osadzeń ładuje się do pamięci każdego procesu, który indeksuje albo szuka (API, serwery
narzędzi MCP, polecenia administracyjne). Ten proces trzyma go raz i obsługuje żądania innych przez
gniazdo uniksowe ``DANACO_NEXUS_1_INDEXER_SOCKET`` (klient: ``nexus.indexer_client``).
"""

from __future__ import annotations

import logging
import threading
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from pydantic import BaseModel, Field

from nexus import metrics as metryki
from nexus import slady
from nexus.config import Settings, get_settings
from nexus.knowledge import KnowledgeBase
from nexus.logging_setup import configure_logging
from nexus.services_socket import uruchom_na_gniazdie

logger = logging.getLogger("nexus.indexer")


class IndeksujZadanie(BaseModel):
    file_id: uuid.UUID
    name: str
    conversation_id: uuid.UUID | None = None
    pages: list[tuple[int | None, str]]
    owner_id: uuid.UUID


class UsunZadanie(BaseModel):
    file_id: uuid.UUID


class UsunKontoZadanie(BaseModel):
    owner_id: uuid.UUID


class SzukajZadanie(BaseModel):
    query: str = Field(min_length=1)
    limit: int = Field(8, ge=1, le=30)
    file_ids: list[str] | None = None
    owner_id: uuid.UUID


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    baza = KnowledgeBase(
        settings.qdrant_url,
        settings.qdrant_collection,
        settings.embedding_model,
        settings.cache_dir / "fastembed",
    )
    # Osadzenia liczy jeden model; równoległe żądania czekają na siebie zamiast mnożyć zużycie pamięci.
    blokada = threading.Lock()

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        baza.warm_up()
        yield

    app = FastAPI(title="Proces indeksujący Danaco Nexus", lifespan=lifespan, docs_url=None, openapi_url=None)

    @app.get("/readiness")
    def gotowosc() -> dict[str, bool]:
        return {"gotowe": True}

    @app.post("/indeksuj")
    def indeksuj(zadanie: IndeksujZadanie) -> dict[str, int]:
        with blokada:
            fragmenty = baza.index(
                zadanie.file_id,
                zadanie.name,
                zadanie.conversation_id,
                list(zadanie.pages),
                owner_id=zadanie.owner_id,
            )
        return {"fragmenty": fragmenty}

    @app.post("/delete")
    def usun(zadanie: UsunZadanie) -> dict[str, bool]:
        baza.delete(zadanie.file_id)
        return {"ok": True}

    @app.post("/delete-account")
    def usun_konto(zadanie: UsunKontoZadanie) -> dict[str, bool]:
        baza.usun_konto(zadanie.owner_id)
        return {"ok": True}

    @app.post("/identifiers")
    def identyfikatory() -> dict[str, list[str]]:
        return {"file_ids": sorted(baza.file_ids())}

    @app.post("/search")
    def szukaj(zadanie: SzukajZadanie) -> dict[str, list[dict[str, object]]]:
        with blokada:
            wyniki = baza.search(
                zadanie.query, zadanie.limit, zadanie.file_ids, owner_id=zadanie.owner_id
            )
        return {"wyniki": wyniki}

    return app


def main() -> None:
    settings = get_settings()
    configure_logging(settings.logi_dir, "indexer", json_format=settings.dziennik_json)
    slady.skonfiguruj(settings, "indexer")
    metryki.uruchom_serwer(settings, "indexer")
    uruchom_na_gniazdie(create_app(settings), settings.indexer_gniazdo, "indeksującego")


if __name__ == "__main__":
    main()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
