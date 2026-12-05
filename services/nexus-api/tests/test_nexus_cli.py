# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""`deploy/nexus-cli.sh` uruchamia kod wersji etapu, a nie drzewa roboczego.

Polecenie ``schemat --migruj`` zmienia schemat bazy, więc kod spoza kontroli mógłby go zmienić po
swojemu na produkcji. Skrypt działa tu na makiecie repozytorium z atrapą interpretera, która zamiast CLI
wypisuje, skąd wziąłby kod, konfigurację i katalog domowy — żadna baza nie jest dotykana.
"""

from __future__ import annotations

import os
import pwd
import subprocess
from pathlib import Path

import pytest
from product_root import product_root

SKRYPT = product_root() / "deploy" / "nexus-cli.sh"
UKLAD = SKRYPT.parent / "uklad.sh"
ATRAPA_PYTHONA = """#!/bin/sh
echo "python=$0"
echo "kod=$PYTHONPATH"
echo "katalog=$(pwd -P)"
echo "dom=$HOME"
echo "tmp_claude=${CLAUDE_CODE_TMPDIR:-}"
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
    """Repozytorium z własnym kodem i interpreterem; etapy w katalogu aplikacji obok."""
    repo = tmp_path / "repo"
    _wykonywalny(repo / "deploy" / "nexus-cli.sh", SKRYPT.read_text(encoding="utf-8"))
    (repo / "deploy" / "uklad.sh").write_text(UKLAD.read_text(encoding="utf-8"), encoding="utf-8")
    # Drzewo robocze ma własny kod i interpreter z instalacją edytowalną — skrypt ich nie bierze.
    (repo / "backend" / "nexus").mkdir(parents=True)
    _wykonywalny(repo / ".venv" / "bin" / "python", ATRAPA_PYTHONA)
    aplikacja = tmp_path / "aplikacja"
    for etap, dowiazanie, znacznik in (
        ("produkcja", "biezaca", PRODUKCJA),
        ("przedsionek", "wersja", PRZEDSIONEK),
    ):
        konfiguracja = aplikacja / etap / "konfiguracja"
        konfiguracja.mkdir(parents=True)
        # Konfiguracja nie może podmienić źródła kodu ani katalogu domowego.
        (konfiguracja / "nexus.env").write_text(
            "PYTHONPATH=/drzewo-robocze\nHOME=/zly-dom\n", encoding="utf-8"
        )
        (konfiguracja / f"{etap}.env").write_text(f"ZNACZNIK_ETAPU={etap}\n", encoding="utf-8")
        (aplikacja / etap / dowiazanie).symlink_to(
            _wersja(aplikacja / "wersje" / znacznik, wlasny_python=True)
        )
    return repo


def _parametry(repo: Path) -> dict[str, str]:
    """Parametry instalacji wskazujące etapy w katalogu aplikacji testu."""
    aplikacja = repo.parent / "aplikacja"
    parametry = {}
    for etap, dowiazanie in (("produkcja", "biezaca"), ("przedsionek", "wersja")):
        konfiguracja = aplikacja / etap / "konfiguracja"
        parametry[f"NEXUS_{etap.upper()}_WERSJA"] = str(aplikacja / etap / dowiazanie)
        parametry[f"NEXUS_{etap.upper()}_KONFIGURACJA"] = (
            f"{konfiguracja}/nexus.env:{konfiguracja}/{etap}.env"
        )
        parametry[f"NEXUS_{etap.upper()}_DOM"] = str(aplikacja / etap / "dane")
    return parametry


def _uruchom(
    repo: Path, *argumenty: str, etapy: bool = True, **parametry: str
) -> subprocess.CompletedProcess[str]:
    """``etapy=False`` — bez parametrów etapów z katalogu aplikacji testu."""
    srodowisko = {
        "PATH": os.environ["PATH"],
        "NEXUS_USLUGA_UZYTKOWNIK": pwd.getpwuid(os.getuid()).pw_name,
        **(_parametry(repo) if etapy else {}),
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


def test_produkcja_bierze_kod_i_interpreter_z_wersji(repo: Path) -> None:
    pola = _pola(_uruchom(repo, "doctor", "--online"))

    wersja = (repo.parent / "aplikacja" / "wersje" / PRODUKCJA).resolve()
    assert pola["kod"] == str(wersja / "backend")
    assert pola["python"] == str(wersja / ".venv" / "bin" / "python")
    assert pola["argumenty"] == "-P -m nexus.cli doctor --online"
    assert pola["katalog"] == str(repo.resolve())
    assert pola["dom"] == str(repo.parent / "aplikacja" / "produkcja" / "dane")
    assert pola["etap"] == "produkcja"


def test_przedsionek_bierze_swoja_wersje_i_jej_interpreter(repo: Path) -> None:
    pola = _pola(_uruchom(repo, "--przedsionek", "materialy-portalu", "--katalog", "dokumentacja/portal"))

    wersja = (repo.parent / "aplikacja" / "wersje" / PRZEDSIONEK).resolve()
    assert pola["kod"] == str(wersja / "backend")
    assert pola["python"] == str(wersja / ".venv" / "bin" / "python")
    assert pola["argumenty"] == "-P -m nexus.cli materialy-portalu --katalog dokumentacja/portal"
    assert pola["dom"] == str(repo.parent / "aplikacja" / "przedsionek" / "dane")
    # pam_env konta usług wskazuje <dom konta>/tmp, czyli dane produkcji — przedsionek ma własny.
    assert pola["tmp_claude"] == str(repo.parent / "aplikacja" / "przedsionek" / "dane" / "tmp")
    assert pola["etap"] == "przedsionek"


@pytest.mark.parametrize("cel", ["wersje/nie-ma-takiej", "wersje/bez-kodu"])
def test_bez_wersji_nie_uruchamia_drzewa_roboczego(repo: Path, cel: str) -> None:
    aplikacja = repo.parent / "aplikacja"
    (aplikacja / "wersje" / "bez-kodu").mkdir()
    produkcja = aplikacja / "produkcja" / "biezaca"
    produkcja.unlink()
    produkcja.symlink_to(aplikacja / cel)

    wynik = _uruchom(repo, "doctor")

    assert wynik.returncode == 1
    assert wynik.stdout == ""
    assert "Etap produkcja nie ma wersji" in wynik.stderr


def test_wersja_bez_wlasnego_srodowiska_nie_bierze_interpretera_repozytorium(repo: Path) -> None:
    aplikacja = repo.parent / "aplikacja"
    produkcja = aplikacja / "produkcja" / "biezaca"
    produkcja.unlink()
    produkcja.symlink_to(_wersja(aplikacja / "wersje" / "20260301-000000-ddddddd"))

    wynik = _uruchom(repo, "doctor")

    assert wynik.returncode == 1
    assert wynik.stdout == ""
    assert "nie ma własnego środowiska Pythona" in wynik.stderr


@pytest.mark.parametrize(
    ("argument", "etap", "katalog", "dowiazanie", "dane", "sekrety"),
    [
        ("doctor", "production", "environments/production/nexus", "current", "data", "S/production"),
        ("--przedsionek", "staging", "environments/staging/nexus", "current", "data", "S/staging"),
        ("doctor", "produkcja", "nexus/produkcja", "biezaca", "dane", "nexus/produkcja/konfiguracja"),
        (
            "--przedsionek",
            "przedsionek",
            "nexus/przedsionek",
            "wersja",
            "dane",
            "nexus/przedsionek/konfiguracja",
        ),
    ],
)
def test_bez_parametrow_uklad_serwera(
    tmp_path: Path, argument: str, etap: str, katalog: str, dowiazanie: str, dane: str, sekrety: str
) -> None:
    """Wartości domyślne to katalogi etapu według deploy/uklad.sh (układ projektu albo poprzedni)
    i konto danaco-nexus; plik środowiska etapu ma nazwę układu (production.env albo produkcja.env)."""
    tresc = SKRYPT.read_text(encoding="utf-8")
    assert 'USLUGA_UZYTKOWNIK="${NEXUS_USLUGA_UZYTKOWNIK:-danaco-nexus}"' in tresc
    projekt = tmp_path / "projekt"
    (projekt / katalog).mkdir(parents=True)
    if katalog.startswith("environments/"):
        # Układ projektu rozpoznaje się po katalogu etapu produkcji.
        (projekt / "environments" / "production" / "nexus").mkdir(parents=True, exist_ok=True)
    blok = f"""set -euo pipefail
NEXUS_PROJEKT_DIR={projekt} NEXUS_SEKRETY_DIR={projekt}/S
. {UKLAD}
set -- {argument}
STAGING_VERSION='' STAGING_CONFIGURATION='' STAGING_HOME=''
PRODUCTION_VERSION='' PRODUCTION_CONFIGURATION='' PRODUCTION_HOME=''
eval "$(sed -n '/^if \\[ "${{1:-}}" = "--przedsionek" \\]; then$/,/^fi$/p' {SKRYPT})"
printf '%s\\n' "$WERSJA" "$KONFIGURACJA" "$DOM"
"""
    srodowisko = {"PATH": os.environ["PATH"]}
    wynik = subprocess.run(["bash", "-c", blok], capture_output=True, text=True, check=True, env=srodowisko)

    assert wynik.stdout.splitlines() == [
        f"{projekt}/{katalog}/{dowiazanie}",
        f"{projekt}/{sekrety}/nexus.env:{projekt}/{sekrety}/{etap}.env",
        f"{projekt}/{katalog}/{dane}",
    ]


def test_sudo_dostaje_parametry_i_wszystkie_argumenty(repo: Path, tmp_path: Path) -> None:
    """sudo czyści środowisko: parametry idą wprost, a `--przedsionek` zostaje w argumentach.

    Przedsionek podnosi się na swoje konto, produkcja — na konto usług.
    """
    _wykonywalny(tmp_path / "atrapy" / "sudo", '#!/bin/sh\nfor a in "$@"; do echo "$a"; done\n')

    wynik = _uruchom(
        repo,
        "--przedsionek",
        "doctor",
        etapy=False,
        PATH=f"{tmp_path / 'atrapy'}:{os.environ['PATH']}",
        NEXUS_USLUGA_UZYTKOWNIK="konto-uslug-testowe",
        NEXUS_PRZEDSIONEK_KONTO="konto-przedsionka-testowe",
        NEXUS_PRZEDSIONEK_WERSJA="/aplikacja/przedsionek/wersja",
    )

    assert wynik.returncode == 0, wynik.stderr
    assert wynik.stdout.splitlines() == [
        "-u",
        "konto-przedsionka-testowe",
        "env",
        "NEXUS_USLUGA_UZYTKOWNIK=konto-uslug-testowe",
        "NEXUS_STAGING_ACCOUNT=konto-przedsionka-testowe",
        "NEXUS_PRODUCTION_VERSION=",
        "NEXUS_PRODUCTION_CONFIGURATION=",
        "NEXUS_PRODUCTION_HOME=",
        "NEXUS_STAGING_VERSION=/aplikacja/przedsionek/wersja",
        "NEXUS_STAGING_CONFIGURATION=",
        "NEXUS_STAGING_HOME=",
        "NEXUS_SEKRET_SYNC_SKRYPT=",
        str(repo / "deploy" / "nexus-cli.sh"),
        "--przedsionek",
        "doctor",
    ]


def test_staging_flag_and_english_settings_reach_the_service_account(repo: Path, tmp_path: Path) -> None:
    """`--staging` is forwarded as the former `--przedsionek`; NEXUS_STAGING_* wins over the former names."""
    _wykonywalny(tmp_path / "atrapy" / "sudo", '#!/bin/sh\nfor a in "$@"; do echo "$a"; done\n')

    wynik = _uruchom(
        repo,
        "--staging",
        "doctor",
        etapy=False,
        PATH=f"{tmp_path / 'atrapy'}:{os.environ['PATH']}",
        NEXUS_USLUGA_UZYTKOWNIK="konto-uslug-testowe",
        NEXUS_STAGING_ACCOUNT="konto-stagingu-testowe",
        NEXUS_PRZEDSIONEK_KONTO="konto-przedsionka-stare",
        NEXUS_STAGING_VERSION="/aplikacja/staging/current",
        NEXUS_PRZEDSIONEK_WERSJA="/aplikacja/przedsionek/wersja",
    )

    assert wynik.returncode == 0, wynik.stderr
    lines = wynik.stdout.splitlines()
    assert lines[:2] == ["-u", "konto-stagingu-testowe"]
    assert "NEXUS_STAGING_ACCOUNT=konto-stagingu-testowe" in lines
    assert "NEXUS_STAGING_VERSION=/aplikacja/staging/current" in lines
    assert lines[-2:] == ["--przedsionek", "doctor"]


def test_production_settings_keep_working_under_the_former_names(repo: Path, tmp_path: Path) -> None:
    """The monitor unit sets NEXUS_PRODUKCJA_KONFIGURACJA, which the service account gets as the new name."""
    _wykonywalny(tmp_path / "atrapy" / "sudo", '#!/bin/sh\nfor a in "$@"; do echo "$a"; done\n')

    wynik = _uruchom(
        repo,
        "doctor",
        etapy=False,
        PATH=f"{tmp_path / 'atrapy'}:{os.environ['PATH']}",
        NEXUS_USLUGA_UZYTKOWNIK="konto-uslug-testowe",
        NEXUS_PRODUKCJA_KONFIGURACJA="/a/nexus.env:/a/production.env",
    )

    assert wynik.returncode == 0, wynik.stderr
    assert "NEXUS_PRODUCTION_CONFIGURATION=/a/nexus.env:/a/production.env" in wynik.stdout.splitlines()


def test_konto_przedsionka_to_wlasciciel_jego_konfiguracji(repo: Path, tmp_path: Path) -> None:
    """Bez NEXUS_PRZEDSIONEK_KONTO konto etapu bierze się z właściciela pliku zmiennych.

    Tu właścicielem jest konto testu, więc skrypt nie podnosi się przez sudo (atrapa sudo nie jest
    wołana), a produkcja idzie przez sudo na konto usług.
    """
    _wykonywalny(tmp_path / "atrapy" / "sudo", '#!/bin/sh\necho "sudo $2"\nexit 0\n')
    sciezka = f"{tmp_path / 'atrapy'}:{os.environ['PATH']}"

    przedsionek = _uruchom(
        repo, "--przedsionek", "doctor", PATH=sciezka, NEXUS_USLUGA_UZYTKOWNIK="inne-konto"
    )
    assert _pola(przedsionek)["etap"] == "przedsionek"

    produkcja = _uruchom(repo, "doctor", PATH=sciezka, NEXUS_USLUGA_UZYTKOWNIK="inne-konto")
    assert produkcja.stdout.strip() == "sudo inne-konto"
