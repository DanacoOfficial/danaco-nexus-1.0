"""Wiadomości aktywacyjne (S41): powitanie z pierwszym krokiem, przypomnienia 24 h i 72 h, bilans próby.

Wszystko za przełącznikiem ``NEXUS_PORTAL_POCZTA_AKTYWACYJNA`` (domyślnie wyłączony) — przy
wyłączonym wiadomości wyglądają jak dotąd, a pętla przypomnień niczego nie kolejkuje. Nic nie
wychodzi do sieci: wiadomości trafiają do kolejki w bazie testowej albo do atrapy nadawcy.
"""

from __future__ import annotations

import uuid
from collections.abc import AsyncIterator, Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlsplit

import pytest
import pytest_asyncio
from fastapi.testclient import TestClient
from sqlalchemy import select

from nexus.api.app import create_app
from nexus.api.auth import GOSC_DOMENA
from nexus.config import Settings
from nexus.db import Conversation, Database, Run
from nexus.models.korespondencja import WiadomoscWKolejce
from nexus.models.portal import PortalUser
from nexus.platnosci import kredyty, powiadomienia
from nexus.platnosci.konfiguracja import UstawieniaPlatnosci
from nexus.platnosci.powiadomienia import Migawka
from nexus.portal import cykl_zycia, korespondencja, poczta_portalu
from nexus.portal import formaty_poczty as formaty
from nexus.portal.korespondencja import Wiadomosc
from nexus.portal.ustawienia import PortalSettings, portal_settings

PRZELACZNIK = "NEXUS_PORTAL_POCZTA_AKTYWACYJNA"
HEADERS = {"X-Nexus-Request": "1"}
TERAZ = datetime(2026, 10, 10, 12, 0, tzinfo=UTC)
USTAWIENIA = UstawieniaPlatnosci(
    stripe_klucz="", ceny="osobisty:miesiac=price_osobisty", kwoty="osobisty:miesiac=8900"
)


@pytest.fixture(autouse=True)
def _srodowisko(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv(PRZELACZNIK, raising=False)
    monkeypatch.setenv("NEXUS_PORTAL_PUBLIC_URL", "https://danaco-nexus.pl")


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'aktywacja.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="",
        chmura_public_url="",
        redis_url="",
        voice_warm_up=False,
        qdrant_url="http://127.0.0.1:1",
    )


@pytest_asyncio.fixture
async def baza(settings: Settings) -> AsyncIterator[Database]:
    database = Database(settings.database_url)
    await database.create_schema()
    yield database
    await database.close()


def wlacz(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv(PRZELACZNIK, "1")


async def konto(
    database: Database,
    email: str,
    zalozone: datetime,
    potwierdzone: bool = True,
    aktywne: bool = True,
) -> uuid.UUID:
    async with database.session() as session:
        uzytkownik = PortalUser(
            email=email,
            password_hash="-",
            name="Anna",
            active=aktywne,
            created_at=zalozone,
            email_confirmed_at=zalozone + timedelta(minutes=5) if potwierdzone else None,
        )
        session.add(uzytkownik)
        await session.flush()
        return uzytkownik.id


async def zadanie(database: Database, wlasciciel: uuid.UUID, kiedy: datetime, status: str = "done") -> None:
    async with database.session() as session:
        rozmowa = Conversation(owner_id=wlasciciel, created_at=kiedy, updated_at=kiedy)
        session.add(rozmowa)
        await session.flush()
        session.add(Run(conversation_id=rozmowa.id, status=status, created_at=kiedy))


async def w_kolejce(database: Database, kod: str = cykl_zycia.KOD_PRZYPOMNIENIA) -> list[WiadomoscWKolejce]:
    async with database.session() as session:
        wiersze = await session.scalars(select(WiadomoscWKolejce).where(WiadomoscWKolejce.kod == kod))
        return list(wiersze.all())


def zloz(wiersz: WiadomoscWKolejce) -> Wiadomosc:
    return korespondencja.zbuduj(wiersz.kod, portal_settings(Settings()), **wiersz.zmienne)


# --- przełącznik i odsyłacz ------------------------------------------------------------------------


def test_przelacznik_domyslnie_wylaczony(monkeypatch: pytest.MonkeyPatch) -> None:
    assert portal_settings(Settings()).poczta_aktywacyjna is False
    assert cykl_zycia.pierwszy_krok(portal_settings(Settings())) == ""
    wlacz(monkeypatch)
    assert portal_settings(Settings()).poczta_aktywacyjna is True


def test_odsylacz_otwiera_aplikacje_z_poleceniem_takim_jak_w_przykladzie() -> None:
    portal = portal_settings(Settings())
    adres = cykl_zycia.odsylacz_przykladu(portal)
    czesci = urlsplit(adres)
    assert (czesci.scheme, czesci.netloc, czesci.path) == ("https", "danaco-nexus.pl", "/czat")
    # Aplikacja czyta ``?tekst=`` i wpisuje polecenie w pole nowej wiadomości (frontend/src/share.ts).
    assert parse_qs(czesci.query)["tekst"] == [cykl_zycia.PRZYKLADOWE_POLECENIE]
    # Przykład w szablonach (tools/poczta/tresci.py) to ten sam odsyłacz.
    przyklad = korespondencja.metadane()["pierwsze-zadanie"]["zmienne"]["link_przykladu"]["przyklad"]
    assert przyklad == adres


# --- przypomnienia 24 h i 72 h ---------------------------------------------------------------------


async def test_wylaczony_przelacznik_nic_nie_kolejkuje(baza: Database, settings: Settings) -> None:
    await konto(baza, "anna@example.com", TERAZ - timedelta(hours=25))
    assert await cykl_zycia.przypomnienia_o_pierwszym_zadaniu(settings, baza, TERAZ) == {}
    assert await w_kolejce(baza) == []


async def test_konto_bez_zadania_dostaje_przypomnienie_po_24_i_72_h_a_po_zadaniu_zadnego(
    baza: Database, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    wlacz(monkeypatch)
    start = TERAZ - timedelta(days=5)
    bez_zadania = await konto(baza, "anna@example.com", start)
    z_zadaniem = await konto(baza, "jan@example.com", start)

    assert (
        await cykl_zycia.przypomnienia_o_pierwszym_zadaniu(settings, baza, start + timedelta(hours=23)) == {}
    )
    assert await cykl_zycia.przypomnienia_o_pierwszym_zadaniu(
        settings, baza, start + timedelta(hours=25)
    ) == {"24h": 2}
    # Drugi przebieg pętli w tym samym oknie nie dubluje wiadomości (klucz kolejki).
    assert (
        await cykl_zycia.przypomnienia_o_pierwszym_zadaniu(settings, baza, start + timedelta(hours=26)) == {}
    )

    await zadanie(baza, z_zadaniem, start + timedelta(hours=30))
    assert await cykl_zycia.przypomnienia_o_pierwszym_zadaniu(
        settings, baza, start + timedelta(hours=73)
    ) == {"72h": 1}
    wiersze = await w_kolejce(baza)
    assert sorted((w.konto, w.klucz.rsplit(":", 1)[1]) for w in wiersze) == sorted(
        [(bez_zadania, "24h"), (z_zadaniem, "24h"), (bez_zadania, "72h")]
    )
    pierwsze = next(w for w in wiersze if w.klucz.endswith(":24h") and w.konto == bez_zadania)
    ostatnie = next(w for w in wiersze if w.klucz.endswith(":72h"))
    tekst_24 = zloz(pierwsze).tekst
    tekst_72 = zloz(ostatnie).tekst
    assert "Otwórz aplikację:\nhttps://danaco-nexus.pl/czat?tekst=" in tekst_24
    assert "To ostatnie przypomnienie" not in tekst_24
    assert "To ostatnie przypomnienie o pierwszym zadaniu." in tekst_72
    assert zloz(ostatnie).temat == "Twoje pierwsze zadanie w Danaco Nexus"


async def test_przypomnienia_omijaja_konta_spoza_warunkow(
    baza: Database, settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    wlacz(monkeypatch)
    doba = TERAZ - timedelta(hours=25)
    await konto(baza, "niepotwierdzone@example.com", doba, potwierdzone=False)
    await konto(baza, "nieaktywne@example.com", doba, aktywne=False)
    await konto(baza, f"gosc-1@{GOSC_DOMENA}", doba)
    await konto(baza, "stare@example.com", TERAZ - timedelta(days=10))
    await konto(baza, "swieze@example.com", TERAZ - timedelta(hours=2))
    # Praca członka grupy schodzi z konta założyciela — liczy się przebieg w rozmowie konta.
    czlonek = await konto(baza, "czlonek@example.com", doba)
    await zadanie(baza, czlonek, TERAZ - timedelta(hours=3), status="failed")
    # Szybka akcja rozszerzenia nie ma rozmowy — liczy się wpis „przebieg” w księdze.
    rozszerzenie = await konto(baza, "rozszerzenie@example.com", doba)
    await kredyty.przydziel(baza, rozszerzenie, 100, "start")
    await kredyty.obciaz(baza, rozszerzenie, 5, uuid.uuid4())

    assert await cykl_zycia.przypomnienia_o_pierwszym_zadaniu(settings, baza, TERAZ) == {}
    assert await w_kolejce(baza) == []


# --- bilans okresu próbnego ------------------------------------------------------------------------


async def test_bilans_proby_liczy_zakonczone_zadania_od_poczatku_proby(
    baza: Database, monkeypatch: pytest.MonkeyPatch
) -> None:
    poczatek = TERAZ - timedelta(days=4)
    anna = await konto(baza, "anna@example.com", poczatek - timedelta(days=1))
    for godzina in (1, 2, 3):
        await zadanie(baza, anna, poczatek + timedelta(hours=godzina))
    await zadanie(baza, anna, poczatek + timedelta(hours=4), status="failed")
    await zadanie(baza, anna, poczatek - timedelta(hours=2))
    jan = await konto(baza, "jan@example.com", poczatek)

    assert await cykl_zycia.bilans_proby(baza, anna, poczatek) == {"zadania_opis": "", "link_przykladu": ""}
    wlacz(monkeypatch)
    # Liczba z odmianą i twardą spacją (formaty.liczebnik) — wersja tekstowa zamienia ją na zwykłą.
    trzy = f"3{formaty.NBSP}zadania"
    assert await cykl_zycia.bilans_proby(baza, anna, poczatek) == {"zadania_opis": trzy, "link_przykladu": ""}
    zero = await cykl_zycia.bilans_proby(baza, jan, poczatek)
    assert zero == {
        "zadania_opis": "",
        "link_przykladu": cykl_zycia.odsylacz_przykladu(portal_settings(Settings())),
    }


def _koniec_proby(konto_id: uuid.UUID, poczatek: datetime, koniec: datetime) -> dict[str, Any]:
    obiekt = {
        "id": "sub_test_1",
        "object": "subscription",
        "status": "trialing",
        "trial_start": int(poczatek.timestamp()),
        "trial_end": int(koniec.timestamp()),
        "cancel_at": None,
        "cancel_at_period_end": False,
        "metadata": {"uzytkownik": str(konto_id), "plan": "osobisty", "okres": "miesiac"},
        "items": {
            "object": "list",
            "data": [{"id": "si_1", "quantity": 1, "price": {"id": "price_osobisty"}}],
        },
    }
    return {
        "id": f"evt_{uuid.uuid4().hex[:8]}",
        "type": "customer.subscription.trial_will_end",
        "data": {"object": obiekt},
    }


@pytest.mark.parametrize(
    ("zadan", "oczekiwane"),
    [(3, "W okresie próbnym Nexus wykonał dla Ciebie 3 zadania."), (0, "/czat?tekst=")],
)
async def test_przypomnienie_o_koncu_proby_z_bilansem_pracy(
    baza: Database, monkeypatch: pytest.MonkeyPatch, zadan: int, oczekiwane: str
) -> None:
    wlacz(monkeypatch)
    poczatek, koniec = TERAZ - timedelta(days=4), TERAZ + timedelta(days=3)
    anna = await konto(baza, "anna@example.com", poczatek)
    for godzina in range(zadan):
        await zadanie(baza, anna, poczatek + timedelta(hours=godzina + 1))
    przed = Migawka(status="probna", plan_kod="osobisty", okres="miesiac", okres_od=poczatek, okres_do=koniec)
    await powiadomienia.po_zdarzeniu(
        baza, USTAWIENIA, _koniec_proby(anna, poczatek, koniec), str(anna), przed
    )

    [wiersz] = await w_kolejce(baza, "okres-probny-konczy-sie")
    wiadomosc = zloz(wiersz)
    assert oczekiwane in wiadomosc.tekst
    if zadan:
        assert "/czat?tekst=" not in wiadomosc.tekst
    else:
        assert "Nexus nie dostał jeszcze od Ciebie żadnego zadania." in wiadomosc.tekst


async def test_przypomnienie_o_koncu_proby_bez_przelacznika_jak_dotad(baza: Database) -> None:
    poczatek, koniec = TERAZ - timedelta(days=4), TERAZ + timedelta(days=3)
    anna = await konto(baza, "anna@example.com", poczatek)
    przed = Migawka(status="probna", plan_kod="osobisty", okres="miesiac", okres_od=poczatek, okres_do=koniec)
    await powiadomienia.po_zdarzeniu(
        baza, USTAWIENIA, _koniec_proby(anna, poczatek, koniec), str(anna), przed
    )

    [wiersz] = await w_kolejce(baza, "okres-probny-konczy-sie")
    assert wiersz.zmienne["zadania_opis"] == "" and wiersz.zmienne["link_przykladu"] == ""
    tekst = zloz(wiersz).tekst
    assert "W okresie próbnym Nexus wykonał" not in tekst and "czat?tekst=" not in tekst
    # Puste bloki nie zostawiają pustych wierszy: akapit o płatności stoi tuż nad szczegółami, jak dotąd.
    assert "pełny zakres planu włączy się sam.\n\n  Plan:" in tekst


# --- powitanie z pierwszym krokiem -----------------------------------------------------------------


class NadawcaTestowy:
    def __init__(self) -> None:
        self.wiadomosci: list[tuple[str, Wiadomosc]] = []

    def wyslij(self, odbiorca: str, wiadomosc: Wiadomosc) -> None:
        self.wiadomosci.append((odbiorca, wiadomosc))


@pytest.fixture
def nadawca(monkeypatch: pytest.MonkeyPatch) -> NadawcaTestowy:
    zapis = NadawcaTestowy()
    monkeypatch.setattr(poczta_portalu, "nadawca", lambda *_: zapis)
    return zapis


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings)) as test_client:
        yield test_client


def _rejestracja(client: TestClient) -> None:
    odpowiedz = client.post(
        "/api/portal/konto/rejestracja",
        json={"email": "klient@example.com", "password": "Haslo-Klienta-2026", "name": "Jan Kowalski"},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 201, odpowiedz.text


def test_powitanie_bez_przelacznika_jak_dotad(client: TestClient, nadawca: NadawcaTestowy) -> None:
    _rejestracja(client)
    [(_, wiadomosc)] = nadawca.wiadomosci
    assert wiadomosc.kod == "potwierdzenie-adresu"
    assert "Pierwsze zadanie na próbę" not in wiadomosc.tekst and "czat?tekst=" not in wiadomosc.html


def test_powitanie_z_pierwszym_krokiem_tylko_przy_rejestracji(
    client: TestClient, nadawca: NadawcaTestowy, monkeypatch: pytest.MonkeyPatch
) -> None:
    wlacz(monkeypatch)
    _rejestracja(client)
    assert client.post("/api/portal/konto/potwierdzenie/wyslij", headers=HEADERS).status_code == 200
    (_, powitanie), (_, ponowne) = nadawca.wiadomosci
    assert "Pierwsze zadanie na próbę." in powitanie.tekst
    assert "Otwórz aplikację: https://danaco-nexus.pl/czat?tekst=" in powitanie.tekst
    assert 'href="https://danaco-nexus.pl/czat?tekst=' in powitanie.html
    # Ponowne wysłanie odsyłacza to sam odsyłacz — bez pierwszego kroku.
    assert "Pierwsze zadanie na próbę" not in ponowne.tekst


def test_portal_settings_z_przelacznikiem_w_ustawieniach() -> None:
    wlaczony = PortalSettings(
        public_url="https://danaco-nexus.pl",
        mail_sender="dziennik",
        mail_from="",
        mail_konto="",
        mail_konto_plik="",
        reset_ttl_minutes=30,
        session_days=14,
        registration_open=True,
        login_attempts=8,
        reset_attempts=5,
        contact_attempts=5,
        poczta_aktywacyjna=True,
    )
    assert cykl_zycia.pierwszy_krok(wlaczony) == cykl_zycia.odsylacz_przykladu(wlaczony)
