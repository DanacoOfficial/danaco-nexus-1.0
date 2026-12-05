# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/contract/accounts/test_specification.py
# Responsibility:   Implements test_specification.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Sama specyfikacja: poprawność OpenAPI 3.1, oznaczenie stanu wdrożenia i zgodność ze stałymi Home."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any

import pytest
from nexus_accounts.oidc.clients import APLIKACJE, KLIENCI, ZAKRESY, ZASOBY
from openapi_spec_validator import validate

#: Korzeń monorepo (umowy/konta/testy/<plik> -> korzeń); nadpisanie ścieżki Home: DANACO_NEXUS_1_HOME_CODE.
KORZEN = Path(__file__).resolve().parents[3]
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
            powod = "odbiór SAML czeka na zatwierdzoną bibliotekę podpisu XML"
            assert opis["x-stan"] == "zaproponowane", powod


def test_stale_home_zgadzaja_sie_z_umowa(specyfikacja: dict[str, Any]) -> None:
    schematy = specyfikacja["components"]["schemas"]
    assert tuple(schematy["Aplikacja"]["enum"]) == APLIKACJE
    assert set(schematy["IdentyfikatorKlienta"]["enum"]) == set(KLIENCI)
    assert tuple(schematy["Zakres"]["enum"]) == ZAKRESY
    assert set(schematy["ZadanieTokenu"]["properties"]["resource"]["enum"]) == set(ZASOBY)


def test_plany_i_uslugi_zgadzaja_sie_z_katalogiem_home(specyfikacja: dict[str, Any]) -> None:
    from nexus_home.access import PLANY_UPRAWNIAJACE
    from nexus_home.payments.plans import KATALOG_WG_KODU, KOD_DLA_APLIKACJI, USLUGA_AGENT

    schematy = specyfikacja["components"]["schemas"]
    # Wewnętrzne plany ręczne (na przykład pro_goscinny) aplikacje widzą pod kodem z KOD_DLA_APLIKACJI,
    # więc nie są w umowie.
    plany_umowy = set(KATALOG_WG_KODU) - set(KOD_DLA_APLIKACJI)
    assert set(schematy["KodPlanu"]["enum"]) == plany_umowy
    assert schematy["Usluga"]["enum"] == [USLUGA_AGENT]
    krotnosci = {p.krotnosc_agenta for kod, p in KATALOG_WG_KODU.items() if kod not in KOD_DLA_APLIKACJI}
    assert set(schematy["KrotnoscAgenta"]["enum"]) == krotnosci
    assert PLANY_UPRAWNIAJACE <= set(schematy["KodPlanu"]["enum"])
    assert {kod for kod, p in KATALOG_WG_KODU.items() if USLUGA_AGENT in p.uslugi} >= PLANY_UPRAWNIAJACE


def test_oswiadczenia_tokenow_bez_pol_planu(specyfikacja: dict[str, Any]) -> None:
    pola = specyfikacja["components"]["schemas"]["PolaKonta"]
    assert not [nazwa for nazwa in pola["properties"] if nazwa.startswith("nexus_")]
    assert pola["required"] == ["sub"]


@pytest.mark.parametrize(
    "nazwa", ["TokenDostepu", "TokenId", "TokenWylogowania", "OswiadczeniaKonta", "PolaKonta"]
)
def test_schematy_tokenow_istnieja(specyfikacja: dict[str, Any], nazwa: str) -> None:
    assert nazwa in specyfikacja["components"]["schemas"]


ZDARZENIA_KONTA = ("konto_usuniete", "dane_ponad_plan_do_usuniecia")


def test_zdarzenia_konta_maja_nazwy_i_pola_z_decyzji_35_i_36(specyfikacja: dict[str, Any]) -> None:
    zdarzenie = specyfikacja["components"]["schemas"]["ZdarzenieKonta"]
    assert tuple(zdarzenie["properties"]["zdarzenie"]["enum"]) == ZDARZENIA_KONTA
    assert set(zdarzenie["required"]) == {"id", "zdarzenie", "sub", "czas"}
    # Dane ponad plan niosą plan bezpłatny i jego limity; usunięcie konta nie niesie niczego poza tożsamością.
    assert zdarzenie["properties"]["plan_docelowy"]["$ref"].endswith("/KodPlanu")
    limity = zdarzenie["properties"]["limity"]
    assert set(limity["required"]) == {"przestrzen_mb", "zadania_rownolegle"}
    assert zdarzenie["then"]["required"] == ["plan_docelowy", "limity"]
    assert zdarzenie["if"]["properties"]["zdarzenie"]["const"] == "dane_ponad_plan_do_usuniecia"
    webhook = specyfikacja["webhooks"]["zdarzeniaKonta"]["post"]
    assert webhook["security"] == [{"sekretUslugi": []}]
    assert specyfikacja["components"]["securitySchemes"]["sekretUslugi"]["name"] == "X-Nexus-Sekret"
    opis = webhook["description"]
    assert "natychmiast" in opis and "dziennik" in opis and "30 dniach" in opis
    assert "/api/internal/account-events" in opis and "/internal/account-events" in opis
    assert "wykonano: false" in opis and "422" in opis and "200, 202 albo 204" in opis
    assert {"200", "202", "204", "401", "409", "422"} <= set(webhook["responses"])
    assert "odmowa trwała" in opis.lower() and "400, 404, 410 i 422" in opis
    assert "zadania_trwaja" in webhook["responses"]["409"]["description"]
    assert "legal-hold" in webhook["responses"]["409"]["description"]
    assert "ponawialna" in webhook["responses"]["409"]["description"]


def test_rejestracja_wymaga_adresu_w_domenie_poczty_i_wyboru_planu(specyfikacja: dict[str, Any]) -> None:
    rejestracja = specyfikacja["components"]["schemas"]["RejestracjaKonta"]
    # Kod Home: wymagane hasło i zgoda; adres jako `adres`, `nazwa` albo dawne `email`;
    # `name` i `plan` opcjonalne.
    assert set(rejestracja["required"]) == {"password", "zgoda"}
    pola = {"adres", "nazwa", "email", "name", "plan", "okres", "captchaToken", "captcha"}
    pola |= {"email_kontaktowy", "next"}
    assert pola <= set(rejestracja["properties"])
    warianty = {tuple(wariant["required"]) for wariant in rejestracja["anyOf"]}
    assert warianty == {("adres",), ("nazwa",), ("email",)}
    assert rejestracja["properties"]["adres"]["pattern"] == "@nexus\\.mail\\.pl$"
    assert "enum" not in rejestracja["properties"]["plan"]
    operacja = specyfikacja["paths"]["/api/account/registration"]["post"]
    assert {"201", "403", "409", "422", "503"} <= set(operacja["responses"])
    odpowiedz = operacja["responses"]["201"]["content"]["application/json"]["schema"]
    assert {"dalej", "plan_do_zakupu", "platnosc_url"} <= set(odpowiedz["properties"])
    assert "nie sesją Stripe" in operacja["description"]
    dostepnosc = specyfikacja["paths"]["/api/account/address/availability"]["get"]
    assert {"200", "404", "422", "429"} <= set(dostepnosc["responses"])


def test_limity_planu_nie_zawieraja_limitow_poczty(specyfikacja: dict[str, Any]) -> None:
    """Decyzja 37: poczta bez limitów wysyłania, odbierania i korzystania ze skrzynki."""
    wlasciwosci = set(specyfikacja["components"]["schemas"]["LimityPlanu"]["properties"])
    slowa = ("wysylka", "poczta", "odbior")
    pocztowe = {nazwa for nazwa in wlasciwosci if any(slowo in nazwa for slowo in slowa)}
    assert not pocztowe


def test_propozycje_rejestracji_i_zdarzen_zmienia_sie_w_zaimplementowane_razem_z_kodem_home(
    specyfikacja: dict[str, Any],
) -> None:
    """Gdy kod Home zdefiniuje zdarzenia konta, ten test przypomni o zmianie `x-stan` w umowie."""
    backend = Path(os.environ.get("DANACO_NEXUS_1_HOME_CODE", KORZEN / "nexus-home")) / "backend"
    zrodla = "\n".join(
        plik.read_text(encoding="utf-8")
        for pakiet in ("nexus_home", "nexus_accounts")
        for plik in (backend / pakiet).rglob("*.py")
    )
    w_kodzie = all(f'"{nazwa}"' in zrodla for nazwa in ZDARZENIA_KONTA)
    stan = specyfikacja["webhooks"]["zdarzeniaKonta"]["post"]["x-stan"]
    assert stan == ("zaimplementowane" if w_kodzie else "zaproponowane")


def test_dostep_niesie_powierzenie_a_stan_rejestracji_tresc_zgody(specyfikacja: dict[str, Any]) -> None:
    """Umowy powierzenia (decyzja 73): `powierzenie` w dostępie, `zgoda_rejestracji` w stanie rejestracji."""
    dostep = specyfikacja["components"]["schemas"]["Dostep"]
    assert "powierzenie" in dostep["required"]
    wariant = dostep["properties"]["powierzenie"]["oneOf"][0]
    assert set(wariant["required"]) == {"wersja_regulaminu", "wersja_polityki", "at"}
    assert {"type": "null"} in dostep["properties"]["powierzenie"]["oneOf"]
    operacja = specyfikacja["paths"]["/api/account/state"]["get"]
    stan = operacja["responses"]["200"]["content"]["application/json"]["schema"]
    assert "zgoda_rejestracji" in stan["required"]
    assert stan["properties"]["zgoda_rejestracji"]["type"] == "string"
    assert operacja["x-stan"] == "zaimplementowane"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
