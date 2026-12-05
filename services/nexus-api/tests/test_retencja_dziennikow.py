# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Retencja dzienników: dobowy dziennik serwera MCP i sprzątanie dzienników poczty."""

from __future__ import annotations

import logging
import os
import subprocess
import time
from datetime import date
from pathlib import Path

import pytest

from nexus.config import Settings
from nexus.kontrole import poczta_logi
from nexus.logging_setup import configure_logging


@pytest.fixture
def korzen_dziennika():
    """``configure_logging`` podmienia obsługę korzenia — po teście wraca stan sprzed niego."""
    korzen = logging.getLogger()
    obsluga, poziom = list(korzen.handlers), korzen.level
    yield
    for dodana in korzen.handlers:
        if dodana not in obsluga:
            dodana.close()
    korzen.handlers[:] = obsluga
    korzen.setLevel(poziom)


def test_dziennik_mcp_dobowy_z_retencja(tmp_path: Path, korzen_dziennika: None) -> None:
    """Każdy proces MCP dopisuje do pliku doby; pliki starsze niż okres przechowywania znikają."""
    stary = tmp_path / "mcp-2026-07-01.log"
    swiezy = tmp_path / "mcp-2026-09-20.log"
    inny = tmp_path / "api.log"
    for plik in (stary, swiezy, inny):
        plik.write_text("wpis\n", encoding="utf-8")
    teraz = time.time()
    os.utime(stary, (teraz - 40 * 86_400, teraz - 40 * 86_400))
    os.utime(inny, (teraz - 40 * 86_400, teraz - 40 * 86_400))
    os.utime(swiezy, (teraz - 5 * 86_400, teraz - 5 * 86_400))

    configure_logging(tmp_path, "mcp", logging.WARNING, console=False, rotate=False, dni=30)
    logging.getLogger("nexus.test.mcp").warning("Błąd narzędzia")

    dzisiejszy = tmp_path / f"mcp-{date.today().isoformat()}.log"
    assert "Błąd narzędzia" in dzisiejszy.read_text(encoding="utf-8")
    assert not stary.exists(), "plik starszy niż 30 dni miał zniknąć"
    assert swiezy.exists() and inny.exists(), "sprząta tylko własne pliki w okresie przechowywania"
    assert not (tmp_path / "mcp.log").exists()


def test_serwer_mcp_pisze_dziennik_dobowy() -> None:
    """Serwer MCP (proces na zadanie) nie rotuje wspólnego pliku — pisze plik doby z retencją."""
    import inspect

    from nexus import mcp_server

    zrodlo = inspect.getsource(mcp_server.main)
    assert "dni=settings.logi_mcp_dni" in zrodlo and "rotate=False" in zrodlo
    assert Settings().logi_mcp_dni == 30


def test_kontrola_sprzatania_dziennikow_poczty(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    ustawienia = Settings()
    monkeypatch.setattr(poczta_logi, "KATALOG_LOGOW", tmp_path / "brak")
    assert poczta_logi.check_poczta_logi(ustawienia).detail == "serwera poczty nie ma na tym komputerze"

    monkeypatch.setattr(poczta_logi, "KATALOG_LOGOW", tmp_path)
    monkeypatch.setattr(poczta_logi.shutil, "which", lambda _nazwa: "/usr/bin/systemctl")
    stan = {"wynik": "inactive"}

    def systemctl(argumenty: list[str], **_opcje: object) -> subprocess.CompletedProcess[str]:
        assert argumenty[1:] == ["is-active", poczta_logi.TIMER]
        return subprocess.CompletedProcess(argumenty, 3, stdout=f"{stan['wynik']}\n", stderr="")

    monkeypatch.setattr(poczta_logi.subprocess, "run", systemctl)
    wynik = poczta_logi.check_poczta_logi(ustawienia)
    assert wynik.ok and wynik.ostrzezenie and "instaluj.sh" in wynik.detail

    stan["wynik"] = "active"
    wynik = poczta_logi.check_poczta_logi(ustawienia)
    assert wynik.ok and not wynik.ostrzezenie
