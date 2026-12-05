# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_payments.py
# Responsibility:   Implements test_payments.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Testy planów i płatności Nexus Home: cennik, zakup, portal, kupony, faktury, webhook i limity planów.

Testy nie łączą się z siecią – Stripe zastępuje atrapa protokołu ``KlientStripe`` (kształt odpowiedzi
jak w oficjalnym API Stripe), a zdarzenia webhooka to utrwalone ładunki podpisane sekretem testowym.
"""

from __future__ import annotations

import asyncio
import json
import logging
import uuid
from collections.abc import Awaitable, Callable, Iterator, Mapping
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from urllib.parse import parse_qsl

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select, update

from nexus_accounts.accounts import utworz_konto
from nexus_accounts.api.auth import hasher
from nexus_home.api.app import create_app
from nexus_home.config import Settings
from nexus_home.db import Database
from nexus_home.models.accounts import PortalUser
from nexus_home.payments import credits as kredyty
from nexus_home.payments import sync_buyers as synchronizacja_nabywcy
from nexus_home.payments.client import CZAS_ODPOWIEDZI, BladStripe, KlientHttpStripe, koduj_formularz
from nexus_home.payments.configuration import (
    UstawieniaPlatnosci,
    adresy_powrotu,
    ustawienia_platnosci,
)
from nexus_home.payments.events import POMINIETE_CENA_NEXUSA, POMINIETE_OBCE
from nexus_home.payments.model import Faktura, Plan, Subskrypcja, ZdarzenieStripe
from nexus_home.payments.permissions import limity_planu, limity_uzytkownika
from nexus_home.payments.plans import KATALOG, limity_pozycji
from nexus_home.payments.services import subskrypcja_uzytkownika
from nexus_home.payments.signature import podpisz_ladunek
from nexus_home.payments.states import KOMUNIKAT_SPRZEDAZ_WYLACZONA, stan_sprzedazy

PASSWORD = "bardzo-tajne-haslo-2026"
HEADERS = {"X-Nexus-Request": "1"}
ZGODY = {"zgoda_regulamin": True, "zgoda_natychmiastowe": True, "zgoda_kwota_brutto": True}
# Konto zalogowane w testach; subskrypcja jest kluczowana identyfikatorem konta.
KONTO_TESTOWE = "0d9f6c1e-7a52-4b8e-9c33-5e1a2b7d4f60"
ADRES_TESTOWY = "konto-testowe@example.com"
# Wartości jawnie testowe – w repozytorium nie ma żadnego prawdziwego klucza ani ceny.
KLUCZ_TESTOWY = "sk_test_atrapa"
SEKRET_TESTOWY = "whsec_atrapa_testowa"
CENA_MIESIAC = "price_test_professional_miesiac"
CENA_ROK = "price_test_professional_rok"
KLUCZ_MIESIAC = "nexus_professional_month_brutto"
KLUCZ_ROK = "nexus_professional_year_brutto"
# Ceny w atrapie Stripe: klucz wyszukiwania → identyfikator ceny (ceny planów płatnych).
CENY_STRIPE = {
    KLUCZ_MIESIAC: CENA_MIESIAC,
    KLUCZ_ROK: CENA_ROK,
    "nexus_premium_month_brutto": "price_test_premium_miesiac",
    "nexus_ultra_month_brutto": "price_test_ultra_miesiac",
}
KLIENT_STRIPE = "cus_test_1"
SUBSKRYPCJA_STRIPE = "sub_test_1"
# Koniec opłaconego okresu daleko w przyszłości – stan „aktywna” nie zależy od dnia uruchomienia testu.
OKRES_DO_BIEZACY = 4_102_444_800

ZMIENNE = {
    "DANACO_NEXUS_1_HOME_PAYMENTS_STRIPE_KEY": KLUCZ_TESTOWY,
    "DANACO_NEXUS_1_HOME_PAYMENTS_WEBHOOK_SECRET": SEKRET_TESTOWY,
    "DANACO_NEXUS_1_HOME_PAYMENTS_ADDRESS_RETURN": "https://danaco-nexus.test",
}


def _cena_obiekt(cena: str) -> dict[str, str]:
    """Cena rozwinięta do obiektu, jak w subskrypcji Stripe: identyfikator i klucz wyszukiwania."""
    klucze = {wartosc: klucz for klucz, wartosc in CENY_STRIPE.items()}
    return {"id": cena, "lookup_key": klucze[cena]} if cena in klucze else {"id": cena}


def subskrypcja_stripe(
    status: str = "active", cena: str = CENA_MIESIAC, anuluj: bool = False
) -> dict[str, Any]:
    """Utrwalony ładunek subskrypcji Stripe (skrócony do pól używanych przez moduł)."""
    return {
        "id": SUBSKRYPCJA_STRIPE,
        "object": "subscription",
        "customer": KLIENT_STRIPE,
        "status": status,
        "cancel_at_period_end": anuluj,
        "current_period_start": 1_771_200_000,
        "current_period_end": 1_773_878_400,
        "metadata": {"uzytkownik": KONTO_TESTOWE, "plan": "professional", "okres": "miesiac"},
        "items": {"object": "list", "data": [{"id": "si_test_1", "price": _cena_obiekt(cena)}]},
    }


def subskrypcja_biezaca(
    status: str = "active", cena: str = CENA_MIESIAC, anuluj: bool = False
) -> dict[str, Any]:
    """Subskrypcja Stripe z opłaconym okresem, który jeszcze trwa."""
    return {**subskrypcja_stripe(status, cena, anuluj), "current_period_end": OKRES_DO_BIEZACY}


def faktura_stripe(status: str = "paid", identyfikator: str = "in_test_1") -> dict[str, Any]:
    """Utrwalony ładunek faktury Stripe."""
    return {
        "id": identyfikator,
        "object": "invoice",
        "customer": KLIENT_STRIPE,
        "number": "NEXUS-2026-0001",
        "amount_due": 4900,
        "total": 4900,
        "currency": "pln",
        "status": status,
        "created": 1_771_200_000,
        "invoice_pdf": f"https://stripe.test/faktury/{identyfikator}.pdf",
        "hosted_invoice_url": f"https://stripe.test/faktury/{identyfikator}",
        "status_transitions": {"paid_at": 1_771_200_100 if status == "paid" else None},
        "metadata": {"uzytkownik": KONTO_TESTOWE},
    }


def zdarzenie(typ: str, obiekt: dict[str, Any], identyfikator: str = "evt_test_1") -> dict[str, Any]:
    """Koperta zdarzenia webhooka Stripe."""
    return {
        "id": identyfikator,
        "object": "event",
        "type": typ,
        "created": 1_771_200_200,
        "data": {"object": obiekt},
    }


def sesja_doladowania(
    konto: str, kwota_gr: int = 5_000, identyfikator: str = "cs_test_doladowanie_1"
) -> dict[str, Any]:
    """Opłacona sesja Checkout przedłużenia dostępu z metadanymi takimi, jakie zapisuje kasa Nexusa."""
    return {
        "id": identyfikator,
        "object": "checkout.session",
        "mode": "payment",
        "payment_status": "paid",
        "customer": KLIENT_STRIPE,
        # Stripe pobiera brutto: netto z cennika doładowań i VAT 23%.
        "amount_total": kwota_gr * 123 // 100,
        "metadata": {
            "uzytkownik": konto,
            "doladowanie": "1",
            "kwota_gr": str(kwota_gr),
            "kredyty": str(kredyty.kredyty_za_kwote(kwota_gr)),
        },
    }


class AtrapaStripe:
    """Atrapa protokołu ``KlientStripe`` – zapamiętuje żądania, nie rusza sieci."""

    def __init__(self) -> None:
        self.sesje_checkout: list[dict[str, Any]] = []
        self.portale: list[tuple[str, str]] = []
        self.przeplywy: list[dict[str, Any]] = []
        self.utworzeni_klienci: list[str] = []
        # Klienci Stripe po identyfikatorze — stan, który widziałby panel Stripe.
        self.klienci: dict[str, dict[str, Any]] = {}
        self.pobrani_klienci: list[str] = []
        self.aktualizacje_klientow: list[tuple[str, str, str]] = []
        self.adresy_klientow: list[dict[str, str]] = []
        self.numery_nip: dict[str, list[str]] = {}
        self.blad_aktualizacji: BladStripe | None = None
        self.faktury: list[dict[str, Any]] = [faktura_stripe()]
        self.subskrypcja = subskrypcja_stripe()
        self.ceny = dict(CENY_STRIPE)
        self.kupony = {
            "LATO2026": {
                "id": "promo_test_1",
                "active": True,
                "expires_at": None,
                "coupon": {"id": "cpn_test_1", "percent_off": 20, "name": "Lato 2026"},
            },
            "ZIMA2025": {
                "id": "promo_test_2",
                "active": True,
                # Kod znaleziony w Stripe, ale z datą ważności w przeszłości.
                "expires_at": 1_740_000_000,
                "coupon": {"id": "cpn_test_2", "percent_off": 30, "name": "Zima 2025"},
            },
            "WYCZERPANY": {
                "id": "promo_test_3",
                "active": True,
                "expires_at": None,
                "max_redemptions": 5,
                "times_redeemed": 5,
                "coupon": {"id": "cpn_test_3", "percent_off": 10, "name": "Pierwsze pięć osób"},
            },
        }
        self.zamkniety = False

    async def utworz_klienta(
        self, email: str, nazwa: str, metadane: Mapping[str, str], adres: Mapping[str, str] | None = None
    ) -> dict[str, Any]:
        self.utworzeni_klienci.append(nazwa)
        if adres:
            self.adresy_klientow.append(dict(adres))
        # Jak KlientHttpStripe: pustej wartości nie wysyła, więc Stripe zapisuje brak (null).
        klient = {
            "id": KLIENT_STRIPE,
            "email": email or None,
            "name": nazwa or None,
            "address": dict(adres) if adres else None,
            "metadata": dict(metadane),
        }
        self.klienci[KLIENT_STRIPE] = klient
        return dict(klient)

    async def lista_nip(self, identyfikator: str) -> list[dict[str, Any]]:
        return [
            {"id": f"txi_{wartosc}", "type": "eu_vat", "value": wartosc}
            for wartosc in self.numery_nip.get(identyfikator, [])
        ]

    async def dodaj_nip(self, identyfikator: str, nip: str) -> dict[str, Any]:
        self.numery_nip.setdefault(identyfikator, []).append(f"PL{nip}")
        return {"id": f"txi_PL{nip}", "type": "eu_vat", "value": f"PL{nip}"}

    async def usun_nip(self, identyfikator: str, identyfikator_nip: str) -> dict[str, Any]:
        numery = self.numery_nip.get(identyfikator, [])
        self.numery_nip[identyfikator] = [n for n in numery if f"txi_{n}" != identyfikator_nip]
        return {"id": identyfikator_nip, "deleted": True}

    async def pobierz_klienta(self, identyfikator: str) -> dict[str, Any]:
        self.pobrani_klienci.append(identyfikator)
        if identyfikator not in self.klienci:
            raise BladStripe(f"No such customer: '{identyfikator}'", 400)
        return dict(self.klienci[identyfikator])

    async def aktualizuj_klienta(
        self,
        identyfikator: str,
        email: str = "",
        nazwa: str = "",
        adres: Mapping[str, str] | None = None,
    ) -> dict[str, Any]:
        if self.blad_aktualizacji is not None:
            raise self.blad_aktualizacji
        self.aktualizacje_klientow.append((identyfikator, email, nazwa))
        klient = self.klienci.setdefault(identyfikator, {"id": identyfikator})
        klient.update({pole: wartosc for pole, wartosc in (("email", email), ("name", nazwa)) if wartosc})
        if adres:
            self.adresy_klientow.append(dict(adres))
            klient["address"] = dict(adres)
        return dict(klient)

    async def utworz_sesje_checkout(self, dane: Mapping[str, Any]) -> dict[str, Any]:
        self.sesje_checkout.append(dict(dane))
        return {"id": "cs_test_1", "url": "https://checkout.stripe.test/cs_test_1"}

    async def pobierz_sesje_checkout(self, identyfikator: str) -> dict[str, Any]:
        return {
            "id": identyfikator,
            "client_reference_id": KONTO_TESTOWE,
            "customer": KLIENT_STRIPE,
            "subscription": SUBSKRYPCJA_STRIPE,
        }

    async def utworz_sesje_portalu(
        self, klient: str, adres_powrotu: str, przeplyw: Mapping[str, Any] | None = None
    ) -> dict[str, Any]:
        self.portale.append((klient, adres_powrotu))
        self.przeplywy.append(dict(przeplyw or {}))
        return {"id": "bps_test_1", "url": "https://billing.stripe.test/bps_test_1"}

    async def pobierz_subskrypcje(self, identyfikator: str) -> dict[str, Any]:
        return self.subskrypcja

    async def znajdz_cene(self, klucz: str) -> dict[str, Any] | None:
        cena = self.ceny.get(klucz)
        return {"id": cena, "lookup_key": klucz, "active": True} if cena else None

    async def lista_faktur(self, klient: str, limit: int = 24) -> list[dict[str, Any]]:
        return self.faktury

    async def znajdz_kod_promocyjny(self, kod: str) -> dict[str, Any] | None:
        return self.kupony.get(kod.strip().upper())

    async def zamknij(self) -> None:
        self.zamkniety = True


@pytest.fixture(autouse=True)
def srodowisko(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    """Konfiguracja sprzedaży wyłącznie na czas testu (wartości testowe)."""
    for nazwa, wartosc in ZMIENNE.items():
        monkeypatch.setenv(nazwa, wartosc)
    ustawienia_platnosci.cache_clear()
    yield
    ustawienia_platnosci.cache_clear()


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus-home.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="https://danaco-nexus.test",
    )


@pytest.fixture
def atrapa() -> AtrapaStripe:
    return AtrapaStripe()


@pytest.fixture
def client(settings: Settings, atrapa: AtrapaStripe, srodowisko: None) -> Iterator[TestClient]:
    with TestClient(create_app(settings, dzienniki=False)) as test_client:
        test_client.app.state.platnosci_klient = atrapa
        _zaloz_konto_klienta(settings)
        yield test_client


def _zaloz_konto_klienta(settings: Settings) -> None:
    """Konta ``KONTO_TESTOWE`` i ``KONTO_KLIENTA``: webhook przypisuje zdarzenia tylko istniejącym kontom
    (identyfikatory UUID zapisują w Stripe także inne produkty na wspólnym koncie)."""

    async def run() -> None:
        database = Database(settings.database_url)
        async with database.session() as session:
            session.add(
                PortalUser(
                    id=uuid.UUID(KONTO_TESTOWE), email=ADRES_TESTOWY, password_hash=hasher.hash(PASSWORD)
                )
            )
            session.add(
                PortalUser(id=uuid.UUID(KONTO_KLIENTA), email="klient-kasy@example.com", password_hash="-")
            )
        await database.close()

    asyncio.run(run())


def zaloguj(client: TestClient, settings: Settings) -> None:
    """Loguje konto ``KONTO_TESTOWE`` sesją Nexus Home."""
    odpowiedz = client.post(
        "/api/account/login", json={"email": ADRES_TESTOWY, "password": PASSWORD}, headers=HEADERS
    )
    assert odpowiedz.status_code == 200, odpowiedz.text


def wyslij_zdarzenie(client: TestClient, tresc: dict[str, Any]) -> Any:
    """Wysyła podpisane zdarzenie na webhook."""
    ladunek = json.dumps(tresc).encode("utf-8")
    return client.post(
        "/api/account/payments/webhook",
        content=ladunek,
        headers={
            "Stripe-Signature": podpisz_ladunek(ladunek, SEKRET_TESTOWY),
            "Content-Type": "application/json",
        },
    )


def test_cennik_wymaga_logowania(client: TestClient) -> None:
    assert client.get("/api/account/payments/plans").status_code == 401


def test_cennik_zawiera_plany_z_katalogu(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    dane = client.get("/api/account/payments/plans").json()
    kody = [pozycja["kod"] for pozycja in dane["plany"]]
    assert kody == ["free", "standard", "premium", "professional", "ultra"]
    plany = {pozycja["kod"]: pozycja for pozycja in dane["plany"]}
    assert plany["free"]["bezplatny"] and plany["free"]["do_kupienia"] == {"miesiac": False, "rok": False}
    # Kwoty netto z katalogu, nie ze środowiska; rok to 11 miesięcy, brutto z VAT 23%.
    pro = plany["professional"]
    assert (pro["cena_miesiac_gr"], pro["cena_rok_gr"]) == (24_900, 273_900)
    assert (pro["cena_miesiac_brutto_gr"], pro["cena_rok_brutto_gr"], pro["stawka_vat"]) == (
        30_627,
        336_897,
        23,
    )
    assert pro["do_kupienia"] == {"miesiac": True, "rok": True}
    assert dane["subskrypcja"]["plan"] == "free"
    assert dane["subskrypcja"]["uslugi"] == [] and dane["subskrypcja"]["limity"]["automatyzacje"] == 0


def test_cennik_w_ksztalcie_umowy_planow(client: TestClient) -> None:
    """Pola cennika i wartości planów dokładnie według umowy planów z 07.10.2026."""
    dane = client.get("/api/account/payments/pricing").json()
    # Doładowania netto z cennika i ich brutto ze stawką VAT z konfiguracji (ADR-0016, pkt 6–7).
    assert set(dane) == {
        "waluta", "sprzedaz_aktywna", "plany", "doladowania_gr", "doladowania_brutto_gr", "stawka_vat",
    }  # fmt: skip
    pola = {
        "kod", "nazwa", "opis", "bezplatny", "znacznik", "zawartosc", "kolejnosc", "aplikacje", "uslugi",
        "krotnosc_agenta", "kredyty_okresowo", "przestrzen_mb", "limity", "cena_miesiac_gr", "cena_rok_gr",
        "cena_miesiac_brutto_gr", "cena_rok_brutto_gr", "stawka_vat", "do_kupienia",
    }  # fmt: skip
    for plan in dane["plany"]:
        assert set(plan) == pola, plan["kod"]
        assert plan["aplikacje"] == ["nexus", "nexus-one", "nexus-mail"]
        assert plan["cena_rok_gr"] == 11 * plan["cena_miesiac_gr"]
    wartosci = [
        (p["kod"], p["nazwa"], p["cena_miesiac_gr"], p["uslugi"], p["krotnosc_agenta"], p["przestrzen_mb"])
        for p in dane["plany"]
    ]
    assert wartosci == [
        ("free", "Nexus Free", 0, [], 0, 0),
        ("standard", "Personal Standard", 850, [], 0, 100),
        ("premium", "Personal Premium", 8_900, ["agent"], 1, 1_024),
        ("professional", "Professional", 24_900, ["agent"], 5, 2_048),
        ("ultra", "Ultra AI", 88_900, ["agent"], 20, 2_048),
    ]
    # Brutto jak w FAKTY.md Nexus 2.0: 10,46 zł i 115,01 zł za Personal Standard.
    standard = dane["plany"][1]
    assert (standard["cena_miesiac_brutto_gr"], standard["cena_rok_brutto_gr"]) == (1_046, 11_501)
    assert [p["kredyty_okresowo"] for p in dane["plany"]] == [0, 0, 4_000, 20_000, 80_000]
    assert dane["doladowania_gr"] == [2_000, 5_000, 10_000, 15_000, 20_000]
    assert dane["doladowania_brutto_gr"] == [2_460, 6_150, 12_300, 18_450, 24_600]
    assert dane["stawka_vat"] == 23


def test_plany_zapisane_w_bazie(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)

    async def run() -> list[Plan]:
        database = Database(settings.database_url)
        async with database.session() as session:
            wynik = list((await session.scalars(select(Plan))).all())
        await database.close()
        return wynik

    rekordy = {rekord.kod: rekord for rekord in asyncio.run(run())}
    assert set(rekordy) == {"free", "standard", "premium", "professional", "ultra"}
    assert rekordy["professional"].limity["zadania_rownolegle"] == 8
    assert rekordy["professional"].cena_rok_gr == 273_900


def test_zakup_wymaga_naglowka_aplikacji(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post(
        "/api/account/payments/checkout", json={"plan": "professional", "okres": "miesiac", **ZGODY}
    )
    assert odpowiedz.status_code == 403


def test_zakup_uzywa_ceny_z_konfiguracji(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post(
        "/api/account/payments/checkout",
        # Kwota podana przez klienta jest pomijana – serwer bierze cenę z konfiguracji.
        json={"plan": "professional", "okres": "rok", "cena_gr": 1, **ZGODY},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert odpowiedz.json()["url"].startswith("https://checkout.stripe.test/")
    sesja = atrapa.sesje_checkout[-1]
    assert sesja["line_items"] == [{"price": CENA_ROK, "quantity": 1}]
    assert sesja["mode"] == "subscription" and sesja["client_reference_id"] == KONTO_TESTOWE
    # Stripe Tax wyłączony; ceny planów w Stripe są brutto (VAT dolicza Nexus Home).
    assert "automatic_tax" not in sesja
    assert sesja["billing_address_collection"] == "required"
    assert sesja["customer_update"] == {"address": "auto", "name": "auto"}
    assert "1" not in json.dumps(sesja.get("amount", ""))
    assert sesja["success_url"].startswith("https://danaco-nexus.test/account/plans?zakup=udany")
    assert atrapa.klienci[KLIENT_STRIPE]["email"] == ADRES_TESTOWY


def test_zakup_odrzuca_nieznany_plan(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post(
        "/api/account/payments/checkout", json={"plan": "zloty", "okres": "miesiac", **ZGODY}, headers=HEADERS
    )
    assert odpowiedz.status_code == 400


@pytest.mark.parametrize("plan", ["free", "zespol", "bez_limitu"])
def test_zakup_odrzuca_plan_bezplatny_wycofany_i_wewnetrzny(
    client: TestClient, settings: Settings, plan: str
) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post(
        "/api/account/payments/checkout", json={"plan": plan, "okres": "miesiac", **ZGODY}, headers=HEADERS
    )
    assert odpowiedz.status_code == (409 if plan == "free" else 400)


def test_zakup_odrzuca_plan_bez_ceny_w_stripe(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    """Klucz wyszukiwania bez ceny w Stripe: plan „nie jest jeszcze w sprzedaży”, bez sesji zakupu."""
    zaloguj(client, settings)
    del atrapa.ceny[KLUCZ_MIESIAC]
    odpowiedz = client.post(
        "/api/account/payments/checkout",
        json={"plan": "professional", "okres": "miesiac", **ZGODY},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 409 and "w sprzedaży" in odpowiedz.json()["detail"]
    assert atrapa.sesje_checkout == []


def test_zakup_odrzuca_nieznany_okres(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post(
        "/api/account/payments/checkout",
        json={"plan": "professional", "okres": "tydzien", **ZGODY},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 400


def test_kupon_trafia_do_sesji_zakupu(client: TestClient, settings: Settings, atrapa: AtrapaStripe) -> None:
    zaloguj(client, settings)
    sprawdzenie = client.post("/api/account/payments/coupon", json={"kod": "LATO2026"}, headers=HEADERS)
    assert sprawdzenie.status_code == 200
    assert sprawdzenie.json()["rabat_procent"] == 20
    odpowiedz = client.post(
        "/api/account/payments/checkout",
        json={"plan": "professional", "okres": "miesiac", "kupon": "LATO2026", **ZGODY},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 200
    assert atrapa.sesje_checkout[-1]["discounts"] == [{"promotion_code": "promo_test_1"}]


def test_kupon_nieznany_odrzucony(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post("/api/account/payments/coupon", json={"kod": "NIEMA"}, headers=HEADERS)
    assert odpowiedz.status_code == 400


def test_portal_bez_zakupu_odmawia(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post("/api/account/payments/portal", headers=HEADERS)
    assert odpowiedz.status_code == 409


def test_portal_po_zakupie(client: TestClient, settings: Settings, atrapa: AtrapaStripe) -> None:
    zaloguj(client, settings)
    client.post(
        "/api/account/payments/checkout",
        json={"plan": "professional", "okres": "miesiac", **ZGODY},
        headers=HEADERS,
    )
    odpowiedz = client.post("/api/account/payments/portal", headers=HEADERS)
    assert odpowiedz.status_code == 200
    assert odpowiedz.json()["url"].startswith("https://billing.stripe.test/")
    assert atrapa.portale[-1][0] == KLIENT_STRIPE


# --- Klient Stripe z adresem e-mail i nazwą konta ---------------------------------------------

HASLO_KUPUJACEGO = "Haslo-Kupujacego-2026!"
ADRES_KUPUJACEGO = "jan@example.com"


def konto_kupujacego(settings: Settings, nazwa: str = "", firma: str = "") -> str:
    """Konto Nexus Home z hasłem; zwraca klucz subskrypcji konta."""

    async def run() -> str:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                konto = await utworz_konto(
                    session, ADRES_KUPUJACEGO, HASLO_KUPUJACEGO, name=nazwa, company=firma
                )
                return str(konto.id)
        finally:
            await database.close()

    return asyncio.run(run())


def zaloguj_kupujacego(client: TestClient, settings: Settings) -> None:
    """Loguje konto kupującego sesją Nexus Home."""
    client.cookies.clear()
    odpowiedz = client.post(
        "/api/account/login",
        json={"email": ADRES_KUPUJACEGO, "password": HASLO_KUPUJACEGO},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 200, odpowiedz.text


def klient_z_wczesniejszej_wersji(
    settings: Settings,
    atrapa: AtrapaStripe,
    konto: str,
    email: str | None = None,
    nazwa: str = "",
    **pola: Any,
) -> None:
    """Konto, któremu kasa założyła już klienta Stripe: rekord subskrypcji i klient w atrapie.

    Stan domyślny to klient z wcześniejszej wersji kasy: bez adresu, z kluczem konta jako nazwą.
    """

    async def run() -> None:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                dane = {"uzytkownik": konto, "plan_kod": "osobisty", "stripe_customer_id": KLIENT_STRIPE}
                session.add(Subskrypcja(**(dane | pola)))
        finally:
            await database.close()

    asyncio.run(run())
    atrapa.klienci[KLIENT_STRIPE] = {"id": KLIENT_STRIPE, "email": email, "name": nazwa or konto}


def kup_plan(client: TestClient, okres: str = "miesiac") -> dict[str, Any]:
    odpowiedz = client.post(
        "/api/account/payments/checkout",
        json={"plan": "professional", "okres": okres, **ZGODY},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 200, odpowiedz.text
    return odpowiedz.json()


@pytest.mark.parametrize(
    ("nazwa", "firma", "nabywca"),
    [
        ("Jan Kowalski", "Kowalski Studio", "Kowalski Studio"),
        ("Jan Kowalski", "", "Jan Kowalski"),
        ("", "", None),
    ],
)
def test_nowy_klient_stripe_ma_adres_i_nazwe_konta(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe, nazwa: str, firma: str, nabywca: str | None
) -> None:
    """Klient Stripe dostaje adres konta, a jako nazwę nabywcy firmę albo — bez niej — nazwę konta.

    Stripe drukuje tę nazwę na fakturze i pokazuje w portalu rozliczeniowym, więc klucz konta
    (identyfikator UUID) nie może jej zastępować, nawet gdy konto nie ma ani nazwy, ani firmy.
    """
    konto = konto_kupujacego(settings, nazwa, firma)
    zaloguj_kupujacego(client, settings)
    kup_plan(client)
    klient = atrapa.klienci[KLIENT_STRIPE]
    assert (klient["email"], klient["name"]) == (ADRES_KUPUJACEGO, nabywca)
    assert klient["metadata"] == {"uzytkownik": konto}
    sesja = atrapa.sesje_checkout[-1]
    assert (sesja["customer"], sesja["client_reference_id"]) == (KLIENT_STRIPE, konto)
    # Świeży klient ma komplet danych — nie ma czego odczytywać ani uzupełniać.
    assert atrapa.pobrani_klienci == [] and atrapa.aktualizacje_klientow == []


def test_klient_bez_adresu_dostaje_go_przy_nastepnym_zakupie(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    """Klient bez adresu i z kluczem konta jako nazwą zostaje uzupełniony raz, bez zakładania nowego."""
    konto = konto_kupujacego(settings, "Jan Kowalski")
    klient_z_wczesniejszej_wersji(settings, atrapa, konto)
    zaloguj_kupujacego(client, settings)

    kup_plan(client)
    assert atrapa.utworzeni_klienci == []
    assert atrapa.aktualizacje_klientow == [(KLIENT_STRIPE, ADRES_KUPUJACEGO, "Jan Kowalski")]
    assert atrapa.klienci[KLIENT_STRIPE]["email"] == ADRES_KUPUJACEGO
    assert atrapa.sesje_checkout[-1]["customer"] == KLIENT_STRIPE

    # Przy kolejnym zakupie klient ma już dane: jest odczyt, nie ma drugiej zmiany.
    kup_plan(client, "rok")
    assert atrapa.pobrani_klienci == [KLIENT_STRIPE, KLIENT_STRIPE]
    assert len(atrapa.aktualizacje_klientow) == 1


def test_zmiana_planu_tez_uzupelnia_klienta(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    """Opłacony plan zmienia się w portalu rozliczeniowym, a to też zakup — klient dostaje adres i tu."""
    konto = konto_kupujacego(settings, "Jan Kowalski")
    klient_z_wczesniejszej_wersji(
        settings,
        atrapa,
        konto,
        plan_kod="professional",
        okres="miesiac",
        status="aktywna",
        stripe_subscription_id=SUBSKRYPCJA_STRIPE,
    )
    zaloguj_kupujacego(client, settings)
    assert kup_plan(client, "rok")["tryb"] == "portal"
    assert atrapa.przeplywy[-1]["type"] == "subscription_update_confirm"
    assert atrapa.aktualizacje_klientow == [(KLIENT_STRIPE, ADRES_KUPUJACEGO, "Jan Kowalski")]
    assert atrapa.utworzeni_klienci == [] and atrapa.sesje_checkout == []


@pytest.mark.parametrize(
    ("email", "nazwa", "zmiana"),
    [
        # Adres wpisany w kasie albo w portalu rozliczeniowym zostaje; klucz konta ustępuje nazwie.
        ("ksiegowosc@example.com", "", ("", "Jan Kowalski")),
        # Nazwa ustawiona w portalu rozliczeniowym też zostaje — dochodzi tylko brakujący adres.
        (None, "Biuro Rachunkowe Nowak", (ADRES_KUPUJACEGO, "")),
        # Komplet danych: bez zmiany.
        ("ksiegowosc@example.com", "Biuro Rachunkowe Nowak", None),
    ],
)
def test_uzupelnienie_nie_nadpisuje_danych_klienta(
    client: TestClient,
    settings: Settings,
    atrapa: AtrapaStripe,
    email: str | None,
    nazwa: str,
    zmiana: tuple[str, str] | None,
) -> None:
    konto = konto_kupujacego(settings, "Jan Kowalski")
    klient_z_wczesniejszej_wersji(settings, atrapa, konto, email, nazwa)
    zaloguj_kupujacego(client, settings)
    kup_plan(client)
    assert atrapa.aktualizacje_klientow == ([] if zmiana is None else [(KLIENT_STRIPE, *zmiana)])


def test_blad_uzupelnienia_nie_zatrzymuje_zakupu(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe, caplog: pytest.LogCaptureFixture
) -> None:
    """Uzupełnienie danych klienta nie jest warunkiem płatności; błąd Stripe trafia do dziennika."""
    konto = konto_kupujacego(settings, "Jan Kowalski")
    klient_z_wczesniejszej_wersji(settings, atrapa, konto)
    atrapa.blad_aktualizacji = BladStripe("Invalid email address", 400)
    zaloguj_kupujacego(client, settings)
    with caplog.at_level(logging.WARNING, logger="nexus_home.payments.services"):
        kup_plan(client)
    assert atrapa.sesje_checkout[-1]["customer"] == KLIENT_STRIPE
    wpisy = [wpis.getMessage() for wpis in caplog.records if wpis.name == "nexus_home.payments.services"]
    assert any(KLIENT_STRIPE in wpis for wpis in wpisy)
    # W dzienniku jest identyfikator klienta, nie adres konta.
    assert not any(ADRES_KUPUJACEGO in wpis for wpis in wpisy)


# Metoda, ścieżka i pola formularza jednego żądania wysłanego przez klienta HTTP Stripe.
ZadanieHttp = tuple[str, str, list[tuple[str, str]]]


def zadania_http(praca: Callable[[KlientHttpStripe], Awaitable[None]]) -> list[ZadanieHttp]:
    """Żądania, które ``KlientHttpStripe`` wysłał w trakcie ``praca`` (atrapa transportu, bez sieci)."""
    zadania: list[ZadanieHttp] = []

    def obsluz(zadanie: httpx.Request) -> httpx.Response:
        zadania.append((zadanie.method, zadanie.url.path, parse_qsl(zadanie.read().decode())))
        return httpx.Response(200, json={"id": "cus_1", "object": "customer", "url": "https://stripe.test/x"})

    ustawienia = UstawieniaPlatnosci(stripe_klucz=KLUCZ_TESTOWY, api_url="https://stripe.test/v1")

    async def run() -> None:
        klient = KlientHttpStripe(ustawienia, transport=httpx.MockTransport(obsluz))
        try:
            await praca(klient)
        finally:
            await klient.zamknij()

    asyncio.run(run())
    return zadania


def test_klient_http_podaje_czas_odpowiedzi_stripe() -> None:
    """Pobrana subskrypcja niesie chwilę odpowiedzi według zegara Stripe (nagłówek ``Date``) —
    tym samym zegarem liczone jest ``created`` zdarzeń, z którymi porównuje ją ochrona kolejności."""

    def obsluz(_zadanie: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"id": "sub_1"}, headers={"Date": "Tue, 29 Sep 2026 02:30:05 GMT"})

    ustawienia = UstawieniaPlatnosci(stripe_klucz=KLUCZ_TESTOWY, api_url="https://stripe.test/v1")

    async def run() -> dict[str, Any]:
        klient = KlientHttpStripe(ustawienia, transport=httpx.MockTransport(obsluz))
        try:
            return await klient.pobierz_subskrypcje("sub_1")
        finally:
            await klient.zamknij()

    wynik = asyncio.run(run())
    assert wynik[CZAS_ODPOWIEDZI] == int(datetime(2026, 9, 29, 2, 30, 5, tzinfo=UTC).timestamp())


def test_klient_http_wysyla_post_formularzem() -> None:
    """POST do Stripe idzie formularzem, a pola zagnieżdżone są spłaszczone jak w API Stripe.

    Lista par podana jako ``data=`` szła w httpx 0.28 jako surowy strumień, a AsyncClient
    zgłaszał RuntimeError — żaden POST (klient, Checkout, portal) nie dochodził do Stripe.
    """

    async def praca(klient: KlientHttpStripe) -> None:
        await klient.utworz_klienta("anna@example.com", "Nowak Studio", {"uzytkownik": "konto-1"})
        await klient.utworz_sesje_checkout(
            {"mode": "payment", "line_items": [{"price": "price_1", "quantity": 1}]}
        )

    assert zadania_http(praca) == [
        (
            "POST",
            "/v1/customers",
            [("metadata[uzytkownik]", "konto-1"), ("email", "anna@example.com"), ("name", "Nowak Studio")],
        ),
        (
            "POST",
            "/v1/checkout/sessions",
            [("mode", "payment"), ("line_items[0][price]", "price_1"), ("line_items[0][quantity]", "1")],
        ),
    ]


def test_klient_http_odczytuje_i_uzupelnia_klienta() -> None:
    """Odczyt i zmiana klienta idą na ``/customers/{id}``; pusta wartość zmiany nie trafia do Stripe."""

    async def praca(klient: KlientHttpStripe) -> None:
        await klient.pobierz_klienta("cus_1")
        await klient.aktualizuj_klienta("cus_1", ADRES_KUPUJACEGO, "Kowalski Studio")
        await klient.aktualizuj_klienta("cus_1", nazwa="Kowalski Studio")

    assert zadania_http(praca) == [
        ("GET", "/v1/customers/cus_1", []),
        ("POST", "/v1/customers/cus_1", [("email", ADRES_KUPUJACEGO), ("name", "Kowalski Studio")]),
        ("POST", "/v1/customers/cus_1", [("name", "Kowalski Studio")]),
    ]


def test_webhook_bez_podpisu_odrzucony(client: TestClient) -> None:
    odpowiedz = client.post("/api/account/payments/webhook", json=zdarzenie("invoice.paid", faktura_stripe()))
    assert odpowiedz.status_code == 400


def test_webhook_z_blednym_podpisem_odrzucony(client: TestClient) -> None:
    ladunek = json.dumps(zdarzenie("invoice.paid", faktura_stripe())).encode("utf-8")
    odpowiedz = client.post(
        "/api/account/payments/webhook",
        content=ladunek,
        headers={"Stripe-Signature": podpisz_ladunek(ladunek, "whsec_inny_sekret")},
    )
    assert odpowiedz.status_code == 400


def test_webhook_nie_wymaga_sesji_i_zapisuje_subskrypcje(client: TestClient, settings: Settings) -> None:
    odpowiedz = wyslij_zdarzenie(client, zdarzenie("customer.subscription.created", subskrypcja_stripe()))
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert odpowiedz.json() == {"otrzymano": True, "obsluzone": True, "typ": "customer.subscription.created"}
    zaloguj(client, settings)
    stan = client.get("/api/account/payments/subscription").json()
    assert stan["plan"] == "professional" and stan["status"] == "aktywna" and stan["okres"] == "miesiac"
    assert stan["limity"]["automatyzacje"] == 100
    assert stan["okres_do"].startswith("2026-")


def test_webhook_jest_idempotentny(client: TestClient, settings: Settings) -> None:
    tresc = zdarzenie("customer.subscription.created", subskrypcja_stripe())
    assert wyslij_zdarzenie(client, tresc).json()["obsluzone"] is True
    powtorka = wyslij_zdarzenie(client, tresc)
    assert powtorka.status_code == 200
    assert powtorka.json()["duplikat"] is True

    async def run() -> int:
        database = Database(settings.database_url)
        async with database.session() as session:
            liczba = await session.scalar(select(func.count()).select_from(ZdarzenieStripe))
        await database.close()
        return int(liczba or 0)

    assert asyncio.run(run()) == 1


def test_webhook_zdarzenie_zapisane_przed_zmiana_stanu(client: TestClient, settings: Settings) -> None:
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.updated", subskrypcja_stripe("past_due")))

    async def run() -> tuple[ZdarzenieStripe, Subskrypcja]:
        database = Database(settings.database_url)
        async with database.session() as session:
            wpis = await session.get(ZdarzenieStripe, "evt_test_1")
            stan = await session.scalar(select(Subskrypcja))
        await database.close()
        assert wpis is not None and stan is not None
        return wpis, stan

    wpis, stan = asyncio.run(run())
    assert wpis.status == "przetworzone" and wpis.ladunek["type"] == "customer.subscription.updated"
    assert wpis.przetworzone_at is not None
    assert stan.status == "zalegla"
    # Zdarzenie podjęte raz, z czasem zdarzenia zapisanym przy subskrypcji (starsze zdarzenie
    # nie cofnie stanu).
    assert wpis.proby == 1 and wpis.podjete_at is not None
    assert stan.zdarzenie_at == datetime.fromtimestamp(1_771_200_200, UTC)


def test_webhook_nieobslugiwany_typ_jest_pomijany(client: TestClient) -> None:
    odpowiedz = wyslij_zdarzenie(client, zdarzenie("customer.created", {"id": KLIENT_STRIPE}))
    assert odpowiedz.status_code == 200 and odpowiedz.json()["obsluzone"] is False


def test_webhook_anulowanie_wraca_do_planu_bezplatnego(client: TestClient, settings: Settings) -> None:
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.created", subskrypcja_stripe()))
    wyslij_zdarzenie(
        client,
        zdarzenie("customer.subscription.deleted", subskrypcja_stripe("canceled"), "evt_test_2"),
    )
    zaloguj(client, settings)
    stan = client.get("/api/account/payments/subscription").json()
    assert stan["plan"] == "free" and stan["status"] == "anulowana"
    assert stan["limity"]["zadania_rownolegle"] == 0 and stan["uslugi"] == []


def test_webhook_faktury_trafiaja_na_liste(client: TestClient, settings: Settings) -> None:
    wyslij_zdarzenie(client, zdarzenie("invoice.paid", faktura_stripe()))
    wyslij_zdarzenie(
        client, zdarzenie("invoice.payment_failed", faktura_stripe("open", "in_test_2"), "evt_test_3")
    )
    zaloguj(client, settings)
    faktury = client.get("/api/account/payments/invoices").json()
    assert {pozycja["status"] for pozycja in faktury} == {"paid", "open"}
    oplacona = next(pozycja for pozycja in faktury if pozycja["status"] == "paid")
    assert oplacona["kwota_gr"] == 4900 and oplacona["numer"] == "NEXUS-2026-0001"
    assert oplacona["pdf_url"].endswith(".pdf")


def test_faktury_odswiezane_ze_stripe(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    client.post(
        "/api/account/payments/checkout",
        json={"plan": "professional", "okres": "miesiac", **ZGODY},
        headers=HEADERS,
    )
    faktury = client.get("/api/account/payments/invoices?odswiez=1").json()
    assert len(faktury) == 1 and faktury[0]["numer"] == "NEXUS-2026-0001"


def test_powrot_z_checkoutu_uzgadnia_stan(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post("/api/account/payments/return", json={"sesja": "cs_test_1"}, headers=HEADERS)
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert odpowiedz.json()["plan"] == "professional" and odpowiedz.json()["status"] == "aktywna"


def test_limity_konta_z_zapisanej_subskrypcji(client: TestClient, settings: Settings) -> None:
    """Limity konta rozstrzyga zapisana subskrypcja: bez opłaconego planu — plan Nexus Free."""

    async def run() -> None:
        database = Database(settings.database_url)
        limity = await limity_uzytkownika(database, KONTO_TESTOWE)
        assert (limity.plan, limity.zadania_rownolegle, limity.automatyzacje) == ("free", 0, 0)
        assert limity.uslugi == () and limity.przestrzen_mb == 0
        async with database.session() as session:
            session.add(Subskrypcja(uzytkownik=KONTO_TESTOWE))
        async with database.session() as session:
            await session.execute(
                update(Subskrypcja)
                .where(Subskrypcja.uzytkownik == KONTO_TESTOWE)
                .values(plan_kod="professional", status="aktywna")
            )
        limity = await limity_uzytkownika(database, KONTO_TESTOWE)
        assert (limity.plan, limity.zadania_rownolegle, limity.automatyzacje) == ("professional", 8, 100)
        assert (limity.uslugi, limity.krotnosc_agenta, limity.przestrzen_mb) == (("agent",), 5, 2_048)
        await database.close()

    asyncio.run(run())


def test_kodowanie_formularza_stripe() -> None:
    """Dane zagnieżdżone trafiają do Stripe w zapisie ``a[b][0][c]``."""
    pary = dict(
        koduj_formularz(
            {
                "mode": "subscription",
                "line_items": [{"price": CENA_MIESIAC, "quantity": 1}],
                "metadata": {"uzytkownik": KONTO_TESTOWE},
                "allow_promotion_codes": True,
                "pominiete": None,
            }
        )
    )
    assert pary["line_items[0][price]"] == CENA_MIESIAC
    assert pary["line_items[0][quantity]"] == "1"
    assert pary["metadata[uzytkownik]"] == KONTO_TESTOWE
    assert pary["allow_promotion_codes"] == "true"
    assert "pominiete" not in pary


def stan_konta(client: TestClient) -> dict[str, Any]:
    """Stan sprzedaży widziany przez interfejs (moduł Płatności)."""
    return client.get("/api/account/payments/subscription").json()


def test_cennik_publiczny_dostepny_bez_logowania(client: TestClient) -> None:
    """Portal pokazuje cennik przed zalogowaniem – to ta sama definicja planów."""
    odpowiedz = client.get("/api/account/payments/pricing")
    assert odpowiedz.status_code == 200, odpowiedz.text
    dane = odpowiedz.json()
    assert [pozycja["kod"] for pozycja in dane["plany"]] == [
        "free",
        "standard",
        "premium",
        "professional",
        "ultra",
    ]
    assert dane["sprzedaz_aktywna"] is True and dane["waluta"] == "pln"
    # Przedłużenie dostępu: tylko kwoty z cennika z 28.09.2026 (20–200 zł).
    assert dane["doladowania_gr"] == [2_000, 5_000, 10_000, 15_000, 20_000]
    # Publiczny cennik nie niesie żadnych danych konta.
    assert "subskrypcja" not in dane


def test_cennik_publiczny_zgodny_z_modulem(client: TestClient, settings: Settings) -> None:
    publiczny = client.get("/api/account/payments/pricing").json()
    zaloguj(client, settings)
    modul = client.get("/api/account/payments/plans").json()
    assert publiczny["plany"] == modul["plany"]
    assert publiczny["waluta"] == modul["waluta"]


def test_stan_planu_bezplatnego_wskazuje_wybor_planu(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    stan = stan_konta(client)["stan"]
    assert stan["kod"] == "plan_bezplatny" and stan["dzialanie"] == "wybierz_plan"
    assert stan["etykieta_dzialania"] == "Wybierz plan"


def test_stan_planu_aktywnego(client: TestClient, settings: Settings) -> None:
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.created", subskrypcja_biezaca()))
    zaloguj(client, settings)
    dane = stan_konta(client)
    assert dane["stan"]["kod"] == "plan_aktywny" and dane["stan"]["ton"] == "sukces"
    assert dane["ma_platny_plan"] is True and dane["faktura_do_zaplaty"] is None


def test_platnosc_odrzucona_prowadzi_do_faktury(client: TestClient, settings: Settings) -> None:
    """Zaległa płatność: stan błędu i wskazanie nieopłaconej faktury."""
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.updated", subskrypcja_biezaca("past_due")))
    wyslij_zdarzenie(
        client, zdarzenie("invoice.payment_failed", faktura_stripe("open", "in_test_9"), "evt_test_9")
    )
    zaloguj(client, settings)
    dane = stan_konta(client)
    assert dane["status"] == "zalegla"
    assert dane["stan"]["kod"] == "platnosc_odrzucona" and dane["stan"]["ton"] == "blad"
    assert dane["stan"]["dzialanie"] == "zaplac_fakture"
    assert dane["faktura_do_zaplaty"]["strona_url"].endswith("in_test_9")
    assert "Popraw dane karty" in dane["stan"]["komunikat"]


def test_platnosc_niedokonczona_ma_komunikat(client: TestClient, settings: Settings) -> None:
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.created", subskrypcja_biezaca("incomplete")))
    zaloguj(client, settings)
    stan = stan_konta(client)["stan"]
    assert stan["kod"] == "platnosc_niedokonczona"
    # Bez zaległej faktury jedynym wyjściem jest portal rozliczeniowy.
    assert stan["dzialanie"] == "portal" and "Dokończ płatność" in stan["komunikat"]


def test_subskrypcja_wygasla_prowadzi_do_cennika(client: TestClient, settings: Settings) -> None:
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.created", subskrypcja_biezaca()))
    wyslij_zdarzenie(
        client, zdarzenie("customer.subscription.deleted", subskrypcja_biezaca("canceled"), "evt_test_8")
    )
    zaloguj(client, settings)
    dane = stan_konta(client)
    assert dane["plan"] == "free" and dane["ma_platny_plan"] is False
    assert dane["stan"]["kod"] == "subskrypcja_wygasla"
    assert dane["stan"]["dzialanie"] == "wybierz_plan"


def test_oplacony_okres_minal(client: TestClient, settings: Settings) -> None:
    """Aktywna subskrypcja z zamkniętym okresem: konto widzi, że brak potwierdzenia odnowienia."""
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.updated", subskrypcja_stripe()))
    zaloguj(client, settings)
    stan = stan_konta(client)["stan"]
    assert stan["kod"] == "subskrypcja_wygasla" and stan["dzialanie"] == "portal"


def test_rezygnacja_zlozona_widoczna_w_stanie(client: TestClient, settings: Settings) -> None:
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.updated", subskrypcja_biezaca(anuluj=True)))
    zaloguj(client, settings)
    stan = stan_konta(client)["stan"]
    assert stan["kod"] == "rezygnacja_zlozona" and stan["etykieta_dzialania"] == "Wznów plan"


def test_zmiana_planu_idzie_przez_portal(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    """Przy opłaconym planie zakup nie zakłada drugiej subskrypcji, tylko otwiera zmianę planu."""
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.created", subskrypcja_biezaca()))
    zaloguj(client, settings)
    odpowiedz = client.post(
        "/api/account/payments/checkout",
        json={"plan": "professional", "okres": "rok", **ZGODY},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 200, odpowiedz.text
    wynik = odpowiedz.json()
    assert wynik["tryb"] == "portal" and wynik["plan"] == "professional" and wynik["okres"] == "rok"
    assert wynik["url"].startswith("https://billing.stripe.test/")
    zmiana = atrapa.przeplywy[-1]
    assert zmiana["type"] == "subscription_update_confirm"
    potwierdzenie = zmiana["subscription_update_confirm"]
    assert potwierdzenie["subscription"] == SUBSKRYPCJA_STRIPE
    # Wybrany plan dociera do Stripe: portal otwiera się na potwierdzeniu, nie na liście planów.
    assert potwierdzenie["items"] == [{"id": "si_test_1", "price": CENA_ROK, "quantity": 1}]
    assert "discounts" not in potwierdzenie
    assert atrapa.sesje_checkout == []


def test_zmiana_planu_niesie_kod_rabatowy(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    """Kod rabatowy podany przy zmianie planu idzie do Stripe, a nie znika po drodze."""
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.created", subskrypcja_biezaca()))
    zaloguj(client, settings)
    odpowiedz = client.post(
        "/api/account/payments/checkout",
        json={"plan": "professional", "okres": "rok", "kupon": "LATO2026", **ZGODY},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 200, odpowiedz.text
    potwierdzenie = atrapa.przeplywy[-1]["subscription_update_confirm"]
    assert potwierdzenie["discounts"] == [{"promotion_code": "promo_test_1"}]


def test_zmiana_planu_odrzuca_niewazny_kod_rabatowy(client: TestClient, settings: Settings) -> None:
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.created", subskrypcja_biezaca()))
    zaloguj(client, settings)
    odpowiedz = client.post(
        "/api/account/payments/checkout",
        json={"plan": "professional", "okres": "rok", "kupon": "ZIMA2025", **ZGODY},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 400
    assert "stracił ważność" in odpowiedz.json()["detail"]


def test_zakup_tego_samego_planu_odrzucony(client: TestClient, settings: Settings) -> None:
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.created", subskrypcja_biezaca()))
    zaloguj(client, settings)
    odpowiedz = client.post(
        "/api/account/payments/checkout",
        json={"plan": "professional", "okres": "miesiac", **ZGODY},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 409
    assert "jest już aktywny" in odpowiedz.json()["detail"]


def test_rezygnacja_otwiera_portal_na_rezygnacji(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.created", subskrypcja_biezaca()))
    zaloguj(client, settings)
    odpowiedz = client.post("/api/account/payments/cancellation", headers=HEADERS)
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert atrapa.przeplywy[-1]["type"] == "subscription_cancel"
    assert atrapa.portale[-1][1].endswith("?powrot=rozliczenia")


def test_rezygnacja_bez_platnego_planu_odmawia(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post("/api/account/payments/cancellation", headers=HEADERS)
    assert odpowiedz.status_code == 409
    assert "Nie masz wykupionego planu" in odpowiedz.json()["detail"]


def test_rezygnacja_juz_zlozona_odmawia(client: TestClient, settings: Settings) -> None:
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.updated", subskrypcja_biezaca(anuluj=True)))
    zaloguj(client, settings)
    odpowiedz = client.post("/api/account/payments/cancellation", headers=HEADERS)
    assert odpowiedz.status_code == 409
    assert "już złożona" in odpowiedz.json()["detail"]


def test_kupon_wygasly_odrzucony_z_podpowiedzia(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post("/api/account/payments/coupon", json={"kod": "ZIMA2025"}, headers=HEADERS)
    assert odpowiedz.status_code == 400
    tresc = odpowiedz.json()["detail"]
    assert "stracił ważność" in tresc and "19.02.2025" in tresc


def test_kupon_wyczerpany_odrzucony(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post("/api/account/payments/coupon", json={"kod": "WYCZERPANY"}, headers=HEADERS)
    assert odpowiedz.status_code == 400
    assert "już wykorzystany" in odpowiedz.json()["detail"]


def test_kupon_nieznany_podpowiada_zakup_bez_kodu(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post("/api/account/payments/coupon", json={"kod": "NIEMA"}, headers=HEADERS)
    assert odpowiedz.status_code == 400
    assert "bez kodu" in odpowiedz.json()["detail"]


def test_sprzedaz_niewlaczona_zatrzymuje_zakup(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Serwer bez klucza Stripe: cennik informuje, a zakup kończy się komunikatem, nie błędem."""
    zaloguj(client, settings)
    monkeypatch.delenv("DANACO_NEXUS_1_HOME_PAYMENTS_STRIPE_KEY")
    ustawienia_platnosci.cache_clear()
    cennik = client.get("/api/account/payments/pricing").json()
    assert cennik["sprzedaz_aktywna"] is False
    assert all(not any(pozycja["do_kupienia"].values()) for pozycja in cennik["plany"])
    stan = stan_konta(client)["stan"]
    assert stan["kod"] == "sprzedaz_wylaczona" and stan["dzialanie"] == "brak"
    odpowiedz = client.post(
        "/api/account/payments/checkout",
        json={"plan": "professional", "okres": "miesiac", **ZGODY},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 409
    assert "Sprzedaż nie jest jeszcze włączona" in odpowiedz.json()["detail"]
    assert (
        client.post("/api/account/payments/coupon", json={"kod": "LATO2026"}, headers=HEADERS).status_code
        == 409
    )


def test_sprzedaz_bez_klucza_mimo_cennika_nie_pokazuje_planu_jako_dostepnego(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Konfiguracja niepełna: są klucze cen, nie ma klucza Stripe (na przykład plik nie do odczytu)."""
    zaloguj(client, settings)
    monkeypatch.delenv("DANACO_NEXUS_1_HOME_PAYMENTS_STRIPE_KEY")
    ustawienia_platnosci.cache_clear()
    cennik = client.get("/api/account/payments/pricing").json()
    pro = next(pozycja for pozycja in cennik["plany"] if pozycja["kod"] == "professional")
    # Kwota nadal przychodzi z katalogu, ale zakupu nie da się zacząć.
    assert cennik["sprzedaz_aktywna"] is False and pro["cena_miesiac_gr"] == 24_900
    assert pro["do_kupienia"] == {"miesiac": False, "rok": False}
    odpowiedz = client.post(
        "/api/account/payments/checkout",
        json={"plan": "professional", "okres": "miesiac", **ZGODY},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 409


def test_katalog_nie_sprzedaje_limitow_bez_egzekwowania(client: TestClient, settings: Settings) -> None:
    """Zakres planu obiecuje wyłącznie to, co aplikacje naprawdę egzekwują.

    Pierwszeństwo w kolejce nie jest egzekwowane niczym, więc nie ma prawa pojawić się w zakresie.
    """
    zaloguj(client, settings)
    dane = client.get("/api/account/payments/plans").json()
    zawartosc = [zdanie for pozycja in dane["plany"] for zdanie in pozycja["zawartosc"]]
    assert not any("Pierwszeństwo" in zdanie for zdanie in zawartosc)
    # Modułu automatyzacji w aplikacjach nie ma, więc katalog nie ma prawa ich obiecywać:
    # użytkownik kupowałby plan między innymi za funkcję, której nie dostanie.
    assert not any("utomatyzac" in zdanie for zdanie in zawartosc)


def test_cennik_bez_okresu_probnego_i_oplaty_za_miejsce(client: TestClient, settings: Settings) -> None:
    """Okresu próbnego i opłaty za miejsce nie ma — cennik nie niesie ich pól (umowa planów)."""
    zaloguj(client, settings)
    for pozycja in client.get("/api/account/payments/plans").json()["plany"]:
        for pole in (
            "probny",
            "okres_probny_dni",
            "oplata_za_miejsce",
            "cena_miejsca_miesiac_gr",
            "miejsca_min",
        ):
            assert pole not in pozycja, (pozycja["kod"], pole)
        assert not any("próbn" in zdanie or "7 dni" in zdanie for zdanie in pozycja["zawartosc"])


def test_limity_planu_bez_rozmiaru_pliku() -> None:
    """Rozmiar jednego pliku jest ustawieniem serwera aplikacji, nie cechą planu — Home go nie podaje."""
    assert all("plik_mb" not in limity_pozycji(pozycja) for pozycja in KATALOG)
    assert "plik_mb" not in limity_planu("professional", "aktywna").mapa()


def test_jedyny_plan_bezplatny_to_free_a_komunikaty_nie_mowia_o_kredytach() -> None:
    """Bezpłatny jest wyłącznie Nexus Free; komunikaty nie mówią o kredytach.

    Słowo „kredyty” nie pada w komunikatach dla użytkownika: jednostka rozliczeniowa jest
    nasza, nie jego. Na zewnątrz mówimy o zakresie pracy i dostępie w okresie rozliczeniowym
    (ta sama zasada co w cenniku i w module płatności).
    """
    assert [pozycja.kod for pozycja in KATALOG if pozycja.bezplatny] == ["free"]
    bez_planu = stan_sprzedazy(Subskrypcja(uzytkownik=KONTO_TESTOWE, plan_kod="free", status="brak"), True)
    assert "Nexus Free" in bez_planu.komunikat
    teksty = f"{bez_planu.tytul} {bez_planu.komunikat} {KOMUNIKAT_SPRZEDAZ_WYLACZONA}"
    assert "kredyt" not in teksty.lower() and "próbn" not in teksty


def test_adres_powrotu_z_portalu_wraca_na_ekran_platnosci() -> None:
    adresy = adresy_powrotu(ustawienia_platnosci(), "https://danaco-nexus.test")
    assert adresy.portal == "https://danaco-nexus.test/account/plans?powrot=rozliczenia"
    assert adresy.anulowanie.endswith("?zakup=anulowany")


def test_stan_sprzedazy_rozpoznaje_kazdy_przypadek() -> None:
    """Stany brzegowe rozstrzygane bez bazy – jedna funkcja dla serwera i interfejsu."""
    bezplatna = Subskrypcja(uzytkownik=KONTO_TESTOWE, plan_kod="free", status="brak")
    assert stan_sprzedazy(bezplatna, True).kod == "plan_bezplatny"
    assert stan_sprzedazy(bezplatna, False).kod == "sprzedaz_wylaczona"
    zalegla = Subskrypcja(uzytkownik=KONTO_TESTOWE, plan_kod="professional", status="zalegla")
    stan = stan_sprzedazy(zalegla, True, Faktura(status="open", strona_url="https://stripe.test/f"))
    assert stan.kod == "platnosc_odrzucona" and stan.dzialanie == "zaplac_fakture"


def test_rezygnacja_po_oplaconym_okresie_nie_udaje_braku_odnowienia() -> None:
    """Złożona rezygnacja wyprzedza „opłacony okres minął” – odnowienia nie miało być."""
    teraz = datetime(2026, 3, 1, tzinfo=UTC)
    koniec = datetime(2026, 2, 15, tzinfo=UTC)
    po_rezygnacji = Subskrypcja(
        uzytkownik=KONTO_TESTOWE,
        plan_kod="professional",
        status="aktywna",
        anuluj_na_koniec=True,
        okres_do=koniec,
    )
    stan = stan_sprzedazy(po_rezygnacji, True, None, teraz)
    assert stan.kod == "rezygnacja_zlozona" and stan.dzialanie == "wybierz_plan"
    assert "zgodnie ze złożoną rezygnacją" in stan.komunikat
    bez_rezygnacji = Subskrypcja(
        uzytkownik=KONTO_TESTOWE, plan_kod="professional", status="aktywna", okres_do=koniec
    )
    assert stan_sprzedazy(bez_rezygnacji, True, None, teraz).kod == "subskrypcja_wygasla"


def test_cennik_pomija_klucz_wycofanego_pakietu_z_ostrzezeniem(caplog: pytest.LogCaptureFixture) -> None:
    """Pakiety kredytów wycofano 28.09.2026: klucz ``pakiet:<kod>`` nie daje żadnej ceny.

    Stary wpis w środowisku nie może niczego wystawić do sprzedaży ani przestawić planu,
    a dziennik ma powiedzieć, dlaczego pozycja zniknęła i co z nią zrobić.
    """
    with caplog.at_level(logging.WARNING, logger="nexus_home.payments.configuration"):
        ustawienia = UstawieniaPlatnosci(
            ceny="premium:miesiac=nexus_premium_inna;pakiet:maly=price_test_pakiet_maly"
        )
        cennik = ustawienia.cennik
    assert "pakiet:maly" not in cennik
    assert ustawienia.plan_dla_klucza("price_test_pakiet_maly") is None
    assert "'pakiet:maly'" in caplog.text
    assert "pakiety kredytów wycofane 28.09.2026" in caplog.text
    # Nadpisanie klucza ze środowiska zastępuje klucz domyślny; pozostałe zostają.
    assert ustawienia.klucz_ceny("premium", "miesiac") == "nexus_premium_inna"
    assert ustawienia.plan_dla_klucza("nexus_premium_inna") == ("premium", "miesiac")
    assert ustawienia.klucz_ceny("ultra", "rok") == "nexus_ultra_year_brutto"


def test_klucze_cen_jak_w_nexus_2() -> None:
    """Klucze wyszukiwania cen Stripe planów płatnych: ceny brutto z przyrostkiem ``_brutto``."""
    ustawienia = UstawieniaPlatnosci()
    for plan in ("standard", "premium", "professional", "ultra"):
        assert ustawienia.klucz_ceny(plan, "miesiac") == f"nexus_{plan}_month_brutto"
        assert ustawienia.klucz_ceny(plan, "rok") == f"nexus_{plan}_year_brutto"
    assert (
        ustawienia.klucz_ceny("free", "miesiac") == ""
        and ustawienia.plan_dla_klucza("nexus_business_month_brutto") is None
    )


def test_punkty_sprzedazy_pakietow_nie_istnieja(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    """Oba punkty API pakietów kredytów zniknęły razem z pakietami (28.09.2026).

    Konto jest zalogowane, a zapis niesie nagłówek aplikacji, więc 404 rozstrzyga trasowanie,
    a nie brak sesji ani ochrona CSRF. Do Stripe nic nie wychodzi.
    """
    zaloguj(client, settings)
    assert client.get("/api/account/payments/packages").status_code == 404
    odpowiedz = client.post(
        "/api/account/payments/packages/checkout", json={"pakiet": "maly"}, headers=HEADERS
    )
    assert odpowiedz.status_code == 404
    assert atrapa.sesje_checkout == []


def test_pusta_zmienna_pliku_wylacza_sprzedaz(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    """Środowisko próbne wyłącza sprzedaż, przykrywając wpisy z `.env` pustą wartością.

    Pusta wartość musi znaczyć „nie ma pliku”, a nie „plik o pustej nazwie” — inaczej środowisko
    próbne pracowałoby na kluczu produkcyjnym z włączoną sprzedażą.
    """
    from nexus_home.payments.configuration import UstawieniaPlatnosci

    klucz = tmp_path / "stripe-klucz"
    klucz.write_text("sk_test_abc", encoding="utf-8")

    monkeypatch.setenv("DANACO_NEXUS_1_HOME_PAYMENTS_STRIPE_KEY_FILE", str(klucz))
    assert UstawieniaPlatnosci().klucz == "sk_test_abc"

    monkeypatch.setenv("DANACO_NEXUS_1_HOME_PAYMENTS_STRIPE_KEY_FILE", "")
    monkeypatch.setenv("DANACO_NEXUS_1_HOME_PAYMENTS_STRIPE_KEY", "")
    assert UstawieniaPlatnosci().klucz == ""


# --- Kredyty planu z opłaconej faktury ---------------------------------------------------
#
# Przydział planu przychodzi z każdą opłaconą fakturą subskrypcji — raz na fakturę. Okresu
# próbnego ani przydziału startowego nie ma (umowa planów z 07.10.2026). Scenariusze biegną na
# koncie klienta.

PREMIUM = next(plan for plan in KATALOG if plan.kod == "premium")
PROFESSIONAL = next(plan for plan in KATALOG if plan.kod == "professional")
PELNY = PREMIUM.kredyty_okresowo
CENA_PREMIUM = "price_test_premium_miesiac"
# Konto klienta — tak kasa zapisuje je w metadanych Stripe.
KONTO_KLIENTA = "5b0c3a52-6f1e-4c8e-9d7a-2f4e8b1c9a10"


def subskrypcja_klienta(
    status: str, plan: str = "premium", cena: str = CENA_PREMIUM, klucz: str = "nexus_premium_month_brutto"
) -> dict[str, Any]:
    """Subskrypcja klienta z ceną rozwiniętą do obiektu (identyfikator i klucz wyszukiwania)."""
    return {
        **subskrypcja_biezaca(status),
        "metadata": {"uzytkownik": KONTO_KLIENTA, "plan": plan, "okres": "miesiac"},
        "items": {
            "object": "list",
            "data": [{"id": "si_test_1", "price": {"id": cena, "lookup_key": klucz}}],
        },
    }


def faktura_subskrypcji(
    identyfikator: str, kwota_gr: int, powod: str, plan: str = "premium"
) -> dict[str, Any]:
    """Opłacona faktura subskrypcji klienta; ``billing_reason`` i metadane subskrypcji jak w Stripe."""
    return {
        **faktura_stripe("paid", identyfikator),
        "subscription": SUBSKRYPCJA_STRIPE,
        "billing_reason": powod,
        "amount_due": kwota_gr,
        "amount_paid": kwota_gr,
        "total": kwota_gr,
        "metadata": {"uzytkownik": KONTO_KLIENTA},
        "parent": {"subscription_details": {"metadata": {"plan": plan}}},
    }


def ksiega_klienta(settings: Settings) -> tuple[int, list[str]]:
    """Saldo konta klienta i powody wpisów księgi (od najstarszego)."""

    async def run() -> tuple[int, list[str]]:
        database = Database(settings.database_url)
        try:
            konto = uuid.UUID(KONTO_KLIENTA)
            saldo = (await kredyty.stan(database, konto)).saldo
            wpisy = await kredyty.historia(database, konto)
        finally:
            await database.close()
        return saldo, [wpis["powod"] for wpis in reversed(wpisy)]

    return asyncio.run(run())


def test_sesja_wycofanego_pakietu_nie_dopisuje_kredytow(
    client: TestClient, settings: Settings, caplog: pytest.LogCaptureFixture
) -> None:
    """Opłacona sesja z ``metadata.pakiet`` po 28.09.2026: bez kredytów i bez zmian w subskrypcji.

    Pakietów nikt nie kupił, ale gdyby taka sesja przyszła, ostrzeżenie w dzienniku ma
    wystarczyć do wyjaśnienia jej ręcznie: identyfikator sesji, konto i kwota.
    """
    sesja = {
        "id": "cs_test_pakiet_wycofany",
        "object": "checkout.session",
        "mode": "payment",
        "payment_status": "paid",
        "customer": KLIENT_STRIPE,
        "amount_total": 7_900,
        "metadata": {"uzytkownik": KONTO_KLIENTA, "pakiet": "maly", "kredyty": "5000"},
    }
    przed = migawka_bazy(settings)

    with caplog.at_level(logging.WARNING, logger="nexus_home.payments.events"):
        odpowiedz = wyslij_zdarzenie(
            client, zdarzenie("checkout.session.completed", sesja, "evt_pakiet_wycofany")
        )

    assert odpowiedz.status_code == 200, odpowiedz.text
    assert migawka_bazy(settings) == przed
    assert "pakiety kredytów wycofane 28.09.2026" in caplog.text
    for szczegol in ("cs_test_pakiet_wycofany", KONTO_KLIENTA, "'maly'", "7900"):
        assert szczegol in caplog.text, szczegol


@pytest.mark.parametrize("kwota_gr", [8_900, 0], ids=["platna", "rabat-100-procent"])
@pytest.mark.parametrize("stan_przed_faktura", [True, False], ids=["stan-najpierw", "faktura-najpierw"])
def test_kazda_oplacona_faktura_daje_przydzial_planu_raz(
    client: TestClient, settings: Settings, kwota_gr: int, stan_przed_faktura: bool
) -> None:
    """Zakup i odnowienie Personal Premium: po jednym pełnym przydziale na opłaconą fakturę.

    Stripe nie gwarantuje kolejności zdarzeń, więc faktura bywa doręczona przed subskrypcją.
    Pełny rabat (faktura na 0 zł) nie zmienia tego, że plan jest opłacony.
    """
    assert PREMIUM.kredyty_okresowo == 4_000
    utworzona = zdarzenie("customer.subscription.created", subskrypcja_klienta("active"), "evt_premium_1")
    zakup = zdarzenie(
        "invoice.paid", faktura_subskrypcji("in_premium_1", kwota_gr, "subscription_create"), "evt_premium_2"
    )
    for tresc in (utworzona, zakup) if stan_przed_faktura else (zakup, utworzona):
        assert wyslij_zdarzenie(client, tresc).status_code == 200
    assert ksiega_klienta(settings) == (4_000, ["odnowienie"])
    # Ponowne doręczenie tej samej faktury niczego nie dopisuje.
    assert wyslij_zdarzenie(client, zakup).json()["duplikat"] is True
    odnowienie = faktura_subskrypcji("in_premium_2", kwota_gr, "subscription_cycle")
    wyslij_zdarzenie(client, zdarzenie("invoice.paid", odnowienie, "evt_premium_3"))
    assert ksiega_klienta(settings) == (8_000, ["odnowienie", "odnowienie"])


def test_nowe_konto_nie_dostaje_kredytow_bez_planu(client: TestClient, settings: Settings) -> None:
    """Bez opłaconego planu z asystentem nie ma przydziału — także przy pierwszym zleceniu."""

    async def run() -> None:
        database = Database(settings.database_url)
        try:
            with pytest.raises(kredyty.BrakKredytow):
                await kredyty.sprawdz_przed_zleceniem(database, uuid.UUID(KONTO_KLIENTA))
        finally:
            await database.close()

    asyncio.run(run())
    assert ksiega_klienta(settings) == (0, [])


def zapamietaj_ceny_professional(settings: Settings) -> None:
    """Ceny Professional poznane po kluczu wyszukiwania — tak, jak zapamiętuje je kasa przy zakupie."""
    from nexus_home.payments.plans import zapamietaj_cene

    async def run() -> None:
        database = Database(settings.database_url)
        try:
            await zapamietaj_cene(database, "professional", "miesiac", CENA_MIESIAC)
            await zapamietaj_cene(database, "professional", "rok", CENA_ROK)
        finally:
            await database.close()

    asyncio.run(run())


# Plan faktury: cena pozycji (obiekt z kluczem wyszukiwania albo sam identyfikator w nowszym
# API Stripe) albo metadane subskrypcji, które Stripe kopiuje do faktury.
PLAN_NA_FAKTURZE = {
    "cena-pozycji": {
        "lines": {"data": [{"id": "il_1", "price": {"id": CENA_MIESIAC, "lookup_key": KLUCZ_MIESIAC}}]}
    },
    "cena-pozycji-nowe-api": {
        "lines": {"data": [{"id": "il_1", "pricing": {"price_details": {"price": CENA_MIESIAC}}}]}
    },
    "metadane-subskrypcji": {
        "subscription_details": {"metadata": {"plan": "professional", "okres": "miesiac"}}
    },
    "metadane-subskrypcji-nowe-api": {
        "parent": {"subscription_details": {"metadata": {"plan": "professional"}}}
    },
    "metadane-dawnego-planu": {"parent": {"subscription_details": {"metadata": {"plan": "pro"}}}},
}


@pytest.mark.parametrize("zrodlo", list(PLAN_NA_FAKTURZE))
@pytest.mark.parametrize("kwota_gr", [24_900, 0], ids=["platna", "rabat-100-procent"])
def test_plan_z_faktury_gdy_faktura_wyprzedza_subskrypcje(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe, zrodlo: str, kwota_gr: int
) -> None:
    """Zakup planu Professional: faktura przychodzi przed ``customer.subscription.created``.

    Rekord w bazie ma wtedy jeszcze plan bezpłatny. O planie rozstrzyga sama faktura; sam
    identyfikator ceny rozpoznaje się po cenie zapamiętanej przy zakupie w kasie.
    """
    if zrodlo == "cena-pozycji-nowe-api":
        zapamietaj_ceny_professional(settings)
    faktura = {
        **faktura_subskrypcji("in_pro_1", kwota_gr, "subscription_create"),
        **PLAN_NA_FAKTURZE[zrodlo],
    }
    assert wyslij_zdarzenie(client, zdarzenie("invoice.paid", faktura, "evt_pro_2")).status_code == 200
    assert ksiega_klienta(settings) == (PROFESSIONAL.kredyty_okresowo, ["odnowienie"])

    subskrypcja = subskrypcja_klienta("active", "professional", CENA_MIESIAC, KLUCZ_MIESIAC)
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.created", subskrypcja, "evt_pro_1"))
    assert ksiega_klienta(settings) == (PROFESSIONAL.kredyty_okresowo, ["odnowienie"])


def test_odnowienie_po_zmianie_planu_w_portalu_bierze_plan_z_bazy(
    client: TestClient, settings: Settings
) -> None:
    """Zmiana planu w portalu nie zmienia metadanych subskrypcji: faktura odnowienia wskazuje plan
    sprzed zmiany, a rozstrzyga plan zapisany w bazie ze zdarzenia subskrypcji."""
    zmieniona = subskrypcja_klienta("active", "premium", "price_ultra", "nexus_ultra_month_brutto")
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.updated", zmieniona, "evt_zmiana_1"))
    faktura = {
        **faktura_subskrypcji("in_ultra_1", 88_900, "subscription_cycle"),
        "lines": {"data": [{"id": "il_1", "pricing": {"price_details": {"price": "price_nieznana"}}}]},
        "parent": {"subscription_details": {"metadata": {"plan": "premium"}}},
    }
    wyslij_zdarzenie(client, zdarzenie("invoice.paid", faktura, "evt_zmiana_2"))
    assert ksiega_klienta(settings) == (80_000, ["odnowienie"])


def test_plan_z_faktury_pomija_zwrot_za_poprzedni_plan() -> None:
    """Faktura zmiany planu zaczyna się od zwrotu (kwota ujemna) za niewykorzystany czas
    poprzedniego planu — plan wyznacza pozycja nowego planu, nie ta pierwsza."""
    from nexus_home.payments.events import _plan_z_faktury

    faktura = {
        "lines": {
            "data": [
                {
                    "amount": -1_900,
                    "price": {"id": "price_premium", "lookup_key": "nexus_premium_month_brutto"},
                },
                {
                    "amount": 4_900,
                    "price": {"id": "price_pro", "lookup_key": "nexus_professional_month_brutto"},
                },
            ]
        }
    }
    # Ceny z kluczem wyszukiwania rozpoznaje sama konfiguracja, bez bazy.
    wynik = asyncio.run(_plan_z_faktury(None, UstawieniaPlatnosci(), faktura, Subskrypcja()))  # type: ignore[arg-type]
    assert wynik == "professional"


# --- Wspólne konto Stripe: zdarzenia innych produktów ------------------------------------
#
# Na tym samym koncie Stripe sprzedają też danaco-lex.pl i e-kancelaria.app, a webhook
# dostaje wszystkie zdarzenia wybranych typów z całego konta. Zdarzenie bez konta Nexus Home
# zostaje w dzienniku jako „pominiete” i niczego nie zmienia.

OBCY_KLIENT = "cus_obcy_ekancelaria"
OBCA_CENA = "price_obca_ekancelaria"
OKRES_OD_DAHLIA = 1_771_200_000


def obca_subskrypcja(status: str = "active", cena: str = OBCA_CENA) -> dict[str, Any]:
    """Subskrypcja innego produktu: nieznany klient, bez metadanych Nexusa, obca cena."""
    return {
        "id": "sub_obca_1",
        "object": "subscription",
        "customer": OBCY_KLIENT,
        "status": status,
        "billing_mode": {"type": "flexible"},
        "cancel_at": None,
        "cancel_at_period_end": False,
        "metadata": {"planId": "basic"},
        "items": {
            "object": "list",
            "data": [
                {
                    "id": "si_obcy_1",
                    "quantity": 1,
                    "price": _cena_obiekt(cena),
                    "current_period_start": OKRES_OD_DAHLIA,
                    "current_period_end": OKRES_DO_BIEZACY,
                }
            ],
        },
    }


def obca_faktura(status: str = "paid") -> dict[str, Any]:
    """Faktura subskrypcji innego produktu (kształt API 2026-06-24.dahlia)."""
    return {
        "id": "in_obca_1",
        "object": "invoice",
        "customer": OBCY_KLIENT,
        "status": status,
        "number": "EK-2026-0001",
        "currency": "pln",
        "billing_reason": "subscription_cycle",
        "amount_due": 9_900,
        "amount_paid": 9_900 if status == "paid" else 0,
        "total": 9_900,
        "created": 1_771_200_000,
        "invoice_pdf": "https://stripe.test/faktury/in_obca_1.pdf",
        "status_transitions": {"paid_at": 1_771_200_100 if status == "paid" else None},
        "metadata": {},
        "parent": {
            "type": "subscription_details",
            "subscription_details": {"subscription": "sub_obca_1", "metadata": {"planId": "basic"}},
        },
        "lines": {
            "object": "list",
            "data": [
                {
                    "id": "il_obca_1",
                    "amount": 9_900,
                    "pricing": {"type": "price_details", "price_details": {"price": OBCA_CENA}},
                }
            ],
        },
    }


def obca_sesja(**zmiany: Any) -> dict[str, Any]:
    """Sesja zakupu jak w e-kancelaria.app: bez klienta Stripe, z własnymi metadanymi."""
    return {
        "id": "cs_obca_1",
        "object": "checkout.session",
        "mode": "payment",
        "status": "complete",
        "payment_status": "paid",
        "customer": None,
        "customer_email": "klient@example.com",
        "amount_total": 9_900,
        "currency": "pln",
        "client_reference_id": None,
        "subscription": None,
        "metadata": {"caseId": "sprawa-1", "planId": "basic", "category": "cywilne"},
        **zmiany,
    }


OBCE_ZDARZENIA: dict[str, tuple[str, dict[str, Any]]] = {
    "sesja-bez-klienta": ("checkout.session.completed", obca_sesja()),
    # danaco-lex.pl zapisuje identyfikatory użytkowników jako uuid4().hex — bez łączników.
    "sesja-z-identyfikatorem-bez-lacznikow": (
        "checkout.session.completed",
        obca_sesja(
            mode="subscription",
            customer=OBCY_KLIENT,
            subscription="sub_obca_1",
            client_reference_id="3f2a9c1e5b7d4e8f9a0b1c2d3e4f5a6b",
        ),
    ),
    "sesja-z-obcym-loginem": (
        "checkout.session.completed",
        obca_sesja(client_reference_id="order-77", metadata={"uzytkownik": "jan.kowalski"}),
    ),
    "subskrypcja-utworzona": ("customer.subscription.created", obca_subskrypcja()),
    "subskrypcja-zmieniona": ("customer.subscription.updated", obca_subskrypcja("past_due")),
    "subskrypcja-usunieta": ("customer.subscription.deleted", obca_subskrypcja("canceled")),
    "faktura-oplacona": ("invoice.paid", obca_faktura()),
    "faktura-nieoplacona": ("invoice.payment_failed", obca_faktura("open")),
}


def migawka_bazy(settings: Settings) -> dict[str, Any]:
    """Stan tabel, które zdarzenie Stripe może zmienić: subskrypcje, faktury, kredyty."""

    async def run() -> dict[str, Any]:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                subskrypcje = [
                    (
                        rekord.uzytkownik,
                        rekord.plan_kod,
                        rekord.status,
                        rekord.okres,
                        rekord.stripe_customer_id,
                        rekord.stripe_subscription_id,
                        rekord.okres_do,
                        rekord.anuluj_na_koniec,
                    )
                    for rekord in (await session.scalars(select(Subskrypcja))).all()
                ]
                faktury = sorted((await session.scalars(select(Faktura.stripe_invoice_id))).all())
                ruchy = await session.scalar(select(func.count()).select_from(kredyty.RuchKredytow))
                wynik = await session.scalars(select(kredyty.SaldoKredytow))
                salda = [(saldo.owner_id, saldo.saldo) for saldo in wynik]
        finally:
            await database.close()
        subskrypcje.sort(key=str)
        return {"subskrypcje": subskrypcje, "faktury": faktury, "ruchy": ruchy, "salda": salda}

    return asyncio.run(run())


def wpis_dziennika(settings: Settings, identyfikator: str) -> ZdarzenieStripe:
    """Wpis dziennika zdarzeń webhooka."""

    async def run() -> ZdarzenieStripe | None:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                return await session.get(ZdarzenieStripe, identyfikator)
        finally:
            await database.close()

    wpis = asyncio.run(run())
    assert wpis is not None
    return wpis


def rekord_subskrypcji(settings: Settings, uzytkownik: str) -> Subskrypcja:
    """Rekord subskrypcji konta prosto z bazy."""

    async def run() -> Subskrypcja | None:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                return await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == uzytkownik))
        finally:
            await database.close()

    rekord = asyncio.run(run())
    assert rekord is not None
    return rekord


def faktura_z_bazy(settings: Settings, identyfikator: str) -> Faktura | None:
    """Faktura zapisana w bazie (albo ``None``)."""

    async def run() -> Faktura | None:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                return await session.scalar(select(Faktura).where(Faktura.stripe_invoice_id == identyfikator))
        finally:
            await database.close()

    return asyncio.run(run())


@pytest.mark.parametrize("nazwa", list(OBCE_ZDARZENIA))
def test_obce_zdarzenie_jest_pomijane_i_niczego_nie_zmienia(
    client: TestClient, settings: Settings, nazwa: str
) -> None:
    """Każdy obsługiwany typ zdarzenia z innego produktu: wpis „pominiete”, stan bez zmian.

    Konto ma już subskrypcję, fakturę i kredyty, żeby było widać, że obce zdarzenie
    nie dopisuje niczego ani nie nadpisuje stanu konta.
    """
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.created", subskrypcja_biezaca(), "evt_nexus_1"))
    wyslij_zdarzenie(client, zdarzenie("invoice.paid", faktura_stripe(), "evt_nexus_2"))
    doladowanie = sesja_doladowania(KONTO_TESTOWE, identyfikator="cs_nexus_1")
    wyslij_zdarzenie(client, zdarzenie("checkout.session.completed", doladowanie, "evt_nexus_3"))
    przed = migawka_bazy(settings)
    assert przed["faktury"] == ["in_test_1"] and przed["ruchy"] == 1

    typ, obiekt = OBCE_ZDARZENIA[nazwa]
    odpowiedz = wyslij_zdarzenie(client, zdarzenie(typ, obiekt, "evt_obce_1"))

    assert odpowiedz.status_code == 200, odpowiedz.text
    assert odpowiedz.json() == {"otrzymano": True, "obsluzone": False, "typ": typ}
    wpis = wpis_dziennika(settings, "evt_obce_1")
    assert (wpis.status, wpis.blad) == ("pominiete", POMINIETE_OBCE)
    assert wpis.przetworzone_at is not None
    assert migawka_bazy(settings) == przed


def test_obca_sesja_z_identyfikatorem_uuid_jest_pomijana_bez_danych(
    client: TestClient, settings: Settings
) -> None:
    """Inny produkt na wspólnym koncie Stripe zapisuje w ``client_reference_id`` własny UUID.

    Sama postać identyfikatora nie czyni zdarzenia Nexusowym — konto musi istnieć. Ładunek
    obcego zdarzenia (adres i kwota cudzego klienta) nie zostaje w bazie Nexusa.
    """
    obcy = str(uuid.uuid4())
    sesja = {
        "id": "cs_obca_uuid",
        "object": "checkout.session",
        "mode": "payment",
        "payment_status": "paid",
        "customer": "cus_obcy_produkt",
        "customer_details": {"email": "klient@innego-produktu.pl"},
        "client_reference_id": obcy,
        "metadata": {"uzytkownik": obcy, "kredyty": "5000"},
    }
    przed = migawka_bazy(settings)

    odpowiedz = wyslij_zdarzenie(client, zdarzenie("checkout.session.completed", sesja, "evt_obce_uuid"))

    assert odpowiedz.json()["obsluzone"] is False
    wpis = wpis_dziennika(settings, "evt_obce_uuid")
    assert (wpis.status, wpis.blad, wpis.ladunek) == ("pominiete", POMINIETE_OBCE, {})
    assert migawka_bazy(settings) == przed


def test_obca_faktura_nie_trafia_na_liste_konta(client: TestClient, settings: Settings) -> None:
    """Faktura innego produktu nie pojawia się w rozliczeniach konta."""
    wyslij_zdarzenie(client, zdarzenie("invoice.paid", obca_faktura(), "evt_obce_2"))
    zaloguj(client, settings)
    assert client.get("/api/account/payments/invoices").json() == []
    assert faktura_z_bazy(settings, "in_obca_1") is None


def test_cena_nexusa_bez_konta_jest_pominieta_z_opisem(client: TestClient, settings: Settings) -> None:
    """Subskrypcja z ceną Nexusa, ale bez konta (na przykład założona ręcznie w panelu Stripe).

    Cena mówi, że to sprzedaż Nexusa, ale nie mówi, czyja — zdarzenie zostaje w dzienniku
    z opisem do wyjaśnienia.
    """
    przed = migawka_bazy(settings)
    tresc = zdarzenie("customer.subscription.created", obca_subskrypcja(cena=CENA_MIESIAC), "evt_obce_3")
    assert wyslij_zdarzenie(client, tresc).json()["obsluzone"] is False
    wpis = wpis_dziennika(settings, "evt_obce_3")
    assert (wpis.status, wpis.blad) == ("pominiete", POMINIETE_CENA_NEXUSA)
    assert migawka_bazy(settings) == przed


def test_adres_konta_w_metadanych_bez_klienta_nie_wskazuje_konta(
    client: TestClient, settings: Settings
) -> None:
    """Adres e-mail w metadanych nie wskazuje konta: rozstrzyga UUID konta z klientem Stripe."""
    metadane = {"uzytkownik": ADRES_TESTOWY, "plan": "ultra", "okres": "miesiac"}
    subskrypcja = {**subskrypcja_biezaca(), "customer": None, "metadata": metadane}
    przed = migawka_bazy(settings)
    tresc = zdarzenie("customer.subscription.created", subskrypcja, "evt_adres_bez_klienta_1")
    assert wyslij_zdarzenie(client, tresc).json()["obsluzone"] is False
    doladowanie = {**sesja_doladowania(ADRES_TESTOWY, identyfikator="cs_adres_bez_klienta"), "customer": None}
    wyslij_zdarzenie(client, zdarzenie("checkout.session.completed", doladowanie, "evt_adres_bez_klienta_2"))
    assert migawka_bazy(settings)["salda"] == przed["salda"]


def test_uuid_konta_z_obcym_klientem_stripe_nie_wskazuje_konta(
    client: TestClient, settings: Settings
) -> None:
    """Cudzy produkt z UUID konta Nexusa w metadanych i własnym klientem Stripe nie zmienia konta.

    Konto ma już klienta Stripe z kasy, więc zdarzenie innego klienta go nie dotyczy.
    """
    zaloguj(client, settings)
    kupno = client.post(
        "/api/account/payments/checkout",
        json={"plan": "professional", "okres": "miesiac", **ZGODY},
        headers=HEADERS,
    )
    assert kupno.status_code == 200, kupno.text
    metadane = {"uzytkownik": KONTO_TESTOWE, "plan": "ultra", "okres": "miesiac"}
    subskrypcja = {**subskrypcja_biezaca(), "customer": "cus_obcy_produkt", "metadata": metadane}
    przed = migawka_bazy(settings)
    tresc = zdarzenie("customer.subscription.created", subskrypcja, "evt_uuid_obcy_1")
    assert wyslij_zdarzenie(client, tresc).json()["obsluzone"] is False
    doladowanie = {
        **sesja_doladowania(KONTO_TESTOWE, identyfikator="cs_uuid_obcy"),
        "customer": "cus_obcy_produkt",
    }
    wyslij_zdarzenie(client, zdarzenie("checkout.session.completed", doladowanie, "evt_uuid_obcy_2"))
    assert migawka_bazy(settings)["salda"] == przed["salda"]


def test_adres_konta_z_obcym_klientem_stripe_nie_wskazuje_konta(
    client: TestClient, settings: Settings
) -> None:
    """Obcy produkt na wspólnym koncie Stripe z adresem klienta Nexusa w metadanych nie zmienia konta."""
    metadane = {"uzytkownik": ADRES_TESTOWY, "plan": "ultra", "okres": "miesiac"}
    subskrypcja = {**subskrypcja_biezaca(), "customer": "cus_obcy_produkt", "metadata": metadane}
    przed = migawka_bazy(settings)
    tresc = zdarzenie("customer.subscription.created", subskrypcja, "evt_adres_obcy_1")
    assert wyslij_zdarzenie(client, tresc).json()["obsluzone"] is False
    doladowanie = {
        **sesja_doladowania(ADRES_TESTOWY, identyfikator="cs_adres_obcy"),
        "customer": "cus_obcy_produkt",
    }
    wyslij_zdarzenie(client, zdarzenie("checkout.session.completed", doladowanie, "evt_adres_obcy_2"))
    assert migawka_bazy(settings)["salda"] == przed["salda"]


# --- Ładunki w kształcie API 2026-06-24.dahlia -------------------------------------------
#
# Konto Stripe pracuje na wersji 2026-06-24.dahlia, a Nexus Home nie ustawia nagłówka
# Stripe-Version, więc webhook dostaje obiekty w tym kształcie: faktura bez `subscription`
# i bez metadanych konta (są w `parent.subscription_details`), cena pozycji faktury
# w `pricing.price_details.price`, okres subskrypcji wyłącznie na jej pozycjach, kupon kodu
# promocyjnego w `promotion.coupon`.


def subskrypcja_dahlia(
    status: str, plan: str = "premium", cena: str = CENA_PREMIUM, **zmiany: Any
) -> dict[str, Any]:
    """Subskrypcja klienta bez okresu na poziomie subskrypcji (jest na pozycji)."""
    return {
        "id": SUBSKRYPCJA_STRIPE,
        "object": "subscription",
        "customer": KLIENT_STRIPE,
        "status": status,
        "billing_mode": {"type": "flexible"},
        "cancel_at": None,
        "cancel_at_period_end": False,
        "metadata": {"uzytkownik": KONTO_KLIENTA, "plan": plan, "okres": "miesiac"},
        "items": {
            "object": "list",
            "data": [
                {
                    "id": "si_test_1",
                    "object": "subscription_item",
                    "quantity": 1,
                    "price": {**_cena_obiekt(cena), "object": "price"},
                    "current_period_start": OKRES_OD_DAHLIA,
                    "current_period_end": OKRES_DO_BIEZACY,
                }
            ],
        },
        **zmiany,
    }


def faktura_dahlia(
    identyfikator: str,
    kwota_gr: int,
    powod: str,
    plan: str = "premium",
    cena: str = CENA_PREMIUM,
    konto: str = KONTO_KLIENTA,
) -> dict[str, Any]:
    """Opłacona faktura subskrypcji: konto i subskrypcja w ``parent.subscription_details``."""
    metadane = {"uzytkownik": konto, "plan": plan, "okres": "miesiac"} if konto else {}
    return {
        "id": identyfikator,
        "object": "invoice",
        "customer": KLIENT_STRIPE,
        "number": "NEXUS-2026-0042",
        "currency": "pln",
        "status": "paid",
        "billing_reason": powod,
        "amount_due": kwota_gr,
        "amount_paid": kwota_gr,
        "amount_remaining": 0,
        "total": kwota_gr,
        "created": 1_771_200_000,
        "invoice_pdf": f"https://stripe.test/faktury/{identyfikator}.pdf",
        "hosted_invoice_url": f"https://stripe.test/faktury/{identyfikator}",
        "status_transitions": {"finalized_at": 1_771_200_050, "paid_at": 1_771_200_100},
        "metadata": {},
        "parent": {
            "type": "subscription_details",
            "quote_details": None,
            "subscription_details": {"subscription": SUBSKRYPCJA_STRIPE, "metadata": metadane},
        },
        "lines": {
            "object": "list",
            "data": [
                {
                    "id": "il_test_1",
                    "object": "line_item",
                    "amount": kwota_gr,
                    "currency": "pln",
                    "pricing": {
                        "type": "price_details",
                        "price_details": {"price": cena, "product": "prod_test_1"},
                        "unit_amount_decimal": str(kwota_gr),
                    },
                    "parent": {
                        "type": "subscription_item_details",
                        "subscription_item_details": {
                            "subscription": SUBSKRYPCJA_STRIPE,
                            "subscription_item": "si_test_1",
                            "proration": False,
                        },
                    },
                }
            ],
        },
    }


def sesja_dahlia(**zmiany: Any) -> dict[str, Any]:
    """Sesja Checkout zamknięta po zakupie w kasie Nexusa."""
    return {
        "id": "cs_test_dahlia",
        "object": "checkout.session",
        "status": "complete",
        "currency": "pln",
        "customer": KLIENT_STRIPE,
        "client_reference_id": KONTO_KLIENTA,
        **zmiany,
    }


@pytest.mark.parametrize(
    "subskrypcja_przed_faktura", [True, False], ids=["stan-najpierw", "faktura-najpierw"]
)
def test_dahlia_faktury_zakupu_i_odnowienia(
    client: TestClient, settings: Settings, subskrypcja_przed_faktura: bool
) -> None:
    """invoice.paid w nowym kształcie: każda opłacona faktura daje pełny przydział planu.

    Przy „faktura-najpierw” baza nie zna jeszcze klienta Stripe, więc konto wskazują
    wyłącznie metadane subskrypcji skopiowane do ``parent.subscription_details``.
    """
    start = zdarzenie("customer.subscription.created", subskrypcja_dahlia("active"), "evt_dahlia_1")
    zakup = zdarzenie(
        "invoice.paid", faktura_dahlia("in_dahlia_1", 8_900, "subscription_create"), "evt_dahlia_2"
    )
    for tresc in (start, zakup) if subskrypcja_przed_faktura else (zakup, start):
        assert wyslij_zdarzenie(client, tresc).json()["obsluzone"] is True
    assert ksiega_klienta(settings) == (PELNY, ["odnowienie"])

    odnowienie = zdarzenie(
        "invoice.paid", faktura_dahlia("in_dahlia_2", 8_900, "subscription_cycle"), "evt_dahlia_4"
    )
    assert wyslij_zdarzenie(client, odnowienie).json()["obsluzone"] is True
    assert ksiega_klienta(settings) == (2 * PELNY, ["odnowienie", "odnowienie"])


def test_dahlia_plan_z_ceny_pozycji_faktury(client: TestClient, settings: Settings) -> None:
    """Plan Professional rozpoznany po ``pricing.price_details.price`` (cena zapamiętana przy zakupie),
    zanim baza zna subskrypcję."""
    zapamietaj_ceny_professional(settings)
    faktura = faktura_dahlia("in_dahlia_3", 24_900, "subscription_create", plan="", cena=CENA_MIESIAC)
    assert wyslij_zdarzenie(client, zdarzenie("invoice.paid", faktura, "evt_dahlia_5")).json()["obsluzone"]
    assert ksiega_klienta(settings) == (PROFESSIONAL.kredyty_okresowo, ["odnowienie"])


def test_dahlia_zakup_subskrypcji_wiaze_konto_z_klientem(client: TestClient, settings: Settings) -> None:
    """checkout.session.completed (subskrypcja), a potem faktura bez metadanych konta.

    Po zakupie konto zna klienta Stripe, więc fakturę bez oznaczenia konta rozpoznaje
    po kliencie — tak jak w produkcji, gdzie klienta zakłada kasa przed sesją zakupu.
    """
    sesja = sesja_dahlia(
        mode="subscription",
        payment_status="paid",
        subscription=SUBSKRYPCJA_STRIPE,
        amount_total=273_900,
        # Sesja sprzed zmiany planów: dawny kod „pro” to dziś Professional.
        metadata={"uzytkownik": KONTO_KLIENTA, "plan": "pro", "okres": "rok"},
    )
    assert wyslij_zdarzenie(client, zdarzenie("checkout.session.completed", sesja, "evt_dahlia_6")).json()[
        "obsluzone"
    ]
    rekord = rekord_subskrypcji(settings, KONTO_KLIENTA)
    assert (rekord.stripe_customer_id, rekord.stripe_subscription_id) == (KLIENT_STRIPE, SUBSKRYPCJA_STRIPE)
    assert (rekord.plan_kod, rekord.okres) == ("professional", "rok")

    zapamietaj_ceny_professional(settings)
    faktura = faktura_dahlia("in_dahlia_4", 273_900, "subscription_create", cena=CENA_ROK, konto="")
    assert wyslij_zdarzenie(client, zdarzenie("invoice.paid", faktura, "evt_dahlia_7")).json()["obsluzone"]
    zapisana = faktura_z_bazy(settings, "in_dahlia_4")
    assert zapisana is not None and zapisana.uzytkownik == KONTO_KLIENTA
    # Plan roczny: faktura opłaca dwanaście miesięcy pracy, więc daje dwanaście przydziałów.
    assert ksiega_klienta(settings) == (PROFESSIONAL.kredyty_okresowo * 12, ["odnowienie"])


def faktura_okresu(identyfikator: str, powod: str, pozycje: list[tuple[str, int]]) -> dict[str, Any]:
    """Opłacona faktura subskrypcji z pozycjami (klucz ceny, kwota) jednego okresu rozliczenia."""
    return {
        **faktura_subskrypcji(identyfikator, sum(max(kwota, 0) for _, kwota in pozycje), powod),
        "lines": {
            "data": [
                {
                    "id": f"il_{identyfikator}_{numer}",
                    "amount": kwota,
                    "period": {"start": 1_771_200_000, "end": 1_773_878_400},
                    "price": {
                        "id": f"price_{klucz}",
                        "lookup_key": klucz,
                        "recurring": {"interval": "month"},
                    },
                }
                for numer, (klucz, kwota) in enumerate(pozycje)
            ]
        },
    }


def test_przelaczanie_planow_w_okresie_nie_dokłada_kredytow(client: TestClient, settings: Settings) -> None:
    """Zmiana planu w trakcie okresu daje tylko brakującą część przydziału nowego planu.

    Przejście w dół i z powrotem w górę (dopłata pokryta saldem klienta w Stripe) nie dopisuje
    drugiego pełnego przydziału, a przejście w górę dopłaca tylko różnicę.
    """
    zakup = faktura_okresu("in_okres_1", "subscription_create", [("nexus_premium_month_brutto", 8_900)])
    wyslij_zdarzenie(client, zdarzenie("invoice.paid", zakup, "evt_okres_1"))
    assert ksiega_klienta(settings)[0] == PREMIUM.kredyty_okresowo
    zmiana_w_gore = [("nexus_premium_month_brutto", -8_000), ("nexus_professional_month_brutto", 22_000)]
    w_gore = faktura_okresu("in_okres_2", "subscription_update", zmiana_w_gore)
    wyslij_zdarzenie(client, zdarzenie("invoice.paid", w_gore, "evt_okres_2"))
    assert ksiega_klienta(settings)[0] == PROFESSIONAL.kredyty_okresowo
    zmiana_w_dol = [("nexus_professional_month_brutto", -22_000), ("nexus_premium_month_brutto", 8_000)]
    w_dol = faktura_okresu("in_okres_3", "subscription_update", zmiana_w_dol)
    wyslij_zdarzenie(client, zdarzenie("invoice.paid", w_dol, "evt_okres_3"))
    znowu_w_gore = faktura_okresu("in_okres_4", "subscription_update", zmiana_w_gore)
    wyslij_zdarzenie(client, zdarzenie("invoice.paid", znowu_w_gore, "evt_okres_4"))
    saldo, powody = ksiega_klienta(settings)
    assert saldo == PROFESSIONAL.kredyty_okresowo
    # Każda faktura ma wpis w księdze (także zerowy), więc alarm przydziału jej nie zgłasza.
    assert powody == ["odnowienie"] * 4


def test_dahlia_doladowanie_i_jego_faktura(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    """Przedłużenie dostępu z kasy Nexusa: sesja zakupu i jej faktura bez ``parent`` ani metadanych.

    Kasa przyjmuje 50 zł i zapisuje w metadanych sesji, komu i za ile; webhook dostaje dokładnie
    te metadane. Klienta Stripe zakłada kasa przed sesją, więc fakturę — bez żadnego oznaczenia
    konta — rozpoznaje klient. Faktura jednorazowa nie daje przydziału planu.
    """
    # Przedłużenie dotyczy pracy asystenta — konto ma plan z asystentem.
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.created", subskrypcja_biezaca(), "evt_plan_0"))
    zaloguj(client, settings)
    odpowiedz = client.post(
        "/api/account/payments/top-up/checkout", json={"kwota_gr": 5_000, **ZGODY}, headers=HEADERS
    )
    assert odpowiedz.status_code == 200, odpowiedz.text
    kasa = atrapa.sesje_checkout[-1]
    assert kasa["mode"] == "payment"
    # Kwota z cennika doładowań jest netto; do Stripe idzie brutto (23%), bez Stripe Tax.
    assert kasa["line_items"][0]["price_data"]["unit_amount"] == 6_150
    assert "tax_behavior" not in kasa["line_items"][0]["price_data"]
    assert "automatic_tax" not in kasa
    assert kasa["metadata"]["kwota_gr"] == "5000" and kasa["metadata"]["kwota_brutto_gr"] == "6150"
    assert kasa["metadata"]["uzytkownik"] == KONTO_TESTOWE
    przed = migawka_bazy(settings)

    sesja = sesja_dahlia(
        mode="payment",
        payment_status="paid",
        subscription=None,
        client_reference_id=KONTO_TESTOWE,
        amount_total=6_150,
        invoice="in_doladowanie_1",
        metadata=kasa["metadata"],
    )
    assert wyslij_zdarzenie(client, zdarzenie("checkout.session.completed", sesja, "evt_dahlia_8")).json()[
        "obsluzone"
    ]
    faktura = {
        **faktura_dahlia("in_doladowanie_1", 5_000, "manual", konto=""),
        "parent": None,
        "lines": {"object": "list", "data": [{"id": "il_doladowanie_1", "amount": 5_000}]},
    }
    assert wyslij_zdarzenie(client, zdarzenie("invoice.paid", faktura, "evt_dahlia_9")).json()["obsluzone"]

    po = migawka_bazy(settings)
    assert po["ruchy"] == przed["ruchy"] + 1
    konto = uuid.UUID(KONTO_TESTOWE)
    saldo = dict(po["salda"])[konto] - dict(przed["salda"]).get(konto, 0)
    assert saldo == 1_500
    zapisana = faktura_z_bazy(settings, "in_doladowanie_1")
    assert zapisana is not None and zapisana.uzytkownik == KONTO_TESTOWE


def test_doladowanie_platnoscia_odroczona_dostaje_kredyty_po_rozliczeniu(
    client: TestClient, settings: Settings
) -> None:
    """Przelew rozlicza się po zamknięciu sesji: kredyty przychodzą z async_payment_succeeded, raz."""
    oczekujaca = {**sesja_doladowania(KONTO_KLIENTA), "payment_status": "unpaid"}
    wyslij_zdarzenie(client, zdarzenie("checkout.session.completed", oczekujaca, "evt_odroczona_1"))
    assert ksiega_klienta(settings) == (0, [])
    rozliczona = sesja_doladowania(KONTO_KLIENTA)
    rozliczenie = zdarzenie("checkout.session.async_payment_succeeded", rozliczona, "evt_odroczona_2")
    wyslij_zdarzenie(client, rozliczenie)
    assert ksiega_klienta(settings) == (kredyty.kredyty_za_kwote(5_000), ["zakup"])
    wyslij_zdarzenie(client, zdarzenie("checkout.session.completed", rozliczona, "evt_odroczona_3"))
    assert ksiega_klienta(settings)[1] == ["zakup"]


def test_doladowanie_liczy_kredyty_z_kwoty_przed_podatkiem(client: TestClient, settings: Settings) -> None:
    """Sesja z podatkiem doliczonym do kwoty: kredyty liczy kwota pozycji, a nie suma z VAT."""
    sesja = {**sesja_doladowania(KONTO_KLIENTA), "amount_subtotal": 5_000, "amount_total": 6_150}
    wyslij_zdarzenie(client, zdarzenie("checkout.session.completed", sesja, "evt_doladowanie_vat"))
    assert ksiega_klienta(settings) == (kredyty.kredyty_za_kwote(5_000), ["zakup"])


def test_dahlia_subskrypcja_bierze_okres_z_pozycji(client: TestClient, settings: Settings) -> None:
    """customer.subscription.updated bez ``current_period_*`` na subskrypcji."""
    subskrypcja = subskrypcja_dahlia("active", "professional", CENA_MIESIAC)
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.updated", subskrypcja, "evt_dahlia_10"))
    rekord = rekord_subskrypcji(settings, KONTO_KLIENTA)
    assert (rekord.plan_kod, rekord.okres, rekord.status) == ("professional", "miesiac", "aktywna")
    assert rekord.okres_od == datetime.fromtimestamp(OKRES_OD_DAHLIA, UTC)
    assert rekord.okres_do == datetime.fromtimestamp(OKRES_DO_BIEZACY, UTC)
    assert rekord.anuluj_na_koniec is False


def test_rezygnacja_przez_cancel_at_jest_rezygnacja(client: TestClient, settings: Settings) -> None:
    """W trybie „flexible” Stripe odradza ``cancel_at_period_end`` na rzecz ``cancel_at``."""
    subskrypcja = subskrypcja_dahlia("active", "pro", CENA_MIESIAC, cancel_at=OKRES_DO_BIEZACY)
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.updated", subskrypcja, "evt_dahlia_11"))
    assert rekord_subskrypcji(settings, KONTO_KLIENTA).anuluj_na_koniec is True


def test_dahlia_zapis_faktury(client: TestClient, settings: Settings) -> None:
    """Kwota, numer, PDF, podgląd i data zapłaty z faktury w nowym kształcie."""
    faktura = faktura_dahlia("in_dahlia_5", 4_900, "subscription_create", "pro", CENA_MIESIAC, KONTO_TESTOWE)
    wyslij_zdarzenie(client, zdarzenie("invoice.paid", faktura, "evt_dahlia_12"))
    zaloguj(client, settings)
    (pozycja,) = client.get("/api/account/payments/invoices").json()
    assert (pozycja["numer"], pozycja["kwota_gr"], pozycja["waluta"], pozycja["status"]) == (
        "NEXUS-2026-0042",
        4_900,
        "pln",
        "paid",
    )
    assert pozycja["pdf_url"] == "https://stripe.test/faktury/in_dahlia_5.pdf"
    assert pozycja["strona_url"] == "https://stripe.test/faktury/in_dahlia_5"
    assert pozycja["oplacona_at"] == datetime.fromtimestamp(1_771_200_100, UTC).isoformat()


def test_kupon_w_ksztalcie_dahlia(client: TestClient, settings: Settings, atrapa: AtrapaStripe) -> None:
    """Kod promocyjny od 2025-09-30.clover: kupon w ``promotion.coupon``, nie w ``coupon``."""
    atrapa.kupony["JESIEN2026"] = {
        "id": "promo_test_4",
        "object": "promotion_code",
        "code": "JESIEN2026",
        "active": True,
        "expires_at": None,
        "promotion": {
            "type": "coupon",
            "coupon": {"id": "cpn_test_4", "percent_off": 15, "valid": True, "name": "Jesień 2026"},
        },
    }
    atrapa.kupony["WYLACZONY"] = {
        "id": "promo_test_5",
        "active": True,
        "promotion": {"type": "coupon", "coupon": {"id": "cpn_test_5", "percent_off": 50, "valid": False}},
    }
    zaloguj(client, settings)
    odpowiedz = client.post("/api/account/payments/coupon", json={"kod": "JESIEN2026"}, headers=HEADERS)
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert (odpowiedz.json()["rabat_procent"], odpowiedz.json()["opis"]) == (15, "Jesień 2026")
    assert (
        client.post("/api/account/payments/coupon", json={"kod": "WYLACZONY"}, headers=HEADERS).status_code
        == 400
    )


@pytest.mark.parametrize("ksztalt", ["dahlia", "sprzed-clover"])
def test_klient_http_podaje_kupon_kodu_promocyjnego(ksztalt: str) -> None:
    """Od clover ``promotion.coupon`` to sam identyfikator — klient dociąga kupon osobno.

    Atrapa transportu HTTP: żadne żądanie nie wychodzi do Stripe.
    """
    kupon = {"id": "cpn_1", "object": "coupon", "percent_off": 15, "valid": True}
    kod = {"id": "promo_1", "code": "JESIEN2026", "active": True}
    kod |= {"promotion": {"type": "coupon", "coupon": "cpn_1"}} if ksztalt == "dahlia" else {"coupon": kupon}
    sciezki: list[str] = []

    def obsluz(zadanie: httpx.Request) -> httpx.Response:
        sciezki.append(zadanie.url.path)
        if zadanie.url.path.endswith("/promotion_codes"):
            return httpx.Response(200, json={"object": "list", "data": [kod]})
        return httpx.Response(200, json=kupon)

    ustawienia = UstawieniaPlatnosci(stripe_klucz=KLUCZ_TESTOWY, api_url="https://stripe.test/v1")

    async def run() -> dict[str, Any] | None:
        klient = KlientHttpStripe(ustawienia, transport=httpx.MockTransport(obsluz))
        try:
            return await klient.znajdz_kod_promocyjny("JESIEN2026")
        finally:
            await klient.zamknij()

    znaleziony = asyncio.run(run())
    assert znaleziony is not None
    rabat = znaleziony.get("coupon") or znaleziony["promotion"]["coupon"]
    assert rabat["percent_off"] == 15
    dociagniety = ["/v1/coupons/cpn_1"] if ksztalt == "dahlia" else []
    assert sciezki == ["/v1/promotion_codes", *dociagniety]


# --- Ponawianie nieukończonych zdarzeń webhooka (Z22) ------------------------------------
#
# Zdarzenie, którego przetworzenie się nie udało albo przerwało, przejmuje ponowne doręczenie
# Stripe albo ``nexus-home-cli platnosci ponow``. Skutki są idempotentne: przydział raz na
# obiekt Stripe, stan subskrypcji tylko ze zdarzenia nie starszego niż ostatnio zastosowane.


def faktura_odnowienia(identyfikator: str = "in_odnowienie_1") -> dict[str, Any]:
    """Opłacona faktura cyklu subskrypcji klienta — daje przydział „odnowienie”."""
    return faktura_subskrypcji(identyfikator, 8_900, "subscription_cycle")


def _wpis_dziennika(settings: Settings, identyfikator: str) -> ZdarzenieStripe:
    async def run() -> ZdarzenieStripe:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                wpis = await session.get(ZdarzenieStripe, identyfikator)
        finally:
            await database.close()
        assert wpis is not None
        return wpis

    return asyncio.run(run())


def _zmien_wpis(settings: Settings, identyfikator: str, **wartosci: Any) -> None:
    async def run() -> None:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                await session.execute(
                    update(ZdarzenieStripe).where(ZdarzenieStripe.id == identyfikator).values(**wartosci)
                )
        finally:
            await database.close()

    asyncio.run(run())


def _ponow(settings: Settings) -> dict[str, int]:
    """To samo, co ``nexus-home-cli platnosci ponow`` uruchamiane cyklicznie."""
    from nexus_home.payments.events import ponow_zdarzenia

    async def run() -> dict[str, int]:
        database = Database(settings.database_url)
        try:
            return await ponow_zdarzenia(database)
        finally:
            await database.close()

    return asyncio.run(run())


def _awaria_pierwszego_przydzialu(monkeypatch: pytest.MonkeyPatch) -> dict[str, int]:
    """Pierwszy przydział kredytów kończy się wyjątkiem (chwilowa awaria bazy), kolejne działają."""
    oryginal = kredyty.przydziel
    wywolania = {"n": 0}

    async def przydziel(*argumenty: Any, **nazwane: Any) -> int:
        wywolania["n"] += 1
        if wywolania["n"] == 1:
            raise RuntimeError("chwilowa awaria bazy")
        return await oryginal(*argumenty, **nazwane)

    monkeypatch.setattr(kredyty, "przydziel", przydziel)
    return wywolania


def test_webhook_ponowienie_po_bledzie_wykonuje_skutki(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Stripe ponawia doręczenie po odpowiedzi 500 — ponowienie wykonuje skutki, a nie „duplikat”.

    Wcześniej zdarzenie z błędem zostawało w dzienniku, a każde ponowne doręczenie kończyło się
    odpowiedzią „duplikat” bez przydziału: opłacona faktura nie dawała dostępu.
    """
    _awaria_pierwszego_przydzialu(monkeypatch)
    tresc = zdarzenie("invoice.paid", faktura_odnowienia(), "evt_ponowienie_1")

    pierwsze = wyslij_zdarzenie(client, tresc)
    assert pierwsze.status_code == 500
    wpis = _wpis_dziennika(settings, "evt_ponowienie_1")
    assert (wpis.status, wpis.proby) == ("blad", 1) and "awaria" in wpis.blad
    assert ksiega_klienta(settings) == (0, [])

    ponowione = wyslij_zdarzenie(client, tresc)
    assert ponowione.status_code == 200 and ponowione.json()["obsluzone"] is True
    assert ksiega_klienta(settings) == (PELNY, ["odnowienie"])
    wpis = _wpis_dziennika(settings, "evt_ponowienie_1")
    assert (wpis.status, wpis.proby) == ("przetworzone", 2)
    # Trzecie doręczenie (Stripe nie dostał jeszcze odpowiedzi) to już duplikat.
    assert wyslij_zdarzenie(client, tresc).json()["duplikat"] is True
    assert ksiega_klienta(settings) == (PELNY, ["odnowienie"])


def test_webhook_ponowienie_nie_podwaja_kredytow(client: TestClient, settings: Settings) -> None:
    """Zdarzenie przetworzone do końca, ale niezamknięte w dzienniku (restart procesu), wraca do
    przetworzenia — przydział z tej samej faktury nie dopisuje się drugi raz."""
    tresc = zdarzenie("invoice.paid", faktura_odnowienia(), "evt_ponowienie_2")
    assert wyslij_zdarzenie(client, tresc).json()["obsluzone"] is True
    assert ksiega_klienta(settings) == (PELNY, ["odnowienie"])

    # Proces padł po przydziale, a przed zamknięciem wpisu: zdarzenie wisi jako „w toku”.
    _zmien_wpis(settings, "evt_ponowienie_2", status="w_toku", podjete_at=datetime(2026, 9, 1, tzinfo=UTC))
    assert _ponow(settings) == {"przetworzone": 1, "bledy": 0}
    assert _wpis_dziennika(settings, "evt_ponowienie_2").status == "przetworzone"
    assert ksiega_klienta(settings) == (PELNY, ["odnowienie"])

    # Drugie zdarzenie o tej samej fakturze (inny identyfikator zdarzenia) też nic nie dopisuje.
    inne = zdarzenie("invoice.paid", faktura_odnowienia(), "evt_ponowienie_3")
    assert wyslij_zdarzenie(client, inne).json()["obsluzone"] is True
    assert ksiega_klienta(settings) == (PELNY, ["odnowienie"])

    async def dwa_razy() -> int:
        database = Database(settings.database_url)
        try:
            konto = uuid.UUID(KONTO_KLIENTA)
            await kredyty.przydziel(database, konto, 100, "zakup", "Korekta", "cs_korekta_1")
            return await kredyty.przydziel(database, konto, 100, "zakup", "Korekta", "cs_korekta_1")
        finally:
            await database.close()

    assert asyncio.run(dwa_razy()) == PELNY + 100


def test_webhook_osierocone_przyjete_przetwarza_ponowienie(client: TestClient, settings: Settings) -> None:
    """Zdarzenie zapisane w dzienniku, ale nieprzetworzone (proces przerwany zaraz po zapisie),
    przetwarza ponowienie — z ładunku zapisanego w dzienniku, bez Stripe."""
    tresc = zdarzenie("checkout.session.completed", sesja_doladowania(KONTO_KLIENTA), "evt_sierota_1")
    swieze = zdarzenie(
        "checkout.session.completed",
        sesja_doladowania(KONTO_KLIENTA, identyfikator="cs_w_locie"),
        "evt_w_locie",
    )

    async def zapisz() -> None:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                # Wiersz sprzed zmiany: bez liczby prób i czasu podjęcia.
                session.add(
                    ZdarzenieStripe(
                        id="evt_sierota_1",
                        typ=tresc["type"],
                        ladunek=tresc,
                        otrzymane_at=datetime(2026, 9, 1, tzinfo=UTC),
                    )
                )
                # Zdarzenie przyjęte przed chwilą jest jeszcze przetwarzane — ponowienie go nie rusza.
                session.add(ZdarzenieStripe(id="evt_w_locie", typ=swieze["type"], ladunek=swieze))
        finally:
            await database.close()

    asyncio.run(zapisz())

    assert _ponow(settings) == {"przetworzone": 1, "bledy": 0}
    assert ksiega_klienta(settings) == (1_500, ["zakup"])
    assert _wpis_dziennika(settings, "evt_sierota_1").status == "przetworzone"
    assert _wpis_dziennika(settings, "evt_w_locie").status == "przyjete"


@pytest.mark.parametrize("baza", ["sqlite", "postgres"])
async def test_webhook_rownolegle_doreczenia_jedno_wykonanie(  # quality-check: vacuous-test-ok — tylko z PG
    settings: Settings, monkeypatch: pytest.MonkeyPatch, baza: str
) -> None:
    """Dwa doręczenia naraz (Stripe ponawia, zanim pierwsze się skończyło): zdarzenie przetwarza
    dokładnie jedno, drugie dostaje „duplikat”. To samo przy przejmowaniu zdarzenia z błędem.

    Na PostgreSQL (``DANACO_NEXUS_1_HOME_TEST_POSTGRES_URL``, własna baza tymczasowa) dwa połączenia naprawdę
    biegną równolegle."""
    import secrets

    from sqlalchemy.engine import make_url
    from test_move_accounts import POSTGRES_URL, _wykonaj_bez_transakcji

    from nexus_home.payments import events as zdarzenia

    adres, tymczasowa = settings.database_url, ""
    if baza == "postgres":
        if not POSTGRES_URL:
            pytest.skip("Brak DANACO_NEXUS_1_HOME_TEST_POSTGRES_URL")
        tymczasowa = f"platnosci_{secrets.token_hex(4)}"
        await _wykonaj_bez_transakcji(POSTGRES_URL, f"CREATE DATABASE {tymczasowa}")
        adres = make_url(POSTGRES_URL).set(database=tymczasowa).render_as_string(hide_password=False)
    database = Database(adres)
    await database.create_schema()
    async with database.session() as session:
        session.add(
            PortalUser(id=uuid.UUID(KONTO_KLIENTA), email="klient-kasy@example.com", password_hash="-")
        )
    wykonania: list[str] = []
    oryginal = zdarzenia.OBSLUGA["invoice.paid"]

    async def wolna(*argumenty: Any) -> None:
        wykonania.append("invoice.paid")
        await asyncio.sleep(0.2)
        await oryginal(*argumenty)

    monkeypatch.setitem(zdarzenia.OBSLUGA, "invoice.paid", wolna)
    tresc = zdarzenie("invoice.paid", faktura_odnowienia(), "evt_rownolegle_1")
    try:
        wyniki = await asyncio.gather(
            zdarzenia.przyjmij_zdarzenie(database, ustawienia_platnosci(), tresc),
            zdarzenia.przyjmij_zdarzenie(database, ustawienia_platnosci(), tresc),
        )
        assert sorted(bool(wynik.get("duplikat")) for wynik in wyniki) == [False, True]
        assert wykonania == ["invoice.paid"]
        assert (await kredyty.stan(database, uuid.UUID(KONTO_KLIENTA))).saldo == PELNY

        async with database.session() as session:
            await session.execute(
                update(ZdarzenieStripe).where(ZdarzenieStripe.id == tresc["id"]).values(status="blad")
            )
        przejecia = await asyncio.gather(
            zdarzenia._przejmij(database, tresc["id"]), zdarzenia._przejmij(database, tresc["id"])
        )
        assert sorted(przejecia) == [False, True]
    finally:
        await database.close()
        if tymczasowa:
            await _wykonaj_bez_transakcji(POSTGRES_URL, f"DROP DATABASE IF EXISTS {tymczasowa} WITH (FORCE)")


def _zdarzenie_subskrypcji(stan: str, identyfikator: str, kiedy: int) -> dict[str, Any]:
    """Zdarzenie ``customer.subscription.updated`` z danym stanem i czasem ``created`` Stripe."""
    tresc = zdarzenie("customer.subscription.updated", subskrypcja_stripe(stan), identyfikator)
    return {**tresc, "created": kiedy}


def _subskrypcja_konta(settings: Settings) -> Subskrypcja:
    async def run() -> Subskrypcja:
        database = Database(settings.database_url)
        try:
            return await subskrypcja_uzytkownika(database, KONTO_TESTOWE)
        finally:
            await database.close()

    return asyncio.run(run())


def test_webhook_stare_zdarzenie_subskrypcji_nie_cofa_stanu(client: TestClient, settings: Settings) -> None:
    """Zdarzenie subskrypcji starsze od ostatnio zastosowanego (ponowienie po godzinach, doręczenie
    nie po kolei) nie nadpisuje nowszego stanu; nowsze — tak."""
    assert wyslij_zdarzenie(client, _zdarzenie_subskrypcji("past_due", "evt_t2", 200)).json()["obsluzone"]
    assert wyslij_zdarzenie(client, _zdarzenie_subskrypcji("active", "evt_t1", 100)).json()["obsluzone"]
    rekord = _subskrypcja_konta(settings)
    assert rekord.status == "zalegla"
    assert rekord.zdarzenie_at == datetime.fromtimestamp(200, UTC)
    assert _wpis_dziennika(settings, "evt_t1").status == "przetworzone"

    wyslij_zdarzenie(client, _zdarzenie_subskrypcji("active", "evt_t3", 300))
    assert _subskrypcja_konta(settings).status == "aktywna"


def test_powrot_z_checkoutu_chroni_stan_przed_starym_zdarzeniem(
    client: TestClient, settings: Settings
) -> None:
    """Stan pobrany wprost ze Stripe po powrocie z Checkoutu dostaje znacznik chwili odpowiedzi
    (z dokładnością do sekundy): zdarzenie z wcześniejszej sekundy — także z serii samego zakupu,
    doręczone albo ponowione później — go nie cofa, a zdarzenie z tej samej albo późniejszej — tak."""
    zaloguj(client, settings)
    odpowiedz = client.post("/api/account/payments/return", json={"sesja": "cs_test_1"}, headers=HEADERS)
    assert odpowiedz.json()["status"] == "aktywna", odpowiedz.text
    znacznik = _subskrypcja_konta(settings).zdarzenie_at
    assert znacznik is not None and znacznik.microsecond == 0
    sekunda = int(znacznik.timestamp())

    wyslij_zdarzenie(client, _zdarzenie_subskrypcji("past_due", "evt_sekunde_wczesniej", sekunda - 1))
    assert _subskrypcja_konta(settings).status == "aktywna", "zdarzenie sprzed synchronizacji nie cofa stanu"
    wyslij_zdarzenie(client, _zdarzenie_subskrypcji("past_due", "evt_ta_sama_sekunda", sekunda))
    assert _subskrypcja_konta(settings).status == "zalegla", "zdarzenie z chwili synchronizacji przechodzi"


def kontrola_platnosci(
    settings: Settings, monkeypatch: pytest.MonkeyPatch, *argumenty: str
) -> tuple[int, str]:
    """``nexus-home-cli platnosci …`` na bazie testu: kod wyjścia i wypisany tekst."""
    import contextlib
    import io

    from nexus_home import cli
    from nexus_home.config import get_settings

    monkeypatch.setenv("DANACO_NEXUS_1_HOME_DATABASE_URL", settings.database_url)
    get_settings.cache_clear()
    wyjscie = io.StringIO()
    try:
        with contextlib.redirect_stdout(wyjscie):
            kod = cli.main(["platnosci", *argumenty])
    finally:
        get_settings.cache_clear()
    return kod, wyjscie.getvalue()


def test_cli_ponawia_zdarzenia_z_bledem(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """``platnosci ponow`` przetwarza zdarzenie z błędem po przerwie i wypisuje same liczby."""
    _awaria_pierwszego_przydzialu(monkeypatch)
    tresc = zdarzenie("invoice.paid", faktura_odnowienia(), "evt_cli_1")
    assert wyslij_zdarzenie(client, tresc).status_code == 500
    assert kontrola_platnosci(settings, monkeypatch, "ponow") == (
        0,
        "Ponowione zdarzenia Stripe: 0, z błędem: 0.\n",
    ), "zdarzenie z błędem czeka przerwę przed kolejną próbą"
    _zmien_wpis(settings, "evt_cli_1", podjete_at=datetime(2026, 9, 1, tzinfo=UTC))
    assert kontrola_platnosci(settings, monkeypatch, "ponow") == (
        0,
        "Ponowione zdarzenia Stripe: 1, z błędem: 0.\n",
    )
    assert ksiega_klienta(settings) == (PELNY, ["odnowienie"])


def test_porzucone_po_ostatniej_probie_i_kontrola(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Po ostatniej dozwolonej próbie zdarzenie jest porzucone; kontrola zgłasza kodem 1 zdarzenia
    z błędem i porzucone."""
    from nexus_home.payments import events as zdarzenia

    assert kontrola_platnosci(settings, monkeypatch, "kontrola") == (
        0,
        "Zdarzenia Stripe: z błędem 0, porzucone 0, osierocone 0.\nPłatności bez przydziału kredytów: 0.\n",
    )

    async def zawsze(*_argumenty: Any, **_nazwane: Any) -> int:
        raise RuntimeError("stała awaria")

    monkeypatch.setattr(kredyty, "przydziel", zawsze)
    tresc = zdarzenie("invoice.paid", faktura_odnowienia(), "evt_porzucone_1")
    assert wyslij_zdarzenie(client, tresc).status_code == 500
    kod, opis = kontrola_platnosci(settings, monkeypatch, "kontrola")
    assert kod == 1 and "z błędem 1, porzucone 0" in opis

    _zmien_wpis(settings, "evt_porzucone_1", proby=zdarzenia.PROBY_MAX - 1)
    assert wyslij_zdarzenie(client, tresc).status_code == 500
    wpis = _wpis_dziennika(settings, "evt_porzucone_1")
    assert (wpis.status, wpis.proby) == ("porzucone", zdarzenia.PROBY_MAX)
    # Porzuconego nie przejmuje już ani Stripe, ani ponowienie.
    assert wyslij_zdarzenie(client, tresc).json()["duplikat"] is True
    assert _ponow(settings) == {"przetworzone": 0, "bledy": 0}
    kod, opis = kontrola_platnosci(settings, monkeypatch, "kontrola")
    assert kod == 1 and "z błędem 0, porzucone 1" in opis


# --- Alarm: płatność bez przydziału w księdze (S13) ---------------------------------------


def _alarm(settings: Settings, za_minut: int = 0) -> list[Any]:
    """Płatności bez przydziału w chwili „teraz + za_minut”."""
    from datetime import timedelta

    from nexus_home.db import utcnow
    from nexus_home.payments.alarm_allocation import platnosci_bez_przydzialu

    async def run() -> list[Any]:
        database = Database(settings.database_url)
        try:
            return await platnosci_bez_przydzialu(database, utcnow() + timedelta(minutes=za_minut))
        finally:
            await database.close()

    return asyncio.run(run())


def test_alarm_oplacona_faktura_bez_przydzialu_i_wygaszenie(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Faktura opłacona ponad godzinę temu bez przydziału to alarm; dopisany przydział go gasi."""
    import time

    faktura = {
        **faktura_odnowienia("in_alarm_1"),
        "status_transitions": {"paid_at": int(time.time()) - 600},
    }
    tresc = zdarzenie("invoice.paid", faktura, "evt_alarm_1")

    async def awaria(*_argumenty: Any, **_nazwane: Any) -> int:
        raise RuntimeError("przydział nie przeszedł")

    with monkeypatch.context() as zmiany:
        zmiany.setattr(kredyty, "przydziel", awaria)
        assert wyslij_zdarzenie(client, tresc).status_code == 500

    # Dziesięć minut po zapłacie to jeszcze nie alarm (ponawianie ma czas), po godzinie — tak.
    assert _alarm(settings) == []
    (brak,) = _alarm(settings, za_minut=55)
    assert (brak.obiekt, brak.rodzaj, brak.zdarzenie) == ("in_alarm_1", "faktura subskrypcji", "evt_alarm_1")
    assert brak.minut >= 60

    # Ponowienie (Stripe albo wiersz poleceń) dopisuje przydział — alarm gaśnie.
    assert wyslij_zdarzenie(client, tresc).json()["obsluzone"] is True
    assert _alarm(settings, za_minut=55) == []


def test_alarm_doladowanie_bez_przydzialu_i_pominiete_przypadki(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Doładowanie bez wpisu „zakup” też alarmuje; faktura próbna na 0 zł i obce zdarzenia — nie."""
    import time

    sesja = sesja_doladowania(KONTO_KLIENTA, identyfikator="cs_alarm_1")
    zakup = {**sesja, "created": int(time.time()) - 7200}

    async def awaria(*_argumenty: Any, **_nazwane: Any) -> int:
        raise RuntimeError("przydział nie przeszedł")

    with monkeypatch.context() as zmiany:
        zmiany.setattr(kredyty, "przydziel", awaria)
        doladowanie = zdarzenie("checkout.session.completed", zakup, "evt_alarm_2")
        assert wyslij_zdarzenie(client, doladowanie).status_code == 500
    # Faktura na 0 zł (pełny rabat) nie niesie pieniędzy — nie alarmuje.
    rabat = faktura_subskrypcji("in_rabat_1", 0, "subscription_create")
    wyslij_zdarzenie(client, zdarzenie("invoice.paid", rabat, "evt_rabat_1"))
    obca = {
        "id": "in_obca",
        "object": "invoice",
        "customer": "cus_obcy",
        "status": "paid",
        "amount_paid": 5000,
    }
    wyslij_zdarzenie(client, zdarzenie("invoice.paid", obca, "evt_obce_1"))

    braki = _alarm(settings)
    assert [(brak.obiekt, brak.rodzaj) for brak in braki] == [("cs_alarm_1", "doładowanie")]
    # Kontrola: identyfikatory Stripe, bez danych osobowych.
    kod, opis = kontrola_platnosci(settings, monkeypatch, "kontrola")
    assert kod == 1 and "Płatności bez przydziału kredytów: 1." in opis
    assert "doładowanie cs_alarm_1 (zdarzenie evt_alarm_2" in opis and "klient-kasy" not in opis


@pytest.mark.parametrize(
    ("liczba", "reszta"), [(5, None), (6, "  i 1 innych — sprawdź platnosci_zdarzenia.")]
)
def test_kontrola_pokazuje_piec_platnosci_i_liczbe_reszty(
    settings: Settings, monkeypatch: pytest.MonkeyPatch, liczba: int, reszta: str | None
) -> None:
    """Kontrola wypisuje najwyżej pięć płatności bez przydziału, resztę liczbą; kod 1 przy każdej."""
    from nexus_home import cli
    from nexus_home.payments.alarm_allocation import PlatnoscBezPrzydzialu

    async def braki(_baza: object) -> list[PlatnoscBezPrzydzialu]:
        return [
            PlatnoscBezPrzydzialu(f"in_{numer}", "faktura subskrypcji", f"evt_{numer}", 90)
            for numer in range(liczba)
        ]

    monkeypatch.setattr(cli, "platnosci_bez_przydzialu", braki)
    kod, opis = kontrola_platnosci(settings, monkeypatch, "kontrola")
    wiersze = opis.splitlines()
    assert kod == 1 and wiersze[1] == f"Płatności bez przydziału kredytów: {liczba}."
    assert wiersze[2:7] == [f"  faktura subskrypcji in_{n} (zdarzenie evt_{n}, 90 min)" for n in range(5)]
    assert wiersze[7:] == ([reszta] if reszta else [])


def test_doladowanie_tylko_w_planie_z_asystentem(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    """Przedłużenie dostępu dotyczy pracy asystenta Nexus — plan bez asystenta go nie kupi."""
    zaloguj(client, settings)
    adres = "/api/account/payments/top-up/checkout"
    odmowa = client.post(adres, json={"kwota_gr": 5_000, **ZGODY}, headers=HEADERS)
    assert odmowa.status_code == 409 and "plan z asystentem" in odmowa.json()["detail"]
    assert client.get("/api/account/payments/credits").json()["doladowanie"]["dostepne"] is False
    assert atrapa.sesje_checkout == []

    wyslij_zdarzenie(client, zdarzenie("customer.subscription.created", subskrypcja_biezaca()))
    assert client.post(adres, json={"kwota_gr": 5_000, **ZGODY}, headers=HEADERS).status_code == 200
    assert client.get("/api/account/payments/credits").json()["doladowanie"]["dostepne"] is True


def test_faktura_planu_bez_asystenta_ma_wpis_zerowy_bez_alarmu(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Personal Standard nie daje kredytów, ale opłacona faktura jest w księdze — alarm milczy."""
    import time

    faktura = {
        **faktura_subskrypcji("in_standard_1", 850, "subscription_create", plan="standard"),
        "status_transitions": {"paid_at": int(time.time()) - 7_200},
    }
    assert wyslij_zdarzenie(client, zdarzenie("invoice.paid", faktura, "evt_standard_1")).json()["obsluzone"]
    assert ksiega_klienta(settings) == (0, ["odnowienie"])
    assert _alarm(settings) == []


def test_cena_stripe_z_inna_kwota_niz_katalog_nie_trafia_do_kasy(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    """Kwota ceny w Stripe różna od kwoty netto katalogu: zakup się zatrzymuje, bez sesji kasy."""
    zaloguj(client, settings)

    async def cena_z_kwota(klucz: str) -> dict[str, Any] | None:
        return {"id": CENY_STRIPE[klucz], "lookup_key": klucz, "unit_amount": 4_900}

    atrapa.znajdz_cene = cena_z_kwota  # type: ignore[method-assign]
    odpowiedz = client.post(
        "/api/account/payments/checkout",
        json={"plan": "professional", "okres": "miesiac", **ZGODY},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 409 and "niedostępny" in odpowiedz.json()["detail"]
    assert atrapa.sesje_checkout == []

    async def cena_zgodna(klucz: str) -> dict[str, Any] | None:
        return {"id": CENY_STRIPE[klucz], "lookup_key": klucz, "unit_amount": 30_627}

    atrapa.znajdz_cene = cena_zgodna  # type: ignore[method-assign]
    odpowiedz = client.post(
        "/api/account/payments/checkout",
        json={"plan": "professional", "okres": "miesiac", **ZGODY},
        headers=HEADERS,
    )
    assert (
        odpowiedz.status_code == 200 and atrapa.sesje_checkout[-1]["line_items"][0]["price"] == CENA_MIESIAC
    )


def test_klient_http_szuka_ceny_po_kluczu() -> None:
    """Zapytanie o aktywną cenę po kluczu wyszukiwania w zapisie formularza Stripe."""
    zapytania: list[httpx.Request] = []

    def obsluz(zadanie: httpx.Request) -> httpx.Response:
        zapytania.append(zadanie)
        return httpx.Response(200, json={"data": [{"id": "price_1", "lookup_key": KLUCZ_MIESIAC}]})

    async def run() -> dict[str, Any] | None:
        klient = KlientHttpStripe(
            UstawieniaPlatnosci(stripe_klucz=KLUCZ_TESTOWY), httpx.MockTransport(obsluz)
        )
        try:
            return await klient.znajdz_cene(KLUCZ_MIESIAC)
        finally:
            await klient.zamknij()

    assert asyncio.run(run()) == {"id": "price_1", "lookup_key": KLUCZ_MIESIAC}
    parametry = dict(parse_qsl(zapytania[0].url.query.decode()))
    assert zapytania[0].url.path.endswith("/prices")
    assert parametry == {"lookup_keys[0]": KLUCZ_MIESIAC, "active": "true", "limit": "1"}


async def test_petla_ponowien_ponawia_cyklicznie_i_przezywa_blad(monkeypatch: pytest.MonkeyPatch) -> None:
    """Proces usługi sam ponawia zdarzenia; błąd jednego przebiegu nie kończy pętli."""
    from nexus_home.payments import events as zdarzenia

    przebiegi: list[int] = []

    async def ponow(_database: Database) -> dict[str, int]:
        przebiegi.append(1)
        if len(przebiegi) == 1:
            raise RuntimeError("baza niedostępna")
        return {"przetworzone": 1, "bledy": 0}

    monkeypatch.setattr(zdarzenia, "ponow_zdarzenia", ponow)
    zadanie = asyncio.create_task(zdarzenia.petla_ponowien(Database("sqlite+aiosqlite://"), odstep_s=0.001))
    while len(przebiegi) < 3:
        await asyncio.sleep(0.001)
    zadanie.cancel()
    with pytest.raises(asyncio.CancelledError):
        await zadanie


# --- Wiadomości e-mail o planie i płatnościach ---------------------------------------------


def kolejka_poczty(settings: Settings) -> list[Any]:
    """Wiadomości w kolejce poczty systemowej od najstarszej."""
    from nexus_home.models.mail import WiadomoscPoczty

    async def run() -> list[Any]:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                return list(
                    (
                        await session.scalars(select(WiadomoscPoczty).order_by(WiadomoscPoczty.utworzona_at))
                    ).all()
                )
        finally:
            await database.close()

    return asyncio.run(run())


def test_zakup_planu_wysyla_jedna_wiadomosc_o_planie_a_odnowienie_o_platnosci(
    client: TestClient, settings: Settings
) -> None:
    wyslij_zdarzenie(
        client, zdarzenie("customer.subscription.created", subskrypcja_klienta("active"), "evt_m_1")
    )
    zakup = zdarzenie("invoice.paid", faktura_subskrypcji("in_m_1", 8_900, "subscription_create"), "evt_m_2")
    assert wyslij_zdarzenie(client, zakup).status_code == 200
    [plan] = kolejka_poczty(settings)
    assert (plan.kod, plan.odbiorca) == ("plan-aktywny", "klient-kasy@example.com")
    assert plan.zmienne["nazwa_planu"] == "Personal Premium" and plan.zmienne["okres"] == "miesięcznie"
    assert plan.zmienne["kwota"] == "89,00 zł" and plan.zmienne["numer_faktury"] == "NEXUS-2026-0001"

    assert wyslij_zdarzenie(client, zakup).json()["duplikat"] is True
    odnowienie = zdarzenie(
        "invoice.paid", faktura_subskrypcji("in_m_2", 8_900, "subscription_cycle"), "evt_m_3"
    )
    wyslij_zdarzenie(client, odnowienie)
    assert [wiadomosc.kod for wiadomosc in kolejka_poczty(settings)] == ["plan-aktywny", "platnosc-przyjeta"]


def test_nieudana_platnosc_i_prosba_banku_to_dwie_rozne_wiadomosci(
    client: TestClient, settings: Settings
) -> None:
    nieudana = {**faktura_subskrypcji("in_m_3", 8_900, "subscription_cycle"), "status": "open"}
    wyslij_zdarzenie(client, zdarzenie("invoice.payment_failed", nieudana, "evt_m_4"))
    wyslij_zdarzenie(client, zdarzenie("invoice.payment_failed", nieudana, "evt_m_5"))
    wyslij_zdarzenie(client, zdarzenie("invoice.payment_action_required", nieudana, "evt_m_6"))
    wiadomosci = kolejka_poczty(settings)
    assert [(w.kod, w.zmienne["wymaga_potwierdzenia"]) for w in wiadomosci] == [
        ("platnosc-nieudana", False),
        ("platnosc-nieudana", True),
    ]
    assert wiadomosci[0].zmienne["nazwa_planu"] == "Personal Premium"


def test_rezygnacja_i_koniec_planu_dostaja_po_jednej_wiadomosci(
    client: TestClient, settings: Settings
) -> None:
    wyslij_zdarzenie(
        client, zdarzenie("customer.subscription.created", subskrypcja_klienta("active"), "evt_m_7")
    )
    rezygnacja = {**subskrypcja_klienta("active"), "cancel_at_period_end": True}
    for numer in (8, 9):
        wyslij_zdarzenie(client, zdarzenie("customer.subscription.updated", rezygnacja, f"evt_m_{numer}"))
    koniec = {**subskrypcja_klienta("canceled"), "cancel_at_period_end": False}
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.deleted", koniec, "evt_m_10"))
    wiadomosci = kolejka_poczty(settings)
    assert [w.kod for w in wiadomosci] == ["rezygnacja-przyjeta", "plan-zakonczony"]
    assert wiadomosci[0].zmienne["do_kiedy"] and wiadomosci[1].zmienne["nazwa_planu"] == "Personal Premium"


def test_oplacone_doladowanie_wysyla_wiadomosc_o_platnosci(client: TestClient, settings: Settings) -> None:
    sesja = sesja_doladowania(KONTO_KLIENTA)
    wyslij_zdarzenie(client, zdarzenie("checkout.session.completed", sesja, "evt_m_11"))
    [wiadomosc] = kolejka_poczty(settings)
    assert wiadomosc.kod == "platnosc-przyjeta" and wiadomosc.zmienne["opis"] == "przedłużenie dostępu"
    # Wiadomość podaje wpłatę brutto z sesji: 50 zł netto z cennika i VAT 23% (ADR-0016).
    assert wiadomosc.zmienne["kwota"] == "61,50 zł"


def test_wyczerpanie_dostepu_wysyla_wiadomosc_raz(client: TestClient, settings: Settings) -> None:
    from nexus_home import apps as aplikacje

    async def run() -> None:
        konto = uuid.UUID(KONTO_KLIENTA)
        database = Database(settings.database_url)
        try:
            await kredyty.przydziel(database, konto, 100, "plan", "Plan")
            zgloszenie = aplikacje.ZgloszenieObciazenia("zadanie-1", 100, "Zadanie", None, {})
            for _ in range(2):
                await aplikacje.obciaz(database, "nexus", konto, zgloszenie)
        finally:
            await database.close()

    asyncio.run(run())
    [wiadomosc] = kolejka_poczty(settings)
    assert wiadomosc.kod == "dostep-wyczerpany" and wiadomosc.odbiorca == "klient-kasy@example.com"


def test_zapowiedz_odnowienia_wysyla_wiadomosc_z_kwota_i_data_raz(
    client: TestClient, settings: Settings
) -> None:
    wyslij_zdarzenie(
        client, zdarzenie("customer.subscription.created", subskrypcja_klienta("active"), "evt_z_1")
    )
    podglad = faktura_dahlia("in_podglad", 8_900, "upcoming")
    podglad.pop("id")
    podglad.update(status="draft", amount_paid=0, next_payment_attempt=1_793_000_000)
    for numer in (2, 3):
        odpowiedz = wyslij_zdarzenie(client, zdarzenie("invoice.upcoming", podglad, f"evt_z_{numer}"))
        assert odpowiedz.status_code == 200
    [wiadomosc] = kolejka_poczty(settings)
    assert (wiadomosc.kod, wiadomosc.odbiorca) == ("odnowienie-zapowiedz", "klient-kasy@example.com")
    assert wiadomosc.zmienne["kwota"] == "89,00 zł"
    assert wiadomosc.zmienne["nazwa_planu"] == "Personal Premium"
    # Kwota i data jak w szablonach poczty: twarda spacja przed „zł” i po dniu miesiąca.
    assert wiadomosc.zmienne["data_odnowienia"] == "26 października 2026"


def test_ostrzezenie_o_dostepie_raz_na_okres_po_przekroczeniu_progu(
    client: TestClient, settings: Settings
) -> None:
    from nexus_home import apps as aplikacje

    async def run() -> None:
        konto = uuid.UUID(KONTO_KLIENTA)
        database = Database(settings.database_url)
        try:
            await kredyty.przydziel(database, konto, 100, "plan", "Plan")
            for numer, ile in enumerate((80, 10, 5)):
                zgloszenie = aplikacje.ZgloszenieObciazenia(f"zadanie-{numer}", ile, "Zadanie", None, {})
                await aplikacje.obciaz(database, "nexus", konto, zgloszenie)
        finally:
            await database.close()

    asyncio.run(run())
    [wiadomosc] = kolejka_poczty(settings)
    assert wiadomosc.kod == "dostep-konczy-sie" and wiadomosc.odbiorca == "klient-kasy@example.com"


def test_dane_nabywcy_trafiaja_do_klienta_stripe(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    async def uzupelnij() -> None:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                konto = await session.get(PortalUser, uuid.UUID(KONTO_TESTOWE))
                assert konto is not None
                konto.company = "Studio Nowak"
                konto.nip = "5482734802"
                konto.adres_linia, konto.adres_kod_pocztowy, konto.adres_miasto = (
                    "Rynek 1",
                    "43-400",
                    "Cieszyn",
                )
        finally:
            await database.close()

    asyncio.run(uzupelnij())
    zaloguj(client, settings)
    for _ in range(2):
        assert (
            client.post(
                "/api/account/payments/checkout",
                json={"plan": "professional", "okres": "miesiac", **ZGODY},
                headers=HEADERS,
            ).status_code
            == 200
        )
    assert atrapa.adresy_klientow == [
        {"line1": "Rynek 1", "postal_code": "43-400", "city": "Cieszyn", "country": "PL"}
    ]
    assert atrapa.numery_nip == {KLIENT_STRIPE: ["PL5482734802"]}
    assert atrapa.utworzeni_klienci == ["Studio Nowak"]


def test_zmiana_profilu_przenosi_nip_i_adres_do_klienta_stripe(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    zaloguj(client, settings)
    assert (
        client.patch(
            "/api/account/profile",
            json={"name": "Jan", "nip": "5482734802", "adres_linia": "Rynek 1"}
            | {"adres_kod_pocztowy": "43-400", "adres_miasto": "Cieszyn"},
            headers=HEADERS,
        ).status_code
        == 200
    )
    assert (
        client.post(
            "/api/account/payments/checkout",
            json={"plan": "professional", "okres": "miesiac", **ZGODY},
            headers=HEADERS,
        ).status_code
        == 200
    )
    assert atrapa.numery_nip == {KLIENT_STRIPE: ["PL5482734802"]}

    odpowiedz = client.patch(
        "/api/account/profile",
        json={"name": "Jan", "nip": "5252344078", "adres_linia": "Rynek 2", "adres_miasto": "Skoczów"},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert atrapa.numery_nip == {KLIENT_STRIPE: ["PL5252344078"]}
    assert atrapa.klienci[KLIENT_STRIPE]["address"] == {
        "line1": "Rynek 2",
        "postal_code": "43-400",
        "city": "Skoczów",
        "country": "PL",
    }

    assert (
        client.patch(
            "/api/account/profile", json={"name": "Jan", "nip": ""}, headers=HEADERS
        ).status_code == 200
    )
    assert atrapa.numery_nip == {KLIENT_STRIPE: []}


def test_zmieniony_adres_email_trafia_do_klienta_stripe(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    zaloguj(client, settings)
    assert (
        client.post(
            "/api/account/payments/checkout",
            json={"plan": "professional", "okres": "miesiac", **ZGODY},
            headers=HEADERS,
        ).status_code
        == 200
    )

    async def zmien_adres() -> None:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                konto = await session.get(PortalUser, uuid.UUID(KONTO_TESTOWE))
                assert konto is not None
                konto.email = "nowy-adres@example.com"
            await synchronizacja_nabywcy.po_zmianie_danych(database, uuid.UUID(KONTO_TESTOWE), atrapa)
        finally:
            await database.close()

    asyncio.run(zmien_adres())
    assert atrapa.klienci[KLIENT_STRIPE]["email"] == "nowy-adres@example.com"


@pytest.mark.parametrize("zgody", [{}, {"zgoda_regulamin": True}, {"zgoda_natychmiastowe": True}])
def test_zakup_bez_obu_zgod_nie_rusza_stripe(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe, zgody: dict[str, bool]
) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post(
        "/api/account/payments/checkout",
        json={"plan": "professional", "okres": "miesiac", **zgody},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 422 and "zaakceptuj regulamin" in odpowiedz.json()["detail"]
    doladowanie = client.post(
        "/api/account/payments/top-up/checkout", json={"kwota_gr": 5_000, **zgody}, headers=HEADERS
    )
    assert doladowanie.status_code == 422
    assert atrapa.sesje_checkout == [] and atrapa.utworzeni_klienci == []


def test_zakup_zapisuje_zgody_z_wersjami_dokumentow(client: TestClient, settings: Settings) -> None:
    from nexus_home import documents as dokumenty
    from nexus_home.models.consents import PortalZgoda

    zaloguj(client, settings)
    body = {"plan": "professional", "okres": "miesiac", **ZGODY}
    for _ in range(2):
        assert client.post("/api/account/payments/checkout", json=body, headers=HEADERS).status_code == 200

    async def zgody() -> list[Any]:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                return list((await session.scalars(select(PortalZgoda).order_by(PortalZgoda.rodzaj))).all())
        finally:
            await database.close()

    wpisy = asyncio.run(zgody())
    assert [wpis.rodzaj for wpis in wpisy] == ["kasa", "natychmiastowe-wykonanie"]
    assert {wpis.regulamin_wersja for wpis in wpisy} == {dokumenty.wersje()["terms"]}
    assert {wpis.polityka_wersja for wpis in wpisy} == {dokumenty.wersje()["privacy"]}

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
