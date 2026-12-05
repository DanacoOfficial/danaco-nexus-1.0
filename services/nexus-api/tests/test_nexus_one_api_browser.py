# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_nexus_one_api_browser.py
# Responsibility:   Implements test_nexus_one_api_browser.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Nexus One: dostęp WebDAV urządzenia, zasady profilu, następne wydarzenia kalendarza."""

from __future__ import annotations

import asyncio
import json
import secrets
import uuid
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient
from home_mock import ADRES, LIMITY_PRO, AtrapaHome
from office_help import FakeCalDAV
from sqlalchemy import select, update
from test_cloud_accounts import AtrapaNextcloud, occ_atrapy

import nexus.cloud_accounts as chmura_konta
from nexus.api.app import create_app
from nexus.api.modules import nexus_one
from nexus.calendar import przedrostek_konta
from nexus.cloud_accounts import uid_konta
from nexus.config import Settings
from nexus.db import Database, utcnow
from nexus.deletion_accounts import usun_dane_konta
from nexus.home import accounts as konta
from nexus.home import asset as zasob
from nexus.models.nexus_one import OidcHasloChmury
from nexus.nexus_one import cloud as chmura

WYSTAWCA = "https://test.danaco-nexus.pl"
ZAKRES = (
    "openid email profile offline_access nexus.sync nexus.assistant nexus.cloud "
    "nexus.browser_policy nexus.calendar"
)
ZAKUP = f"{ADRES}/account?z=nexus-one"
DOSTEP = "/api/nexus-one/chmura/dostep"


class TokenyNextcloud:
    """``occ`` atrapy Nextclouda rozszerzony o hasła aplikacji (``user:auth-tokens:*``)."""

    def __init__(self, nextcloud: AtrapaNextcloud) -> None:
        self.nextcloud = nextcloud
        self.zwykly = occ_atrapy(nextcloud)
        self.tokeny: dict[int, dict[str, str]] = {}
        self.nastepny = 1
        self.awaria_listy = False

    def hasla(self, uid: str) -> dict[str, str]:
        """Nazwa → hasło aplikacji ważnych tokenów konta."""
        return {t["name"]: t["haslo"] for t in self.tokeny.values() if t["uid"] == uid}

    async def __call__(self, argumenty: list[str], srodowisko: dict[str, str]) -> tuple[int, str]:
        polecenie = argumenty[0]
        if polecenie == "user:auth-tokens:add":
            uid = argumenty[-1]
            if self.nextcloud.hasla.get(uid) != srodowisko.get("OC_PASS"):
                return 1, f"The given password is invalid for login {uid}"
            haslo = secrets.token_hex(36)
            nazwa = argumenty[argumenty.index("--name") + 1]
            self.tokeny[self.nastepny] = {"uid": uid, "name": nazwa, "haslo": haslo}
            self.nastepny += 1
            return 0, f"app password:\n{haslo}\n"
        if polecenie == "user:auth-tokens:list":
            uid = argumenty[-1]
            if self.awaria_listy:
                return 1, "Nextcloud is in maintenance mode"
            if uid not in self.nextcloud.hasla:
                return 1, "user not found"
            wpisy = [
                {"id": numer, "name": t["name"], "lastActivity": 0, "type": 1, "scope": {"filesystem": True}}
                for numer, t in self.tokeny.items()
                if t["uid"] == uid
            ]
            return 0, json.dumps(wpisy)
        if polecenie == "user:auth-tokens:delete":
            numer = int(argumenty[2])
            if self.tokeny.get(numer, {}).get("uid") == argumenty[1]:
                del self.tokeny[numer]
            return 0, ""
        if polecenie == "user:delete":
            uid = argumenty[-1]
            self.nextcloud.hasla.pop(uid, None)
            self.tokeny = {n: t for n, t in self.tokeny.items() if t["uid"] != uid}
            return 0, f"The specified user {uid} was deleted"
        return await self.zwykly(argumenty, srodowisko)


@pytest.fixture
def nextcloud() -> AtrapaNextcloud:
    return AtrapaNextcloud()


@pytest.fixture
def occ(nextcloud: AtrapaNextcloud, monkeypatch: pytest.MonkeyPatch) -> TokenyNextcloud:
    atrapa = TokenyNextcloud(nextcloud)
    monkeypatch.setattr(chmura_konta, "occ_uslugi", lambda _settings: atrapa)
    return atrapa


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    token = tmp_path / "app" / "chmura-token"
    token.parent.mkdir()
    token.write_text("token-techniczny\n", encoding="utf-8")
    return Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url=WYSTAWCA,
        chmura_public_url="",
        chmura_url="http://chmura.test",
        chmura_user="admin",
        chmura_token_file=token,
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


def _hasla_w_bazie(settings: Settings) -> list[OidcHasloChmury]:
    async def odczytaj(database: Database) -> list[OidcHasloChmury]:
        async with database.session() as session:
            return list((await session.scalars(select(OidcHasloChmury))).all())

    return _baza(settings, odczytaj)


@pytest.fixture
def client(settings: Settings, nextcloud: AtrapaNextcloud) -> Iterator[TestClient]:
    with TestClient(create_app(settings), base_url=WYSTAWCA) as test_client:
        test_client.app.state.cloud_transport = httpx.MockTransport(nextcloud)
        yield test_client


def _bearer(wydane: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {wydane['access_token']}"}


def _tokeny(
    home: AtrapaHome, owner: uuid.UUID, zakres: str = ZAKRES, urzadzenie: str = "instalacja-1"
) -> dict:
    """Token aplikacji Nexus One; rodzina tokenów (``sid``) to instalacja urządzenia."""
    sid = str(uuid.uuid5(owner, urzadzenie))
    return {"access_token": home.token_dostepu(owner, zakres, sid=sid), "sid": sid}


def _klient_z_planem(
    home: AtrapaHome, plan: str | None = "professional", **opcje: str
) -> tuple[dict, uuid.UUID, uuid.UUID]:
    limity = {**LIMITY_PRO, "synchronizacja": 0 if plan in (None, "premium") else 1}
    konto = home.konto(
        plan=plan or "premium",
        nazwa_planu=(plan or "premium").capitalize(),
        nexus_active=plan is not None,
        limity=limity,
    )
    return _tokeny(home, konto.sub, **opcje), konto.sub, konto.sub


# --- POST /api/nexus-one/chmura/dostep ---


def test_dostep_zaklada_konto_i_wydaje_haslo_urzadzenia(
    client: TestClient, settings: Settings, nextcloud: AtrapaNextcloud, occ: TokenyNextcloud, home: AtrapaHome
) -> None:
    wydane, owner, _ = _klient_z_planem(home, "professional")
    odpowiedz = client.post(DOSTEP, headers=_bearer(wydane))
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert odpowiedz.headers["cache-control"] == "no-store"
    dane = odpowiedz.json()
    uid = uid_konta(owner)
    assert set(dane) == {"webdav_url", "login", "haslo_aplikacji"}
    assert dane["login"] == uid and uid in nextcloud.hasla
    assert dane["webdav_url"] == f"https://cloud.danaco-nexus.pl/remote.php/dav/files/{uid}/"
    assert list(occ.hasla(uid).values()) == [dane["haslo_aplikacji"]]
    (nazwa,) = occ.hasla(uid)
    assert nazwa.startswith("Nexus One (")
    (wpis,) = _hasla_w_bazie(settings)
    assert wpis.owner_id == owner and wpis.token_id is not None and wpis.cofniecie_at is None
    assert str(wpis.rodzina_id) == wydane["sid"] and wpis.widziane_at is not None
    assert dane["haslo_aplikacji"] not in json.dumps([wpis.nazwa, wpis.uid, wpis.ostatni_blad])

    # Ponowne wywołanie: nowe hasło, poprzednie usunięte w Nextcloud od razu.
    drugie = client.post(DOSTEP, headers=_bearer(wydane)).json()
    assert drugie["haslo_aplikacji"] != dane["haslo_aplikacji"]
    assert list(occ.hasla(uid).values()) == [drugie["haslo_aplikacji"]]
    assert len(_hasla_w_bazie(settings)) == 1


def test_dwa_urzadzenia_maja_osobne_hasla(client: TestClient, occ: TokenyNextcloud, home: AtrapaHome) -> None:
    pierwsze, owner, _ = _klient_z_planem(home, "ultra")
    drugie = _tokeny(home, owner, urzadzenie="instalacja-2")
    a = client.post(DOSTEP, headers=_bearer(pierwsze)).json()["haslo_aplikacji"]
    b = client.post(DOSTEP, headers=_bearer(drugie)).json()["haslo_aplikacji"]
    assert sorted(occ.hasla(uid_konta(owner)).values()) == sorted([a, b])


def test_wylogowane_w_home_urzadzenie_traci_haslo(
    client: TestClient, settings: Settings, occ: TokenyNextcloud, home: AtrapaHome
) -> None:
    """Wylogowanie urządzenia, zmiana hasła z wylogowaniem i cofnięcie w Home kończą rodzinę tokenów."""
    wydane, owner, _ = _klient_z_planem(home, "professional")
    drugie = _tokeny(home, owner, urzadzenie="instalacja-2")
    assert client.post(DOSTEP, headers=_bearer(wydane)).status_code == 200
    assert client.post(DOSTEP, headers=_bearer(drugie)).status_code == 200
    home.wylogowane_rodziny.add(wydane["sid"])
    zasob.wyczysc_pamiec()
    assert client.post(DOSTEP, headers=_bearer(wydane)).status_code == 401
    _baza(settings, lambda database: chmura.cofnij_oznaczone(settings, database))
    assert len(occ.hasla(uid_konta(owner))) == 1
    (zostalo,) = _hasla_w_bazie(settings)
    assert str(zostalo.rodzina_id) == drugie["sid"]


def test_usuniecie_konta_usuwa_hasla(
    client: TestClient,
    settings: Settings,
    occ: TokenyNextcloud,
    monkeypatch: pytest.MonkeyPatch,
    home: AtrapaHome,
) -> None:
    wydane, owner, _ = _klient_z_planem(home, "professional")
    assert client.post(DOSTEP, headers=_bearer(wydane)).status_code == 200
    uid = uid_konta(owner)

    async def bez_usuwania_konta(argumenty: list[str], srodowisko: dict[str, str]) -> tuple[int, str]:
        if argumenty[0] == "user:delete":
            return 1, "awaria"
        return await occ(argumenty, srodowisko)

    # Konto Nextcloud zostaje (awaria user:delete) — hasła aplikacji i tak znikają przed nim.
    monkeypatch.setattr(chmura_konta, "occ_uslugi", lambda _settings: bez_usuwania_konta)
    _baza(settings, lambda database: usun_dane_konta(settings, database, owner))
    assert occ.hasla(uid) == {} and uid in occ.nextcloud.hasla
    assert _hasla_w_bazie(settings) == []


def test_milczace_urzadzenie_i_nieaktywne_konto_traca_hasla_w_sprzataniu(
    client: TestClient, settings: Settings, occ: TokenyNextcloud, home: AtrapaHome
) -> None:
    pierwsze, owner, _ = _klient_z_planem(home, "professional")
    drugie = _tokeny(home, owner, urzadzenie="instalacja-2")
    assert client.post(DOSTEP, headers=_bearer(pierwsze)).status_code == 200
    assert client.post(DOSTEP, headers=_bearer(drugie)).status_code == 200
    uid = uid_konta(owner)
    assert len(occ.hasla(uid)) == 2

    async def przemilcz_pierwsze(database: Database) -> None:
        async with database.session() as session:
            await session.execute(
                update(OidcHasloChmury)
                .where(OidcHasloChmury.rodzina_id == uuid.UUID(pierwsze["sid"]))
                .values(widziane_at=utcnow() - chmura.ZYCIE_BEZ_UZYCIA - timedelta(minutes=1))
            )
        await chmura.cofnij_oznaczone(settings, database)

    _baza(settings, przemilcz_pierwsze)
    assert len(occ.hasla(uid)) == 1

    async def zablokuj(database: Database) -> None:
        await konta.zapisz(database, owner, {"dostep": False})
        await chmura.cofnij_oznaczone(settings, database)

    _baza(settings, zablokuj)
    assert occ.hasla(uid) == {} and _hasla_w_bazie(settings) == []


def test_przerwane_wydanie_jest_sprzatane_po_nazwie(
    client: TestClient,
    settings: Settings,
    occ: TokenyNextcloud,
    monkeypatch: pytest.MonkeyPatch,
    home: AtrapaHome,
) -> None:
    wydane, owner, _ = _klient_z_planem(home, "professional")
    occ.awaria_listy = True
    odpowiedz = client.post(DOSTEP, headers=_bearer(wydane))
    assert odpowiedz.status_code == 502 and odpowiedz.json()["kod"] == "chmura_niedostepna"
    uid = uid_konta(owner)
    assert len(occ.hasla(uid)) == 1
    (wpis,) = _hasla_w_bazie(settings)
    assert wpis.token_id is None and wpis.cofniecie_at is not None
    occ.awaria_listy = False
    # Świeży wpis bez identyfikatora to wydanie w toku — pierwsze sprzątanie go pomija.
    _baza(settings, lambda database: chmura.cofnij_oznaczone(settings, database))
    assert len(occ.hasla(uid)) == 1
    monkeypatch.setattr(chmura, "WYDANIE_W_TOKU", timedelta(0))
    wynik = _baza(settings, lambda database: chmura.cofnij_oznaczone(settings, database))
    assert wynik == {"usuniete": 1, "bledy": 0}
    assert occ.hasla(uid) == {} and _hasla_w_bazie(settings) == []


def test_blad_usuwania_zostaje_do_ponowienia(
    client: TestClient, settings: Settings, occ: TokenyNextcloud, home: AtrapaHome
) -> None:
    wydane, owner, _ = _klient_z_planem(home, "professional")
    assert client.post(DOSTEP, headers=_bearer(wydane)).status_code == 200
    oryginal = TokenyNextcloud.__call__

    async def awaria(self, argumenty, srodowisko):  # type: ignore[no-untyped-def]
        if argumenty[0] == "user:auth-tokens:delete":
            return 1, "Nextcloud is in maintenance mode"
        return await oryginal(self, argumenty, srodowisko)

    async def wyloguj_rodzine(database: Database) -> None:
        await chmura.oznacz_rodzine(database, uuid.UUID(wydane["sid"]))
        await chmura.cofnij_bez_bledu(settings, database, owner)

    TokenyNextcloud.__call__ = awaria  # type: ignore[method-assign]
    try:
        _baza(settings, wyloguj_rodzine)
    finally:
        TokenyNextcloud.__call__ = oryginal  # type: ignore[method-assign]
    (wpis,) = _hasla_w_bazie(settings)
    assert wpis.proby == 1 and "maintenance" in wpis.ostatni_blad and len(occ.hasla(uid_konta(owner))) == 1
    _baza(settings, lambda database: chmura.cofnij_oznaczone(settings, database))
    assert occ.hasla(uid_konta(owner)) == {} and _hasla_w_bazie(settings) == []


def test_dostep_odmowy(
    client: TestClient, settings: Settings, occ: TokenyNextcloud, home: AtrapaHome
) -> None:
    # Plan bez synchronizacji (Osobisty) i bez własnego konta Nextcloud: 402 z własnym kodem.
    osobisty, _, _ = _klient_z_planem(home, "premium")
    odpowiedz = client.post(DOSTEP, headers=_bearer(osobisty))
    assert odpowiedz.status_code == 402
    assert (
        odpowiedz.json()["kod"] == "wymagana_synchronizacja_chmury" and odpowiedz.json()["zakup_url"] == ZAKUP
    )
    # Komunikat powstaje z danych planu konta, a nie ze stałej listy planów.
    assert odpowiedz.json()["komunikat"].startswith("Plan Premium nie obejmuje synchronizacji")
    assert "Professional" not in odpowiedz.json()["komunikat"]
    # Bez aktywnego planu: wspólne 402 usługi Nexus.
    bez_planu, _, _ = _klient_z_planem(home, None)
    assert client.post(DOSTEP, headers=_bearer(bez_planu)).json()["kod"] == "wymagana_usluga_nexus"
    # Bez zakresu nexus.cloud: 403.
    waski, _, _ = _klient_z_planem(home, "professional", zakres="openid offline_access nexus.assistant")
    odpowiedz = client.post(DOSTEP, headers=_bearer(waski))
    assert odpowiedz.status_code == 403 and 'scope="nexus.cloud"' in odpowiedz.headers["www-authenticate"]
    # Właściciel instalacji (konto Home DANACO_NEXUS_1_ADMIN_SUB): konto techniczne nie dostaje hasła
    # aplikacji.
    administrator = home.konto(plan="bez_limitu")
    client.app.state.settings = settings.model_copy(update={"admin_sub": str(administrator.sub)})
    odpowiedz = client.post(DOSTEP, headers=_bearer(_tokeny(home, administrator.sub)))
    assert odpowiedz.status_code == 409 and odpowiedz.json()["kod"] == "chmura_konto_techniczne"
    assert client.post(DOSTEP).status_code == 401
    assert occ.tokeny == {}


# --- GET /api/nexus-one/zasady-profilu ---


def test_zasady_profilu_zwyklego(client: TestClient, home: AtrapaHome) -> None:
    wydane, _, _ = _klient_z_planem(home, None)
    # Bez planu też: zasady organizacji i rodziny nie mogą zależeć od płatności.
    odpowiedz = client.get("/api/nexus-one/zasady-profilu", headers=_bearer(wydane))
    assert odpowiedz.status_code == 200
    assert odpowiedz.json() == {"kind": "personal", "organization": None, "policies": {}}
    waski, _, _ = _klient_z_planem(home, "professional", zakres="openid offline_access nexus.cloud")
    assert client.get("/api/nexus-one/zasady-profilu", headers=_bearer(waski)).status_code == 403
    assert client.get("/api/nexus-one/zasady-profilu").status_code == 401


# --- GET /api/nexus-one/kalendarz/nastepne ---

TERAZ = datetime(2026, 10, 1, 9, 30, tzinfo=UTC)  # 11:30 w Warszawie (CEST, +02:00)


#: Definicja strefy, którą Nextcloud dołącza do wydarzeń z ``TZID``.
STREFA_WARSZAWY = (
    "BEGIN:VTIMEZONE",
    "TZID:Europe/Warsaw",
    "BEGIN:DAYLIGHT",
    "TZOFFSETFROM:+0100",
    "TZOFFSETTO:+0200",
    "TZNAME:CEST",
    "DTSTART:19700329T020000",
    "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
    "END:DAYLIGHT",
    "BEGIN:STANDARD",
    "TZOFFSETFROM:+0200",
    "TZOFFSETTO:+0100",
    "TZNAME:CET",
    "DTSTART:19701025T030000",
    "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
    "END:STANDARD",
    "END:VTIMEZONE",
)


def _wydarzenie(uid: str, tytul: str, poczatek: str, koniec: str, miejsce: str = "") -> str:
    linie = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//test//PL",
        *STREFA_WARSZAWY,
        "BEGIN:VEVENT",
        f"UID:{uid}",
        f"SUMMARY:{tytul}",
        f"DTSTART{poczatek}",
        f"DTEND{koniec}",
    ]
    if miejsce:
        linie.append(f"LOCATION:{miejsce}")
    return "\r\n".join([*linie, "END:VEVENT", "END:VCALENDAR", ""])


def test_kalendarz_nastepne(client: TestClient, monkeypatch: pytest.MonkeyPatch, home: AtrapaHome) -> None:
    wydane, owner, _ = _klient_z_planem(home, "premium")
    caldav = FakeCalDAV(przedrostek_konta(owner))
    client.app.state.calendar_transport = caldav.transport()
    monkeypatch.setattr(nexus_one, "utcnow", lambda: TERAZ)
    w = ";TZID=Europe/Warsaw:20261001"
    wydarzenia = {
        "rano": _wydarzenie("rano", "Poranna kawa", f"{w}T080000", f"{w}T090000"),
        "trwa": _wydarzenie("trwa", "Przegląd", f"{w}T110000", f"{w}T120000", "Sala 2"),
        "utc": _wydarzenie("utc", "Rozmowa", ":20261001T110000Z", ":20261001T113000Z"),
        "a": _wydarzenie("a", "Obiad", f"{w}T140000", f"{w}T150000"),
        "b": _wydarzenie("b", "Trening", f"{w}T180000", f"{w}T190000"),
        "c": _wydarzenie("c", "Kino", f"{w}T210000", f"{w}T233000"),
        "jutro": _wydarzenie("jutro", "Jutro", f"{w[:-1]}2T090000", f"{w[:-1]}2T100000"),
        "dzien": _wydarzenie("dzien", "Święto", ";VALUE=DATE:20261001", ";VALUE=DATE:20261002"),
    }
    osobisty = f"{przedrostek_konta(owner)}personal"
    for nazwa, dane in wydarzenia.items():
        caldav.objects[osobisty][f"{nazwa}.ics"] = (dane, f'"{nazwa}"')

    odpowiedz = client.get("/api/nexus-one/kalendarz/nastepne", headers=_bearer(wydane))
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert odpowiedz.json() == {
        "wydarzenia": [
            {
                "tytul": "Przegląd",
                "poczatek": "2026-10-01T11:00:00+02:00",
                "koniec": "2026-10-01T12:00:00+02:00",
                "miejsce": "Sala 2",
            },
            {
                "tytul": "Rozmowa",
                "poczatek": "2026-10-01T13:00:00+02:00",
                "koniec": "2026-10-01T13:30:00+02:00",
                "miejsce": None,
            },
            {
                "tytul": "Obiad",
                "poczatek": "2026-10-01T14:00:00+02:00",
                "koniec": "2026-10-01T15:00:00+02:00",
                "miejsce": None,
            },
        ],
        "pozostale_dzis": 2,
    }
    # Wieczorem: zostało jedno wydarzenie, nic ponad listę.
    monkeypatch.setattr(nexus_one, "utcnow", lambda: datetime(2026, 10, 1, 18, 0, tzinfo=UTC))
    wieczor = client.get("/api/nexus-one/kalendarz/nastepne", headers=_bearer(wydane)).json()
    assert [w["tytul"] for w in wieczor["wydarzenia"]] == ["Kino"] and wieczor["pozostale_dzis"] == 0


def test_kalendarz_odmowy(client: TestClient, home: AtrapaHome) -> None:
    bez_planu, _, _ = _klient_z_planem(home, None)
    odpowiedz = client.get("/api/nexus-one/kalendarz/nastepne", headers=_bearer(bez_planu))
    assert odpowiedz.status_code == 402 and odpowiedz.json()["kod"] == "wymagana_usluga_nexus"
    waski, _, _ = _klient_z_planem(home, "professional", zakres="openid offline_access nexus.cloud")
    odpowiedz = client.get("/api/nexus-one/kalendarz/nastepne", headers=_bearer(waski))
    assert odpowiedz.status_code == 403 and 'scope="nexus.calendar"' in odpowiedz.headers["www-authenticate"]
    # Uprawnienia przyjmują także token z samym zakresem kalendarza.
    kalendarz, _, _ = _klient_z_planem(home, "professional", zakres="openid offline_access nexus.calendar")
    assert client.get("/api/nexus-one/uprawnienia", headers=_bearer(kalendarz)).status_code == 200


def test_kalendarz_niedostepny(client: TestClient, home: AtrapaHome) -> None:
    wydane, _, _ = _klient_z_planem(home, "professional")
    client.app.state.calendar_transport = httpx.MockTransport(lambda _r: httpx.Response(500))
    odpowiedz = client.get("/api/nexus-one/kalendarz/nastepne", headers=_bearer(wydane))
    assert odpowiedz.status_code == 502 and odpowiedz.json()["kod"] == "kalendarz_niedostepny"


# --- POST /api/nexus-one/kalendarz/wydarzenia ---

NOWE = "/api/nexus-one/kalendarz/wydarzenia"


def test_kalendarz_nowe_wydarzenie(client: TestClient, home: AtrapaHome) -> None:
    wydane, owner, _ = _klient_z_planem(home, "premium")
    caldav = FakeCalDAV(przedrostek_konta(owner))
    client.app.state.calendar_transport = caldav.transport()
    odpowiedz = client.post(
        NOWE,
        headers=_bearer(wydane),
        json={
            "tytul": "Artykuł do przeczytania",
            "poczatek": "2026-10-05T10:00:00+02:00",
            "koniec": "2026-10-05T10:30:00+02:00",
            "opis": "https://example.com/a",
        },
    )
    assert odpowiedz.status_code == 201, odpowiedz.text
    dane = odpowiedz.json()
    assert dane["tytul"] == "Artykuł do przeczytania" and dane["miejsce"] is None
    assert dane["poczatek"].startswith("2026-10-05T10:00") and dane["koniec"].startswith("2026-10-05T10:30")
    assert odpowiedz.headers["cache-control"] == "no-store"
    zapisane = caldav.objects[f"{przedrostek_konta(owner)}personal"]
    assert len(zapisane) == 1
    tresc = next(iter(zapisane.values()))[0]
    assert "SUMMARY:Artykuł do przeczytania" in tresc and "https://example.com/a" in tresc


def test_kalendarz_nowe_wydarzenie_calodniowe_bez_konca(client: TestClient, home: AtrapaHome) -> None:
    wydane, owner, _ = _klient_z_planem(home, "premium")
    client.app.state.calendar_transport = FakeCalDAV(przedrostek_konta(owner)).transport()
    odpowiedz = client.post(NOWE, headers=_bearer(wydane), json={"tytul": "Urlop", "poczatek": "2026-10-07"})
    assert odpowiedz.status_code == 201, odpowiedz.text
    assert odpowiedz.json()["poczatek"] == "2026-10-07" and odpowiedz.json()["koniec"] == "2026-10-08"


def test_kalendarz_nowe_wydarzenie_odmowy(client: TestClient, home: AtrapaHome) -> None:
    zle_dane = {"tytul": "", "poczatek": "nie-data"}
    # Kolejność: token (401), zakres (403), plan (402), dopiero potem treść (422).
    assert client.post(NOWE, json=zle_dane).status_code == 401
    waski, _, _ = _klient_z_planem(home, "professional", zakres="openid offline_access nexus.cloud")
    assert client.post(NOWE, headers=_bearer(waski), json=zle_dane).status_code == 403
    bez_planu, _, _ = _klient_z_planem(home, None)
    odpowiedz = client.post(NOWE, headers=_bearer(bez_planu), json=zle_dane)
    assert odpowiedz.status_code == 402 and odpowiedz.json()["kod"] == "wymagana_usluga_nexus"
    wydane, _, _ = _klient_z_planem(home, "professional")
    assert client.post(NOWE, headers=_bearer(wydane), json=zle_dane).status_code == 422


def test_kalendarz_nowe_wydarzenie_niespojne_czasy(client: TestClient, home: AtrapaHome) -> None:
    wydane, owner, _ = _klient_z_planem(home, "premium")
    client.app.state.calendar_transport = FakeCalDAV(przedrostek_konta(owner)).transport()
    wsteczny = {"tytul": "X", "poczatek": "2026-10-05T11:00:00+02:00", "koniec": "2026-10-05T10:00:00+02:00"}
    mieszany = {"tytul": "X", "poczatek": "2026-10-05T11:00:00+02:00", "koniec": "2026-10-06"}
    for dane in (wsteczny, mieszany):
        odpowiedz = client.post(NOWE, headers=_bearer(wydane), json=dane)
        assert odpowiedz.status_code == 422 and odpowiedz.json()["pola"] == ["koniec"], odpowiedz.text


def test_kalendarz_nowe_wydarzenie_niedostepny(client: TestClient, home: AtrapaHome) -> None:
    wydane, _, _ = _klient_z_planem(home, "professional")
    client.app.state.calendar_transport = httpx.MockTransport(lambda _r: httpx.Response(500))
    odpowiedz = client.post(NOWE, headers=_bearer(wydane), json={"tytul": "X", "poczatek": "2026-10-05"})
    assert odpowiedz.status_code == 502 and odpowiedz.json()["kod"] == "kalendarz_niedostepny"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
