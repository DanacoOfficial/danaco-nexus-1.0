# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_integrity_releases.py
# Responsibility:   Implements test_integrity_releases.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Integralność wersji: manifest SHA-256 budowy i kontrola cykliczna produkcji i przedsionka."""

from __future__ import annotations

import hashlib
import json
import os
import subprocess
from pathlib import Path

from nexus.checks import integrity_releases as modul
from nexus.config import Settings


def _wersja(katalog: Path, pliki: dict[str, bytes]) -> Path:
    """Wersja z plikami i MANIFEST.sha256 w formacie `sha256sum` (jak w build.sh)."""
    wiersze = []
    for nazwa, tresc in sorted(pliki.items()):
        plik = katalog / nazwa
        plik.parent.mkdir(parents=True, exist_ok=True)
        plik.write_bytes(tresc)
        wiersze.append(f"{hashlib.sha256(tresc).hexdigest()}  ./{nazwa}\n")
    (katalog / "MANIFEST.sha256").write_text("".join(wiersze), encoding="utf-8")
    return katalog


def _aplikacja(tmp_path: Path) -> Path:
    aplikacja = tmp_path / "aplikacja"
    pliki = {
        "backend/nexus/a.py": b"print(1)\n",
        "frontend/dist/index.html": b"<html></html>",
        "WYDANIE-COMMIT": b"abc\n",
    }
    wersja = _wersja(aplikacja / "wersje" / "20260929-010000-abc", pliki)
    (aplikacja / "produkcja").mkdir(parents=True)
    (aplikacja / "produkcja" / "biezaca").symlink_to(wersja)
    stara = aplikacja / "wersje" / "20260101-000000-old"
    stara.mkdir(parents=True)
    (aplikacja / "przedsionek").mkdir()
    (aplikacja / "przedsionek" / "wersja").symlink_to(stara)
    return aplikacja


def test_manifest_zgodny_z_sha256sum_i_kontrola_zielona(tmp_path: Path) -> None:
    aplikacja = _aplikacja(tmp_path)
    wersja = aplikacja / "wersje" / "20260929-010000-abc"
    # Ten sam format co `sha256sum -c` — kontrola ręczna operatora daje ten sam wynik.
    wynik = subprocess.run(
        ["sha256sum", "--strict", "-c", "MANIFEST.sha256"],
        cwd=wersja,
        capture_output=True,
        text=True,
        check=False,
    )
    assert wynik.returncode == 0, wynik.stdout + wynik.stderr
    wyniki = modul.sprawdz_etapy(Settings(data_dir=tmp_path / "dane"), aplikacja / "wersje")
    produkcja = next(w for w in wyniki if w.name.endswith("produkcja"))
    assert produkcja.ok and "3 plików zgodnych" in produkcja.detail
    # Wersja sprzed manifestu — ostrzeżenie, nie błąd.
    przedsionek = next(w for w in wyniki if w.name.endswith("przedsionek"))
    assert przedsionek.ok and przedsionek.ostrzezenie and "sprzed manifestu" in przedsionek.detail


def test_zmiana_jednego_bajtu_daje_blad_od_razu_mimo_stanu(tmp_path: Path) -> None:
    """Zmiana jednego bajtu → czerwony wynik; nowy manifest (inna wersja) przelicza się od razu."""
    aplikacja = _aplikacja(tmp_path)
    wersja = aplikacja / "wersje" / "20260929-010000-abc"
    ustawienia = Settings(data_dir=tmp_path / "dane")
    assert all(w.ok for w in modul.sprawdz_etapy(ustawienia, aplikacja / "wersje"))

    plik = wersja / "backend" / "nexus" / "a.py"
    plik.write_bytes(b"print(2)\n")
    # Wynik z ostatniej godziny czeka w pliku stanu — do przeliczenia usuwamy go (jak po godzinie).
    stan = modul._stan(ustawienia)
    assert json.loads(stan.read_text(encoding="utf-8"))
    stan.unlink()
    wyniki = modul.sprawdz_etapy(ustawienia, aplikacja / "wersje")
    produkcja = next(w for w in wyniki if w.name.endswith("produkcja"))
    assert not produkcja.ok and "inna suma: ./backend/nexus/a.py" in produkcja.detail

    (wersja / "WYDANIE-COMMIT").unlink()
    # Manifest z nowym czasem modyfikacji (inna wersja pod tą samą ścieżką) — bez czekania na godzinę.
    manifest = wersja / "MANIFEST.sha256"
    os.utime(manifest, ns=(manifest.stat().st_atime_ns, manifest.stat().st_mtime_ns + 1_000_000_000))
    produkcja = next(
        w for w in modul.sprawdz_etapy(ustawienia, aplikacja / "wersje") if w.name.endswith("produkcja")
    )
    assert "brak: ./WYDANIE-COMMIT" in produkcja.detail


def test_kod_bajtowy_pominiety_zrodla_sprawdzane(tmp_path: Path) -> None:
    """D33: `.pyc` zapisany przy imporcie albo usunięty nie daje błędu; zmiana źródła `.py` — tak."""
    aplikacja = tmp_path / "aplikacja"
    wersja = _wersja(
        aplikacja / "wersje" / "20261118-010000-abc",
        {
            "backend/nexus/a.py": b"print(1)\n",
            "backend/nexus/__pycache__/a.cpython-312.pyc": b"\x00kod",
            ".venv/lib/python3.12/site-packages/idna/__pycache__/core.cpython-312.pyc": b"\x00idna",
        },
    )
    (aplikacja / "produkcja").mkdir(parents=True)
    (aplikacja / "produkcja" / "biezaca").symlink_to(wersja)
    (wersja / "backend" / "nexus" / "__pycache__" / "a.cpython-312.pyc").write_bytes(b"\x00inny")
    (wersja / ".venv/lib/python3.12/site-packages/idna/__pycache__/core.cpython-312.pyc").unlink()

    liczba, rozbieznosci = modul.sprawdz_wersje(wersja)
    assert (liczba, rozbieznosci) == (1, [])
    produkcja = modul.sprawdz_etapy(Settings(data_dir=tmp_path / "dane"), aplikacja / "wersje")[0]
    assert produkcja.ok and "1 plików zgodnych" in produkcja.detail and "__pycache__" in produkcja.detail

    (wersja / "backend" / "nexus" / "a.py").write_bytes(b"print(2)\n")
    assert modul.sprawdz_wersje(wersja) == (1, ["inna suma: ./backend/nexus/a.py"])


def test_poza_ukladem_wersji_nie_dotyczy(tmp_path: Path) -> None:
    assert modul.magazyn_wersji_modulu() is None  # moduł leży w repozytorium, nie w magazynie wersji
    wyniki = modul.integralnosc_wydan(Settings(data_dir=tmp_path / "dane"))
    assert len(wyniki) == 1 and wyniki[0].ok and "nie dotyczy" in wyniki[0].detail


def test_uklad_projektu_releases_i_environments(tmp_path: Path) -> None:
    projekt = tmp_path / "projekt"
    wersja = _wersja(projekt / "releases" / "nexus" / "20261010-120000-abc", {"WYDANIE-COMMIT": b"abc\n"})
    (projekt / "releases" / "nexus" / "rollback").mkdir()
    for katalog in ("production", "staging"):
        etap = projekt / "environments" / katalog / "nexus"
        etap.mkdir(parents=True)
        (etap / "current").symlink_to(os.path.relpath(wersja, etap))
    wyniki = modul.sprawdz_etapy(Settings(data_dir=tmp_path / "dane"), projekt / "releases" / "nexus")
    assert {w.name for w in wyniki} == {"integralność wersji: produkcja", "integralność wersji: przedsionek"}
    assert all(w.ok and "1 plików zgodnych" in w.detail for w in wyniki)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
