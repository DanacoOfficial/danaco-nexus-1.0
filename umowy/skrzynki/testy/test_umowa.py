"""Umowa skrzynek Nexus i Nexus Mail na serwerze Stalwart: poprawność specyfikacji i zgodność obu klientów.

Strony umowy sprawdzamy w ich źródłach: Nexus (``backend/nexus/skrzynki``) i Nexus Mail (płaszczyzna sterowania,
pakiet ``stalwart-client`` oraz konfiguracja etapu w drzewie gałęzi ``serwer-produkcja``). Katalogi repozytoriów:
``NEXUS_KOD`` i ``NEXUS_MAIL_KOD``; domyślnie repozytorium główne Nexusa i drzewo gałęzi ``serwer-produkcja`` Nexus Mail
(po scaleniu do ``main`` wskazać repozytorium główne). Testy czytają źródła, nie uruchamiają aplikacji.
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
KORZEN = (
    Path(os.environ.get("NEXUS_PROJEKT", "/danaco-nexus/danaco-projects/danaco-nexus-1.0")) / "repositories"
)
NEXUS = Path(os.environ.get("NEXUS_KOD", KORZEN / "nexus")) / "backend/nexus/skrzynki"
MAIL = Path(os.environ.get("NEXUS_MAIL_KOD", KORZEN / "worktrees/nexus-mail/serwer-produkcja"))
METODY = ("get", "post", "put", "patch", "delete")


def _zrodlo(sciezka: Path) -> str:
    if not sciezka.is_file():
        pytest.fail(f"brak źródła strony umowy: {sciezka}")
    return sciezka.read_text(encoding="utf-8")


@pytest.fixture(scope="module")
def specyfikacja() -> dict[str, Any]:
    return yaml.safe_load(SPECYFIKACJA.read_text(encoding="utf-8"))


def _obiekty_z_tabeli(opis: str, kolumna: int) -> set[str]:
    """Obiekty ``x:...`` z tabeli w opisie operacji, którym w danej kolumnie (2 - Nexus, 3 - Nexus Mail) odpowiada „tak”."""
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
                assert set(opis["x-klienci"]) <= {"nexus", "nexus-mail"}, (metoda, sciezka)
    assert len(identyfikatory) == len(set(identyfikatory))


def test_obiekty_stalwarta_z_umowy_to_obiekty_klienta_nexusa(specyfikacja: dict[str, Any]) -> None:
    opis = specyfikacja["paths"]["/jmap"]["post"]["description"]
    w_umowie = _obiekty_z_tabeli(opis, 2)
    zrodlo = _zrodlo(NEXUS / "klient.py")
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


def test_wspolne_ustawienia_domeny_i_listy_nowych_skrzynek() -> None:
    konfiguracja = _zrodlo(NEXUS / "konfiguracja.py")
    assert 'domena: str = "nexus.mail.pl"' in konfiguracja
    assert 'lista_nowych: str = "nowe-skrzynki"' in konfiguracja
    produkcja = _zrodlo(MAIL / "infrastruktura/deploy/stos/produkcja.env")
    assert "SELF_SERVICE_DOMAINS=nexus.mail.pl" in produkcja
    assert "NEW_ACCOUNT_LIST=nowe-skrzynki" in produkcja
    assert '"newAccountList": "nowe-skrzynki"' in _zrodlo(MAIL / "serwer/stalwart/environments/host-production.json")


def test_reguly_nazw_i_limity_z_tabeli_zgodne_z_kodem() -> None:
    adresy = _zrodlo(NEXUS / "adresy.py")
    assert r'WZORZEC = re.compile(r"[a-z0-9](?:[a-z0-9.-]{1,28}[a-z0-9])")' in adresy
    assert 'ZASTRZEZONE_CZLONY = ("nexus", "danaco")' in adresy
    polityka = _zrodlo(MAIL / "serwer/apps/control-plane/src/mailboxes/address-policy.ts")
    assert "MIN_LOCAL_PART = 3" in polityka and "MAX_LOCAL_PART = 40" in polityka
    konfiguracja = _zrodlo(MAIL / "serwer/apps/control-plane/src/config.ts")
    assert "SELF_SERVICE_MAX_MAILBOXES: z.coerce.number().int().min(0).max(100).default(3)" in konfiguracja
    assert "NEW_ACCOUNT_MAX_MAILBOXES: z.coerce.number().int().min(0).max(100).default(1)" in konfiguracja
    assert ".default(15 * 1024 ** 3)" in konfiguracja
    assert "ADDRESS_GRACE_DAYS: z.coerce.number().int().min(0).default(365)" in konfiguracja
    nexus = _zrodlo(NEXUS / "konfiguracja.py")
    assert "karencja_dni: int = 30" in nexus and "nowe_godzin: int = 72" in nexus


def test_warunek_zalozenia_skrzynki_w_nexusie_wynika_z_limitow_planu() -> None:
    uslugi = _zrodlo(NEXUS / "uslugi.py")
    assert "if limity.skrzynki <= 0:" in uslugi
    assert "ustawienia.otwarte_dla(owner, email)" in uslugi
    assert "def otwarte_dla" in _zrodlo(NEXUS / "konfiguracja.py")


def test_mail_nie_zalezy_od_planu_przy_zakladaniu_skrzynek() -> None:
    usluga = _zrodlo(MAIL / "serwer/apps/control-plane/src/mailboxes/mailboxes.service.ts")
    fragment = usluga[usluga.index("async createForSelf") : usluga.index("async setQuota")]
    assert "plan" not in fragment.lower()
    assert "SELF_SERVICE_MAX_MAILBOXES" in fragment
