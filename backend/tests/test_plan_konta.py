"""Plan pokazywany klientowi pochodzi z subskrypcji, nie z pola ``PortalUser.plan`` (S43).

Rejestracja ustawia na koncie portalu „start” i żaden zakup tego pola nie zmienia, więc panel
klienta, strona konta i ustawienia aplikacji pokazywały plan, którego klient nie kupił.
"""

# Wspólne fikstury z skrzynki_pomoc są importowane i używane jako parametry testów.
# ruff: noqa: F811

from __future__ import annotations

import asyncio
import os
import uuid
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from fastapi.testclient import TestClient
from skrzynki_pomoc import HEADERS, settings  # noqa: F401
from sqlalchemy import select

from nexus.api.app import create_app
from nexus.config import Settings
from nexus.db import Database
from nexus.platnosci import uprawnienia
from nexus.platnosci.model import Subskrypcja
from nexus.platnosci.plany import pozycja_katalogu
from nexus.portal import poczta_portalu

HASLO = "bardzo-dlugie-haslo-klienta"
KONIEC_PROBY = datetime(2026, 10, 12, 9, 30, tzinfo=UTC)


@pytest.fixture(autouse=True)
def _bez_poczty(monkeypatch: pytest.MonkeyPatch) -> None:
    """Rejestracja wysyła odsyłacz potwierdzenia — w teście nigdzie nie wychodzi.

    Ustawienia portalu z otoczenia (np. zamknięta rejestracja) nie wpływają na wynik.
    """
    for nazwa in [nazwa for nazwa in os.environ if nazwa.startswith("NEXUS_PORTAL_")]:
        monkeypatch.delenv(nazwa)

    class Nadawca:
        def wyslij(self, *_: Any) -> None:
            return None

    monkeypatch.setattr(poczta_portalu, "nadawca", lambda *_: Nadawca())


@pytest.fixture
def klient(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings), headers=HEADERS) as client:
        yield client


def _zarejestruj(klient: TestClient, email: str = "klient@example.com") -> dict[str, Any]:
    odpowiedz = klient.post(
        "/api/portal/konto/rejestracja",
        json={"email": email, "password": HASLO, "name": "Jan Kowalski", "akceptacja_regulaminu": True},
    )
    assert odpowiedz.status_code == 201, odpowiedz.text
    return odpowiedz.json()


def _subskrypcja(settings: Settings, konto: str, plan: str, status: str, **pola: Any) -> None:
    async def zapisz() -> None:
        baza = Database(settings.database_url)
        async with baza.session() as session:
            rekord = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == konto))
            if rekord is None:
                rekord = Subskrypcja(uzytkownik=konto)
                session.add(rekord)
            rekord.plan_kod, rekord.status = plan, status
            for nazwa, wartosc in pola.items():
                setattr(rekord, nazwa, wartosc)
        await baza.close()

    asyncio.run(zapisz())


def test_profil_bez_subskrypcji_nie_pokazuje_planu_z_rejestracji(klient: TestClient) -> None:
    """Konto bez zakupu: pola planu puste, stan „brak” — nigdzie „start”."""
    rejestracja = _zarejestruj(klient)
    ja = klient.get("/api/portal/konto/ja").json()
    sesja = klient.get("/api/portal/konto/sesja").json()["konto"]
    for profil in (rejestracja, ja, sesja):
        assert profil["plan"] == ""
        assert profil["plan_nazwa"] == ""
        assert profil["plan_status"] == "brak"
        assert profil["plan_okres_do"] is None
        assert profil["plan_rezygnacja"] is False
        assert "start" not in profil.values()


def test_profil_z_okresem_probnym_osobistego(klient: TestClient, settings: Settings) -> None:
    """Subskrypcja Osobisty w okresie próbnym: kod, nazwa z katalogu, stan i koniec okresu."""
    konto = _zarejestruj(klient)["id"]
    _subskrypcja(settings, konto, "osobisty", "probna", okres_do=KONIEC_PROBY)
    ja = klient.get("/api/portal/konto/ja").json()
    pozycja = pozycja_katalogu("osobisty")
    assert pozycja is not None
    assert ja["plan"] == "osobisty"
    assert ja["plan_nazwa"] == pozycja.nazwa
    assert ja["plan_status"] == "probna"
    assert ja["plan_okres_do"].startswith("2026-10-12")
    assert ja["plan_rezygnacja"] is False
    assert ja["plan_grupy"] is False
    # Logowanie i zmiana profilu zwracają ten sam plan co /ja.
    klient.post("/api/portal/konto/wylogowanie")
    logowanie = klient.post(
        "/api/portal/konto/logowanie", json={"email": "klient@example.com", "password": HASLO}
    ).json()
    assert logowanie["plan"] == "osobisty"
    zmiana = klient.patch("/api/portal/konto/profil", json={"name": "Jan Nowak", "company": ""}).json()
    assert (zmiana["plan"], zmiana["plan_status"]) == ("osobisty", "probna")


def test_rezygnacja_i_zakonczona_subskrypcja(klient: TestClient, settings: Settings) -> None:
    """Rezygnacja na koniec okresu jest widoczna; zakończona subskrypcja to brak planu."""
    konto = _zarejestruj(klient)["id"]
    _subskrypcja(settings, konto, "pro", "aktywna", anuluj_na_koniec=True, okres_do=KONIEC_PROBY)
    ja = klient.get("/api/portal/konto/ja").json()
    assert (ja["plan"], ja["plan_status"], ja["plan_rezygnacja"]) == ("pro", "aktywna", True)
    _subskrypcja(settings, konto, "pro", "anulowana", anuluj_na_koniec=False)
    ja = klient.get("/api/portal/konto/ja").json()
    assert (ja["plan"], ja["plan_nazwa"], ja["plan_status"]) == ("", "", "anulowana")


def test_ustawienia_aplikacji_pokazuja_plan_z_subskrypcji(klient: TestClient, settings: Settings) -> None:
    """Profil w ustawieniach aplikacji (/api/konto) też nie pokazuje „start”."""
    konto = _zarejestruj(klient)["id"]
    profil = klient.get("/api/konto").json()
    assert (profil["plan"], profil["plan_nazwa"], profil["gosc"]) == ("", "", False)
    _subskrypcja(settings, konto, "pro", "aktywna")
    profil = klient.get("/api/konto").json()
    assert (profil["plan"], profil["plan_nazwa"]) == ("pro", "Pro")


def test_plan_czlonka_grupy_z_subskrypcji_zalozyciela(
    settings: Settings, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Członek opłaconej grupy ma plan grupy (ten sam warunek co limity), oznaczony ``plan_grupy``."""
    grupowa = Subskrypcja(uzytkownik="zalozyciel", plan_kod="zespol", status="aktywna")

    async def subskrypcja_grupy(_: Database, __: uuid.UUID) -> Subskrypcja:
        return grupowa

    monkeypatch.setattr(uprawnienia, "subskrypcja_grupy", subskrypcja_grupy)

    async def odczytaj() -> dict[str, Any]:
        baza = Database(settings.database_url)
        await baza.create_schema()
        wynik = await uprawnienia.plan_konta(baza, uuid.uuid4())
        await baza.close()
        return wynik

    plan = asyncio.run(odczytaj())
    pozycja = pozycja_katalogu("zespol")
    assert pozycja is not None
    assert (plan["plan"], plan["plan_nazwa"], plan["plan_grupy"]) == ("zespol", pozycja.nazwa, True)


def test_plan_konta_nie_zaklada_subskrypcji(settings: Settings) -> None:
    """Odczyt planu konta bez rekordu subskrypcji nie zapisuje nic w bazie."""

    async def sprawdz() -> tuple[dict[str, Any], int]:
        baza = Database(settings.database_url)
        await baza.create_schema()
        wynik = await uprawnienia.plan_konta(baza, uuid.uuid4())
        async with baza.session() as session:
            liczba = len((await session.scalars(select(Subskrypcja))).all())
        await baza.close()
        return wynik, liczba

    wynik, liczba = asyncio.run(sprawdz())
    assert (wynik["plan"], wynik["plan_status"], liczba) == ("", "brak", 0)


def test_okres_do_jako_data(settings: Settings) -> None:
    """Koniec okresu wraca w zapisie ISO — portal zamienia go na datę po polsku."""

    async def sprawdz() -> dict[str, Any]:
        baza = Database(settings.database_url)
        await baza.create_schema()
        konto = uuid.uuid4()
        async with baza.session() as session:
            session.add(
                Subskrypcja(
                    uzytkownik=str(konto),
                    plan_kod="pro",
                    status="aktywna",
                    okres_do=KONIEC_PROBY + timedelta(days=30),
                )
            )
        wynik = await uprawnienia.plan_konta(baza, str(konto))
        await baza.close()
        return wynik

    wynik = asyncio.run(sprawdz())
    assert wynik["plan_okres_do"].startswith("2026-11-11")
