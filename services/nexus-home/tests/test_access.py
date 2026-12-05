# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_access.py
# Responsibility:   Implements test_access.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Pytanie aplikacji o konto: dostęp tokenem konta i kluczem aplikacji, klucze, token bez pól planu."""

from __future__ import annotations

import asyncio
import uuid
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import select, update
from test_oidc import (  # type: ignore[import-not-found]
    DESKTOP,
    WYSTAWCA,
    _konto,
    _tokeny,
    _zaloguj,
    settings,  # noqa: F401  (fixture)
)

from nexus_accounts.oidc.claims import roszczenia_konta
from nexus_home import access as dostep
from nexus_home import cli
from nexus_home.api.app import create_app
from nexus_home.config import Settings
from nexus_home.db import Database, utcnow
from nexus_home.models.accounts import PortalUser
from nexus_home.models.consents import PortalZgoda
from nexus_home.payments.model import STATUSY_UPRAWNIAJACE
from nexus_home.payments.permissions import limity_planu

KLUCZ_NEXUS = "nxa_klucz-serwera-nexus"
KLUCZ_MAIL = "nxa_klucz-serwera-poczty"
WSZYSTKIE = ["nexus", "nexus-one", "nexus-mail"]


@pytest.fixture
def klient_dostepu(settings: Settings) -> Iterator[tuple[TestClient, Settings]]:  # noqa: F811
    ustawienia = settings.model_copy(
        update={
            "klucze_aplikacji": {
                "nexus": dostep.skrot_klucza(KLUCZ_NEXUS),
                "nexus-mail": dostep.skrot_klucza(KLUCZ_MAIL),
            }
        }
    )
    with TestClient(create_app(ustawienia, dzienniki=False), base_url=WYSTAWCA) as klient:
        yield klient, ustawienia


def _zmien_konto(ustawienia: Settings, email: str, **pola: object) -> uuid.UUID:
    async def zmien() -> uuid.UUID:
        baza = Database(ustawienia.database_url)
        async with baza.session() as session:
            if pola:
                await session.execute(update(PortalUser).where(PortalUser.email == email).values(**pola))
            identyfikator = await session.scalar(select(PortalUser.id).where(PortalUser.email == email))
        await baza.close()
        assert identyfikator is not None
        return identyfikator

    return asyncio.run(zmien())


def _pytaj_tokenem(klient: TestClient, token: str, aplikacja: str):
    return klient.get(
        "/api/dostep/ja", params={"aplikacja": aplikacja}, headers={"Authorization": f"Bearer {token}"}
    )


def _pytaj_kluczem(klient: TestClient, konto: uuid.UUID | str, klucz: str = KLUCZ_NEXUS):
    return klient.get(f"/api/dostep/konta/{konto}", headers={"Authorization": f"Bearer {klucz}"})


@pytest.mark.parametrize(
    ("plan", "status", "asystent"),
    [
        ("professional", "aktywna", True),
        ("premium", "zalegla", True),
        ("standard", "aktywna", False),
        ("free", "aktywna", False),
        ("professional", "anulowana", False),
        (None, "brak", False),
    ],
)
def test_dostep_tokenem_wedlug_planu(klient_dostepu, plan, status, asystent) -> None:
    """Każdy plan daje wszystkie aplikacje; asystent Nexus tylko premium, professional i ultra."""
    dostepne = WSZYSTKIE
    klient, ustawienia = klient_dostepu
    email = _konto(ustawienia, plan, status, email_confirmed_at=utcnow())
    _zaloguj(klient, email)
    token = _tokeny(klient)["access_token"]
    for aplikacja in WSZYSTKIE:
        odpowiedz = _pytaj_tokenem(klient, token, aplikacja)
        assert odpowiedz.status_code == 200, odpowiedz.text
        dane = odpowiedz.json()
        assert odpowiedz.headers["cache-control"] == "no-store"
        assert dane["dostep"] is (aplikacja in dostepne)
        assert dane["powod"] is None
        assert dane["aplikacje"] == dostepne and dane["aplikacja"] == aplikacja
        assert (dane["email"], dane["email_verified"], dane["name"]) == (email, True, "Klient")
        assert dane["konto_aktywne"] is True and dane["grupa"] is None
        assert dane["powierzenie"] is None  # konto z bazy testu nie zaznaczało pola przy rejestracji
        assert dane["nexus_active"] is asystent
        assert dane["nexus_uslugi"] == (["agent"] if asystent else [])
        # Plan i limity są podawane zawsze; konto bez opłaconego planu pracuje na planie bezpłatnym.
        oczekiwany_plan = plan if status in STATUSY_UPRAWNIAJACE and plan else "free"
        assert dane["plan"] == oczekiwany_plan
        assert dane["limity"] == limity_planu(oczekiwany_plan, status).mapa()


def test_dostep_podaje_akceptacje_umow_powierzenia_z_rejestru_zgod(klient_dostepu) -> None:
    """Aplikacja widzi, od kiedy i na jakich wersjach dokumentów konto przyjęło umowy powierzenia."""
    klient, ustawienia = klient_dostepu
    email = _konto(ustawienia, "premium", "aktywna", email_confirmed_at=utcnow())
    konto = _zmien_konto(ustawienia, email)

    async def zgoda() -> None:
        baza = Database(ustawienia.database_url)
        async with baza.session() as session:
            session.add(
                PortalZgoda(
                    user_id=konto,
                    rodzaj="powierzenie",
                    regulamin_wersja="1.6",
                    polityka_wersja="1.5",
                    tresc="Akceptuję umowy powierzenia.",
                )
            )
        await baza.close()

    asyncio.run(zgoda())
    _zaloguj(klient, email)
    token = _tokeny(klient)["access_token"]
    powierzenie = _pytaj_tokenem(klient, token, "nexus").json()["powierzenie"]
    assert (powierzenie["wersja_regulaminu"], powierzenie["wersja_polityki"]) == ("1.6", "1.5")
    assert powierzenie["at"]
    assert _pytaj_kluczem(klient, konto).json()["powierzenie"] == powierzenie


def test_dostep_tokenem_wymaga_znanej_aplikacji_i_tokenu(klient_dostepu) -> None:
    klient, ustawienia = klient_dostepu
    _zaloguj(klient, _konto(ustawienia, "professional"))
    token = _tokeny(klient)["access_token"]
    zla = _pytaj_tokenem(klient, token, "nieznana")
    assert zla.status_code == 422 and "nexus-one" in zla.json()["detail"]
    assert klient.get("/api/dostep/ja", params={"aplikacja": "nexus"}).status_code == 401
    assert _pytaj_tokenem(klient, "eyJ.zly.token", "nexus").status_code == 401


def test_dostep_tokenem_konczy_sie_przy_wylogowaniu_i_blokadzie(klient_dostepu) -> None:
    klient, ustawienia = klient_dostepu
    email = _konto(ustawienia, "professional")
    _zaloguj(klient, email)
    wylogowany = _tokeny(klient)
    zablokowany = _tokeny(klient, device_id="drugie-urzadzenie")
    assert _pytaj_tokenem(klient, wylogowany["access_token"], "nexus-one").status_code == 200
    revoke = klient.post("/oauth/revoke", data={"token": wylogowany["access_token"], "client_id": DESKTOP})
    assert revoke.status_code == 200
    assert _pytaj_tokenem(klient, wylogowany["access_token"], "nexus-one").status_code == 401
    assert _pytaj_tokenem(klient, zablokowany["access_token"], "nexus-one").status_code == 200
    _zmien_konto(ustawienia, email, active=False)
    assert _pytaj_tokenem(klient, zablokowany["access_token"], "nexus-one").status_code == 401


def test_dostep_kluczem_aplikacji(klient_dostepu) -> None:
    klient, ustawienia = klient_dostepu
    email = _konto(ustawienia, "professional", email_confirmed_at=utcnow())
    konto = _zmien_konto(ustawienia, email)
    dane = _pytaj_kluczem(klient, konto).json()
    assert (dane["sub"], dane["aplikacja"], dane["dostep"], dane["plan"]) == (
        str(konto),
        "nexus",
        True,
        "professional",
    )
    assert (dane["nexus_uslugi"], dane["nexus_krotnosc_agenta"]) == (["agent"], 5)
    assert dane["email"] == email and dane["aplikacje"] == WSZYSTKIE
    assert _pytaj_kluczem(klient, konto, KLUCZ_MAIL).json()["aplikacja"] == "nexus-mail"

    bez_planu = _zmien_konto(ustawienia, _konto(ustawienia, None))
    # Każde aktywne konto ma dostęp do wszystkich aplikacji, także bez planu.
    bez = _pytaj_kluczem(klient, bez_planu, KLUCZ_MAIL).json()
    assert (bez["dostep"], bez["powod"], bez["aplikacje"]) == (True, None, WSZYSTKIE)
    assert (bez["plan"], bez["nexus_active"], bez["nexus_uslugi"], bez["nexus_krotnosc_agenta"]) == (
        "free",
        False,
        [],
        0,
    )
    assert bez["limity"] == limity_planu("free", "brak").mapa()
    assert dane["limity"] == limity_planu("professional", "aktywna").mapa()


def test_dostep_kluczem_dla_konta_zablokowanego_i_usunietego_bez_danych_osobowych(klient_dostepu) -> None:
    klient, ustawienia = klient_dostepu
    email = _konto(ustawienia, "professional")
    konto = _zmien_konto(ustawienia, email, active=False)
    dane = _pytaj_kluczem(klient, konto).json()
    assert (dane["dostep"], dane["powod"], dane["konto_aktywne"]) == (False, "konto_nieaktywne", False)
    assert (dane["email"], dane["name"], dane["plan"], dane["aplikacje"]) == (None, None, None, [])
    assert dane["limity"] is None
    assert (dane["nexus_active"], dane["email_verified"]) == (False, False)
    assert (dane["nexus_uslugi"], dane["nexus_krotnosc_agenta"], dane["grupa"]) == ([], 0, None)
    nieznane = _pytaj_kluczem(klient, uuid.uuid4())
    assert nieznane.status_code == 200
    assert (nieznane.json()["dostep"], nieznane.json()["powod"]) == (False, "konto_nieznane")


def test_dostep_kluczem_odrzuca_zle_klucze_i_identyfikatory(klient_dostepu) -> None:
    klient, ustawienia = klient_dostepu
    konto = _zmien_konto(ustawienia, _konto(ustawienia, "professional"))
    for naglowki in (
        {},
        {"Authorization": "Basic eDp5"},
        {"Authorization": "Bearer "},
        {"Authorization": "Bearer nxa_inny-klucz"},
        {"Authorization": f"Bearer {dostep.skrot_klucza(KLUCZ_NEXUS)}"},
        {"Authorization": "Bearer eyJ.token.konta"},
    ):
        odpowiedz = klient.get(f"/api/dostep/konta/{konto}", headers=naglowki)
        assert odpowiedz.status_code == 401, naglowki
        assert odpowiedz.headers["www-authenticate"].startswith("Bearer")
    zly = _pytaj_kluczem(klient, "nie-uuid")
    assert zly.status_code == 422 and "UUID" in zly.json()["detail"]


def test_klucze_aplikacji_w_konfiguracji(tmp_path) -> None:
    skrot = dostep.skrot_klucza("nxa_x")
    assert Settings(data_dir=tmp_path, klucze_aplikacji={"nexus-one": skrot}).klucze_aplikacji
    with pytest.raises(ValidationError, match="nieznana aplikacja"):
        Settings(data_dir=tmp_path, klucze_aplikacji={"obca": skrot})
    with pytest.raises(ValidationError, match="SHA-256"):
        Settings(data_dir=tmp_path, klucze_aplikacji={"nexus": "nxa_x"})


def test_polecenie_klucz_aplikacji(capsys: pytest.CaptureFixture[str], tmp_path) -> None:
    assert cli.main(["klucz-aplikacji", "nexus-mail"]) == 0
    wiersze = capsys.readouterr().out.splitlines()
    klucz = wiersze[1]
    assert klucz.startswith("nxa_") and len(klucz) == len("nxa_") + 43
    wpis = wiersze[3]
    assert wpis == f'"nexus-mail": "{dostep.skrot_klucza(klucz)}"'
    ustawienia = Settings(data_dir=tmp_path, klucze_aplikacji={"nexus-mail": dostep.skrot_klucza(klucz)})
    assert dostep.aplikacja_klucza(ustawienia, klucz) == "nexus-mail"
    assert dostep.aplikacja_klucza(ustawienia, klucz + "x") is None


def test_userinfo_i_odkrywanie_bez_pol_planu(klient_dostepu) -> None:
    klient, ustawienia = klient_dostepu
    obslugiwane = klient.get("/.well-known/openid-configuration").json()["claims_supported"]
    assert not [nazwa for nazwa in obslugiwane if nazwa.startswith("nexus_")]
    for plan in ("professional", "free", None):
        _zaloguj(klient, _konto(ustawienia, plan))
        wydane = _tokeny(klient)
        info = klient.get("/oauth/userinfo", headers={"Authorization": f"Bearer {wydane['access_token']}"})
        assert not [nazwa for nazwa in info.json() if nazwa.startswith("nexus_")]


def test_niepotwierdzony_adres_nie_jest_zweryfikowany(klient_dostepu) -> None:
    klient, ustawienia = klient_dostepu
    konto = _zmien_konto(ustawienia, _konto(ustawienia, "professional"))
    assert _pytaj_kluczem(klient, konto).json()["email_verified"] is False


def test_roszczenia_konta_zablokowanego_i_nieznanego_bez_pol_planu(klient_dostepu) -> None:
    _, ustawienia = klient_dostepu
    email = _konto(ustawienia, "professional")
    konto = _zmien_konto(ustawienia, email, active=False)

    async def oswiadczenia(owner: uuid.UUID) -> dict:
        baza = Database(ustawienia.database_url)
        try:
            return await roszczenia_konta(baza, owner, {"openid"})
        finally:
            await baza.close()

    assert asyncio.run(oswiadczenia(konto)) == {"sub": str(konto)}
    nieznane = uuid.uuid4()
    assert asyncio.run(oswiadczenia(nieznane)) == {"sub": str(nieznane)}


def test_wyszukiwanie_konta_po_adresie_kluczem_aplikacji(klient_dostepu) -> None:
    klient, ustawienia = klient_dostepu
    email = _konto(ustawienia, "free", email_confirmed_at=utcnow())
    konto = _zmien_konto(ustawienia, email)
    naglowek = {"Authorization": f"Bearer {KLUCZ_MAIL}"}
    odpowiedz = klient.get("/api/dostep/wyszukaj", params={"email": email.upper()}, headers=naglowek)
    assert odpowiedz.status_code == 200
    assert odpowiedz.json() == {"sub": str(konto), "konto_aktywne": True}
    _zmien_konto(ustawienia, email, active=False)
    assert klient.get("/api/dostep/wyszukaj", params={"email": email}, headers=naglowek).json() == {
        "sub": str(konto),
        "konto_aktywne": False,
    }
    brak = klient.get("/api/dostep/wyszukaj", params={"email": "brak@example.com"}, headers=naglowek)
    assert brak.status_code == 404
    assert klient.get("/api/dostep/wyszukaj", params={"email": ""}, headers=naglowek).status_code == 422


def test_wyszukiwanie_konta_wymaga_klucza_aplikacji(klient_dostepu) -> None:
    klient, ustawienia = klient_dostepu
    email = _konto(ustawienia, "free")
    assert klient.get("/api/dostep/wyszukaj", params={"email": email}).status_code == 401
    zly = {"Authorization": "Bearer nxa_zly-klucz"}
    assert klient.get("/api/dostep/wyszukaj", params={"email": email}, headers=zly).status_code == 401

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
