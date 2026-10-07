"""Okres próbny z kartą: uzupełnienie salda do zakresu próbnego i jedna próba na konto (S26)."""

# Fikstury i pomocniki z test_platnosci są importowane i używane jako parametry testów.
# ruff: noqa: F811

from __future__ import annotations

import asyncio
import uuid
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from test_platnosci import (  # noqa: F401
    CENA_MIESIAC,
    CENA_ROK,
    HEADERS,
    KONTO_KLIENTA,
    KONTO_TESTOWE,
    PROBNY,
    AtrapaStripe,
    atrapa,
    client,
    faktura_probna,
    faktura_stripe,
    ksiega_klienta,
    pierwsze_zlecenie_klienta,
    settings,
    srodowisko,
    start_okresu_probnego,
    wyslij_zdarzenie,
    zaloguj,
)

from nexus_home.config import Settings
from nexus_home.db import Database
from nexus_home.platnosci import kredyty
from nexus_home.platnosci.konfiguracja import ustawienia_platnosci
from nexus_home.platnosci.model import Subskrypcja


@pytest.fixture
def uzupelnienie(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    monkeypatch.setenv("NEXUS_HOME_PLATNOSCI_PROBNY_UZUPELNIENIE", "1")
    ustawienia_platnosci.cache_clear()
    yield
    monkeypatch.delenv("NEXUS_HOME_PLATNOSCI_PROBNY_UZUPELNIENIE")
    ustawienia_platnosci.cache_clear()


@pytest.fixture
def jedna_proba(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    """Jedna próba na konto, a plan Osobisty (z okresem próbnym) w sprzedaży."""
    monkeypatch.setenv("NEXUS_HOME_PLATNOSCI_PROBNY_JEDEN_RAZ", "1")
    ceny = f"pro:miesiac={CENA_MIESIAC};pro:rok={CENA_ROK};osobisty:miesiac=price_osobisty_m"
    monkeypatch.setenv("NEXUS_HOME_PLATNOSCI_CENY", ceny)
    monkeypatch.setenv("NEXUS_HOME_PLATNOSCI_KWOTY", "pro:miesiac=4900;pro:rok=49000;osobisty:miesiac=2900")
    ustawienia_platnosci.cache_clear()
    yield
    monkeypatch.delenv("NEXUS_HOME_PLATNOSCI_PROBNY_JEDEN_RAZ")
    ustawienia_platnosci.cache_clear()


def _zuzyj_saldo(settings: Settings) -> None:
    async def run() -> None:
        database = Database(settings.database_url)
        try:
            konto = uuid.UUID(KONTO_KLIENTA)
            saldo = (await kredyty.stan(database, konto)).saldo
            await kredyty.obciaz(database, konto, saldo, "Praca agenta")
        finally:
            await database.close()

    asyncio.run(run())


def test_uzupelnienie_po_zuzytym_starcie(client: TestClient, settings: Settings, uzupelnienie: None) -> None:
    """Konto ze startem i saldem 0 → faktura otwierająca okres próbny → saldo = zakres próbny."""
    wyslij_zdarzenie(client, start_okresu_probnego())
    pierwsze_zlecenie_klienta(settings)
    _zuzyj_saldo(settings)
    assert ksiega_klienta(settings) == (0, ["start", "przebieg"])

    assert wyslij_zdarzenie(client, faktura_probna()).status_code == 200

    assert ksiega_klienta(settings) == (PROBNY, ["start", "przebieg", "okres-probny"])


def test_uzupelnienie_bez_startu_i_ponowione_zdarzenie(
    client: TestClient, settings: Settings, uzupelnienie: None
) -> None:
    """Konto bez startu dostaje zakres raz; ponowione zdarzenie o tej samej fakturze nic nie dopisuje."""
    wyslij_zdarzenie(client, start_okresu_probnego())
    wyslij_zdarzenie(client, faktura_probna())
    assert ksiega_klienta(settings) == (PROBNY, ["okres-probny"])

    ponowione = faktura_probna()
    ponowione["id"] = "evt_probna_ponowione"
    assert wyslij_zdarzenie(client, ponowione).status_code == 200
    # Pierwsze zlecenie nie dopisuje startu, a resztka startu nie sumuje się z zakresem.
    pierwsze_zlecenie_klienta(settings)
    assert ksiega_klienta(settings) == (PROBNY, ["okres-probny"])


def test_bez_przelacznika_jak_dotad(client: TestClient, settings: Settings) -> None:
    """Wyłączony przełącznik: konto po wykorzystanym starcie nie dostaje zakresu."""
    wyslij_zdarzenie(client, start_okresu_probnego())
    pierwsze_zlecenie_klienta(settings)
    _zuzyj_saldo(settings)
    wyslij_zdarzenie(client, faktura_probna())
    assert ksiega_klienta(settings) == (0, ["start", "przebieg"])


def _subskrypcja_konta(settings: Settings, **pola: object) -> None:
    async def run() -> None:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                session.add(Subskrypcja(uzytkownik=KONTO_TESTOWE, **pola))
        finally:
            await database.close()

    asyncio.run(run())


def _zakup_osobistego(client: TestClient, atrapa: AtrapaStripe) -> dict[str, object]:
    odpowiedz = client.post(
        "/api/konto/platnosci/checkout", json={"plan": "osobisty", "okres": "miesiac"}, headers=HEADERS
    )
    assert odpowiedz.status_code == 200, odpowiedz.text
    return atrapa.sesje_checkout[-1]


def test_pierwsza_proba_dostaje_okres_probny(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe, jedna_proba: None
) -> None:
    atrapa.faktury = []
    zaloguj(client, settings)
    sesja = _zakup_osobistego(client, atrapa)
    assert sesja["subscription_data"]["trial_period_days"] == 7
    assert client.get("/api/konto/platnosci/plany").json()["subskrypcja"]["probny_wykorzystany"] is False


def test_konto_z_zakonczona_subskrypcja_bez_okresu_probnego(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe, jedna_proba: None
) -> None:
    """Konto, które miało już subskrypcję, kupuje od razu okres płatny; ekran planów o tym mówi."""
    _subskrypcja_konta(
        settings,
        plan_kod="osobisty",
        status="anulowana",
        stripe_customer_id="cus_stary",
        stripe_subscription_id="sub_1",
    )
    atrapa.faktury = []
    zaloguj(client, settings)

    sesja = _zakup_osobistego(client, atrapa)

    assert "trial_period_days" not in sesja["subscription_data"]
    assert "payment_method_collection" not in sesja
    assert client.get("/api/konto/platnosci/plany").json()["subskrypcja"]["probny_wykorzystany"] is True


def test_klient_stripe_z_subskrypcja_bez_okresu_probnego(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe, jedna_proba: None
) -> None:
    """Ten sam klient Stripe miał subskrypcję (faktura subskrypcji w Stripe) — próba nie wraca."""
    _subskrypcja_konta(settings, plan_kod="osobisty", status="brak", stripe_customer_id="cus_stary")
    atrapa.klienci["cus_stary"] = {"id": "cus_stary", "email": None, "name": None, "metadata": {}}
    atrapa.faktury = [{**faktura_stripe(), "customer": "cus_stary", "subscription": "sub_dawna"}]
    zaloguj(client, settings)

    sesja = _zakup_osobistego(client, atrapa)

    assert "trial_period_days" not in sesja["subscription_data"]
