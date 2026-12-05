# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/contract/assistant/test_contract_assistant.py
# Responsibility:   Implements test_contract_assistant.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Umowa asystenta Nexusa dla Nexus Mail: poprawność specyfikacji i zgodność obu stron.

Strony umowy sprawdzamy w ich źródłach: Nexus (routery rozmów i przebiegów), Nexus Home (odbiorcy tokenu)
i Nexus Mail (usługa asystenta, kod w ``nexus-mail/``). Katalogi komponentów: ``DANACO_NEXUS_1_CODE``,
``DANACO_NEXUS_1_HOME_CODE`` i ``DANACO_NEXUS_1_MAIL_CODE`` (opcjonalne nadpisania); domyślnie ``nexus/``, ``nexus-home/``
i ``nexus-mail/`` z korzenia monorepo. Testy czytają źródła, nie uruchamiają aplikacji.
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
NEXUS = Path(os.environ.get("DANACO_NEXUS_1_CODE", KORZEN / "nexus")) / "backend/nexus"
HOME = Path(os.environ.get("DANACO_NEXUS_1_HOME_CODE", KORZEN / "nexus-home")) / "backend/nexus_home"
MAIL = Path(os.environ.get("DANACO_NEXUS_1_MAIL_CODE", KORZEN / "nexus-mail")) / "asystent/apps/assistant/src"
METODY = ("get", "post", "put", "patch", "delete")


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


def _trasy(plik: str) -> set[tuple[str, str]]:
    zrodlo = _zrodlo(NEXUS / plik)
    prefiks = re.search(r'APIRouter\(\s*prefix="([^"]+)"', zrodlo)
    assert prefiks, plik
    return {
        (metoda.upper(), re.sub(r"\{(run_id|conversation_id)\}", "{id}", prefiks.group(1) + sciezka))
        for metoda, sciezka in re.findall(r'^@router\.(get|post|put|patch|delete)\("([^"]*)"', zrodlo, re.M)
    }


def test_specyfikacja_jest_poprawnym_openapi_31(specyfikacja: dict[str, Any]) -> None:
    assert specyfikacja["openapi"].startswith("3.1")
    validate(specyfikacja)


def test_kazda_operacja_ma_stan_klienta_i_unikalny_identyfikator(specyfikacja: dict[str, Any]) -> None:
    operacje = _operacje(specyfikacja)
    identyfikatory = [opis["operationId"] for _, _, opis in operacje]
    assert len(identyfikatory) == len(set(identyfikatory))
    for metoda, sciezka, opis in operacje:
        assert opis["x-stan"] in ("zaimplementowane", "zaproponowane"), (metoda, sciezka)
        assert opis["x-klient"] == "poczta", (metoda, sciezka)


def test_operacje_umowy_sa_trasami_nexusa_z_zakresem_asystenta(specyfikacja: dict[str, Any]) -> None:
    w_kodzie = _trasy("api/conversations.py") | _trasy("api/runs.py")
    assert {(metoda, sciezka) for metoda, sciezka, _ in _operacje(specyfikacja)} <= w_kodzie
    for plik in ("api/conversations.py", "api/runs.py"):
        assert 'oidc_zakres("nexus.assistant")' in _zrodlo(NEXUS / plik)
    for metoda, sciezka, opis in _operacje(specyfikacja):
        wymagania = [lista for wymaganie in opis["security"] for lista in wymaganie.values()]
        zakresy = {zakres for lista in wymagania for zakres in lista}
        assert zakresy == {"nexus.assistant"}, (metoda, sciezka)


def test_usluga_nexus_mail_wola_dokladnie_te_punkty(specyfikacja: dict[str, Any]) -> None:
    zrodlo = _zrodlo(MAIL / "nexus-assistant.ts")
    assert "'/api/conversations'" in zrodlo
    assert "`/api/conversations/${encodeURIComponent(conversation)}/messages`" in zrodlo
    assert "`/api/runs/${encodeURIComponent(run)}/events`" in zrodlo
    assert "authorization: `Bearer ${token}`" in zrodlo
    # Umowa: rozmowa zapisuje się na koncie (bez incognito i bez usuwania po odpowiedzi). Dopóki kod usługi
    # wysyła `incognito: true`, operacja utworzenia rozmowy ma stan `zaproponowane`; po zmianie usługi musi
    # być `zaimplementowane`.
    utworzenie = specyfikacja["paths"]["/api/conversations"]["post"]
    wysyla_incognito = "{ incognito: true }" in zrodlo
    assert utworzenie["x-stan"] == ("zaproponowane" if wysyla_incognito else "zaimplementowane")
    kasuje_rozmowe = "'DELETE'," in zrodlo
    assert kasuje_rozmowe == wysyla_incognito, "usługa kasuje rozmowę po odpowiedzi tylko w trybie incognito"


def test_kontekst_strony_zgodny_po_obu_stronach(specyfikacja: dict[str, Any]) -> None:
    polecenie = specyfikacja["components"]["schemas"]["PoleceniePoczty"]
    kontekst = polecenie["properties"]["kontekst_strony"]["properties"]
    mail = _zrodlo(MAIL / "nexus-assistant.ts")
    assert f"adres: '{kontekst['adres']['const']}'" in mail
    assert f"tytul: '{kontekst['tytul']['const']}'" in mail
    assert f"const MAX_CONTEXT = {kontekst['tekst']['maxLength']:_}" in mail
    nexus = _zrodlo(NEXUS / "api/conversations.py")
    assert f"KONTEKST_STRONY_ZNAKOW = {kontekst['tekst']['maxLength']:_}" in nexus
    assert "kontekst_strony: KontekstStrony | None = None" in nexus
    assert "incognito: bool = Field(" in nexus


def test_zdarzenia_czytane_przez_usluge_istnieja_w_nexusie() -> None:
    mail = _zrodlo(MAIL / "nexus-assistant.ts")
    nexus = "".join(plik.read_text(encoding="utf-8") for plik in NEXUS.rglob("*.py"))
    for zdarzenie in ("text.delta", "run.completed", "run.failed", "run.cancelled"):
        assert f"'{zdarzenie}'" in mail, zdarzenie
        assert f'"{zdarzenie}"' in nexus, zdarzenie


def test_token_ma_zakresy_mail_i_asystent_dla_dwoch_odbiorcow() -> None:
    home = _zrodlo(HOME.parent / "nexus_accounts/oidc/clients.py")
    assert 'AUD_API: frozenset({"nexus.assistant"' in home
    assert 'AUD_POCZTA: frozenset({"nexus.mail"})' in home
    assert 'AUD_POCZTA = "nexus-mail"' in home and 'AUD_API = "nexus-api"' in home
    auth = _zrodlo(MAIL / "auth.ts")
    assert "ASSISTANT_SCOPE = 'nexus.assistant'" in auth and "MAIL_SCOPE = 'nexus.mail'" in auth
    assert "HOME_AUDIENCE: z.string().min(1).default('nexus-mail')" in _zrodlo(MAIL / "config.ts")


def test_odwzorowanie_odmow_nexusa_w_usludze_nexus_mail(specyfikacja: dict[str, Any]) -> None:
    kontroler = _zrodlo(MAIL / "assistant.controller.ts")
    opis = specyfikacja["info"]["description"]
    for problem in ("assistant-sign-in-required", "plan-required", "assistant-unavailable"):
        assert f"`{problem}`" in opis, problem
        assert f"'{problem}'" in kontroler, problem
    assert "error.status === 402" in kontroler and "error.status === 401 || error.status === 403" in kontroler


def test_kody_odmow_planu_istnieja_w_nexusie(specyfikacja: dict[str, Any]) -> None:
    schematy = specyfikacja["components"]["schemas"]
    uslugi = _zrodlo(NEXUS / "home/service.py")
    for kod in schematy["OdmowaUslugi"]["properties"]["kod"]["enum"]:
        assert f'"{kod}"' in uslugi, kod
    assert 'KOD_WYMAGANY_PLAN = "wymagany_plan_z_asystentem"' in _zrodlo(NEXUS / "home/assistant.py")


def test_umowa_stwierdza_jednego_asystenta_na_uzytkownika(specyfikacja: dict[str, Any]) -> None:
    opis = specyfikacja["info"]["description"]
    assert "## Jeden asystent na użytkownika" in opis
    for fragment in (
        "konta.przestrzen(settings, sub)",
        "`sub`",
        "`zrodlo`",
        "`nexus-mail`",
        "`nexus-one`",
        "404",
        "owner_id",
        "Osobnej pamięci modelu per klient nie ma",
        "Nexus Mail zapisuje do wiedzy i pamięci konta",
    ):
        assert fragment in opis, fragment
    utworzenie = specyfikacja["paths"]["/api/conversations"]["post"]["responses"]["201"]
    odpowiedz = utworzenie["content"]["application/json"]["schema"]
    assert "zrodlo" in odpowiedz["required"]
    assert odpowiedz["properties"]["zrodlo"]["const"] == "nexus-mail"
    assert odpowiedz["properties"]["incognito"]["const"] is False


def test_nexus_wyznacza_przestrzen_z_sub_dla_sesji_i_tokenu() -> None:
    """Jedna funkcja ``konta.przestrzen`` wyznacza właściciela danych dla sesji aplikacji i tokenu Bearer."""
    konta = _zrodlo(NEXUS / "home/accounts.py")
    assert "def przestrzen(settings: Settings, sub: uuid.UUID) -> uuid.UUID:" in konta
    assert "owner_id=konta.przestrzen(settings, sub)," in _zrodlo(NEXUS / "home/asset.py")
    assert "konta.przestrzen(settings, wynik.sub)," in _zrodlo(NEXUS / "api/auth.py")


def test_klient_zmienia_tylko_zrodlo_rozmowy_nie_wlasciciela() -> None:
    usluga = _zrodlo(NEXUS / "home/service.py")
    assert 'ZRODLO_NEXUS_ONE = "nexus-one"' in usluga and 'ZRODLO_NEXUS_MAIL = "nexus-mail"' in usluga
    assert 'klient.startswith("nexus-mail")' in usluga
    rozmowy = _zrodlo(NEXUS / "api/conversations.py")
    assert 'meta={"zrodlo": zrodlo_klienta(token.klient), "klient": token.klient}' in rozmowy
    assert '"zrodlo": (rozmowa.meta or {}).get("zrodlo", "")' in rozmowy
    assert "owner_id=owner," in rozmowy


def test_cudza_rozmowa_daje_404_z_filtrem_po_wlascicielu() -> None:
    rozmowy = _zrodlo(NEXUS / "api/conversations.py")
    assert "conversation.owner_id != owner" in rozmowy
    assert 'status.HTTP_404_NOT_FOUND, "Nie znaleziono rozmowy."' in rozmowy

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
