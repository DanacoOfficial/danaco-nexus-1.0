"""Umowa rodzin, organizacji i zasad profilu: poprawność specyfikacji i zgodność trzech stron.

Strony umowy sprawdzamy w ich źródłach: Nexus (trasy wewnętrzne, katalog zasad, zasady dziecka)
i Nexus Home (klient panelu). Katalogi repozytoriów: ``NEXUS_KOD`` (nexus) i ``NEXUS_HOME_KOD``
(nexus-home); domyślnie repozytoria główne projektu.
"""

from __future__ import annotations

import importlib.util
import os
import re
from pathlib import Path
from typing import Any

import pytest
import yaml
from jsonschema import Draft202012Validator
from openapi_spec_validator import validate

SPECYFIKACJA = Path(__file__).resolve().parent.parent / "openapi.yaml"
KORZEN = (
    Path(os.environ.get("NEXUS_PROJEKT", "/danaco-nexus/danaco-projects/danaco-nexus-1.0")) / "repositories"
)
NEXUS = Path(os.environ.get("NEXUS_KOD", KORZEN / "nexus")) / "backend/nexus"
HOME = Path(os.environ.get("NEXUS_HOME_KOD", KORZEN / "nexus-home")) / "backend/nexus_home"
PREFIKS = "/api/wewnetrzne/konta/{sub}"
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
    zrodlo = _zrodlo(NEXUS / "api/modules/rodziny_organizacje_wewnetrzne.py")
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
        _zrodlo(NEXUS / "api/modules/rodziny_organizacje_wewnetrzne.py"),
        re.M,
    )
    home = re.search(r'^NAGLOWEK_NEXUSA = "([^"]+)"', _zrodlo(HOME / "rodzina_firma.py"), re.M)
    assert nexus and home and nexus.group(1) == home.group(1) == schemat["name"]


def test_panel_home_wola_dokladnie_trasy_umowy(specyfikacja: dict[str, Any]) -> None:
    assert 'f"/api/wewnetrzne/konta/{sub}{sciezka}"' in _zrodlo(HOME / "rodzina_firma.py")
    zrodlo = _zrodlo(HOME / "api/rodzina_firma.py")
    wywolania = {
        (metoda, sciezka)
        for metoda, sciezka in re.findall(r'_nexus\(\s*request,\s*user,\s*"([A-Z]+)",\s*f?"([^"]+)"', zrodlo)
    }
    assert wywolania == _wewnetrzne(specyfikacja)


def _katalog():  # type: ignore[no-untyped-def]
    sciezka = NEXUS / "nexus_one/katalog_zasad.py"
    modul = importlib.util.spec_from_file_location("katalog_zasad_umowy", sciezka)
    assert modul and modul.loader
    zaladowany = importlib.util.module_from_spec(modul)
    modul.loader.exec_module(zaladowany)
    return zaladowany


def test_katalog_zasad_spelnia_schemat_umowy(specyfikacja: dict[str, Any]) -> None:
    walidator = Draft202012Validator(
        {"$ref": "#/components/schemas/KatalogZasad", "components": specyfikacja["components"]}
    )
    walidator.validate(_katalog().katalog_json())


def test_zasady_skladane_dla_dziecka_leza_w_katalogu() -> None:
    nazwy = {wpis["nazwa"] for wpis in _katalog().katalog_json()["zasady"]}
    zrodlo = _zrodlo(NEXUS / "rodziny_organizacje/rodziny.py")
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
    zrodlo = _zrodlo(NEXUS / "rodziny_organizacje/rodziny.py") + _zrodlo(
        NEXUS / "rodziny_organizacje/organizacje.py"
    )
    opis = specyfikacja["components"]["responses"]["Konflikt"]["description"]
    for kod in re.findall(r"`([a-z_]+)`", opis):
        assert f'"{kod}"' in zrodlo, kod
