"""Sama specyfikacja: poprawność OpenAPI 3.1, oznaczenie stanu wdrożenia i zgodność ze stałymi Home."""

from __future__ import annotations

from typing import Any

import pytest
from nexus_home.oidc.klienci import APLIKACJE, KLIENCI, ZAKRESY, ZASOBY
from openapi_spec_validator import validate

METODY = ("get", "post", "put", "patch", "delete")


def _operacje(specyfikacja: dict[str, Any]) -> list[tuple[str, str, dict[str, Any]]]:
    wynik = [
        (sciezka, metoda, opis)
        for sciezka, elementy in specyfikacja["paths"].items()
        for metoda, opis in elementy.items()
        if metoda in METODY
    ]
    wynik += [
        (f"webhook:{nazwa}", metoda, opis)
        for nazwa, elementy in specyfikacja.get("webhooks", {}).items()
        for metoda, opis in elementy.items()
        if metoda in METODY
    ]
    return wynik


def test_specyfikacja_jest_poprawnym_openapi_31(specyfikacja: dict[str, Any]) -> None:
    assert specyfikacja["openapi"].startswith("3.1")
    validate(specyfikacja)


def test_kazda_operacja_ma_stan_wdrozenia_i_unikalny_identyfikator(specyfikacja: dict[str, Any]) -> None:
    operacje = _operacje(specyfikacja)
    identyfikatory = [opis["operationId"] for _, _, opis in operacje]
    assert len(identyfikatory) == len(set(identyfikatory))
    for sciezka, metoda, opis in operacje:
        assert opis["x-stan"] in ("zaimplementowane", "zaproponowane"), (sciezka, metoda)
        if sciezka == "/saml/{organizacja}/acs":
            assert opis["x-stan"] == "zaproponowane", "odbiór SAML czeka na zatwierdzoną bibliotekę podpisu XML"


def test_stale_home_zgadzaja_sie_z_umowa(specyfikacja: dict[str, Any]) -> None:
    schematy = specyfikacja["components"]["schemas"]
    assert tuple(schematy["Aplikacja"]["enum"]) == APLIKACJE
    assert set(schematy["IdentyfikatorKlienta"]["enum"]) == set(KLIENCI)
    assert tuple(schematy["Zakres"]["enum"]) == ZAKRESY
    assert set(schematy["ZadanieTokenu"]["properties"]["resource"]["enum"]) == set(ZASOBY)


def test_plany_i_uslugi_zgadzaja_sie_z_katalogiem_home(specyfikacja: dict[str, Any]) -> None:
    from nexus_home.oidc.roszczenia import PLANY_UPRAWNIAJACE
    from nexus_home.platnosci.plany import KATALOG_WG_KODU, USLUGA_AGENT

    schematy = specyfikacja["components"]["schemas"]
    assert set(schematy["KodPlanu"]["enum"]) == set(KATALOG_WG_KODU)
    assert schematy["Usluga"]["enum"] == [USLUGA_AGENT]
    assert set(schematy["KrotnoscAgenta"]["enum"]) == {p.krotnosc_agenta for p in KATALOG_WG_KODU.values()}
    nexus_plan = schematy["PolaKonta"]["properties"]["nexus_plan"]["enum"]
    assert set(nexus_plan) - {None} == PLANY_UPRAWNIAJACE


@pytest.mark.parametrize(
    "nazwa", ["TokenDostepu", "TokenId", "TokenWylogowania", "OswiadczeniaKonta", "PolaKonta"]
)
def test_schematy_tokenow_istnieja(specyfikacja: dict[str, Any], nazwa: str) -> None:
    assert nazwa in specyfikacja["components"]["schemas"]
