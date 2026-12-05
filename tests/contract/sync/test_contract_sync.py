# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/contract/sync/test_contract_sync.py
# Responsibility:   Implements test_contract_sync.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Umowa usuwania danych Sync: poprawność specyfikacji i zgodność obu stron (klient Nexus Home, serwer Sync).

Strony umowy sprawdzamy w ich źródłach w repozytoriach aplikacji projektu: klient — stałe modułu
``nexus_accounts/sync_deletion.py``, serwer — kontroler trasy wewnętrznej Sync Nexus One.
Katalogi repozytoriów:
``DANACO_NEXUS_1_HOME_CODE`` i ``DANACO_NEXUS_1_ONE_CODE`` (opcjonalne nadpisania); domyślnie ``nexus-home/`` i ``nexus-one/``
z korzenia monorepo.
"""

from __future__ import annotations

import os
import re
from pathlib import Path
from typing import Any

import pytest
import yaml
from openapi_spec_validator import validate

SPECYFIKACJA = Path(__file__).resolve().parent.parent / "openapi.yaml"
#: Korzeń monorepo (umowy/<umowa>/testy/<plik> -> korzeń); nadpisania: NEXUS_*_KOD.
KORZEN = Path(__file__).resolve().parents[3]
HOME = Path(os.environ.get("DANACO_NEXUS_1_HOME_CODE", KORZEN / "nexus-home")) / "backend/nexus_home"
ONE = Path(os.environ.get("DANACO_NEXUS_1_ONE_CODE", KORZEN / "nexus-one"))
KLIENT = HOME.parent / "nexus_accounts/sync_deletion.py"
SERWER = ONE / "sync/apps/api/src/sync/internal.controller.ts"
PANEL_KLIENT = HOME / "family_company.py"


@pytest.fixture(scope="module")
def specyfikacja() -> dict[str, Any]:
    return yaml.safe_load(SPECYFIKACJA.read_text(encoding="utf-8"))


@pytest.fixture(scope="module")
def usuwanie(specyfikacja: dict[str, Any]) -> dict[str, Any]:
    return specyfikacja["paths"]["/internal/accounts/{sub}/delete"]["post"]


def _zrodlo(sciezka: Path) -> str:
    if not sciezka.is_file():
        pytest.fail(f"brak źródła strony umowy: {sciezka}")
    return sciezka.read_text(encoding="utf-8")


def test_specyfikacja_jest_poprawnym_openapi_31(specyfikacja: dict[str, Any]) -> None:
    assert specyfikacja["openapi"].startswith("3.1")
    validate(specyfikacja)


def test_operacje_maja_stan_wdrozenia(specyfikacja: dict[str, Any]) -> None:
    for sciezka, metody in specyfikacja["paths"].items():
        for metoda, opis in metody.items():
            if metoda == "parameters":
                continue
            assert opis["x-stan"] in ("zaimplementowane", "zaproponowane"), (sciezka, metoda)


def test_naglowek_sekretu_zgodny_po_obu_stronach(specyfikacja: dict[str, Any]) -> None:
    schemat = specyfikacja["components"]["securitySchemes"]["sekretWewnetrzny"]
    assert schemat["in"] == "header"
    naglowek = schemat["name"]
    klient = re.search(r'^NAGLOWEK_SEKRETU = "([^"]+)"', _zrodlo(KLIENT), re.M)
    assert klient and klient.group(1) == naglowek
    assert f"@Headers('{naglowek.lower()}')" in _zrodlo(SERWER)


def test_potwierdzenia_i_limit_czasu_klienta(usuwanie: dict[str, Any]) -> None:
    zrodlo = _zrodlo(KLIENT)
    potwierdzenia = re.search(r"^POTWIERDZENIA = frozenset\(\{([^}]*)\}\)", zrodlo, re.M)
    assert potwierdzenia
    assert sorted(int(x) for x in potwierdzenia.group(1).split(",")) == sorted(usuwanie["x-potwierdzenia"])
    czas = re.search(r"^CZAS_ZADANIA_S = ([0-9.]+)", zrodlo, re.M)
    assert czas and float(czas.group(1)) == float(usuwanie["x-limit-czasu-s"])


def test_trasa_i_odpowiedz_serwera(usuwanie: dict[str, Any]) -> None:
    serwer = _zrodlo(SERWER)
    assert "@Controller('internal')" in serwer
    assert "@Post('konta/:sub/usun')" in serwer
    assert "@HttpCode(204)" in serwer
    assert "204" in usuwanie["responses"]
    assert "/internal/accounts/{owner}/delete" in _zrodlo(KLIENT)


def test_odbiornik_zdarzen_konta_zgodny_z_serwerem_i_klientem_home(specyfikacja: dict[str, Any]) -> None:
    operacja = specyfikacja["paths"]["/internal/account-events"]["post"]
    schemat = specyfikacja["components"]["securitySchemes"]["sekretZdarzenKonta"]
    assert schemat["in"] == "header" and schemat["name"] == "X-Nexus-Sekret"
    assert operacja["security"] == [{"sekretZdarzenKonta": []}]
    assert {"200", "204", "401", "422"} <= set(operacja["responses"])
    serwer = _zrodlo(SERWER)
    assert "@Post('zdarzenia-konta')" in serwer
    assert "@Headers('x-nexus-sekret')" in serwer
    assert "{ wykonano: false }" in serwer and "void reply.status(204)" in serwer
    # Sekret sprawdzany przed treścią: 401 wcześniej niż walidacja (422).
    powod = "zdarzenia konta mają własny sekret, inny niż X-Nexus-One-Sekret"
    assert "ZDARZENIA_KONTA_SEKRET" in serwer, powod
    sprawdzenie_sekretu = serwer.index("this.config.ZDARZENIA_KONTA_SEKRET")
    assert sprawdzenie_sekretu < serwer.index("accountEventSchema).transform(body)")
    klient = _zrodlo(HOME.parent / "nexus_accounts/app_events.py")
    assert 'NAGLOWEK_SEKRETU = "X-Nexus-Sekret"' in klient
    assert 'CEL_SYNC: "/internal/account-events"' in klient
    zdarzenie = operacja["requestBody"]["content"]["application/json"]["schema"]
    nazwy_zdarzen = set(zdarzenie["properties"]["zdarzenie"]["enum"])
    assert nazwy_zdarzen == {"konto_usuniete", "dane_ponad_plan_do_usuniecia"}
    assert set(zdarzenie["properties"]["limity"]["required"]) == {"przestrzen_mb", "zadania_rownolegle"}


def test_trasy_panelu_zgodne_z_serwerem_i_klientem(specyfikacja: dict[str, Any]) -> None:
    sciezka = specyfikacja["paths"]["/internal/accounts/{sub}/sync"]
    assert set(sciezka) >= {"get", "delete"}
    assert sciezka["delete"]["responses"].keys() >= {"204", "403"}
    serwer = _zrodlo(SERWER)
    assert "@Get('konta/:sub/sync')" in serwer
    assert "@Delete('konta/:sub/sync')" in serwer
    assert "/internal/accounts/{sub}/sync" in _zrodlo(PANEL_KLIENT)
    assert 'NAGLOWEK_SYNC = "X-Nexus-One-Sekret"' in _zrodlo(PANEL_KLIENT)


def test_odpowiedz_serwera_zgodna_ze_schematem_dane_sync(specyfikacja: dict[str, Any]) -> None:
    schemat = specyfikacja["components"]["schemas"]["DaneSync"]
    serwer = _zrodlo(SERWER)
    assert set(schemat["required"]) == {"types", "devices"}
    for pole in schemat["properties"]["devices"]["items"]["required"]:
        assert f"{pole}:" in serwer, pole


def test_pliki_sekretow_leza_w_katalogu_sekretow_serwera(specyfikacja: dict[str, Any]) -> None:
    opis = specyfikacja["info"]["description"]
    sciezki = re.findall(r"`(\$DANACO_NEXUS_1_SECRETS_DIR/[^`]+)`", opis)
    assert len(sciezki) == 4
    assert all(sciezka.startswith("$DANACO_NEXUS_1_SECRETS_DIR/") for sciezka in sciezki)
    assert "/produkcja/" not in opis and "konfiguracja/sekrety" not in opis

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
