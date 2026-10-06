"""Nexus One E2 i E6: dostęp WebDAV urządzenia, zasady profilu, następne wydarzenia kalendarza."""

from __future__ import annotations

import asyncio
import base64
import hashlib
import json
import secrets
import uuid
from collections.abc import Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import httpx
import pytest
from biuro_pomoc import FakeCalDAV
from fastapi.testclient import TestClient
from sqlalchemy import select, update
from test_chmura_konta import AtrapaNextcloud, occ_atrapy

import nexus.chmura_konta as chmura_konta
from nexus.api.app import create_app
from nexus.api.auth import hasher, set_admin_credentials
from nexus.api.modules import nexus_one
from nexus.calendar import przedrostek_konta
from nexus.chmura_konta import uid_konta
from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Database, utcnow
from nexus.models.oidc import OidcHasloChmury
from nexus.models.portal import PortalUser
from nexus.oidc import chmura
from nexus.platnosci.model import Subskrypcja
from nexus.usuwanie_konta import usun_dane_konta

WYSTAWCA = "https://test.danaco-nexus.pl"
DESKTOP = "nexus-one-desktop"
POWROT = f"{WYSTAWCA}/oauth/nexus-one/callback"
HASLO = "haslo-administratora-2026"
HASLO_KLIENTA = "Haslo-klienta-2026!"
HEADERS = {"X-Nexus-Request": "1"}
ZAKRES = (
    "openid email profile offline_access nexus.sync nexus.assistant nexus.cloud "
    "nexus.browser_policy nexus.calendar"
)
ZAKUP = f"{WYSTAWCA}/portal/cennik?z=nexus-one"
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


def _konto(settings: Settings, plan: str | None = None, status: str = "aktywna") -> tuple[str, uuid.UUID]:
    email = f"klient-{secrets.token_hex(4)}@example.com"
    uzytkownik = PortalUser(
        email=email, password_hash=hasher.hash(HASLO_KLIENTA), name="Klient", email_confirmed_at=utcnow()
    )

    async def zapisz(database: Database) -> None:
        async with database.session() as session:
            session.add(uzytkownik)
            await session.flush()
            if plan is not None:
                session.add(Subskrypcja(uzytkownik=str(uzytkownik.id), plan_kod=plan, status=status))

    _baza(settings, zapisz)
    return email, uzytkownik.id


def _hasla_w_bazie(settings: Settings) -> list[OidcHasloChmury]:
    async def odczytaj(database: Database) -> list[OidcHasloChmury]:
        async with database.session() as session:
            return list((await session.scalars(select(OidcHasloChmury))).all())

    return _baza(settings, odczytaj)


@pytest.fixture
def client(settings: Settings, nextcloud: AtrapaNextcloud) -> Iterator[TestClient]:
    async def przygotuj(database: Database) -> None:
        await set_admin_credentials(database, "admin", HASLO)
        async with database.session() as session:
            session.add(Subskrypcja(uzytkownik=str(ADMIN_OWNER), plan_kod="bez_limitu", status="aktywna"))

    _baza(settings, przygotuj)
    with TestClient(create_app(settings), base_url=WYSTAWCA) as test_client:
        test_client.app.state.cloud_transport = httpx.MockTransport(nextcloud)
        yield test_client


def _zaloguj(client: TestClient, login: str, haslo: str = HASLO_KLIENTA) -> None:
    odpowiedz = client.post("/api/auth/login", json={"username": login, "password": haslo}, headers=HEADERS)
    assert odpowiedz.status_code == 200, odpowiedz.text


def _tokeny(client: TestClient, zakres: str = ZAKRES, urzadzenie: str = "instalacja-1") -> dict:
    weryfikator = secrets.token_urlsafe(48)
    wyzwanie = base64.urlsafe_b64encode(hashlib.sha256(weryfikator.encode()).digest()).rstrip(b"=").decode()
    odpowiedz = client.get(
        "/oauth/authorize",
        params={
            "response_type": "code",
            "client_id": DESKTOP,
            "redirect_uri": POWROT,
            "scope": zakres,
            "state": "stan",
            "nonce": "jednorazowe",
            "code_challenge": wyzwanie,
            "code_challenge_method": "S256",
            "device_id": urzadzenie,
            "device_name": "Laptop Ani",
        },
        follow_redirects=False,
    )
    kod = parse_qs(urlsplit(odpowiedz.headers["location"]).query)["code"][0]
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
    return wymiana.json()


def _bearer(wydane: dict) -> dict[str, str]:
    return {"Authorization": f"Bearer {wydane['access_token']}"}


def _klient_z_planem(
    client: TestClient, settings: Settings, plan: str | None = "pro", **opcje: str
) -> tuple[dict, uuid.UUID, str]:
    email, owner = _konto(settings, plan)
    _zaloguj(client, email)
    return _tokeny(client, **opcje), owner, email


# --- POST /api/nexus-one/chmura/dostep ---


def test_dostep_zaklada_konto_i_wydaje_haslo_urzadzenia(
    client: TestClient, settings: Settings, nextcloud: AtrapaNextcloud, occ: TokenyNextcloud
) -> None:
    wydane, owner, _ = _klient_z_planem(client, settings, "pro")
    client.cookies.clear()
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
    assert nazwa.startswith("Nexus One – Laptop Ani (")
    (wpis,) = _hasla_w_bazie(settings)
    assert wpis.owner_id == owner and wpis.token_id is not None and wpis.cofniecie_at is None
    assert dane["haslo_aplikacji"] not in json.dumps([wpis.nazwa, wpis.uid, wpis.ostatni_blad])

    # Ponowne wywołanie: nowe hasło, poprzednie usunięte w Nextcloud od razu.
    drugie = client.post(DOSTEP, headers=_bearer(wydane)).json()
    assert drugie["haslo_aplikacji"] != dane["haslo_aplikacji"]
    assert list(occ.hasla(uid).values()) == [drugie["haslo_aplikacji"]]
    assert len(_hasla_w_bazie(settings)) == 1


def test_dwa_urzadzenia_maja_osobne_hasla(
    client: TestClient, settings: Settings, occ: TokenyNextcloud
) -> None:
    pierwsze, owner, _ = _klient_z_planem(client, settings, "zespol")
    drugie = _tokeny(client, urzadzenie="instalacja-2")
    client.cookies.clear()
    a = client.post(DOSTEP, headers=_bearer(pierwsze)).json()["haslo_aplikacji"]
    b = client.post(DOSTEP, headers=_bearer(drugie)).json()["haslo_aplikacji"]
    assert sorted(occ.hasla(uid_konta(owner)).values()) == sorted([a, b])


def test_cofniecie_urzadzenia_usuwa_haslo(
    client: TestClient, settings: Settings, occ: TokenyNextcloud
) -> None:
    wydane, owner, _ = _klient_z_planem(client, settings, "pro")
    assert client.post(DOSTEP, headers=_bearer(wydane)).status_code == 200
    aplikacja = next(w for w in client.get("/api/urzadzenia").json() if w["kind"] == "nexus-one")
    assert client.delete(f"/api/urzadzenia/{aplikacja['id']}", headers=HEADERS).json() == {"ok": True}
    assert occ.hasla(uid_konta(owner)) == {} and _hasla_w_bazie(settings) == []
    client.cookies.clear()
    assert client.post(DOSTEP, headers=_bearer(wydane)).status_code == 401


def test_zmiana_hasla_konta_usuwa_hasla(client: TestClient, settings: Settings, occ: TokenyNextcloud) -> None:
    wydane, owner, _ = _klient_z_planem(client, settings, "pro")
    assert client.post(DOSTEP, headers=_bearer(wydane)).status_code == 200
    zmiana = client.post(
        "/api/konto/haslo",
        json={
            "current_password": HASLO_KLIENTA,
            "new_password": "Nowe-haslo-klienta-2026!",
            "wyloguj_wszedzie": True,
        },
        headers=HEADERS,
    )
    assert zmiana.status_code == 200, zmiana.text
    assert occ.hasla(uid_konta(owner)) == {} and _hasla_w_bazie(settings) == []


def test_wylogowanie_urzadzenia_usuwa_haslo(
    client: TestClient, settings: Settings, occ: TokenyNextcloud
) -> None:
    wydane, owner, _ = _klient_z_planem(client, settings, "pro")
    client.cookies.clear()
    assert client.post(DOSTEP, headers=_bearer(wydane)).status_code == 200
    odwolanie = client.post("/oauth/revoke", data={"token": wydane["refresh_token"], "client_id": DESKTOP})
    assert odwolanie.status_code == 200
    assert occ.hasla(uid_konta(owner)) == {} and _hasla_w_bazie(settings) == []


def test_usuniecie_konta_usuwa_hasla(
    client: TestClient, settings: Settings, occ: TokenyNextcloud, monkeypatch: pytest.MonkeyPatch
) -> None:
    wydane, owner, _ = _klient_z_planem(client, settings, "pro")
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


def test_wygasle_logowanie_i_blokada_konta_usuwa_hasla_w_sprzataniu(
    client: TestClient, settings: Settings, occ: TokenyNextcloud
) -> None:
    pierwsze, owner, email = _klient_z_planem(client, settings, "pro")
    drugie = _tokeny(client, urzadzenie="instalacja-2")
    client.cookies.clear()
    assert client.post(DOSTEP, headers=_bearer(pierwsze)).status_code == 200
    assert client.post(DOSTEP, headers=_bearer(drugie)).status_code == 200
    uid = uid_konta(owner)
    assert len(occ.hasla(uid)) == 2

    async def wygas_refresh_pierwszego(database: Database) -> None:
        from nexus.models.oidc import OidcRefresh, OidcRodzina

        async with database.session() as session:
            rodzina = (await session.scalars(select(OidcHasloChmury.rodzina_id))).first()
            await session.execute(
                update(OidcRefresh).where(OidcRefresh.rodzina_id == rodzina).values(wygasa_at=utcnow())
            )
            await session.execute(
                update(OidcRodzina)
                .where(OidcRodzina.id == rodzina)
                .values(utworzona_at=utcnow() - timedelta(hours=1))
            )
        await chmura.cofnij_oznaczone(settings, database)

    _baza(settings, wygas_refresh_pierwszego)
    assert len(occ.hasla(uid)) == 1

    async def zablokuj(database: Database) -> None:
        async with database.session() as session:
            await session.execute(update(PortalUser).where(PortalUser.email == email).values(active=False))
        await chmura.cofnij_oznaczone(settings, database)

    _baza(settings, zablokuj)
    assert occ.hasla(uid) == {} and _hasla_w_bazie(settings) == []


def test_przerwane_wydanie_jest_sprzatane_po_nazwie(
    client: TestClient, settings: Settings, occ: TokenyNextcloud, monkeypatch: pytest.MonkeyPatch
) -> None:
    wydane, owner, _ = _klient_z_planem(client, settings, "pro")
    client.cookies.clear()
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
    client: TestClient, settings: Settings, occ: TokenyNextcloud
) -> None:
    wydane, owner, _ = _klient_z_planem(client, settings, "pro")
    client.cookies.clear()
    assert client.post(DOSTEP, headers=_bearer(wydane)).status_code == 200
    oryginal = TokenyNextcloud.__call__

    async def awaria(self, argumenty, srodowisko):  # type: ignore[no-untyped-def]
        if argumenty[0] == "user:auth-tokens:delete":
            return 1, "Nextcloud is in maintenance mode"
        return await oryginal(self, argumenty, srodowisko)

    TokenyNextcloud.__call__ = awaria  # type: ignore[method-assign]
    try:
        client.post("/oauth/revoke", data={"token": wydane["refresh_token"], "client_id": DESKTOP})
    finally:
        TokenyNextcloud.__call__ = oryginal  # type: ignore[method-assign]
    (wpis,) = _hasla_w_bazie(settings)
    assert wpis.proby == 1 and "maintenance" in wpis.ostatni_blad and len(occ.hasla(uid_konta(owner))) == 1
    _baza(settings, lambda database: chmura.cofnij_oznaczone(settings, database))
    assert occ.hasla(uid_konta(owner)) == {} and _hasla_w_bazie(settings) == []


def test_dostep_odmowy(client: TestClient, settings: Settings, occ: TokenyNextcloud) -> None:
    # Plan bez synchronizacji (Osobisty) i bez własnego konta Nextcloud: 402 z własnym kodem.
    osobisty, _, _ = _klient_z_planem(client, settings, "osobisty")
    client.cookies.clear()
    odpowiedz = client.post(DOSTEP, headers=_bearer(osobisty))
    assert odpowiedz.status_code == 402
    assert (
        odpowiedz.json()["kod"] == "wymagana_synchronizacja_chmury" and odpowiedz.json()["zakup_url"] == ZAKUP
    )
    # Bez aktywnego planu: wspólne 402 usługi Nexus.
    bez_planu, _, _ = _klient_z_planem(client, settings, None)
    client.cookies.clear()
    assert client.post(DOSTEP, headers=_bearer(bez_planu)).json()["kod"] == "wymagana_usluga_nexus"
    # Bez zakresu nexus.cloud: 403.
    waski, _, _ = _klient_z_planem(client, settings, "pro", zakres="openid offline_access nexus.assistant")
    client.cookies.clear()
    odpowiedz = client.post(DOSTEP, headers=_bearer(waski))
    assert odpowiedz.status_code == 403 and 'scope="nexus.cloud"' in odpowiedz.headers["www-authenticate"]
    # Właściciel instalacji: konto techniczne nie dostaje hasła aplikacji.
    _zaloguj(client, "admin", HASLO)
    admin = _tokeny(client)
    client.cookies.clear()
    odpowiedz = client.post(DOSTEP, headers=_bearer(admin))
    assert odpowiedz.status_code == 409 and odpowiedz.json()["kod"] == "chmura_konto_techniczne"
    assert client.post(DOSTEP).status_code == 401
    assert occ.tokeny == {}


# --- GET /api/nexus-one/zasady-profilu ---


def test_zasady_profilu_zwyklego(client: TestClient, settings: Settings) -> None:
    wydane, _, _ = _klient_z_planem(client, settings, None)
    client.cookies.clear()
    # Bez planu też: zasady organizacji i rodziny nie mogą zależeć od płatności.
    odpowiedz = client.get("/api/nexus-one/zasady-profilu", headers=_bearer(wydane))
    assert odpowiedz.status_code == 200
    assert odpowiedz.json() == {"kind": "personal", "organization": None, "policies": {}}
    waski, _, _ = _klient_z_planem(client, settings, "pro", zakres="openid offline_access nexus.cloud")
    client.cookies.clear()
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


def test_kalendarz_nastepne(client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch) -> None:
    wydane, owner, _ = _klient_z_planem(client, settings, "osobisty")
    client.cookies.clear()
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


def test_kalendarz_odmowy_i_odkrywanie(client: TestClient, settings: Settings) -> None:
    assert "nexus.calendar" in client.get("/.well-known/openid-configuration").json()["scopes_supported"]
    bez_planu, _, _ = _klient_z_planem(client, settings, None)
    client.cookies.clear()
    odpowiedz = client.get("/api/nexus-one/kalendarz/nastepne", headers=_bearer(bez_planu))
    assert odpowiedz.status_code == 402 and odpowiedz.json()["kod"] == "wymagana_usluga_nexus"
    waski, _, _ = _klient_z_planem(client, settings, "pro", zakres="openid offline_access nexus.cloud")
    client.cookies.clear()
    odpowiedz = client.get("/api/nexus-one/kalendarz/nastepne", headers=_bearer(waski))
    assert odpowiedz.status_code == 403 and 'scope="nexus.calendar"' in odpowiedz.headers["www-authenticate"]
    # Uprawnienia przyjmują także token z samym zakresem kalendarza.
    kalendarz, _, _ = _klient_z_planem(client, settings, "pro", zakres="openid offline_access nexus.calendar")
    client.cookies.clear()
    assert client.get("/api/nexus-one/uprawnienia", headers=_bearer(kalendarz)).status_code == 200


def test_kalendarz_niedostepny(client: TestClient, settings: Settings) -> None:
    wydane, _, _ = _klient_z_planem(client, settings, "pro")
    client.cookies.clear()
    client.app.state.calendar_transport = httpx.MockTransport(lambda _r: httpx.Response(500))
    odpowiedz = client.get("/api/nexus-one/kalendarz/nastepne", headers=_bearer(wydane))
    assert odpowiedz.status_code == 502 and odpowiedz.json()["kod"] == "kalendarz_niedostepny"
