# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/translator.py
# Responsibility:   Implements translator.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Moduł Tłumacz: tłumaczenie tekstu (od razu) i dokumentów z zachowaniem układu (zadanie w tle)."""

from __future__ import annotations

import asyncio
import re
import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field

from nexus.api.auth import require_session
from nexus.creative import translation as tlumaczenie
from nexus.creative.tasks import anuluj_zadanie, stan_zadania, start_tool_job
from nexus.creative.translation import LANGUAGES, STYLES, ClaudeTranslator, TranslationError
from nexus.payments import credits as kredyty

router = APIRouter(prefix="/api/translator", tags=["tlumacz"], dependencies=[Depends(require_session)])

MAX_TEXT_CHARS = 30_000
SINGLE_SEGMENT_CHARS = 5000


class TextRequest(BaseModel):
    text: str = Field(min_length=1, max_length=MAX_TEXT_CHARS)
    target: str = Field(min_length=2, max_length=8)
    source: str = Field("auto", max_length=8)
    style: str = Field("neutralny", max_length=20)
    glossary: str = Field("", max_length=4000)


class DocumentRequest(BaseModel):
    file_id: str
    target: str = Field(min_length=2, max_length=8)
    source: str = Field("auto", max_length=8)
    style: str = Field("neutralny", max_length=20)
    glossary: str = Field("", max_length=4000)


def split_text(text: str) -> list[str]:
    """Krótki tekst to jeden segment; długi – akapity z zachowanymi separatorami."""
    if len(text) <= SINGLE_SEGMENT_CHARS:
        return [text]
    return re.split(r"(\n\s*\n)", text)


def translator_for(request: Request, payload: TextRequest) -> ClaudeTranslator:
    """Tłumacz tekstu (w testach zastępowany atrapą)."""
    return ClaudeTranslator(
        request.app.state.settings, payload.target, payload.source, payload.style, payload.glossary
    )


@router.get("/languages")
async def languages() -> dict[str, Any]:
    """Obsługiwane języki i style tłumaczenia."""
    return {
        "languages": [{"code": code, "name": name} for code, name in LANGUAGES.items()],
        "styles": [{"id": key, "description": value} for key, value in STYLES.items()],
    }


@router.post("/text")
async def translate_text(payload: TextRequest, request: Request) -> dict[str, str]:
    """Tłumaczy tekst; zwraca tłumaczenie i wykryty język źródłowy.

    Tłumaczenie to praca modelu, więc kosztuje stawkę tłumaczenia (jak dokument), pobieraną po
    udanym tłumaczeniu; konto bez środków dostaje 402 przed wywołaniem modelu.
    """
    settings = request.app.state.settings
    owner = (await require_session(request)).owner_id
    try:
        await kredyty.sprawdz_przed_zleceniem(settings, owner)
    except kredyty.BrakKredytow as brak:
        raise HTTPException(
            status.HTTP_402_PAYMENT_REQUIRED, str(brak), headers=kredyty.NAGLOWEK_BRAKU_SRODKOW
        ) from brak
    try:
        translator = translator_for(request, payload)
        pieces = split_text(payload.text)
        translated = await asyncio.to_thread(translator, pieces)
    except TranslationError as error:
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, str(error)) from error
    koszt = kredyty.KOSZT_NARZEDZI["translate_document"]
    await kredyty.obciaz(
        settings, request.app.state.database, owner, koszt, uuid.uuid4(), opis="Tłumaczenie tekstu"
    )
    return {
        "translation": "".join(tlumaczenie.ANY_TAG.sub("", piece) for piece in translated),
        "source_language": translator.detected or (payload.source if payload.source != "auto" else ""),
    }


@router.post("/document", status_code=status.HTTP_202_ACCEPTED)
async def translate_document(payload: DocumentRequest, request: Request) -> dict[str, Any]:
    """Tłumaczy dokument (DOCX, PPTX, PDF, TXT, MD) z zachowaniem układu – zadanie w tle."""
    arguments = {
        "file_id": payload.file_id,
        "target_language": payload.target,
        "source_language": payload.source,
        "style": payload.style,
        "glossary": payload.glossary,
    }
    return await start_tool_job(request, "translate_document", arguments, [payload.file_id])


@router.get("/tasks/{job_id}")
async def job_status(job_id: str, request: Request) -> dict[str, Any]:
    """Stan zadania tłumaczenia dokumentu."""
    return await stan_zadania(request, job_id)


@router.delete("/tasks/{job_id}")
async def cancel_job(job_id: str, request: Request) -> dict[str, Any]:
    """Anuluje tłumaczenie dokumentu."""
    return await anuluj_zadanie(request, job_id)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
