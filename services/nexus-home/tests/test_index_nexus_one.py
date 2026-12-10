# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_index_nexus_one.py
# Responsibility:   Implements test_index_nexus_one.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kopiowanie wykazu pobrań Nexus One na stronę: ``tools/nexus-home/index-nexus-one.py``."""

from __future__ import annotations

import importlib.util
import json
from pathlib import Path
from types import ModuleType

import pytest
from product_root import product_root

SKRYPT = product_root() / "deploy" / "index-nexus-one.py"
SUMA = "a" * 64
SKLEP = "https://play.google.com/store/apps/details?id=pl.danaco.nexusone"


@pytest.fixture
def skrypt(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> ModuleType:
    specyfikacja = importlib.util.spec_from_file_location("wykaz_nexus_one", SKRYPT)
    assert specyfikacja is not None and specyfikacja.loader is not None
    modul = importlib.util.module_from_spec(specyfikacja)
    specyfikacja.loader.exec_module(modul)
    monkeypatch.setattr(modul, "CEL", tmp_path / "nexus-one.json")
    return modul


def _wykaz(pliki: list[dict]) -> dict:
    return {
        "wersje": [{"wersja": "1.0.0", "data": "2026-10-20", "zmiany": ["Pierwsze wydanie."], "pliki": pliki}]
    }


def _apk() -> dict:
    return {
        "system": "android",
        "architektura": "arm64",
        "rodzaj": "apk",
        "nazwa": "NexusOne.apk",
        "adres": "https://api.danaco-nexus.pl/nexus-one2/update/repo/android/NexusOne.apk",
        "sha256": SUMA,
        "rozmiar": 1234,
    }


def test_apk_i_sklep_trafiaja_na_strone_a_obce_rodzaje_nie(skrypt: ModuleType, tmp_path: Path) -> None:
    zrodlo = tmp_path / "wydania.json"
    sklep = {"system": "android", "architektura": "arm64", "rodzaj": "sklep", "adres": SKLEP}
    inny = {"system": "linux", "architektura": "x64", "rodzaj": "deb", "adres": "https://x.example/a.deb"}
    zrodlo.write_text(json.dumps(_wykaz([_apk(), sklep, inny])), encoding="utf-8")

    assert skrypt.main([str(zrodlo)]) == 0

    zapisany = json.loads(skrypt.CEL.read_text(encoding="utf-8"))
    pliki = zapisany["wersje"][0]["pliki"]
    assert [plik["rodzaj"] for plik in pliki] == ["apk", "sklep"]
    assert pliki[1] == sklep and pliki[0]["sha256"] == SUMA
    assert skrypt.main([str(zrodlo), "--sprawdz"]) == 0


@pytest.mark.parametrize(
    "zmiana",
    [
        {"rodzaj": "sklep", "adres": "http://play.google.com/x"},
        {"sha256": "krotka"},
        {"rozmiar": 0},
    ],
)
def test_bledny_wpis_zatrzymuje_zapis(skrypt: ModuleType, tmp_path: Path, zmiana: dict) -> None:
    plik = {**_apk(), **zmiana}
    if plik["rodzaj"] == "sklep":
        plik = {"system": "android", "architektura": "arm64", **zmiana}
    zrodlo = tmp_path / "wydania.json"
    zrodlo.write_text(json.dumps(_wykaz([plik])), encoding="utf-8")

    assert skrypt.main([str(zrodlo)]) == 1
    assert not skrypt.CEL.exists()


def test_sprawdzenie_wykrywa_rozbieznosc(skrypt: ModuleType, tmp_path: Path) -> None:
    zrodlo = tmp_path / "wydania.json"
    zrodlo.write_text(json.dumps(_wykaz([_apk()])), encoding="utf-8")
    skrypt.CEL.write_text('{"wersje": []}\n', encoding="utf-8")
    assert skrypt.main([str(zrodlo), "--sprawdz"]) == 1


def test_domyslny_cel_to_plik_strony() -> None:
    """Bez podmiany skrypt pisze do wykazu, który czyta strona Home, a nie obok katalogu narzędzi."""
    specyfikacja = importlib.util.spec_from_file_location("wykaz_nexus_one_cel", SKRYPT)
    assert specyfikacja is not None and specyfikacja.loader is not None
    modul = importlib.util.module_from_spec(specyfikacja)
    specyfikacja.loader.exec_module(modul)
    assert modul.CEL == product_root() / "strona" / "download" / "nexus-one.json"
    assert modul.CEL.is_file()


# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
