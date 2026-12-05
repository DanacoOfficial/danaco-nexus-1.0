# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/contract/accounts/test_settlement.py
# Responsibility:   Implements test_settlement.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Klient OIDC witryny Nexusa i usługi rozliczenia dla serwerów aplikacji — odpowiedzi zgodne z umową."""

from __future__ import annotations

import asyncio
import uuid
from urllib.parse import parse_qs, urlsplit

from nexus_home.db import Database
from nexus_home.payments import credits as kredyty

from conftest import ADRES_NEXUSA, KLUCZ_APLIKACJI, parametry_logowania, pkce, zaloguj

KLUCZ = {"Authorization": f"Bearer {KLUCZ_APLIKACJI}"}
WITRYNA = "nexus-web"
POWROT_WITRYNY = f"{ADRES_NEXUSA}/api/auth/home/powrot"


def _przydziel(ustawienia, konto: uuid.UUID, ile: int) -> None:
    async def przydziel() -> None:
        baza = Database(ustawienia.database_url)
        await kredyty.przydziel(baza, konto, ile, "plan", "Plan")
        await baza.close()

    asyncio.run(przydziel())


def test_logowanie_i_wylogowanie_witryny_nexusa(klient, odpowiedzi, zaloz_konto) -> None:
    email, konto = zaloz_konto("professional")
    zaloguj(klient, email)
    weryfikator, wyzwanie = pkce()
    parametry = parametry_logowania(
        wyzwanie, client_id=WITRYNA, redirect_uri=POWROT_WITRYNY, scope="openid email profile offline_access"
    )
    logowanie = klient.get("/oauth/authorize", params=parametry, follow_redirects=False)
    odpowiedzi.sprawdz("/oauth/authorize", "get", logowanie)
    assert logowanie.headers["location"].startswith(f"{POWROT_WITRYNY}?")
    kod = parse_qs(urlsplit(logowanie.headers["location"]).query)["code"][0]
    wymiana = klient.post(
        "/oauth/token",
        data={
            "grant_type": "authorization_code",
            "client_id": WITRYNA,
            "code": kod,
            "redirect_uri": POWROT_WITRYNY,
            "code_verifier": weryfikator,
        },
        headers=KLUCZ,
    )
    odpowiedzi.sprawdz("/oauth/token", "post", wymiana)
    tokeny = wymiana.json()
    odswiezenie = klient.post(
        "/oauth/token",
        data={"grant_type": "refresh_token", "client_id": WITRYNA, "refresh_token": tokeny["refresh_token"]},
        headers=KLUCZ,
    )
    odpowiedzi.sprawdz("/oauth/token", "post", odswiezenie)
    dostep = klient.get(
        "/api/dostep/ja",
        params={"aplikacja": "nexus"},
        headers={"Authorization": f"Bearer {odswiezenie.json()['access_token']}"},
    )
    odpowiedzi.sprawdz("/api/dostep/ja", "get", dostep)
    assert dostep.json()["sub"] == str(konto)
    wylogowanie = klient.get(
        "/oauth/end-session",
        params={"id_token_hint": tokeny["id_token"], "post_logout_redirect_uri": f"{ADRES_NEXUSA}/"},
        follow_redirects=False,
    )
    odpowiedzi.sprawdz("/oauth/end-session", "get", wylogowanie)
    assert wylogowanie.status_code == 302 and wylogowanie.headers["location"] == f"{ADRES_NEXUSA}/"


def test_rozliczenie_i_kredyty(klient, odpowiedzi, ustawienia, zaloz_konto) -> None:
    _, konto = zaloz_konto("professional")
    rozliczenie = klient.get(f"/api/dostep/konta/{konto}/rozliczenie", headers=KLUCZ)
    odpowiedzi.sprawdz("/api/dostep/konta/{konto_id}/rozliczenie", "get", rozliczenie)
    dane = rozliczenie.json()
    assert (dane["plan"], dane["uslugi"], dane["krotnosc_agenta"]) == ("professional", ["agent"], 5)
    assert (dane["grupa"], dane["konto_rozliczeniowe"]) == (None, str(konto))
    # Przydziału startowego nie ma: kredyty przychodzą z opłaconej faktury planu.
    przed = klient.post(f"/api/dostep/konta/{konto}/kredyty/przed-zleceniem", headers=KLUCZ)
    odpowiedzi.sprawdz("/api/dostep/konta/{konto_id}/kredyty/przed-zleceniem", "post", przed)
    assert przed.json()["wystarczy"] is False
    _przydziel(ustawienia, konto, 10)
    po_przydziale = klient.post(f"/api/dostep/konta/{konto}/kredyty/przed-zleceniem", headers=KLUCZ)
    odpowiedzi.sprawdz("/api/dostep/konta/{konto_id}/kredyty/przed-zleceniem", "post", po_przydziale)
    assert po_przydziale.json()["wystarczy"] is True
    tresc = {"klucz": "przebieg:umowa:1", "kredyty": 4, "opis": "Praca agenta", "przebieg": str(uuid.uuid4())}
    sciezka = "/api/dostep/konta/{konto_id}/kredyty/obciazenia"
    for powtorka in (False, True):
        obciazenie = klient.post(f"/api/dostep/konta/{konto}/kredyty/obciazenia", json=tresc, headers=KLUCZ)
        odpowiedzi.sprawdz(sciezka, "post", obciazenie)
        assert obciazenie.json()["powtorzone"] is powtorka and obciazenie.json()["zaksiegowane"] == 4


def test_bledy_rozliczenia(klient, odpowiedzi, zaloz_konto) -> None:
    _, zablokowane = zaloz_konto(active=False)
    nieznane = uuid.uuid4()
    przypadki = [
        ("/api/dostep/konta/{konto_id}/rozliczenie", "get", f"/api/dostep/konta/{nieznane}/rozliczenie", 404),
        (
            "/api/dostep/konta/{konto_id}/rozliczenie",
            "get",
            f"/api/dostep/konta/{zablokowane}/rozliczenie",
            409,
        ),
        ("/api/dostep/konta/{konto_id}/rozliczenie", "get", "/api/dostep/konta/x/rozliczenie", 422),
        (
            "/api/dostep/konta/{konto_id}/kredyty/przed-zleceniem",
            "post",
            f"/api/dostep/konta/{zablokowane}/kredyty/przed-zleceniem",
            409,
        ),
    ]
    for sciezka, metoda, adres, kod in przypadki:
        odpowiedz = klient.request(metoda.upper(), adres, headers=KLUCZ)
        assert odpowiedz.status_code == kod, (adres, odpowiedz.text)
        odpowiedzi.sprawdz(sciezka, metoda, odpowiedz)
    bez_klucza = klient.get(f"/api/dostep/konta/{nieznane}/rozliczenie")
    assert bez_klucza.status_code == 401
    odpowiedzi.sprawdz("/api/dostep/konta/{konto_id}/rozliczenie", "get", bez_klucza)
    sciezka = "/api/dostep/konta/{konto_id}/kredyty/obciazenia"
    zla_tresc = klient.post(
        f"/api/dostep/konta/{nieznane}/kredyty/obciazenia", json={"klucz": "", "kredyty": 0}, headers=KLUCZ
    )
    assert zla_tresc.status_code == 422
    odpowiedzi.sprawdz(sciezka, "post", zla_tresc)
    tresc = {"klucz": "k", "kredyty": 1, "opis": "x"}
    zly_identyfikator = klient.post("/api/dostep/konta/x/kredyty/obciazenia", json=tresc, headers=KLUCZ)
    assert zly_identyfikator.status_code == 422
    odpowiedzi.sprawdz(sciezka, "post", zly_identyfikator)
    brak_konta = klient.post(f"/api/dostep/konta/{nieznane}/kredyty/obciazenia", json=tresc, headers=KLUCZ)
    assert brak_konta.status_code == 404
    odpowiedzi.sprawdz(sciezka, "post", brak_konta)


def test_punktow_kont_probnych_nie_ma(klient) -> None:
    """Konta próbne usunięte (umowa planów z 07.10.2026): punktów nie ma w Home ani w umowie."""
    assert klient.post("/api/dostep/konta-probne", headers=KLUCZ).status_code in (404, 405)


def test_rozliczenie_konta_bez_planu(klient, odpowiedzi, zaloz_konto) -> None:
    _, konto = zaloz_konto()
    rozliczenie = klient.get(f"/api/dostep/konta/{konto}/rozliczenie", headers=KLUCZ)
    odpowiedzi.sprawdz("/api/dostep/konta/{konto_id}/rozliczenie", "get", rozliczenie)
    dane = rozliczenie.json()
    assert (dane["plan"], dane["uslugi"], dane["krotnosc_agenta"], dane["status"]) == ("free", [], 0, "brak")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
