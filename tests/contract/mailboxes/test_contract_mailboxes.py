# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/contract/mailboxes/test_contract_mailboxes.py
# Responsibility:   Implements test_contract_mailboxes.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Umowa skrzynek: trasa usługowa Nexus Mail wołana przez Home oraz stan obecny na serwerze Stalwart.

Strony umowy sprawdzamy w ich źródłach: Nexus (``backend/nexus/mailboxes``, do wycofania decyzją 34) i Nexus
Mail (płaszczyzna sterowania, pakiet ``stalwart-client`` oraz konfiguracja etapu). Katalogi komponentów:
``DANACO_NEXUS_1_CODE`` i ``DANACO_NEXUS_1_MAIL_CODE`` (opcjonalne nadpisania); domyślnie ``nexus/`` i ``nexus-mail/`` z korzenia
monorepo. Testy strony Nexusa pomijają się, gdy moduł skrzynek został usunięty. Testy czytają źródła, nie
uruchamiają aplikacji.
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
NEXUS = Path(os.environ.get("DANACO_NEXUS_1_CODE", KORZEN / "nexus")) / "backend/nexus/mailboxes"
MAIL = Path(os.environ.get("DANACO_NEXUS_1_MAIL_CODE", KORZEN / "nexus-mail"))
METODY = ("get", "post", "put", "patch", "delete")
#: Moduł skrzynek Nexusa znika z repozytorium Nexusa (decyzje 33, 34); testy jego strony działają, dopóki
#: jest w pełni (rejestr nazw `adresy.py` to ostatni plik, który zniknie razem z regułami nazw Nexusa).
BEZ_MODULU_NEXUSA = pytest.mark.skipif(
    not (NEXUS / "adresy.py").is_file(),
    reason="moduł skrzynek Nexusa wycofany decyzją 34 (skrzynki zakłada Home przez Nexus Mail)",
)


def _zrodlo(sciezka: Path) -> str:
    if not sciezka.is_file():
        pytest.fail(f"brak źródła strony umowy: {sciezka}")
    return sciezka.read_text(encoding="utf-8")


@pytest.fixture(scope="module")
def specyfikacja() -> dict[str, Any]:
    return yaml.safe_load(SPECYFIKACJA.read_text(encoding="utf-8"))


def _obiekty_z_tabeli(opis: str, kolumna: int) -> set[str]:
    """Obiekty ``x:...`` z tabeli w opisie operacji z „tak” w danej kolumnie (2 - Nexus, 3 - Nexus Mail)."""
    wynik: set[str] = set()
    for wiersz in opis.splitlines():
        komorki = [komorka.strip() for komorka in wiersz.strip().strip("|").split("|")]
        if len(komorki) == 4 and re.fullmatch(r"`x:[A-Za-z]+`(, `x:[A-Za-z]+`)*", komorki[0]):
            if komorki[kolumna].startswith("tak"):
                wynik |= set(re.findall(r"x:[A-Za-z]+", komorki[0]))
    return wynik


def test_specyfikacja_jest_poprawnym_openapi_31(specyfikacja: dict[str, Any]) -> None:
    assert specyfikacja["openapi"].startswith("3.1")
    validate(specyfikacja)


def test_kazda_operacja_ma_stan_i_klientow(specyfikacja: dict[str, Any]) -> None:
    identyfikatory: list[str] = []
    for sciezka, elementy in specyfikacja["paths"].items():
        for metoda, opis in elementy.items():
            if metoda in METODY:
                identyfikatory.append(opis["operationId"])
                assert opis["x-stan"] in ("zaimplementowane", "zaproponowane"), (metoda, sciezka)
                assert set(opis["x-klienci"]) <= {"nexus", "nexus-mail", "nexus-home"}, (metoda, sciezka)
    assert len(identyfikatory) == len(set(identyfikatory))


@BEZ_MODULU_NEXUSA
def test_obiekty_stalwarta_z_umowy_to_obiekty_klienta_nexusa(specyfikacja: dict[str, Any]) -> None:
    opis = specyfikacja["paths"]["/jmap"]["post"]["description"]
    w_umowie = _obiekty_z_tabeli(opis, 2)
    zrodlo = _zrodlo(NEXUS / "client.py")
    w_kodzie = set(re.findall(r'["\'](x:[A-Za-z]+)(?:/[a-z]+)?["\']', zrodlo))
    assert w_umowie == w_kodzie
    wywolania = specyfikacja["paths"]["/jmap"]["post"]["x-wywolania"]["nexus"]
    assert {nazwa.split("/")[0] for nazwa in wywolania} == w_umowie
    assert 'f"{typ}/set"' in zrodlo and 'f"{typ}/query"' in zrodlo and 'f"{typ}/get"' in zrodlo
    assert '"@type": "ReloadLookupStores"' in zrodlo
    assert "Authorization" in zrodlo and "Basic" in zrodlo and "Bearer" in zrodlo


def test_obiekty_stalwarta_z_umowy_to_obiekty_klienta_nexus_mail(specyfikacja: dict[str, Any]) -> None:
    opis = specyfikacja["paths"]["/jmap"]["post"]["description"]
    w_umowie = _obiekty_z_tabeli(opis, 3)
    zrodlo = _zrodlo(MAIL / "serwer/packages/stalwart-client/src/client.ts")
    w_kodzie = set(re.findall(r"'(x:[A-Za-z]+)'", zrodlo))
    assert w_umowie == w_kodzie
    for akcja in ("ReloadLookupStores", "ReloadSettings", "ReloadTlsCertificates"):
        assert f"'{akcja}'" in zrodlo, akcja


@BEZ_MODULU_NEXUSA
def test_wspolne_ustawienia_domeny_i_listy_nowych_skrzynek() -> None:
    konfiguracja = _zrodlo(NEXUS / "configuration.py")
    assert 'domena: str = "nexus.mail.pl"' in konfiguracja
    assert 'lista_nowych: str = "nowe-skrzynki"' in konfiguracja
    produkcja = _zrodlo(MAIL / "infrastruktura/deploy/stos/produkcja.env")
    assert "SELF_SERVICE_DOMAINS=nexus.mail.pl" in produkcja
    # Decyzja 37 (poczta bez limitów): Nexus Mail nie ustawia listy nowych kont ani obniżonych limitów.
    assert "NEW_ACCOUNT_LIST" not in produkcja
    assert "newAccountList" not in _zrodlo(MAIL / "serwer/stalwart/environments/host-production.json")


@BEZ_MODULU_NEXUSA
def test_reguly_nazw_i_limity_z_tabeli_zgodne_z_kodem() -> None:
    adresy = _zrodlo(NEXUS / "adresy.py")
    assert r'WZORZEC = re.compile(r"[a-z0-9](?:[a-z0-9.-]{1,28}[a-z0-9])")' in adresy
    assert 'ZASTRZEZONE_CZLONY = ("nexus", "danaco")' in adresy
    polityka = _zrodlo(MAIL / "serwer/apps/control-plane/src/mailboxes/address-policy.ts")
    assert "MIN_LOCAL_PART = 3" in polityka and "MAX_LOCAL_PART = 40" in polityka
    konfiguracja = _zrodlo(MAIL / "serwer/apps/control-plane/src/config.ts")
    # Decyzja 37: bez limitu liczby skrzynek na osobę i bez limitu miejsca zależnego od planu.
    assert "SELF_SERVICE_MAX_MAILBOXES" not in konfiguracja
    assert "NEW_ACCOUNT_MAX_MAILBOXES" not in konfiguracja
    assert "15 * 1024 ** 3" not in konfiguracja
    assert "ADDRESS_GRACE_DAYS: z.coerce.number().int().min(0).default(365)" in konfiguracja
    nexus = _zrodlo(NEXUS / "configuration.py")
    assert "karencja_dni: int = 30" in nexus and "nowe_godzin: int = 72" in nexus


@BEZ_MODULU_NEXUSA
def test_warunek_zalozenia_skrzynki_w_nexusie_wynika_z_limitow_planu() -> None:
    uslugi = _zrodlo(NEXUS / "services.py")
    assert "if limity.skrzynki <= 0:" in uslugi
    assert "ustawienia.otwarte_dla(owner, email)" in uslugi
    assert "def otwarte_dla" in _zrodlo(NEXUS / "configuration.py")


def test_mail_nie_zalezy_od_planu_przy_zakladaniu_skrzynek() -> None:
    usluga = _zrodlo(MAIL / "serwer/apps/control-plane/src/mailboxes/mailboxes.service.ts")
    if "async createForSelf" not in usluga:
        pytest.skip("zakładanie skrzynek przez osobę wycofane decyzją 34 (zakłada je Home trasą usługową)")
    fragment = usluga[usluga.index("async createForSelf") : usluga.index("async setQuota")]
    assert "plan" not in fragment.lower()
    assert "SELF_SERVICE_MAX_MAILBOXES" in fragment


def test_trasa_uslugowa_skrzynki_konta_jest_opisana_zgodnie_z_decyzjami_33_34_37(
    specyfikacja: dict[str, Any],
) -> None:
    operacja = specyfikacja["paths"]["/v1/service/accounts/{sub}/mailbox"]["post"]
    assert operacja["x-klienci"] == ["nexus-home"]
    assert operacja["security"] == [{"kluczUslugiHome": []}]
    assert {"200", "201", "401", "409", "422", "503"} <= set(operacja["responses"])
    zadanie = specyfikacja["components"]["schemas"]["ZadanieSkrzynkiKonta"]
    assert "domena" not in zadanie["properties"], "domena to zawsze nexus.mail.pl, nie parametr"
    assert zadanie["required"] == ["nazwa"]
    # Brak limitów poczty (decyzja 37): trasa nie przyjmuje limitu miejsca ani planu.
    assert not {"quotaBytes", "plan", "limity"} & set(zadanie["properties"])
    opis = specyfikacja["info"]["description"]
    assert "Nexus nie zakłada skrzynek" in opis and "Poczta nie ma limitów" in opis


def test_trasy_usuniecia_konta_i_sprawdzenia_nazwy_zgodne_z_decyzjami_35_43_44(
    specyfikacja: dict[str, Any],
) -> None:
    usuniecie = specyfikacja["paths"]["/v1/service/accounts/{sub}"]["delete"]
    assert usuniecie["x-klienci"] == ["nexus-home"] and usuniecie["security"] == [{"kluczUslugiHome": []}]
    assert {"204", "400", "401", "409"} <= set(usuniecie["responses"])
    # Decyzja 43: blokada prawna wygrywa, odpowiedź 409 `legal-hold` jest ponawialna, skrzynka zostaje.
    assert "legal-hold" in usuniecie["responses"]["409"]["description"]
    assert "ponawialne" in usuniecie["responses"]["409"]["description"]
    # Reszta konta jest usunięta, zostaje wyłącznie skrzynka pod blokadą.
    assert "reszta konta usunięta" in usuniecie["responses"]["409"]["description"]
    assert "Blokada prawna wygrywa" in usuniecie["description"]
    # Decyzja 44: rezerwacja adresu 365 dni, zgodna z domyślnym `ADDRESS_GRACE_DAYS` w tabeli reguł.
    assert "365 dni" in usuniecie["description"]
    assert "domyślnie 365" in specyfikacja["info"]["description"]
    sprawdzenie = specyfikacja["paths"]["/v1/service/addresses/{nazwa}"]["get"]
    assert sprawdzenie["x-klienci"] == ["nexus-home"] and sprawdzenie["security"] == [{"kluczUslugiHome": []}]
    odpowiedz = sprawdzenie["responses"]["200"]["content"]["application/json"]["schema"]
    assert set(odpowiedz["required"]) == {"dostepny", "powod"}
    assert {"too-short", "reserved", "taken", None} <= set(odpowiedz["properties"]["powod"]["enum"])
    assert "Poczta nie ma limitów" in specyfikacja["info"]["description"]


def test_trasy_uslugowe_mail_istnieja_w_kodzie_tylko_gdy_umowa_je_opisuje() -> None:
    """Kod Nexus Mail (`nexus-mail/`, nadpisanie `DANACO_NEXUS_1_MAIL_CODE`) ma kontrolery zgodne z umową."""
    kontroler = MAIL / "serwer/apps/control-plane/src/service-accounts/service-accounts.controller.ts"
    if not kontroler.is_file():
        pytest.skip("kod Nexus Mail bez tras usługowych: sprawdź katalog nexus-mail/ albo DANACO_NEXUS_1_MAIL_CODE")
    zrodlo = kontroler.read_text(encoding="utf-8")
    assert "@Controller('v1/service/accounts')" in zrodlo and "@Post(':sub/mailbox')" in zrodlo
    assert "@Delete(':sub')" in zrodlo and "@HttpCode(204)" in zrodlo
    assert "@Controller('v1/service/addresses')" in zrodlo and "@Get(':nazwa')" in zrodlo
    assert "@Controller('wewnetrzne/zdarzenia-konta')" in zrodlo
    usuwanie = MAIL / "serwer/apps/control-plane/src/mailboxes/account-purge.service.ts"
    assert "409, 'legal-hold'" in usuwanie.read_text(encoding="utf-8")
    assert "ADDRESS_GRACE_DAYS: z.coerce.number().int().min(0).default(365)" in (
        MAIL / "serwer/apps/control-plane/src/config.ts"
    ).read_text(encoding="utf-8")


def test_trasa_uslugowa_zmienia_stan_na_zaimplementowany_razem_z_kodem_nexus_mail(
    specyfikacja: dict[str, Any],
) -> None:
    """Gdy płaszczyzna sterowania doda trasę usługową, ten test przypomni o zmianie `x-stan` w umowie."""
    zrodla = "\n".join(
        plik.read_text(encoding="utf-8") for plik in (MAIL / "serwer/apps/control-plane/src").rglob("*.ts")
    )
    w_kodzie = "service/accounts" in zrodla
    stan = specyfikacja["paths"]["/v1/service/accounts/{sub}/mailbox"]["post"]["x-stan"]
    assert stan == ("zaimplementowane" if w_kodzie else "zaproponowane")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
