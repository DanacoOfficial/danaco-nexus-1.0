# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_log.py
# Responsibility:   Implements test_log.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Dziennik bezpieczeństwa konta, lista i kończenie sesji przeglądarki oraz wiadomości o blokadzie konta."""

from __future__ import annotations

import asyncio
import uuid
from collections.abc import Iterator
from datetime import timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select, update

from nexus_accounts import admin as administracja_kont
from nexus_accounts import security_log as dziennik_bezpieczenstwa
from nexus_home.api.app import create_app
from nexus_home.config import Settings
from nexus_home.db import Database, utcnow
from nexus_home.models.log_security import WpisDziennikaBezpieczenstwa
from nexus_home.models.mail import WiadomoscPoczty

HASLO = "klient-portalu-2026"
HEADERS = {"X-Nexus-Request": "1"}
ADRES = "klient@example.com"
INNE_HASLO = "inne-haslo-2026"
PRZEGLADARKA = {"user-agent": "Mozilla/5.0 (X11; Linux x86_64; rv:130.0) Gecko/20100101 Firefox/130.0"}


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'konta.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="https://test.danaco-nexus.pl",
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings, dzienniki=False)) as test_client:
        yield test_client


def zarejestruj(client: TestClient, email: str = ADRES) -> dict[str, Any]:
    odpowiedz = client.post(
        "/api/account/registration",
        json={"email": email, "password": HASLO, "zgoda": True},
        headers={**HEADERS, **PRZEGLADARKA},
    )
    assert odpowiedz.status_code == 201, odpowiedz.text
    return odpowiedz.json()


def uruchom(settings: Settings, praca: Any) -> Any:
    async def run() -> Any:
        database = Database(settings.database_url)
        try:
            return await praca(database)
        finally:
            await database.close()

    return asyncio.run(run())


def zdarzenia(client: TestClient) -> list[str]:
    odpowiedz = client.get("/api/account/log")
    assert odpowiedz.status_code == 200, odpowiedz.text
    return [wpis["zdarzenie"] for wpis in odpowiedz.json()]


def kolejka(settings: Settings) -> list[WiadomoscPoczty]:
    async def praca(database: Database) -> list[WiadomoscPoczty]:
        async with database.session() as session:
            return list((await session.scalars(select(WiadomoscPoczty))).all())

    return uruchom(settings, praca)


def test_dziennik_wymaga_logowania(client: TestClient) -> None:
    assert client.get("/api/account/log").status_code == 401
    assert client.get("/api/account/sessions").status_code == 401


def test_rejestracja_i_logowanie_zostawiaja_wpisy_z_adresem_i_przegladarka(client: TestClient) -> None:
    zarejestruj(client)
    odpowiedz = client.post(
        "/api/account/login", json={"email": ADRES, "password": HASLO}, headers={**HEADERS, **PRZEGLADARKA}
    )
    assert odpowiedz.status_code == 200
    wpisy = client.get("/api/account/log").json()
    assert [wpis["zdarzenie"] for wpis in wpisy] == [
        dziennik_bezpieczenstwa.LOGOWANIE,
        dziennik_bezpieczenstwa.KONTO_ZALOZONE,
    ]
    assert wpisy[0]["urzadzenie"] == "Firefox na Linuksie" and wpisy[0]["adres_ip"]
    assert wpisy[0]["opis"] == dziennik_bezpieczenstwa.OPISY[dziennik_bezpieczenstwa.LOGOWANIE]


def test_nieudane_logowanie_do_istniejacego_konta_jest_w_dzienniku_mimo_odmowy(
    client: TestClient,
) -> None:
    zarejestruj(client)
    zle = client.post(
        "/api/account/login", json={"email": ADRES, "password": INNE_HASLO}, headers=HEADERS
    )
    assert zle.status_code == 401
    # Logowanie nieistniejącego konta nie zostawia wpisu, bo nie ma do kogo go przypisać.
    client.post(
        "/api/account/login", json={"email": "nikt@example.com", "password": HASLO}, headers=HEADERS
    )
    wpisy = client.get("/api/account/log").json()
    nieudane = [wpis for wpis in wpisy if wpis["zdarzenie"] == dziennik_bezpieczenstwa.LOGOWANIE_NIEUDANE]
    assert len(nieudane) == 1 and nieudane[0]["szczegoly"] == {"powod": "haslo"}


def test_zmiana_hasla_i_adresu_trafiaja_do_dziennika_bez_haslel(client: TestClient) -> None:
    zarejestruj(client)
    haslo = client.post(
        "/api/account/password",
        json={"current_password": HASLO, "new_password": "nowe-haslo-portalu-2026"},
        headers=HEADERS,
    )
    assert haslo.status_code == 200
    adres = client.post(
        "/api/account/change-address",
        json={"nowy_email": "nowy@example.com", "password": "nowe-haslo-portalu-2026"},
        headers=HEADERS,
    )
    assert adres.status_code == 202
    wpisy = client.get("/api/account/log").json()
    nazwy = [wpis["zdarzenie"] for wpis in wpisy]
    assert dziennik_bezpieczenstwa.HASLO_ZMIENIONE in nazwy and dziennik_bezpieczenstwa.ADRES_PROSBA in nazwy
    assert "nowe-haslo-portalu-2026" not in str(wpisy) and HASLO not in str(wpisy)
    zmiana = next(wpis for wpis in wpisy if wpis["zdarzenie"] == dziennik_bezpieczenstwa.HASLO_ZMIENIONE)
    assert zmiana["szczegoly"] == {"wylogowano_wszedzie": False}


def test_wylogowanie_zostawia_wpis(client: TestClient, settings: Settings) -> None:
    konto = zarejestruj(client)
    client.post("/api/account/logout", headers=HEADERS)

    async def praca(database: Database) -> list[str]:
        async with database.session() as session:
            wpisy = await session.scalars(
                select(WpisDziennikaBezpieczenstwa).where(
                    WpisDziennikaBezpieczenstwa.konto_id == uuid.UUID(konto["id"])
                )
            )
            return [wpis.zdarzenie for wpis in wpisy]

    assert dziennik_bezpieczenstwa.WYLOGOWANIE in uruchom(settings, praca)


def test_zapisz_osobno_zostaje_mimo_wycofania_transakcji_wywolujacego(settings: Settings) -> None:
    konto = uuid.uuid4()

    async def praca(database: Database) -> int:
        await dziennik_bezpieczenstwa.zapisz_osobno(database, konto, dziennik_bezpieczenstwa.MFA_NIEUDANE)
        with pytest.raises(RuntimeError):
            async with database.session() as session:
                dziennik_bezpieczenstwa.zapisz(session, konto, dziennik_bezpieczenstwa.MFA_WLACZONE)
                raise RuntimeError("wycofanie")
        return len(await dziennik_bezpieczenstwa.ostatnie(database, konto))

    async def uruchom_z_schematem() -> int:
        database = Database(settings.database_url)
        await database.create_schema()
        try:
            return await praca(database)
        finally:
            await database.close()

    assert asyncio.run(uruchom_z_schematem()) == 1


def test_stare_wpisy_sa_sprzatane_przy_logowaniu(client: TestClient, settings: Settings) -> None:
    konto = zarejestruj(client)

    async def postarz(database: Database) -> None:
        async with database.session() as session:
            await session.execute(
                update(WpisDziennikaBezpieczenstwa).values(
                    created_at=utcnow() - dziennik_bezpieczenstwa.PRZECHOWYWANIE - timedelta(days=1)
                )
            )

    uruchom(settings, postarz)
    client.post("/api/account/login", json={"email": ADRES, "password": HASLO}, headers=HEADERS)
    wpisy = client.get("/api/account/log").json()
    assert [wpis["zdarzenie"] for wpis in wpisy] == [dziennik_bezpieczenstwa.LOGOWANIE]
    assert konto["id"]


def test_usuniecie_konta_kasuje_dziennik(client: TestClient, settings: Settings) -> None:
    zarejestruj(client)
    odpowiedz = client.request(
        "DELETE", "/api/account", json={"password": HASLO, "potwierdzenie": "USUWAM"}, headers=HEADERS
    )
    assert odpowiedz.status_code == 200, odpowiedz.text

    async def praca(database: Database) -> list[Any]:
        async with database.session() as session:
            return list((await session.scalars(select(WpisDziennikaBezpieczenstwa))).all())

    assert uruchom(settings, praca) == []


def test_eksport_zawiera_dziennik_i_polaczenia(client: TestClient) -> None:
    zarejestruj(client)
    dane = client.get("/api/account/export").json()
    assert dane["dziennik_bezpieczenstwa"][0]["zdarzenie"] == dziennik_bezpieczenstwa.KONTO_ZALOZONE
    assert dane["polaczenia_zewnetrzne"] == []


# --- sesje przeglądarki -------------------------------------------------------------------------


def druga_sesja(client: TestClient) -> TestClient:
    inna = TestClient(client.app)
    odpowiedz = inna.post(
        "/api/account/login", json={"email": ADRES, "password": HASLO}, headers={**HEADERS, **PRZEGLADARKA}
    )
    assert odpowiedz.status_code == 200
    return inna


def test_lista_sesji_oznacza_biezaca_i_nie_ujawnia_klucza_sesji(
    client: TestClient, settings: Settings
) -> None:
    zarejestruj(client)
    druga_sesja(client)
    sesje = client.get("/api/account/sessions").json()
    assert [sesja["biezaca"] for sesja in sesje] == [True, False]
    assert sesje[1]["urzadzenie"] == "Firefox na Linuksie"

    from nexus_home.models.accounts import PortalSession

    async def skroty(database: Database) -> list[str]:
        async with database.session() as session:
            return [wiersz.token_hash for wiersz in (await session.scalars(select(PortalSession))).all()]

    for skrot in uruchom(settings, skroty):
        assert skrot not in str(sesje)


def test_zakonczenie_cudzej_sesji_wylogowuje_ja_i_zostawia_wpis(client: TestClient) -> None:
    zarejestruj(client)
    inna = druga_sesja(client)
    cudza = next(sesja for sesja in client.get("/api/account/sessions").json() if not sesja["biezaca"])

    assert client.delete(f"/api/account/sessions/{cudza['id']}", headers=HEADERS).status_code == 200
    assert inna.get("/api/account/me").status_code == 401
    assert len(client.get("/api/account/sessions").json()) == 1
    assert dziennik_bezpieczenstwa.SESJA_ZAKONCZONA in zdarzenia(client)


def test_biezacej_sesji_nie_konczy_sie_z_listy_a_nieznanej_nie_ma(client: TestClient) -> None:
    zarejestruj(client)
    biezaca = client.get("/api/account/sessions").json()[0]
    assert client.delete(f"/api/account/sessions/{biezaca['id']}", headers=HEADERS).status_code == 409
    assert client.delete("/api/account/sessions/nieistniejaca", headers=HEADERS).status_code == 404
    assert client.get("/api/account/me").status_code == 200


def test_zakonczenie_pozostalych_zostawia_biezaca(client: TestClient) -> None:
    zarejestruj(client)
    inna = druga_sesja(client)
    trzecia = druga_sesja(client)
    odpowiedz = client.delete("/api/account/sessions/others", headers=HEADERS)
    assert odpowiedz.json() == {"ok": True, "zakonczone": 2}
    assert (
        inna.get("/api/account/me").status_code == 401 and trzecia.get("/api/account/me").status_code == 401
    )
    assert client.get("/api/account/me").status_code == 200
    assert dziennik_bezpieczenstwa.SESJE_ZAKONCZONE in zdarzenia(client)


def test_sesje_innego_konta_nie_sa_widoczne_ani_do_zakonczenia(client: TestClient) -> None:
    zarejestruj(client)
    obca = TestClient(client.app)
    obca.post(
        "/api/account/registration",
        json={"email": "obca@example.com", "password": HASLO, "zgoda": True},
        headers=HEADERS,
    )
    cudza = obca.get("/api/account/sessions").json()[0]
    assert client.delete(f"/api/account/sessions/{cudza['id']}", headers=HEADERS).status_code == 404
    assert obca.get("/api/account/me").status_code == 200


def test_zakonczenie_sesji_wymaga_naglowka_aplikacji(client: TestClient) -> None:
    zarejestruj(client)
    assert client.delete("/api/account/sessions/others").status_code == 403


# --- konta zablokowane ---------------------------------------------------------------------------


def test_blokada_i_odblokowanie_wysylaja_wiadomosci_bez_powodu_bez_przelacznika(
    client: TestClient, settings: Settings
) -> None:
    """Wiadomości o blokadzie i odblokowaniu wychodzą domyślnie, bez przełącznika dodatkowych."""
    assert settings.poczta_wiadomosci_dodatkowe is False
    zarejestruj(client)
    uruchom(settings, lambda db: administracja_kont.blokuj(db, ADRES, "tajny-powod-wewnetrzny"))
    uruchom(settings, lambda db: administracja_kont.odblokuj(db, ADRES, "pomyłka"))
    wiadomosci = {wiadomosc.kod: wiadomosc for wiadomosc in kolejka(settings)}
    assert wiadomosci["konto-zablokowane"].odbiorca == ADRES
    assert wiadomosci["konto-odblokowane"].odbiorca == ADRES
    assert "tajny-powod-wewnetrzny" not in str(wiadomosci["konto-zablokowane"].zmienne)


def test_wiadomosc_o_blokadzie_sklada_sie_z_szablonu(settings: Settings) -> None:
    from nexus_accounts.mail import messages as wiadomosci

    for kod in (wiadomosci.KOD_KONTO_ZABLOKOWANE, wiadomosci.KOD_KONTO_ODBLOKOWANE):
        tresc = wiadomosci.zbuduj(
            kod, settings, {"email": ADRES, "imie": "Jan", "czas": wiadomosci.data_czas(utcnow())}
        )
        assert ADRES in tresc.tekst and ADRES in tresc.html and tresc.temat


def test_zablokowane_konto_z_poprawnym_haslem_dostaje_ogolny_blad_a_powod_trafia_do_dziennika(
    client: TestClient, settings: Settings
) -> None:
    zarejestruj(client)
    uruchom(settings, lambda db: administracja_kont.blokuj(db, ADRES, ""))
    odpowiedz = client.post("/api/account/login", json={"email": ADRES, "password": HASLO}, headers=HEADERS)
    assert odpowiedz.status_code == 401 and "zablokowane" not in odpowiedz.json()["detail"]

    async def praca(database: Database) -> list[WpisDziennikaBezpieczenstwa]:
        async with database.session() as session:
            return list((await session.scalars(select(WpisDziennikaBezpieczenstwa))).all())

    wpisy = {wpis.zdarzenie: wpis for wpis in uruchom(settings, praca)}
    assert wpisy[dziennik_bezpieczenstwa.LOGOWANIE_NIEUDANE].szczegoly == {"powod": "konto_zablokowane"}
    assert dziennik_bezpieczenstwa.KONTO_ZABLOKOWANE in wpisy

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
