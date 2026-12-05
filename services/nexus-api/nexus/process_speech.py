# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/process_speech.py
# Responsibility:   Implements process_speech.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Proces mowy: rozpoznawanie (faster-whisper) i synteza (Piper, Google) poza procesem API.

Modele mowy zajmują pamięć i liczą na procesorze, więc w procesie API konkurowałyby z obsługą strumieni.
Proces nasłuchuje na gnieździe uniksowym ``DANACO_NEXUS_1_SPEECH_SOCKET``; API łączy się z nim klientem
``nexus.speech_client``. Modele wczytuje przy starcie, żeby pierwsza rozmowa nie czekała.
"""

from __future__ import annotations

import asyncio
import logging
import tempfile
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import FastAPI, File, Form, HTTPException, UploadFile, status
from fastapi.responses import Response
from pydantic import BaseModel, Field

from nexus import metrics as metryki
from nexus import slady
from nexus.config import Settings, get_settings
from nexus.logging_setup import configure_logging
from nexus.services_socket import uruchom_na_gniazdie
from nexus.voice import VoiceEngine, VoiceUnavailable

logger = logging.getLogger("nexus.mowa")

MAX_AUDIO_BYTES = 25 * 1024 * 1024
MAX_SPEAK_CHARS = 1200
CHUNK = 1024 * 1024


class SpeakRequest(BaseModel):
    text: str = Field(min_length=1, max_length=MAX_SPEAK_CHARS)
    voice: str = Field("", max_length=80)
    speed: float = Field(1.0, ge=0.5, le=2.0)


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or get_settings()
    mowa = VoiceEngine(settings)

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        asyncio.get_running_loop().run_in_executor(None, mowa.warm_up)
        yield

    app = FastAPI(title="Proces mowy Danaco Nexus", lifespan=lifespan, docs_url=None, openapi_url=None)

    @app.get("/readiness")
    async def gotowosc() -> dict[str, bool]:
        return {"gotowe": True}

    @app.get("/config")
    async def config() -> dict[str, Any]:
        return {
            "stt_available": mowa.stt_available(),
            "voices": mowa.voices(),
            "default_voice": mowa.default_voice(),
        }

    @app.post("/transcribe")
    async def transcribe(audio: UploadFile = File(...), language: str = Form("pl")) -> dict[str, Any]:
        suffix = Path(audio.filename or "nagranie.webm").suffix[:8] or ".webm"
        settings.work_dir.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(suffix=suffix, dir=settings.work_dir) as handle:
            size = 0
            while chunk := await audio.read(CHUNK):
                size += len(chunk)
                if size > MAX_AUDIO_BYTES:
                    raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "Nagranie jest za długie.")
                handle.write(chunk)
            handle.flush()
            try:
                wynik = await asyncio.to_thread(mowa.transcribe, Path(handle.name), language)
            except VoiceUnavailable as error:
                raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(error)) from error
            except Exception:  # noqa: BLE001 - zbyt krótkie albo uszkodzone nagranie to „brak mowy”
                logger.warning("Nie udało się odczytać nagrania (%d B)", size, exc_info=True)
                return {"text": "", "language": language, "duration": 0.0}
        return {"text": wynik.text, "language": wynik.language, "duration": wynik.duration}

    @app.post("/speak")
    async def speak(payload: SpeakRequest) -> Response:
        try:
            dzwiek, typ = await asyncio.to_thread(mowa.speak, payload.text, payload.voice, payload.speed)
        except VoiceUnavailable as error:
            raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(error)) from error
        except ValueError as error:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(error)) from error
        return Response(dzwiek, media_type=typ, headers={"Cache-Control": "no-store"})

    return app


def main() -> None:
    settings = get_settings()
    configure_logging(settings.logi_dir, "mowa", json_format=settings.dziennik_json)
    slady.skonfiguruj(settings, "mowa")
    metryki.uruchom_serwer(settings, "mowa")
    uruchom_na_gniazdie(create_app(settings), settings.mowa_gniazdo, "mowy")


if __name__ == "__main__":
    main()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
