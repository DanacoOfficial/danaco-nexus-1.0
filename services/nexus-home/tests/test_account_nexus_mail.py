# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_account_nexus_mail.py
# Responsibility:   Implements test_account_nexus_mail.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Konto zaczyna się w Home: adres ``@nexus.mail.pl`` ze skrzynką, rejestracja z aplikacji,
natychmiastowe usunięcie konta ze zdarzeniami do aplikacji i zachowanie danych po braku opłaty."""

from __future__ import annotations

import asyncio
import json
import uuid
from collections.abc import Iterator
from datetime import timedelta
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, quote, urlsplit

import httpx
import pytest
from fastapi.testclient import TestClient
from product_root import product_root
from sqlalchemy import select

from nexus_accounts import app_events as zdarzenia_aplikacji
from nexus_accounts import mailboxes as skrzynki_kont
from nexus_home import behavior_data as zachowanie_danych
from nexus_home.api.app import create_app
from nexus_home.config import Settings
from nexus_home.db import Database, utcnow
from nexus_home.models.accounts import PortalUser
from nexus_home.models.events_app import (
    CEL_MAIL,
    CEL_NEXUS,
    CEL_SYNC,
    TYP_DANE_PONAD_PLAN,
    TYP_KONTO_USUNIETE,
    ZdarzenieAplikacji,
)
from nexus_home.models.mail import WiadomoscPoczty
from nexus_home.models.sync import UsuniecieSync
from nexus_home.payments.model import STATUS_AKTYWNA, STATUS_ANULOWANA, Subskrypcja
from nexus_home.payments.plans import pozycja_katalogu
from nexus_home.payments.states import stan_sprzedazy

WYSTAWCA = "https://test.danaco-nexus.pl"
DOMENA = "nexus.mail.pl"
HASLO = "klient-portalu-2026"
HEADERS = {"X-Nexus-Request": "1"}
SEKRET_MAIL = "sekret-uslugi-mail"
SEKRET_NEXUS = "sekret-nexus"
SEKRET_SYNC = "sekret-sync"
# Osobne sekrety odbioru zdarzeń konta (nagłówek ``X-Nexus-Sekret``), inne niż sekrety pozostałych tras.
ZDARZENIA_NEXUS = "zdarzenia-nexus-sekret"
ZDARZENIA_SYNC = "zdarzenia-sync-sekret"
ZDARZENIA_MAIL = "zdarzenia-mail-sekret"


class AtrapaMail:
    """Płaszczyzna sterowania Nexus Mail: rejestr zapytań i zaprogramowane odpowiedzi."""

    def __init__(self) -> None:
        self.zapytania: list[httpx.Request] = []
        self.zalozenie = 201
        self.zajete: set[str] = set()
        # Reguły nazw ma Nexus Mail (jedno źródło): zastrzeżone i łudząco podobne zgłasza jego ``powod``.
        self.zastrzezone = {"postmaster": "reserved", "p0stmaster": "confusable"}
        self.usuniecie = 204

    def obsluz(self, zapytanie: httpx.Request) -> httpx.Response:
        self.zapytania.append(zapytanie)
        sciezka = zapytanie.url.path
        if sciezka.startswith("/v1/service/addresses/"):
            nazwa = sciezka.rsplit("/", 1)[1]
            if nazwa in self.zastrzezone:
                return httpx.Response(200, json={"dostepny": False, "powod": self.zastrzezone[nazwa]})
            if f"{nazwa}@{DOMENA}" in self.zajete:
                return httpx.Response(200, json={"dostepny": False, "powod": "taken"})
            return httpx.Response(200, json={"dostepny": True, "powod": None})
        if zapytanie.method == "DELETE" and sciezka.startswith("/v1/service/accounts/"):
            return httpx.Response(self.usuniecie)
        if sciezka.endswith("/mailbox"):
            tresc = json.loads(zapytanie.content)
            if self.zalozenie in (200, 201):
                return httpx.Response(
                    self.zalozenie,
                    json={"id": "mb-1", "adres": f"{tresc['nazwa']}@{DOMENA}", "sub": sciezka.split("/")[4]},
                )
            return httpx.Response(self.zalozenie, json={"blad": "x"})
        return httpx.Response(404)

    def zalozenia(self) -> list[httpx.Request]:
        return [z for z in self.zapytania if z.url.path.endswith("/mailbox") and z.method == "POST"]

    def usuniecia(self) -> list[httpx.Request]:
        return [z for z in self.zapytania if z.method == "DELETE"]


@pytest.fixture
def mail() -> AtrapaMail:
    return AtrapaMail()


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    for nazwa, wartosc in (
        ("mail", SEKRET_MAIL),
        ("nexus", SEKRET_NEXUS),
        ("sync", SEKRET_SYNC),
        ("zdarzenia-mail", ZDARZENIA_MAIL),
        ("zdarzenia-nexus", ZDARZENIA_NEXUS),
        ("zdarzenia-sync", ZDARZENIA_SYNC),
    ):
        (tmp_path / f"sekret-{nazwa}").write_text(wartosc, encoding="utf-8")
    return Settings(
        data_dir=tmp_path / "data",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'konta.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url=WYSTAWCA,
        poczta_domena_kont=DOMENA,
        mail_url="http://mail.test",
        mail_sekret_plik=tmp_path / "sekret-mail",
        nexus_url="http://nexus.test",
        nexus_sekret_plik=tmp_path / "sekret-nexus",
        sync_url="http://sync.test",
        sync_sekret_plik=tmp_path / "sekret-sync",
        zdarzenia_mail_sekret_plik=tmp_path / "sekret-zdarzenia-mail",
        zdarzenia_nexus_sekret_plik=tmp_path / "sekret-zdarzenia-nexus",
        zdarzenia_sync_sekret_plik=tmp_path / "sekret-zdarzenia-sync",
    )


@pytest.fixture
def client(settings: Settings, mail: AtrapaMail) -> Iterator[TestClient]:
    with TestClient(create_app(settings, dzienniki=False), base_url=WYSTAWCA) as test_client:
        test_client.app.state.mail_transport = httpx.MockTransport(mail.obsluz)  # type: ignore[attr-defined]
        yield test_client


def uruchom(settings: Settings, praca: Any) -> Any:
    async def run() -> Any:
        database = Database(settings.database_url)
        try:
            # Schemat jak przy starcie aplikacji; test bez klienta HTTP nie ma go inaczej.
            await database.create_schema()
            return await praca(database)
        finally:
            await database.close()

    return asyncio.run(run())


def rejestruj(client: TestClient, nazwa: str = "anna.nowak", **dodatkowe: Any) -> Any:
    tresc = {"nazwa": nazwa, "password": HASLO, "zgoda": True, "name": "Anna Nowak", **dodatkowe}
    return client.post("/api/account/registration", json=tresc, headers=HEADERS)


def wiersze(settings: Settings, model: Any) -> list[Any]:
    async def praca(database: Database) -> list[Any]:
        async with database.session() as session:
            return list((await session.scalars(select(model))).all())

    return uruchom(settings, praca)


# --- dostępność nazwy ------------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("nazwa", "dostepny", "powod"),
    [
        ("anna.nowak", True, None),
        ("postmaster", False, "zastrzezony"),
        ("p0stmaster", False, "zastrzezony"),
        ("ab", False, "zla_nazwa"),
        ("Zażółć", False, "zla_nazwa"),
        ("anna..nowak", False, "zla_nazwa"),
        ("12345", False, "zla_nazwa"),
    ],
)
def test_dostepnosc_stosuje_zasady_nazw(
    client: TestClient, nazwa: str, dostepny: bool, powod: str | None
) -> None:
    odpowiedz = client.get("/api/account/address/availability", params={"nazwa": nazwa})
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert odpowiedz.json() == {"dostepny": dostepny, "powod": powod}


def test_dostepnosc_pyta_nexus_mail_i_konta_home(client: TestClient, mail: AtrapaMail) -> None:
    mail.zajete.add(f"zajeta.w.mail@{DOMENA}")
    odpowiedz = client.get("/api/account/address/availability", params={"nazwa": "zajeta.w.mail"})
    assert odpowiedz.json() == {"dostepny": False, "powod": "zajety"}
    assert rejestruj(client).status_code == 201
    inna = client.get("/api/account/address/availability", params={"nazwa": "anna.nowak"})
    assert inna.json() == {"dostepny": False, "powod": "zajety"}


def test_dostepnosc_bez_odpowiedzi_poczty_opiera_sie_na_zasadach_i_kontach(
    client: TestClient, mail: AtrapaMail
) -> None:
    client.app.state.mail_transport = httpx.MockTransport(  # type: ignore[attr-defined]
        lambda zapytanie: (_ for _ in ()).throw(httpx.ConnectError("brak"))
    )
    odpowiedz = client.get("/api/account/address/availability", params={"nazwa": "wolna.nazwa"})
    assert odpowiedz.json()["dostepny"] is True


def test_dostepnosc_wymaga_nazwy_i_domeny_kont(client: TestClient, tmp_path: Path) -> None:
    assert client.get("/api/account/address/availability").status_code == 422
    bez_domeny = Settings(
        data_dir=tmp_path / "inne",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'inna.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
    )
    with TestClient(create_app(bez_domeny, dzienniki=False)) as inny:
        assert inny.get("/api/account/address/availability", params={"nazwa": "anna"}).status_code == 404
        assert inny.get("/api/account/state").json()["domena_kont"] == ""


def test_stan_podaje_domene_kont(client: TestClient) -> None:
    assert client.get("/api/account/state").json()["domena_kont"] == DOMENA


# --- rejestracja ----------------------------------------------------------------------------------------


def test_rejestracja_zaklada_skrzynke_a_konto_ma_adres_skrzynki(
    client: TestClient, settings: Settings, mail: AtrapaMail
) -> None:
    odpowiedz = rejestruj(client, "Anna.Nowak", email_kontaktowy="anna@example.com")
    assert odpowiedz.status_code == 201, odpowiedz.text
    dane = odpowiedz.json()
    assert dane["adres"] == f"anna.nowak@{DOMENA}" and dane["email"] == dane["adres"]
    assert dane["plan"] == "free" and dane["platnosc_url"] is None and dane["email_confirmed"] is True

    [zalozenie] = mail.zalozenia()
    assert zalozenie.url.path == f"/v1/service/accounts/{dane['id']}/mailbox"
    assert zalozenie.headers["authorization"] == f"Bearer {SEKRET_MAIL}"
    assert json.loads(zalozenie.content) == {"nazwa": "anna.nowak", "nazwa_wyswietlana": "Anna Nowak"}

    [konto] = wiersze(settings, PortalUser)
    assert str(konto.id) == dane["id"] and konto.adres_kontaktowy == "anna@example.com"
    # Adres w domenie kont jest skrzynką, więc odsyłacz potwierdzenia nie idzie na ten sam adres.
    assert wiersze(settings, WiadomoscPoczty) == []


def test_rejestracja_przyjmuje_nazwy_z_umowy_adres_i_captchaToken(client: TestClient) -> None:
    odpowiedz = client.post(
        "/api/account/registration",
        json={"adres": f"jan.kowalski@{DOMENA}", "password": HASLO, "zgoda": True, "captchaToken": ""},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 201 and odpowiedz.json()["adres"] == f"jan.kowalski@{DOMENA}"


def test_rejestracja_odrzuca_adres_spoza_domeny_kont(client: TestClient, mail: AtrapaMail) -> None:
    odpowiedz = client.post(
        "/api/account/registration",
        json={"adres": "anna@example.com", "password": HASLO, "zgoda": True},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 422 and DOMENA in odpowiedz.json()["detail"]
    assert mail.zalozenia() == []


def test_rejestracja_zastrzezonej_nazwy_to_409_bez_konta(
    client: TestClient, settings: Settings, mail: AtrapaMail
) -> None:
    odpowiedz = rejestruj(client, "postmaster")
    assert odpowiedz.status_code == 409
    assert mail.zalozenia() == [] and wiersze(settings, PortalUser) == []


def test_rejestracja_zajetej_nazwy_to_409(client: TestClient) -> None:
    assert rejestruj(client).status_code == 201
    client.cookies.clear()
    assert rejestruj(client).status_code == 409


def test_rejestracja_gdy_mail_zajal_adres_w_miedzyczasie_to_409_bez_konta(
    client: TestClient, settings: Settings, mail: AtrapaMail
) -> None:
    mail.zalozenie = 409
    odpowiedz = rejestruj(client)
    assert odpowiedz.status_code == 409
    assert wiersze(settings, PortalUser) == []


def test_rejestracja_bez_odpowiedzi_poczty_to_503_i_brak_konta(
    client: TestClient, settings: Settings, mail: AtrapaMail
) -> None:
    mail.zalozenie = 503
    odpowiedz = rejestruj(client)
    assert odpowiedz.status_code == 503
    assert odpowiedz.json()["kod"] == "poczta_niedostepna"
    assert wiersze(settings, PortalUser) == []
    assert client.get("/api/account/session").json() == {"konto": None}


def test_rejestracja_plan_platny_zostawia_plan_bezplatny_i_wskazuje_platnosc(client: TestClient) -> None:
    odpowiedz = rejestruj(client, plan="premium", okres="rok")
    assert odpowiedz.status_code == 201, odpowiedz.text
    dane = odpowiedz.json()
    assert dane["plan"] == "free"
    assert dane["plan_do_zakupu"] == {"plan": "premium", "okres": "rok"}
    assert dane["platnosc_url"] == f"{WYSTAWCA}/account/plans?plan=premium&okres=rok"
    assert dane["dalej"] == "/account/plans?plan=premium&okres=rok"


def test_rejestracja_z_aplikacji_z_planem_platnym_nie_gubi_powrotu_do_authorize(client: TestClient) -> None:
    powrot = "/oauth/authorize?response_type=code&client_id=nexus-one-desktop&state=s"
    dane = rejestruj(client, plan="premium", next=powrot).json()
    assert dane["dalej"] == powrot
    assert dane["platnosc_url"] == f"{WYSTAWCA}/account/plans?plan=premium&okres=miesiac"


def test_adres_konta_w_domenie_kont_nie_zmienia_sie_a_kontaktowy_tak(client: TestClient) -> None:
    rejestruj(client)
    odpowiedz = client.post(
        "/api/account/change-address",
        json={"nowy_email": "inny@example.com", "password": HASLO},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 409 and "skrzynką" in odpowiedz.json()["detail"]
    profil = client.patch(
        "/api/account/profile", json={"name": "Anna", "adres_kontaktowy": "Anna@Example.com"}, headers=HEADERS
    )
    assert profil.status_code == 200 and profil.json()["adres_kontaktowy"] == "anna@example.com"
    w_domenie = client.patch(
        "/api/account/profile", json={"name": "Anna", "adres_kontaktowy": f"x@{DOMENA}"}, headers=HEADERS
    )
    assert w_domenie.status_code == 422


def test_rejestracja_nieznany_plan_to_422(client: TestClient, settings: Settings, mail: AtrapaMail) -> None:
    assert rejestruj(client, plan="platynowy").status_code == 422
    assert mail.zalozenia() == [] and wiersze(settings, PortalUser) == []


def test_rejestracja_bez_domeny_kont_zostaje_przy_adresie_email(tmp_path: Path) -> None:
    bez_domeny = Settings(
        data_dir=tmp_path / "inne",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'inna.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
    )
    with TestClient(create_app(bez_domeny, dzienniki=False)) as inny:
        odpowiedz = inny.post(
            "/api/account/registration",
            json={"email": "klient@example.com", "password": HASLO, "zgoda": True},
            headers=HEADERS,
        )
    assert odpowiedz.status_code == 201 and odpowiedz.json()["email"] == "klient@example.com"


def test_lokalnie_tylko_format_nazwy_reszte_ocenia_nexus_mail() -> None:
    assert skrzynki_kont.powod_formatu("anna.nowak") is None
    assert skrzynki_kont.powod_formatu("a" * 41) == "za-dluga"
    assert skrzynki_kont.powod_formatu("rn") == "za-krotka"
    assert skrzynki_kont.powod_formatu("-anna") == "separatory"
    # Nazwy zastrzeżone i łudząco podobne Home zna wyłącznie z odpowiedzi Mail (jedno źródło reguł).
    assert skrzynki_kont.powod_formatu("admin") is None
    assert skrzynki_kont.powod_formatu("adrnin") is None


def test_dostepnosc_pyta_trase_uslugowa_mail_o_adres(client: TestClient, mail: AtrapaMail) -> None:
    client.get("/api/account/address/availability", params={"nazwa": "Anna.Nowak"})
    [zapytanie] = [z for z in mail.zapytania if z.url.path.startswith("/v1/service/addresses/")]
    assert zapytanie.url.path == "/v1/service/addresses/anna.nowak"
    assert zapytanie.headers["authorization"] == f"Bearer {SEKRET_MAIL}"


def test_komunikat_zajetego_adresu_mowi_o_rezerwacji_konta(client: TestClient, mail: AtrapaMail) -> None:
    mail.zajete.add(f"dawna.osoba@{DOMENA}")
    odpowiedz = rejestruj(client, "dawna.osoba")
    assert odpowiedz.status_code == 409 and "365 dni" in odpowiedz.json()["detail"]


# --- rezerwacja nazwy, kompensacja i odmowy trwałe -----------------------------------------------------


def test_rezerwacja_blokuje_nazwe_innej_rejestracji_a_po_rejestracji_zostaje_pusta(
    client: TestClient, settings: Settings
) -> None:
    from nexus_home.models.reservations_names import RezerwacjaNazwy

    inna = uuid.uuid4()

    async def rezerwuj(database: Database) -> None:
        await skrzynki_kont.zarezerwuj(database, "anna.nowak", inna)

    uruchom(settings, rezerwuj)
    assert rejestruj(client).status_code == 409
    uruchom(settings, lambda db: skrzynki_kont.zwolnij(db, "anna.nowak", inna))
    assert rejestruj(client).status_code == 201
    assert wiersze(settings, RezerwacjaNazwy) == []


def test_przerwana_rezerwacja_wygasa_i_nie_blokuje_nazwy(settings: Settings) -> None:
    from nexus_home.models.reservations_names import RezerwacjaNazwy

    async def praca(database: Database) -> list[Any]:
        async with database.session() as session:
            session.add(
                RezerwacjaNazwy(nazwa="stara", sub=uuid.uuid4(), wygasa_at=utcnow() - timedelta(minutes=1))
            )
        await skrzynki_kont.zarezerwuj(database, "stara", uuid.uuid4())
        async with database.session() as session:
            return list((await session.scalars(select(RezerwacjaNazwy))).all())

    assert len(uruchom(settings, praca)) == 1


def test_blad_zapisu_konta_po_zalozeniu_skrzynki_usuwa_skrzynke_i_zwalnia_rezerwacje(
    client: TestClient, settings: Settings, mail: AtrapaMail, monkeypatch: pytest.MonkeyPatch
) -> None:
    from nexus_accounts import accounts as modul_konta
    from nexus_home.models.reservations_names import RezerwacjaNazwy

    async def awaria(*argumenty: Any, **opcje: Any) -> Any:
        raise RuntimeError("awaria bazy po założeniu skrzynki")

    monkeypatch.setattr(modul_konta, "zaloz_sesje", awaria)
    with pytest.raises(RuntimeError):
        rejestruj(client)
    [zalozenie] = mail.zalozenia()
    [usuniecie] = mail.usuniecia()
    sub = zalozenie.url.path.split("/")[4]
    assert usuniecie.url.path == f"/v1/service/accounts/{sub}"
    assert wiersze(settings, PortalUser) == [] and wiersze(settings, RezerwacjaNazwy) == []


def test_odmowa_trwala_aplikacji_konczy_ponawianie_i_trafia_do_kontroli(
    client: TestClient, settings: Settings
) -> None:
    rejestruj(client)
    usun(client)
    odmowa = httpx.MockTransport(lambda zapytanie: httpx.Response(422))
    wynik = uruchom(settings, lambda db: zdarzenia_aplikacji.ponow_oczekujace(settings, db, odmowa))
    assert wynik == {"wykonane": 0, "bledy": 0, "odrzucone": 2}
    wpisy = wiersze(settings, ZdarzenieAplikacji)
    assert all(w.odrzucone and w.wykonane_at is None and "422" in w.ostatni_blad for w in wpisy)
    stan = uruchom(settings, lambda db: zdarzenia_aplikacji.stan_kolejki(db))
    assert stan["odrzucone"] == 2 and stan["oczekujace"] == 0
    # Zwykła wysyłka ich nie ponawia; polecenie ``ponow`` (wszystkie) tak, na przykład po wdrożeniu odbiorcy.
    ponowna = uruchom(settings, lambda db: zdarzenia_aplikacji.ponow_oczekujace(settings, db, odmowa))
    assert ponowna == {"wykonane": 0, "bledy": 0, "odrzucone": 0}
    dobry = httpx.MockTransport(lambda zapytanie: httpx.Response(200, json={"wykonano": False}))
    po_wdrozeniu = uruchom(
        settings, lambda db: zdarzenia_aplikacji.ponow_oczekujace(settings, db, dobry, wszystkie=True)
    )
    assert po_wdrozeniu["wykonane"] == 2
    assert not any(w.odrzucone for w in wiersze(settings, ZdarzenieAplikacji))


@pytest.mark.parametrize("kod", [400, 404, 410, 422])
def test_kody_odmowy_trwalej(kod: int) -> None:
    assert kod in zdarzenia_aplikacji.ODMOWY_TRWALE


def test_blokada_prawna_w_mail_to_ponowienie_a_nie_odmowa_trwala(
    client: TestClient, settings: Settings
) -> None:
    """Blokada prawna: Mail odpowiada na ``konto_usuniete`` 409 ``legal-hold`` do zdjęcia blokady."""
    rejestruj(client)
    usun(client)
    blokada = httpx.MockTransport(lambda zapytanie: httpx.Response(409, json={"kod": "legal-hold"}))
    wynik = uruchom(settings, lambda db: zdarzenia_aplikacji.ponow_oczekujace(settings, db, blokada))
    assert wynik == {"wykonane": 0, "bledy": 2, "odrzucone": 0}
    wpisy = wiersze(settings, ZdarzenieAplikacji)
    assert not any(w.odrzucone for w in wpisy) and 409 not in zdarzenia_aplikacji.ODMOWY_TRWALE
    # Wstrzymanie nie jest awarią: wraca raz na dobę, nie liczy prób i nie daje alarmu kontroli.
    assert all(w.proby == 0 and w.nastepna_at > utcnow() + timedelta(hours=23) for w in wpisy)
    stan = uruchom(settings, lambda db: zdarzenia_aplikacji.stan_kolejki(db))
    assert stan["wstrzymane"] == 2 and stan["zalegle"] == 0 and stan["po_limicie"] == 0


def test_osobne_sekrety_zdarzen_nie_sa_sekretami_innych_tras(settings: Settings) -> None:
    pliki = {
        settings.zdarzenia_nexus_sekret_plik,
        settings.zdarzenia_sync_sekret_plik,
        settings.zdarzenia_mail_sekret_plik,
    }
    assert len(pliki) == 3
    assert not pliki & {settings.nexus_sekret_plik, settings.sync_sekret_plik, settings.mail_sekret_plik}


def test_sso_nie_zaklada_nowych_kont_bez_wyboru_adresu() -> None:
    # Kod "adres_wybor" zwraca przebieg SSO przy ustawionej domenie kont (api/sso.py); komunikat ma strona.
    strona = product_root() / "strona/components/login-external/login-external.js"
    tresc = strona.read_text(encoding="utf-8")
    assert "adres_wybor" in tresc


# --- rejestracja z aplikacji (prompt=create) ---------------------------------------------------------------


def test_prompt_create_kieruje_na_formularz_rejestracji_z_powrotem_do_authorize(client: TestClient) -> None:
    parametry = {
        "response_type": "code",
        "client_id": "nexus-one-desktop",
        "redirect_uri": f"{WYSTAWCA}/oauth/nexus-one/callback",
        "scope": "openid",
        "state": "stan",
        "nonce": "jednorazowe",
        "code_challenge": "a" * 43,
        "code_challenge_method": "S256",
        "prompt": "create",
    }
    odpowiedz = client.get("/oauth/authorize", params=parametry, follow_redirects=False)
    assert odpowiedz.status_code == 302, odpowiedz.text
    adres = urlsplit(odpowiedz.headers["location"])
    assert adres.path == "/create-account"
    powrot = parse_qs(adres.query)["next"][0]
    assert powrot.startswith("/oauth/authorize?") and "prompt" not in parse_qs(urlsplit(powrot).query)
    assert len(powrot) <= 500
    assert quote(powrot, safe="") in odpowiedz.headers["location"]
    assert "create" in client.get("/.well-known/openid-configuration").json()["prompt_values_supported"]


def test_rejestracja_z_next_do_authorize_zwraca_ten_adres_bez_drugiego_logowania(client: TestClient) -> None:
    powrot = (
        f"/oauth/authorize?response_type=code&client_id=nexus-one-desktop&scope=openid&state=s&nonce=n"
        f"&redirect_uri={quote(WYSTAWCA + '/oauth/nexus-one/callback', safe='')}"
        f"&code_challenge={'a' * 43}&code_challenge_method=S256"
    )
    odpowiedz = rejestruj(client, next=powrot)
    assert odpowiedz.status_code == 201
    assert odpowiedz.json()["dalej"] == powrot
    assert client.get("/api/account/session").json()["konto"] is not None


# --- adres kontaktowy ------------------------------------------------------------------------------------


def test_wiadomosci_konta_wychodza_na_adres_kontaktowy(client: TestClient, settings: Settings) -> None:
    from nexus_accounts.mail import queue as kolejka

    dane = rejestruj(client, email_kontaktowy="anna@example.com").json()

    async def praca(database: Database) -> tuple[str, str]:
        async with database.session() as session:
            konto = await session.get(PortalUser, uuid.UUID(dane["id"]))
            na_login = WiadomoscPoczty(
                kod="haslo-zmienione", odbiorca=konto.email, zmienne={}, konto_id=konto.id
            )
            na_inny = WiadomoscPoczty(
                kod="zmiana-adresu", odbiorca="nowy@example.com", zmienne={}, konto_id=konto.id
            )
        return (
            await kolejka._adres_dostawy(database, na_login),
            await kolejka._adres_dostawy(database, na_inny),
        )

    assert uruchom(settings, praca) == ("anna@example.com", "nowy@example.com")


# --- usunięcie konta (35) ----------------------------------------------------------------------------------


class AtrapaStripe:
    def __init__(self, blad: bool = False, status: str = "active") -> None:
        self.anulowane: list[str] = []
        self.blad = blad
        self.status = status

    async def pobierz_subskrypcje(self, identyfikator: str) -> dict[str, Any]:
        from nexus_home.payments.client import BladStripe

        if self.blad:
            raise BladStripe("Stripe nie odpowiada", 502)
        return {"id": identyfikator, "status": self.status}

    async def anuluj_subskrypcje(self, identyfikator: str) -> dict[str, Any]:
        from nexus_home.payments.client import BladStripe

        if self.blad:
            raise BladStripe("Stripe nie odpowiada", 502)
        self.anulowane.append(identyfikator)
        return {"id": identyfikator, "status": "canceled"}


def usun(client: TestClient) -> Any:
    return client.request(
        "DELETE", "/api/account", json={"password": HASLO, "potwierdzenie": "USUWAM"}, headers=HEADERS
    )


def test_usuniecie_konta_zglasza_zdarzenia_nexusowi_mail_i_sync(
    client: TestClient, settings: Settings
) -> None:
    dane = rejestruj(client).json()
    assert usun(client).json() == {"ok": True}

    assert wiersze(settings, PortalUser) == []
    zdarzenia = {z.cel: z for z in wiersze(settings, ZdarzenieAplikacji)}
    assert set(zdarzenia) == {CEL_NEXUS, CEL_MAIL}
    for zdarzenie in zdarzenia.values():
        assert zdarzenie.typ == TYP_KONTO_USUNIETE == "konto_usuniete"
        assert zdarzenie.wykonane_at is None and str(zdarzenie.konto_id) == dane["id"]
    # Sync dostaje usunięcie istniejącą kolejką z umowy ``sync``.
    [sync] = wiersze(settings, UsuniecieSync)
    assert str(sync.owner_id) == dane["id"]
    # Konto w domenie kont traci skrzynkę razem z kontem, więc wiadomość o usunięciu nie ma dokąd wyjść.
    assert wiersze(settings, WiadomoscPoczty) == []


def test_usuniecie_konta_z_adresem_kontaktowym_wysyla_wiadomosc_na_ten_adres(
    client: TestClient, settings: Settings
) -> None:
    rejestruj(client, email_kontaktowy="anna@example.com")
    assert usun(client).status_code == 200
    [wiadomosc] = [w for w in wiersze(settings, WiadomoscPoczty) if w.kod == "konto-usuniete"]
    assert wiadomosc.odbiorca == "anna@example.com"


def _subskrypcja(settings: Settings, konto: str, **pola: Any) -> None:
    async def praca(database: Database) -> None:
        async with database.session() as session:
            session.add(Subskrypcja(uzytkownik=konto, **pola))

    uruchom(settings, praca)


def test_usuniecie_konta_konczy_odnawiana_subskrypcje_w_stripe_natychmiast(
    client: TestClient, settings: Settings
) -> None:
    dane = rejestruj(client).json()
    _subskrypcja(
        settings,
        dane["id"],
        plan_kod="premium",
        status=STATUS_AKTYWNA,
        okres="miesiac",
        stripe_customer_id="cus_1",
        stripe_subscription_id="sub_1",
    )
    stripe = AtrapaStripe()
    client.app.state.platnosci_klient = stripe  # type: ignore[attr-defined]
    assert usun(client).status_code == 200
    assert stripe.anulowane == ["sub_1"]
    assert wiersze(settings, PortalUser) == []


def test_usuniecie_konta_z_subskrypcja_juz_zakonczona_w_stripe_nie_wola_anulowania(
    client: TestClient, settings: Settings
) -> None:
    dane = rejestruj(client).json()
    _subskrypcja(
        settings,
        dane["id"],
        plan_kod="premium",
        status=STATUS_AKTYWNA,
        okres="miesiac",
        stripe_customer_id="cus_1",
        stripe_subscription_id="sub_1",
    )
    stripe = AtrapaStripe(status="canceled")
    client.app.state.platnosci_klient = stripe  # type: ignore[attr-defined]
    assert usun(client).status_code == 200
    assert stripe.anulowane == []


def test_usuniecie_konta_zostawia_konto_gdy_stripe_nie_konczy_subskrypcji(
    client: TestClient, settings: Settings
) -> None:
    dane = rejestruj(client).json()
    _subskrypcja(
        settings,
        dane["id"],
        plan_kod="premium",
        status=STATUS_AKTYWNA,
        okres="miesiac",
        stripe_customer_id="cus_1",
        stripe_subscription_id="sub_1",
    )
    client.app.state.platnosci_klient = AtrapaStripe(blad=True)  # type: ignore[attr-defined]
    odpowiedz = usun(client)
    assert odpowiedz.status_code == 502
    assert len(wiersze(settings, PortalUser)) == 1 and wiersze(settings, ZdarzenieAplikacji) == []


# --- wysyłka zdarzeń do aplikacji ---------------------------------------------------------------------------


def test_zdarzenia_ida_na_wewnetrzny_adres_z_sekretem_i_tym_samym_id(
    client: TestClient, settings: Settings
) -> None:
    rejestruj(client)
    usun(client)
    odebrane: list[httpx.Request] = []

    def odpowiedz(zapytanie: httpx.Request) -> httpx.Response:
        odebrane.append(zapytanie)
        return httpx.Response(200)

    wynik = uruchom(
        settings,
        lambda db: zdarzenia_aplikacji.ponow_oczekujace(settings, db, httpx.MockTransport(odpowiedz)),
    )
    assert wynik == {"wykonane": 2, "bledy": 0, "odrzucone": 0}
    adresy = {z.url.host: z for z in odebrane}
    assert set(adresy) == {"nexus.test", "mail.test"}
    for host, sekret, sciezka in (
        ("nexus.test", ZDARZENIA_NEXUS, "/api/internal/account-events"),
        ("mail.test", ZDARZENIA_MAIL, "/internal/account-events"),
    ):
        zapytanie = adresy[host]
        assert zapytanie.url.path == sciezka
        assert zapytanie.headers["x-nexus-sekret"] == sekret
        tresc = json.loads(zapytanie.content)
        assert set(tresc) == {"id", "zdarzenie", "sub", "czas"} and tresc["zdarzenie"] == "konto_usuniete"
        uuid.UUID(tresc["id"])
        uuid.UUID(tresc["sub"])
    assert all(z.wykonane_at is not None for z in wiersze(settings, ZdarzenieAplikacji))


def test_nieudane_zdarzenie_wraca_po_1_10_i_60_minutach_a_potem_co_godzine(
    client: TestClient, settings: Settings
) -> None:
    rejestruj(client)
    usun(client)
    assert [zdarzenia_aplikacji.przerwa(n) for n in (1, 2, 3, 4, 50)] == [
        timedelta(minutes=1),
        timedelta(minutes=10),
        timedelta(minutes=60),
        timedelta(minutes=60),
        timedelta(minutes=60),
    ]
    transport = httpx.MockTransport(lambda zapytanie: httpx.Response(500))
    wynik = uruchom(settings, lambda db: zdarzenia_aplikacji.ponow_oczekujace(settings, db, transport))
    assert wynik == {"wykonane": 0, "bledy": 2, "odrzucone": 0}
    wpisy = wiersze(settings, ZdarzenieAplikacji)
    assert all(w.proby == 1 and w.wykonane_at is None and "500" in w.ostatni_blad for w in wpisy)
    # Zdarzenie w przerwie nie jest wysyłane ponownie, dopóki nie minie jej termin.
    wynik = uruchom(settings, lambda db: zdarzenia_aplikacji.ponow_oczekujace(settings, db, transport))
    assert wynik == {"wykonane": 0, "bledy": 0, "odrzucone": 0}
    stan = uruchom(settings, lambda db: zdarzenia_aplikacji.stan_kolejki(db))
    assert stan["oczekujace"] == 2 and stan["zalegle"] == 0


def test_aplikacja_bez_adresu_lub_sekretu_dostaje_zdarzenie_dopiero_po_konfiguracji(
    client: TestClient, settings: Settings
) -> None:
    rejestruj(client)
    usun(client)
    bez_nexusa = settings.model_copy(update={"nexus_url": ""})
    assert zdarzenia_aplikacji.cele_dostepne(bez_nexusa) == {CEL_NEXUS: False, CEL_SYNC: True, CEL_MAIL: True}
    wynik = uruchom(
        settings,
        lambda db: zdarzenia_aplikacji.ponow_oczekujace(
            bez_nexusa, db, httpx.MockTransport(lambda zapytanie: httpx.Response(200))
        ),
    )
    assert wynik["wykonane"] == 1
    oczekujace = [w for w in wiersze(settings, ZdarzenieAplikacji) if w.wykonane_at is None]
    assert [w.cel for w in oczekujace] == [CEL_NEXUS]


# --- brak opłaty: zachowanie danych (36) -------------------------------------------------------------


def _anulowana(settings: Settings, konto: str) -> None:
    _subskrypcja(
        settings,
        konto,
        plan_kod="premium",
        status=STATUS_ANULOWANA,
        okres="miesiac",
        stripe_customer_id="cus_1",
        stripe_subscription_id="sub_1",
    )


def _przegladaj(settings: Settings, kiedy: Any) -> dict[str, int]:
    return uruchom(settings, lambda db: zachowanie_danych.przejrzyj(settings, db, kiedy))


def _subskrypcja_konta(settings: Settings) -> Subskrypcja:
    [rekord] = wiersze(settings, Subskrypcja)
    return rekord


def test_po_utracie_planu_dane_sa_zachowane_30_dni_a_potem_idzie_zdarzenie_do_wszystkich(
    client: TestClient, settings: Settings
) -> None:
    dane = rejestruj(client).json()
    _anulowana(settings, dane["id"])
    start = utcnow()

    assert _przegladaj(settings, start) == {"rozpoczete": 1, "zgloszone": 0, "przywrocone": 0}
    assert wiersze(settings, ZdarzenieAplikacji) == []
    # 29. dzień: nadal okres zachowania.
    assert _przegladaj(settings, start + timedelta(days=29))["zgloszone"] == 0
    # 30. dzień: zdarzenie do Nexusa, Sync i Mail, konto zostaje.
    wynik = _przegladaj(settings, start + timedelta(days=30))
    assert wynik == {"rozpoczete": 0, "zgloszone": 1, "przywrocone": 0}
    wpisy = {w.cel: w for w in wiersze(settings, ZdarzenieAplikacji)}
    assert set(wpisy) == {CEL_NEXUS, CEL_SYNC, CEL_MAIL}
    for wpis in wpisy.values():
        assert wpis.typ == TYP_DANE_PONAD_PLAN == "dane_ponad_plan_do_usuniecia"
        assert wpis.tresc["plan_docelowy"] == "free"
        assert wpis.tresc["limity"]["przestrzen_mb"] == pozycja_katalogu("free").przestrzen_mb
        assert set(wpis.tresc["limity"]) == {
            "zadania_rownolegle",
            "automatyzacje",
            "konta",
            "przestrzen_mb",
            "skrzynki",
            "wersjonowanie",
            "synchronizacja",
        }
    assert len(wiersze(settings, PortalUser)) == 1
    assert _subskrypcja_konta(settings).dane_usuniete_at is not None
    # Kolejny przegląd niczego nie dubluje.
    wynik = _przegladaj(settings, start + timedelta(days=31))
    assert wynik == {"rozpoczete": 0, "zgloszone": 0, "przywrocone": 0}
    assert len(wiersze(settings, ZdarzenieAplikacji)) == 3


def test_oplacenie_zaleglosci_przed_30_dniem_przedluza_plan_i_zeruje_odliczanie(
    client: TestClient, settings: Settings
) -> None:
    dane = rejestruj(client).json()
    _anulowana(settings, dane["id"])
    start = utcnow()
    _przegladaj(settings, start)

    async def oplac(database: Database) -> None:
        async with database.session() as session:
            rekord = await session.scalar(select(Subskrypcja))
            rekord.status = STATUS_AKTYWNA

    uruchom(settings, oplac)
    wynik = _przegladaj(settings, start + timedelta(days=20))
    assert wynik == {"rozpoczete": 0, "zgloszone": 0, "przywrocone": 1}
    assert _subskrypcja_konta(settings).wygasla_at is None
    assert _przegladaj(settings, start + timedelta(days=45))["zgloszone"] == 0
    assert wiersze(settings, ZdarzenieAplikacji) == []


def test_plan_bezplatny_i_konto_bez_subskrypcji_nie_uruchamiaja_odliczania(
    client: TestClient, settings: Settings
) -> None:
    dane = rejestruj(client).json()
    _subskrypcja(settings, dane["id"], plan_kod="free", status=STATUS_ANULOWANA)
    assert _przegladaj(settings, utcnow()) == {"rozpoczete": 0, "zgloszone": 0, "przywrocone": 0}


def test_komunikat_planu_podaje_dzien_konca_zachowania_danych(client: TestClient, settings: Settings) -> None:
    dane = rejestruj(client).json()
    _anulowana(settings, dane["id"])
    rekord = _subskrypcja_konta(settings)
    assert "Dane planu zachowamy" not in stan_sprzedazy(rekord, True).komunikat
    rekord.wygasla_at = utcnow()
    assert "Dane planu zachowamy do" in stan_sprzedazy(rekord, True).komunikat
    rekord.dane_usuniete_at = utcnow()
    assert "zostały usunięte" in stan_sprzedazy(rekord, True).komunikat


def test_kazde_wygasniecie_planu_ma_wlasne_zdarzenie() -> None:
    konto = uuid.UUID(int=1)
    pierwsze = zdarzenia_aplikacji.klucz_zdarzenia(CEL_MAIL, TYP_DANE_PONAD_PLAN, konto, "2026-11-01")
    drugie = zdarzenia_aplikacji.klucz_zdarzenia(CEL_MAIL, TYP_DANE_PONAD_PLAN, konto, "2027-02-01")
    assert pierwsze != drugie

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
