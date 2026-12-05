# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/speech_client.py
# Responsibility:   Implements speech_client.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Klient procesu mowy: te same operacje co ``VoiceEngine``, wykonywane w osobnym procesie (STT i TTS).

Proces API z ustawionym ``DANACO_NEXUS_1_SPEECH_SOCKET`` nie ładuje modeli rozpoznawania i syntezy mowy do
własnej pamięci; wysyła nagrania i teksty do ``nexus.process_speech``. Metody są synchroniczne, jak
w ``VoiceEngine`` — API wywołuje je w wątku (``asyncio.to_thread``).
"""

from __future__ import annotations

import time
from pathlib import Path
from typing import Any

import httpx

from nexus.config import Settings
from nexus.services_socket import klient_gniazda
from nexus.voice import Transcript, VoiceUnavailable

#: Ile sekund odpowiedź ``/config`` procesu mowy jest uznawana za aktualną (lista głosów rzadko się zmienia).
KONFIGURACJA_WAZNA_S = 30.0


class MowaZdalna:
    """Mowa wykonywana w procesie mowy, dostępnym przez gniazdo."""

    def __init__(self, settings: Settings) -> None:
        self._klient = klient_gniazda(settings.mowa_gniazdo, settings.mowa_limit_czasu_s)
        self._konfiguracja: dict[str, Any] = {}
        self._pobrana = 0.0

    def _config(self) -> dict[str, Any]:
        if time.monotonic() - self._pobrana > KONFIGURACJA_WAZNA_S or not self._konfiguracja:
            try:
                odpowiedz = self._klient.get("/config")
                odpowiedz.raise_for_status()
            except httpx.HTTPError as blad:
                raise VoiceUnavailable("Proces mowy jest niedostępny.") from blad
            self._konfiguracja = odpowiedz.json()
            self._pobrana = time.monotonic()
        return self._konfiguracja

    def stt_available(self) -> bool:
        try:
            return bool(self._config().get("stt_available"))
        except VoiceUnavailable:
            return False

    def voices(self) -> list[dict[str, str]]:
        try:
            return list(self._config().get("voices") or [])
        except VoiceUnavailable:
            return []

    def default_voice(self) -> str:
        try:
            return str(self._config().get("default_voice") or "")
        except VoiceUnavailable:
            return ""

    def warm_up(self) -> None:
        """Modele wczytuje proces mowy przy starcie, więc w API nie ma czego rozgrzewać."""

    def transcribe(self, audio: Path, language: str = "pl") -> Transcript:
        try:
            with audio.open("rb") as plik:
                odpowiedz = self._klient.post(
                    "/transcribe", files={"audio": (audio.name, plik)}, data={"language": language}
                )
        except httpx.HTTPError as blad:
            raise VoiceUnavailable("Proces mowy jest niedostępny.") from blad
        self._sprawdz(odpowiedz)
        dane = odpowiedz.json()
        return Transcript(
            text=str(dane["text"]), language=str(dane["language"]), duration=float(dane["duration"])
        )

    def speak(self, text: str, voice_id: str = "", speed: float = 1.0) -> tuple[bytes, str]:
        try:
            odpowiedz = self._klient.post("/speak", json={"text": text, "voice": voice_id, "speed": speed})
        except httpx.HTTPError as blad:
            raise VoiceUnavailable("Proces mowy jest niedostępny.") from blad
        self._sprawdz(odpowiedz)
        return odpowiedz.content, odpowiedz.headers.get("content-type", "audio/wav")

    @staticmethod
    def _sprawdz(odpowiedz: httpx.Response) -> None:
        """Odwzorowuje kody procesu mowy na wyjątki ``VoiceEngine``: 503 — brak modelu, 422 — błędne dane."""
        if odpowiedz.status_code == httpx.codes.SERVICE_UNAVAILABLE:
            raise VoiceUnavailable(str(odpowiedz.json().get("detail", "Mowa jest niedostępna.")))
        if odpowiedz.status_code == httpx.codes.UNPROCESSABLE_ENTITY:
            raise ValueError(str(odpowiedz.json().get("detail", "Nieprawidłowe dane.")))
        odpowiedz.raise_for_status()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
