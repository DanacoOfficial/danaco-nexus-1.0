# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_funnel.py
# Responsibility:   Implements test_funnel.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Lejek konta: zdarzenia, zestawienie, trasa administracji i polecenie ``nexus-home-cli lejek``."""

from __future__ import annotations

import asyncio
import uuid
from collections.abc import Callable, Iterator
from datetime import timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from nexus_accounts.oidc.service import _odnotuj_aktywacje
from nexus_home import cli
from nexus_home import funnel as lejek
from nexus_home.api.app import create_app
from nexus_home.config import Settings, get_settings
from nexus_home.db import Database, utcnow
from nexus_home.models.accounts import PortalUser
from nexus_home.models.administration import CzynnoscAdministratora
from nexus_home.models.funnel import ZdarzenieLejka
from nexus_home.payments.model import STATUS_AKTYWNA, STATUS_ANULOWANA, Subskrypcja
from nexus_home.payments.services import zmien_rekord_subskrypcji

HASLO = "klient-portalu-2026"
HEADERS = {"X-Nexus-Request": "1"}
ADMIN = "admin@example.com"


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'lejek.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="",
        administratorzy=f" {ADMIN.upper()} , drugi@example.com",
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings, dzienniki=False)) as test_client:
        yield test_client


def zarejestruj(client: TestClient, email: str, **pola: str) -> dict[str, Any]:
    odpowiedz = client.post(
        "/api/account/registration",
        json={"email": email, "password": HASLO, "name": "Jan", "zgoda": True, **pola},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 201, odpowiedz.text
    return odpowiedz.json()


def _wykonaj(settings: Settings, zadanie: Callable[[Database], Any]) -> Any:
    async def przebieg() -> Any:
        baza = Database(settings.database_url)
        try:
            # Schemat jak przy starcie aplikacji; test bez klienta HTTP nie ma go inaczej.
            await baza.create_schema()
            return await zadanie(baza)
        finally:
            await baza.close()

    return asyncio.run(przebieg())


def _zdarzenia(settings: Settings) -> list[tuple[str, str, str, str]]:
    async def odczyt(baza: Database) -> list[tuple[str, str, str, str]]:
        async with baza.session() as session:
            wynik = await session.execute(
                select(
                    ZdarzenieLejka.rodzaj, ZdarzenieLejka.plan_z, ZdarzenieLejka.plan_do, ZdarzenieLejka.okres
                ).order_by(ZdarzenieLejka.czas, ZdarzenieLejka.rodzaj)
            )
            return [tuple(wiersz) for wiersz in wynik]

    return _wykonaj(settings, odczyt)


def _zmien_subskrypcje(settings: Settings, konto: str, **pola: Any) -> None:
    def zmiana(rekord: Subskrypcja) -> bool:
        for nazwa, wartosc in pola.items():
            setattr(rekord, nazwa, wartosc)
        return True

    _wykonaj(settings, lambda baza: zmien_rekord_subskrypcji(baza, konto, zmiana))


def test_rejestracja_zapisuje_zdarzenie_bez_danych_osoby(client: TestClient, settings: Settings) -> None:
    zarejestruj(client, "klient@example.com", plan="premium", okres="rok")
    zarejestruj(client, "drugi.klient@example.com")

    assert sorted(_zdarzenia(settings)) == [
        (lejek.REJESTRACJA, "", "", ""),
        (lejek.REJESTRACJA, "", "premium", ""),
    ]
    assert {kolumna.name for kolumna in ZdarzenieLejka.__table__.columns} == {
        "id",
        "czas",
        "rodzaj",
        "plan_z",
        "plan_do",
        "okres",
    }


def test_zmiany_subskrypcji_daja_zakup_zmiane_rezygnacje_i_koniec_planu(
    client: TestClient, settings: Settings
) -> None:
    konto = str(uuid.uuid4())
    _zmien_subskrypcje(settings, konto, plan_kod="premium", status="brak")  # sama zmiana planu bez opłaty
    assert _zdarzenia(settings) == []

    _zmien_subskrypcje(settings, konto, plan_kod="premium", status=STATUS_AKTYWNA, okres="miesiac")
    _zmien_subskrypcje(settings, konto, status=STATUS_AKTYWNA)  # ponowione zdarzenie nic nie dopisuje
    _zmien_subskrypcje(settings, konto, plan_kod="professional", okres="rok")
    _zmien_subskrypcje(settings, konto, anuluj_na_koniec=True)
    _zmien_subskrypcje(settings, konto, anuluj_na_koniec=False)
    _zmien_subskrypcje(settings, konto, anuluj_na_koniec=True)
    _zmien_subskrypcje(
        settings, konto, status=STATUS_ANULOWANA, plan_kod="free", okres="", anuluj_na_koniec=False
    )

    assert sorted(_zdarzenia(settings)) == sorted(
        [
            (lejek.ZAKUP, "free", "premium", "miesiac"),
            (lejek.ZMIANA_PLANU, "premium", "professional", "rok"),
            (lejek.REZYGNACJA, "professional", "", "rok"),
            (lejek.WYCOFANIE_REZYGNACJI, "professional", "", "rok"),
            (lejek.REZYGNACJA, "professional", "", "rok"),
            (lejek.KONIEC_PLANU, "professional", "free", "rok"),
        ]
    )


def test_plany_reczne_i_bezplatny_nie_sa_zakupem(settings: Settings) -> None:
    konto = str(uuid.uuid4())
    _zmien_subskrypcje(settings, konto, plan_kod="bez_limitu", status=STATUS_AKTYWNA)
    _zmien_subskrypcje(settings, konto, plan_kod="free", status=STATUS_AKTYWNA)
    assert _zdarzenia(settings) == []


def test_aktywacja_to_pierwsze_logowanie_do_aplikacji_i_zapisuje_sie_raz(
    client: TestClient, settings: Settings
) -> None:
    zarejestruj(client, "klient@example.com")

    async def dwa_razy(baza: Database) -> tuple[Any, Any]:
        async with baza.session() as session:
            konto = await session.scalar(select(PortalUser))
            for _ in range(2):
                await _odnotuj_aktywacje(session, konto.id, utcnow())
            await session.flush()
            return konto.aktywowane_at, await session.scalar(
                select(func.count())
                .select_from(ZdarzenieLejka)
                .where(ZdarzenieLejka.rodzaj == lejek.AKTYWACJA)
            )

    aktywowane, liczba = _wykonaj(settings, dwa_razy)
    assert aktywowane is not None and liczba == 1


def test_zestawienie_liczy_okresy_przejscia_i_stan_biezacy(client: TestClient, settings: Settings) -> None:
    zarejestruj(client, "klient@example.com", plan="premium")
    konto = str(uuid.uuid4())
    _zmien_subskrypcje(settings, konto, plan_kod="premium", status=STATUS_AKTYWNA, okres="miesiac")
    _zmien_subskrypcje(settings, konto, anuluj_na_koniec=True)

    wynik = _wykonaj(settings, lambda baza: lejek.zestawienie(baza, "dzien", 7))

    assert len(wynik["szeregi"]) == 7 and wynik["szeregi"][-1]["rejestracja"] == 1
    assert wynik["razem"][lejek.ZAKUP] == 1 and wynik["razem"][lejek.REZYGNACJA] == 1
    assert wynik["zakupy_wg_planu"] == [
        {"plan": "premium", "plan_nazwa": "Personal Premium", "okres": "miesiac", "liczba": 1}
    ]
    assert wynik["przejscia"] == [
        {
            "rodzaj": "zakup",
            "z": "free",
            "z_nazwa": "Nexus Free",
            "do": "premium",
            "do_nazwa": "Personal Premium",
            "liczba": 1,
        }
    ]
    assert wynik["stan"]["konta"] == 1 and wynik["stan"]["platne_razem"] == 1
    assert wynik["stan"]["z_rezygnacja_razem"] == 1
    assert wynik["dane_od"] is not None
    tydzien = _wykonaj(
        settings, lambda baza: lejek.zestawienie(baza, "tydzien", 3, utcnow() + timedelta(days=14))
    )
    assert [szereg["rejestracja"] for szereg in tydzien["szeregi"]] == [1, 0, 0]
    miesiac = _wykonaj(settings, lambda baza: lejek.zestawienie(baza, "miesiac"))
    assert len(miesiac["szeregi"]) == 12 and miesiac["razem"]["rejestracja"] == 1


def test_zestawienie_odrzuca_zly_okres_i_liczbe(settings: Settings) -> None:
    for okres, liczba in (("rok", None), ("dzien", 0), ("dzien", 91), ("tydzien", 53)):
        with pytest.raises(lejek.BladZestawienia):
            _wykonaj(
                settings, lambda baza, okres=okres, liczba=liczba: lejek.zestawienie(baza, okres, liczba)
            )


def test_zestawienie_pustej_bazy_ma_zera_i_brak_poczatku_danych(
    client: TestClient, settings: Settings
) -> None:
    wynik = _wykonaj(settings, lambda baza: lejek.zestawienie(baza))
    assert wynik["dane_od"] is None and all(v == 0 for v in wynik["razem"].values())
    assert wynik["zakupy_wg_planu"] == [] and wynik["przejscia"] == []
    assert wynik["stan"] == {
        "konta": 0,
        "aktywowane": 0,
        "platne_razem": 0,
        "z_rezygnacja_razem": 0,
        "platne_wg_planu": [],
    }


def test_trasa_wymaga_sesji_i_konta_z_listy_administratorow(client: TestClient) -> None:
    assert client.get("/api/account/administration/funnel").status_code == 401
    zarejestruj(client, "klient@example.com")
    zwykle = client.get("/api/account/administration/funnel")
    assert zwykle.status_code == 403 and "dostępu" in zwykle.json()["detail"]

    client.cookies.clear()
    zarejestruj(client, ADMIN)
    odpowiedz = client.get("/api/account/administration/funnel")
    assert odpowiedz.status_code == 200, odpowiedz.text
    dane = odpowiedz.json()
    assert dane["okres"] == "tydzien" and len(dane["szeregi"]) == 12 and dane["razem"][lejek.REJESTRACJA] == 2
    assert "@" not in odpowiedz.text

    odpowiedz = client.get("/api/account/administration/funnel", params={"okres": "dzien", "liczba": 7})
    assert odpowiedz.status_code == 200 and len(odpowiedz.json()["szeregi"]) == 7
    zle = client.get("/api/account/administration/funnel", params={"okres": "rok"})
    assert zle.status_code == 422 and "okres" in zle.json()["detail"].lower()


def test_bez_listy_administratorow_panel_nie_istnieje(tmp_path: Path) -> None:
    ustawienia = Settings(
        data_dir=tmp_path / "data",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'bez.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="",
    )
    with TestClient(create_app(ustawienia, dzienniki=False)) as klient:
        zarejestruj(klient, "klient@example.com")
        assert klient.get("/api/account/administration/funnel").status_code == 404


def test_polecenie_lejek_wypisuje_zestawienie_bez_danych_kont(
    client: TestClient,
    settings: Settings,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    zarejestruj(client, "klient@example.com")
    monkeypatch.setenv("DANACO_NEXUS_1_HOME_DATA_DIR", str(tmp_path / "dane"))
    monkeypatch.setenv("DANACO_NEXUS_1_HOME_DATABASE_URL", settings.database_url)
    get_settings.cache_clear()
    try:
        assert cli.main(["lejek", "--okres", "dzien", "--liczba", "3"]) == 0
        wyjscie = capsys.readouterr().out
        assert "Lejek konta: 3 × dzień" in wyjscie and "Rejestracje" in wyjscie and "razem | 1 |" in wyjscie
        assert "@" not in wyjscie
        assert cli.main(["lejek", "--okres", "dzien", "--liczba", "500"]) == 1
        assert "Liczba okresów" in capsys.readouterr().err
    finally:
        get_settings.cache_clear()


def test_usuniecie_konta_nie_zmienia_zestawienia(client: TestClient, settings: Settings) -> None:
    konto = zarejestruj(client, "klient@example.com")
    odpowiedz = client.request(
        "DELETE", "/api/account", json={"password": HASLO, "potwierdzenie": "USUWAM"}, headers=HEADERS
    )
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert konto["id"]
    assert _zdarzenia(settings) == [(lejek.REJESTRACJA, "", "", "")]

    async def czynnosci(baza: Database) -> int:
        async with baza.session() as session:
            return int(await session.scalar(select(func.count()).select_from(CzynnoscAdministratora)) or 0)

    assert _wykonaj(settings, czynnosci) == 0

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
