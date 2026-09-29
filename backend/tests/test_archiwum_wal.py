"""Archiwum WAL do odtworzenia do punktu w czasie (Z54): archive_command i jednostki za przełącznikiem.

Pełną drogę (kopia bazowa, awaria, odtworzenie na chwilę) sprawdza próba na klastrze tymczasowym
opisana w ``deploy/serwer/ARCHIWUM-WAL.md``; tu — zachowanie skryptu archiwizacji i przełącznik.
"""

from __future__ import annotations

import re
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

KORZEN = Path(__file__).resolve().parents[2]
SKRYPT = KORZEN / "deploy/postgres/archiwizuj-wal.sh"
WARTOSCI = KORZEN / "deploy/serwer/wartosci-ns341156.env"
ARCHIWUM = "/danaco/nexus/aplikacja/produkcja/dane/wal-archiwum"

pytestmark = pytest.mark.skipif(shutil.which("zstd") is None, reason="brak zstd")


def _archiwizuj(zrodlo: Path, nazwa: str, archiwum: Path) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["bash", str(SKRYPT), str(zrodlo), nazwa, str(archiwum)], capture_output=True, text=True, check=False
    )


def test_archiwizacja_atomowa_bez_nadpisywania(tmp_path: Path) -> None:
    segment = tmp_path / "000000010000000000000001"
    segment.write_bytes(b"\0" * (1 << 20) + b"wal")
    archiwum = tmp_path / "archiwum"
    assert _archiwizuj(segment, segment.name, archiwum).returncode == 1  # bez katalogu — ponów później
    archiwum.mkdir()
    assert _archiwizuj(segment, segment.name, archiwum).returncode == 0
    zapisany = archiwum / f"{segment.name}.zst"
    assert subprocess.run(["zstd", "-q", "-dc", str(zapisany)], capture_output=True, check=True).stdout == (
        segment.read_bytes()
    )
    assert zapisany.stat().st_size < 64 * 1024  # zera się kompresują
    assert not list(archiwum.glob(".*"))  # bez plików tymczasowych
    # Ponowienie po przerwaniu (ten sam plik) to sukces; inna treść pod tą nazwą — błąd bez nadpisania.
    assert _archiwizuj(segment, segment.name, archiwum).returncode == 0
    inny = tmp_path / "inny"
    inny.write_bytes(b"inna tresc")
    wynik = _archiwizuj(inny, segment.name, archiwum)
    assert wynik.returncode == 1 and "nie nadpisuję" in wynik.stderr
    assert subprocess.run(["zstd", "-q", "-dc", str(zapisany)], capture_output=True, check=True).stdout == (
        segment.read_bytes()
    )


def _renderuj(tmp_path: Path, wal: str) -> dict[str, str]:
    tekst = re.sub(
        r"^WAL_ARCHIWUM=.*$", f"WAL_ARCHIWUM={wal}", WARTOSCI.read_text(encoding="utf-8"), flags=re.M
    )
    wartosci = tmp_path / "wartosci.env"
    wartosci.write_text(tekst, encoding="utf-8")
    cel = tmp_path / "jednostki"
    renderer = KORZEN / "deploy/systemd/renderuj.py"
    wynik = subprocess.run(
        [sys.executable, str(renderer), "--wartosci", str(wartosci), "--do", str(cel)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert wynik.returncode == 0, wynik.stderr
    return {p.name: p.read_text(encoding="utf-8") for p in cel.iterdir()}


def test_przelacznik_wylaczony_nie_zmienia_bazy(tmp_path: Path) -> None:
    """Do decyzji D15 WAL_ARCHIWUM jest pusty: jednostka bazy bez archiwum, kopia bazowa bez niego odmawia."""
    assert re.search(r"^WAL_ARCHIWUM=$", WARTOSCI.read_text(encoding="utf-8"), re.M)
    jednostki = _renderuj(tmp_path, "")
    assert "wal-archiwum" not in jednostki["danaco-nexus-postgres.service"]
    assert "NEXUS_WAL_ARCHIWUM" not in jednostki["danaco-nexus-kopia-bazowa.service"]


def test_przelacznik_wlaczony(tmp_path: Path) -> None:
    jednostki = _renderuj(tmp_path, ARCHIWUM)
    assert f"ReadWritePaths=-{ARCHIWUM}" in jednostki["danaco-nexus-postgres.service"].splitlines()
    kopia = jednostki["danaco-nexus-kopia-bazowa.service"].splitlines()
    assert f"Environment=NEXUS_WAL_ARCHIWUM={ARCHIWUM}" in kopia and f"ReadWritePaths=-{ARCHIWUM}" in kopia
    assert "OnFailure=danaco-powiadom@%n.service" in kopia
