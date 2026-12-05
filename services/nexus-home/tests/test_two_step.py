# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_two_step.py
# Responsibility:   Implements test_two_step.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Drugi składnik logowania: aplikacja uwierzytelniająca (TOTP), kody zapasowe, klucze dostępu (WebAuthn),
trwałe limity prób, captcha Turnstile oraz ``prompt=login``, ``max_age``, ``acr`` i ``amr`` w OIDC."""

from __future__ import annotations

import asyncio
import base64
import hashlib
import json
import secrets
from collections.abc import Iterator
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, unquote, urlsplit

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient
from sqlalchemy import func, select, update

from nexus_accounts import admin as administracja_kont
from nexus_accounts.two_factor import cbor, totp
from nexus_accounts.two_factor import secret as sekret
from nexus_home.api.app import create_app
from nexus_home.config import Settings
from nexus_home.db import Database
from nexus_home.models.accounts import PortalSession
from nexus_home.models.login_two_step import PortalKluczDostepu, PortalKodZapasowy, PortalTotp

WYSTAWCA = "https://test.danaco-nexus.pl"
RP_ID = "test.danaco-nexus.pl"
HASLO = "klient-portalu-2026"
EMAIL = "klient@example.com"
HEADERS = {"X-Nexus-Request": "1"}
DESKTOP = "nexus-one-desktop"
POWROT = f"{WYSTAWCA}/oauth/nexus-one/callback"
MFA = "https://refeds.org/profile/mfa"
SFA = "https://refeds.org/profile/sfa"


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    plik_klucza = tmp_path / "mfa-klucz"
    sekret.utworz_klucz(plik_klucza)
    return Settings(
        data_dir=tmp_path / "data",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'konta.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url=WYSTAWCA,
        mfa_klucz_plik=plik_klucza,
        login_attempts_per_15_min=3,
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings, dzienniki=False), base_url=WYSTAWCA) as test_client:
        yield test_client


def zarejestruj(client: TestClient, email: str = EMAIL) -> None:
    odpowiedz = client.post(
        "/api/konto/rejestracja",
        json={"email": email, "password": HASLO, "name": "Jan Kowalski", "zgoda": True},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 201, odpowiedz.text


def kod_z_aplikacji(sekret_tekst: str, przesuniecie: int = 0) -> str:
    return totp.kod("".join(sekret_tekst.split()), totp.krok() + przesuniecie)


def wlacz_totp(client: TestClient) -> tuple[str, list[str]]:
    start = client.post("/api/konto/mfa/totp/start", json={"password": HASLO}, headers=HEADERS)
    assert start.status_code == 200, start.text
    tajny = start.json()["sekret"]
    potwierdzenie = client.post(
        "/api/konto/mfa/totp/potwierdz", json={"kod": kod_z_aplikacji(tajny)}, headers=HEADERS
    )
    assert potwierdzenie.status_code == 200, potwierdzenie.text
    return tajny, potwierdzenie.json()["kody_zapasowe"]


def zaloguj_haslem(client: TestClient, email: str = EMAIL) -> Any:
    return client.post("/api/konto/logowanie", json={"email": email, "password": HASLO}, headers=HEADERS)


def policz(settings: Settings, model: type, *warunki: Any) -> int:
    async def zapytanie() -> int:
        database = Database(settings.database_url)
        async with database.session() as session:
            wynik = await session.scalar(select(func.count()).select_from(model).where(*warunki))
        await database.close()
        return int(wynik or 0)

    return asyncio.run(zapytanie())


# --- TOTP ---------------------------------------------------------------------------------------------------


def test_kody_totp_zgodne_z_wektorami_rfc_6238() -> None:
    tajny = base64.b32encode(b"12345678901234567890").decode()
    assert totp.kod(tajny, 59 // 30) == "287082"
    assert totp.kod(tajny, 1111111109 // 30) == "081804"
    assert totp.kod(tajny, 20000000000 // 30) == "353130"


def test_kod_totp_nie_przechodzi_dwa_razy_i_ma_okno_jednego_kroku() -> None:
    tajny = totp.nowy_sekret()
    teraz = 1_800_000_000.0
    krok = totp.krok(teraz)
    assert totp.sprawdz(tajny, totp.kod(tajny, krok), 0, teraz) == krok
    assert totp.sprawdz(tajny, totp.kod(tajny, krok), krok, teraz) is None
    assert totp.sprawdz(tajny, totp.kod(tajny, krok - 1), 0, teraz) == krok - 1
    assert totp.sprawdz(tajny, totp.kod(tajny, krok + 2), 0, teraz) is None
    assert totp.sprawdz(tajny, "12345", 0, teraz) is None and totp.sprawdz(tajny, "abcdef", 0, teraz) is None


def test_sekret_w_bazie_jest_zaszyfrowany(client: TestClient, settings: Settings) -> None:
    zarejestruj(client)
    tajny, _ = wlacz_totp(client)

    async def odczytaj() -> str:
        database = Database(settings.database_url)
        async with database.session() as session:
            wpis = (await session.scalars(select(PortalTotp))).one()
        await database.close()
        return wpis.sekret_szyfrogram

    szyfrogram = asyncio.run(odczytaj())
    assert "".join(tajny.split()) not in szyfrogram and szyfrogram.startswith("v1.")


def test_wlaczenie_wymaga_hasla_i_poprawnego_kodu(client: TestClient) -> None:
    zarejestruj(client)
    assert (
        client.post(
            "/api/konto/mfa/totp/start", json={"password": "zle-haslo-2026"}, headers=HEADERS
        ).status_code
        == 401
    )
    start = client.post("/api/konto/mfa/totp/start", json={"password": HASLO}, headers=HEADERS)
    assert start.status_code == 200 and start.json()["uri"].startswith("otpauth://totp/")
    zly = client.post("/api/konto/mfa/totp/potwierdz", json={"kod": "000000"}, headers=HEADERS)
    assert zly.status_code == 422
    assert client.get("/api/konto/mfa").json()["totp_wlaczone"] is False
    dobry = client.post(
        "/api/konto/mfa/totp/potwierdz",
        json={"kod": kod_z_aplikacji(start.json()["sekret"])},
        headers=HEADERS,
    )
    assert dobry.status_code == 200 and len(dobry.json()["kody_zapasowe"]) == 10
    stan = client.get("/api/konto/mfa").json()
    assert stan["totp_wlaczone"] is True and stan["kodow_zapasowych"] == 10


def test_bez_klucza_szyfrujacego_wlaczenie_jest_niedostepne(tmp_path: Path) -> None:
    ustawienia = Settings(
        data_dir=tmp_path / "data",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'konta.db').as_posix()}",
        cookie_secure=False,
        public_url=WYSTAWCA,
        mfa_klucz_plik=tmp_path / "nie-ma-klucza",
    )
    with TestClient(create_app(ustawienia, dzienniki=False), base_url=WYSTAWCA) as klient:
        zarejestruj(klient)
        assert klient.get("/api/konto/mfa").json()["totp_dostepne"] is False
        odpowiedz = klient.post("/api/konto/mfa/totp/start", json={"password": HASLO}, headers=HEADERS)
        assert odpowiedz.status_code == 503


def test_logowanie_z_kodem_z_aplikacji(client: TestClient, settings: Settings) -> None:
    zarejestruj(client)
    tajny, _ = wlacz_totp(client)
    client.post("/api/konto/wylogowanie", headers=HEADERS)
    krok = zaloguj_haslem(client)
    assert krok.status_code == 200 and krok.json()["mfa"] is True
    assert "kod" in krok.json()["metody"] and "klucz_dostepu" not in krok.json()["metody"]
    assert settings.cookie_name not in client.cookies and client.get("/api/konto/ja").status_code == 401
    wyzwanie = krok.json()["wyzwanie"]
    zly = client.post(
        "/api/konto/logowanie/mfa", json={"wyzwanie": wyzwanie, "kod": "000000"}, headers=HEADERS
    )
    assert zly.status_code == 401
    # Kod bieżącego kroku zużyło potwierdzenie włączenia, więc logowanie używa kodu następnego kroku.
    kod = kod_z_aplikacji(tajny, 1)
    dobry = client.post("/api/konto/logowanie/mfa", json={"wyzwanie": wyzwanie, "kod": kod}, headers=HEADERS)
    assert dobry.status_code == 200 and dobry.json()["email"] == EMAIL
    assert client.get("/api/konto/ja").status_code == 200
    # Ten sam kod nie zadziała drugi raz (ochrona przed ponownym użyciem).
    client.post("/api/konto/wylogowanie", headers=HEADERS)
    drugi = zaloguj_haslem(client).json()["wyzwanie"]
    ponowny = client.post("/api/konto/logowanie/mfa", json={"wyzwanie": drugi, "kod": kod}, headers=HEADERS)
    assert ponowny.status_code == 401


def test_kod_zapasowy_dziala_raz(client: TestClient) -> None:
    zarejestruj(client)
    _, kody = wlacz_totp(client)
    client.post("/api/konto/wylogowanie", headers=HEADERS)
    pierwszy = client.post(
        "/api/konto/logowanie/mfa",
        json={"wyzwanie": zaloguj_haslem(client).json()["wyzwanie"], "kod": kody[0].upper()},
        headers=HEADERS,
    )
    assert pierwszy.status_code == 200
    assert client.get("/api/konto/mfa").json()["kodow_zapasowych"] == 9
    client.post("/api/konto/wylogowanie", headers=HEADERS)
    ponowny = client.post(
        "/api/konto/logowanie/mfa",
        json={"wyzwanie": zaloguj_haslem(client).json()["wyzwanie"], "kod": kody[0]},
        headers=HEADERS,
    )
    assert ponowny.status_code == 401


def test_wyzwanie_przepada_po_pieciu_blednych_kodach(settings: Settings) -> None:
    luzny = settings.model_copy(update={"login_attempts_per_15_min": 50})
    with TestClient(create_app(luzny, dzienniki=False), base_url=WYSTAWCA) as klient:
        zarejestruj(klient)
        wlacz_totp(klient)
        klient.post("/api/konto/wylogowanie", headers=HEADERS)
        wyzwanie = zaloguj_haslem(klient).json()["wyzwanie"]
        kody = [
            klient.post(
                "/api/konto/logowanie/mfa",
                json={"wyzwanie": wyzwanie, "kod": f"00000{numer}"},
                headers=HEADERS,
            ).status_code
            for numer in range(6)
        ]
        assert kody == [401] * 6
        assert (
            "Zaloguj się jeszcze raz"
            in klient.post(
                "/api/konto/logowanie/mfa", json={"wyzwanie": wyzwanie, "kod": "000000"}, headers=HEADERS
            ).json()["detail"]
        )


def test_nowe_kody_zapasowe_uniewazniaja_poprzednie(client: TestClient, settings: Settings) -> None:
    zarejestruj(client)
    tajny, stare = wlacz_totp(client)
    odpowiedz = client.post(
        "/api/konto/mfa/kody-zapasowe", json={"password": HASLO, "kod": stare[0]}, headers=HEADERS
    )
    assert odpowiedz.status_code == 200
    nowe = odpowiedz.json()["kody_zapasowe"]
    assert len(nowe) == 10 and not set(nowe) & set(stare)
    assert policz(settings, PortalKodZapasowy, PortalKodZapasowy.uzyty_at.is_(None)) == 10
    client.post("/api/konto/wylogowanie", headers=HEADERS)
    stary = client.post(
        "/api/konto/logowanie/mfa",
        json={"wyzwanie": zaloguj_haslem(client).json()["wyzwanie"], "kod": stare[1]},
        headers=HEADERS,
    )
    assert stary.status_code == 401


def test_wylaczenie_wymaga_hasla_i_kodu(client: TestClient) -> None:
    zarejestruj(client)
    tajny, kody = wlacz_totp(client)
    assert (
        client.post(
            "/api/konto/mfa/wylacz", json={"password": "zle-haslo-2026", "kod": kody[0]}, headers=HEADERS
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/konto/mfa/wylacz", json={"password": HASLO, "kod": "000000"}, headers=HEADERS
        ).status_code
        == 401
    )
    assert (
        client.post(
            "/api/konto/mfa/wylacz", json={"password": HASLO, "kod": kody[0]}, headers=HEADERS
        ).status_code
        == 200
    )
    assert client.get("/api/konto/mfa").json()["totp_wlaczone"] is False
    client.post("/api/konto/wylogowanie", headers=HEADERS)
    assert "mfa" not in zaloguj_haslem(client).json()


def test_administrator_zdejmuje_drugi_skladnik(client: TestClient, settings: Settings) -> None:
    zarejestruj(client)
    wlacz_totp(client)

    async def zdejmij() -> str:
        database = Database(settings.database_url)
        try:
            return await administracja_kont.wylacz_drugi_skladnik(database, EMAIL, "utrata telefonu")
        finally:
            await database.close()

    assert "Drugi składnik wyłączony" in asyncio.run(zdejmij())
    assert policz(settings, PortalTotp) == 0 and policz(settings, PortalKodZapasowy) == 0
    assert client.get("/api/konto/ja").status_code == 401
    assert "mfa" not in zaloguj_haslem(client).json()
    with pytest.raises(administracja_kont.BladAdministracji):
        asyncio.run(zdejmij())


# --- Trwałe limity prób -------------------------------------------------------------------------------------


def test_limit_prob_logowania_przezywa_restart_aplikacji(settings: Settings) -> None:
    zle = {"email": EMAIL, "password": "zle-haslo-2026"}
    with TestClient(create_app(settings, dzienniki=False), base_url=WYSTAWCA) as pierwszy:
        zarejestruj(pierwszy)
        kody = [
            pierwszy.post("/api/konto/logowanie", json=zle, headers=HEADERS).status_code for _ in range(3)
        ]
    assert kody == [401, 401, 401]
    with TestClient(create_app(settings, dzienniki=False), base_url=WYSTAWCA) as po_restarcie:
        assert po_restarcie.post("/api/konto/logowanie", json=zle, headers=HEADERS).status_code == 429


def test_limit_kodow_drugiego_skladnika_dziala_na_konto_mimo_nowych_wyzwan(settings: Settings) -> None:
    """Nowe hasło daje nowe wyzwanie, ale liczba błędnych kodów na konto jest wspólna."""
    ustawienia = settings.model_copy(
        update={"login_attempts_per_15_min": 50, "login_attempts_per_account_15_min": 4}
    )
    with TestClient(create_app(ustawienia, dzienniki=False), base_url=WYSTAWCA) as klient:
        zarejestruj(klient)
        wlacz_totp(klient)
        klient.post("/api/konto/wylogowanie", headers=HEADERS)
        kody = []
        for _ in range(6):
            wyzwanie = zaloguj_haslem(klient).json()["wyzwanie"]
            kody.append(
                klient.post(
                    "/api/konto/logowanie/mfa", json={"wyzwanie": wyzwanie, "kod": "000000"}, headers=HEADERS
                ).status_code
            )
        assert kody[:4] == [401] * 4 and kody[4:] == [429, 429]


# --- Captcha ------------------------------------------------------------------------------------------------


def test_captcha_wylaczona_bez_klucza_witryny(client: TestClient) -> None:
    assert client.get("/api/konto/stan").json()["captcha_klucz"] == ""
    zarejestruj(client)


def test_captcha_wymagana_po_ustawieniu_klucza(settings: Settings, tmp_path: Path) -> None:
    plik = tmp_path / "turnstile-sekret"
    plik.write_text("sekret-turnstile\n", encoding="utf-8")
    ustawienia = settings.model_copy(
        update={"turnstile_klucz_witryny": "klucz-witryny", "turnstile_sekret_plik": plik}
    )
    wywolania: list[dict[str, list[str]]] = []

    def odpowiedz(zadanie: httpx.Request) -> httpx.Response:
        dane = parse_qs(zadanie.content.decode())
        wywolania.append(dane)
        return httpx.Response(200, json={"success": dane["response"] == ["dobry-token"]})

    with TestClient(create_app(ustawienia, dzienniki=False), base_url=WYSTAWCA) as klient:
        klient.app.state.captcha_klient = httpx.AsyncClient(transport=httpx.MockTransport(odpowiedz))
        assert klient.get("/api/konto/stan").json()["captcha_klucz"] == "klucz-witryny"
        tresc = {"email": EMAIL, "password": HASLO, "zgoda": True}
        assert klient.post("/api/konto/rejestracja", json=tresc, headers=HEADERS).status_code == 422
        zly = klient.post("/api/konto/rejestracja", json=tresc | {"captcha": "zly-token"}, headers=HEADERS)
        assert zly.status_code == 422 and wywolania[-1]["secret"] == ["sekret-turnstile"]
        dobry = klient.post(
            "/api/konto/rejestracja", json=tresc | {"captcha": "dobry-token"}, headers=HEADERS
        )
        assert dobry.status_code == 201


def test_captcha_odrzuca_rejestracje_gdy_usluga_niedostepna(settings: Settings, tmp_path: Path) -> None:
    plik = tmp_path / "turnstile-sekret"
    plik.write_text("sekret-turnstile\n", encoding="utf-8")
    ustawienia = settings.model_copy(
        update={"turnstile_klucz_witryny": "klucz-witryny", "turnstile_sekret_plik": plik}
    )

    def awaria(_: httpx.Request) -> httpx.Response:
        return httpx.Response(500)

    with TestClient(create_app(ustawienia, dzienniki=False), base_url=WYSTAWCA) as klient:
        klient.app.state.captcha_klient = httpx.AsyncClient(transport=httpx.MockTransport(awaria))
        odpowiedz = klient.post(
            "/api/konto/rejestracja",
            json={"email": EMAIL, "password": HASLO, "zgoda": True, "captcha": "dobry-token"},
            headers=HEADERS,
        )
        assert odpowiedz.status_code == 422 and "chwilowo nie działa" in odpowiedz.json()["detail"]


# --- Klucze dostępu (WebAuthn) ------------------------------------------------------------------------------


def b64(dane: bytes) -> str:
    return base64.urlsafe_b64encode(dane).rstrip(b"=").decode()


def _glowa(typ: int, liczba: int) -> bytes:
    if liczba < 24:
        return bytes([typ << 5 | liczba])
    if liczba < 256:
        return bytes([typ << 5 | 24, liczba])
    return bytes([typ << 5 | 25]) + liczba.to_bytes(2, "big")


def zakoduj_cbor(wartosc: Any) -> bytes:
    if isinstance(wartosc, int):
        return _glowa(0, wartosc) if wartosc >= 0 else _glowa(1, -1 - wartosc)
    if isinstance(wartosc, bytes):
        return _glowa(2, len(wartosc)) + wartosc
    if isinstance(wartosc, str):
        surowe = wartosc.encode()
        return _glowa(3, len(surowe)) + surowe
    if isinstance(wartosc, dict):
        return _glowa(5, len(wartosc)) + b"".join(
            zakoduj_cbor(k) + zakoduj_cbor(v) for k, v in wartosc.items()
        )
    raise TypeError(wartosc)


class Uwierzytelniacz:
    """Programowy uwierzytelniacz WebAuthn: klucz ES256, weryfikacja użytkownika (UV) i licznik podpisów."""

    def __init__(self) -> None:
        self.klucz = ec.generate_private_key(ec.SECP256R1())
        self.identyfikator = secrets.token_bytes(32)
        self.licznik = 0

    def _cose(self) -> bytes:
        liczby = self.klucz.public_key().public_numbers()
        return zakoduj_cbor(
            {1: 2, 3: -7, -1: 1, -2: liczby.x.to_bytes(32, "big"), -3: liczby.y.to_bytes(32, "big")}
        )

    def rejestracja(self, opcje: dict[str, Any], origin: str = WYSTAWCA, flagi: int = 0x45) -> dict[str, str]:
        rp = hashlib.sha256(opcje["rp"]["id"].encode()).digest()
        dane = (
            rp
            + bytes([flagi])
            + (0).to_bytes(4, "big")
            + bytes(16)
            + len(self.identyfikator).to_bytes(2, "big")
            + self.identyfikator
            + self._cose()
        )
        klient = json.dumps(
            {"type": "webauthn.create", "challenge": opcje["challenge"], "origin": origin}
        ).encode()
        atestacja = zakoduj_cbor({"fmt": "none", "attStmt": {}, "authData": dane})
        return {"client_data_json": b64(klient), "attestation_object": b64(atestacja)}

    def asercja(
        self, opcje: dict[str, Any], origin: str = WYSTAWCA, licznik: int | None = None, flagi: int = 0x05
    ) -> dict[str, str]:
        self.licznik = self.licznik + 1 if licznik is None else licznik
        dane = (
            hashlib.sha256(opcje["rpId"].encode()).digest() + bytes([flagi]) + self.licznik.to_bytes(4, "big")
        )
        klient = json.dumps(
            {"type": "webauthn.get", "challenge": opcje["challenge"], "origin": origin}
        ).encode()
        podpis = self.klucz.sign(dane + hashlib.sha256(klient).digest(), ec.ECDSA(hashes.SHA256()))
        return {
            "id": b64(self.identyfikator),
            "client_data_json": b64(klient),
            "authenticator_data": b64(dane),
            "signature": b64(podpis),
            "user_handle": "",
        }


def dodaj_klucz(client: TestClient, uwierzytelniacz: Uwierzytelniacz, **zmiany: Any) -> Any:
    opcje = client.post("/api/konto/klucze-dostepu/opcje", json={"password": HASLO}, headers=HEADERS)
    assert opcje.status_code == 200, opcje.text
    odpowiedz = uwierzytelniacz.rejestracja(opcje.json()["opcje"], **zmiany)
    return client.post(
        "/api/konto/klucze-dostepu",
        json={"wyzwanie": opcje.json()["wyzwanie"], "nazwa": "Telefon", **odpowiedz},
        headers=HEADERS,
    )


def zaloguj_kluczem(client: TestClient, uwierzytelniacz: Uwierzytelniacz, **zmiany: Any) -> Any:
    opcje = client.post("/api/konto/logowanie/klucz/opcje", json={}, headers=HEADERS)
    assert opcje.status_code == 200, opcje.text
    assert opcje.json()["opcje"]["allowCredentials"] == []
    return client.post(
        "/api/konto/logowanie/klucz",
        json={
            "wyzwanie": opcje.json()["wyzwanie"],
            **uwierzytelniacz.asercja(opcje.json()["opcje"], **zmiany),
        },
        headers=HEADERS,
    )


def test_rejestracja_listowanie_i_usuniecie_klucza_dostepu(client: TestClient, settings: Settings) -> None:
    zarejestruj(client)
    uwierzytelniacz = Uwierzytelniacz()
    dodany = dodaj_klucz(client, uwierzytelniacz)
    assert dodany.status_code == 201 and dodany.json()["nazwa"] == "Telefon"
    lista = client.get("/api/konto/klucze-dostepu").json()
    assert len(lista) == 1 and "klucz_publiczny" not in lista[0]
    assert client.get("/api/konto/mfa").json()["kluczy_dostepu"] == 1
    # Ten sam klucz nie zapisze się drugi raz.
    assert dodaj_klucz(client, uwierzytelniacz).status_code == 422
    assert (
        client.request(
            "DELETE",
            f"/api/konto/klucze-dostepu/{lista[0]['id']}",
            json={"password": "zle-haslo-2026"},
            headers=HEADERS,
        ).status_code
        == 401
    )
    assert (
        client.request(
            "DELETE", f"/api/konto/klucze-dostepu/{lista[0]['id']}", json={"password": HASLO}, headers=HEADERS
        ).status_code
        == 200
    )
    assert policz(settings, PortalKluczDostepu) == 0


def test_rejestracja_klucza_odrzuca_obcy_adres_i_brak_weryfikacji_uzytkownika(client: TestClient) -> None:
    zarejestruj(client)
    assert dodaj_klucz(client, Uwierzytelniacz(), origin="https://obcy.example").status_code == 422
    assert dodaj_klucz(client, Uwierzytelniacz(), flagi=0x41).status_code == 422
    assert client.get("/api/konto/klucze-dostepu").json() == []


def test_logowanie_samym_kluczem_dostepu_daje_sesje_wielu_skladnikow(
    client: TestClient, settings: Settings
) -> None:
    zarejestruj(client)
    uwierzytelniacz = Uwierzytelniacz()
    assert dodaj_klucz(client, uwierzytelniacz).status_code == 201
    client.post("/api/konto/wylogowanie", headers=HEADERS)
    odpowiedz = zaloguj_kluczem(client, uwierzytelniacz)
    assert odpowiedz.status_code == 200 and odpowiedz.json()["email"] == EMAIL
    assert client.get("/api/konto/ja").status_code == 200

    async def amr() -> list[str]:
        database = Database(settings.database_url)
        async with database.session() as session:
            wynik = list((await session.scalars(select(PortalSession.amr))).all())
        await database.close()
        return wynik

    assert "hwk user mfa" in asyncio.run(amr())


def test_logowanie_kluczem_odrzuca_zly_podpis_i_cofniety_licznik(client: TestClient) -> None:
    zarejestruj(client)
    uwierzytelniacz = Uwierzytelniacz()
    assert dodaj_klucz(client, uwierzytelniacz).status_code == 201
    client.post("/api/konto/wylogowanie", headers=HEADERS)
    assert zaloguj_kluczem(client, uwierzytelniacz, licznik=5).status_code == 200
    client.post("/api/konto/wylogowanie", headers=HEADERS)
    assert zaloguj_kluczem(client, uwierzytelniacz, licznik=3).status_code == 401
    obcy = Uwierzytelniacz()
    obcy.identyfikator = uwierzytelniacz.identyfikator
    assert zaloguj_kluczem(client, obcy, licznik=9).status_code == 401
    assert (
        zaloguj_kluczem(client, uwierzytelniacz, origin="https://obcy.example", licznik=9).status_code == 401
    )
    assert client.get("/api/konto/ja").status_code == 401


def test_wyzwanie_klucza_jest_jednorazowe(client: TestClient) -> None:
    zarejestruj(client)
    uwierzytelniacz = Uwierzytelniacz()
    assert dodaj_klucz(client, uwierzytelniacz).status_code == 201
    client.post("/api/konto/wylogowanie", headers=HEADERS)
    opcje = client.post("/api/konto/logowanie/klucz/opcje", json={}, headers=HEADERS).json()
    tresc = {"wyzwanie": opcje["wyzwanie"], **uwierzytelniacz.asercja(opcje["opcje"])}
    assert client.post("/api/konto/logowanie/klucz", json=tresc, headers=HEADERS).status_code == 200
    client.post("/api/konto/wylogowanie", headers=HEADERS)
    assert client.post("/api/konto/logowanie/klucz", json=tresc, headers=HEADERS).status_code == 401


def test_klucz_dostepu_jako_drugi_skladnik_po_hasle(client: TestClient, settings: Settings) -> None:
    zarejestruj(client)
    uwierzytelniacz = Uwierzytelniacz()
    assert dodaj_klucz(client, uwierzytelniacz).status_code == 201
    wlacz_totp(client)
    client.post("/api/konto/wylogowanie", headers=HEADERS)
    krok = zaloguj_haslem(client).json()
    assert krok["mfa"] is True and "klucz_dostepu" in krok["metody"]
    opcje = client.post(
        "/api/konto/logowanie/mfa/klucz/opcje", json={"wyzwanie": krok["wyzwanie"]}, headers=HEADERS
    )
    assert opcje.status_code == 200
    assert opcje.json()["opcje"]["allowCredentials"] == [
        {"type": "public-key", "id": b64(uwierzytelniacz.identyfikator)}
    ]
    odpowiedz = client.post(
        "/api/konto/logowanie/klucz",
        json={"wyzwanie": opcje.json()["wyzwanie"], **uwierzytelniacz.asercja(opcje.json()["opcje"])},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 200 and client.get("/api/konto/ja").status_code == 200

    async def amr() -> list[str]:
        database = Database(settings.database_url)
        async with database.session() as session:
            wynik = list((await session.scalars(select(PortalSession.amr))).all())
        await database.close()
        return wynik

    assert "pwd hwk user mfa" in asyncio.run(amr())


def test_cbor_odrzuca_dane_spoza_obslugiwanego_zakresu() -> None:
    assert cbor.dekoduj_calosc(zakoduj_cbor({"a": 1, "b": b"x", -1: -7})) == {"a": 1, "b": b"x", -1: -7}
    with pytest.raises(cbor.BladCbor):
        cbor.dekoduj_calosc(bytes([0xFA, 0, 0, 0, 0]))  # liczba zmiennoprzecinkowa
    with pytest.raises(cbor.BladCbor):
        cbor.dekoduj_calosc(bytes([0x5F]))  # bajty o nieokreślonej długości
    with pytest.raises(cbor.BladCbor):
        cbor.dekoduj_calosc(bytes([0x42, 0x01]))  # ucięte dane
    with pytest.raises(cbor.BladCbor):
        cbor.dekoduj_calosc(bytes([0x01, 0x02]))  # nadmiarowe dane


# --- OIDC: prompt=login, max_age, acr i amr -----------------------------------------------------------------


def pkce() -> tuple[str, str]:
    weryfikator = secrets.token_urlsafe(48)
    wyzwanie = base64.urlsafe_b64encode(hashlib.sha256(weryfikator.encode()).digest()).rstrip(b"=").decode()
    return weryfikator, wyzwanie


def authorize(client: TestClient, zapytanie: dict[str, str] | None = None, **zmiany: str) -> tuple[Any, str]:
    weryfikator, wyzwanie = pkce()
    parametry = {
        "response_type": "code",
        "client_id": DESKTOP,
        "redirect_uri": POWROT,
        "scope": "openid email",
        "state": "stan-1",
        "nonce": "jednorazowe-1",
        "code_challenge": wyzwanie,
        "code_challenge_method": "S256",
        **(zapytanie or {}),
        **zmiany,
    }
    return client.get("/oauth/authorize", params=parametry, follow_redirects=False), weryfikator


def parametry_przekierowania(odpowiedz: Any) -> dict[str, str]:
    return {
        nazwa: wartosci[0]
        for nazwa, wartosci in parse_qs(urlsplit(odpowiedz.headers["location"]).query).items()
    }


def id_token(client: TestClient, odpowiedz: Any, weryfikator: str) -> dict[str, Any]:
    kod = parametry_przekierowania(odpowiedz)["code"]
    wymiana = client.post(
        "/oauth/token",
        data={
            "grant_type": "authorization_code",
            "code": kod,
            "redirect_uri": POWROT,
            "client_id": DESKTOP,
            "code_verifier": weryfikator,
        },
    )
    assert wymiana.status_code == 200, wymiana.text
    return jwt.decode(wymiana.json()["id_token"], options={"verify_signature": False})


def test_id_token_niesie_amr_i_acr_logowania_haslem(client: TestClient) -> None:
    zarejestruj(client)
    odpowiedz, weryfikator = authorize(client)
    dane = id_token(client, odpowiedz, weryfikator)
    assert dane["amr"] == ["pwd"] and dane["acr"] == SFA
    konfiguracja = client.get("/.well-known/openid-configuration").json()
    assert MFA in konfiguracja["acr_values_supported"] and "login" in konfiguracja["prompt_values_supported"]
    assert "acr" in konfiguracja["claims_supported"] and "amr" in konfiguracja["claims_supported"]


def test_id_token_po_drugim_skladniku_ma_acr_mfa(client: TestClient) -> None:
    zarejestruj(client)
    tajny, _ = wlacz_totp(client)
    client.post("/api/konto/wylogowanie", headers=HEADERS)
    krok = zaloguj_haslem(client).json()
    client.post(
        "/api/konto/logowanie/mfa",
        json={"wyzwanie": krok["wyzwanie"], "kod": kod_z_aplikacji(tajny, 1)},
        headers=HEADERS,
    )
    odpowiedz, weryfikator = authorize(client)
    dane = id_token(client, odpowiedz, weryfikator)
    assert dane["amr"] == ["pwd", "otp", "mfa"] and dane["acr"] == MFA


def test_prompt_login_wymusza_ponowne_logowanie_bez_petli(client: TestClient) -> None:
    zarejestruj(client)
    odpowiedz, _ = authorize(client, prompt="login")
    assert odpowiedz.status_code == 302 and odpowiedz.headers["location"].startswith("/login?next=")
    wznowienie = unquote(odpowiedz.headers["location"].split("next=", 1)[1])
    assert "wymus_od=" in wznowienie and "prompt=login" not in wznowienie
    # Bez nowego logowania sesja założona przed żądaniem nadal nie spełnia wymogu — dopiero świeża.
    assert zaloguj_haslem(client).status_code == 200
    ponownie = client.get(wznowienie, follow_redirects=False)
    assert ponownie.headers["location"].startswith(POWROT) and "code=" in ponownie.headers["location"]


def test_podrobiony_znacznik_wymus_od_nie_zdejmuje_wymogu(client: TestClient) -> None:
    zarejestruj(client)
    odpowiedz, _ = authorize(client, prompt="login", wymus_od="1.0123456789abcdef0123456789abcdef")
    assert odpowiedz.headers["location"].startswith("/login?next=")


def test_max_age(client: TestClient) -> None:
    zarejestruj(client)
    swieza, _ = authorize(client, max_age="3600")
    assert swieza.headers["location"].startswith(POWROT)
    przeterminowana, _ = authorize(client, max_age="0")
    assert przeterminowana.headers["location"].startswith("/login?next=")
    brak, _ = authorize(client, max_age="0", prompt="none")
    assert parametry_przekierowania(brak)["error"] == "login_required"
    zly, _ = authorize(client, max_age="-1")
    assert parametry_przekierowania(zly)["error"] == "invalid_request"


def test_prompt_none_z_innymi_wartosciami_jest_bledem(client: TestClient) -> None:
    zarejestruj(client)
    odpowiedz, _ = authorize(client, prompt="none login")
    assert parametry_przekierowania(odpowiedz)["error"] == "invalid_request"


def test_acr_values_konto_bez_drugiego_skladnika_dostaje_token_z_faktycznym_acr(client: TestClient) -> None:
    zarejestruj(client)
    odpowiedz, weryfikator = authorize(client, acr_values=MFA)
    assert odpowiedz.headers["location"].startswith(POWROT)
    assert id_token(client, odpowiedz, weryfikator)["acr"] == SFA


def test_acr_values_wymusza_drugi_skladnik_gdy_konto_go_ma(client: TestClient, settings: Settings) -> None:
    zarejestruj(client)
    tajny, _ = wlacz_totp(client)

    async def obniz_sesje() -> None:
        database = Database(settings.database_url)
        async with database.session() as session:
            await session.execute(update(PortalSession).values(amr="pwd"))
        await database.close()

    asyncio.run(obniz_sesje())
    odpowiedz, _ = authorize(client, acr_values=MFA)
    assert odpowiedz.headers["location"].startswith("/login?next=")
    wznowienie = unquote(odpowiedz.headers["location"].split("next=", 1)[1])
    client.post("/api/konto/wylogowanie", headers=HEADERS)
    krok = zaloguj_haslem(client).json()
    client.post(
        "/api/konto/logowanie/mfa",
        json={"wyzwanie": krok["wyzwanie"], "kod": kod_z_aplikacji(tajny, 1)},
        headers=HEADERS,
    )
    po_mfa = client.get(wznowienie, follow_redirects=False)
    assert po_mfa.headers["location"].startswith(POWROT)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
