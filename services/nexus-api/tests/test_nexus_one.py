# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_nexus_one.py
# Responsibility:   Implements test_nexus_one.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Token Nexus One z Nexus Home w API asystenta i chmury: zakresy, odbiorca, 402, uprawnienia, SSE."""

from __future__ import annotations

import asyncio
import json
import time
import uuid
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from home_mock import ADRES, AtrapaHome
from session_help import zaloguj
from sqlalchemy import select

from nexus.api.app import create_app
from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Database, Message, Run, RunEvent
from nexus.home import asset as zasob

WYSTAWCA = "https://test.danaco-nexus.pl"
HEADERS = {"X-Nexus-Request": "1"}
ZAKUP = f"{ADRES}/account?z=nexus-one"


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url=WYSTAWCA,
        chmura_public_url="",
        redis_url="",
        voice_warm_up=False,
        voice_stt_model_dir=tmp_path / "brak-modelu",
        voice_tts_dir=tmp_path / "brak-glosow",
        voice_google_key_file=tmp_path / "brak-klucza-google",
        qdrant_url="http://127.0.0.1:1",
        agent_piaskownica=False,
    )


def _baza(settings: Settings, zadanie):  # type: ignore[no-untyped-def]
    async def wykonaj():  # type: ignore[no-untyped-def]
        database = Database(settings.database_url)
        await database.create_schema()
        try:
            return await zadanie(database)
        finally:
            await database.close()

    return asyncio.run(wykonaj())


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings), base_url=WYSTAWCA) as test_client:
        yield test_client


def _bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _konto(home: AtrapaHome, plan: str | None = "professional", **pola: object) -> uuid.UUID:
    """Konto Home z planem dającym usługę Nexus (``plan=None`` — konto bez usługi)."""
    return home.konto(plan=plan or "premium", nexus_active=plan is not None, **pola).sub


def test_brak_tokenu_zly_token_zly_odbiorca_i_zakres(client: TestClient, home: AtrapaHome) -> None:
    konto = _konto(home)
    assert client.get("/api/conversations").status_code == 401
    assert client.get("/api/conversations", headers=_bearer("eyJ.zly.token")).status_code == 401
    assert client.get("/api/conversations", headers=_bearer(home.token_dostepu(konto))).status_code == 200
    sync = home.token_dostepu(konto, "nexus.sync", aud="nexus-one-sync")
    assert client.get("/api/conversations", headers=_bearer(sync)).status_code == 401
    waski = client.get("/api/conversations", headers=_bearer(home.token_dostepu(konto, "nexus.cloud")))
    assert waski.status_code == 403 and 'error="insufficient_scope"' in waski.headers["www-authenticate"]


def test_wygasly_i_obcy_token_to_401(client: TestClient, home: AtrapaHome) -> None:
    konto = _konto(home)
    teraz = int(time.time())
    wygasly = home.podpisz(
        {
            "iss": ADRES,
            "sub": str(konto),
            "aud": "nexus-api",
            "scope": "nexus.assistant",
            "sid": str(uuid.uuid4()),
            "jti": "j",
            "iat": teraz - 3600,
            "exp": teraz - 1800,
        },
        "at+jwt",
    )
    assert client.get("/api/conversations", headers=_bearer(wygasly)).status_code == 401
    obcy_wystawca = home.podpisz(
        {
            "iss": "https://obcy.example",
            "sub": str(konto),
            "aud": "nexus-api",
            "scope": "nexus.assistant",
            "sid": str(uuid.uuid4()),
            "jti": "j",
            "iat": teraz,
            "exp": teraz + 600,
        },
        "at+jwt",
    )
    assert client.get("/api/conversations", headers=_bearer(obcy_wystawca)).status_code == 401


def test_token_nie_otwiera_innych_czesci_api(client: TestClient, home: AtrapaHome) -> None:
    naglowek = _bearer(home.token_dostepu(_konto(home)))
    sciezki = ("/api/devices", "/api/account/sessions", "/api/storage/directories", "/api/mail/mailboxes")
    for sciezka in sciezki:
        assert client.get(sciezka, headers=naglowek).status_code == 401, sciezka


def test_token_na_chmurze_wymaga_zakresu_i_planu(client: TestClient, home: AtrapaHome) -> None:
    bez_planu = _bearer(home.token_dostepu(_konto(home, None)))
    odpowiedz = client.get("/api/cloud/space", headers=bez_planu)
    assert odpowiedz.status_code == 402 and odpowiedz.json()["kod"] == "wymagana_usluga_nexus"
    tylko_asystent = _bearer(home.token_dostepu(_konto(home), "nexus.assistant"))
    assert client.get("/api/cloud/space", headers=tylko_asystent).status_code == 403


def test_402_bez_aktywnego_planu(client: TestClient, home: AtrapaHome) -> None:
    naglowek = _bearer(home.token_dostepu(_konto(home, None)))
    for metoda, sciezka in (
        ("get", "/api/conversations"),
        ("post", "/api/conversations"),
        ("get", f"/api/conversations/{uuid.uuid4()}"),
        ("post", f"/api/conversations/{uuid.uuid4()}/messages"),
        ("get", f"/api/runs/{uuid.uuid4()}"),
        ("get", f"/api/runs/{uuid.uuid4()}/events"),
        ("post", f"/api/runs/{uuid.uuid4()}/cancel"),
    ):
        odpowiedz = getattr(client, metoda)(sciezka, headers=naglowek)
        assert odpowiedz.status_code == 402, (sciezka, odpowiedz.text)
        dane = odpowiedz.json()
        assert (dane["kod"], dane["zakup_url"]) == ("wymagana_usluga_nexus", ZAKUP) and dane["komunikat"]


def test_konto_bez_planu_bez_uslugi_nexus_one(client: TestClient, home: AtrapaHome) -> None:
    bez_planu = home.bez_planu()
    naglowek = _bearer(home.token_dostepu(bez_planu.sub))
    odpowiedz = client.get("/api/conversations", headers=naglowek)
    assert odpowiedz.status_code == 402 and odpowiedz.json()["zakup_url"] == ZAKUP
    uprawnienia = client.get("/api/nexus-one/permissions", headers=naglowek).json()
    assert uprawnienia["aktywny"] is False and uprawnienia["kredyty"] is None


def test_odsylacz_zakupu_niesie_aplikacje_klienta(client: TestClient, home: AtrapaHome) -> None:
    bez_planu = home.bez_planu().sub
    for klient, zrodlo in (("nexus-mail-mobile", "nexus-mail"), ("nexus-one-desktop", "nexus-one")):
        naglowek = _bearer(home.token_dostepu(bez_planu, klient=klient))
        odpowiedz = client.get("/api/conversations", headers=naglowek)
        assert odpowiedz.status_code == 402 and odpowiedz.json()["zakup_url"] == f"{ADRES}/account?z={zrodlo}"


def test_zrodlo_rozmowy_zalezy_od_klienta_tokenu(client: TestClient, home: AtrapaHome) -> None:
    konto = _konto(home, saldo=50)
    z_poczty = _bearer(home.token_dostepu(konto, klient="nexus-mail-web"))
    z_poczty_rozmowa = client.post("/api/conversations", json={"title": "Z poczty"}, headers=z_poczty)
    assert z_poczty_rozmowa.status_code == 201 and z_poczty_rozmowa.json()["zrodlo"] == "nexus-mail"
    z_przegladarki = _bearer(home.token_dostepu(konto, klient="nexus-one-desktop"))
    przegladarka = client.post("/api/conversations", json={"title": "Z przeglądarki"}, headers=z_przegladarki)
    assert przegladarka.json()["zrodlo"] == "nexus-one"
    lista = client.get("/api/conversations", headers=z_poczty).json()
    assert {w["id"]: w["zrodlo"] for w in lista} == {
        z_poczty_rozmowa.json()["id"]: "nexus-mail",
        przegladarka.json()["id"]: "nexus-one",
    }


def test_sesja_przegladarki_bez_planu_dziala_po_staremu(client: TestClient, home: AtrapaHome) -> None:
    zaloguj(client, _konto(home, None))
    assert client.get("/api/conversations").status_code == 200
    assert client.post("/api/conversations", json={}, headers=HEADERS).json()["zrodlo"] == ""


def test_rozmowa_z_przegladarki_jest_widoczna_w_nexusie(
    client: TestClient, settings: Settings, home: AtrapaHome
) -> None:
    konto = _konto(home, saldo=50)
    naglowek = _bearer(home.token_dostepu(konto))
    utworzona = client.post("/api/conversations", json={"title": "Z przeglądarki"}, headers=naglowek)
    assert utworzona.status_code == 201 and utworzona.json()["zrodlo"] == "nexus-one"
    rozmowa = utworzona.json()["id"]
    wiadomosc = client.post(
        f"/api/conversations/{rozmowa}/messages",
        json={
            "text": "Streść tę stronę",
            "kontekst_strony": {
                "adres": "https://example.com/a",
                "tytul": "Artykuł",
                "tekst": "Treść artykułu.",
            },
        },
        headers=naglowek,
    )
    assert wiadomosc.status_code == 202, wiadomosc.text
    zaloguj(client, konto)
    lista = client.get("/api/conversations").json()
    assert [(w["id"], w["zrodlo"]) for w in lista] == [(rozmowa, "nexus-one")]

    async def tresc(database: Database) -> tuple[str, dict]:
        async with database.session() as session:
            wpis = await session.scalar(select(Message).where(Message.conversation_id == uuid.UUID(rozmowa)))
        return wpis.content[0]["text"], wpis.meta

    zawartosc, meta = _baza(settings, tresc)
    assert zawartosc.startswith("Streść tę stronę") and "adres: https://example.com/a" in zawartosc
    assert meta["zrodlo"] == "nexus-one" and meta["kontekst_strony"]["tytul"] == "Artykuł"
    assert "Treść artykułu." not in json.dumps(meta)


def test_brak_kredytow_ma_wlasny_kod(client: TestClient, home: AtrapaHome) -> None:
    konto = _konto(home, saldo=0)
    naglowek = _bearer(home.token_dostepu(konto))
    rozmowa = client.post("/api/conversations", json={}, headers=naglowek).json()["id"]
    odpowiedz = client.post(
        f"/api/conversations/{rozmowa}/messages", json={"text": "Cześć"}, headers=naglowek
    )
    assert odpowiedz.status_code == 402
    assert odpowiedz.json()["kod"] == "brak_kredytow" and odpowiedz.json()["zakup_url"] == ZAKUP
    zaloguj(client, konto)
    stara = client.post(f"/api/conversations/{rozmowa}/messages", json={"text": "Cześć"}, headers=HEADERS)
    assert stara.status_code == 402 and "kod" not in stara.json() and stara.json()["detail"]


def test_sse_z_tokenem(client: TestClient, settings: Settings, home: AtrapaHome) -> None:
    konto = _konto(home, "premium")
    naglowek = _bearer(home.token_dostepu(konto))
    rozmowa = client.post("/api/conversations", json={}, headers=naglowek).json()["id"]

    async def przebieg(database: Database) -> str:
        run = Run(conversation_id=uuid.UUID(rozmowa), status="done")
        async with database.session() as session:
            session.add(run)
            await session.flush()
            session.add(RunEvent(run_id=run.id, type="run.started", data={}))
            session.add(RunEvent(run_id=run.id, type="text.delta", data={"text": "Witaj"}))
            session.add(RunEvent(run_id=run.id, type="run.completed", data={"error": "", "usage": {}}))
        return str(run.id)

    run_id = _baza(settings, przebieg)
    with client.stream("GET", f"/api/runs/{run_id}/events", headers=naglowek) as strumien:
        assert strumien.status_code == 200
        ramki = [linia for linia in strumien.iter_lines() if linia.startswith(("event:", "data:"))]
    assert ramki[0] == "event: run.started" and ramki[-2] == "event: run.completed"
    obcy = _bearer(home.token_dostepu(_konto(home)))
    assert client.get(f"/api/runs/{run_id}", headers=obcy).status_code == 404
    assert client.get(f"/api/runs/{run_id}", headers=naglowek).json()["status"] == "done"


def test_wylogowane_urzadzenie_traci_dostep_po_odswiezeniu_decyzji(
    client: TestClient, home: AtrapaHome
) -> None:
    konto = _konto(home)
    sid = str(uuid.uuid4())
    naglowek = _bearer(home.token_dostepu(konto, sid=sid))
    assert client.get("/api/conversations", headers=naglowek).status_code == 200
    home.wylogowane_rodziny.add(sid)
    assert client.get("/api/conversations", headers=naglowek).status_code == 200, "decyzja Home pamiętana"
    zasob.wyczysc_pamiec()
    assert client.get("/api/conversations", headers=naglowek).status_code == 401


def test_home_niedostepny_przy_sprawdzeniu_tokenu(client: TestClient, home: AtrapaHome) -> None:
    naglowek = _bearer(home.token_dostepu(_konto(home)))
    assert client.get("/api/conversations", headers=naglowek).status_code == 200
    zasob.wyczysc_pamiec()
    home.awaria = True
    odpowiedz = client.get("/api/conversations", headers=naglowek)
    assert (
        odpowiedz.status_code == 503
        and 'error="temporarily_unavailable"' in odpowiedz.headers["www-authenticate"]
    )


@pytest.mark.parametrize(
    ("plan", "aktywny"), [("premium", True), ("professional", True), ("ultra", True), (None, False)]
)
def test_uprawnienia_wedlug_planu(
    client: TestClient, home: AtrapaHome, plan: str | None, aktywny: bool
) -> None:
    konto = _konto(home, plan, saldo=42)
    odpowiedz = client.get("/api/nexus-one/permissions", headers=_bearer(home.token_dostepu(konto)))
    assert odpowiedz.status_code == 200
    assert odpowiedz.json() == {
        "plan": plan,
        "aktywny": aktywny,
        "asystent": aktywny,
        "chmura": aktywny,
        "kredyty": 42 if aktywny else None,
        "zakup_url": ZAKUP,
    }


def test_uprawnienia_bez_bearer_i_zakresu(client: TestClient, home: AtrapaHome) -> None:
    konto = _konto(home)
    assert client.get("/api/nexus-one/permissions").status_code == 401
    tozsamosc = home.token_dostepu(konto, "openid email")
    assert client.get("/api/nexus-one/permissions", headers=_bearer(tozsamosc)).status_code == 403
    sync = home.token_dostepu(konto, "openid nexus.sync", aud="nexus-one-sync")
    assert client.get("/api/nexus-one/permissions", headers=_bearer(sync)).status_code == 200


def test_uprawnienia_czlonka_grupy_licza_kredyty_zalozyciela(client: TestClient, home: AtrapaHome) -> None:
    zalozyciel = home.konto(plan="ultra", saldo=77)
    czlonek = home.konto(
        plan="ultra",
        saldo=0,
        konto_rozliczeniowe=zalozyciel.sub,
        grupa={"id": str(uuid.uuid4()), "rola": "czlonek"},
    )
    dane = client.get("/api/nexus-one/permissions", headers=_bearer(home.token_dostepu(czlonek.sub))).json()
    assert (dane["plan"], dane["aktywny"], dane["kredyty"]) == ("ultra", True, 77)


def test_administrator_instalacji_przez_konto_home(
    client: TestClient, settings: Settings, home: AtrapaHome
) -> None:
    konto = home.konto(plan="bez_limitu")
    client.app.state.settings = settings.model_copy(update={"admin_sub": str(konto.sub)})
    naglowek = _bearer(home.token_dostepu(konto.sub))
    assert client.get("/api/nexus-one/permissions", headers=naglowek).json()["plan"] == "bez_limitu"
    utworzona = client.post("/api/conversations", json={}, headers=naglowek).json()

    async def wlasciciel(database: Database) -> uuid.UUID:
        from nexus.db import Conversation

        async with database.session() as session:
            return (await session.get(Conversation, uuid.UUID(utworzona["id"]))).owner_id

    assert _baza(settings, wlasciciel) == ADMIN_OWNER

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
