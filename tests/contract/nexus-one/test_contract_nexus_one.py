# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/contract/nexus-one/test_contract_nexus_one.py
# Responsibility:   Implements test_contract_nexus_one.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Umowa Nexus z aplikacjami (Nexus One): poprawność specyfikacji i zgodność z kodem obu stron.

Strony umowy sprawdzamy w ich źródłach: Nexus (trasy, zakresy, kody odmów) i Nexus One (klient przeglądarki).
Katalogi repozytoriów: ``DANACO_NEXUS_1_CODE`` (nexus), ``DANACO_NEXUS_1_HOME_CODE`` (nexus-home) i ``DANACO_NEXUS_1_ONE_CODE`` (nexus-one);
opcjonalne nadpisania; domyślnie komponenty z korzenia monorepo. Testy czytają źródła, nie uruchamiają aplikacji.
"""

from __future__ import annotations

import os
import re
import subprocess
from pathlib import Path
from typing import Any

import pytest
import yaml
from openapi_spec_validator import validate

SPECYFIKACJA = Path(__file__).resolve().parent.parent / "openapi.yaml"
SPECYFIKACJA_RODZINA_FIRMA = SPECYFIKACJA.parent.parent / "rodzina-firma/openapi.yaml"
#: Korzeń monorepo (umowy/<umowa>/testy/<plik> -> korzeń); nadpisania: NEXUS_*_KOD.
KORZEN = Path(__file__).resolve().parents[3]
NEXUS = Path(os.environ.get("DANACO_NEXUS_1_CODE", KORZEN / "nexus")) / "backend/nexus"
HOME = Path(os.environ.get("DANACO_NEXUS_1_HOME_CODE", KORZEN / "nexus-home")) / "backend/nexus_home"
ONE = Path(os.environ.get("DANACO_NEXUS_1_ONE_CODE", KORZEN / "nexus-one"))
METODY = ("get", "post", "put", "patch", "delete")
MODULY_TRAS = {
    "api/modules/nexus_one.py": None,
    "api/conversations.py": "nexus.assistant",
    "api/runs.py": "nexus.assistant",
    "api/modules/cloud.py": "nexus.cloud",
}
ZAKRESY_PUNKTOW_NEXUS_ONE = {
    "/api/nexus-one/uprawnienia": None,
    "/api/nexus-one/zasady-profilu": "nexus.browser_policy",
    "/api/nexus-one/chmura/dostep": "nexus.cloud",
    "/api/nexus-one/kalendarz/nastepne": "nexus.calendar",
    "/api/nexus-one/kalendarz/wydarzenia": "nexus.calendar",
}


def _zrodlo(sciezka: Path) -> str:
    if not sciezka.is_file():
        pytest.fail(f"brak źródła strony umowy: {sciezka}")
    return sciezka.read_text(encoding="utf-8")


@pytest.fixture(scope="module")
def specyfikacja() -> dict[str, Any]:
    return yaml.safe_load(SPECYFIKACJA.read_text(encoding="utf-8"))


def _operacje(specyfikacja: dict[str, Any]) -> list[tuple[str, str, dict[str, Any]]]:
    return [
        (metoda.upper(), sciezka, opis)
        for sciezka, elementy in specyfikacja["paths"].items()
        for metoda, opis in elementy.items()
        if metoda in METODY
    ]


def _trasy_umowy_rodzina_firma() -> set[tuple[str, str]]:
    """Operacje umowy rodzina-firma: ich trasy w routerze Nexus One nie należą do tej umowy."""
    specyfikacja = yaml.safe_load(SPECYFIKACJA_RODZINA_FIRMA.read_text(encoding="utf-8"))
    return {
        (metoda.upper(), sciezka)
        for sciezka, elementy in specyfikacja["paths"].items()
        for metoda in elementy
        if metoda in METODY
    }


def _normalizuj(sciezka: str) -> str:
    return re.sub(r"\{(run_id|conversation_id|share_id)\}", "{id}", sciezka)


def _trasy_kodu() -> dict[tuple[str, str], str | None]:
    """Trasy routerów Nexusa dla aplikacji: ``(METODA, ścieżka)`` z zakresem routera (albo ``None``)."""
    wynik: dict[tuple[str, str], str | None] = {}
    for plik, zakres in MODULY_TRAS.items():
        zrodlo = _zrodlo(NEXUS / plik)
        prefiks = re.search(r'APIRouter\(\s*prefix="([^"]+)"', zrodlo)
        assert prefiks, plik
        for metoda, sciezka in re.findall(r'^@router\.(get|post|put|patch|delete)\("([^"]*)"', zrodlo, re.M):
            wynik[(metoda.upper(), _normalizuj(prefiks.group(1) + sciezka))] = zakres
    return wynik


def test_specyfikacja_jest_poprawnym_openapi_31(specyfikacja: dict[str, Any]) -> None:
    assert specyfikacja["openapi"].startswith("3.1")
    validate(specyfikacja)


def test_kazda_operacja_ma_stan_klienta_i_unikalny_identyfikator(specyfikacja: dict[str, Any]) -> None:
    operacje = _operacje(specyfikacja)
    identyfikatory = [opis["operationId"] for _, _, opis in operacje]
    assert len(identyfikatory) == len(set(identyfikatory))
    for metoda, sciezka, opis in operacje:
        assert opis["x-stan"] in ("zaimplementowane", "zaproponowane"), (metoda, sciezka)
        assert opis["x-klient"] in ("przeglądarka", "poczta", "brak"), (metoda, sciezka)


def test_trasy_umowy_sa_dokladnie_trasami_nexusa(specyfikacja: dict[str, Any]) -> None:
    w_umowie = {(metoda, sciezka) for metoda, sciezka, _ in _operacje(specyfikacja)}
    w_kodzie = set(_trasy_kodu())
    assert w_umowie <= w_kodzie, sorted(w_umowie - w_kodzie)
    # Trasy routera Nexus One opisane w umowie rodzina-firma (np. GET /api/nexus-one/katalog-zasad) mają tam
    # jedynego właściciela i nie są duplikowane w tej umowie (zasady-profilu opisują obie umowy).
    brakujace = w_kodzie - w_umowie - _trasy_umowy_rodzina_firma()
    assert not brakujace, f"trasy Nexusa spoza umowy: {sorted(brakujace)}"


def test_zakresy_operacji_zgodne_z_routerami_nexusa(specyfikacja: dict[str, Any]) -> None:
    kod = _trasy_kodu()
    wszystkie = set(specyfikacja["components"]["securitySchemes"]["tokenHome"]["flows"]["authorizationCode"]["scopes"])
    for metoda, sciezka, opis in _operacje(specyfikacja):
        wymagane = {zakres for wymaganie in opis["security"] for zakresy in wymaganie.values() for zakres in zakresy}
        if sciezka in ZAKRESY_PUNKTOW_NEXUS_ONE:
            oczekiwany = ZAKRESY_PUNKTOW_NEXUS_ONE[sciezka]
            assert wymagane == ({oczekiwany} if oczekiwany else wszystkie), (metoda, sciezka)
        else:
            assert wymagane == {kod[(metoda, sciezka)]}, (metoda, sciezka)


def test_punkty_nexus_one_sprawdzaja_zakresy_z_umowy() -> None:
    zrodlo = _zrodlo(NEXUS / "api/modules/nexus_one.py")
    for zakres in ("nexus.cloud", "nexus.browser_policy", "nexus.calendar"):
        assert f'sprawdz_token_dostepu(request, "{zakres}")' in zrodlo
    assert "ZAKRESY_NEXUS_ONE" in zrodlo
    for plik, zakres in (("api/conversations.py", "nexus.assistant"), ("api/runs.py", "nexus.assistant"), ("api/modules/cloud.py", "nexus.cloud")):
        assert f'oidc_zakres("{zakres}")' in _zrodlo(NEXUS / plik)


def test_zakresy_umowy_to_zakresy_nexus_one_i_home(specyfikacja: dict[str, Any]) -> None:
    schemat = specyfikacja["components"]["securitySchemes"]["tokenHome"]
    zakresy = set(schemat["flows"]["authorizationCode"]["scopes"])
    kod = _zrodlo(NEXUS / "api/modules/nexus_one.py")
    blok = re.search(r"ZAKRESY_NEXUS_ONE = frozenset\(\s*\{([^}]+)\}", kod)
    assert blok
    assert zakresy == set(re.findall(r'"([a-z_.]+)"', blok.group(1)))
    home = _zrodlo(HOME.parent / "nexus_accounts/oidc/clients.py")
    for zakres in zakresy:
        assert f'"{zakres}"' in home, zakres


def test_kody_odmow_z_umowy_istnieja_w_kodzie_nexusa(specyfikacja: dict[str, Any]) -> None:
    schemat = specyfikacja["components"]["schemas"]["OdmowaUslugi"]["properties"]["kod"]["enum"]
    zrodla = _zrodlo(NEXUS / "home/service.py") + _zrodlo(NEXUS / "api/modules/nexus_one.py")
    for kod in schemat:
        assert f'"{kod}"' in zrodla, kod
    assert 'KOD_WYMAGANY_PLAN = "wymagany_plan_z_asystentem"' in _zrodlo(NEXUS / "home/assistant.py")
    for kod in ("chmura_konto_techniczne", "chmura_niedostepna", "kalendarz_niedostepny"):
        assert f'"{kod}"' in _zrodlo(NEXUS / "api/modules/nexus_one.py"), kod


def test_ograniczenia_pol_zgodne_z_modelami_nexusa(specyfikacja: dict[str, Any]) -> None:
    schematy = specyfikacja["components"]["schemas"]
    wydarzenie = schematy["NoweWydarzenie"]["properties"]
    kod = _zrodlo(NEXUS / "api/modules/nexus_one.py")
    assert f'tytul: str = Field(min_length=1, max_length={wydarzenie["tytul"]["maxLength"]})' in kod
    assert f'max_length={wydarzenie["miejsce"]["maxLength"]})' in kod
    assert f'max_length={wydarzenie["opis"]["maxLength"]:_})' in kod
    rozmowy = _zrodlo(NEXUS / "api/conversations.py")
    strona = schematy["KontekstStrony"]["properties"]
    assert f'adres: str = Field(max_length={strona["adres"]["maxLength"]})' in rozmowy
    assert f'tytul: str = Field("", max_length={strona["tytul"]["maxLength"]})' in rozmowy
    assert f'KONTEKST_STRONY_ZNAKOW = {strona["tekst"]["maxLength"]:_}' in rozmowy


def test_zdarzenia_strumienia_z_umowy_istnieja_w_kodzie_nexusa(specyfikacja: dict[str, Any]) -> None:
    opis = specyfikacja["components"]["schemas"]["ZdarzenieStrumienia"]["description"]
    zdarzenia = re.findall(r"`((?:run|text|thinking|tool|dopisek)\.[a-z_]+|notice|dopisek)`", opis)
    assert len(zdarzenia) >= 10
    zrodlo = "".join(plik.read_text(encoding="utf-8") for plik in (NEXUS).rglob("*.py"))
    for zdarzenie in set(zdarzenia):
        assert f'"{zdarzenie}"' in zrodlo, zdarzenie


def test_klient_nexus_one_wola_punkty_oznaczone_jako_przegladarka(specyfikacja: dict[str, Any]) -> None:
    sciezki = subprocess.run(
        ["git", "-C", str(ONE), "ls-files", "przegladarka", "infrastruktura/e2e"],
        capture_output=True,
        text=True,
        check=True,
    ).stdout.split()
    rozszerzenia = {".ts", ".java", ".cc", ".h", ".py", ".kt", ".js"}
    zrodla = "".join(
        (ONE / sciezka).read_text(encoding="utf-8", errors="ignore")
        for sciezka in sciezki
        if Path(sciezka).suffix in rozszerzenia and "node_modules" not in sciezka
    )
    for metoda, sciezka, opis in _operacje(specyfikacja):
        if opis["x-klient"] == "przeglądarka":
            assert sciezka.split("{")[0].rstrip("/") in zrodla, (metoda, sciezka)


def test_godziny_dostepu_zgodne_z_nexusem_i_przegladarka(specyfikacja: dict[str, Any]) -> None:
    pole = specyfikacja["components"]["schemas"]["ZasadyProfilu"]["properties"]["access_windows"]
    okno = specyfikacja["components"]["schemas"]["OknoDostepu"]
    rodzina_firma = yaml.safe_load(SPECYFIKACJA_RODZINA_FIRMA.read_text(encoding="utf-8"))
    assert okno == rodzina_firma["components"]["schemas"]["OknoDostepu"]
    rodziny = _zrodlo(NEXUS / "families_organizations/family.py")
    assert f"NAJWIECEJ_OKIEN_DOSTEPU = {pole['maxItems']}" in rodziny
    assert 'profil["access_windows"] = okna' in _zrodlo(NEXUS / "nexus_one/rules.py")
    profile = ONE / "przegladarka/browser/profiles"
    assert f"kMaxWindows = {pole['maxItems']};" in _zrodlo(profile / "access_windows.h")
    assert 'dict->Find("access_windows")' in _zrodlo(profile / "profile_policy_provider.cc")
    zrodlo_okien = _zrodlo(profile / "access_windows.cc")
    for klucz in okno["required"]:
        assert f'"{klucz}"' in zrodlo_okien, klucz

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
