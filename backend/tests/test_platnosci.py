"""Testy modułu płatności: cennik, zakup, portal, kupony, faktury, webhook i limity planów.

Testy nie łączą się z siecią – Stripe zastępuje atrapa protokołu ``KlientStripe``,
a zdarzenia webhooka to utrwalone ładunki podpisane sekretem testowym.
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

from nexus.api.app import create_app
from nexus.api.auth import set_admin_credentials
from nexus.config import Settings, get_settings
from nexus.db import ADMIN_OWNER, Database
from nexus.platnosci import grupy, kredyty
from nexus.platnosci.klient import CZAS_ODPOWIEDZI, BladStripe, KlientHttpStripe, koduj_formularz
from nexus.platnosci.konfiguracja import (
    UstawieniaPlatnosci,
    adresy_powrotu,
    ustawienia_platnosci,
)
from nexus.platnosci.model import Faktura, Plan, Subskrypcja, ZdarzenieStripe
from nexus.platnosci.plany import KATALOG, limity_pozycji
from nexus.platnosci.podpis import podpisz_ladunek
from nexus.platnosci.stany import KOMUNIKAT_SPRZEDAZ_WYLACZONA, stan_czlonka_grupy, stan_sprzedazy
from nexus.platnosci.uprawnienia import LimitPrzekroczony, limity_planu, sprawdz_limit
from nexus.platnosci.uslugi import subskrypcja_uzytkownika
from nexus.platnosci.zdarzenia import POMINIETE_CENA_NEXUSA, POMINIETE_OBCE
from nexus.portal.konta import utworz_konto

PASSWORD = "bardzo-tajne-haslo-2026"
HEADERS = {"X-Nexus-Request": "1"}
# Subskrypcja jest kluczowana kontem, nie loginem instalacji: zakup jednego
# użytkownika nie może obejmować wszystkich.
KONTO_ADMINA = str(ADMIN_OWNER)
# Wartości jawnie testowe – w repozytorium nie ma żadnego prawdziwego klucza ani ceny.
KLUCZ_TESTOWY = "sk_test_atrapa"
SEKRET_TESTOWY = "whsec_atrapa_testowa"
CENA_MIESIAC = "price_test_pro_miesiac"
CENA_ROK = "price_test_pro_rok"
KLIENT_STRIPE = "cus_test_1"
SUBSKRYPCJA_STRIPE = "sub_test_1"
# Koniec opłaconego okresu daleko w przyszłości – stan „aktywna” nie zależy od dnia uruchomienia testu.
OKRES_DO_BIEZACY = 4_102_444_800

ZMIENNE = {
    "NEXUS_PLATNOSCI_STRIPE_KLUCZ": KLUCZ_TESTOWY,
    "NEXUS_PLATNOSCI_WEBHOOK_SEKRET": SEKRET_TESTOWY,
    "NEXUS_PLATNOSCI_CENY": f"pro:miesiac={CENA_MIESIAC};pro:rok={CENA_ROK}",
    "NEXUS_PLATNOSCI_KWOTY": "pro:miesiac=4900;pro:rok=49000",
    "NEXUS_PLATNOSCI_ADRES_POWROTU": "https://danaco-nexus.test",
}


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
        "metadata": {"uzytkownik": KONTO_ADMINA, "plan": "pro", "okres": "miesiac"},
        "items": {"object": "list", "data": [{"id": "si_test_1", "price": {"id": cena}}]},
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
        "metadata": {"uzytkownik": KONTO_ADMINA},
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
        "amount_total": kwota_gr,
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
        self.blad_aktualizacji: BladStripe | None = None
        self.faktury: list[dict[str, Any]] = [faktura_stripe()]
        self.subskrypcja = subskrypcja_stripe()
        # Zmiana subskrypcji i podgląd faktury (S52): żądania i odpowiedź podglądu.
        self.zmiany: list[tuple[str, dict[str, Any], str]] = []
        self.podglady: list[dict[str, Any]] = []
        self.podglad: dict[str, Any] = {
            "object": "invoice",
            "total": 0,
            "currency": "pln",
            "lines": {"data": []},
        }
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

    async def utworz_klienta(self, email: str, nazwa: str, metadane: Mapping[str, str]) -> dict[str, Any]:
        self.utworzeni_klienci.append(nazwa)
        # Jak KlientHttpStripe: pustej wartości nie wysyła, więc Stripe zapisuje brak (null).
        klient = {
            "id": KLIENT_STRIPE,
            "email": email or None,
            "name": nazwa or None,
            "metadata": dict(metadane),
        }
        self.klienci[KLIENT_STRIPE] = klient
        return dict(klient)

    async def pobierz_klienta(self, identyfikator: str) -> dict[str, Any]:
        self.pobrani_klienci.append(identyfikator)
        if identyfikator not in self.klienci:
            raise BladStripe(f"No such customer: '{identyfikator}'", 400)
        return dict(self.klienci[identyfikator])

    async def aktualizuj_klienta(
        self, identyfikator: str, email: str = "", nazwa: str = ""
    ) -> dict[str, Any]:
        if self.blad_aktualizacji is not None:
            raise self.blad_aktualizacji
        self.aktualizacje_klientow.append((identyfikator, email, nazwa))
        klient = self.klienci.setdefault(identyfikator, {"id": identyfikator})
        klient.update({pole: wartosc for pole, wartosc in (("email", email), ("name", nazwa)) if wartosc})
        return dict(klient)

    async def utworz_sesje_checkout(self, dane: Mapping[str, Any]) -> dict[str, Any]:
        self.sesje_checkout.append(dict(dane))
        return {"id": "cs_test_1", "url": "https://checkout.stripe.test/cs_test_1"}

    async def pobierz_sesje_checkout(self, identyfikator: str) -> dict[str, Any]:
        return {
            "id": identyfikator,
            "client_reference_id": KONTO_ADMINA,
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

    async def zmien_subskrypcje(
        self, identyfikator: str, dane: Mapping[str, Any], klucz_idempotencji: str = ""
    ) -> dict[str, Any]:
        self.zmiany.append((identyfikator, dict(dane), klucz_idempotencji))
        return {**self.subskrypcja, "id": identyfikator}

    async def podglad_faktury(self, dane: Mapping[str, Any]) -> dict[str, Any]:
        self.podglady.append(dict(dane))
        return self.podglad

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
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="https://danaco-nexus.test",
        chmura_public_url="",
        redis_url="",
        voice_warm_up=False,
        voice_stt_model_dir=tmp_path / "brak-modelu",
        voice_tts_dir=tmp_path / "brak-glosow",
        voice_google_key_file=tmp_path / "brak-klucza-google",
        qdrant_url="http://127.0.0.1:1",
        push_enabled=False,
    )


@pytest.fixture
def atrapa() -> AtrapaStripe:
    return AtrapaStripe()


@pytest.fixture
def client(settings: Settings, atrapa: AtrapaStripe, srodowisko: None) -> Iterator[TestClient]:
    with TestClient(create_app(settings)) as test_client:
        test_client.app.state.platnosci_klient = atrapa
        _zaloz_konto_klienta(settings)
        yield test_client


def _zaloz_konto_klienta(settings: Settings) -> None:
    """Konto portalu ``KONTO_KLIENTA``: webhook przypisuje zdarzenia tylko istniejącym kontom
    (identyfikatory UUID zapisują w Stripe także inne produkty na wspólnym koncie)."""
    from nexus.models.portal import PortalUser

    async def run() -> None:
        database = Database(settings.database_url)
        async with database.session() as session:
            session.add(
                PortalUser(id=uuid.UUID(KONTO_KLIENTA), email="klient-kasy@example.com", password_hash="-")
            )
        await database.close()

    asyncio.run(run())


def zaloguj(client: TestClient, settings: Settings) -> None:
    """Ustawia hasło administratora i loguje klienta testowego."""

    async def run() -> None:
        database = Database(settings.database_url)
        await set_admin_credentials(database, "admin", PASSWORD)
        await database.close()

    asyncio.run(run())
    odpowiedz = client.post(
        "/api/auth/login", json={"username": "admin", "password": PASSWORD}, headers=HEADERS
    )
    assert odpowiedz.status_code == 200, odpowiedz.text


def wyslij_zdarzenie(client: TestClient, tresc: dict[str, Any]) -> Any:
    """Wysyła podpisane zdarzenie na webhook."""
    ladunek = json.dumps(tresc).encode("utf-8")
    return client.post(
        "/api/platnosci/webhook",
        content=ladunek,
        headers={
            "Stripe-Signature": podpisz_ladunek(ladunek, SEKRET_TESTOWY),
            "Content-Type": "application/json",
        },
    )


def test_cennik_wymaga_logowania(client: TestClient) -> None:
    assert client.get("/api/platnosci/plany").status_code == 401


def test_cennik_zawiera_plany_z_katalogu(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    dane = client.get("/api/platnosci/plany").json()
    kody = [pozycja["kod"] for pozycja in dane["plany"]]
    assert kody == ["osobisty", "pro", "zespol"]
    osobisty, pro, zespol = dane["plany"]
    # Najniższy plan jest płatny i zaczyna się okresem próbnym: testerzy mają przejść
    # pełną ścieżkę zakupu, a po 7 dniach subskrypcja przechodzi w płatną sama.
    assert not osobisty["bezplatny"]
    # Kwoty rozstrzyga serwer na podstawie konfiguracji środowiska.
    assert pro["cena_miesiac_gr"] == 4900 and pro["cena_rok_gr"] == 49000
    assert pro["do_kupienia"] == {"miesiac": True, "rok": True}
    # Plan bez skonfigurowanej ceny pozostaje „Wkrótce”.
    assert zespol["do_kupienia"] == {"miesiac": False, "rok": False}
    assert dane["subskrypcja"]["plan"] == "osobisty"
    assert dane["subskrypcja"]["limity"]["automatyzacje"] == 0


def test_plany_zapisane_w_bazie(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)

    async def run() -> list[Plan]:
        database = Database(settings.database_url)
        async with database.session() as session:
            wynik = list((await session.scalars(select(Plan))).all())
        await database.close()
        return wynik

    rekordy = {rekord.kod: rekord for rekord in asyncio.run(run())}
    assert rekordy["pro"].limity["zadania_rownolegle"] == 8
    assert rekordy["pro"].cena_rok_gr == 49000


def test_zakup_wymaga_naglowka_aplikacji(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post("/api/platnosci/checkout", json={"plan": "pro", "okres": "miesiac"})
    assert odpowiedz.status_code == 403


def test_zakup_uzywa_ceny_z_konfiguracji(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post(
        "/api/platnosci/checkout",
        # Kwota podana przez klienta jest pomijana – serwer bierze cenę z konfiguracji.
        json={"plan": "pro", "okres": "rok", "cena_gr": 1},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert odpowiedz.json()["url"].startswith("https://checkout.stripe.test/")
    sesja = atrapa.sesje_checkout[-1]
    assert sesja["line_items"] == [{"price": CENA_ROK, "quantity": 1}]
    assert sesja["mode"] == "subscription" and sesja["client_reference_id"] == KONTO_ADMINA
    assert "1" not in json.dumps(sesja.get("amount", ""))
    assert sesja["success_url"].startswith("https://danaco-nexus.test/m/platnosci?zakup=udany")
    assert atrapa.utworzeni_klienci == [KONTO_ADMINA]


def test_zakup_odrzuca_nieznany_plan(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post(
        "/api/platnosci/checkout", json={"plan": "zloty", "okres": "miesiac"}, headers=HEADERS
    )
    assert odpowiedz.status_code == 400


def test_zakup_odrzuca_plan_bez_ceny(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post(
        "/api/platnosci/checkout", json={"plan": "zespol", "okres": "miesiac"}, headers=HEADERS
    )
    assert odpowiedz.status_code == 409


def test_zakup_odrzuca_nieznany_okres(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post(
        "/api/platnosci/checkout", json={"plan": "pro", "okres": "tydzien"}, headers=HEADERS
    )
    assert odpowiedz.status_code == 400


def test_kupon_trafia_do_sesji_zakupu(client: TestClient, settings: Settings, atrapa: AtrapaStripe) -> None:
    zaloguj(client, settings)
    sprawdzenie = client.post("/api/platnosci/kupon", json={"kod": "LATO2026"}, headers=HEADERS)
    assert sprawdzenie.status_code == 200
    assert sprawdzenie.json()["rabat_procent"] == 20
    odpowiedz = client.post(
        "/api/platnosci/checkout",
        json={"plan": "pro", "okres": "miesiac", "kupon": "LATO2026"},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 200
    assert atrapa.sesje_checkout[-1]["discounts"] == [{"promotion_code": "promo_test_1"}]


def test_kupon_nieznany_odrzucony(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post("/api/platnosci/kupon", json={"kod": "NIEMA"}, headers=HEADERS)
    assert odpowiedz.status_code == 400


def test_portal_bez_zakupu_odmawia(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post("/api/platnosci/portal", headers=HEADERS)
    assert odpowiedz.status_code == 409


def test_portal_po_zakupie(client: TestClient, settings: Settings, atrapa: AtrapaStripe) -> None:
    zaloguj(client, settings)
    client.post("/api/platnosci/checkout", json={"plan": "pro", "okres": "miesiac"}, headers=HEADERS)
    odpowiedz = client.post("/api/platnosci/portal", headers=HEADERS)
    assert odpowiedz.status_code == 200
    assert odpowiedz.json()["url"].startswith("https://billing.stripe.test/")
    assert atrapa.portale[-1][0] == KLIENT_STRIPE


# --- Klient Stripe z adresem e-mail i nazwą konta ---------------------------------------------

HASLO_KUPUJACEGO = "Haslo-Kupujacego-2026!"
ADRES_KUPUJACEGO = "jan@example.com"


def konto_kupujacego(settings: Settings, nazwa: str = "", firma: str = "") -> str:
    """Konto portalu z hasłem, które loguje się do aplikacji; zwraca klucz subskrypcji konta."""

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
    """Loguje konto portalu; bez hasła administratora logowanie kończy się odpowiedzią 503."""
    zaloguj(client, settings)
    client.cookies.clear()
    odpowiedz = client.post(
        "/api/auth/login", json={"username": ADRES_KUPUJACEGO, "password": HASLO_KUPUJACEGO}, headers=HEADERS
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
    odpowiedz = client.post("/api/platnosci/checkout", json={"plan": "pro", "okres": okres}, headers=HEADERS)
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
        plan_kod="pro",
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


def test_konto_wlasciciela_zaklada_klienta_jak_dotad(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    """Właściciel instalacji nie ma konta w portalu, więc nie ma adresu ani nazwy do przekazania.

    Klient powstaje jak dotąd — bez adresu, z kluczem konta jako nazwą — a kolejny zakup
    nie odczytuje go ani nie uzupełnia.
    """
    zaloguj(client, settings)
    kup_plan(client)
    kup_plan(client, "rok")
    assert atrapa.utworzeni_klienci == [KONTO_ADMINA]
    klient = atrapa.klienci[KLIENT_STRIPE]
    assert (klient["email"], klient["name"]) == (None, KONTO_ADMINA)
    assert atrapa.pobrani_klienci == [] and atrapa.aktualizacje_klientow == []
    assert [sesja["customer"] for sesja in atrapa.sesje_checkout] == [KLIENT_STRIPE, KLIENT_STRIPE]


def test_konto_probne_nie_przekazuje_adresu_technicznego(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    """Adres konta próbnego jest techniczny i nie odbiera poczty, więc nie trafia do Stripe."""
    zaloguj(client, settings)
    client.cookies.clear()
    assert client.post("/api/auth/gosc", headers=HEADERS).status_code == 200
    kup_plan(client)
    konto = atrapa.sesje_checkout[-1]["client_reference_id"]
    assert konto != KONTO_ADMINA
    assert atrapa.utworzeni_klienci == [konto]
    assert atrapa.klienci[KLIENT_STRIPE]["email"] is None


def test_blad_uzupelnienia_nie_zatrzymuje_zakupu(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe, caplog: pytest.LogCaptureFixture
) -> None:
    """Uzupełnienie danych klienta nie jest warunkiem płatności; błąd Stripe trafia do dziennika."""
    konto = konto_kupujacego(settings, "Jan Kowalski")
    klient_z_wczesniejszej_wersji(settings, atrapa, konto)
    atrapa.blad_aktualizacji = BladStripe("Invalid email address", 400)
    zaloguj_kupujacego(client, settings)
    with caplog.at_level(logging.WARNING, logger="nexus.platnosci.uslugi"):
        kup_plan(client)
    assert atrapa.sesje_checkout[-1]["customer"] == KLIENT_STRIPE
    wpisy = [wpis.getMessage() for wpis in caplog.records if wpis.name == "nexus.platnosci.uslugi"]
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
    odpowiedz = client.post("/api/platnosci/webhook", json=zdarzenie("invoice.paid", faktura_stripe()))
    assert odpowiedz.status_code == 400


def test_webhook_z_blednym_podpisem_odrzucony(client: TestClient) -> None:
    ladunek = json.dumps(zdarzenie("invoice.paid", faktura_stripe())).encode("utf-8")
    odpowiedz = client.post(
        "/api/platnosci/webhook",
        content=ladunek,
        headers={"Stripe-Signature": podpisz_ladunek(ladunek, "whsec_inny_sekret")},
    )
    assert odpowiedz.status_code == 400


def test_webhook_nie_wymaga_sesji_i_zapisuje_subskrypcje(client: TestClient, settings: Settings) -> None:
    odpowiedz = wyslij_zdarzenie(client, zdarzenie("customer.subscription.created", subskrypcja_stripe()))
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert odpowiedz.json() == {"otrzymano": True, "obsluzone": True, "typ": "customer.subscription.created"}
    zaloguj(client, settings)
    stan = client.get("/api/platnosci/subskrypcja").json()
    assert stan["plan"] == "pro" and stan["status"] == "aktywna" and stan["okres"] == "miesiac"
    assert stan["limity"]["automatyzacje"] == 20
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
    # Zdarzenie podjęte raz, ze stanem subskrypcji sprzed zmiany (do ponowienia) i czasem
    # zdarzenia zapisanym przy subskrypcji (starsze zdarzenie nie cofnie stanu).
    assert wpis.proby == 1 and wpis.podjete_at is not None
    assert wpis.stan_przed is not None and wpis.stan_przed["status"] == "brak"
    assert stan.zdarzenie_at == datetime.fromtimestamp(1_771_200_200, UTC)


def test_webhook_uzgadnia_chmure_dopiero_po_odpowiedzi(
    settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Uzgodnienie chmury (occ dla założyciela i każdego członka grupy) trwa sekundy, przy
    zawieszeniu minuty. Stripe ma dostać odpowiedź od razu, a limit dogania plan w tle."""
    from types import SimpleNamespace

    from fastapi import BackgroundTasks
    from starlette.requests import Request

    import nexus.api.modules.platnosci as modul

    uzgodnione: list[object] = []

    async def zapisz(_ustawienia: object, _baza: object, owner: object) -> None:
        uzgodnione.append(owner)

    monkeypatch.setattr(modul, "uzgodnij_limit_po_zmianie_planu", zapisz)
    ladunek = json.dumps(zdarzenie("customer.subscription.created", subskrypcja_stripe())).encode("utf-8")

    async def run() -> None:
        database = Database(settings.database_url)
        await database.create_schema()
        aplikacja = SimpleNamespace(state=SimpleNamespace(database=database, settings=settings))

        async def odbierz() -> dict[str, Any]:
            return {"type": "http.request", "body": ladunek, "more_body": False}

        zakres = {"type": "http", "method": "POST", "path": "/api/platnosci/webhook", "headers": []}
        zadania = BackgroundTasks()
        try:
            wynik = await modul.webhook(
                Request({**zakres, "query_string": b"", "app": aplikacja}, odbierz),
                zadania,
                stripe_signature=podpisz_ladunek(ladunek, SEKRET_TESTOWY),
            )
            assert wynik["obsluzone"] is True
            assert uzgodnione == [], "odpowiedź dla Stripe nie czeka na chmurę"
            await zadania()
        finally:
            await database.close()

    asyncio.run(run())
    assert uzgodnione == [ADMIN_OWNER]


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
    stan = client.get("/api/platnosci/subskrypcja").json()
    assert stan["plan"] == "osobisty" and stan["status"] == "anulowana"
    assert stan["limity"]["zadania_rownolegle"] == 4


def test_webhook_faktury_trafiaja_na_liste(client: TestClient, settings: Settings) -> None:
    wyslij_zdarzenie(client, zdarzenie("invoice.paid", faktura_stripe()))
    wyslij_zdarzenie(
        client, zdarzenie("invoice.payment_failed", faktura_stripe("open", "in_test_2"), "evt_test_3")
    )
    zaloguj(client, settings)
    faktury = client.get("/api/platnosci/faktury").json()
    assert {pozycja["status"] for pozycja in faktury} == {"paid", "open"}
    oplacona = next(pozycja for pozycja in faktury if pozycja["status"] == "paid")
    assert oplacona["kwota_gr"] == 4900 and oplacona["numer"] == "NEXUS-2026-0001"
    assert oplacona["pdf_url"].endswith(".pdf")


def test_faktury_odswiezane_ze_stripe(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    client.post("/api/platnosci/checkout", json={"plan": "pro", "okres": "miesiac"}, headers=HEADERS)
    faktury = client.get("/api/platnosci/faktury?odswiez=1").json()
    assert len(faktury) == 1 and faktury[0]["numer"] == "NEXUS-2026-0001"


def test_powrot_z_checkoutu_uzgadnia_stan(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post("/api/platnosci/powrot", json={"sesja": "cs_test_1"}, headers=HEADERS)
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert odpowiedz.json()["plan"] == "pro" and odpowiedz.json()["status"] == "aktywna"


def test_limity_planu_egzekwowane(settings: Settings) -> None:
    """Funkcja ``sprawdz_limit`` rozstrzyga na podstawie zapisanej subskrypcji."""

    async def run() -> None:
        database = Database(settings.database_url)
        await database.create_schema()
        await set_admin_credentials(database, "admin", PASSWORD)
        limity = await sprawdz_limit(database, "zadania_rownolegle", 4)
        assert limity.plan == "osobisty"
        with pytest.raises(LimitPrzekroczony):
            await sprawdz_limit(database, "zadania_rownolegle", 5)
        with pytest.raises(LimitPrzekroczony) as blad:
            await sprawdz_limit(database, "automatyzacje", 1)
        assert blad.value.status == 402
        assert "Osobisty" in str(blad.value)
        rekord = await subskrypcja_uzytkownika(database, KONTO_ADMINA)
        async with database.session() as session:
            rekord.plan_kod, rekord.status = "pro", "aktywna"
            await session.merge(rekord)
        limity = await sprawdz_limit(database, "zadania_rownolegle", 8)
        assert limity.plan == "pro"
        await sprawdz_limit(database, "automatyzacje", 20)
        with pytest.raises(LimitPrzekroczony):
            await sprawdz_limit(database, "automatyzacje", 21)
        await database.close()

    asyncio.run(run())


def test_kodowanie_formularza_stripe() -> None:
    """Dane zagnieżdżone trafiają do Stripe w zapisie ``a[b][0][c]``."""
    pary = dict(
        koduj_formularz(
            {
                "mode": "subscription",
                "line_items": [{"price": CENA_MIESIAC, "quantity": 1}],
                "metadata": {"uzytkownik": KONTO_ADMINA},
                "allow_promotion_codes": True,
                "pominiete": None,
            }
        )
    )
    assert pary["line_items[0][price]"] == CENA_MIESIAC
    assert pary["line_items[0][quantity]"] == "1"
    assert pary["metadata[uzytkownik]"] == KONTO_ADMINA
    assert pary["allow_promotion_codes"] == "true"
    assert "pominiete" not in pary


def stan_konta(client: TestClient) -> dict[str, Any]:
    """Stan sprzedaży widziany przez interfejs (moduł Płatności)."""
    return client.get("/api/platnosci/subskrypcja").json()


def test_cennik_publiczny_dostepny_bez_logowania(client: TestClient) -> None:
    """Portal pokazuje cennik przed zalogowaniem – to ta sama definicja planów."""
    odpowiedz = client.get("/api/platnosci/cennik")
    assert odpowiedz.status_code == 200, odpowiedz.text
    dane = odpowiedz.json()
    assert [pozycja["kod"] for pozycja in dane["plany"]] == ["osobisty", "pro", "zespol"]
    assert dane["sprzedaz_aktywna"] is True and dane["waluta"] == "pln"
    # Przedłużenie dostępu: tylko kwoty z cennika z 28.09.2026 (20–200 zł).
    assert dane["doladowania_gr"] == [2_000, 5_000, 10_000, 15_000, 20_000]
    # Publiczny cennik nie niesie żadnych danych konta.
    assert "subskrypcja" not in dane


def test_cennik_publiczny_zgodny_z_modulem(client: TestClient, settings: Settings) -> None:
    publiczny = client.get("/api/platnosci/cennik").json()
    zaloguj(client, settings)
    modul = client.get("/api/platnosci/plany").json()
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
    assert dane["plan"] == "osobisty" and dane["ma_platny_plan"] is False
    assert dane["stan"]["kod"] == "subskrypcja_wygasla"
    assert dane["stan"]["dzialanie"] == "wybierz_plan"


def test_oplacony_okres_minal(client: TestClient, settings: Settings) -> None:
    """Aktywna subskrypcja z zamkniętym okresem: konto widzi, że brak potwierdzenia odnowienia."""
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.updated", subskrypcja_stripe()))
    zaloguj(client, settings)
    stan = stan_konta(client)["stan"]
    assert stan["kod"] == "subskrypcja_wygasla" and stan["dzialanie"] == "portal"


def test_rezygnacja_zlozona_widoczna_w_stanie(client: TestClient, settings: Settings) -> None:
    wyslij_zdarzenie(
        client, zdarzenie("customer.subscription.updated", subskrypcja_biezaca(anuluj=True))
    )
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
        "/api/platnosci/checkout", json={"plan": "pro", "okres": "rok"}, headers=HEADERS
    )
    assert odpowiedz.status_code == 200, odpowiedz.text
    wynik = odpowiedz.json()
    assert wynik["tryb"] == "portal" and wynik["plan"] == "pro" and wynik["okres"] == "rok"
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
        "/api/platnosci/checkout",
        json={"plan": "pro", "okres": "rok", "kupon": "LATO2026"},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 200, odpowiedz.text
    potwierdzenie = atrapa.przeplywy[-1]["subscription_update_confirm"]
    assert potwierdzenie["discounts"] == [{"promotion_code": "promo_test_1"}]


def test_zmiana_planu_odrzuca_niewazny_kod_rabatowy(client: TestClient, settings: Settings) -> None:
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.created", subskrypcja_biezaca()))
    zaloguj(client, settings)
    odpowiedz = client.post(
        "/api/platnosci/checkout",
        json={"plan": "pro", "okres": "rok", "kupon": "ZIMA2025"},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 400
    assert "stracił ważność" in odpowiedz.json()["detail"]


def test_zakup_tego_samego_planu_odrzucony(client: TestClient, settings: Settings) -> None:
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.created", subskrypcja_biezaca()))
    zaloguj(client, settings)
    odpowiedz = client.post(
        "/api/platnosci/checkout", json={"plan": "pro", "okres": "miesiac"}, headers=HEADERS
    )
    assert odpowiedz.status_code == 409
    assert "jest już aktywny" in odpowiedz.json()["detail"]


def test_rezygnacja_otwiera_portal_na_rezygnacji(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.created", subskrypcja_biezaca()))
    zaloguj(client, settings)
    odpowiedz = client.post("/api/platnosci/rezygnacja", headers=HEADERS)
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert atrapa.przeplywy[-1]["type"] == "subscription_cancel"
    assert atrapa.portale[-1][1].endswith("?powrot=rozliczenia")


def test_rezygnacja_bez_platnego_planu_odmawia(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post("/api/platnosci/rezygnacja", headers=HEADERS)
    assert odpowiedz.status_code == 409
    # Plan Osobisty nie jest już bezpłatny — bez zakupu nie ma z czego rezygnować.
    assert "Nie masz wykupionego planu" in odpowiedz.json()["detail"]


def test_rezygnacja_juz_zlozona_odmawia(client: TestClient, settings: Settings) -> None:
    wyslij_zdarzenie(
        client, zdarzenie("customer.subscription.updated", subskrypcja_biezaca(anuluj=True))
    )
    zaloguj(client, settings)
    odpowiedz = client.post("/api/platnosci/rezygnacja", headers=HEADERS)
    assert odpowiedz.status_code == 409
    assert "już złożona" in odpowiedz.json()["detail"]


def test_kupon_wygasly_odrzucony_z_podpowiedzia(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post("/api/platnosci/kupon", json={"kod": "ZIMA2025"}, headers=HEADERS)
    assert odpowiedz.status_code == 400
    tresc = odpowiedz.json()["detail"]
    assert "stracił ważność" in tresc and "19.02.2025" in tresc


def test_kupon_wyczerpany_odrzucony(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post("/api/platnosci/kupon", json={"kod": "WYCZERPANY"}, headers=HEADERS)
    assert odpowiedz.status_code == 400
    assert "już wykorzystany" in odpowiedz.json()["detail"]


def test_kupon_nieznany_podpowiada_zakup_bez_kodu(client: TestClient, settings: Settings) -> None:
    zaloguj(client, settings)
    odpowiedz = client.post("/api/platnosci/kupon", json={"kod": "NIEMA"}, headers=HEADERS)
    assert odpowiedz.status_code == 400
    assert "bez kodu" in odpowiedz.json()["detail"]


def test_sprzedaz_niewlaczona_zatrzymuje_zakup(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Serwer bez klucza Stripe: cennik informuje, a zakup kończy się komunikatem, nie błędem."""
    zaloguj(client, settings)
    monkeypatch.delenv("NEXUS_PLATNOSCI_STRIPE_KLUCZ")
    monkeypatch.delenv("NEXUS_PLATNOSCI_CENY")
    ustawienia_platnosci.cache_clear()
    cennik = client.get("/api/platnosci/cennik").json()
    assert cennik["sprzedaz_aktywna"] is False
    assert all(not any(pozycja["do_kupienia"].values()) for pozycja in cennik["plany"])
    stan = stan_konta(client)["stan"]
    assert stan["kod"] == "sprzedaz_wylaczona" and stan["dzialanie"] == "brak"
    odpowiedz = client.post(
        "/api/platnosci/checkout", json={"plan": "pro", "okres": "miesiac"}, headers=HEADERS
    )
    assert odpowiedz.status_code == 409
    assert "Sprzedaż nie jest jeszcze włączona" in odpowiedz.json()["detail"]
    assert client.post("/api/platnosci/kupon", json={"kod": "LATO2026"}, headers=HEADERS).status_code == 409


def test_sprzedaz_bez_klucza_mimo_cennika_nie_pokazuje_planu_jako_dostepnego(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Konfiguracja niepełna: są ceny i kwoty, nie ma klucza Stripe (np. plik nie do odczytu)."""
    zaloguj(client, settings)
    monkeypatch.delenv("NEXUS_PLATNOSCI_STRIPE_KLUCZ")
    ustawienia_platnosci.cache_clear()
    cennik = client.get("/api/platnosci/cennik").json()
    pro = next(pozycja for pozycja in cennik["plany"] if pozycja["kod"] == "pro")
    # Kwota nadal przychodzi z konfiguracji, ale zakupu nie da się zacząć.
    assert cennik["sprzedaz_aktywna"] is False and pro["cena_miesiac_gr"] == 4900
    assert pro["do_kupienia"] == {"miesiac": False, "rok": False}
    odpowiedz = client.post(
        "/api/platnosci/checkout", json={"plan": "pro", "okres": "miesiac"}, headers=HEADERS
    )
    assert odpowiedz.status_code == 409


def test_katalog_nie_sprzedaje_limitow_bez_egzekwowania(client: TestClient, settings: Settings) -> None:
    """Zakres planu obiecuje wyłącznie to, co serwer naprawdę egzekwuje.

    Zadania równoległe wolno sprzedawać, odkąd `api/conversations.py` odrzuca zlecenie
    ponad limit planu. Pierwszeństwo w kolejce nie jest egzekwowane niczym, więc nadal
    nie ma prawa pojawić się w zakresie.
    """
    zaloguj(client, settings)
    dane = client.get("/api/platnosci/plany").json()
    zawartosc = [zdanie for pozycja in dane["plany"] for zdanie in pozycja["zawartosc"]]
    assert not any("Pierwszeństwo" in zdanie for zdanie in zawartosc)
    # Modułu automatyzacji w repozytorium nie ma, więc katalog nie ma prawa ich obiecywać:
    # użytkownik kupowałby Pro między innymi za funkcję, której nie dostanie.
    assert not any("utomatyzac" in zdanie for zdanie in zawartosc)


def test_cennik_podaje_zakres_okresu_probnego(client: TestClient, settings: Settings) -> None:
    """Cennik niesie zakres okresu próbnego wzięty stamtąd, skąd bierze go egzekwowanie.

    Karta planu obiecuje 1 GB, a przez pierwsze dni `api/files.py` przyjmuje 100 MB.
    Cennik musi podać tę węższą liczbę, żeby interfejs miał co pokazać obok obietnicy.
    """
    zaloguj(client, settings)
    plany = {pozycja["kod"]: pozycja for pozycja in client.get("/api/platnosci/plany").json()["plany"]}
    probny = plany["osobisty"]["probny"]
    assert probny["dni"] == 7
    assert probny["kredyty"] == 300
    # Ta sama liczba, którą zwraca egzekwowanie limitów dla konta w okresie próbnym.
    assert probny["przestrzen_mb"] == limity_planu("osobisty", "probna").przestrzen_mb
    assert probny["przestrzen_mb"] < plany["osobisty"]["przestrzen_mb"]
    # Poczta, synchronizacja i wersje plików są w okresie próbnym wyłączone.
    assert probny["skrzynki"] == 0
    assert probny["synchronizacja"] == 0
    assert probny["wersjonowanie"] == 0
    # Plan bez okresu próbnego nie niesie żadnego zakresu próbnego.
    assert plany["pro"]["probny"]["dni"] == 0


def test_cennik_podaje_kredyty_i_okres_probny(client: TestClient, settings: Settings) -> None:
    """Cennik niesie jedyny egzekwowany limit planu i warunki okresu próbnego."""
    zaloguj(client, settings)
    plany = {pozycja["kod"]: pozycja for pozycja in client.get("/api/platnosci/plany").json()["plany"]}
    assert plany["osobisty"]["kredyty_okresowo"] == 4_000
    assert plany["pro"]["kredyty_okresowo"] == 20_000
    assert plany["zespol"]["kredyty_okresowo"] == 20_000
    # Okres próbny ma tylko najniższy plan; cennik publiczny podaje to samo co moduł.
    assert plany["osobisty"]["okres_probny_dni"] == 7
    assert plany["pro"]["okres_probny_dni"] == 0
    publiczny = {pozycja["kod"]: pozycja for pozycja in client.get("/api/platnosci/cennik").json()["plany"]}
    assert publiczny["osobisty"]["okres_probny_dni"] == 7
    assert publiczny["osobisty"]["kredyty_okresowo"] == 4_000


def test_limit_pliku_pochodzi_z_ustawien_instalacji(client: TestClient, settings: Settings) -> None:
    """Rozmiar pliku bierze się z ``NEXUS_UPLOAD_LIMIT_MB``, a nie z pozycji katalogu."""
    assert not any("plik_mb" in pozycja.limity for pozycja in KATALOG)
    zaloguj(client, settings)
    dane = client.get("/api/platnosci/plany").json()
    limity = {pozycja["limity"]["plik_mb"] for pozycja in dane["plany"]}
    assert limity == {get_settings().upload_limit_mb}


def test_zmiana_limitu_pliku_widac_we_wszystkich_planach(monkeypatch: pytest.MonkeyPatch) -> None:
    """Jedna zmiana ustawienia zmienia limit w każdym planie — katalog go nie powiela."""
    monkeypatch.setenv("NEXUS_UPLOAD_LIMIT_MB", "512")
    get_settings.cache_clear()
    try:
        assert {limity_pozycji(pozycja)["plik_mb"] for pozycja in KATALOG} == {512}
        assert limity_planu("pro", "aktywna").plik_mb == 512
    finally:
        get_settings.cache_clear()


def test_zaden_plan_nie_jest_bezplatny_a_komunikaty_nie_mowia_o_kredytach() -> None:
    """Wszystkie trzy plany są płatne, a komunikaty nie obiecują planu bez opłat.

    Słowo „kredyty” nie pada w komunikatach dla użytkownika: jednostka rozliczeniowa jest
    nasza, nie jego. Na zewnątrz mówimy o zakresie pracy i dostępie w okresie rozliczeniowym
    (ta sama zasada co w cenniku i w module płatności).
    """
    assert not any(pozycja.bezplatny for pozycja in KATALOG)
    bez_planu = stan_sprzedazy(
        Subskrypcja(uzytkownik=KONTO_ADMINA, plan_kod="osobisty", status="brak"), True
    )
    assert "zakresie przydzielonym do konta" in bez_planu.komunikat
    teksty = f"{bez_planu.tytul} {bez_planu.komunikat} {KOMUNIKAT_SPRZEDAZ_WYLACZONA}"
    assert "bez opłat" not in teksty
    assert "kredyt" not in teksty.lower()


def test_adres_powrotu_z_portalu_wraca_na_ekran_platnosci() -> None:
    adresy = adresy_powrotu(ustawienia_platnosci(), "https://danaco-nexus.test")
    assert adresy.portal == "https://danaco-nexus.test/m/platnosci?powrot=rozliczenia"
    assert adresy.anulowanie.endswith("?zakup=anulowany")


def test_stan_sprzedazy_rozpoznaje_kazdy_przypadek() -> None:
    """Stany brzegowe rozstrzygane bez bazy – jedna funkcja dla serwera i interfejsu."""
    bezplatna = Subskrypcja(uzytkownik=KONTO_ADMINA, plan_kod="osobisty", status="brak")
    assert stan_sprzedazy(bezplatna, True).kod == "plan_bezplatny"
    assert stan_sprzedazy(bezplatna, False).kod == "sprzedaz_wylaczona"
    probna = Subskrypcja(uzytkownik=KONTO_ADMINA, plan_kod="pro", status="probna")
    assert stan_sprzedazy(probna, True).kod == "okres_probny"
    zalegla = Subskrypcja(uzytkownik=KONTO_ADMINA, plan_kod="pro", status="zalegla")
    stan = stan_sprzedazy(zalegla, True, Faktura(status="open", strona_url="https://stripe.test/f"))
    assert stan.kod == "platnosc_odrzucona" and stan.dzialanie == "zaplac_fakture"


def test_rezygnacja_po_oplaconym_okresie_nie_udaje_braku_odnowienia() -> None:
    """Złożona rezygnacja wyprzedza „opłacony okres minął” – odnowienia nie miało być."""
    teraz = datetime(2026, 3, 1, tzinfo=UTC)
    koniec = datetime(2026, 2, 15, tzinfo=UTC)
    po_rezygnacji = Subskrypcja(
        uzytkownik=KONTO_ADMINA,
        plan_kod="pro",
        status="aktywna",
        anuluj_na_koniec=True,
        okres_do=koniec,
    )
    stan = stan_sprzedazy(po_rezygnacji, True, None, teraz)
    assert stan.kod == "rezygnacja_zlozona" and stan.dzialanie == "wybierz_plan"
    assert "zgodnie ze złożoną rezygnacją" in stan.komunikat
    bez_rezygnacji = Subskrypcja(
        uzytkownik=KONTO_ADMINA, plan_kod="pro", status="aktywna", okres_do=koniec
    )
    assert stan_sprzedazy(bez_rezygnacji, True, None, teraz).kod == "subskrypcja_wygasla"


def test_cennik_pomija_klucz_wycofanego_pakietu_z_ostrzezeniem(caplog: pytest.LogCaptureFixture) -> None:
    """Pakiety kredytów wycofano 28.09.2026: klucz ``pakiet:<kod>`` nie daje żadnej ceny ani kwoty.

    Stary wpis w środowisku nie może niczego wystawić do sprzedaży ani przestawić planu,
    a dziennik ma powiedzieć, dlaczego pozycja zniknęła i co z nią zrobić.
    """
    with caplog.at_level(logging.WARNING, logger="nexus.platnosci.konfiguracja"):
        ustawienia = UstawieniaPlatnosci(
            ceny=f"pro:miesiac={CENA_MIESIAC};pakiet:maly=price_test_pakiet_maly",
            kwoty="pro:miesiac=4900;pakiet:maly=7900",
        )
        cennik = ustawienia.cennik
        kwoty = ustawienia.kwoty_groszy
    assert cennik == {"pro:miesiac": CENA_MIESIAC}
    assert kwoty == {"pro:miesiac": 4900}
    assert ustawienia.plan_dla_ceny("price_test_pakiet_maly") is None
    assert ustawienia.plan_dla_ceny(CENA_MIESIAC) == ("pro", "miesiac")
    assert "'pakiet:maly'" in caplog.text
    assert "pakiety kredytów wycofane 28.09.2026" in caplog.text


def test_punkty_sprzedazy_pakietow_nie_istnieja(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    """Oba punkty API pakietów kredytów zniknęły razem z pakietami (28.09.2026).

    Konto jest zalogowane, a zapis niesie nagłówek aplikacji, więc 404 rozstrzyga trasowanie,
    a nie brak sesji ani ochrona CSRF. Do Stripe nic nie wychodzi.
    """
    zaloguj(client, settings)
    assert client.get("/api/platnosci/pakiety").status_code == 404
    odpowiedz = client.post("/api/platnosci/pakiety/checkout", json={"pakiet": "maly"}, headers=HEADERS)
    assert odpowiedz.status_code == 404
    assert atrapa.sesje_checkout == []


def test_punkt_pakietow_przy_interfejsie_nie_oddaje_strony_aplikacji(settings: Settings) -> None:
    """Z interfejsem na miejscu (zapas stron aplikacji) adres pod ``/api/`` dalej kończy się 404 JSON."""
    settings.static_dir.mkdir(parents=True, exist_ok=True)
    (settings.static_dir / "index.html").write_text("<!doctype html><title>Nexus</title>", encoding="utf-8")
    with TestClient(create_app(settings)) as klient:
        odpowiedz = klient.get("/api/platnosci/pakiety")
    assert odpowiedz.status_code == 404
    assert odpowiedz.headers["content-type"].startswith("application/json")


def test_pusta_zmienna_pliku_wylacza_sprzedaz(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    """Środowisko próbne wyłącza sprzedaż, przykrywając wpisy z `.env` pustą wartością.

    Przedsionek próbował tego nazwami `NEXUS_STRIPE_SECRET_KEY`, których nikt nie czyta —
    i pracował na produkcyjnym kluczu Stripe z włączoną sprzedażą. Po poprawieniu nazw
    pusta wartość musi znaczyć „nie ma pliku”, a nie „plik o pustej nazwie”.
    """
    from nexus.platnosci.konfiguracja import UstawieniaPlatnosci

    klucz = tmp_path / "stripe-klucz"
    klucz.write_text("sk_test_abc", encoding="utf-8")

    monkeypatch.setenv("NEXUS_PLATNOSCI_STRIPE_KLUCZ_PLIK", str(klucz))
    assert UstawieniaPlatnosci().klucz == "sk_test_abc"

    monkeypatch.setenv("NEXUS_PLATNOSCI_STRIPE_KLUCZ_PLIK", "")
    monkeypatch.setenv("NEXUS_PLATNOSCI_STRIPE_KLUCZ", "")
    assert UstawieniaPlatnosci().klucz == ""


def test_strona_obiecuje_tyle_przestrzeni_ile_daje_katalog() -> None:
    """Zdania sprzedażowe o przestrzeni mają się zgadzać z katalogiem planów.

    Cennik na stronie idzie z serwera, ale zdanie „Własna przestrzeń w chmurze Nexusa:
    1 GB w planie Osobistym, 2 GB w Pro, 10 GB w Grupie” jest wpisane w tekst na stałe.
    Zmiana pojemności w katalogu nie ruszy tego zdania — a to obietnica sprzedażowa,
    nie ozdoba, i klient rozliczy nas z tego, co przeczytał przed zakupem.
    """
    tresc = (Path(__file__).resolve().parents[2] / "frontend" / "src" / "landing" / "tresc.ts").read_text(
        encoding="utf-8"
    )
    for plan in KATALOG:
        gb = plan.przestrzen_gb
        napis = f"{gb:.0f} GB" if float(gb).is_integer() else f"{gb} GB"
        assert napis in tresc, (
            f"plan {plan.nazwa} daje {napis} przestrzeni, a tekst strony o tym nie mówi — "
            "sprawdź GWARANCJE w frontend/src/landing/tresc.ts"
        )
        assert plan.nazwa in tresc, f"plan {plan.nazwa} nie występuje w tekście strony"


# --- Kredyty okresu próbnego -----------------------------------------------------------
#
# Cennik obiecuje na 7 dni próbnych planu Osobisty węższy zakres (`probny_kredyty`), a serwer
# dawał już przy fakturze próbnej na 0 zł pełny przydział okresu (`kredyty_okresowo`).
# Pełny przydział ma przyjść dopiero z pierwszą opłaconą fakturą. Scenariusze biegną na
# koncie klienta: właściciel instalacji dostaje na start pełny plan, bez zakresu próbnego.

# Cena spoza cennika testowego: plan rozpoznaje się wtedy z metadanych subskrypcji.
CENA_OSOBISTY = "price_test_osobisty_miesiac"
OSOBISTY = next(plan for plan in KATALOG if plan.kod == "osobisty")
PROBNY = OSOBISTY.probny_kredyty
PELNY = OSOBISTY.kredyty_okresowo
PRO = next(plan for plan in KATALOG if plan.kod == "pro")
# Konto klienta portalu — tak kasa zapisuje je w metadanych Stripe.
KONTO_KLIENTA = "5b0c3a52-6f1e-4c8e-9d7a-2f4e8b1c9a10"


def subskrypcja_klienta(status: str, plan: str = "osobisty", cena: str = CENA_OSOBISTY) -> dict[str, Any]:
    """Subskrypcja klienta — ``trialing`` w okresie próbnym, ``active`` po nim."""
    return {
        **subskrypcja_biezaca(status, cena),
        "metadata": {"uzytkownik": KONTO_KLIENTA, "plan": plan, "okres": "miesiac"},
    }


def subskrypcja_osobista(status: str) -> dict[str, Any]:
    """Subskrypcja planu Osobisty — ``trialing`` w okresie próbnym, ``active`` po nim."""
    return subskrypcja_klienta(status)


def faktura_subskrypcji(identyfikator: str, kwota_gr: int, powod: str) -> dict[str, Any]:
    """Opłacona faktura subskrypcji klienta; ``billing_reason`` jak w Stripe."""
    return {
        **faktura_stripe("paid", identyfikator),
        "subscription": SUBSKRYPCJA_STRIPE,
        "billing_reason": powod,
        "amount_due": kwota_gr,
        "amount_paid": kwota_gr,
        "total": kwota_gr,
        "metadata": {"uzytkownik": KONTO_KLIENTA},
    }


def start_okresu_probnego() -> dict[str, Any]:
    """Zdarzenie: subskrypcja planu Osobisty weszła w okres próbny."""
    return zdarzenie("customer.subscription.created", subskrypcja_osobista("trialing"), "evt_probna_1")


def faktura_probna() -> dict[str, Any]:
    """Zdarzenie: opłacona faktura na 0 zł, którą Stripe otwiera okres próbny."""
    faktura = faktura_subskrypcji("in_probna_1", 0, "subscription_create")
    return zdarzenie("invoice.paid", faktura, "evt_probna_2")


def ksiega_klienta(settings: Settings) -> tuple[int, list[str]]:
    """Saldo konta klienta i powody wpisów księgi (od najstarszego)."""
    import uuid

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


def pierwsze_zlecenie_klienta(settings: Settings) -> None:
    """To samo sprawdzenie, które poprzedza każde zlecenie pracy agentowi."""
    import uuid

    async def run() -> None:
        database = Database(settings.database_url)
        try:
            await kredyty.sprawdz_przed_zleceniem(database, uuid.UUID(KONTO_KLIENTA))
        finally:
            await database.close()

    asyncio.run(run())


@pytest.mark.parametrize("subskrypcja_przed_faktura", [True, False])
def test_faktura_okresu_probnego_daje_zakres_probny(
    client: TestClient, settings: Settings, subskrypcja_przed_faktura: bool
) -> None:
    """Faktura na 0 zł otwierająca okres próbny daje tyle, ile obiecuje cennik.

    Stripe nie gwarantuje kolejności zdarzeń, więc faktura może przyjść, zanim baza
    dowie się o subskrypcji w okresie próbnym.
    """
    assert (PROBNY, PELNY) == (300, 4_000)
    kolejnosc = [start_okresu_probnego(), faktura_probna()]
    for tresc in kolejnosc if subskrypcja_przed_faktura else reversed(kolejnosc):
        assert wyslij_zdarzenie(client, tresc).status_code == 200

    assert ksiega_klienta(settings) == (PROBNY, ["okres-probny"])
    # Pierwsze zlecenie po fakturze nie dopisuje przydziału startowego drugi raz.
    pierwsze_zlecenie_klienta(settings)
    assert ksiega_klienta(settings) == (PROBNY, ["okres-probny"])


def test_zlecenie_przed_faktura_probna_nie_dubluje_przydzialu(client: TestClient, settings: Settings) -> None:
    """Konto, które zleciło pracę przed nadejściem faktury próbnej, nie dostaje zakresu dwa razy."""
    wyslij_zdarzenie(client, start_okresu_probnego())
    pierwsze_zlecenie_klienta(settings)
    assert ksiega_klienta(settings) == (PROBNY, ["start"])
    wyslij_zdarzenie(client, faktura_probna())
    assert ksiega_klienta(settings) == (PROBNY, ["start"])


def test_zakup_przed_okresem_probnym_nie_odbiera_zakresu_probnego(
    client: TestClient, settings: Settings
) -> None:
    """Klient najpierw przedłużył dostęp kwotą, potem zaczął okres próbny — zakres próbny mu przysługuje."""
    zakup = sesja_doladowania(KONTO_KLIENTA, 5_000)
    wyslij_zdarzenie(client, zdarzenie("checkout.session.completed", zakup, "evt_doladowanie_1"))
    assert ksiega_klienta(settings) == (1_500, ["zakup"])

    wyslij_zdarzenie(client, start_okresu_probnego())
    wyslij_zdarzenie(client, faktura_probna())

    assert ksiega_klienta(settings) == (1_500 + PROBNY, ["zakup", "okres-probny"])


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

    with caplog.at_level(logging.WARNING, logger="nexus.platnosci.zdarzenia"):
        odpowiedz = wyslij_zdarzenie(
            client, zdarzenie("checkout.session.completed", sesja, "evt_pakiet_wycofany")
        )

    assert odpowiedz.status_code == 200, odpowiedz.text
    assert migawka_bazy(settings) == przed
    assert "pakiety kredytów wycofane 28.09.2026" in caplog.text
    for szczegol in ("cs_test_pakiet_wycofany", KONTO_KLIENTA, "'maly'", "7900"):
        assert szczegol in caplog.text, szczegol


@pytest.mark.parametrize("kwota_gr", [1_900, 0], ids=["platna", "rabat-100-procent"])
@pytest.mark.parametrize("stan_przed_faktura", [True, False], ids=["stan-najpierw", "faktura-najpierw"])
def test_pierwsza_platna_faktura_daje_pelny_przydzial(
    client: TestClient, settings: Settings, kwota_gr: int, stan_przed_faktura: bool
) -> None:
    """Po okresie próbnym pierwsza faktura okresu dopisuje pełny przydział planu — raz.

    Faktura za pierwszy płatny okres (``subscription_cycle``) bywa doręczona przed zmianą
    stanu subskrypcji na ``active``; nie może być wtedy wzięta za próbną. Pełny rabat
    (faktura na 0 zł) nie zmienia tego, że zaczął się okres płatny.
    """
    wyslij_zdarzenie(client, start_okresu_probnego())
    wyslij_zdarzenie(client, faktura_probna())
    aktywna = zdarzenie("customer.subscription.updated", subskrypcja_osobista("active"), "evt_probna_3")
    faktura = faktura_subskrypcji("in_platna_1", kwota_gr, "subscription_cycle")
    platna = zdarzenie("invoice.paid", faktura, "evt_probna_4")
    for tresc in (aktywna, platna) if stan_przed_faktura else (platna, aktywna):
        assert wyslij_zdarzenie(client, tresc).status_code == 200

    assert ksiega_klienta(settings) == (PROBNY + PELNY, ["okres-probny", "odnowienie"])
    # Ponowne doręczenie tej samej faktury niczego nie dopisuje.
    assert wyslij_zdarzenie(client, platna).json()["duplikat"] is True
    assert ksiega_klienta(settings)[0] == PROBNY + PELNY


def test_plan_bez_okresu_probnego_dostaje_pelny_przydzial_od_pierwszej_faktury(
    client: TestClient, settings: Settings
) -> None:
    """Plan Pro nie ma okresu próbnego: pierwsza opłacona faktura daje jego pełny przydział."""
    subskrypcja = subskrypcja_klienta("active", "pro", CENA_MIESIAC)
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.created", subskrypcja, "evt_pro_1"))
    faktura = faktura_subskrypcji("in_pro_1", 4_900, "subscription_create")
    wyslij_zdarzenie(client, zdarzenie("invoice.paid", faktura, "evt_pro_2"))
    assert ksiega_klienta(settings) == (PRO.kredyty_okresowo, ["odnowienie"])


# Plan faktury: pozycja z ceną (starsze i nowsze API Stripe) albo metadane subskrypcji,
# które Stripe kopiuje do faktury. Baza wie o subskrypcji dopiero po jej zdarzeniu.
PLAN_NA_FAKTURZE = {
    "cena-pozycji": {"lines": {"object": "list", "data": [{"id": "il_1", "price": {"id": CENA_MIESIAC}}]}},
    "cena-pozycji-nowe-api": {
        "lines": {
            "object": "list",
            "data": [{"id": "il_1", "pricing": {"price_details": {"price": CENA_MIESIAC}}}],
        }
    },
    "metadane-subskrypcji": {"subscription_details": {"metadata": {"plan": "pro", "okres": "miesiac"}}},
    "metadane-subskrypcji-nowe-api": {"parent": {"subscription_details": {"metadata": {"plan": "pro"}}}},
}


@pytest.mark.parametrize("zrodlo", list(PLAN_NA_FAKTURZE))
@pytest.mark.parametrize("kwota_gr", [4_900, 0], ids=["platna", "rabat-100-procent"])
def test_plan_z_faktury_gdy_faktura_wyprzedza_subskrypcje(
    client: TestClient, settings: Settings, zrodlo: str, kwota_gr: int
) -> None:
    """Zakup planu Pro: faktura przychodzi przed ``customer.subscription.created``.

    Rekord w bazie ma wtedy jeszcze plan domyślny (Osobisty, z okresem próbnym). Płatna
    faktura dawała przydział Osobistego (2 000 zamiast 20 000), a faktura na 0 zł z pełnym
    rabatem była brana za okres próbny. O planie rozstrzyga sama faktura.
    """
    faktura = {**faktura_subskrypcji("in_pro_1", kwota_gr, "subscription_create"), **PLAN_NA_FAKTURZE[zrodlo]}
    assert wyslij_zdarzenie(client, zdarzenie("invoice.paid", faktura, "evt_pro_2")).status_code == 200
    assert ksiega_klienta(settings) == (PRO.kredyty_okresowo, ["odnowienie"])

    subskrypcja = subskrypcja_klienta("active", "pro", CENA_MIESIAC)
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.created", subskrypcja, "evt_pro_1"))
    assert ksiega_klienta(settings) == (PRO.kredyty_okresowo, ["odnowienie"])


def test_plan_z_faktury_pomija_zwrot_za_poprzedni_plan() -> None:
    """Faktura zmiany planu zaczyna się od zwrotu (kwota ujemna) za niewykorzystany czas
    poprzedniego planu — plan wyznacza pozycja nowego planu, nie ta pierwsza."""
    from nexus.platnosci.zdarzenia import _plan_z_faktury

    ustawienia = UstawieniaPlatnosci(ceny="pro:miesiac=price_pro;osobisty:miesiac=price_osobisty")
    faktura = {
        "lines": {
            "data": [
                {"amount": -1_900, "price": {"id": "price_osobisty"}},
                {"amount": 4_900, "price": {"id": "price_pro"}},
            ]
        }
    }
    assert _plan_z_faktury(ustawienia, faktura) == "pro"


# --- Wspólne konto Stripe: zdarzenia innych produktów ------------------------------------
#
# Na tym samym koncie Stripe sprzedają też danaco-lex.pl i e-kancelaria.app, a webhook
# dostaje wszystkie zdarzenia wybranych typów z całego konta. Zdarzenie bez konta Nexusa
# zostaje w dzienniku jako „pominiete” i niczego nie zmienia — dotąd trafiało do właściciela
# instalacji razem z fakturą, rekordem subskrypcji i kredytami.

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
                    "price": {"id": cena},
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
                        rekord.miejsca,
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

    Konto Nexusa ma już subskrypcję, fakturę i kredyty, żeby było widać, że obce zdarzenie
    nie dopisuje niczego ani nie nadpisuje stanu właściciela instalacji.
    """
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.created", subskrypcja_biezaca(), "evt_nexus_1"))
    wyslij_zdarzenie(client, zdarzenie("invoice.paid", faktura_stripe(), "evt_nexus_2"))
    doladowanie = sesja_doladowania(KONTO_ADMINA, identyfikator="cs_nexus_1")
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


def test_obca_faktura_nie_trafia_na_liste_wlasciciela(client: TestClient, settings: Settings) -> None:
    """Faktura innego produktu nie pojawia się w rozliczeniach właściciela instalacji."""
    wyslij_zdarzenie(client, zdarzenie("invoice.paid", obca_faktura(), "evt_obce_2"))
    zaloguj(client, settings)
    assert client.get("/api/platnosci/faktury").json() == []
    assert faktura_z_bazy(settings, "in_obca_1") is None


def test_cena_nexusa_bez_konta_jest_pominieta_z_opisem(client: TestClient, settings: Settings) -> None:
    """Subskrypcja z ceną Nexusa, ale bez konta (np. założona ręcznie w panelu Stripe).

    Cena mówi, że to sprzedaż Nexusa, ale nie mówi, czyja — zdarzenie nie idzie do właściciela
    instalacji, tylko zostaje w dzienniku z opisem do wyjaśnienia.
    """
    przed = migawka_bazy(settings)
    tresc = zdarzenie("customer.subscription.created", obca_subskrypcja(cena=CENA_MIESIAC), "evt_obce_3")
    assert wyslij_zdarzenie(client, tresc).json()["obsluzone"] is False
    wpis = wpis_dziennika(settings, "evt_obce_3")
    assert (wpis.status, wpis.blad) == ("pominiete", POMINIETE_CENA_NEXUSA)
    assert migawka_bazy(settings) == przed


def test_login_administratora_instalacji_nadal_rozpoznawany(client: TestClient, settings: Settings) -> None:
    """Subskrypcje sprzed kluczowania kontem niosą login instalacji — to wciąż konto Nexusa."""
    zaloguj(client, settings)
    metadane = {"uzytkownik": "admin", "plan": "pro", "okres": "miesiac"}
    subskrypcja = {**subskrypcja_biezaca(), "metadata": metadane}
    tresc = zdarzenie("customer.subscription.created", subskrypcja, "evt_login_1")
    assert wyslij_zdarzenie(client, tresc).json()["obsluzone"] is True
    assert rekord_subskrypcji(settings, "admin").plan_kod == "pro"


# --- Ładunki w kształcie API 2026-06-24.dahlia -------------------------------------------
#
# Konto Stripe pracuje na wersji 2026-06-24.dahlia, a Nexus nie ustawia nagłówka
# Stripe-Version, więc webhook dostaje obiekty w tym kształcie: faktura bez `subscription`
# i bez metadanych konta (są w `parent.subscription_details`), cena pozycji faktury
# w `pricing.price_details.price`, okres subskrypcji wyłącznie na jej pozycjach, kupon kodu
# promocyjnego w `promotion.coupon`.


def subskrypcja_dahlia(
    status: str, plan: str = "osobisty", cena: str = CENA_OSOBISTY, **zmiany: Any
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
                    "price": {"id": cena, "object": "price"},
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
    plan: str = "osobisty",
    cena: str = CENA_OSOBISTY,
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
def test_dahlia_faktury_subskrypcji_okres_probny_i_platny(
    client: TestClient, settings: Settings, subskrypcja_przed_faktura: bool
) -> None:
    """invoice.paid w nowym kształcie: faktura próbna daje zakres próbny, płatna — pełny.

    Przy „faktura-najpierw” baza nie zna jeszcze klienta Stripe, więc konto wskazują
    wyłącznie metadane subskrypcji skopiowane do ``parent.subscription_details``.
    """
    start = zdarzenie("customer.subscription.created", subskrypcja_dahlia("trialing"), "evt_dahlia_1")
    faktura = faktura_dahlia("in_dahlia_1", 0, "subscription_create")
    probna = zdarzenie("invoice.paid", faktura, "evt_dahlia_2")
    for tresc in (start, probna) if subskrypcja_przed_faktura else (probna, start):
        assert wyslij_zdarzenie(client, tresc).json()["obsluzone"] is True
    assert ksiega_klienta(settings) == (PROBNY, ["okres-probny"])

    aktywna = zdarzenie("customer.subscription.updated", subskrypcja_dahlia("active"), "evt_dahlia_3")
    platna = zdarzenie(
        "invoice.paid", faktura_dahlia("in_dahlia_2", 1_900, "subscription_cycle"), "evt_dahlia_4"
    )
    for tresc in (aktywna, platna):
        assert wyslij_zdarzenie(client, tresc).json()["obsluzone"] is True
    assert ksiega_klienta(settings) == (PROBNY + PELNY, ["okres-probny", "odnowienie"])


def test_dahlia_plan_z_ceny_pozycji_faktury(client: TestClient, settings: Settings) -> None:
    """Plan Pro rozpoznany po ``pricing.price_details.price``, zanim baza zna subskrypcję."""
    faktura = faktura_dahlia("in_dahlia_3", 4_900, "subscription_create", plan="", cena=CENA_MIESIAC)
    assert wyslij_zdarzenie(client, zdarzenie("invoice.paid", faktura, "evt_dahlia_5")).json()["obsluzone"]
    assert ksiega_klienta(settings) == (PRO.kredyty_okresowo, ["odnowienie"])


def test_dahlia_zakup_subskrypcji_wiaze_konto_z_klientem(client: TestClient, settings: Settings) -> None:
    """checkout.session.completed (subskrypcja), a potem faktura bez metadanych konta.

    Po zakupie konto zna klienta Stripe, więc fakturę bez oznaczenia konta rozpoznaje
    po kliencie — tak jak w produkcji, gdzie klienta zakłada kasa przed sesją zakupu.
    """
    sesja = sesja_dahlia(
        mode="subscription",
        payment_status="paid",
        subscription=SUBSKRYPCJA_STRIPE,
        amount_total=49_000,
        metadata={"uzytkownik": KONTO_KLIENTA, "plan": "pro", "okres": "rok"},
    )
    assert wyslij_zdarzenie(client, zdarzenie("checkout.session.completed", sesja, "evt_dahlia_6")).json()[
        "obsluzone"
    ]
    rekord = rekord_subskrypcji(settings, KONTO_KLIENTA)
    assert (rekord.stripe_customer_id, rekord.stripe_subscription_id) == (KLIENT_STRIPE, SUBSKRYPCJA_STRIPE)
    assert (rekord.plan_kod, rekord.okres) == ("pro", "rok")

    faktura = faktura_dahlia("in_dahlia_4", 49_000, "subscription_create", cena=CENA_ROK, konto="")
    assert wyslij_zdarzenie(client, zdarzenie("invoice.paid", faktura, "evt_dahlia_7")).json()["obsluzone"]
    zapisana = faktura_z_bazy(settings, "in_dahlia_4")
    assert zapisana is not None and zapisana.uzytkownik == KONTO_KLIENTA
    assert ksiega_klienta(settings) == (PRO.kredyty_okresowo, ["odnowienie"])


def test_dahlia_doladowanie_i_jego_faktura(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    """Przedłużenie dostępu z kasy Nexusa: sesja zakupu i jej faktura bez ``parent`` ani metadanych.

    Kasa przyjmuje 50 zł i zapisuje w metadanych sesji, komu i za ile; webhook dostaje dokładnie
    te metadane. Klienta Stripe zakłada kasa przed sesją, więc fakturę — bez żadnego oznaczenia
    konta — rozpoznaje klient. Faktura jednorazowa nie daje przydziału planu.
    """
    zaloguj(client, settings)
    odpowiedz = client.post("/api/platnosci/doladowanie/checkout", json={"kwota_gr": 5_000}, headers=HEADERS)
    assert odpowiedz.status_code == 200, odpowiedz.text
    kasa = atrapa.sesje_checkout[-1]
    assert kasa["mode"] == "payment"
    assert kasa["line_items"][0]["price_data"]["unit_amount"] == 5_000
    assert kasa["metadata"]["uzytkownik"] == KONTO_ADMINA
    przed = migawka_bazy(settings)

    sesja = sesja_dahlia(
        mode="payment",
        payment_status="paid",
        subscription=None,
        client_reference_id=KONTO_ADMINA,
        amount_total=5_000,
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
    saldo = dict(po["salda"])[ADMIN_OWNER] - dict(przed["salda"]).get(ADMIN_OWNER, 0)
    assert saldo == 1_500
    zapisana = faktura_z_bazy(settings, "in_doladowanie_1")
    assert zapisana is not None and zapisana.uzytkownik == KONTO_ADMINA


def test_dahlia_subskrypcja_bierze_okres_z_pozycji(client: TestClient, settings: Settings) -> None:
    """customer.subscription.updated bez ``current_period_*`` na subskrypcji."""
    subskrypcja = subskrypcja_dahlia("active", "pro", CENA_MIESIAC)
    wyslij_zdarzenie(client, zdarzenie("customer.subscription.updated", subskrypcja, "evt_dahlia_10"))
    rekord = rekord_subskrypcji(settings, KONTO_KLIENTA)
    assert (rekord.plan_kod, rekord.okres, rekord.status) == ("pro", "miesiac", "aktywna")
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
    faktura = faktura_dahlia("in_dahlia_5", 4_900, "subscription_create", "pro", CENA_MIESIAC, KONTO_ADMINA)
    wyslij_zdarzenie(client, zdarzenie("invoice.paid", faktura, "evt_dahlia_12"))
    zaloguj(client, settings)
    (pozycja,) = client.get("/api/platnosci/faktury").json()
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
    odpowiedz = client.post("/api/platnosci/kupon", json={"kod": "JESIEN2026"}, headers=HEADERS)
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert (odpowiedz.json()["rabat_procent"], odpowiedz.json()["opis"]) == (15, "Jesień 2026")
    assert client.post("/api/platnosci/kupon", json={"kod": "WYLACZONY"}, headers=HEADERS).status_code == 400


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


# --- Członek opłaconej grupy: widok planu i odmowa kasy ------------------------------------
#
# Świeżo przyjęty członek opłaconej Grupy widział „Konto bez wykupionego planu”, „Wybierz plan”
# i „Plan Osobisty”, choć serwer stosował już u niego limity planu Grupa. Kasa sprzedałaby mu
# własny plan — drugą opłatę za to, co opłaca założyciel.

HASLO_GRUPY = "Haslo-Grupy-Testowej-2026!"
OKRES_GRUPY_DO = datetime.fromtimestamp(OKRES_DO_BIEZACY, UTC)


def oplacona_grupa(settings: Settings, wlasny_plan: bool = False) -> tuple[str, str]:
    """Założyciel z opłaconym planem Grupa i członek po przyjęciu zaproszenia; klucze obu kont.

    ``wlasny_plan`` daje członkowi także własną, opłaconą subskrypcję Pro: przyjęcie zaproszenia
    jej nie kończy, więc konto w grupie może wciąż za nią płacić.
    """

    async def run() -> tuple[str, str]:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                szef = await utworz_konto(session, "szef@example.com", HASLO_GRUPY, name="Szef")
                czlonek = await utworz_konto(session, "czlonek@example.com", HASLO_GRUPY, name="Członek")
                szef.plan = grupy.PLAN_GRUPY
                szef_id, czlonek_id = szef.id, czlonek.id
                session.add(
                    Subskrypcja(
                        uzytkownik=str(szef_id),
                        plan_kod=grupy.PLAN_GRUPY,
                        status="aktywna",
                        okres="miesiac",
                        okres_do=OKRES_GRUPY_DO,
                        miejsca=3,
                        stripe_customer_id="cus_test_szef",
                        stripe_subscription_id="sub_test_szef",
                    )
                )
                if wlasny_plan:
                    session.add(
                        Subskrypcja(
                            uzytkownik=str(czlonek_id),
                            plan_kod="pro",
                            status="aktywna",
                            okres="miesiac",
                            okres_do=OKRES_GRUPY_DO,
                            stripe_customer_id="cus_test_czlonek",
                            stripe_subscription_id="sub_test_czlonek",
                        )
                    )
            grupa = await grupy.zaloz(database, szef_id, "Kancelaria")
            token = await grupy.zapros(database, grupa, szef_id, "czlonek@example.com")
            await grupy.przyjmij(database, token, czlonek_id)
            return str(szef_id), str(czlonek_id)
        finally:
            await database.close()

    return asyncio.run(run())


def zmien_status_subskrypcji(settings: Settings, uzytkownik: str, status: str) -> None:
    async def run() -> None:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                await session.execute(
                    update(Subskrypcja).where(Subskrypcja.uzytkownik == uzytkownik).values(status=status)
                )
        finally:
            await database.close()

    asyncio.run(run())


def zaloguj_w_grupie(client: TestClient, settings: Settings, email: str) -> None:
    """Loguje konto z grupy; hasło administratora musi istnieć, inaczej logowanie daje 503."""
    zaloguj(client, settings)
    client.cookies.clear()
    dane = {"username": email, "password": HASLO_GRUPY}
    odpowiedz = client.post("/api/auth/login", json=dane, headers=HEADERS)
    assert odpowiedz.status_code == 200, odpowiedz.text


def test_stan_czlonka_grupy_nie_proponuje_zakupu() -> None:
    grupowa = Subskrypcja(
        uzytkownik="x", plan_kod="zespol", status="aktywna", okres_do=datetime(2026, 10, 28, tzinfo=UTC)
    )
    stan = stan_czlonka_grupy(grupowa, "Kancelaria", "Szef", "2 GB")
    assert (stan.kod, stan.dzialanie, stan.etykieta_dzialania) == ("czlonek_grupy", "brak", "")
    assert stan.tytul == "Plan Grupa — opłaca założyciel Szef"
    assert "w grupie „Kancelaria”" in stan.komunikat
    assert "opłacony do 28.10.2026" in stan.komunikat
    assert "2 GB przestrzeni masz na własnym koncie" in stan.komunikat
    assert "wspólne dla całej grupy" in stan.komunikat
    teksty = f"{stan.tytul} {stan.komunikat}"
    assert "kredyt" not in teksty.lower() and "Wybierz plan" not in teksty
    # Grupa bez nazwy, założyciel bez nazwy konta i adresu, subskrypcja bez okresu: bez pustych miejsc.
    bez_okresu = Subskrypcja(uzytkownik="x", plan_kod="zespol", status="aktywna")
    bez_nazw = stan_czlonka_grupy(bez_okresu, "", "", "2 GB")
    assert bez_nazw.tytul == "Plan Grupa — opłaca założyciel grupy"
    assert "„" not in bez_nazw.komunikat and "opłacony do" not in bez_nazw.komunikat


def test_czlonek_oplaconej_grupy_widzi_plan_grupy_zalozyciela(client: TestClient, settings: Settings) -> None:
    oplacona_grupa(settings)
    zaloguj_w_grupie(client, settings, "czlonek@example.com")

    dane = stan_konta(client)

    stan = dane["stan"]
    assert (stan["kod"], stan["dzialanie"], stan["etykieta_dzialania"]) == ("czlonek_grupy", "brak", "")
    assert stan["tytul"] == "Plan Grupa — opłaca założyciel Szef"
    assert "w grupie „Kancelaria”" in stan["komunikat"]
    assert f"opłacony do {OKRES_GRUPY_DO:%d.%m.%Y}" in stan["komunikat"]
    assert "2 GB przestrzeni masz na własnym koncie" in stan["komunikat"]
    assert dane["grupa"] == {
        "nazwa": "Kancelaria",
        "zalozyciel": "Szef",
        "zalozyciel_email": "szef@example.com",
        "plan": "zespol",
        "nazwa_planu": "Grupa",
        "okres_do": OKRES_GRUPY_DO.isoformat(),
    }
    # Widok mówi to samo co limity: wspólne 8 zadań naraz i 2 GB na własnym koncie.
    assert (dane["limity"]["zadania_rownolegle"], dane["limity"]["przestrzen_mb"]) == (8, 2_048)
    # Własna subskrypcja członka zostaje sobą: nie ma z czego rezygnować.
    assert dane["ma_platny_plan"] is False
    assert client.get("/api/platnosci/plany").json()["subskrypcja"]["stan"] == stan
    assert client.get("/api/platnosci/kredyty").json()["grupa"] == dane["grupa"]


def test_kasa_odmawia_czlonkowi_oplaconej_grupy(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    """Zakup, zmiana planu i przedłużenie dostępu kończą się odmową, zanim cokolwiek trafi do Stripe."""
    oplacona_grupa(settings)
    zaloguj_w_grupie(client, settings, "czlonek@example.com")

    for tresc in ({"plan": "pro", "okres": "miesiac"}, {"plan": "zespol", "okres": "rok"}):
        odpowiedz = client.post("/api/platnosci/checkout", json=tresc, headers=HEADERS)
        assert odpowiedz.status_code == 409, odpowiedz.text
        powod = odpowiedz.json()["detail"]
        assert "w grupie „Kancelaria”" in powod and "założyciel Szef" in powod
        assert "Własny plan wybierzesz po wyjściu z grupy" in powod
    doladowanie = client.post(
        "/api/platnosci/doladowanie/checkout", json={"kwota_gr": 5_000}, headers=HEADERS
    )
    assert doladowanie.status_code == 409, doladowanie.text
    assert "przedłuża go założyciel Szef" in doladowanie.json()["detail"]
    assert atrapa.sesje_checkout == [] and atrapa.przeplywy == [] and atrapa.utworzeni_klienci == []


def test_po_wygasnieciu_planu_zalozyciela_czlonek_wraca_do_wlasnego_planu(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    """Grupa bez opłaty nie daje członkowi planu: widok, limity i kasa wracają do jego konta."""
    szef, czlonek = oplacona_grupa(settings)
    zmien_status_subskrypcji(settings, szef, "anulowana")
    zaloguj_w_grupie(client, settings, "czlonek@example.com")

    dane = stan_konta(client)
    assert dane["grupa"] is None
    assert (dane["stan"]["kod"], dane["stan"]["dzialanie"]) == ("plan_bezplatny", "wybierz_plan")
    assert dane["limity"]["przestrzen_mb"] == 100
    assert client.get("/api/platnosci/kredyty").json()["grupa"] is None
    zakup = client.post("/api/platnosci/checkout", json={"plan": "pro", "okres": "miesiac"}, headers=HEADERS)
    assert zakup.status_code == 200, zakup.text
    assert atrapa.sesje_checkout[-1]["client_reference_id"] == czlonek


def test_zalozyciel_grupy_widzi_wlasny_plan(client: TestClient, settings: Settings) -> None:
    oplacona_grupa(settings)
    zaloguj_w_grupie(client, settings, "szef@example.com")

    dane = stan_konta(client)
    assert dane["grupa"] is None
    assert dane["stan"]["kod"] == "plan_aktywny" and dane["ma_platny_plan"] is True
    assert client.get("/api/platnosci/kredyty").json()["grupa"] is None


def test_czlonek_z_wlasnym_planem_moze_z_niego_zrezygnowac(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    """Grupa nie odcina rozliczeń własnego konta: członek dalej wypowie plan, za który płaci sam."""
    oplacona_grupa(settings, wlasny_plan=True)
    zaloguj_w_grupie(client, settings, "czlonek@example.com")

    dane = stan_konta(client)
    assert dane["stan"]["kod"] == "czlonek_grupy" and dane["grupa"]["nazwa"] == "Kancelaria"
    assert (dane["plan"], dane["ma_platny_plan"]) == ("pro", True)
    rezygnacja = client.post("/api/platnosci/rezygnacja", headers=HEADERS)
    assert rezygnacja.status_code == 200, rezygnacja.text
    assert atrapa.przeplywy[-1]["type"] == "subscription_cancel"
    # Zmiana własnego planu to dalej zakup, którego członek w grupie nie robi.
    zmiana = client.post("/api/platnosci/checkout", json={"plan": "pro", "okres": "rok"}, headers=HEADERS)
    assert zmiana.status_code == 409 and "po wyjściu z grupy" in zmiana.json()["detail"]


# --- Ponawianie nieukończonych zdarzeń webhooka (Z22) ------------------------------------
#
# Zdarzenie, którego przetworzenie się nie udało albo przerwało, przejmuje ponowne doręczenie
# Stripe albo pętla procesu roboczego produkcji. Skutki są idempotentne: przydział raz na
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
    """Krok pętli procesu roboczego (na produkcji co 5 minut)."""
    from nexus.platnosci.zdarzenia import ponow_zdarzenia

    async def run() -> dict[str, int]:
        database = Database(settings.database_url)
        try:
            return await ponow_zdarzenia(settings, database)
        finally:
            await database.close()

    return asyncio.run(run())


def _kody_poczty(settings: Settings) -> list[str]:
    from nexus.models.korespondencja import WiadomoscWKolejce

    async def run() -> list[str]:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                return sorted((await session.scalars(select(WiadomoscWKolejce.kod))).all())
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


def test_webhook_osierocone_przyjete_przetwarza_worker(client: TestClient, settings: Settings) -> None:
    """Zdarzenie zapisane w dzienniku, ale nieprzetworzone (proces przerwany zaraz po zapisie),
    przetwarza pętla procesu roboczego — z ładunku zapisanego w dzienniku, bez Stripe."""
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
                # Zdarzenie przyjęte przed chwilą jest jeszcze przetwarzane — pętla go nie rusza.
                session.add(ZdarzenieStripe(id="evt_w_locie", typ=swieze["type"], ladunek=swieze))
        finally:
            await database.close()

    asyncio.run(zapisz())

    assert _ponow(settings) == {"przetworzone": 1, "bledy": 0}
    assert ksiega_klienta(settings) == (1_500, ["zakup"])
    assert _wpis_dziennika(settings, "evt_sierota_1").status == "przetworzone"
    assert _wpis_dziennika(settings, "evt_w_locie").status == "przyjete"


@pytest.mark.parametrize("baza", ["sqlite", "postgres"])
async def test_webhook_rownolegle_doreczenia_jedno_wykonanie(
    settings: Settings, monkeypatch: pytest.MonkeyPatch, baza: str
) -> None:
    """Dwa doręczenia naraz (Stripe ponawia, zanim pierwsze się skończyło): zdarzenie przetwarza
    dokładnie jedno, drugie dostaje „duplikat”. To samo przy przejmowaniu zdarzenia z błędem.

    Na PostgreSQL (``NEXUS_TEST_POSTGRES_URL``) dwa połączenia naprawdę biegną równolegle."""
    import os

    from nexus.db import Base
    from nexus.models import extra_columns
    from nexus.models.portal import PortalUser
    from nexus.platnosci import zdarzenia

    adres = settings.database_url
    if baza == "postgres":
        adres = os.environ.get("NEXUS_TEST_POSTGRES_URL", "")
        if not adres:
            pytest.skip("Brak NEXUS_TEST_POSTGRES_URL")
    database = Database(adres)
    if baza == "postgres":
        extra_columns()
        async with database.engine.begin() as polaczenie:
            await polaczenie.run_sync(Base.metadata.drop_all)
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


def _zdarzenie_subskrypcji(stan: str, identyfikator: str, kiedy: int) -> dict[str, Any]:
    """Zdarzenie ``customer.subscription.updated`` z danym stanem i czasem ``created`` Stripe."""
    tresc = zdarzenie("customer.subscription.updated", subskrypcja_stripe(stan), identyfikator)
    return {**tresc, "created": kiedy}


def _subskrypcja_admina(settings: Settings) -> Subskrypcja:
    async def run() -> Subskrypcja:
        database = Database(settings.database_url)
        try:
            return await subskrypcja_uzytkownika(database, KONTO_ADMINA)
        finally:
            await database.close()

    return asyncio.run(run())


def test_webhook_stare_zdarzenie_subskrypcji_nie_cofa_stanu(client: TestClient, settings: Settings) -> None:
    """Zdarzenie subskrypcji starsze od ostatnio zastosowanego (ponowienie po godzinach, doręczenie
    nie po kolei) nie nadpisuje nowszego stanu; nowsze — tak."""
    assert wyslij_zdarzenie(client, _zdarzenie_subskrypcji("past_due", "evt_t2", 200)).json()["obsluzone"]
    assert wyslij_zdarzenie(client, _zdarzenie_subskrypcji("active", "evt_t1", 100)).json()["obsluzone"]
    rekord = _subskrypcja_admina(settings)
    assert rekord.status == "zalegla"
    assert rekord.zdarzenie_at == datetime.fromtimestamp(200, UTC)
    assert _wpis_dziennika(settings, "evt_t1").status == "przetworzone"

    wyslij_zdarzenie(client, _zdarzenie_subskrypcji("active", "evt_t3", 300))
    assert _subskrypcja_admina(settings).status == "aktywna"


def test_powrot_z_checkoutu_chroni_stan_przed_starym_zdarzeniem(
    client: TestClient, settings: Settings
) -> None:
    """Stan pobrany wprost ze Stripe po powrocie z Checkoutu dostaje znacznik chwili odpowiedzi
    (z dokładnością do sekundy): zdarzenie z wcześniejszej sekundy — także z serii samego zakupu,
    doręczone albo ponowione później — go nie cofa, a zdarzenie z tej samej albo późniejszej — tak."""
    zaloguj(client, settings)
    odpowiedz = client.post("/api/platnosci/powrot", json={"sesja": "cs_test_1"}, headers=HEADERS)
    assert odpowiedz.json()["status"] == "aktywna", odpowiedz.text
    znacznik = _subskrypcja_admina(settings).zdarzenie_at
    assert znacznik is not None and znacznik.microsecond == 0
    sekunda = int(znacznik.timestamp())

    wyslij_zdarzenie(client, _zdarzenie_subskrypcji("past_due", "evt_sekunde_wczesniej", sekunda - 1))
    assert _subskrypcja_admina(settings).status == "aktywna", "zdarzenie sprzed synchronizacji nie cofa stanu"
    wyslij_zdarzenie(client, _zdarzenie_subskrypcji("past_due", "evt_ta_sama_sekunda", sekunda))
    assert _subskrypcja_admina(settings).status == "zalegla", "zdarzenie z chwili synchronizacji przechodzi"


def test_webhook_ponowienie_jedna_wiadomosc_w_kolejce_poczty(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Wiadomość po zdarzeniu wychodzi raz: nie po nieudanej próbie, raz po udanej, nie po duplikacie.

    Zakończenie subskrypcji, które zmieniło stan i przerwało się dalej, przy ponowieniu porównuje
    stan zapisany przed pierwszą próbą — inaczej „przed” byłoby już stanem „po” i wiadomość
    o końcu planu nie wyszłaby wcale.
    """
    from nexus.platnosci import zdarzenia

    _awaria_pierwszego_przydzialu(monkeypatch)
    zakup = zdarzenie("checkout.session.completed", sesja_doladowania(KONTO_KLIENTA), "evt_poczta_1")
    assert wyslij_zdarzenie(client, zakup).status_code == 500
    assert _kody_poczty(settings) == []
    assert wyslij_zdarzenie(client, zakup).json()["obsluzone"] is True
    assert wyslij_zdarzenie(client, zakup).json()["duplikat"] is True
    assert _ponow(settings) == {"przetworzone": 0, "bledy": 0}
    assert _kody_poczty(settings) == ["dostep-przedluzony"]

    aktywna = zdarzenie("customer.subscription.created", subskrypcja_klienta("active"), "evt_poczta_2")
    assert wyslij_zdarzenie(client, aktywna).json()["obsluzone"] is True
    oryginal = zdarzenia.zastosuj_subskrypcje
    wywolania = {"n": 0}

    async def awaria_po_zapisie(*argumenty: Any, **nazwane: Any) -> tuple[Subskrypcja, bool]:
        wynik = await oryginal(*argumenty, **nazwane)
        wywolania["n"] += 1
        if wywolania["n"] == 1:
            raise RuntimeError("awaria po zmianie stanu")
        return wynik

    monkeypatch.setattr(zdarzenia, "zastosuj_subskrypcje", awaria_po_zapisie)
    koniec = zdarzenie("customer.subscription.deleted", subskrypcja_klienta("canceled"), "evt_poczta_3")
    assert wyslij_zdarzenie(client, koniec).status_code == 500
    assert "plan-zakonczony" not in _kody_poczty(settings)
    assert _wpis_dziennika(settings, "evt_poczta_3").stan_przed["status"] == "aktywna"

    assert wyslij_zdarzenie(client, koniec).json()["obsluzone"] is True
    assert wyslij_zdarzenie(client, koniec).json()["duplikat"] is True
    assert _kody_poczty(settings) == ["dostep-przedluzony", "plan-zakonczony"]


def test_petla_ponawiania_wylaczona_poza_produkcja(monkeypatch: pytest.MonkeyPatch) -> None:
    """Pętla ponawiania rusza tylko przy NEXUS_PETLE_PRODUKCYJNE=1 — przedsionek dzieli bazę
    z produkcją i ponawiałby te same zdarzenia drugi raz, na innej wersji kodu."""
    from nexus import worker
    from nexus.platnosci.zdarzenia import ponow_zdarzenia

    monkeypatch.delenv("NEXUS_PETLE_PRODUKCYJNE", raising=False)
    assert worker.petle_produkcyjne(Settings()) == ()
    monkeypatch.setenv("NEXUS_PETLE_PRODUKCYJNE", "1")
    petle = {petla.nazwa: petla for petla in worker.petle_produkcyjne(Settings())}
    petla = petle["ponawianie zdarzeń Stripe"]
    assert petla.krok is ponow_zdarzenia
    assert petla.co_sekund == 300


def test_porzucone_po_ostatniej_probie_i_diagnostyka(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Po ostatniej dozwolonej próbie zdarzenie jest porzucone — diagnostyka zgłasza to jako błąd,
    a zdarzenie z błędem albo osierocone jako ostrzeżenie."""
    from nexus.kontrole.platnosci import check_zdarzenia_stripe
    from nexus.platnosci import zdarzenia

    ustawienia = Settings(database_url=settings.database_url)
    assert asyncio.run(check_zdarzenia_stripe(ustawienia)).detail == "wszystkie przetworzone"

    async def zawsze(*_argumenty: Any, **_nazwane: Any) -> int:
        raise RuntimeError("stała awaria")

    monkeypatch.setattr(kredyty, "przydziel", zawsze)
    tresc = zdarzenie("invoice.paid", faktura_odnowienia(), "evt_porzucone_1")
    assert wyslij_zdarzenie(client, tresc).status_code == 500
    ostrzezenie = asyncio.run(check_zdarzenia_stripe(ustawienia))
    assert ostrzezenie.ok and ostrzezenie.ostrzezenie and "1 z błędem" in ostrzezenie.detail

    _zmien_wpis(settings, "evt_porzucone_1", proby=zdarzenia.PROBY_MAX - 1)
    assert wyslij_zdarzenie(client, tresc).status_code == 500
    wpis = _wpis_dziennika(settings, "evt_porzucone_1")
    assert (wpis.status, wpis.proby) == ("porzucone", zdarzenia.PROBY_MAX)
    # Porzuconego nie przejmuje już ani Stripe, ani pętla.
    assert wyslij_zdarzenie(client, tresc).json()["duplikat"] is True
    assert _ponow(settings) == {"przetworzone": 0, "bledy": 0}
    blad = asyncio.run(check_zdarzenia_stripe(ustawienia))
    assert not blad.ok and "1 porzuconych" in blad.detail


# --- Alarm: płatność bez przydziału w księdze (S13) ---------------------------------------


def _alarm(settings: Settings, za_minut: int = 0) -> list[Any]:
    """Płatności bez przydziału w chwili „teraz + za_minut”."""
    from datetime import timedelta

    from nexus.db import utcnow
    from nexus.platnosci.alarm_przydzialu import platnosci_bez_przydzialu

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

    from nexus.kontrole.platnosci import check_przydzialy_platnosci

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

    # Kontrola cykliczna: błąd z identyfikatorami Stripe, bez danych osobowych.
    wynik = asyncio.run(check_przydzialy_platnosci(Settings(database_url=settings.database_url)))
    assert wynik.ok is True, "płatność sprzed 10 min jeszcze nie alarmuje"

    # Ponowienie (Stripe albo pętla) dopisuje przydział — alarm gaśnie.
    assert wyslij_zdarzenie(client, tresc).json()["obsluzone"] is True
    assert _alarm(settings, za_minut=55) == []


def test_alarm_doladowanie_bez_przydzialu_i_pominiete_przypadki(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Doładowanie bez wpisu „zakup” też alarmuje; faktura próbna na 0 zł i obce zdarzenia — nie."""
    import time

    from nexus.kontrole.platnosci import check_przydzialy_platnosci

    sesja = sesja_doladowania(KONTO_KLIENTA, identyfikator="cs_alarm_1")
    zakup = {**sesja, "created": int(time.time()) - 7200}

    async def awaria(*_argumenty: Any, **_nazwane: Any) -> int:
        raise RuntimeError("przydział nie przeszedł")

    with monkeypatch.context() as zmiany:
        zmiany.setattr(kredyty, "przydziel", awaria)
        doladowanie = zdarzenie("checkout.session.completed", zakup, "evt_alarm_2")
        assert wyslij_zdarzenie(client, doladowanie).status_code == 500
    wyslij_zdarzenie(client, start_okresu_probnego())
    wyslij_zdarzenie(client, faktura_probna())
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
    wynik = asyncio.run(check_przydzialy_platnosci(Settings(database_url=settings.database_url)))
    assert wynik.ok is False and "cs_alarm_1" in wynik.detail and "klient-kasy" not in wynik.detail


# --- Zmiana planu z Grupą w aplikacji (S52) -------------------------------------------------
#
# Portal Stripe zmienia jedną pozycję subskrypcji, a Grupa ma dwie (plan i miejsca), więc
# przejście Pro ↔ Grupa kończyło się odmową 409 z prośbą o kontakt. Za przełącznikiem
# NEXUS_PLATNOSCI_ZMIANA_GRUPY idzie przez API subskrypcji: podgląd kosztu, potem zmiana z tą
# samą chwilą rozliczenia. Stan planu i wiadomość „plan zmieniony” przynosi webhook.

CENA_GRUPY = "price_test_zespol_miesiac"
CENA_MIEJSCA = "price_test_miejsca_miesiac"
ZMIENNE_GRUPY = {
    "NEXUS_PLATNOSCI_CENY": (
        f"pro:miesiac={CENA_MIESIAC};pro:rok={CENA_ROK};zespol:miesiac={CENA_GRUPY};miejsca:miesiac={CENA_MIEJSCA}"
    ),
    "NEXUS_PLATNOSCI_KWOTY": "pro:miesiac=4900;pro:rok=49000;zespol:miesiac=4900;miejsca:miesiac=1900",
}


def ustaw_ceny_grupy(monkeypatch: pytest.MonkeyPatch, wlaczona: bool) -> None:
    """Cennik z planem Grupa i przełącznik zmiany z Grupą (przed utworzeniem aplikacji)."""
    for nazwa, wartosc in ZMIENNE_GRUPY.items():
        monkeypatch.setenv(nazwa, wartosc)
    monkeypatch.setenv("NEXUS_PLATNOSCI_ZMIANA_GRUPY", "1" if wlaczona else "0")
    ustawienia_platnosci.cache_clear()


@pytest.fixture
def zmiana_grupy(monkeypatch: pytest.MonkeyPatch) -> None:
    ustaw_ceny_grupy(monkeypatch, True)


def pozycja_stripe(identyfikator: str, cena: str, ilosc: int = 1) -> dict[str, Any]:
    return {
        "id": identyfikator,
        "object": "subscription_item",
        "quantity": ilosc,
        "price": {"id": cena, "object": "price"},
        "current_period_start": 1_771_200_000,
        "current_period_end": OKRES_DO_BIEZACY,
    }


def subskrypcja_z_pozycjami(
    konto: str,
    plan: str,
    pozycje: list[dict[str, Any]],
    identyfikator: str = SUBSKRYPCJA_STRIPE,
    klient: str = KLIENT_STRIPE,
) -> dict[str, Any]:
    """Subskrypcja w kształcie API 2026-06-24.dahlia: okres na pozycjach, konto w metadanych."""
    return {
        "id": identyfikator,
        "object": "subscription",
        "customer": klient,
        "status": "active",
        "cancel_at": None,
        "cancel_at_period_end": False,
        "metadata": {"uzytkownik": konto, "plan": plan, "okres": "miesiac"},
        "items": {"object": "list", "data": pozycje},
    }


def linia_podgladu(kwota_gr: int, cena: str, rozliczenie: bool) -> dict[str, Any]:
    """Pozycja faktury z podglądu: rozliczenie zmiany (proration) albo kolejny okres."""
    return {
        "object": "line_item",
        "amount": kwota_gr,
        "currency": "pln",
        "pricing": {"type": "price_details", "price_details": {"price": cena}},
        "parent": {
            "type": "subscription_item_details",
            "subscription_item_details": {"subscription": SUBSKRYPCJA_STRIPE, "proration": rozliczenie},
        },
    }


def konto_z_planem_pro(settings: Settings) -> str:
    """Konto portalu z opłaconym planem Pro (subskrypcja Stripe z jedną pozycją)."""
    konto = konto_kupujacego(settings, nazwa="Jan Kowalski")

    async def run() -> None:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                session.add(
                    Subskrypcja(
                        uzytkownik=konto,
                        plan_kod="pro",
                        status="aktywna",
                        okres="miesiac",
                        okres_do=datetime.fromtimestamp(OKRES_DO_BIEZACY, UTC),
                        stripe_customer_id=KLIENT_STRIPE,
                        stripe_subscription_id=SUBSKRYPCJA_STRIPE,
                    )
                )
        finally:
            await database.close()

    asyncio.run(run())
    return konto


def test_zmiana_z_grupa_bez_przelacznika_odpowiada_jak_dotad(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Przełącznik wyłączony (domyślnie): kasa i nowe punkty odpowiadają 409 z prośbą o kontakt."""
    ustaw_ceny_grupy(monkeypatch, False)
    konto = konto_z_planem_pro(settings)
    atrapa.subskrypcja = subskrypcja_z_pozycjami(konto, "pro", [pozycja_stripe("si_test_1", CENA_MIESIAC)])
    zaloguj_kupujacego(client, settings)

    assert client.get("/api/platnosci/plany").json()["zmiana_grupy"] is False
    grupa = {"plan": "zespol", "okres": "miesiac"}
    kasa = client.post("/api/platnosci/checkout", json=grupa, headers=HEADERS)
    assert kasa.status_code == 409 and "support@danaco-nexus.pl" in kasa.json()["detail"]
    for adres, tresc in (
        ("/api/platnosci/zmiana/podglad", {"plan": "zespol", "miejsca": 2}),
        ("/api/platnosci/zmiana", {"plan": "zespol", "miejsca": 2, "znacznik": 1}),
    ):
        odpowiedz = client.post(adres, json=tresc, headers=HEADERS)
        assert odpowiedz.status_code == 409, odpowiedz.text
        assert "support@danaco-nexus.pl" in odpowiedz.json()["detail"]
    assert atrapa.podglady == [] and atrapa.zmiany == [] and atrapa.przeplywy == []


def test_pro_na_grupe_podglad_i_zmiana_z_rozliczeniem_z_podgladu(
    zmiana_grupy: None, client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    """Pro → Grupa (2 osoby): podgląd i zmiana z tymi samymi pozycjami i chwilą rozliczenia,
    bez odmowy 409; stan i jedna wiadomość „plan zmieniony” przychodzą z webhooka."""
    konto = konto_z_planem_pro(settings)
    atrapa.subskrypcja = subskrypcja_z_pozycjami(konto, "pro", [pozycja_stripe("si_test_1", CENA_MIESIAC)])
    atrapa.podglad = {
        "object": "invoice",
        "currency": "pln",
        "total": 10_600,
        "lines": {
            "object": "list",
            "data": [
                linia_podgladu(-2_450, CENA_MIESIAC, True),
                linia_podgladu(2_450, CENA_GRUPY, True),
                linia_podgladu(1_900, CENA_MIEJSCA, True),
                linia_podgladu(4_900, CENA_GRUPY, False),
                linia_podgladu(3_800, CENA_MIEJSCA, False),
            ],
        },
    }
    zaloguj_kupujacego(client, settings)
    assert client.get("/api/platnosci/plany").json()["zmiana_grupy"] is True

    dwie_osoby = {"plan": "zespol", "okres": "miesiac", "miejsca": 2}
    podglad = client.post("/api/platnosci/zmiana/podglad", json=dwie_osoby, headers=HEADERS)
    assert podglad.status_code == 200, podglad.text
    wynik = podglad.json()
    assert (wynik["plan"], wynik["nazwa_planu"], wynik["miejsca"]) == ("zespol", "Grupa", 2)
    kwoty = (wynik["kwota_zmiany_gr"], wynik["kwota_odnowienia_gr"], wynik["kwota_faktury_gr"])
    assert kwoty == (1_900, 8_700, 10_600)
    assert wynik["odlaczeni_czlonkowie"] == 0
    assert wynik["data_rozliczenia"] == datetime.fromtimestamp(OKRES_DO_BIEZACY, UTC).isoformat()
    pozycje = [
        {"id": "si_test_1", "price": CENA_GRUPY, "quantity": 1},
        {"price": CENA_MIEJSCA, "quantity": 2},
    ]
    zapytanie = atrapa.podglady[-1]
    assert zapytanie["subscription"] == SUBSKRYPCJA_STRIPE and zapytanie["customer"] == KLIENT_STRIPE
    assert zapytanie["subscription_details"] == {
        "items": pozycje,
        "proration_behavior": "create_prorations",
        "proration_date": wynik["znacznik"],
    }

    potwierdzenie = client.post(
        "/api/platnosci/zmiana",
        json={"plan": "zespol", "okres": "miesiac", "miejsca": 2, "znacznik": wynik["znacznik"]},
        headers=HEADERS,
    )
    assert potwierdzenie.status_code == 200, potwierdzenie.text
    assert potwierdzenie.json() == {
        "plan": "zespol",
        "nazwa_planu": "Grupa",
        "okres": "miesiac",
        "miejsca": 2,
        "odlaczeni_czlonkowie": 0,
    }
    subskrypcja_id, dane, klucz = atrapa.zmiany[-1]
    assert subskrypcja_id == SUBSKRYPCJA_STRIPE
    assert dane == {
        "items": pozycje,
        "proration_behavior": "create_prorations",
        "proration_date": wynik["znacznik"],
        "metadata": {"uzytkownik": konto, "plan": "zespol", "okres": "miesiac"},
    }
    assert klucz.endswith(f"-zespol-miesiac-2-{wynik['znacznik']}")
    # Zmiana nie idzie przez portal ani drugą sesją kasy.
    assert atrapa.przeplywy == [] and atrapa.sesje_checkout == []

    po_zmianie = subskrypcja_z_pozycjami(
        konto,
        "zespol",
        [pozycja_stripe("si_test_1", CENA_GRUPY), pozycja_stripe("si_test_2", CENA_MIEJSCA, 2)],
    )
    zmieniona = zdarzenie("customer.subscription.updated", po_zmianie, "evt_zmiana_grupy_1")
    assert wyslij_zdarzenie(client, zmieniona).json()["obsluzone"] is True
    assert wyslij_zdarzenie(client, zmieniona).json()["duplikat"] is True
    rekord = rekord_subskrypcji(settings, konto)
    assert (rekord.plan_kod, rekord.miejsca, rekord.status) == ("zespol", 2, "aktywna")
    assert _kody_poczty(settings).count("plan-zmieniony") == 1


def test_grupa_na_pro_rozwiazuje_grupe_i_powiadamia_czlonkow(
    zmiana_grupy: None, client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    """Grupa → Pro: pozycja miejsc znika, grupa przestaje istnieć, członek dostaje wiadomość
    „grupa-opuszczona”, a założyciel — jedną wiadomość o zmianie planu z webhooka."""
    szef, czlonek = oplacona_grupa(settings)
    atrapa.subskrypcja = subskrypcja_z_pozycjami(
        szef,
        "zespol",
        [pozycja_stripe("si_plan", CENA_GRUPY), pozycja_stripe("si_miejsca", CENA_MIEJSCA, 3)],
        identyfikator="sub_test_szef",
        klient="cus_test_szef",
    )
    atrapa.podglad = {
        "object": "invoice",
        "currency": "pln",
        "total": 2_050,
        "lines": {
            "object": "list",
            "data": [
                linia_podgladu(-2_450, CENA_GRUPY, True),
                linia_podgladu(-2_850, CENA_MIEJSCA, True),
                linia_podgladu(2_450, CENA_MIESIAC, True),
                linia_podgladu(4_900, CENA_MIESIAC, False),
            ],
        },
    }
    zaloguj_w_grupie(client, settings, "szef@example.com")

    podglad = client.post("/api/platnosci/zmiana/podglad", json={"plan": "pro"}, headers=HEADERS)
    assert podglad.status_code == 200, podglad.text
    wynik = podglad.json()
    kwoty = (wynik["kwota_zmiany_gr"], wynik["kwota_odnowienia_gr"], wynik["odlaczeni_czlonkowie"])
    assert kwoty == (-2_850, 4_900, 1)
    pozycje = [{"id": "si_plan", "price": CENA_MIESIAC, "quantity": 1}, {"id": "si_miejsca", "deleted": True}]
    assert atrapa.podglady[-1]["subscription_details"]["items"] == pozycje

    potwierdzenie = client.post(
        "/api/platnosci/zmiana", json={"plan": "pro", "znacznik": wynik["znacznik"]}, headers=HEADERS
    )
    assert potwierdzenie.status_code == 200, potwierdzenie.text
    assert potwierdzenie.json()["odlaczeni_czlonkowie"] == 1
    assert atrapa.zmiany[-1][0] == "sub_test_szef" and atrapa.zmiany[-1][1]["items"] == pozycje

    async def grupy_kont() -> tuple[Any, Any]:
        database = Database(settings.database_url)
        try:
            return (
                await grupy.grupa_uzytkownika(database, uuid.UUID(szef)),
                await grupy.grupa_uzytkownika(database, uuid.UUID(czlonek)),
            )
        finally:
            await database.close()

    assert asyncio.run(grupy_kont()) == (None, None)
    assert _kody_poczty(settings) == ["grupa-opuszczona"]

    po_zmianie = subskrypcja_z_pozycjami(
        szef,
        "pro",
        [pozycja_stripe("si_plan", CENA_MIESIAC)],
        identyfikator="sub_test_szef",
        klient="cus_test_szef",
    )
    zmieniona = zdarzenie("customer.subscription.updated", po_zmianie, "evt_z_grupy_1")
    assert wyslij_zdarzenie(client, zmieniona).json()["obsluzone"] is True
    rekord = rekord_subskrypcji(settings, szef)
    assert (rekord.plan_kod, rekord.miejsca) == ("pro", 1)
    assert _kody_poczty(settings) == ["grupa-opuszczona", "plan-zmieniony"]


def test_zmiana_z_grupa_odrzuca_nieaktualny_podglad_i_zla_liczbe_osob(
    zmiana_grupy: None, client: TestClient, settings: Settings, atrapa: AtrapaStripe
) -> None:
    """Rozliczenie liczy się od chwili podglądu: stary podgląd wymaga nowego, a liczba osób — granic planu."""
    konto = konto_z_planem_pro(settings)
    atrapa.subskrypcja = subskrypcja_z_pozycjami(konto, "pro", [pozycja_stripe("si_test_1", CENA_MIESIAC)])
    zaloguj_kupujacego(client, settings)

    stary = int(datetime.now(UTC).timestamp()) - 2 * 3600
    odpowiedz = client.post(
        "/api/platnosci/zmiana", json={"plan": "zespol", "miejsca": 2, "znacznik": stary}, headers=HEADERS
    )
    assert odpowiedz.status_code == 409 and "nieaktualny" in odpowiedz.json()["detail"]
    for miejsca in (1, 21):
        odpowiedz = client.post(
            "/api/platnosci/zmiana/podglad", json={"plan": "zespol", "miejsca": miejsca}, headers=HEADERS
        )
        assert odpowiedz.status_code == 400 and "od 2 do 20 osób" in odpowiedz.json()["detail"]
    # Zmiana w obrębie planów jednoosobowych dalej idzie portalem Stripe, nie tą drogą.
    pro_rocznie = {"plan": "pro", "okres": "rok"}
    odpowiedz = client.post("/api/platnosci/zmiana/podglad", json=pro_rocznie, headers=HEADERS)
    assert odpowiedz.status_code == 409
    assert atrapa.zmiany == [] and atrapa.podglady == []


def test_klient_http_zmienia_subskrypcje_i_pobiera_podglad() -> None:
    """Zmiana subskrypcji idzie z kluczem idempotencji, a usunięcie pozycji jako ``deleted=true``."""
    zadania: list[tuple[str, str, list[tuple[str, str]], str]] = []

    def obsluz(zadanie: httpx.Request) -> httpx.Response:
        tresc = parse_qsl(zadanie.read().decode())
        zadania.append((zadanie.method, zadanie.url.path, tresc, zadanie.headers.get("Idempotency-Key", "")))
        return httpx.Response(200, json={"id": "x", "object": "invoice"})

    ustawienia = UstawieniaPlatnosci(stripe_klucz=KLUCZ_TESTOWY, api_url="https://stripe.test/v1")
    pozycje = [{"id": "si_plan", "price": "price_pro", "quantity": 1}, {"id": "si_miejsca", "deleted": True}]

    async def run() -> None:
        klient = KlientHttpStripe(ustawienia, transport=httpx.MockTransport(obsluz))
        try:
            await klient.podglad_faktury(
                {
                    "subscription": "sub_1",
                    "subscription_details": {
                        "items": pozycje,
                        "proration_behavior": "create_prorations",
                        "proration_date": 1_771_300_000,
                    },
                }
            )
            zmiana = {
                "items": pozycje,
                "proration_behavior": "create_prorations",
                "proration_date": 1_771_300_000,
            }
            await klient.zmien_subskrypcje("sub_1", zmiana, "klucz-zmiany-1")
        finally:
            await klient.zamknij()

    asyncio.run(run())
    assert zadania[0] == (
        "POST",
        "/v1/invoices/create_preview",
        [
            ("subscription", "sub_1"),
            ("subscription_details[items][0][id]", "si_plan"),
            ("subscription_details[items][0][price]", "price_pro"),
            ("subscription_details[items][0][quantity]", "1"),
            ("subscription_details[items][1][id]", "si_miejsca"),
            ("subscription_details[items][1][deleted]", "true"),
            ("subscription_details[proration_behavior]", "create_prorations"),
            ("subscription_details[proration_date]", "1771300000"),
        ],
        "",
    )
    assert zadania[1][:2] == ("POST", "/v1/subscriptions/sub_1")
    assert ("items[1][deleted]", "true") in zadania[1][2]
    assert zadania[1][3] == "klucz-zmiany-1"


# --- Kasa: zgody przed kasą, NIP i adres nabywcy (S29) --------------------------------------
#
# Za przełącznikiem Z37 (NEXUS_PORTAL_ZGODA_REGULAMINU): przed kasą dwa pola — akceptacja
# regulaminu w wersji i żądanie rozpoczęcia usługi przed upływem terminu odstąpienia — z zapisem
# w rejestrze zgód, a w sesji kasy Stripe akceptacja regulaminu, NIP i adres nabywcy.

PRZELACZNIK_ZGODY = "NEXUS_PORTAL_ZGODA_REGULAMINU"
PARAMETRY_KASY = (
    "consent_collection",
    "custom_text",
    "tax_id_collection",
    "billing_address_collection",
    "customer_update",
)
ZAKUP_PRO = {"plan": "pro", "okres": "miesiac"}
OBA_POLA = {"akceptacja_regulaminu": True, "natychmiastowe_wykonanie": True}


def zgody_konta(settings: Settings, konto: str) -> list[tuple[str, str, str]]:
    """Wpisy rejestru zgód konta: rodzaj, wersja regulaminu i brzmienie (według rodzaju)."""
    from nexus.models.zgody import PortalZgoda

    async def run() -> list[tuple[str, str, str]]:
        database = Database(settings.database_url)
        try:
            async with database.session() as session:
                wpisy = await session.scalars(
                    select(PortalZgoda)
                    .where(PortalZgoda.user_id == uuid.UUID(konto))
                    .order_by(PortalZgoda.rodzaj)
                )
                return [(wpis.rodzaj, wpis.regulamin_wersja, wpis.tresc) for wpis in wpisy.all()]
        finally:
            await database.close()

    return asyncio.run(run())


def test_kasa_bez_przelacznika_zgody_jak_dotad(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Przełącznik Z37 wyłączony (domyślnie): kasa bez pól, bez NIP i bez wpisów w rejestrze zgód."""
    monkeypatch.delenv(PRZELACZNIK_ZGODY, raising=False)
    konto = konto_kupujacego(settings)
    zaloguj_kupujacego(client, settings)

    assert client.get("/api/platnosci/plany").json()["zgody_kasy"]["wymagana"] is False
    odpowiedz = client.post("/api/platnosci/checkout", json=ZAKUP_PRO, headers=HEADERS)
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert not set(PARAMETRY_KASY) & set(atrapa.sesje_checkout[-1])
    assert zgody_konta(settings, konto) == []


def test_kasa_z_przelacznikiem_wymaga_obu_pol_i_zapisuje_zgody(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Bez obu pól — 400 i nic nie trafia do Stripe; z nimi — dwa wpisy z wersją regulaminu
    i sesja kasy z akceptacją regulaminu, NIP, adresem nabywcy i zapisem ich u klienta Stripe."""
    from nexus.portal import zgody
    from nexus.portal.korespondencja import REGULAMIN_WERSJA

    monkeypatch.setenv(PRZELACZNIK_ZGODY, "1")
    konto = konto_kupujacego(settings)
    zaloguj_kupujacego(client, settings)

    opis = client.get("/api/platnosci/plany").json()["zgody_kasy"]
    assert opis["wymagana"] is True and opis["wersja"] == REGULAMIN_WERSJA
    assert (opis["regulamin"], opis["wykonanie"]) == (zgody.tresc_akceptacji(), zgody.TRESC_WYKONANIA)
    for pola in ({}, {"akceptacja_regulaminu": True}, {"natychmiastowe_wykonanie": True}):
        odpowiedz = client.post("/api/platnosci/checkout", json={**ZAKUP_PRO, **pola}, headers=HEADERS)
        assert odpowiedz.status_code == 400, odpowiedz.text
        assert "Zaznacz oba pola" in odpowiedz.json()["detail"]
    assert atrapa.sesje_checkout == [] and zgody_konta(settings, konto) == []

    odpowiedz = client.post("/api/platnosci/checkout", json={**ZAKUP_PRO, **OBA_POLA}, headers=HEADERS)
    assert odpowiedz.status_code == 200, odpowiedz.text
    sesja = atrapa.sesje_checkout[-1]
    assert sesja["consent_collection"] == {"terms_of_service": "required"}
    komunikat = sesja["custom_text"]["terms_of_service_acceptance"]["message"]
    assert komunikat.startswith("Akceptuję [regulamin Danaco Nexus](https://")
    assert komunikat.endswith("/portal/regulamin).")
    assert sesja["tax_id_collection"] == {"enabled": True}
    assert sesja["billing_address_collection"] == "required"
    assert sesja["customer_update"] == {"name": "auto", "address": "auto"}
    assert zgody_konta(settings, konto) == [
        ("kasa", REGULAMIN_WERSJA, zgody.tresc_akceptacji()),
        ("natychmiastowe-wykonanie", REGULAMIN_WERSJA, zgody.TRESC_WYKONANIA),
    ]


def test_zmiana_planu_w_portalu_tez_wymaga_zgod_bez_pol_kasy(
    client: TestClient, settings: Settings, atrapa: AtrapaStripe, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Zmiana opłaconego planu idzie portalem: pola przed kasą i wpisy w rejestrze — tak; parametry
    sesji kasy — nie, bo sesji kasy nie ma. Błąd Stripe nie zostawia wpisów."""
    monkeypatch.setenv(PRZELACZNIK_ZGODY, "1")
    konto = konto_z_planem_pro(settings)
    zaloguj_kupujacego(client, settings)

    rocznie = {"plan": "pro", "okres": "rok", **OBA_POLA}
    atrapa.subskrypcja = {**subskrypcja_stripe(), "items": {"object": "list", "data": []}}
    odpowiedz = client.post("/api/platnosci/checkout", json=rocznie, headers=HEADERS)
    assert odpowiedz.status_code == 502 and zgody_konta(settings, konto) == []

    atrapa.subskrypcja = subskrypcja_stripe()
    odpowiedz = client.post("/api/platnosci/checkout", json=rocznie, headers=HEADERS)
    assert odpowiedz.status_code == 200 and odpowiedz.json()["tryb"] == "portal"
    assert atrapa.sesje_checkout == []
    assert [rodzaj for rodzaj, _, _ in zgody_konta(settings, konto)] == ["kasa", "natychmiastowe-wykonanie"]
