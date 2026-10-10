"""Przegląd sekretów katalogu programów (platforma/kontrole/sekrety-programow.sh): rodzaj, nigdy wartość."""

from __future__ import annotations

import os
import subprocess
from pathlib import Path

import pytest

SKRYPT = Path(__file__).resolve().parents[1] / "kontrole" / "sekrety-programow.sh"
GITLEAKS = Path("/danaco-nexus/danaco-programs/bezpieczenstwo/gitleaks")

pytestmark = pytest.mark.skipif(not GITLEAKS.is_file(), reason="brak gitleaks")


def _przeglad(katalog: Path) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["bash", str(SKRYPT), str(katalog)],
        capture_output=True,
        text=True,
        check=False,
        env={"PATH": os.environ["PATH"], "NEXUS_GITLEAKS": str(GITLEAKS)},
        timeout=300,
    )


def test_token_zewnetrzny_zgloszony_rodzajem_bez_wartosci(tmp_path: Path) -> None:
    # Wartość składana w teście: w kodzie źródłowym nie ma ciągu, który sam byłby znaleziskiem.
    token = "ghp_" + "Ab3" * 12
    (tmp_path / "szablon").mkdir()
    (tmp_path / "szablon" / "gh.env").write_text(f"GH_TOKEN={token}\n", encoding="utf-8")
    (tmp_path / "szablon" / "go.env").write_text("GOFLAGS=-mod=mod\n", encoding="utf-8")

    wynik = _przeglad(tmp_path)

    assert wynik.returncode == 1
    assert f"TOKEN\ttoken GitHub\t{tmp_path}/szablon/gh.env" in wynik.stdout
    assert "plików według wzorców: 1;" in wynik.stdout  # go.env poza wzorcami
    assert token not in wynik.stdout + wynik.stderr


def test_katalog_bez_sekretow_konczy_sie_zerem(tmp_path: Path) -> None:
    (tmp_path / "program").mkdir()
    (tmp_path / "program" / "przyklad.env").write_text("TRYB=produkcja\nPORT=8080\n", encoding="utf-8")

    wynik = _przeglad(tmp_path)

    assert wynik.returncode == 0, wynik.stdout + wynik.stderr
    assert "rozpoznanych tokenów: 0" in wynik.stdout
    assert "gitleaks poza wyjątkami: 0 zgłoszeń" in wynik.stdout


def test_pusty_katalog_konczy_sie_zerem_bez_bledu(tmp_path: Path) -> None:
    wynik = _przeglad(tmp_path)

    assert wynik.returncode == 0, wynik.stdout + wynik.stderr
    assert "Traceback" not in wynik.stderr
    assert "plików według wzorców: 0;" in wynik.stdout


def test_brak_katalogu_to_blad_wywolania(tmp_path: Path) -> None:
    wynik = _przeglad(tmp_path / "nie-ma")

    assert wynik.returncode == 2
    assert "nie ma katalogu" in wynik.stderr
