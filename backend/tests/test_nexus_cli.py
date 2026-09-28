"""`deploy/nexus-cli.sh` uruchamia kod wersji etapu, a nie drzewa roboczego.

Polecenia administracyjne wołają ``create_schema``, więc kod spoza bramki zmieniłby schemat bazy
produkcji. Skrypt działa tu na makiecie repozytorium z atrapą interpretera, która zamiast CLI
wypisuje, skąd wziąłby kod, konfigurację i katalog domowy — żadna baza nie jest dotykana.
"""

from __future__ import annotations

import os
import pwd
import subprocess
from pathlib import Path

import pytest

SKRYPT = Path(__file__).resolve().parents[2] / "deploy" / "nexus-cli.sh"
ATRAPA_PYTHONA = """#!/bin/sh
echo "python=$0"
echo "kod=$PYTHONPATH"
echo "katalog=$(pwd -P)"
echo "dom=$HOME"
echo "etap=${ZNACZNIK_ETAPU:-}"
echo "argumenty=$*"
"""
PRODUKCJA = "20260101-000000-aaaaaaa"
PRZEDSIONEK = "20260102-000000-bbbbbbb"


def _wykonywalny(plik: Path, tresc: str) -> None:
    plik.parent.mkdir(parents=True, exist_ok=True)
    plik.write_text(tresc, encoding="utf-8")
    plik.chmod(0o755)


def _wersja(katalog: Path, *, wlasny_python: bool = False) -> Path:
    (katalog / "backend" / "nexus").mkdir(parents=True)
    (katalog / "backend" / "nexus" / "cli.py").write_text("", encoding="utf-8")
    if wlasny_python:
        _wykonywalny(katalog / ".venv" / "bin" / "python", ATRAPA_PYTHONA)
    return katalog.resolve()


@pytest.fixture
def repo(tmp_path: Path) -> Path:
    """Układ obecnego serwera: produkcja na wydaniu bez `.venv`, przedsionek z własnym."""
    repo = tmp_path / "repo"
    _wykonywalny(repo / "deploy" / "nexus-cli.sh", SKRYPT.read_text(encoding="utf-8"))
    # Drzewo robocze ma własny kod i interpreter z instalacją edytowalną.
    (repo / "backend" / "nexus").mkdir(parents=True)
    _wykonywalny(repo / ".venv" / "bin" / "python", ATRAPA_PYTHONA)
    # Konfiguracja nie może podmienić źródła kodu ani katalogu domowego.
    (repo / ".env").write_text("PYTHONPATH=/drzewo-robocze\nHOME=/zly-dom\n", encoding="utf-8")
    for etap in ("produkcja", "przedsionek"):
        plik = repo / "deploy" / "wydania" / f"{etap}.env"
        plik.parent.mkdir(exist_ok=True)
        plik.write_text(f"ZNACZNIK_ETAPU={etap}\n", encoding="utf-8")
    wersje = repo / "wydania" / "wersje"
    (repo / "wydania" / "produkcja").symlink_to(_wersja(wersje / PRODUKCJA))
    (repo / "wydania" / "przedsionek").symlink_to(_wersja(wersje / PRZEDSIONEK, wlasny_python=True))
    return repo


def _uruchom(repo: Path, *argumenty: str, **parametry: str) -> subprocess.CompletedProcess[str]:
    srodowisko = {
        "PATH": os.environ["PATH"],
        "NEXUS_USLUGA_UZYTKOWNIK": pwd.getpwuid(os.getuid()).pw_name,
        **parametry,
    }
    return subprocess.run(
        [str(repo / "deploy" / "nexus-cli.sh"), *argumenty],
        capture_output=True,
        text=True,
        check=False,
        env=srodowisko,
    )


def _pola(wynik: subprocess.CompletedProcess[str]) -> dict[str, str]:
    assert wynik.returncode == 0, wynik.stderr
    return dict(wiersz.split("=", 1) for wiersz in wynik.stdout.splitlines())


def test_produkcja_bierze_kod_z_wydania_a_interpreter_z_repozytorium(repo: Path) -> None:
    """Dotychczasowe wydanie nie ma `.venv`: interpreter z repozytorium, kod z wydania."""
    pola = _pola(_uruchom(repo, "doctor", "--online"))

    wersja = (repo / "wydania" / "wersje" / PRODUKCJA).resolve()
    assert pola["kod"] == str(wersja / "backend")
    assert pola["python"] == str(repo / ".venv" / "bin" / "python")
    assert pola["argumenty"] == "-P -m nexus.cli doctor --online"
    assert pola["katalog"] == str(repo.resolve())
    assert pola["dom"] == str(repo / "dane")
    assert pola["etap"] == "produkcja"


def test_przedsionek_bierze_swoja_wersje_i_jej_interpreter(repo: Path) -> None:
    pola = _pola(_uruchom(repo, "--przedsionek", "materialy-portalu", "--katalog", "docs/portal"))

    wersja = (repo / "wydania" / "wersje" / PRZEDSIONEK).resolve()
    assert pola["kod"] == str(wersja / "backend")
    assert pola["python"] == str(wersja / ".venv" / "bin" / "python")
    assert pola["argumenty"] == "-P -m nexus.cli materialy-portalu --katalog docs/portal"
    assert pola["dom"] == str(repo / "wydania" / "dane-przedsionek")
    assert pola["etap"] == "przedsionek"


@pytest.mark.parametrize("cel", ["wersje/nie-ma-takiej", "wersje/bez-kodu"])
def test_bez_wersji_nie_uruchamia_drzewa_roboczego(repo: Path, cel: str) -> None:
    (repo / "wydania" / "wersje" / "bez-kodu").mkdir()
    produkcja = repo / "wydania" / "produkcja"
    produkcja.unlink()
    produkcja.symlink_to(repo / "wydania" / cel)

    wynik = _uruchom(repo, "doctor")

    assert wynik.returncode == 1
    assert wynik.stdout == ""
    assert "Etap produkcja nie ma wersji" in wynik.stderr


def test_uklad_docelowy_z_parametrow_instalacji(repo: Path, tmp_path: Path) -> None:
    """Nowy serwer: dowiązanie, konfiguracja i katalog domowy etapu z parametrów."""
    etap = tmp_path / "aplikacja" / "produkcja"
    wersja = _wersja(tmp_path / "aplikacja" / "wersje" / "20260201-000000-ccccccc", wlasny_python=True)
    (etap / "konfiguracja").mkdir(parents=True)
    (etap / "konfiguracja" / "nexus.env").write_text("ZNACZNIK_ETAPU=nowy-serwer\n", encoding="utf-8")
    (etap / "biezaca").symlink_to(wersja)

    pola = _pola(
        _uruchom(
            repo,
            "doctor",
            NEXUS_PRODUKCJA_WERSJA=str(etap / "biezaca"),
            NEXUS_PRODUKCJA_KONFIGURACJA=str(etap / "konfiguracja" / "nexus.env"),
            NEXUS_PRODUKCJA_DOM=str(etap / "dane"),
        )
    )

    assert pola["kod"] == str(wersja / "backend")
    assert pola["python"] == str(wersja / ".venv" / "bin" / "python")
    assert pola["dom"] == str(etap / "dane")
    assert pola["etap"] == "nowy-serwer"


def test_sudo_dostaje_parametry_i_wszystkie_argumenty(repo: Path, tmp_path: Path) -> None:
    """sudo czyści środowisko: parametry idą wprost, a `--przedsionek` zostaje w argumentach."""
    _wykonywalny(tmp_path / "atrapy" / "sudo", '#!/bin/sh\nfor a in "$@"; do echo "$a"; done\n')

    wynik = _uruchom(
        repo,
        "--przedsionek",
        "doctor",
        PATH=f"{tmp_path / 'atrapy'}:{os.environ['PATH']}",
        NEXUS_USLUGA_UZYTKOWNIK="konto-uslug-testowe",
        NEXUS_PRZEDSIONEK_WERSJA="/aplikacja/przedsionek/wersja",
    )

    assert wynik.returncode == 0, wynik.stderr
    assert wynik.stdout.splitlines() == [
        "-u",
        "konto-uslug-testowe",
        "env",
        "NEXUS_USLUGA_UZYTKOWNIK=konto-uslug-testowe",
        "NEXUS_PRODUKCJA_WERSJA=",
        "NEXUS_PRODUKCJA_KONFIGURACJA=",
        "NEXUS_PRODUKCJA_DOM=",
        "NEXUS_PRZEDSIONEK_WERSJA=/aplikacja/przedsionek/wersja",
        "NEXUS_PRZEDSIONEK_KONFIGURACJA=",
        "NEXUS_PRZEDSIONEK_DOM=",
        str(repo / "deploy" / "nexus-cli.sh"),
        "--przedsionek",
        "doctor",
    ]
