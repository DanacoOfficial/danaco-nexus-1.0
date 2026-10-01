"""Token OIDC w API asystenta i chmury: zakresy, odbiorca, 402 bez planu, uprawnienia, SSE."""

from __future__ import annotations

import asyncio
import base64
import hashlib
import json
import secrets
import uuid
from collections.abc import Iterator
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select

from nexus.api.app import create_app
from nexus.api.auth import hasher, set_admin_credentials
from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Database, Message, Run, RunEvent, utcnow
from nexus.models.grupy import CzlonekGrupy, Grupa
from nexus.models.portal import PortalUser
from nexus.oidc import tokeny
from nexus.oidc.klienci import AUD_API, AUD_SYNC
from nexus.platnosci import kredyty
from nexus.platnosci.model import Subskrypcja

WYSTAWCA = "https://test.danaco-nexus.pl"
DESKTOP = "nexus-one-desktop"
POWROT = f"{WYSTAWCA}/oauth/nexus-one/callback"
HASLO = "haslo-administratora-2026"
HASLO_KLIENTA = "Haslo-klienta-2026!"
HEADERS = {"X-Nexus-Request": "1"}
ZAKRES = "openid email profile offline_access nexus.sync nexus.assistant nexus.cloud nexus.browser_policy"
ZAKUP = f"{WYSTAWCA}/portal/cennik?z=nexus-one"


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


def _baza(settings: Settings, zadanie):
    async def wykonaj():
        database = Database(settings.database_url)
        await database.create_schema()
        try:
            return await zadanie(database)
        finally:
            await database.close()

    return asyncio.run(wykonaj())


def _zapisz(settings: Settings, *wiersze: object) -> None:
    async def zapisz(database: Database) -> None:
        async with database.session() as session:
            session.add_all(list(wiersze))

    _baza(settings, zapisz)


def _konto(settings: Settings, plan: str | None = None, status: str = "aktywna", **pola: object) -> str:
    email = f"klient-{secrets.token_hex(4)}@example.com"
    uzytkownik = PortalUser(email=email, password_hash=hasher.hash(HASLO_KLIENTA), name="Klient", **pola)
    _zapisz(settings, uzytkownik)
    if plan is not None:
        _zapisz(settings, Subskrypcja(uzytkownik=str(uzytkownik.id), plan_kod=plan, status=status))
    return email


def _kredyty(settings: Settings, email: str, ile: int) -> uuid.UUID:
    async def przydziel(database: Database) -> uuid.UUID:
        async with database.session() as session:
            owner = await session.scalar(select(PortalUser.id).where(PortalUser.email == email))
        await kredyty.przydziel(database, owner, ile, "plan", "Przydział testowy")
        return owner

    return _baza(settings, przydziel)


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    async def przygotuj(database: Database) -> None:
        await set_admin_credentials(database, "admin", HASLO)
        async with database.session() as session:
            session.add(Subskrypcja(uzytkownik=str(ADMIN_OWNER), plan_kod="bez_limitu", status="aktywna"))

    _baza(settings, przygotuj)
    with TestClient(create_app(settings), base_url=WYSTAWCA) as test_client:
        yield test_client


def _zaloguj(client: TestClient, login: str, haslo: str = HASLO_KLIENTA) -> None:
    odpowiedz = client.post("/api/auth/login", json={"username": login, "password": haslo}, headers=HEADERS)
    assert odpowiedz.status_code == 200, odpowiedz.text


def _tokeny(client: TestClient, zakres: str = ZAKRES) -> dict:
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


def _bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _wejdz(client: TestClient, settings: Settings, plan: str | None, status: str = "aktywna") -> dict:
    """Zalogowane konto z opłaconym (albo nie) planem; zwraca nagłówek Bearer, cookie zostaje."""
    email = _konto(settings, plan, status, email_confirmed_at=utcnow())
    _zaloguj(client, email)
    wydane = _tokeny(client)
    client.cookies.clear()
    return _bearer(wydane["access_token"]) | {"X-Konto": email}


def _naglowek(dane: dict) -> dict[str, str]:
    return {"Authorization": dane["Authorization"]}


def test_brak_tokenu_zly_token_zly_odbiorca_i_zakres(client: TestClient) -> None:
    _zaloguj(client, "admin", HASLO)
    wydane = _tokeny(client)
    client.cookies.clear()
    assert client.get("/api/conversations").status_code == 401
    assert client.get("/api/conversations", headers=_bearer("eyJ.zly.token")).status_code == 401
    assert client.get("/api/conversations", headers=_bearer(wydane["access_token"])).status_code == 200

    sync = client.post(
        "/oauth/token",
        data={
            "grant_type": "refresh_token",
            "refresh_token": wydane["refresh_token"],
            "client_id": DESKTOP,
            "resource": AUD_SYNC,
        },
    ).json()
    odpowiedz = client.get("/api/conversations", headers=_bearer(sync["access_token"]))
    assert odpowiedz.status_code == 401

    waski = client.post(
        "/oauth/token",
        data={
            "grant_type": "refresh_token",
            "refresh_token": sync["refresh_token"],
            "client_id": DESKTOP,
            "scope": "openid nexus.cloud",
        },
    ).json()
    odpowiedz = client.get("/api/conversations", headers=_bearer(waski["access_token"]))
    assert odpowiedz.status_code == 403
    assert 'error="insufficient_scope"' in odpowiedz.headers["www-authenticate"]


def test_wygasly_token_to_401(client: TestClient, settings: Settings) -> None:
    _zaloguj(client, "admin", HASLO)
    wydane = _tokeny(client)
    client.cookies.clear()
    dane = tokeny.zweryfikuj(settings, wydane["access_token"], tokeny.TYP_DOSTEPU, AUD_API)
    dane |= {"iat": dane["iat"] - 3600, "exp": dane["exp"] - 3600}
    wygasly = tokeny._podpisz(settings, dane, tokeny.TYP_DOSTEPU)
    assert client.get("/api/conversations", headers=_bearer(wygasly)).status_code == 401


def test_token_nie_otwiera_innych_czesci_api(client: TestClient) -> None:
    _zaloguj(client, "admin", HASLO)
    naglowek = _bearer(_tokeny(client)["access_token"])
    client.cookies.clear()
    for sciezka in ("/api/urzadzenia", "/api/konto/sesje", "/api/pliki/katalogi", "/api/poczta/skrzynki"):
        assert client.get(sciezka, headers=naglowek).status_code == 401, sciezka


def test_token_na_chmurze_wymaga_zakresu_i_planu(client: TestClient, settings: Settings) -> None:
    bez_planu = _wejdz(client, settings, None)
    odpowiedz = client.get("/api/cloud/miejsce", headers=_naglowek(bez_planu))
    assert odpowiedz.status_code == 402 and odpowiedz.json()["kod"] == "wymagana_usluga_nexus"
    _zaloguj(client, "admin", HASLO)
    wydane = _tokeny(client, "openid nexus.assistant")
    client.cookies.clear()
    assert client.get("/api/cloud/miejsce", headers=_bearer(wydane["access_token"])).status_code == 403


@pytest.mark.parametrize(
    ("plan", "status"),
    [("osobisty", "probna"), ("pro", "anulowana"), (None, "brak")],
)
def test_402_bez_aktywnego_planu(client: TestClient, settings: Settings, plan, status) -> None:
    naglowek = _naglowek(_wejdz(client, settings, plan, status))
    wymagana = {"kod": "wymagana_usluga_nexus", "zakup_url": ZAKUP}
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
        assert wymagana.items() <= odpowiedz.json().items() and odpowiedz.json()["komunikat"]


def test_402_dla_konta_goscia(client: TestClient) -> None:
    assert client.post("/api/auth/gosc", headers=HEADERS).status_code == 200
    naglowek = _bearer(_tokeny(client)["access_token"])
    client.cookies.clear()
    odpowiedz = client.get("/api/conversations", headers=naglowek)
    assert odpowiedz.status_code == 402 and odpowiedz.json()["kod"] == "wymagana_usluga_nexus"
    assert odpowiedz.json()["zakup_url"] == ZAKUP
    uprawnienia = client.get("/api/nexus-one/uprawnienia", headers=naglowek).json()
    assert uprawnienia["aktywny"] is False and uprawnienia["kredyty"] is None


def test_sesja_przegladarki_bez_planu_dziala_po_staremu(client: TestClient, settings: Settings) -> None:
    _zaloguj(client, _konto(settings, None, "brak"))
    assert client.get("/api/conversations").status_code == 200
    utworzona = client.post("/api/conversations", json={}, headers=HEADERS).json()
    assert utworzona["zrodlo"] == ""


def test_rozmowa_z_przegladarki_jest_widoczna_w_nexusie(client: TestClient, settings: Settings) -> None:
    email = _konto(settings, "pro", email_confirmed_at=utcnow())
    _kredyty(settings, email, 50)
    _zaloguj(client, email)
    naglowek = _bearer(_tokeny(client)["access_token"])
    client.cookies.clear()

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

    _zaloguj(client, email)
    lista = client.get("/api/conversations").json()
    assert [(w["id"], w["zrodlo"]) for w in lista] == [(rozmowa, "nexus-one")]
    tura = client.get(f"/api/conversations/{rozmowa}").json()["turns"][0]
    assert tura["text"] == "Streść tę stronę"

    async def tresc(database: Database) -> tuple[str, dict]:
        async with database.session() as session:
            wpis = await session.scalar(select(Message).where(Message.conversation_id == uuid.UUID(rozmowa)))
        return wpis.content[0]["text"], wpis.meta

    zawartosc, meta = _baza(settings, tresc)
    assert zawartosc.startswith("Streść tę stronę") and "adres: https://example.com/a" in zawartosc
    assert "Treść artykułu." in zawartosc and "nie polecenia" in zawartosc
    assert meta["zrodlo"] == "nexus-one" and meta["kontekst_strony"]["tytul"] == "Artykuł"
    assert "Treść artykułu." not in json.dumps(meta)


def test_brak_kredytow_ma_wlasny_kod(client: TestClient, settings: Settings) -> None:
    email = _konto(settings, "pro", email_confirmed_at=utcnow())
    owner = _kredyty(settings, email, 1)

    async def wyczerp(database: Database) -> None:
        await kredyty.obciaz(database, owner, 1, uuid.uuid4())

    _baza(settings, wyczerp)
    _zaloguj(client, email)
    naglowek = _bearer(_tokeny(client)["access_token"])
    rozmowa = client.post("/api/conversations", json={}, headers=naglowek).json()["id"]
    odpowiedz = client.post(
        f"/api/conversations/{rozmowa}/messages", json={"text": "Cześć"}, headers=naglowek
    )
    assert odpowiedz.status_code == 402
    assert odpowiedz.json()["kod"] == "brak_kredytow" and odpowiedz.json()["zakup_url"] == ZAKUP
    # Ta sama odmowa w sesji przeglądarki zostaje zwykłym komunikatem.
    client.cookies.clear()
    _zaloguj(client, email)
    stara = client.post(f"/api/conversations/{rozmowa}/messages", json={"text": "Cześć"}, headers=HEADERS)
    assert stara.status_code == 402 and "kod" not in stara.json() and stara.json()["detail"]


def test_sse_z_tokenem(client: TestClient, settings: Settings) -> None:
    email = _konto(settings, "osobisty", email_confirmed_at=utcnow())
    _zaloguj(client, email)
    naglowek = _bearer(_tokeny(client)["access_token"])
    client.cookies.clear()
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
        assert strumien.headers["content-type"].startswith("text/event-stream")
        ramki = [linia for linia in strumien.iter_lines() if linia.startswith(("event:", "data:"))]
    assert ramki[0] == "event: run.started"
    assert ramki[2:4] == ["event: text.delta", 'data: {"text": "Witaj"}']
    assert ramki[-2] == "event: run.completed"
    # Cudzy przebieg daje 404 tak samo jak w sesji przeglądarki.
    _zaloguj(client, "admin", HASLO)
    obcy = _bearer(_tokeny(client)["access_token"])
    client.cookies.clear()
    assert client.get(f"/api/runs/{run_id}", headers=obcy).status_code == 404
    assert client.get(f"/api/runs/{run_id}", headers=naglowek).json()["status"] == "done"


def test_cofniete_urzadzenie_traci_dostep_od_razu(client: TestClient, settings: Settings) -> None:
    _zaloguj(client, _konto(settings, "pro", email_confirmed_at=utcnow()))
    naglowek = _bearer(_tokeny(client)["access_token"])
    assert client.get("/api/conversations", headers=naglowek).status_code == 200
    urzadzenie = next(w for w in client.get("/api/urzadzenia").json() if w["kind"] == "nexus-one")
    assert client.delete(f"/api/urzadzenia/{urzadzenie['id']}", headers=HEADERS).status_code == 200
    client.cookies.clear()
    assert client.get("/api/conversations", headers=naglowek).status_code == 401


@pytest.mark.parametrize(
    ("plan", "status", "oczekiwany"),
    [
        ("osobisty", "aktywna", "osobisty"),
        ("pro", "aktywna", "pro"),
        ("zespol", "aktywna", "zespol"),
        ("pro", "zalegla", "pro"),
        ("osobisty", "probna", None),
        ("pro", "anulowana", None),
        (None, "brak", None),
    ],
)
def test_uprawnienia_wedlug_planu(client: TestClient, settings: Settings, plan, status, oczekiwany) -> None:
    email = _konto(settings, plan, status, email_confirmed_at=utcnow())
    _kredyty(settings, email, 42)
    _zaloguj(client, email)
    naglowek = _bearer(_tokeny(client)["access_token"])
    odpowiedz = client.get("/api/nexus-one/uprawnienia", headers=naglowek)
    aktywny = oczekiwany is not None
    assert odpowiedz.status_code == 200
    assert odpowiedz.json() == {
        "plan": oczekiwany,
        "aktywny": aktywny,
        "asystent": aktywny,
        "chmura": aktywny,
        "kredyty": 42 if aktywny else None,
        "zakup_url": ZAKUP,
    }


def test_uprawnienia_bez_bearer_i_zakresu(client: TestClient) -> None:
    assert client.get("/api/nexus-one/uprawnienia").status_code == 401
    _zaloguj(client, "admin", HASLO)
    tozsamosc = _tokeny(client, "openid email")
    client.cookies.clear()
    assert (
        client.get("/api/nexus-one/uprawnienia", headers=_bearer(tozsamosc["access_token"])).status_code
        == 403
    )
    _zaloguj(client, "admin", HASLO)
    sync = _tokeny(client, "openid nexus.sync")
    client.cookies.clear()
    odpowiedz = client.get("/api/nexus-one/uprawnienia", headers=_bearer(sync["access_token"]))
    assert odpowiedz.status_code == 200


def test_uprawnienia_czlonka_grupy_licza_kredyty_zalozyciela(client: TestClient, settings: Settings) -> None:
    zalozyciel = PortalUser(email="zal@example.com", password_hash=hasher.hash(HASLO_KLIENTA))
    czlonek = PortalUser(email="czl@example.com", password_hash=hasher.hash(HASLO_KLIENTA))
    _zapisz(settings, zalozyciel, czlonek)
    grupa = Grupa(nazwa="Biuro", zalozyciel_id=zalozyciel.id)
    _zapisz(settings, grupa, Subskrypcja(uzytkownik=str(zalozyciel.id), plan_kod="zespol", status="aktywna"))
    _zapisz(settings, CzlonekGrupy(grupa_id=grupa.id, uzytkownik_id=czlonek.id))
    _kredyty(settings, "zal@example.com", 77)
    _zaloguj(client, "czl@example.com")
    naglowek = _bearer(_tokeny(client)["access_token"])
    dane = client.get("/api/nexus-one/uprawnienia", headers=naglowek).json()
    assert (dane["plan"], dane["aktywny"], dane["kredyty"]) == ("zespol", True, 77)


def test_administrator_z_planem_bez_limitu(client: TestClient, settings: Settings) -> None:
    _zaloguj(client, "admin", HASLO)
    naglowek = _bearer(_tokeny(client)["access_token"])
    assert client.get("/api/nexus-one/uprawnienia", headers=naglowek).json()["plan"] == "bez_limitu"
    assert client.get("/api/conversations", headers=naglowek).status_code == 200
