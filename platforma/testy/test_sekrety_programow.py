# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Przegląd sekretów katalogu programów (platforma/kontrole/sekrety-programow.sh): rodzaj, nigdy wartość."""

from __future__ import annotations

import os
import subprocess
from pathlib import Path

import pytest

SKRYPT = Path(__file__).resolve().parents[1] / "kontrole" / "sekrety-programow.sh"
GITLEAKS = Path("/danaco-nexus/danaco-programs/bin/gitleaks")


@pytest.fixture
def prawdziwy_gitleaks() -> Path:
    """Prawdziwy gitleaks; brak programu to pominięcie, a z WYMAGAJ_NARZEDZI=1 (serwer, CI) — porażka."""
    if not GITLEAKS.is_file():
        if os.environ.get("WYMAGAJ_NARZEDZI") == "1":
            pytest.fail(f"brak gitleaks ({GITLEAKS}), a WYMAGAJ_NARZEDZI=1")
        pytest.skip("brak gitleaks")
    return GITLEAKS


def _przeglad(katalog: Path, gitleaks: Path | str = GITLEAKS) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["bash", str(SKRYPT), str(katalog)],
        capture_output=True,
        text=True,
        check=False,
        env={"PATH": os.environ["PATH"], "NEXUS_GITLEAKS": str(gitleaks)},
        timeout=300,
    )


def test_token_zewnetrzny_zgloszony_rodzajem_bez_wartosci(tmp_path: Path, prawdziwy_gitleaks: Path) -> None:
    # Wartość składana w teście: w kodzie źródłowym nie ma ciągu, który sam byłby znaleziskiem.
    token = "ghp_" + "Ab3" * 12
    (tmp_path / "szablon").mkdir()
    (tmp_path / "szablon" / "gh.env").write_text(f"GH_TOKEN={token}\n", encoding="utf-8")
    (tmp_path / "szablon" / "go.env").write_text("GOFLAGS=-mod=mod\n", encoding="utf-8")

    wynik = _przeglad(tmp_path, prawdziwy_gitleaks)

    assert wynik.returncode == 1
    assert f"TOKEN\ttoken GitHub\t{tmp_path}/szablon/gh.env" in wynik.stdout
    assert "plików według wzorców: 1;" in wynik.stdout  # go.env poza wzorcami
    assert token not in wynik.stdout + wynik.stderr


def test_katalog_bez_sekretow_konczy_sie_zerem(tmp_path: Path, prawdziwy_gitleaks: Path) -> None:
    (tmp_path / "program").mkdir()
    (tmp_path / "program" / "przyklad.env").write_text("TRYB=produkcja\nPORT=8080\n", encoding="utf-8")

    wynik = _przeglad(tmp_path, prawdziwy_gitleaks)

    assert wynik.returncode == 0, wynik.stdout + wynik.stderr
    assert "rozpoznanych tokenów: 0" in wynik.stdout
    assert "gitleaks poza wyjątkami: 0 zgłoszeń" in wynik.stdout


def test_pusty_katalog_konczy_sie_zerem_bez_bledu(tmp_path: Path, prawdziwy_gitleaks: Path) -> None:
    wynik = _przeglad(tmp_path, prawdziwy_gitleaks)

    assert wynik.returncode == 0, wynik.stdout + wynik.stderr
    assert "Traceback" not in wynik.stderr
    assert "plików według wzorców: 0;" in wynik.stdout


def test_brak_katalogu_to_blad_wywolania(tmp_path: Path) -> None:
    wynik = _przeglad(tmp_path / "nie-ma")

    assert wynik.returncode == 2
    assert "nie ma katalogu" in wynik.stderr


def test_brak_gitleaks_to_czytelny_blad_bez_tracebacku(tmp_path: Path) -> None:
    """Bez gitleaks: kod 2 i komunikat, a nie traceback Pythona z kodem 1 („jest co przejrzeć”)."""
    wynik = _przeglad(tmp_path, "/nieistnieje/gitleaks")

    assert wynik.returncode == 2
    assert "brak gitleaks (/nieistnieje/gitleaks)" in wynik.stderr
    assert "Traceback" not in wynik.stderr


def _atrapa_gitleaks(tmp_path: Path, kod: int) -> Path:
    plik = tmp_path / "bin" / "gitleaks"
    plik.parent.mkdir()
    plik.write_text(f"#!/bin/sh\nexit {kod}\n", encoding="utf-8")
    plik.chmod(0o755)
    return plik


def test_awaria_gitleaks_to_kod_2_a_nie_zgloszenia(tmp_path: Path) -> None:
    katalog = tmp_path / "programy"
    katalog.mkdir()
    wynik = _przeglad(katalog, _atrapa_gitleaks(tmp_path, 126))

    assert wynik.returncode == 2
    assert "błąd narzędzia gitleaks (kod 126)" in wynik.stderr
    assert "Traceback" not in wynik.stderr


def test_brak_raportu_gitleaks_to_kod_2_bez_tracebacku(tmp_path: Path) -> None:
    katalog = tmp_path / "programy"
    katalog.mkdir()
    wynik = _przeglad(katalog, _atrapa_gitleaks(tmp_path, 1))

    assert wynik.returncode == 2
    assert "nie zapisał raportu" in wynik.stderr
    assert "Traceback" not in wynik.stderr
