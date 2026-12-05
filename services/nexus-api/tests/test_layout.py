# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_layout.py
# Responsibility:   Implements test_layout.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Układ katalogów etapów (``nexus.layout``): układ projektu i poprzedni, wyznaczane z katalogu danych."""

from __future__ import annotations

from pathlib import Path

import pytest

from nexus import layout as uklad


@pytest.mark.parametrize(
    ("dane", "etap", "konfiguracja", "dowiazanie", "inny"),
    [
        (
            "p/environments/production/nexus/data",
            "produkcja",
            "p/environments/production/nexus/config",
            "p/environments/production/nexus/current",
            "p/environments/staging/nexus",
        ),
        (
            "p/environments/staging/nexus/data",
            "przedsionek",
            "p/environments/staging/nexus/config",
            "p/environments/staging/nexus/current",
            "p/environments/production/nexus",
        ),
        (
            "p/nexus/produkcja/dane",
            "produkcja",
            "p/nexus/produkcja/konfiguracja",
            "p/nexus/produkcja/biezaca",
            "p/nexus/przedsionek",
        ),
        (
            "p/nexus/przedsionek/dane",
            "przedsionek",
            "p/nexus/przedsionek/konfiguracja",
            "p/nexus/przedsionek/wersja",
            "p/nexus/produkcja",
        ),
    ],
)
def test_uklad_etapu_z_katalogu_danych(
    dane: str, etap: str, konfiguracja: str, dowiazanie: str, inny: str
) -> None:
    wynik = uklad.uklad_etapu(Path(dane))
    assert wynik is not None
    assert (wynik.etap, wynik.konfiguracja, wynik.dowiazanie) == (etap, Path(konfiguracja), Path(dowiazanie))
    drugi = "przedsionek" if etap == "produkcja" else "produkcja"
    assert wynik.katalog_etapu(drugi) == Path(inny)
    assert wynik.dane_etapu(drugi) == Path(inny) / Path(dane).name


@pytest.mark.parametrize("dane", ["dane/app", "/tmp/x/data", "p/environments/inny/nexus/data"])
def test_katalog_poza_ukladem_etapow(dane: str, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("DANACO_NEXUS_1_CONFIGURATION_DIR", raising=False)
    assert uklad.uklad_etapu(Path(dane)) is None
    assert uklad.katalog_konfiguracji(Path(dane)) == Path(dane).parent / "konfiguracja"


def test_zmienna_nadpisuje_katalog_konfiguracji(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    monkeypatch.setenv("DANACO_NEXUS_1_CONFIGURATION_DIR", str(tmp_path / "sekrety"))
    assert uklad.katalog_konfiguracji("p/environments/production/nexus/data") == tmp_path / "sekrety"


@pytest.mark.parametrize(
    ("dane", "sekrety"),
    [
        ("p/environments/production/nexus/data", "/opt/test-secrets/nexus/production"),
        ("p/environments/staging/nexus/data", "/opt/test-secrets/nexus/staging"),
        # Poprzedni układ i katalog poza układem etapów: sekrety zostają w konfiguracji.
        ("p/nexus/produkcja/dane", "p/nexus/produkcja/konfiguracja"),
        ("dane/app", "dane/konfiguracja"),
    ],
)
def test_katalog_sekretow_etapu(dane: str, sekrety: str, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("DANACO_NEXUS_1_CONFIGURATION_DIR", raising=False)
    monkeypatch.delenv("DANACO_NEXUS_1_SECRETS_DIR", raising=False)
    assert uklad.katalog_sekretow(Path(dane)) == Path(sekrety)


def test_zmienna_nadpisuje_korzen_sekretow(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    monkeypatch.setenv("DANACO_NEXUS_1_SECRETS_DIR", str(tmp_path / "sekrety"))
    assert uklad.katalog_sekretow("p/environments/staging/nexus/data") == tmp_path / "sekrety" / "staging"


def test_uklad_projektu_ma_pierwszenstwo_przed_poprzednim(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setattr(uklad, "PROJEKT_DIR", tmp_path)
    # Platforma drzewa kodu (monorepo) ma pierwszeństwo; tu sprawdzamy wybór między układami projektu.
    monkeypatch.setattr(uklad, "PLATFORMA_DRZEWA", tmp_path / "brak")
    for zmienna in (
        "DANACO_NEXUS_1_PRODUCTION_DIR",
        "DANACO_NEXUS_1_PLATFORMA_DIR",
        "DANACO_NEXUS_1_VERSIONS_DIR",
    ):
        monkeypatch.delenv(zmienna, raising=False)
    (tmp_path / "nexus" / "produkcja").mkdir(parents=True)
    (tmp_path / "nexus" / "wersje").mkdir()
    (tmp_path / "repozytorium" / "platforma").mkdir(parents=True)
    assert uklad.dowiazanie_produkcji() == tmp_path / "nexus" / "produkcja" / "biezaca"
    assert uklad.magazyn_wersji_produkcji() == tmp_path / "nexus" / "wersje"
    assert uklad.katalog_platformy() == tmp_path / "repozytorium" / "platforma"

    (tmp_path / "environments" / "production" / "nexus").mkdir(parents=True)
    (tmp_path / "releases" / "nexus").mkdir(parents=True)
    (tmp_path / "repository" / "platforma").mkdir(parents=True)
    assert uklad.dowiazanie_produkcji() == tmp_path / "environments" / "production" / "nexus" / "current"
    assert uklad.magazyn_wersji_produkcji() == tmp_path / "releases" / "nexus"
    assert uklad.katalog_platformy() == tmp_path / "repository" / "platforma"


def test_dowiazania_etapow_obu_ukladow(tmp_path: Path) -> None:
    assert uklad.dowiazania_etapow(tmp_path / "releases" / "nexus") == (
        ("produkcja", tmp_path / "environments" / "production" / "nexus" / "current"),
        ("przedsionek", tmp_path / "environments" / "staging" / "nexus" / "current"),
    )
    assert uklad.dowiazania_etapow(tmp_path / "nexus" / "wersje") == (
        ("produkcja", tmp_path / "nexus" / "produkcja" / "biezaca"),
        ("przedsionek", tmp_path / "nexus" / "przedsionek" / "wersja"),
    )
    assert (
        uklad.magazyn_wersji(tmp_path / "releases" / "nexus" / "20261010-000000-abc")
        == tmp_path / "releases" / "nexus"
    )
    assert uklad.magazyn_wersji(tmp_path / "repozytorium" / "nexus") is None

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
