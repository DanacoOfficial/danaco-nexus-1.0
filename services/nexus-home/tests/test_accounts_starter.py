# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_accounts_starter.py
# Responsibility:   Implements test_accounts_starter.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Konta startowe wydania i plan ``pro_goscinny``.

Lista kont, hasła początkowe, wymuszona zmiana hasła.
"""

from __future__ import annotations

import asyncio
import json
import stat
import uuid
from collections.abc import Iterator
from datetime import timedelta
from pathlib import Path
from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from nexus_accounts import starter_accounts as konta_startowe
from nexus_home import behavior_data as zachowanie_danych
from nexus_home import cli
from nexus_home import plans_manual as plany_reczne
from nexus_home.api.app import create_app
from nexus_home.config import Settings
from nexus_home.db import Database, utcnow
from nexus_home.models.accounts import PortalUser
from nexus_home.payments import credits as kredyty
from nexus_home.payments.model import STATUS_ANULOWANA, Subskrypcja
from nexus_home.payments.permissions import limity_uzytkownika
from nexus_home.payments.plans import PLAN_PRO_GOSCINNY, PLANY_RECZNE, pozycja_katalogu

WYSTAWCA = "https://test.danaco-nexus.pl"
DOMENA = "nexus.mail.pl"
HEADERS = {"X-Nexus-Request": "1"}
WLASCICIEL = f"dnaharnowicz@{DOMENA}"
GOSC_1 = f"tnaharnowicz@{DOMENA}"
GOSC_2 = f"lszot@{DOMENA}"
LISTA = {
    "konta": [
        {"adres": WLASCICIEL, "plan": "bez_limitu"},
        {"adres": GOSC_1, "plan": "pro_goscinny"},
        {"adres": GOSC_2, "plan": "pro_goscinny"},
    ]
}


def poczta(zapytanie: httpx.Request) -> httpx.Response:
    """Atrapa Nexus Mail: zakłada każdą skrzynkę, każda nazwa jest wolna."""
    if zapytanie.url.path.startswith("/v1/service/addresses/"):
        return httpx.Response(200, json={"dostepny": True, "powod": None})
    if zapytanie.method == "POST" and zapytanie.url.path.endswith("/mailbox"):
        nazwa = json.loads(zapytanie.content)["nazwa"]
        return httpx.Response(201, json={"id": "mb", "adres": f"{nazwa}@{DOMENA}", "sub": "x"})
    return httpx.Response(204)


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    sekrety = tmp_path / "sekrety"
    sekrety.mkdir()
    (sekrety / "mail").write_text("klucz-uslugi", encoding="utf-8")
    plik = tmp_path / "konta-startowe.json"
    plik.write_text(json.dumps(LISTA), encoding="utf-8")
    return Settings(
        data_dir=tmp_path / "data",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'konta.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url=WYSTAWCA,
        poczta_domena_kont=DOMENA,
        mail_url="http://mail.test",
        mail_sekret_plik=sekrety / "mail",
        konta_startowe_plik=plik,
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings, dzienniki=False), base_url=WYSTAWCA) as test_client:
        test_client.app.state.mail_transport = httpx.MockTransport(poczta)  # type: ignore[attr-defined]
        yield test_client


def uruchom(settings: Settings, praca: Any) -> Any:
    async def run() -> Any:
        database = Database(settings.database_url)
        try:
            # Schemat jak w poleceniu `konta-startowe` (cli) i przy starcie aplikacji.
            await database.create_schema()
            return await praca(database)
        finally:
            await database.close()

    return asyncio.run(run())


def zaloz_wszystkie(settings: Settings) -> tuple[list[str], int]:
    pozycje = konta_startowe.wczytaj(settings.konta_startowe_plik, settings)
    return uruchom(
        settings,
        lambda db: konta_startowe.zaloz_wszystkie(db, settings, pozycje, httpx.MockTransport(poczta)),
    )


def haslo_z_pliku(settings: Settings, adres: str) -> str:
    pozycja = konta_startowe.PozycjaKonta(adres, "pro_goscinny")
    return konta_startowe.plik_hasla(settings, pozycja).read_text(encoding="utf-8").strip()


def konto(settings: Settings, adres: str) -> PortalUser:
    async def praca(database: Database) -> PortalUser:
        async with database.session() as session:
            wynik = await session.scalar(select(PortalUser).where(PortalUser.email == adres))
            assert wynik is not None
            return wynik

    return uruchom(settings, praca)


# --- plan pro_goscinny --------------------------------------------------------------------------------


def test_plan_gosciny_ma_limity_professional_ale_nie_jest_w_cenniku(client: TestClient) -> None:
    professional = pozycja_katalogu("professional")
    assert professional is not None
    assert PLAN_PRO_GOSCINNY.limity == professional.limity
    assert PLAN_PRO_GOSCINNY.krotnosc_agenta == professional.krotnosc_agenta
    assert PLAN_PRO_GOSCINNY.przestrzen_mb == professional.przestrzen_mb
    assert PLAN_PRO_GOSCINNY.wewnetrzny and "pro_goscinny" in PLANY_RECZNE
    kody = [plan["kod"] for plan in client.get("/api/account/payments/pricing").json()["plany"]]
    assert "pro_goscinny" not in kody and "bez_limitu" not in kody


def test_aplikacje_widza_plan_gosciny_jako_professional(settings: Settings) -> None:
    zaloz_wszystkie(settings)
    gosc = konto(settings, GOSC_1)
    limity = uruchom(settings, lambda db: limity_uzytkownika(db, str(gosc.id)))
    assert limity.plan == "professional" and limity.nazwa_planu == "Pro-gościnny"
    professional = pozycja_katalogu("professional")
    assert professional is not None and limity.uslugi == professional.uslugi
    assert limity.zadania_rownolegle == professional.limity["zadania_rownolegle"]


def test_plan_gosciny_nie_wchodzi_w_30_dni_po_braku_oplaty(settings: Settings) -> None:
    zaloz_wszystkie(settings)
    gosc = konto(settings, GOSC_1)

    async def anuluj(database: Database) -> None:
        async with database.session() as session:
            rekord = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == str(gosc.id)))
            rekord.status = STATUS_ANULOWANA

    uruchom(settings, anuluj)
    start = utcnow()
    for dzien in (0, 31, 60):
        moment = start + timedelta(days=dzien)
        wynik = uruchom(settings, lambda db, moment=moment: zachowanie_danych.przejrzyj(settings, db, moment))
        assert wynik == {"rozpoczete": 0, "zgloszone": 0, "przywrocone": 0}


def test_przydzial_planu_gosciennego_jest_raz_na_miesiac(settings: Settings) -> None:
    zaloz_wszystkie(settings)
    gosc = konto(settings, GOSC_1)
    teraz = utcnow()

    def saldo() -> int:
        return uruchom(settings, lambda db: kredyty.stan(db, gosc.id)).saldo

    po_nadaniu = saldo()
    assert po_nadaniu == PLAN_PRO_GOSCINNY.kredyty_okresowo
    uruchom(settings, lambda db: plany_reczne.odnow_przydzialy(db, teraz))
    assert saldo() == po_nadaniu
    nastepny = teraz + timedelta(days=32)
    uruchom(settings, lambda db: plany_reczne.odnow_przydzialy(db, nastepny))
    assert saldo() == 2 * PLAN_PRO_GOSCINNY.kredyty_okresowo
    uruchom(settings, lambda db: plany_reczne.odnow_przydzialy(db, nastepny))
    assert saldo() == 2 * PLAN_PRO_GOSCINNY.kredyty_okresowo


def test_polecenie_konto_plan_nadaje_plan_gosciny(
    settings: Settings, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    zaloz_wszystkie(settings)
    monkeypatch.setattr(cli, "get_settings", lambda: settings)
    assert cli.main(["konto", "plan", GOSC_1, "--cofnij", "--plan", "pro_goscinny"]) == 0
    assert "Plan free przywrócony" in capsys.readouterr().out
    assert cli.main(["konto", "plan", GOSC_1, "--plan", "pro_goscinny"]) == 0
    assert "Plan pro_goscinny nadany" in capsys.readouterr().out
    assert cli.main(["konto", "plan", GOSC_1, "--plan", "premium"]) == 1


# --- lista kont i konta startowe ----------------------------------------------------------------------------


def test_wczytywanie_listy_kont_odrzuca_bledy(settings: Settings, tmp_path: Path) -> None:
    def lista(tresc: Any) -> Path:
        plik = tmp_path / f"lista-{uuid.uuid4().hex}.json"
        plik.write_text(json.dumps(tresc), encoding="utf-8")
        return plik

    poprawna = konta_startowe.wczytaj(settings.konta_startowe_plik, settings)
    assert [p.adres for p in poprawna] == [WLASCICIEL, GOSC_1, GOSC_2]
    zle = [
        ({"konta": [{"adres": "anna@example.com", "plan": "pro_goscinny"}]}, "@nexus.mail.pl"),
        ({"konta": [{"adres": f"anna.nowak@{DOMENA}", "plan": "premium"}]}, "plan musi być"),
        ({"konta": [{"adres": f"ab@{DOMENA}", "plan": "bez_limitu"}]}, "co najmniej 3"),
        (
            {"konta": [{"adres": GOSC_1, "plan": "bez_limitu"}, {"adres": GOSC_1, "plan": "bez_limitu"}]},
            "drugi raz",
        ),
        ({"konta": []}, "niepustą listę"),
    ]
    for tresc, fragment in zle:
        with pytest.raises(konta_startowe.BladPlikuKont, match=fragment):
            konta_startowe.wczytaj(lista(tresc), settings)
    with pytest.raises(konta_startowe.BladPlikuKont, match="Nie można odczytać"):
        konta_startowe.wczytaj(tmp_path / "brak.json", settings)


def test_konta_startowe_zakladaja_trzy_konta_z_haslami_w_plikach_0600(settings: Settings) -> None:
    wiersze, bledy = zaloz_wszystkie(settings)
    assert bledy == 0 and len(wiersze) == 3
    hasla = set()
    for adres in (WLASCICIEL, GOSC_1, GOSC_2):
        pozycja = konta_startowe.PozycjaKonta(adres, "pro_goscinny")
        sciezka = konta_startowe.plik_hasla(settings, pozycja)
        assert stat.S_IMODE(sciezka.stat().st_mode) == 0o600
        haslo = sciezka.read_text(encoding="utf-8").strip()
        assert len(haslo) >= 32
        hasla.add(haslo)
        # Hasło nie trafia do wyjścia polecenia.
        assert all(haslo not in wiersz for wiersz in wiersze)
        zalozone = konto(settings, adres)
        assert zalozone.haslo_do_zmiany is True and zalozone.email_confirmed_at is not None
    assert len(hasla) == 3


def test_konta_startowe_ustawiaja_plany(settings: Settings) -> None:
    zaloz_wszystkie(settings)

    async def plany(database: Database) -> dict[str, str]:
        async with database.session() as session:
            wiersze = (await session.scalars(select(Subskrypcja))).all()
            wlasciciele = {str(k.id): k.email for k in (await session.scalars(select(PortalUser))).all()}
        return {wlasciciele[w.uzytkownik]: w.plan_kod for w in wiersze}

    assert uruchom(settings, plany) == {
        WLASCICIEL: "bez_limitu",
        GOSC_1: "pro_goscinny",
        GOSC_2: "pro_goscinny",
    }


def test_konta_startowe_sa_idempotentne_i_nie_zmieniaja_hasla(settings: Settings) -> None:
    zaloz_wszystkie(settings)
    przed = {a: haslo_z_pliku(settings, a) for a in (WLASCICIEL, GOSC_1, GOSC_2)}
    wiersze, bledy = zaloz_wszystkie(settings)
    assert bledy == 0 and all("konto już jest" in wiersz for wiersz in wiersze)
    assert {a: haslo_z_pliku(settings, a) for a in przed} == przed


def test_konto_startowe_musi_zmienic_haslo_przed_praca_w_aplikacji(
    client: TestClient, settings: Settings
) -> None:
    zaloz_wszystkie(settings)
    haslo = haslo_z_pliku(settings, GOSC_1)
    logowanie = client.post(
        "/api/account/login", json={"email": GOSC_1, "password": haslo}, headers=HEADERS
    )
    assert logowanie.status_code == 200, logowanie.text
    assert logowanie.json()["dalej"] == "/account#bezpieczenstwo"
    assert logowanie.json()["haslo_do_zmiany"] is True
    assert client.get("/api/account/me").status_code == 200
    zablokowane = client.get("/api/account/devices")
    assert zablokowane.status_code == 403 and "hasło początkowe" in zablokowane.json()["detail"]
    nowe = "wlasne-haslo-do-konta-2026"
    zmiana = client.post(
        "/api/account/password", json={"current_password": haslo, "new_password": nowe}, headers=HEADERS
    )
    assert zmiana.status_code == 200, zmiana.text
    assert client.get("/api/account/devices").status_code == 200
    assert konto(settings, GOSC_1).haslo_do_zmiany is False


def test_authorize_konta_z_haslem_poczatkowym_kieruje_do_zmiany_hasla(
    client: TestClient, settings: Settings
) -> None:
    zaloz_wszystkie(settings)
    haslo = haslo_z_pliku(settings, GOSC_2)
    client.post("/api/account/login", json={"email": GOSC_2, "password": haslo}, headers=HEADERS)
    parametry = {
        "response_type": "code",
        "client_id": "nexus-one-desktop",
        "redirect_uri": f"{WYSTAWCA}/oauth/nexus-one/callback",
        "scope": "openid",
        "state": "s",
        "nonce": "n",
        "code_challenge": "a" * 43,
        "code_challenge_method": "S256",
    }
    odpowiedz = client.get("/oauth/authorize", params=parametry, follow_redirects=False)
    assert odpowiedz.status_code == 302 and odpowiedz.headers["location"] == "/account#bezpieczenstwo"


def test_blad_poczty_nie_zostawia_konta_i_pokazuje_blad(settings: Settings) -> None:
    pozycje = konta_startowe.wczytaj(settings.konta_startowe_plik, settings)

    def niedostepna(zapytanie: httpx.Request) -> httpx.Response:
        return httpx.Response(503) if zapytanie.url.path.endswith("/mailbox") else httpx.Response(204)

    wiersze, bledy = uruchom(
        settings,
        lambda db: konta_startowe.zaloz_wszystkie(db, settings, pozycje, httpx.MockTransport(niedostepna)),
    )
    assert bledy == 3 and all("BŁĄD" in wiersz for wiersz in wiersze)

    async def liczba(database: Database) -> int:
        async with database.session() as session:
            return len((await session.scalars(select(PortalUser))).all())

    assert uruchom(settings, liczba) == 0


def test_polecenie_konta_startowe_nie_wypisuje_hasel(
    settings: Settings, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setattr(cli, "get_settings", lambda: settings)
    monkeypatch.setattr(konta_startowe.skrzynki_kont, "zaloz_skrzynke", _zaloz_skrzynke_atrapa)
    monkeypatch.setattr(konta_startowe.skrzynki_kont, "_powod_mail", _wolna_nazwa)
    assert cli.main(["konta-startowe"]) == 0
    wyjscie = capsys.readouterr().out
    for adres in (WLASCICIEL, GOSC_1, GOSC_2):
        assert adres in wyjscie and haslo_z_pliku(settings, adres) not in wyjscie


async def _zaloz_skrzynke_atrapa(settings: Settings, konto: uuid.UUID, nazwa: str, *_: Any, **__: Any) -> str:
    return f"{nazwa}@{DOMENA}"


async def _wolna_nazwa(*_: Any, **__: Any) -> None:
    return None


def test_nieudane_zalozenie_konta_nie_nadpisuje_pliku_hasla_i_nie_zostawia_sladu(settings: Settings) -> None:
    pozycje = konta_startowe.wczytaj(settings.konta_startowe_plik, settings)
    sciezka = konta_startowe.plik_hasla(settings, pozycje[0])
    sciezka.parent.mkdir(parents=True, exist_ok=True)
    sciezka.write_text("haslo-juz-istniejacego-konta\n", encoding="utf-8")

    def awaria(request: httpx.Request) -> httpx.Response:
        return httpx.Response(503, json={"detail": "niedostępny"})

    wiersze, bledy = uruchom(
        settings,
        lambda db: konta_startowe.zaloz_wszystkie(db, settings, pozycje[:1], httpx.MockTransport(awaria)),
    )

    assert bledy == 1 and "BŁĄD" in wiersze[0]
    assert sciezka.read_text(encoding="utf-8") == "haslo-juz-istniejacego-konta\n"
    assert sorted(p.name for p in sciezka.parent.glob("*.tmp")) == []

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
