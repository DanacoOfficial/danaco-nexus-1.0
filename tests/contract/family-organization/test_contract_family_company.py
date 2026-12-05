# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/contract/family-organization/test_contract_family_company.py
# Responsibility:   Implements test_contract_family_company.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Umowa rodzin, organizacji i zasad profilu: poprawność specyfikacji i zgodność trzech stron.

Strony umowy sprawdzamy w ich źródłach: Nexus (trasy wewnętrzne, katalog zasad, zasady dziecka)
i Nexus Home (klient panelu). Katalogi repozytoriów: ``DANACO_NEXUS_1_CODE`` (nexus) i ``DANACO_NEXUS_1_HOME_CODE``
(nexus-home), opcjonalne nadpisania; domyślnie komponenty z korzenia monorepo.
"""

from __future__ import annotations

import functools
import importlib.util
import os
import re
import sys
from pathlib import Path
from typing import Any

import pytest
import yaml
from jsonschema import Draft202012Validator
from openapi_spec_validator import validate

SPECYFIKACJA = Path(__file__).resolve().parent.parent / "openapi.yaml"
#: Korzeń monorepo (umowy/<umowa>/testy/<plik> -> korzeń); nadpisania: NEXUS_*_KOD.
KORZEN = Path(__file__).resolve().parents[3]
NEXUS = Path(os.environ.get("DANACO_NEXUS_1_CODE", KORZEN / "nexus")) / "backend/nexus"
HOME = Path(os.environ.get("DANACO_NEXUS_1_HOME_CODE", KORZEN / "nexus-home")) / "backend/nexus_home"
PREFIKS = "/api/internal/accounts/{sub}"
METODY = ("get", "post", "put", "patch", "delete")


def _zrodlo(sciezka: Path) -> str:
    if not sciezka.is_file():
        pytest.fail(f"brak źródła strony umowy: {sciezka}")
    return sciezka.read_text(encoding="utf-8")


@pytest.fixture(scope="module")
def specyfikacja() -> dict[str, Any]:
    return yaml.safe_load(SPECYFIKACJA.read_text(encoding="utf-8"))


def _wewnetrzne(specyfikacja: dict[str, Any]) -> set[tuple[str, str]]:
    return {
        (metoda.upper(), sciezka.removeprefix(PREFIKS))
        for sciezka, elementy in specyfikacja["paths"].items()
        if sciezka.startswith(PREFIKS)
        for metoda in elementy
        if metoda in METODY
    }


def test_specyfikacja_jest_poprawnym_openapi_31(specyfikacja: dict[str, Any]) -> None:
    assert specyfikacja["openapi"].startswith("3.1")
    validate(specyfikacja)


def test_kazda_operacja_ma_stan_i_unikalny_identyfikator(specyfikacja: dict[str, Any]) -> None:
    operacje = [
        (sciezka, metoda, opis)
        for sciezka, elementy in specyfikacja["paths"].items()
        for metoda, opis in elementy.items()
        if metoda in METODY
    ]
    identyfikatory = [opis["operationId"] for _, _, opis in operacje]
    assert len(identyfikatory) == len(set(identyfikatory))
    for sciezka, metoda, opis in operacje:
        assert opis["x-stan"] in ("zaimplementowane", "zaproponowane"), (sciezka, metoda)


def test_trasy_wewnetrzne_nexusa_sa_dokladnie_trasami_umowy(specyfikacja: dict[str, Any]) -> None:
    zrodlo = _zrodlo(NEXUS / "api/modules/families_organizations_internal.py")
    assert f'prefix="{PREFIKS}"' in zrodlo
    trasy = {
        (metoda.upper(), sciezka)
        for metoda, sciezka in re.findall(r'^@router\.(get|post|put|patch|delete)\("([^"]+)"', zrodlo, re.M)
    }
    assert trasy == _wewnetrzne(specyfikacja)


def test_naglowek_sekretu_zgodny_po_obu_stronach(specyfikacja: dict[str, Any]) -> None:
    schemat = specyfikacja["components"]["securitySchemes"]["sekretWewnetrzny"]
    assert schemat["in"] == "header"
    nexus = re.search(
        r'^NAGLOWEK_SEKRETU = "([^"]+)"',
        _zrodlo(NEXUS / "api/modules/families_organizations_internal.py"),
        re.M,
    )
    home = re.search(r'^NAGLOWEK_NEXUSA = "([^"]+)"', _zrodlo(HOME / "family_company.py"), re.M)
    assert nexus and home and nexus.group(1) == home.group(1) == schemat["name"]


def test_panel_home_wola_dokladnie_trasy_umowy(specyfikacja: dict[str, Any]) -> None:
    assert 'f"/api/internal/accounts/{sub}{sciezka}"' in _zrodlo(HOME / "family_company.py")
    zrodlo = _zrodlo(HOME / "api/family_company.py")
    wywolania = {
        (metoda, sciezka)
        for metoda, sciezka in re.findall(r'_nexus\(\s*request,\s*user,\s*"([A-Z]+)",\s*f?"([^"]+)"', zrodlo)
    }
    assert wywolania == _wewnetrzne(specyfikacja)


@functools.cache
def _katalog() -> Any:
    """Ładuje ``catalog_rules.py`` z pliku (bez importu pakietu ``nexus``), raz na sesję testów."""
    sciezka = NEXUS / "nexus_one/catalog_rules.py"
    nazwa = "umowa_rodzina_firma_katalog_zasad"
    spec = importlib.util.spec_from_file_location(nazwa, sciezka)
    assert spec and spec.loader
    modul = importlib.util.module_from_spec(spec)
    # Dataclassy szukają modułu klasy w sys.modules (Python 3.13), więc wpis musi istnieć
    # przed wykonaniem modułu.
    sys.modules[nazwa] = modul
    try:
        spec.loader.exec_module(modul)
    except BaseException:
        sys.modules.pop(nazwa, None)
        raise
    return modul


def test_katalog_zasad_spelnia_schemat_umowy(specyfikacja: dict[str, Any]) -> None:
    walidator = Draft202012Validator(
        {"$ref": "#/components/schemas/KatalogZasad", "components": specyfikacja["components"]}
    )
    walidator.validate(_katalog().katalog_json())


def test_zasady_skladane_dla_dziecka_leza_w_katalogu() -> None:
    nazwy = {wpis["nazwa"] for wpis in _katalog().katalog_json()["zasady"]}
    zrodlo = _zrodlo(NEXUS / "families_organizations/family.py")
    uzyte = set(re.findall(r'wynik\["([A-Za-z]+)"\]', zrodlo)) | set(
        re.findall(r'wynik: dict\[str, Any\] = \{"([A-Za-z]+)"', zrodlo)
    )
    assert uzyte >= {
        "URLBlocklist",
        "URLAllowlist",
        "ForceGoogleSafeSearch",
        "IncognitoModeAvailability",
        "DeveloperToolsAvailability",
    }
    assert uzyte <= nazwy


def test_kody_bledow_z_umowy_istnieja_w_kodzie_nexusa(specyfikacja: dict[str, Any]) -> None:
    zrodlo = _zrodlo(NEXUS / "families_organizations/family.py") + _zrodlo(
        NEXUS / "families_organizations/organizations.py"
    )
    opis = specyfikacja["components"]["responses"]["Konflikt"]["description"]
    for kod in re.findall(r"`([a-z_]+)`", opis):
        assert f'"{kod}"' in zrodlo, kod


def test_godziny_dostepu_zgodne_z_nexusem(specyfikacja: dict[str, Any]) -> None:
    schematy = specyfikacja["components"]
    pole = schematy["schemas"]["UstawieniaDziecka"]["properties"]["godziny_dostepu"]
    najwiecej = next(wariant["maxItems"] for wariant in pole["oneOf"] if wariant.get("type") == "array")
    zrodlo = _zrodlo(NEXUS / "families_organizations/family.py")
    assert f"NAJWIECEJ_OKIEN_DOSTEPU = {najwiecej}" in zrodlo
    assert '"godziny_dostepu": (' in zrodlo
    walidator = Draft202012Validator({"$ref": "#/components/schemas/OknoDostepu", "components": schematy})
    assert walidator.is_valid({"days": [1, 2, 3, 4, 5], "from": "15:00", "to": "24:00"})
    for bledne in (
        {"days": [], "from": "08:00", "to": "09:00"},
        {"days": [0], "from": "08:00", "to": "09:00"},
        {"days": [1, 1], "from": "08:00", "to": "09:00"},
        {"days": [1], "from": "24:30", "to": "09:00"},
        {"days": [1], "from": "8:00", "to": "09:00"},
        {"days": [1], "from": "08:00"},
    ):
        assert not walidator.is_valid(bledne), bledne

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
