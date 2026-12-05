# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/model_short.py
# Responsibility:   Implements model_short.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Jednorazowe pytanie do modelu, bez narzędzi i bez zapisu sesji (Claude Code CLI).

Używa tego przybornik zaznaczenia w rozszerzeniu przeglądarki: krótka akcja na
zaznaczonym tekście ma wrócić od razu i nie zostawiać śladu w historii rozmów.

Model dostaje wyłącznie tekst: nie ma narzędzi, sieci, powłoki ani dostępu do plików,
a sesja CLI nie jest zapisywana. Program, instrukcja, model i argumenty pochodzą z miejsca Code CLI
``nexus/quick-question`` (``nexus.code_cli_profile``). Treść od gościa jest zawsze opisana jako dane,
nigdy jako polecenie. Uruchamianie procesu można podmienić w testach.
"""

from __future__ import annotations

import json
import logging
import subprocess
from collections.abc import Callable
from pathlib import Path
from typing import Any

from nexus.code_cli_profile import ProfileCommand, ProfileError, environment, profile_command
from nexus.config import Settings

logger = logging.getLogger(__name__)

Uruchamiacz = Callable[[list[str], dict[str, str], Path], str]

LIMIT_ODPOWIEDZI = 4000


class BladModelu(RuntimeError):
    """Model nie odpowiedział albo zgłosił błąd."""


def _domyslny_uruchamiacz(limit_s: int) -> Uruchamiacz:
    def uruchom(polecenie: list[str], srodowisko: dict[str, str], katalog: Path) -> str:
        try:
            zakonczone = subprocess.run(
                polecenie,
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                env=srodowisko,
                cwd=katalog,
                timeout=limit_s,
                check=False,
            )
        except subprocess.TimeoutExpired as error:
            raise BladModelu(f"Model nie odpowiedział w ciągu {limit_s} s.") from error
        except OSError as error:
            # Treść błędu systemowego (ścieżki, nazwy
            # programów) zostaje w dzienniku, a na zewnątrz idzie samo stwierdzenie faktu.
            logger.warning("Nie można uruchomić Claude Code CLI w pokazie: %s", error)
            raise BladModelu("Model pokazu jest w tej chwili niedostępny.") from error
        if zakonczone.returncode != 0 and not zakonczone.stdout.strip():
            logger.warning(
                "Claude Code CLI w pokazie zakończył się błędem: %s", zakonczone.stderr.strip()[-300:]
            )
            raise BladModelu("Model pokazu nie odpowiedział.")
        return zakonczone.stdout

    return uruchom


def odczytaj_odpowiedz(stdout: str) -> str:
    """Tekst odpowiedzi z wyniku ``claude -p --output-format json``."""
    try:
        koperta: Any = json.loads(stdout.strip().splitlines()[-1] if stdout.strip() else "")
    except (json.JSONDecodeError, IndexError) as error:
        raise BladModelu("Model zwrócił nieprawidłową odpowiedź.") from error
    if not isinstance(koperta, dict):
        raise BladModelu("Model zwrócił nieprawidłową odpowiedź.")
    if koperta.get("is_error"):
        logger.warning("Model zgłosił błąd: %s", str(koperta.get("result", ""))[:300])
        raise BladModelu("Model zgłosił błąd.")
    tekst = str(koperta.get("result", "")).strip()
    if not tekst:
        raise BladModelu("Model zwrócił pustą odpowiedź.")
    return tekst[:LIMIT_ODPOWIEDZI]


def odczytaj_zuzycie(stdout: str) -> dict[str, Any]:
    """Zużycie modelu (``usage``) z wyniku ``claude -p --output-format json``; pusty, gdy go brak."""
    try:
        koperta: Any = json.loads(stdout.strip().splitlines()[-1] if stdout.strip() else "")
    except (json.JSONDecodeError, IndexError):
        return {}
    uzycie = koperta.get("usage") if isinstance(koperta, dict) else None
    return uzycie if isinstance(uzycie, dict) else {}


def polecenie_cli(polecenie: ProfileCommand, pytanie: str) -> list[str]:
    """Wywołanie CLI z profilu; ``--`` odcina pytanie od opcji (tekst od myślnika nie jest flagą)."""
    return polecenie.command("--", pytanie)


def zapytaj(settings: Settings, pytanie: str, katalog: Path, uruchamiacz: Uruchamiacz | None = None) -> str:
    """Zadaje modelowi jedno pytanie i zwraca tekst odpowiedzi."""
    return zapytaj_ze_zuzyciem(settings, pytanie, katalog, uruchamiacz)[0]


def zapytaj_ze_zuzyciem(
    settings: Settings, pytanie: str, katalog: Path, uruchamiacz: Uruchamiacz | None = None
) -> tuple[str, dict[str, Any]]:
    """Jak ``zapytaj``, razem ze zużyciem żetonów (do rozliczenia kredytami)."""
    try:
        polecenie = profile_command(settings, settings.code_cli_miejsce_szybkie_pytanie)
    except ProfileError as error:
        # Przyczyna jest już w dzienniku; na zewnątrz idzie samo stwierdzenie faktu.
        raise BladModelu("Model pokazu jest w tej chwili niedostępny.") from error
    katalog.mkdir(parents=True, exist_ok=True)
    biegacz = uruchamiacz or _domyslny_uruchamiacz(settings.tworczy_translate_timeout_s)
    stdout = biegacz(polecenie_cli(polecenie, pytanie), environment(settings, katalog), katalog)
    return odczytaj_odpowiedz(stdout), odczytaj_zuzycie(stdout)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
