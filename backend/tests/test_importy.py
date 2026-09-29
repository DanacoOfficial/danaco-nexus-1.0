"""Moduły, od których startuje usługa, importują się w świeżym interpreterze.

29.09.2026 wydanie rundy 2 nie wstało na przedsionku: ``nexus.api.auth`` → chmura → pakiet narzędzi →
``tools/strony.py`` → pakiet płatności → ``platnosci/uslugi.py`` → ``nexus.api.auth``, jeszcze w połowie
załadowany. W jednym procesie pytest moduły ładuje wcześniej inna kolejność importów, więc cykl wychodzi
dopiero w nowym procesie — takim jak usługa.
"""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

import pytest

BACKEND = Path(__file__).resolve().parents[1]


@pytest.mark.parametrize("modul", ["nexus.api.auth", "nexus.platnosci", "nexus.tools"])
def test_modul_importuje_sie_w_swiezym_procesie(modul: str) -> None:
    wynik = subprocess.run(
        [sys.executable, "-c", f"import {modul}"], cwd=BACKEND, capture_output=True, text=True, timeout=180
    )
    assert wynik.returncode == 0, wynik.stderr[-3000:]
