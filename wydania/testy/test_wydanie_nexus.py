# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Skrypt wydania dla Danaco Official (wydanie-nexus-1.0.sh): tryb ``--sucho`` i odmowy bez znaczników.

Testy niczego nie instalują: ``--sucho`` wypisuje polecenia, a odmowa braku znacznika poprzedniej fazy
następuje przed jakimkolwiek poleceniem. Dziennik i znaczniki trafiają do katalogu tymczasowego. Po otwarciu
dziennika błędy trafiają na standardowe wyjście (przechodzą przez ``tee``), więc asercje czytają oba
strumienie.
"""

from __future__ import annotations

import os
import subprocess
from pathlib import Path

import pytest

SKRYPT = Path(__file__).resolve().parents[1] / "wydanie-nexus-1.0.sh"
FAZY = [
    "stan",
    "konfiguracja",
    "sekrety",
    "poczta-host",
    "dns-odkrywanie",
    "stripe-proba",
    "stripe-wykonaj",
    "stripe-cofnij",
    "konta-startowe",
    "zamkniecie",
]
WYDANIA = Path(__file__).resolve().parents[1]
APLIKACJE = [
    a
    for a in ("nexus-accounts", "nexus-home", "nexus", "nexus-mail", "nexus-one")
    if (WYDANIA / f"{a}.conf").is_file()
]


def _uruchom(tmp_path: Path, *argumenty: str) -> subprocess.CompletedProcess[str]:
    srodowisko = {
        **os.environ,
        "WYDANIE_ZNACZNIKI": str(tmp_path / "znaczniki"),
        "WYDANIE_DZIENNIKI": str(tmp_path / "dzienniki"),
        "WYDANIE_BEZ_ROOTA": "1",
    }
    return subprocess.run(
        ["bash", str(SKRYPT), *argumenty],
        capture_output=True,
        text=True,
        env=srodowisko,
        timeout=60,
        check=False,
    )


def _tekst(wynik: subprocess.CompletedProcess[str]) -> str:
    return wynik.stdout + wynik.stderr


def test_skladnia_skryptu_bash() -> None:
    assert subprocess.run(["bash", "-n", str(SKRYPT)], check=False).returncode == 0


@pytest.mark.parametrize("faza", FAZY)
def test_sucho_wypisuje_polecenia_i_konczy_sie_kodem_zero(tmp_path: Path, faza: str) -> None:
    wynik = _uruchom(tmp_path, "--sucho", faza)
    assert wynik.returncode == 0, wynik.stderr
    assert "tryb --sucho, nic nie wykonano" in wynik.stdout
    assert not (tmp_path / "znaczniki").exists() and not (tmp_path / "dzienniki").exists()


@pytest.mark.parametrize("aplikacja", APLIKACJE)
def test_sucho_wydania_ma_kolejnosc_budowa_staging_production(tmp_path: Path, aplikacja: str) -> None:
    wynik = _uruchom(tmp_path, "--sucho", "wydanie", aplikacja)
    assert wynik.returncode == 0, wynik.stderr
    tekst = wynik.stdout
    assert tekst.index("zbuduj.sh") < tekst.index(f"wypchnij.sh {aplikacja} staging") < tekst.index(
        f"wypchnij.sh {aplikacja} production"
    )
    assert "cofnij.sh" in tekst


def test_konfiguracja_w_sucho_sprawdza_scalenie_i_wdraza_przez_danaco_config_deploy(tmp_path: Path) -> None:
    tekst = _uruchom(tmp_path, "--sucho", "konfiguracja").stdout
    assert "merge-base --is-ancestor pw/p2-jedno-zrodlo main" in tekst
    assert tekst.index("danaco-config-deploy --check") < tekst.index("danaco-config-deploy --deploy")
    assert tekst.index("danaco-config-deploy --deploy") < tekst.index("caddy validate")
    assert tekst.index("caddy validate") < tekst.index("systemctl reload danaco-caddy")
    assert "systemctl enable" not in tekst


def test_wydanie_nexus_accounts_poprzedza_nexus_home(tmp_path: Path) -> None:
    tekst = _uruchom(tmp_path, "--sucho", "wydanie", "nexus-home").stdout
    assert "wydanie-nexus-accounts.ok" in tekst


def test_faza_odmawia_bez_znacznika_poprzedniej_fazy(tmp_path: Path) -> None:
    wynik = _uruchom(tmp_path, "konfiguracja")
    assert wynik.returncode == 1
    assert "poprzednia faza bez sukcesu: stan" in _tekst(wynik)


def test_wydanie_aplikacji_wymaga_znacznika_poprzedniej_aplikacji(tmp_path: Path) -> None:
    znaczniki = tmp_path / "znaczniki"
    znaczniki.mkdir()
    (znaczniki / "wydanie-nexus-accounts.ok").write_text("x\n", encoding="utf-8")
    assert _uruchom(tmp_path, "--sucho", "wydanie", "nexus").returncode == 0
    wynik = _uruchom(tmp_path, "wydanie", "nexus")
    assert wynik.returncode == 1 and "wydanie-nexus-home" in _tekst(wynik)


def test_stripe_wykonaj_bez_przegladu_listy_odmawia(tmp_path: Path) -> None:
    znaczniki = tmp_path / "znaczniki"
    znaczniki.mkdir()
    (znaczniki / "stripe-proba.ok").write_text("x\n", encoding="utf-8")
    wynik = _uruchom(tmp_path, "stripe-wykonaj")
    assert wynik.returncode == 1
    assert "brak listy z fazy stripe-proba" in _tekst(wynik)


def test_nieznana_faza_i_nieznana_aplikacja(tmp_path: Path) -> None:
    assert _uruchom(tmp_path, "--sucho", "nic").returncode == 1
    wynik = _uruchom(tmp_path, "--sucho", "wydanie", "nic")
    assert wynik.returncode == 1 and "podaj element" in _tekst(wynik)
