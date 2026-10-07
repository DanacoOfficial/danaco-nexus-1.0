"""Usługi Home dla serwerów aplikacji: klient OIDC witryny Nexusa, rozliczenie, kredyty, konta próbne."""

from __future__ import annotations

import asyncio
import uuid
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import select, text
from test_oidc import (  # type: ignore[import-not-found]
    WYSTAWCA,
    _grupa_z_czlonkiem,
    _konto,
    _pkce,
    _zaloguj,
    _zapisz,
    settings,  # noqa: F401  (fixture)
)

from nexus_home import aplikacje, dostep
from nexus_home.api.app import create_app
from nexus_home.config import Settings
from nexus_home.db import Database
from nexus_home.models.konta import PortalUser
from nexus_home.platnosci import kredyty
from nexus_home.platnosci.kredyty import RuchKredytow, SaldoKredytow
from nexus_home.platnosci.model import Subskrypcja

KLUCZ_NEXUS = "nxa_klucz-serwera-nexus"
KLUCZ_MAIL = "nxa_klucz-serwera-poczty"
ADRES_NEXUSA = "https://nexus.test.danaco-nexus.pl"
POWROT_NEXUSA = f"{ADRES_NEXUSA}/api/auth/home/powrot"
WITRYNA = "nexus-web"


@pytest.fixture
def ustawienia(settings: Settings) -> Settings:  # noqa: F811
    return settings.model_copy(
        update={
            "klucze_aplikacji": {
                "nexus": dostep.skrot_klucza(KLUCZ_NEXUS),
                "nexus-mail": dostep.skrot_klucza(KLUCZ_MAIL),
            },
            "adresy_aplikacji": {"nexus": ADRES_NEXUSA},
        }
    )


@pytest.fixture
def klient(ustawienia: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(ustawienia, dzienniki=False), base_url=WYSTAWCA) as test_client:
        yield test_client


def _klucz(klucz: str = KLUCZ_NEXUS) -> dict[str, str]:
    return {"Authorization": f"Bearer {klucz}"}


def _id(ustawienia: Settings, email: str) -> uuid.UUID:
    async def odczytaj() -> uuid.UUID:
        baza = Database(ustawienia.database_url)
        async with baza.session() as session:
            wynik = await session.scalar(select(PortalUser.id).where(PortalUser.email == email))
        await baza.close()
        assert wynik is not None
        return wynik

    return asyncio.run(odczytaj())


def _w_bazie(ustawienia: Settings, operacja):  # type: ignore[no-untyped-def]
    async def wykonaj():  # type: ignore[no-untyped-def]
        baza = Database(ustawienia.database_url)
        try:
            return await operacja(baza)
        finally:
            await baza.close()

    return asyncio.run(wykonaj())


def _authorize_witryny(klient: TestClient, powrot: str = POWROT_NEXUSA) -> tuple[int, str, str]:
    weryfikator, wyzwanie = _pkce()
    odpowiedz = klient.get(
        "/oauth/authorize",
        params={
            "response_type": "code",
            "client_id": WITRYNA,
            "redirect_uri": powrot,
            "scope": "openid email profile offline_access nexus.assistant",
            "state": "stan-w",
            "nonce": "n-w",
            "code_challenge": wyzwanie,
            "code_challenge_method": "S256",
        },
        follow_redirects=False,
    )
    return odpowiedz.status_code, odpowiedz.headers.get("location", ""), weryfikator


def test_klient_witryny_wraca_na_adres_aplikacji_i_wylogowuje_na_strone(
    klient: TestClient, ustawienia: Settings
) -> None:
    _zaloguj(klient, _konto(ustawienia))
    kod_http, adres, weryfikator = _authorize_witryny(klient)
    assert kod_http == 302 and adres.startswith(f"{POWROT_NEXUSA}?code=")
    kod = adres.split("code=")[1].split("&")[0]
    tokeny = klient.post(
        "/oauth/token",
        data={
            "grant_type": "authorization_code",
            "code": kod,
            "redirect_uri": POWROT_NEXUSA,
            "client_id": WITRYNA,
            "code_verifier": weryfikator,
            "resource": "nexus-api",
        },
    )
    assert tokeny.status_code == 200, tokeny.text
    wyloguj = klient.get(
        "/oauth/end-session",
        params={"id_token_hint": tokeny.json()["id_token"], "post_logout_redirect_uri": f"{ADRES_NEXUSA}/"},
        follow_redirects=False,
    )
    assert wyloguj.status_code == 302 and wyloguj.headers["location"] == f"{ADRES_NEXUSA}/"


def test_klient_witryny_obcy_adres_powrotu_i_wylogowania(klient: TestClient, ustawienia: Settings) -> None:
    _zaloguj(klient, _konto(ustawienia))
    assert _authorize_witryny(klient, f"{WYSTAWCA}/api/auth/home/powrot")[0] == 400
    kod_http, adres, weryfikator = _authorize_witryny(klient)
    kod = adres.split("code=")[1].split("&")[0]
    tokeny = klient.post(
        "/oauth/token",
        data={
            "grant_type": "authorization_code",
            "code": kod,
            "redirect_uri": POWROT_NEXUSA,
            "client_id": WITRYNA,
            "code_verifier": weryfikator,
        },
    ).json()
    obcy = klient.get(
        "/oauth/end-session",
        params={"id_token_hint": tokeny["id_token"], "post_logout_redirect_uri": f"{ADRES_NEXUSA}/inne"},
        follow_redirects=False,
    )
    assert obcy.status_code == 200 and "Nexus: wylogowano" in obcy.text


def test_klient_witryny_bez_adresu_aplikacji_nie_loguje(settings: Settings) -> None:  # noqa: F811
    with TestClient(create_app(settings, dzienniki=False), base_url=WYSTAWCA) as bez_adresu:
        _zaloguj(bez_adresu, _konto(settings))
        assert _authorize_witryny(bez_adresu)[0] == 400


@pytest.mark.parametrize(
    "adresy",
    [
        {"nexus": "http://nexus.example"},
        {"nexus": "https://nexus.example/sciezka"},
        {"poczta": "https://nexus.example"},
    ],
)
def test_adresy_aplikacji_walidowane(adresy: dict[str, str]) -> None:
    with pytest.raises(ValidationError):
        Settings(adresy_aplikacji=adresy)


def test_adres_lokalny_dozwolony_do_testow() -> None:
    assert (
        Settings(adresy_aplikacji={"nexus": "http://127.0.0.1:8930"})
        .adresy_aplikacji["nexus"]
        .endswith("8930")
    )


def test_wymiana_z_kluczem_aplikacji_bez_limitu_adresu(klient: TestClient) -> None:
    zle = {"grant_type": "refresh_token", "refresh_token": "nieznany", "client_id": WITRYNA}
    for _ in range(31):
        assert klient.post("/oauth/token", data=zle, headers=_klucz()).status_code == 400
    assert klient.post("/oauth/token", data=zle).status_code == 400
    for _ in range(30):
        klient.post("/oauth/token", data=zle)
    assert klient.post("/oauth/token", data=zle).status_code == 429
    assert klient.post("/oauth/token", data=zle, headers=_klucz()).status_code == 400


def test_rozliczenie_wymaga_klucza_i_konta(klient: TestClient, ustawienia: Settings) -> None:
    konto = _id(ustawienia, _konto(ustawienia))
    assert klient.get(f"/api/dostep/konta/{konto}/rozliczenie").status_code == 401
    assert klient.get(f"/api/dostep/konta/{konto}/rozliczenie", headers=_klucz("nxa_zly")).status_code == 401
    assert klient.get("/api/dostep/konta/nie-uuid/rozliczenie", headers=_klucz()).status_code == 422
    nieznane = klient.get(f"/api/dostep/konta/{uuid.uuid4()}/rozliczenie", headers=_klucz())
    assert nieznane.status_code == 404 and nieznane.json()["detail"] == "Nie ma takiego konta."
    zablokowane = _id(ustawienia, _konto(ustawienia, active=False))
    odpowiedz = klient.get(f"/api/dostep/konta/{zablokowane}/rozliczenie", headers=_klucz())
    assert odpowiedz.status_code == 409 and odpowiedz.json()["detail"] == "Konto jest zablokowane."


def test_rozliczenie_planu_i_grupy(klient: TestClient, ustawienia: Settings) -> None:
    konto = _id(ustawienia, _konto(ustawienia, plan="pro", status="aktywna"))
    odpowiedz = klient.get(f"/api/dostep/konta/{konto}/rozliczenie", headers=_klucz())
    assert odpowiedz.status_code == 200 and odpowiedz.headers["cache-control"] == "no-store"
    dane = odpowiedz.json()
    assert (dane["plan"], dane["status"], dane["probny"], dane["konto_probne"]) == (
        "pro",
        "aktywna",
        False,
        False,
    )
    assert dane["konto_rozliczeniowe"] == str(konto) and dane["grupa"] is None
    assert dane["kredyty"] == {"saldo": 0, "przydzielone": 0, "zuzyte": 0}
    assert dane["limity"]["zadania_rownolegle"] >= 1 and dane["limity"]["przestrzen_mb"] > 0
    grupa, zalozyciel, czlonek = _grupa_z_czlonkiem(ustawienia, "aktywna")
    czlonek_id, zalozyciel_id = _id(ustawienia, czlonek), _id(ustawienia, zalozyciel)
    dane = klient.get(f"/api/dostep/konta/{czlonek_id}/rozliczenie", headers=_klucz()).json()
    assert dane["plan"] == "zespol" and dane["konto_rozliczeniowe"] == str(zalozyciel_id)
    assert dane["grupa"] == {"id": str(grupa.id), "rola": "czlonek"}


def test_przed_zleceniem_daje_przydzial_startowy_raz(klient: TestClient, ustawienia: Settings) -> None:
    konto = _id(ustawienia, _konto(ustawienia))
    adres = f"/api/dostep/konta/{konto}/kredyty/przed-zleceniem"
    pierwsze = klient.post(adres, headers=_klucz())
    assert pierwsze.status_code == 200 and pierwsze.json()["wystarczy"] is True
    saldo = pierwsze.json()["kredyty"]["saldo"]
    assert saldo == aplikacje._kredyty_konta_probnego() == 300
    obciazenie = {"klucz": "przebieg:1", "kredyty": saldo, "opis": "Praca agenta"}
    assert (
        klient.post(
            f"/api/dostep/konta/{konto}/kredyty/obciazenia", json=obciazenie, headers=_klucz()
        ).json()["kredyty"]["saldo"]
        == 0
    )
    drugie = klient.post(adres, headers=_klucz()).json()
    assert drugie == {"wystarczy": False, "kredyty": {"saldo": 0, "przydzielone": 300, "zuzyte": 300}}
    assert (
        klient.post(f"/api/dostep/konta/{uuid.uuid4()}/kredyty/przed-zleceniem", headers=_klucz()).status_code
        == 404
    )
    assert klient.post(adres).status_code == 401
    zablokowane = _id(ustawienia, _konto(ustawienia, active=False))
    adres_zablokowanego = f"/api/dostep/konta/{zablokowane}/kredyty/przed-zleceniem"
    assert klient.post(adres_zablokowanego, headers=_klucz()).status_code == 409


def test_obciazenie_jednorazowe_po_kluczu_i_nie_ponizej_zera(
    klient: TestClient, ustawienia: Settings
) -> None:
    konto = _id(ustawienia, _konto(ustawienia))
    _w_bazie(ustawienia, lambda baza: kredyty.przydziel(baza, konto, 100, "plan", "Plan"))
    adres = f"/api/dostep/konta/{konto}/kredyty/obciazenia"
    run = str(uuid.uuid4())
    tresc = {
        "klucz": f"przebieg:{run}:0",
        "kredyty": 30,
        "opis": "Praca agenta",
        "przebieg": run,
        "szczegoly": {"a": 1},
    }
    pierwsze = klient.post(adres, json=tresc, headers=_klucz()).json()
    assert (pierwsze["zaksiegowane"], pierwsze["powtorzone"], pierwsze["kredyty"]["saldo"]) == (30, False, 70)
    powtorka = klient.post(adres, json=tresc, headers=_klucz()).json()
    assert (powtorka["zaksiegowane"], powtorka["powtorzone"], powtorka["kredyty"]["saldo"]) == (30, True, 70)
    ta_sama_nazwa_innej_aplikacji = klient.post(adres, json=tresc, headers=_klucz(KLUCZ_MAIL)).json()
    assert ta_sama_nazwa_innej_aplikacji["powtorzone"] is False
    reszta = klient.post(
        adres, json={**tresc, "klucz": "przebieg:2", "kredyty": 500}, headers=_klucz()
    ).json()
    assert (reszta["zaksiegowane"], reszta["kredyty"]["saldo"]) == (40, 0)

    async def ruchy(baza: Database) -> list[RuchKredytow]:
        async with baza.session() as session:
            return list((await session.scalars(select(RuchKredytow).where(RuchKredytow.zmiana < 0))).all())

    zapisane = _w_bazie(ustawienia, ruchy)
    assert sorted(ruch.klucz_aplikacji for ruch in zapisane) == sorted(
        [f"nexus-mail:przebieg:{run}:0", f"nexus:przebieg:{run}:0", "nexus:przebieg:2"]
    )
    pierwszy = next(ruch for ruch in zapisane if ruch.klucz_aplikacji == f"nexus:przebieg:{run}:0")
    assert pierwszy.run_id == uuid.UUID(run) and pierwszy.szczegoly == {
        "a": 1,
        "aplikacja": "nexus",
        "konto": str(konto),
    }


def test_obciazenie_czlonka_grupy_schodzi_z_zalozyciela(klient: TestClient, ustawienia: Settings) -> None:
    _, zalozyciel, czlonek = _grupa_z_czlonkiem(ustawienia, "aktywna")
    zalozyciel_id, czlonek_id = _id(ustawienia, zalozyciel), _id(ustawienia, czlonek)
    _w_bazie(ustawienia, lambda baza: kredyty.przydziel(baza, zalozyciel_id, 50, "plan", "Plan"))
    tresc = {"klucz": "k1", "kredyty": 20, "opis": "Praca agenta"}
    dane = klient.post(
        f"/api/dostep/konta/{czlonek_id}/kredyty/obciazenia", json=tresc, headers=_klucz()
    ).json()
    assert dane["konto_rozliczeniowe"] == str(zalozyciel_id) and dane["kredyty"]["saldo"] == 30
    assert _w_bazie(ustawienia, lambda baza: kredyty.stan(baza, czlonek_id)).saldo == 0


def test_obciazenie_konta_zablokowanego_i_nieznanego(klient: TestClient, ustawienia: Settings) -> None:
    zablokowane = _id(ustawienia, _konto(ustawienia, active=False))
    _w_bazie(ustawienia, lambda baza: kredyty.przydziel(baza, zablokowane, 10, "plan", "Plan"))
    tresc = {"klucz": "k1", "kredyty": 4, "opis": "Praca agenta"}
    odpowiedz = klient.post(
        f"/api/dostep/konta/{zablokowane}/kredyty/obciazenia", json=tresc, headers=_klucz()
    )
    assert odpowiedz.status_code == 200 and odpowiedz.json()["kredyty"]["saldo"] == 6
    nieznane = klient.post(
        f"/api/dostep/konta/{uuid.uuid4()}/kredyty/obciazenia", json=tresc, headers=_klucz()
    )
    assert nieznane.status_code == 404


@pytest.mark.parametrize(
    "tresc",
    [
        {"klucz": "", "kredyty": 1, "opis": "x"},
        {"klucz": "zly klucz", "kredyty": 1, "opis": "x"},
        {"klucz": "k", "kredyty": 0, "opis": "x"},
        {"klucz": "k", "kredyty": 1, "opis": ""},
    ],
)
def test_obciazenie_walidacja(klient: TestClient, ustawienia: Settings, tresc: dict) -> None:
    konto = _id(ustawienia, _konto(ustawienia))
    adres = f"/api/dostep/konta/{konto}/kredyty/obciazenia"
    assert klient.post(adres, json=tresc, headers=_klucz()).status_code == 422
    assert klient.post(adres, json={"klucz": "k", "kredyty": 1, "opis": "x"}).status_code == 401


def test_konto_probne_zakladane_i_usuwane(klient: TestClient, ustawienia: Settings) -> None:
    assert klient.post("/api/dostep/konta-probne").status_code == 401
    assert klient.post("/api/dostep/konta-probne", headers=_klucz(KLUCZ_MAIL)).status_code == 403
    odpowiedz = klient.post("/api/dostep/konta-probne", headers=_klucz())
    assert odpowiedz.status_code == 201
    dane = odpowiedz.json()
    assert dane["name"] == "Konto próbne"
    konto = uuid.UUID(dane["sub"])
    rozliczenie = klient.get(f"/api/dostep/konta/{konto}/rozliczenie", headers=_klucz()).json()
    assert rozliczenie["konto_probne"] is True and rozliczenie["kredyty"]["saldo"] == 300
    dostep_konta = klient.get(f"/api/dostep/konta/{konto}", headers=_klucz()).json()
    assert dostep_konta["dostep"] is True and dostep_konta["email_verified"] is False
    assert klient.delete(f"/api/dostep/konta-probne/{konto}", headers=_klucz(KLUCZ_MAIL)).status_code == 403
    usuniete = klient.delete(f"/api/dostep/konta-probne/{konto}", headers=_klucz())
    assert usuniete.status_code == 204 and usuniete.headers["cache-control"] == "no-store"

    async def pozostale(baza: Database) -> tuple[object, object, object]:
        async with baza.session() as session:
            return (
                await session.get(PortalUser, konto),
                await session.get(SaldoKredytow, konto),
                await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == str(konto))),
            )

    assert _w_bazie(ustawienia, pozostale) == (None, None, None)
    assert klient.delete(f"/api/dostep/konta-probne/{konto}", headers=_klucz()).status_code == 204


def test_usuniecie_konta_probnego_odrzucone(klient: TestClient, ustawienia: Settings) -> None:
    zwykle = _id(ustawienia, _konto(ustawienia))
    odpowiedz = klient.delete(f"/api/dostep/konta-probne/{zwykle}", headers=_klucz())
    assert odpowiedz.status_code == 409 and odpowiedz.json()["detail"] == "To nie jest konto próbne."
    probne = uuid.UUID(klient.post("/api/dostep/konta-probne", headers=_klucz()).json()["sub"])
    _zapisz(ustawienia, Subskrypcja(uzytkownik=str(probne), plan_kod="osobisty", status="aktywna"))
    odpowiedz = klient.delete(f"/api/dostep/konta-probne/{probne}", headers=_klucz())
    assert odpowiedz.status_code == 409 and "płatność" in odpowiedz.json()["detail"]
    zplatnoscia = uuid.UUID(klient.post("/api/dostep/konta-probne", headers=_klucz()).json()["sub"])
    _zapisz(
        ustawienia,
        Subskrypcja(
            uzytkownik=str(zplatnoscia), plan_kod="osobisty", status="brak", stripe_customer_id="cus_1"
        ),
    )
    assert klient.delete(f"/api/dostep/konta-probne/{zplatnoscia}", headers=_klucz()).status_code == 409


async def test_kolumna_klucza_dopisana_do_istniejacej_tabeli(tmp_path: Path) -> None:
    baza = Database(f"sqlite+aiosqlite:///{(tmp_path / 'stara.db').as_posix()}")
    async with baza.engine.begin() as polaczenie:
        await polaczenie.execute(
            text(
                "CREATE TABLE platnosci_kredyty_ruchy (id CHAR(32) PRIMARY KEY, owner_id CHAR(32),"
                " zmiana INTEGER, saldo_po BIGINT, powod VARCHAR(40), opis VARCHAR(200), run_id CHAR(32),"
                " szczegoly JSON,"
                " created_at DATETIME, klucz_stripe VARCHAR(80))"
            )
        )
    await baza.create_schema()
    konto = uuid.uuid4()
    await kredyty.przydziel(baza, konto, 5, "plan", "Plan")
    wynik = await aplikacje.kredyty.obciaz_raz(baza, konto, 2, "Praca", "nexus:k")
    assert (wynik.saldo, wynik.zaksiegowane, wynik.powtorzone) == (3, 2, False)
    assert (await kredyty.obciaz_raz(baza, konto, 2, "Praca", "nexus:k")).powtorzone is True
    await baza.close()


def test_klient_aplikacji_bez_adresu_nie_ma_adresow() -> None:
    from nexus_home.oidc.klienci import KLIENCI, AdresyKlienta, adresy_klienta

    witryna = KLIENCI[WITRYNA]
    assert adresy_klienta(witryna, WYSTAWCA, {}, {}) == AdresyKlienta((), ())
    assert adresy_klienta(witryna, WYSTAWCA, {}, {"nexus": ADRES_NEXUSA}) == AdresyKlienta(
        (POWROT_NEXUSA,), (POWROT_NEXUSA, f"{ADRES_NEXUSA}/")
    )
    desktop = KLIENCI["nexus-one-desktop"]
    powrot = f"{WYSTAWCA}/oauth/nexus-one/callback"
    assert adresy_klienta(desktop, WYSTAWCA, {}, {}) == AdresyKlienta((powrot,), (powrot,))


@pytest.mark.parametrize(
    ("plan", "domena"), [("probny", "example.com"), ("start", aplikacje.DOMENA_KONT_PROBNYCH)]
)
def test_usuniecie_wymaga_planu_i_adresu_konta_probnego(
    klient: TestClient, ustawienia: Settings, plan: str, domena: str
) -> None:
    konto = PortalUser(email=f"probny-x@{domena}", password_hash="x", name="x", plan=plan)
    _zapisz(ustawienia, konto)
    assert klient.delete(f"/api/dostep/konta-probne/{konto.id}", headers=_klucz()).status_code == 409


def test_usuniecie_konta_probnego_nie_rusza_cudzej_ksiegi(klient: TestClient, ustawienia: Settings) -> None:
    inne = _id(ustawienia, _konto(ustawienia))
    _w_bazie(ustawienia, lambda baza: kredyty.przydziel(baza, inne, 7, "plan", "Plan"))
    probne = klient.post("/api/dostep/konta-probne", headers=_klucz()).json()["sub"]
    assert klient.delete(f"/api/dostep/konta-probne/{probne}", headers=_klucz()).status_code == 204

    async def ruchy_innego(baza: Database) -> int:
        async with baza.session() as session:
            return len(
                (await session.scalars(select(RuchKredytow).where(RuchKredytow.owner_id == inne))).all()
            )

    assert _w_bazie(ustawienia, ruchy_innego) == 1


async def test_obciazenie_bez_salda_i_klucz_uzyty_przy_innym_koncie(tmp_path: Path) -> None:
    baza = Database(f"sqlite+aiosqlite:///{(tmp_path / 'k.db').as_posix()}")
    await baza.create_schema()
    pierwsze, drugie = uuid.uuid4(), uuid.uuid4()
    bez_salda = await kredyty.obciaz_raz(baza, pierwsze, 5, "x" * 300, "nexus:a")
    assert (bez_salda.saldo, bez_salda.zaksiegowane, bez_salda.powtorzone) == (0, 0, False)
    async with baza.session() as session:
        ruch = await session.scalar(select(RuchKredytow).where(RuchKredytow.klucz_aplikacji == "nexus:a"))
    assert ruch is not None and len(ruch.opis) == 200 and ruch.owner_id == pierwsze
    async with baza.session() as session:
        saldo = await session.get(SaldoKredytow, pierwsze)
    assert saldo is not None and (saldo.saldo, saldo.przydzielone, saldo.zuzyte) == (0, 0, 0)
    await kredyty.przydziel(baza, drugie, 9, "plan", "Plan")
    cudzy = await kredyty.obciaz_raz(baza, drugie, 5, "Praca", "nexus:a")
    assert (cudzy.saldo, cudzy.powtorzone) == (9, True)
    obcy_bez_salda = await kredyty.obciaz_raz(baza, uuid.uuid4(), 5, "Praca", "nexus:a")
    assert (obcy_bez_salda.saldo, obcy_bez_salda.powtorzone) == (0, True)
    await baza.close()


async def test_klucz_aplikacji_unikalny_w_nowej_bazie(tmp_path: Path) -> None:
    from sqlalchemy.exc import IntegrityError

    assert RuchKredytow.__table__.c.klucz_aplikacji.type.length == 160
    baza = Database(f"sqlite+aiosqlite:///{(tmp_path / 'u.db').as_posix()}")
    await baza.create_schema()
    wpis = {"zmiana": -1, "saldo_po": 0, "powod": "przebieg", "klucz_aplikacji": "nexus:x"}
    with pytest.raises(IntegrityError):
        async with baza.session() as session:
            session.add_all(
                [RuchKredytow(owner_id=uuid.uuid4(), **wpis), RuchKredytow(owner_id=uuid.uuid4(), **wpis)]
            )
    await baza.close()
