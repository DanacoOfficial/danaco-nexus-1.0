# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_account.py
# Responsibility:   Implements test_account.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Konta Nexus Home: rejestracja, logowanie, profil, hasło, limity prób i sesje.

Testy przeniesione z testów portalu Nexusa razem z modułem kont.
"""

from __future__ import annotations

import asyncio
import uuid
from collections.abc import Iterator
from datetime import timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select, update

from nexus_accounts import accounts as konta
from nexus_accounts import consents as zgody
from nexus_home.api.app import create_app
from nexus_home.config import Settings
from nexus_home.db import Database, utcnow
from nexus_home.models.accounts import PortalEmailConfirmation, PortalPasswordReset, PortalSession, PortalUser

HASLO_KLIENTA = "klient-portalu-2026"
HEADERS = {"X-Nexus-Request": "1"}


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'konta.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="",
        login_attempts_per_15_min=3,
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings, dzienniki=False)) as test_client:
        yield test_client


def zarejestruj(client: TestClient, email: str = "klient@example.com", **pola: str) -> dict[str, Any]:
    odpowiedz = client.post(
        "/api/account/registration",
        json={"email": email, "password": HASLO_KLIENTA, "name": "Jan Kowalski", "zgoda": True, **pola},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 201, odpowiedz.text
    return odpowiedz.json()


def postarz_sesje(settings: Settings, dni: int) -> None:
    async def zmien() -> None:
        database = Database(settings.database_url)
        async with database.session() as session:
            await session.execute(update(PortalSession).values(last_seen_at=utcnow() - timedelta(days=dni)))
        await database.close()

    asyncio.run(zmien())


def liczba_sesji(settings: Settings) -> int:
    async def policz() -> int:
        database = Database(settings.database_url)
        async with database.session() as session:
            wynik = await session.scalar(select(func.count()).select_from(PortalSession))
        await database.close()
        return int(wynik or 0)

    return asyncio.run(policz())


def test_rejestracja_logowanie_i_profil(client: TestClient) -> None:
    dane = zarejestruj(client, next="/plany?plan=pro")
    assert dane["email"] == "klient@example.com" and dane["dalej"] == "/plany?plan=pro"
    assert dane["email_confirmed"] is False and "password_hash" not in dane
    assert client.get("/api/account/me").json()["name"] == "Jan Kowalski"
    zmiana = client.patch(
        "/api/account/profile", json={"name": "Jan Nowak", "company": "Danaco"}, headers=HEADERS
    )
    assert zmiana.json()["company"] == "Danaco" and zmiana.json()["name"] == "Jan Nowak"
    assert client.post("/api/account/logout", headers=HEADERS).status_code == 200
    assert client.get("/api/account/me").status_code == 401
    zalogowanie = client.post(
        "/api/account/login",
        json={"email": "Klient@Example.com ", "password": HASLO_KLIENTA},
        headers=HEADERS,
    )
    assert zalogowanie.status_code == 200
    assert zalogowanie.json()["last_login_at"] is not None


def test_stan_podaje_brzmienie_zgody_rejestracji(client: TestClient) -> None:
    assert client.get("/api/account/state").json()["zgoda_rejestracji"] == zgody.TRESC_REJESTRACJA


def test_rejestracja_bez_zgody_jest_odrzucona(client: TestClient) -> None:
    odpowiedz = client.post(
        "/api/account/registration",
        json={"email": "bez.zgody@example.com", "password": HASLO_KLIENTA, "zgoda": False},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 422
    assert odpowiedz.json()["detail"] == zgody.BRAK_ZGODY_REJESTRACJA


ADRESY_ODRZUCONE = ["//obcy.example/x", "https://obcy.example", "/a\\b", "plany", "/\t/obcy.example", "/a\nb"]


@pytest.mark.parametrize("adres", ADRESY_ODRZUCONE)
def test_adres_powrotu_tylko_w_witrynie(client: TestClient, adres: str) -> None:
    assert zarejestruj(client, next=adres)["dalej"] == ""


def test_logowanie_zwraca_adres_powrotu_tylko_z_witryny(client: TestClient) -> None:
    zarejestruj(client)
    dane = {"email": "klient@example.com", "password": HASLO_KLIENTA}
    cel = "/oauth/authorize?client_id=nexus-one-desktop&state=a%26b"
    z_adresem = client.post("/api/account/login", json={**dane, "next": cel}, headers=HEADERS)
    assert z_adresem.json()["dalej"] == cel
    assert client.post("/api/account/login", json=dane, headers=HEADERS).json()["dalej"] == ""
    for adres in ADRESY_ODRZUCONE:
        odpowiedz = client.post("/api/account/login", json={**dane, "next": adres}, headers=HEADERS)
        assert odpowiedz.json()["dalej"] == ""


@pytest.mark.parametrize("adres", ADRESY_ODRZUCONE)
def test_stan_sesji_odrzuca_obcy_adres_powrotu(client: TestClient, adres: str) -> None:
    assert client.get("/api/account/session", params={"next": adres}).json() == {"konto": None, "dalej": ""}


def test_stan_sesji_zwraca_dozwolony_adres_powrotu(client: TestClient) -> None:
    odpowiedz = client.get("/api/account/session", params={"next": "/account"})
    assert odpowiedz.json() == {"konto": None, "dalej": "/account"}


APLIKACJA = "https://app.danaco-nexus.pl"


@pytest.fixture
def klient_z_aplikacja(settings: Settings) -> Iterator[TestClient]:
    ustawienia = settings.model_copy(update={"powrot_dozwolone": [APLIKACJA, "http://127.0.0.1:5173"]})
    with TestClient(create_app(ustawienia, dzienniki=False)) as test_client:
        yield test_client


@pytest.mark.parametrize(
    ("adres", "dozwolony"),
    [
        (f"{APLIKACJA}/platnosci?plan=pro", True),
        (APLIKACJA, True),
        ("HTTPS://APP.danaco-nexus.pl/", True),
        ("http://127.0.0.1:5173/plan", True),
        ("http://app.danaco-nexus.pl/", False),
        (f"{APLIKACJA}:8443/", False),
        ("https://app.danaco-nexus.pl.obcy.example/", False),
        ("https://obcy.example/", False),
        ("https://uzytkownik@app.danaco-nexus.pl/", False),
        ("https://app.danaco-nexus.pl:x/", False),
        ("javascript://app.danaco-nexus.pl/%0aalert(1)", False),
        ("https:///app.danaco-nexus.pl", False),
        ("//app.danaco-nexus.pl/", False),
    ],
)
def test_adres_powrotu_do_aplikacji_z_listy(
    klient_z_aplikacja: TestClient, adres: str, dozwolony: bool
) -> None:
    dalej = klient_z_aplikacja.get("/api/account/session", params={"next": adres}).json()["dalej"]
    assert dalej == (adres if dozwolony else "")


def test_rejestracja_i_logowanie_wracaja_do_aplikacji(
    klient_z_aplikacja: TestClient, client: TestClient
) -> None:
    cel = f"{APLIKACJA}/platnosci"
    assert zarejestruj(klient_z_aplikacja, next=cel)["dalej"] == cel
    dane = {"email": "klient@example.com", "password": HASLO_KLIENTA, "next": cel}
    assert klient_z_aplikacja.post("/api/account/login", json=dane, headers=HEADERS).json()["dalej"] == cel
    # Bez wpisu na liście pełny adres aplikacji nie przechodzi.
    assert client.get("/api/account/session", params={"next": cel}).json()["dalej"] == ""


@pytest.mark.parametrize(
    "wpis",
    ["https://app.danaco-nexus.pl/sciezka", "ftp://app.danaco-nexus.pl", "http://app.danaco-nexus.pl", "*"],
)
def test_lista_powrotu_przyjmuje_tylko_poczatki_adresow(settings: Settings, wpis: str) -> None:
    with pytest.raises(ValueError, match="DANACO_NEXUS_1_HOME_RETURN_ALLOWED"):
        Settings(**{**settings.model_dump(), "powrot_dozwolone": [wpis]})


def test_lista_powrotu_porzadkuje_zapis(settings: Settings) -> None:
    ustawienia = Settings(**{**settings.model_dump(), "powrot_dozwolone": [" HTTPS://App.Danaco-Nexus.pl/ "]})
    assert ustawienia.powrot_dozwolone == [APLIKACJA]


def test_zmiany_stanu_wymagaja_naglowka_aplikacji(client: TestClient) -> None:
    dane = {"email": "klient@example.com", "password": HASLO_KLIENTA}
    assert client.post("/api/account/registration", json=dane).status_code == 403
    zarejestruj(client)
    assert client.post("/api/account/login", json=dane).status_code == 403
    assert client.patch("/api/account/profile", json={"name": "X"}).status_code == 403
    assert client.post("/api/account/logout").status_code == 403
    assert client.get("/api/account/me").status_code == 200


def test_rejestracja_odrzuca_zajety_adres_zly_adres_i_krotkie_haslo(client: TestClient) -> None:
    zarejestruj(client)
    for dane in (
        {"email": "klient@example.com", "password": HASLO_KLIENTA},
        {"email": "inny@example.com", "password": "krotkie"},
        {"email": "bez-malpy.example.com", "password": HASLO_KLIENTA},
    ):
        assert (
            client.post(
                "/api/account/registration", json={**dane, "zgoda": True}, headers=HEADERS
            ).status_code
            == 422
        ), dane


def test_rejestracje_mozna_wylaczyc(settings: Settings) -> None:
    ustawienia = settings.model_copy(update={"registration_open": False})
    with TestClient(create_app(ustawienia, dzienniki=False)) as wylaczona:
        odpowiedz = wylaczona.post(
            "/api/account/registration",
            json={"email": "klient@example.com", "password": HASLO_KLIENTA, "zgoda": True},
            headers=HEADERS,
        )
        assert odpowiedz.status_code == 403
        assert wylaczona.get("/api/account/state").json()["registration_open"] is False


def test_logowanie_ma_ograniczone_tempo(client: TestClient) -> None:
    zarejestruj(client)
    zle = {"email": "klient@example.com", "password": "zle-haslo-2026"}
    kody = [client.post("/api/account/login", json=zle, headers=HEADERS).status_code for _ in range(4)]
    assert kody == [401, 401, 401, 429]


def test_limit_na_login_z_wielu_adresow(settings: Settings) -> None:
    ustawienia = settings.model_copy(
        update={"login_attempts_per_15_min": 50, "login_attempts_per_account_15_min": 2}
    )
    zle = {"email": "klient@example.com", "password": "zle-haslo-2026"}
    with TestClient(create_app(ustawienia, dzienniki=False), client=("127.0.0.1", 9000)) as za_proxy:
        kody = [
            za_proxy.post(
                "/api/account/login", json=zle, headers=HEADERS | {"X-Forwarded-For": f"203.0.113.{numer}"}
            ).status_code
            for numer in range(3)
        ]
        inny_login = za_proxy.post(
            "/api/account/login", json=zle | {"email": "inny@example.com"}, headers=HEADERS
        ).status_code
    assert kody == [401, 401, 429] and inny_login == 401


def test_udane_logowanie_nie_zeruje_limitu_adresu(settings: Settings) -> None:
    """Logowanie na własne konto między próbami na cudze nie przywraca prób z tego adresu."""
    ustawienia = settings.model_copy(
        update={"login_attempts_per_15_min": 3, "login_attempts_per_account_15_min": 50}
    )
    with TestClient(create_app(ustawienia, dzienniki=False)) as klient:
        zarejestruj(klient)
        wlasne = {"email": "klient@example.com", "password": HASLO_KLIENTA}
        cudze = {"email": "ofiara@example.com", "password": "zgadywane-haslo-2026"}
        kody = []
        for dane in (cudze, cudze, wlasne, cudze, cudze):
            kody.append(klient.post("/api/account/login", json=dane, headers=HEADERS).status_code)
    assert kody == [401, 401, 200, 401, 429]


def test_naglowek_przekierowania_nie_obchodzi_limitu(client: TestClient) -> None:
    """Klient spoza proxy nie zmienia klucza licznika nagłówkiem ``X-Forwarded-For``."""
    zarejestruj(client)
    zle = {"email": "klient@example.com", "password": "zle-haslo-2026"}
    kody = []
    for numer in range(4):
        naglowki = HEADERS | {"X-Forwarded-For": f"203.0.113.{numer}"}
        kody.append(client.post("/api/account/login", json=zle, headers=naglowki).status_code)
    assert kody == [401, 401, 401, 429]


def test_za_proxy_liczy_sie_ostatni_wpis_przekierowania(settings: Settings) -> None:
    dane = {"email": "nieznany@example.com", "password": "zle-haslo-2026"}
    with TestClient(create_app(settings, dzienniki=False), client=("127.0.0.1", 9000)) as lokalny:
        rozni = [
            lokalny.post(
                "/api/account/login",
                json=dane,
                headers=HEADERS | {"X-Forwarded-For": f"203.0.113.7, 198.51.100.{numer}"},
            ).status_code
            for numer in range(3)
        ]
        assert rozni == [401, 401, 401]
        ten_sam = [
            lokalny.post(
                "/api/account/login",
                json=dane,
                headers=HEADERS | {"X-Forwarded-For": f"203.0.113.{numer}, 198.51.100.9"},
            ).status_code
            for numer in range(4)
        ]
        assert ten_sam == [401, 401, 401, 429]


def test_siec_prywatna_nie_jest_zaufanym_proxy(settings: Settings) -> None:
    dane = {"email": "nieznany@example.com", "password": "zle-haslo-2026"}
    with TestClient(create_app(settings, dzienniki=False), client=("10.0.0.5", 9000)) as z_sieci:
        kody = [
            z_sieci.post(
                "/api/account/login",
                json=dane,
                headers=HEADERS | {"X-Forwarded-For": f"198.51.100.{numer}"},
            ).status_code
            for numer in range(4)
        ]
    assert kody == [401, 401, 401, 429]


def test_zmiana_hasla_konczy_sesje(client: TestClient) -> None:
    zarejestruj(client)
    zla = client.post(
        "/api/account/password",
        json={"current_password": "nie-to-haslo", "new_password": "nowe-haslo-portalu"},
        headers=HEADERS,
    )
    assert zla.status_code == 401
    zmiana = client.post(
        "/api/account/password",
        json={
            "current_password": HASLO_KLIENTA,
            "new_password": "nowe-haslo-portalu",
            "wyloguj_wszedzie": True,
        },
        headers=HEADERS,
    )
    assert zmiana.status_code == 200
    assert client.get("/api/account/me").status_code == 401
    ponowne = client.post(
        "/api/account/login",
        json={"email": "klient@example.com", "password": "nowe-haslo-portalu"},
        headers=HEADERS,
    )
    assert ponowne.status_code == 200


def test_zmiana_hasla_bez_wylogowania_zostawia_sesje(client: TestClient, settings: Settings) -> None:
    zarejestruj(client)
    drugie = TestClient(client.app)
    drugie.post(
        "/api/account/login",
        json={"email": "klient@example.com", "password": HASLO_KLIENTA},
        headers=HEADERS,
    )
    zmiana = client.post(
        "/api/account/password",
        json={"current_password": HASLO_KLIENTA, "new_password": "nowe-haslo-portalu"},
        headers=HEADERS,
    )
    assert zmiana.status_code == 200
    assert client.get("/api/account/me").status_code == 200
    assert drugie.get("/api/account/me").status_code == 200
    assert liczba_sesji(settings) == 2


def test_zmiana_hasla_ma_ograniczone_tempo(client: TestClient) -> None:
    zarejestruj(client)
    zle = {"current_password": "nie-to-haslo", "new_password": "nowe-haslo-portalu"}
    kody = [client.post("/api/account/password", json=zle, headers=HEADERS).status_code for _ in range(4)]
    assert kody == [401, 401, 401, 429]


def test_zmiana_hasla_kasuje_ciasteczko_sesji(client: TestClient, settings: Settings) -> None:
    zarejestruj(client)
    assert client.cookies.get(settings.cookie_name)
    zmiana = client.post(
        "/api/account/password",
        json={
            "current_password": HASLO_KLIENTA,
            "new_password": "nowe-haslo-portalu",
            "wyloguj_wszedzie": True,
        },
        headers=HEADERS,
    )
    assert zmiana.status_code == 200
    assert settings.cookie_name in zmiana.headers.get("set-cookie", "")
    assert client.cookies.get(settings.cookie_name) is None


def test_nowe_haslo_musi_sie_roznic_od_obecnego(client: TestClient) -> None:
    zarejestruj(client)
    odpowiedz = client.post(
        "/api/account/password",
        json={"current_password": HASLO_KLIENTA, "new_password": HASLO_KLIENTA},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 422
    assert "różnić od obecnego" in odpowiedz.json()["detail"]
    assert client.get("/api/account/me").status_code == 200


def test_haslo_nie_moze_powtarzac_adresu(client: TestClient) -> None:
    odpowiedz = client.post(
        "/api/account/registration",
        json={"email": "dlugi.adres@example.com", "password": "dlugi.adres@example.com", "zgoda": True},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 422
    assert "adresu e-mail" in odpowiedz.json()["detail"]


def test_komunikaty_bledow_mowia_co_zrobic(client: TestClient) -> None:
    zarejestruj(client)
    zajety = client.post(
        "/api/account/registration",
        json={"email": "klient@example.com", "password": HASLO_KLIENTA, "zgoda": True},
        headers=HEADERS,
    )
    assert "Zaloguj się albo odzyskaj hasło" in zajety.json()["detail"]
    krotkie = client.post(
        "/api/account/registration",
        json={"email": "inny@example.com", "password": "krotkie", "zgoda": True},
        headers=HEADERS,
    )
    assert "co najmniej 12" in krotkie.json()["detail"]
    client.post("/api/account/logout", headers=HEADERS)
    zle = client.post(
        "/api/account/login",
        json={"email": "klient@example.com", "password": "zle-haslo-2026"},
        headers=HEADERS,
    )
    assert "ustaw nowe hasło" in zle.json()["detail"]
    assert "Zaloguj się" in client.get("/api/account/me").json()["detail"]


def test_sesja_gasnie_po_bezczynnosci(client: TestClient, settings: Settings) -> None:
    zarejestruj(client)
    assert client.get("/api/account/me").status_code == 200
    postarz_sesje(settings, konta.BEZCZYNNOSC.days + 1)
    odpowiedz = client.get("/api/account/me")
    assert odpowiedz.status_code == 401
    assert "Sesja wygasła" in odpowiedz.json()["detail"]
    assert client.get("/api/account/session").json() == {"konto": None}
    assert liczba_sesji(settings) == 1
    zalogowanie = client.post(
        "/api/account/login",
        json={"email": "klient@example.com", "password": HASLO_KLIENTA},
        headers=HEADERS,
    )
    assert zalogowanie.status_code == 200
    assert liczba_sesji(settings) == 1
    assert client.get("/api/account/me").status_code == 200


def test_stan_sesji_nie_jest_bledem_dla_goscia(client: TestClient) -> None:
    odpowiedz = client.get("/api/account/session")
    assert odpowiedz.status_code == 200 and odpowiedz.json() == {"konto": None}
    assert client.get("/api/account/me").status_code == 401
    zarejestruj(client)
    assert client.get("/api/account/session").json()["konto"]["email"] == "klient@example.com"


def test_ciasteczko_innej_nazwy_nie_jest_sesja(client: TestClient, settings: Settings) -> None:
    zarejestruj(client)
    token = client.cookies.get(settings.cookie_name)
    client.cookies.clear()
    client.cookies.set("nexus_portal", token)
    assert client.get("/api/account/me").status_code == 401


def test_urzadzenia_wymagaja_sesji(client: TestClient) -> None:
    assert client.get("/api/account/devices").status_code == 401
    zarejestruj(client)
    assert client.get("/api/account/devices").json() == []
    nieznane = "00000000-0000-0000-0000-000000000001"
    assert client.delete(f"/api/account/devices/{nieznane}", headers=HEADERS).status_code == 404
    assert client.delete(f"/api/account/devices/{nieznane}").status_code == 403


async def _baza_z_kontem(settings: Settings) -> tuple[Database, uuid.UUID]:
    database = Database(settings.database_url)
    await database.create_schema()
    async with database.session() as session:
        user = await konta.utworz_konto(session, "Klient@Example.com", HASLO_KLIENTA, " Jan ", " Firma ")
        assert (user.email, user.name, user.company) == ("klient@example.com", "Jan", "Firma")
        return database, user.id


async def test_odzyskiwanie_hasla_tokenem_jednorazowym(settings: Settings) -> None:
    database, konto_id = await _baza_z_kontem(settings)
    async with database.session() as session:
        user = await session.get(PortalUser, konto_id)
        stary = await konta.token_odzyskiwania(session, user, 30)
        token = await konta.token_odzyskiwania(session, user, 30)
    async with database.session() as session:
        with pytest.raises(konta.BladKonta, match="wygasł albo został już użyty"):
            await konta.konto_z_tokenu(session, stary)
    async with database.session() as session:
        user = await konta.konto_z_tokenu(session, token)
        await konta.ustaw_haslo(session, user, "nowe-haslo-po-odzyskaniu", wyloguj_wszedzie=True)
    async with database.session() as session:
        with pytest.raises(konta.BladKonta):
            await konta.konto_z_tokenu(session, token)
        user = await session.get(PortalUser, konto_id)
        assert konta.haslo_zgodne(user, "nowe-haslo-po-odzyskaniu")
        assert not konta.haslo_zgodne(user, HASLO_KLIENTA) and not konta.haslo_zgodne(None, HASLO_KLIENTA)
    await database.close()


async def test_przeterminowany_token_odzyskiwania_i_konto_nieaktywne(settings: Settings) -> None:
    database, konto_id = await _baza_z_kontem(settings)
    async with database.session() as session:
        user = await session.get(PortalUser, konto_id)
        przeterminowany = await konta.token_odzyskiwania(session, user, -1)
    async with database.session() as session:
        with pytest.raises(konta.BladKonta, match="wygasł"):
            await konta.konto_z_tokenu(session, przeterminowany)
        user = await session.get(PortalUser, konto_id)
        token = await konta.token_odzyskiwania(session, user, 30)
        user.active = False
    async with database.session() as session:
        with pytest.raises(konta.BladKonta, match="nieaktywne"):
            await konta.konto_z_tokenu(session, token)
    await database.close()


async def test_potwierdzenie_adresu_dziala_raz(settings: Settings) -> None:
    database, konto_id = await _baza_z_kontem(settings)
    async with database.session() as session:
        user = await session.get(PortalUser, konto_id)
        token = await konta.token_potwierdzenia(session, user)
    async with database.session() as session:
        user = await konta.potwierdz_adres(session, token)
        assert user.email_confirmed_at is not None and konta.profil(user)["email_confirmed"] is True
    async with database.session() as session:
        with pytest.raises(konta.BladKonta, match="wygasł albo został już użyty"):
            await konta.potwierdz_adres(session, token)
    await database.close()


async def test_usuniecie_konta_kasuje_sesje_i_tokeny(settings: Settings) -> None:
    database, konto_id = await _baza_z_kontem(settings)
    async with database.session() as session:
        user = await session.get(PortalUser, konto_id)
        session.add(
            PortalSession(token_hash="a" * 64, user_id=konto_id, expires_at=utcnow() - timedelta(days=1))
        )
        await konta.token_odzyskiwania(session, user, 30)
        await konta.token_potwierdzenia(session, user)
    async with database.session() as session:
        await konta.usun_wygasle(session)
        assert await session.scalar(select(func.count()).select_from(PortalSession)) == 0
    from nexus_accounts.oidc import service as oidc
    from nexus_home.models.oidc import OidcKod, OidcUrzadzenie

    async with database.session() as session:
        session.add(
            OidcKod(
                kod_hash="b" * 64,
                klient="nexus",
                owner_id=konto_id,
                redirect_uri="https://danaco-nexus.test/powrot",
                zakres="openid",
                nonce="n",
                wyzwanie="w",
                auth_time=utcnow(),
                wygasa_at=utcnow() - timedelta(days=2),
            )
        )
    async with database.session() as session:
        # Logowanie sprząta też przeterminowane dane OIDC.
        await konta.usun_wygasle(session)
        assert await session.get(OidcKod, "b" * 64) is None
    await oidc.wydaj_kod(
        database,
        klient="nexus",
        owner=konto_id,
        redirect_uri="https://danaco-nexus.test/powrot",
        zakres="openid",
        nonce="n",
        wyzwanie="w",
        auth_time=utcnow(),
    )
    async with database.session() as session:
        session.add(OidcUrzadzenie(owner_id=konto_id, klient="nexus", nazwa="Laptop"))
    async with database.session() as session:
        await konta.usun_konto(session, await session.get(PortalUser, konto_id))
    async with database.session() as session:
        assert await session.get(PortalUser, konto_id) is None
        assert await konta.znajdz_konto(session, "klient@example.com") is None
        # Umowa kont: usunięcie konta usuwa też jego dane logowania w aplikacjach (OIDC).
        for model in (PortalPasswordReset, PortalEmailConfirmation, OidcKod, OidcUrzadzenie):
            assert await session.scalar(select(func.count()).select_from(model)) == 0
    await database.close()


def test_najdluzszy_dopuszczalny_adres(client: TestClient) -> None:
    lokalna = "a" * 64
    domena = "d" * (320 - len(lokalna) - 1 - 3) + ".pl"
    assert len(f"{lokalna}@{domena}") == 320
    assert zarejestruj(client, email=f"{lokalna}@{domena}")["email"] == f"{lokalna}@{domena}"
    za_dlugi = {"email": f"{lokalna}@d{domena}", "password": HASLO_KLIENTA, "zgoda": True}
    assert client.post("/api/account/registration", json=za_dlugi, headers=HEADERS).status_code == 422
    with pytest.raises(konta.BladKonta, match="poprawny adres"):
        konta.sprawdz_adres_poczty(f"{lokalna}@d{domena}")


def test_sesja_zapisuje_adres_klienta_najwyzej_64_znaki(settings: Settings) -> None:
    with TestClient(create_app(settings, dzienniki=False), client=("h" * 70, 9000)) as klient:
        zarejestruj(klient)

    async def adresy() -> list[str]:
        database = Database(settings.database_url)
        async with database.session() as session:
            wynik = list((await session.scalars(select(PortalSession.ip_address))).all())
        await database.close()
        return wynik

    assert asyncio.run(adresy()) == ["h" * 64]


def test_domena_ciasteczka_przy_logowaniu_i_wylogowaniu(settings: Settings) -> None:
    for domena in ("", "danaco-nexus.pl"):
        ustawienia = settings.model_copy(update={"cookie_domain": domena})
        with TestClient(create_app(ustawienia, dzienniki=False)) as klient:
            zarejestruj(klient, email=f"klient-{len(domena)}@example.com")
            naglowek = klient.post("/api/account/logout", headers=HEADERS).headers["set-cookie"]
        assert ("Domain=danaco-nexus.pl" in naglowek) is bool(domena)
        assert ("Domain=" in naglowek) is bool(domena)


@pytest.mark.parametrize(
    ("adres", "dozwolony"),
    [
        ("/a b", True),
        ("/a\u0080b", True),
        ("/a\x1fb", False),
        ("/a\x7fb", False),
        ("/" + "a" * 499, True),
    ],
)
def test_adres_powrotu_granice_znakow_i_dlugosci(client: TestClient, adres: str, dozwolony: bool) -> None:
    dalej = client.get("/api/account/session", params={"next": adres}).json()["dalej"]
    assert dalej == (adres if dozwolony else "")


def test_logowanie_odrzuca_zbyt_dlugi_adres_powrotu(client: TestClient) -> None:
    zarejestruj(client)
    dane = {"email": "klient@example.com", "password": HASLO_KLIENTA}
    za_dlugi = client.post("/api/account/login", json={**dane, "next": "/" + "a" * 500}, headers=HEADERS)
    assert za_dlugi.status_code == 422
    najdluzszy = client.post("/api/account/login", json={**dane, "next": "/" + "a" * 499}, headers=HEADERS)
    assert najdluzszy.status_code == 200 and najdluzszy.json()["dalej"] == "/" + "a" * 499


def test_haslo_ze_slabszymi_parametrami_jest_przeliczane_przy_udanym_sprawdzeniu() -> None:
    from argon2 import PasswordHasher

    slaby = PasswordHasher(time_cost=1, memory_cost=8192, parallelism=1).hash("stare-haslo-konta")
    user = PortalUser(email="a@example.com", password_hash=slaby)
    assert not konta.haslo_zgodne(user, "inne-haslo-konta") and user.password_hash == slaby
    assert konta.haslo_zgodne(user, "stare-haslo-konta")
    assert user.password_hash != slaby and konta.haslo_zgodne(user, "stare-haslo-konta")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
