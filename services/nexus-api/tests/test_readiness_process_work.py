# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_readiness_process_work.py
# Responsibility:   Implements test_readiness_process_work.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Gotowość procesu roboczego: brak programu wołanego przez narzędzia zatrzymuje start (albo tylko
ostrzega)."""

from __future__ import annotations

import pytest

from nexus import doctor
from nexus.checks import Check
from nexus.config import Settings
from nexus.db import Database
from nexus.worker import Worker


def _worker(**ustawienia: object) -> Worker:
    settings = Settings(database_url="sqlite+aiosqlite:///:memory:", **ustawienia)
    return Worker(settings, Database(settings.database_url))


def test_brak_programu_narzedzi_zatrzymuje_start(monkeypatch: pytest.MonkeyPatch) -> None:
    brak = Check("programy narzędzi", False, "poza ścieżką: x")
    monkeypatch.setattr(doctor, "check_programy_narzedzi", lambda: brak)
    with pytest.raises(RuntimeError, match="nie jest gotowy: poza ścieżką: x"):
        _worker(worker_wymaga_programow=True)._sprawdz_programy_narzedzi()


def test_wylaczony_wymog_tylko_zapisuje_blad(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    brak = Check("programy narzędzi", False, "poza ścieżką: x")
    monkeypatch.setattr(doctor, "check_programy_narzedzi", lambda: brak)
    _worker(worker_wymaga_programow=False)._sprawdz_programy_narzedzi()
    assert "Brakuje programów narzędzi" in caplog.text


def test_komplet_programow_nie_przeszkadza(monkeypatch: pytest.MonkeyPatch) -> None:
    komplet = Check("programy narzędzi", True, "wszystkie")
    monkeypatch.setattr(doctor, "check_programy_narzedzi", lambda: komplet)
    _worker(worker_wymaga_programow=True)._sprawdz_programy_narzedzi()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
