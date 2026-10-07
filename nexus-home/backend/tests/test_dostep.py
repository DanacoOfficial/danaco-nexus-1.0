"""Pytanie aplikacji o konto: dostęp tokenem konta i kluczem aplikacji, klucze, roszczenie ``nexus_apps``."""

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
    _grupa_z_czlonkiem,
    _konto,
    _tokeny,
    _zaloguj,
    settings,  # noqa: F401  (fixture)
)

from nexus_home import cli, dostep
from nexus_home.api.app import create_app
from nexus_home.config import Settings
from nexus_home.db import Database, utcnow
from nexus_home.models.konta import PortalUser
from nexus_home.oidc.roszczenia import roszczenia_konta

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
    ("plan", "status", "dostepne"),
    [
        ("pro", "aktywna", WSZYSTKIE),
        ("osobisty", "zalegla", WSZYSTKIE),
        ("pro", "anulowana", WSZYSTKIE),
        (None, "brak", WSZYSTKIE),
    ],
)
def test_dostep_tokenem_wedlug_planu(klient_dostepu, plan, status, dostepne) -> None:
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
        assert dane["nexus_active"] is (plan is not None and status in ("aktywna", "zalegla"))


def test_dostep_tokenem_wymaga_znanej_aplikacji_i_tokenu(klient_dostepu) -> None:
    klient, ustawienia = klient_dostepu
    _zaloguj(klient, _konto(ustawienia, "pro"))
    token = _tokeny(klient)["access_token"]
    zla = _pytaj_tokenem(klient, token, "nieznana")
    assert zla.status_code == 422 and "nexus-one" in zla.json()["detail"]
    assert klient.get("/api/dostep/ja", params={"aplikacja": "nexus"}).status_code == 401
    assert _pytaj_tokenem(klient, "eyJ.zly.token", "nexus").status_code == 401


def test_dostep_tokenem_konczy_sie_przy_wylogowaniu_i_blokadzie(klient_dostepu) -> None:
    klient, ustawienia = klient_dostepu
    email = _konto(ustawienia, "pro")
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
    email = _konto(ustawienia, "pro", email_confirmed_at=utcnow())
    konto = _zmien_konto(ustawienia, email)
    dane = _pytaj_kluczem(klient, konto).json()
    assert (dane["sub"], dane["aplikacja"], dane["dostep"], dane["plan"]) == (
        str(konto),
        "nexus",
        True,
        "pro",
    )
    assert dane["email"] == email and dane["aplikacje"] == WSZYSTKIE
    assert _pytaj_kluczem(klient, konto, KLUCZ_MAIL).json()["aplikacja"] == "nexus-mail"

    bez_planu = _zmien_konto(ustawienia, _konto(ustawienia, None))
    # Każde aktywne konto ma dostęp do wszystkich aplikacji, także bez planu.
    bez = _pytaj_kluczem(klient, bez_planu, KLUCZ_MAIL).json()
    assert (bez["dostep"], bez["powod"], bez["aplikacje"]) == (True, None, WSZYSTKIE)


def test_dostep_podaje_grupe_konta_i_plan_grupy(klient_dostepu) -> None:
    """Członek opłaconej grupy: grupa z rolą i plan Grupa założyciela, tokenem i kluczem."""
    klient, ustawienia = klient_dostepu
    grupa, zalozyciel_email, czlonek_email = _grupa_z_czlonkiem(ustawienia, "aktywna")
    czlonek = _zmien_konto(ustawienia, czlonek_email)
    dane = _pytaj_kluczem(klient, czlonek).json()
    assert dane["grupa"] == {"id": str(grupa.id), "rola": "czlonek"}
    assert (dane["plan"], dane["nexus_active"], dane["dostep"]) == ("zespol", True, True)
    _zaloguj(klient, zalozyciel_email)
    tokenem = _pytaj_tokenem(klient, _tokeny(klient)["access_token"], "nexus-one").json()
    assert tokenem["grupa"] == {"id": str(grupa.id), "rola": "zalozyciel"}
    # Konto zablokowane nie zdradza przynależności do grupy.
    zablokowany = _pytaj_kluczem(klient, _zmien_konto(ustawienia, czlonek_email, active=False)).json()
    assert (zablokowany["dostep"], zablokowany["grupa"]) == (False, None)


def test_dostep_kluczem_dla_konta_zablokowanego_i_usunietego_bez_danych_osobowych(klient_dostepu) -> None:
    klient, ustawienia = klient_dostepu
    email = _konto(ustawienia, "pro")
    konto = _zmien_konto(ustawienia, email, active=False)
    dane = _pytaj_kluczem(klient, konto).json()
    assert (dane["dostep"], dane["powod"], dane["konto_aktywne"]) == (False, "konto_nieaktywne", False)
    assert (dane["email"], dane["name"], dane["plan"], dane["aplikacje"]) == (None, None, None, [])
    assert (dane["nexus_active"], dane["email_verified"]) == (False, False)
    nieznane = _pytaj_kluczem(klient, uuid.uuid4())
    assert nieznane.status_code == 200
    assert (nieznane.json()["dostep"], nieznane.json()["powod"]) == (False, "konto_nieznane")


def test_dostep_kluczem_odrzuca_zle_klucze_i_identyfikatory(klient_dostepu) -> None:
    klient, ustawienia = klient_dostepu
    konto = _zmien_konto(ustawienia, _konto(ustawienia, "pro"))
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


def test_roszczenie_aplikacji_w_userinfo_i_odkrywaniu(klient_dostepu) -> None:
    klient, ustawienia = klient_dostepu
    assert "nexus_apps" in klient.get("/.well-known/openid-configuration").json()["claims_supported"]
    for plan, oczekiwane in (("pro", WSZYSTKIE), (None, WSZYSTKIE)):
        _zaloguj(klient, _konto(ustawienia, plan))
        wydane = _tokeny(klient)
        info = klient.get("/oauth/userinfo", headers={"Authorization": f"Bearer {wydane['access_token']}"})
        assert info.json()["nexus_apps"] == oczekiwane


def test_niepotwierdzony_adres_nie_jest_zweryfikowany(klient_dostepu) -> None:
    klient, ustawienia = klient_dostepu
    konto = _zmien_konto(ustawienia, _konto(ustawienia, "pro"))
    assert _pytaj_kluczem(klient, konto).json()["email_verified"] is False


def test_roszczenia_konta_zablokowanego_i_nieznanego_bez_aplikacji(klient_dostepu) -> None:
    _, ustawienia = klient_dostepu
    email = _konto(ustawienia, "pro")
    konto = _zmien_konto(ustawienia, email, active=False)

    async def oswiadczenia(owner: uuid.UUID) -> dict:
        baza = Database(ustawienia.database_url)
        try:
            return await roszczenia_konta(baza, owner, {"openid"})
        finally:
            await baza.close()

    assert asyncio.run(oswiadczenia(konto))["nexus_apps"] == []
    assert asyncio.run(oswiadczenia(uuid.uuid4()))["nexus_apps"] == []
