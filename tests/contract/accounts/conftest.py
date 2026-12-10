# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/contract/accounts/conftest.py
# Responsibility:   Implements conftest.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zaplecze Nexus Home na tymczasowej bazie i narzędzia sprawdzania odpowiedzi względem openapi.yaml."""

from __future__ import annotations

import asyncio
import base64
import hashlib
import secrets
import uuid
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlsplit

import jwt
import pytest
import yaml
from fastapi.testclient import TestClient
from jsonschema import Draft202012Validator, FormatChecker

# Testy konta uruchamiają zaplecze Nexus Home. Bez jego pakietu i zależności (nexus-home/backend) nie ma jak
# ich wykonać: zamiast błędu kolekcji pomijamy je z jasnym powodem (pytest.skip w conftest przerywa sesję,
# więc powód zapamiętujemy i zamieniamy błąd importu w pominięcie w `pytest_make_collect_report`).
_ZAINSTALUJ = "zainstaluj nexus-home/backend (pip install -e nexus-home/backend)"
POWOD_POMINIECIA: str | None = None
for _pakiet in ("nexus_home", "nexus_accounts", "argon2", "sqlalchemy"):
    try:
        pytest.importorskip(_pakiet, reason=_ZAINSTALUJ)
    except pytest.skip.Exception as wyjatek:
        POWOD_POMINIECIA = f"brak pakietu {_pakiet}: {wyjatek}"
        break

if POWOD_POMINIECIA is None:
    from nexus_accounts.api.auth import hasher
    from nexus_accounts.oidc.clients import AdresyKlienta
    from nexus_home import access as dostep
    from nexus_home.api.app import create_app
    from nexus_home.config import Settings
    from nexus_home.db import Database, utcnow
    from nexus_home.models.accounts import PortalUser
    from nexus_home.payments.model import Subskrypcja


@pytest.hookimpl(hookwrapper=True)
def pytest_make_collect_report(collector: pytest.Collector) -> Iterator[None]:
    """Przy braku nexus-home/backend zamienia błąd kolekcji modułu testowego w pominięcie z powodem."""
    wynik = yield
    raport = wynik.get_result()
    if POWOD_POMINIECIA is not None and raport.failed and isinstance(collector, pytest.Module):
        raport.outcome = "skipped"
        raport.longrepr = (str(collector.path), 0, f"Skipped: {POWOD_POMINIECIA}")


SPECYFIKACJA = Path(__file__).resolve().parents[3] / "contracts/schemas/accounts.openapi.yaml"
WYSTAWCA = "https://test.danaco-nexus.pl"
KLIENT_OIDC = "nexus-one-desktop"
POWROT = f"{WYSTAWCA}/oauth/nexus-one/callback"
HASLO = "Haslo-umowy-2026!"
NAGLOWEK_CSRF = {"X-Nexus-Request": "1"}
ZAKRESY = "openid email profile offline_access nexus.sync nexus.assistant"
KLUCZ_APLIKACJI = "nxa_klucz-testowy-aplikacji-nexus"
KLIENT_POCZTY = "nexus-mail-web"
POCZTA = "https://poczta.test.danaco-nexus.pl"
POWROT_POCZTY = f"{POCZTA}/auth/callback"
WYLOGOWANIE_POCZTY = f"{POCZTA}/"
ZAKRESY_POCZTY = "openid email profile offline_access nexus.mail"
ADRES_NEXUSA = "https://nexus.test.danaco-nexus.pl"


@pytest.fixture(scope="session")
def specyfikacja() -> dict[str, Any]:
    return yaml.safe_load(SPECYFIKACJA.read_text(encoding="utf-8"))


class Odpowiedzi:
    """Sprawdza odpowiedź HTTP względem opisu operacji w specyfikacji (status, nagłówki, treść)."""

    def __init__(self, specyfikacja: dict[str, Any]) -> None:
        self._specyfikacja = specyfikacja
        self._format = FormatChecker()

    def schemat(self, nazwa: str) -> Draft202012Validator:
        korzen = {"$ref": f"#/components/schemas/{nazwa}", "components": self._specyfikacja["components"]}
        return Draft202012Validator(korzen, format_checker=self._format)

    def _opis(self, odpowiedz: dict[str, Any]) -> dict[str, Any]:
        while "$ref" in odpowiedz:
            sciezka = odpowiedz["$ref"].removeprefix("#/").split("/")
            wezel: Any = self._specyfikacja
            for czlon in sciezka:
                wezel = wezel[czlon]
            odpowiedz = wezel
        return odpowiedz

    def sprawdz(self, sciezka: str, metoda: str, odpowiedz: Any) -> None:
        operacja = self._specyfikacja["paths"][sciezka][metoda.lower()]
        opis = operacja["responses"].get(str(odpowiedz.status_code))
        assert opis is not None, f"{metoda} {sciezka}: status {odpowiedz.status_code} nie jest w umowie"
        opis = self._opis(opis)
        for nazwa, naglowek in opis.get("headers", {}).items():
            naglowek = self._opis(naglowek)
            wartosc = odpowiedz.headers.get(nazwa)
            if naglowek.get("required"):
                assert wartosc is not None, f"{metoda} {sciezka}: brak nagłówka {nazwa}"
            if wartosc is not None and "const" in naglowek["schema"]:
                assert wartosc == naglowek["schema"]["const"], nazwa
        tresc = opis.get("content")
        if not tresc:
            return
        typ = odpowiedz.headers.get("content-type", "").split(";")[0]
        assert typ in tresc, f"{metoda} {sciezka}: typ {typ!r}, umowa: {list(tresc)}"
        if typ == "application/json":
            ref = tresc[typ]["schema"]["$ref"].rsplit("/", 1)[1]
            blady = list(self.schemat(ref).iter_errors(odpowiedz.json()))
            assert not blady, f"{metoda} {sciezka} {odpowiedz.status_code}: {[b.message for b in blady]}"


@pytest.fixture(scope="session")
def odpowiedzi(specyfikacja: dict[str, Any]) -> Odpowiedzi:
    return Odpowiedzi(specyfikacja)


@pytest.fixture
def ustawienia(tmp_path: Path) -> Settings:
    """Konfiguracja Home z bazą SQLite w katalogu tymczasowym testu (``$TMPDIR``)."""
    return Settings(
        data_dir=tmp_path / "dane",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus-home.db').as_posix()}",
        cookie_secure=False,
        public_url=WYSTAWCA,
        klucze_aplikacji={"nexus": dostep.skrot_klucza(KLUCZ_APLIKACJI)},
        oidc_adresy_klientow={KLIENT_POCZTY: AdresyKlienta((POWROT_POCZTY,), (WYLOGOWANIE_POCZTY,))},
        adresy_aplikacji={"nexus": ADRES_NEXUSA},
    )


def zapisz(ustawienia: Settings, *wiersze: object) -> None:
    async def zapis() -> None:
        baza = Database(ustawienia.database_url)
        await baza.create_schema()
        async with baza.session() as sesja:
            sesja.add_all(list(wiersze))
        await baza.close()

    asyncio.run(zapis())


@pytest.fixture
def zaloz_konto(ustawienia: Settings) -> Callable[..., tuple[str, uuid.UUID]]:
    """Zakłada konto (z subskrypcją, gdy podano plan) i zwraca adres e-mail oraz identyfikator."""

    def zaloz(plan: str | None = None, status: str = "aktywna", **pola: Any) -> tuple[str, uuid.UUID]:
        email = f"konto-{secrets.token_hex(4)}@example.com"
        konto = PortalUser(
            email=email,
            password_hash=hasher.hash(HASLO),
            name="Ewa Kowalska",
            email_confirmed_at=utcnow(),
            **pola,
        )
        zapisz(ustawienia, konto)
        if plan is not None:
            zapisz(ustawienia, Subskrypcja(uzytkownik=str(konto.id), plan_kod=plan, status=status))
        return email, konto.id

    return zaloz


@pytest.fixture
def klient(ustawienia: Settings) -> Iterator[TestClient]:
    zapisz(ustawienia)
    with TestClient(create_app(ustawienia, dzienniki=False), base_url=WYSTAWCA) as testowy:
        yield testowy


def zaloguj(klient: TestClient, email: str) -> None:
    odpowiedz = klient.post(
        "/api/account/login", json={"email": email, "password": HASLO}, headers=NAGLOWEK_CSRF
    )
    assert odpowiedz.status_code == 200, odpowiedz.text


def pkce() -> tuple[str, str]:
    weryfikator = secrets.token_urlsafe(48)
    wyzwanie = base64.urlsafe_b64encode(hashlib.sha256(weryfikator.encode()).digest()).rstrip(b"=").decode()
    return weryfikator, wyzwanie


def parametry_logowania(wyzwanie: str, **zmiany: str) -> dict[str, str]:
    return {
        "response_type": "code",
        "client_id": KLIENT_OIDC,
        "redirect_uri": POWROT,
        "scope": ZAKRESY,
        "state": "stan-umowy",
        "nonce": "jednorazowa-umowy",
        "code_challenge": wyzwanie,
        "code_challenge_method": "S256",
        **zmiany,
    }


def wydaj_tokeny(klient: TestClient, odpowiedzi: Odpowiedzi, **zmiany: str) -> dict[str, Any]:
    """Pełne logowanie aplikacji: authorize (302 z kodem), potem wymiana kodu w /oauth/token."""
    weryfikator, wyzwanie = pkce()
    parametry = parametry_logowania(wyzwanie, **zmiany)
    logowanie = klient.get("/oauth/authorize", params=parametry, follow_redirects=False)
    odpowiedzi.sprawdz("/oauth/authorize", "get", logowanie)
    zapytanie = parse_qs(urlsplit(logowanie.headers["location"]).query)
    assert zapytanie["state"] == ["stan-umowy"] and zapytanie["iss"] == [WYSTAWCA], zapytanie
    wymiana = klient.post(
        "/oauth/token",
        data={
            "grant_type": "authorization_code",
            "client_id": parametry["client_id"],
            "code": zapytanie["code"][0],
            "redirect_uri": parametry["redirect_uri"],
            "code_verifier": weryfikator,
        },
    )
    odpowiedzi.sprawdz("/oauth/token", "post", wymiana)
    return wymiana.json()


def odczytaj_token(klient: TestClient, token: str, odbiorca: str | None) -> dict[str, Any]:
    """Treść tokenu po sprawdzeniu podpisu samym JWKS z Home, jak robi to aplikacja."""
    kid = jwt.get_unverified_header(token)["kid"]
    klucze = klient.get("/.well-known/jwks.json").json()["keys"]
    klucz = jwt.PyJWK(next(k for k in klucze if k["kid"] == kid)).key
    return jwt.decode(
        token,
        klucz,
        algorithms=["ES256"],
        audience=odbiorca,
        issuer=WYSTAWCA,
        options={"verify_aud": odbiorca is not None},
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
