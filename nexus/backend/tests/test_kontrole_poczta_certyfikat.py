# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Kontrola „certyfikat poczty”: timer danaco-mail-cert musi działać tam, gdzie jest serwer poczty."""

from __future__ import annotations

import subprocess
from pathlib import Path

import pytest

from nexus.config import Settings
from nexus.kontrole import poczta_certyfikat


def _systemctl(monkeypatch: pytest.MonkeyPatch, stan: str) -> list[list[str]]:
    wywolania: list[list[str]] = []

    def run(argumenty: list[str], **_: object) -> subprocess.CompletedProcess[str]:
        wywolania.append(argumenty)
        return subprocess.CompletedProcess(
            argumenty, 0 if stan == "active" else 3, stdout=f"{stan}\n", stderr=""
        )

    monkeypatch.setattr(poczta_certyfikat.shutil, "which", lambda nazwa: "/usr/bin/systemctl")
    monkeypatch.setattr(poczta_certyfikat.subprocess, "run", run)
    return wywolania


def test_brak_timera_przy_serwerze_poczty_to_blad(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """Stan z 03.10.2026: timera nie zainstalowano, kopia certyfikatu tylko z .path."""
    wywolania = _systemctl(monkeypatch, "inactive")
    wynik = poczta_certyfikat.check_poczta_certyfikat(Settings(), katalog=tmp_path)
    assert wywolania == [["/usr/bin/systemctl", "is-active", "danaco-mail-cert.timer"]]
    assert not wynik.ok and "deploy/poczta/instaluj.sh" in wynik.detail


def test_aktywny_timer(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    _systemctl(monkeypatch, "active")
    assert poczta_certyfikat.check_poczta_certyfikat(Settings(), katalog=tmp_path).ok


def test_bez_serwera_poczty_nie_dotyczy(tmp_path: Path) -> None:
    wynik = poczta_certyfikat.check_poczta_certyfikat(Settings(), katalog=tmp_path / "brak")
    assert wynik.ok and "nie ma" in wynik.detail
