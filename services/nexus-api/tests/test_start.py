# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_start.py
# Responsibility:   Implements test_start.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Testy modułu „start”: pobieranie instalatorów, Web Push, zadania w toku, tryb osadzony."""

from __future__ import annotations

import asyncio
import base64
import hashlib
import json
import os
import stat
import sys
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from session_help import zaloguj_administratora

from nexus.api.app import create_app
from nexus.api.modules.embedding import panel_csp
from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Database
from nexus.push_service import ensure_vapid_key, run_finished_message, send_to_owner

HEADERS = {"X-Nexus-Request": "1"}


class FakeSender:
    """Zastępuje pywebpush: zapamiętuje wysyłki, zwraca zadany kod HTTP dla adresu."""

    def __init__(self, statuses: dict[str, int] | None = None) -> None:
        self.statuses = statuses or {}
        self.sent: list[tuple[str, dict[str, Any]]] = []

    def __call__(self, subscription: dict[str, Any], payload: str) -> int:
        self.sent.append((subscription["endpoint"], json.loads(payload)))
        return self.statuses.get(subscription["endpoint"], 201)


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        cookie_secure=False,
        redis_url="",
        voice_warm_up=False,
        voice_stt_model_dir=tmp_path / "brak-modelu",
        voice_tts_dir=tmp_path / "brak-glosow",
        voice_google_key_file=tmp_path / "brak-klucza-google",
        qdrant_url="http://127.0.0.1:1",
    )


def _prepare(settings: Settings) -> None:
    async def run() -> None:
        database = Database(settings.database_url)
        await database.create_schema()
        await database.close()

    asyncio.run(run())


@pytest.fixture
def sender() -> FakeSender:
    return FakeSender({"https://push.example.com/wygasla": 410})


@pytest.fixture(autouse=True)
def atrapa_dns(monkeypatch: pytest.MonkeyPatch) -> None:
    """Serwer powiadomień jest publiczny, a „wewnetrzny.example” wskazuje sieć prywatną."""
    from nexus import push_service

    adresy = {"wewnetrzny.example": ["10.0.0.5"]}
    publiczny = ["93.184.215.14"]
    monkeypatch.setattr(push_service, "rozwiaz_nazwe", lambda host, _port: adresy.get(host, publiczny))


@pytest.fixture
def client(settings: Settings, sender: FakeSender) -> Iterator[TestClient]:
    _prepare(settings)
    app = create_app(settings)
    app.state.push_sender = sender
    with TestClient(app) as test_client:
        yield test_client


def _login(client: TestClient) -> None:
    zaloguj_administratora(client)


# --- pobieranie ---


def test_downloads_are_public_and_whitelisted(client: TestClient, settings: Settings) -> None:
    listing = client.get("/download").json()
    assert {item["name"] for item in listing} == {
        "nexus-android.apk",
        "nexus-desktop-setup.exe",
        "nexus-rozszerzenie.zip",
    }
    assert not any(item["available"] for item in listing)
    assert client.get("/download/nexus-android.apk").status_code == 404

    settings.downloads_dir.mkdir(parents=True)
    (settings.downloads_dir / "nexus-android.apk").write_bytes(b"PK\x03\x04apk")
    (settings.downloads_dir / "tajne.txt").write_text("nie do pobrania", encoding="utf-8")

    response = client.get("/download/nexus-android.apk")
    assert response.status_code == 200
    assert response.content == b"PK\x03\x04apk"
    assert response.headers["content-type"] == "application/vnd.android.package-archive"
    assert response.headers["content-disposition"].startswith('attachment; filename="nexus-android.apk"')
    assert client.head("/download/nexus-android.apk").status_code == 200

    apk = next(item for item in client.get("/download").json() if item["name"] == "nexus-android.apk")
    assert apk["available"] is True and apk["size"] == 7
    assert apk["sha256"] is None, "suma nie jest liczona przy żądaniu — dopiero publikacja ją zapisuje"

    from nexus.api.modules import download as pobieranie

    sumy = pobieranie.zapisz_sumy(settings.downloads_dir)
    assert set(sumy) == {"nexus-android.apk"}
    apk = next(item for item in client.get("/download").json() if item["name"] == "nexus-android.apk")
    assert apk["sha256"] == hashlib.sha256(b"PK\x03\x04apk").hexdigest()
    # Plik podmieniony po publikacji traci sumę, zamiast pokazywać cudzą.
    (settings.downloads_dir / "nexus-android.apk").write_bytes(b"PK\x03\x04nowy-apk")
    apk = next(item for item in client.get("/download").json() if item["name"] == "nexus-android.apk")
    assert apk["available"] is True and apk["sha256"] is None

    assert client.get("/download/tajne.txt").status_code == 404
    assert client.get("/download/..%2Fnexus.db").status_code == 404
    assert client.get("/download/%2E%2E/nexus.db").status_code in (404, 405)


def test_pobieranie_z_wydania_za_przelacznikiem(
    client: TestClient, settings: Settings, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Klienci z <wersja>/pobieranie (MANIFEST.json) — tylko przy DANACO_NEXUS_1_DOWNLOAD_FROM_RELEASES=1.

    Włączony przełącznik: tylko plik z wersji (katalog danych nie jest czytany), lista z wersją
    i commitem, sha256 z listy = sha256 z manifestu bez liczenia przy żądaniu; APK tylko ze znacznikiem
    „podpisany”, instalator Windows także bez podpisu; plik wersji o innym rozmiarze niż w manifeście nie jest
    serwowany wcale (także zastępczo).
    """
    from nexus.api.modules import download as pobieranie

    wydanie = tmp_path / "wersja" / "pobieranie"
    wydanie.mkdir(parents=True)
    paczka = wydanie / "nexus-rozszerzenie.zip"
    paczka.write_bytes(b"PK\x03\x04rozszerzenie 1.0.512")
    suma = hashlib.sha256(paczka.read_bytes()).hexdigest()
    instalator = wydanie / "nexus-desktop-setup.exe"
    instalator.write_bytes(b"MZ instalator 1.0.512")
    manifest = {
        "commit": "c" * 40,
        "wersja": "1.0.512",
        "opis": "1.0.512+cccccccccccc",
        "pliki": [
            {"nazwa": paczka.name, "rozmiar": paczka.stat().st_size, "sha256": suma},
            {
                "nazwa": instalator.name,
                "rozmiar": instalator.stat().st_size,
                "sha256": hashlib.sha256(instalator.read_bytes()).hexdigest(),
            },
        ],
        "pominiete": [{"klient": "Android", "powod": "brak klucza podpisu APK"}],
    }
    manifest_plik = wydanie / "MANIFEST.json"
    manifest_plik.write_text(json.dumps(manifest), encoding="utf-8")
    monkeypatch.setattr(pobieranie, "katalog_wydania", lambda: wydanie)
    settings.downloads_dir.mkdir(parents=True)
    (settings.downloads_dir / "nexus-rozszerzenie.zip").write_bytes(b"PK stare 0.1.0")
    (settings.downloads_dir / "nexus-android.apk").write_bytes(b"PK apk z 19.09")

    def pozycja(nazwa: str) -> dict[str, Any]:
        return next(item for item in client.get("/download").json() if item["name"] == nazwa)

    # Domyślnie wyłączony: jak dotąd, z katalogu danych i bez wersji.
    assert settings.pobieranie_z_wydania is False
    assert client.get("/download/nexus-rozszerzenie.zip").content == b"PK stare 0.1.0"
    assert "commit" not in pozycja("nexus-rozszerzenie.zip")

    settings.pobieranie_z_wydania = True
    rozszerzenie = pozycja("nexus-rozszerzenie.zip")
    assert rozszerzenie["available"] is True
    assert rozszerzenie["version"] == "1.0.512" and rozszerzenie["version_name"] == "1.0.512+cccccccccccc"
    assert rozszerzenie["commit"] == "c" * 40
    assert rozszerzenie["sha256"] == suma == manifest["pliki"][0]["sha256"]
    assert rozszerzenie["size"] == paczka.stat().st_size
    odpowiedz = client.get("/download/nexus-rozszerzenie.zip")
    assert odpowiedz.status_code == 200 and odpowiedz.content == paczka.read_bytes()
    assert hashlib.sha256(odpowiedz.content).hexdigest() == suma
    # APK nie ma w wersji: katalog danych nie jest czytany, więc „wkrótce”, nie plik z 19.09.
    apk = pozycja("nexus-android.apk")
    assert apk["available"] is False and "sha256" not in apk
    assert client.get("/download/nexus-android.apk").status_code == 404

    # Instalator Windows jest serwowany także bez znacznika podpisu (Authenticode dopiero z certyfikatem).
    pulpit = pozycja("nexus-desktop-setup.exe")
    assert pulpit["available"] is True and pulpit["sha256"] == manifest["pliki"][1]["sha256"]
    assert client.get("/download/nexus-desktop-setup.exe").content == instalator.read_bytes()

    # Paczka wersji o innym rozmiarze niż w manifeście: ani z wersji, ani zastępczo z katalogu danych.
    paczka.write_bytes(b"PK\x03\x04podmieniona po budowie")
    assert pozycja("nexus-rozszerzenie.zip")["available"] is False
    assert client.get("/download/nexus-rozszerzenie.zip").status_code == 404
    assert client.head("/download/nexus-rozszerzenie.zip").status_code == 404


# --- Web Push ---


def test_vapid_key_created_once_with_private_mode(tmp_path: Path) -> None:
    path = tmp_path / "app" / "vapid"
    public = ensure_vapid_key(path)
    raw = base64.urlsafe_b64decode(public + "=" * (-len(public) % 4))
    assert len(raw) == 65 and raw[0] == 4
    assert ensure_vapid_key(path) == public
    assert b"PRIVATE KEY" in path.read_bytes()
    if sys.platform != "win32":
        assert stat.S_IMODE(os.stat(path).st_mode) == 0o600


def test_run_finished_message() -> None:
    done = run_finished_message(
        {"run_id": "r1", "conversation_id": "c1", "status": "done", "title": "Raport z faktur"}
    )
    assert done == {
        "title": "Zadanie zakończone",
        "body": "Raport z faktur",
        "url": "/c/c1",
        "tag": "run-c1",
        "run_id": "r1",
        "status": "done",
    }
    failed = run_finished_message({"run_id": "r2", "conversation_id": "c1", "status": "failed", "title": ""})
    assert (
        failed is not None and failed["title"] == "Zadanie nie powiodło się" and failed["body"] == "Rozmowa"
    )
    assert run_finished_message({"run_id": "r3", "conversation_id": "c1", "status": "cancelled"}) is None
    assert run_finished_message({"status": "done"}) is None


def test_push_subscriptions_and_delivery(client: TestClient, settings: Settings, sender: FakeSender) -> None:
    assert client.get("/api/push/key").status_code == 401
    _login(client)
    key = client.get("/api/push/key").json()
    assert key["available"] is True and key["subscriptions"] == 0
    assert key["public_key"] == ensure_vapid_key(settings.vapid_file)

    keys = {"p256dh": "B" + "a" * 86, "auth": "c" * 22}
    for endpoint in ("https://push.example.com/telefon", "https://push.example.com/wygasla"):
        created = client.post(
            "/api/push/subscriptions",
            json={"endpoint": endpoint, "keys": keys, "name": "Telefon"},
            headers=HEADERS,
        )
        assert created.status_code == 201, created.text
    # Ponowna subskrypcja tego samego adresu nie tworzy duplikatu.
    client.post(
        "/api/push/subscriptions",
        json={"endpoint": "https://push.example.com/telefon", "keys": keys},
        headers=HEADERS,
    )
    assert client.get("/api/push/key").json()["subscriptions"] == 2
    assert (
        client.post(
            "/api/push/subscriptions",
            json={"endpoint": "http://niebezpieczny.pl/x", "keys": keys},
            headers=HEADERS,
        ).status_code
        == 422
    )
    # Serwer wysyła żądanie pod adres subskrypcji, więc adres w sieci wewnętrznej jest odrzucany.
    for wewnetrzny in ("https://wewnetrzny.example/x", "https://127.0.0.1:8930/api", "https://localhost/x"):
        tresc = {"endpoint": wewnetrzny, "keys": keys}
        odmowa = client.post("/api/push/subscriptions", json=tresc, headers=HEADERS)
        assert odmowa.status_code == 400, wewnetrzny

    report = client.post("/api/push/test", headers=HEADERS).json()
    assert report == {"sent": 1, "removed": 1, "failed": 0}
    assert {endpoint for endpoint, _ in sender.sent} == {
        "https://push.example.com/telefon",
        "https://push.example.com/wygasla",
    }
    assert sender.sent[0][1]["title"] == "Danaco Nexus"
    assert client.get("/api/push/key").json()["subscriptions"] == 1

    client.post(
        "/api/push/unsubscribe", json={"endpoint": "https://push.example.com/telefon"}, headers=HEADERS
    )
    assert client.get("/api/push/key").json()["subscriptions"] == 0


def test_send_to_owner_drops_subscription_after_repeated_failures(settings: Settings) -> None:
    from nexus.models.push import PushSubscription

    async def run() -> list[int]:
        database = Database(settings.database_url)
        await database.create_schema()
        async with database.session() as session:
            session.add(
                PushSubscription(
                    endpoint_hash="x" * 64, endpoint="https://push.example.com/blad", p256dh="p", auth="a"
                )
            )
        failing = FakeSender({"https://push.example.com/blad": 500})
        results = []
        for _ in range(5):
            report = await send_to_owner(database, failing, {"title": "t"}, ADMIN_OWNER)
            results.append(report.removed)
        await database.close()
        return results

    assert asyncio.run(run()) == [0, 0, 0, 0, 1]


def test_powiadomienie_trafia_tylko_na_urzadzenia_wlasciciela(settings: Settings) -> None:
    """Zakończone zadanie jednego konta nie wysyła tytułu rozmowy na urządzenia innych kont."""
    import uuid

    from nexus.db import Conversation
    from nexus.models.push import PushSubscription
    from nexus.push_service import _wlasciciel_rozmowy

    klient = uuid.uuid4()

    async def run() -> dict[str, int]:
        database = Database(settings.database_url)
        await database.create_schema()
        rozmowa = Conversation(id=uuid.uuid4(), owner_id=klient, title="Umowa z kontrahentem")
        async with database.session() as session:
            session.add(rozmowa)
            session.add_all(
                [
                    PushSubscription(
                        endpoint_hash="k" * 64,
                        endpoint="https://push.example.com/klient",
                        p256dh="p",
                        auth="a",
                        owner_id=klient,
                    ),
                    PushSubscription(
                        endpoint_hash="w" * 64,
                        endpoint="https://push.example.com/wlasciciel",
                        p256dh="p",
                        auth="a",
                        owner_id=ADMIN_OWNER,
                    ),
                ]
            )
        wiadomosc = run_finished_message(
            {"status": "done", "conversation_id": str(rozmowa.id), "title": rozmowa.title, "run_id": "r"}
        )
        assert wiadomosc is not None
        owner = await _wlasciciel_rozmowy(database, wiadomosc)
        assert owner == klient
        nadawca = FakeSender({})
        await send_to_owner(database, nadawca, wiadomosc, owner)
        await database.close()
        return {adres: 1 for adres, _ in nadawca.sent}

    assert asyncio.run(run()) == {"https://push.example.com/klient": 1}


# --- zadania w toku ---


def test_active_runs_listing(client: TestClient) -> None:
    _login(client)
    assert client.get("/api/w-progress").json() == []
    conversation = client.post("/api/conversations", json={"title": "Porządki w PDF"}, headers=HEADERS).json()
    run_id = client.post(
        f"/api/conversations/{conversation['id']}/messages", json={"text": "Podziel ten PDF"}, headers=HEADERS
    ).json()["run_id"]
    listed = client.get("/api/w-progress").json()
    assert len(listed) == 1
    assert listed[0]["run_id"] == run_id
    assert listed[0]["conversation_id"] == conversation["id"]
    assert listed[0]["status"] == "queued" and listed[0]["mode"] == "chat" and listed[0]["tool"] == ""
    client.post(f"/api/runs/{run_id}/cancel", headers=HEADERS)
    assert client.get("/api/w-progress").json() == []


# --- tryb osadzony ---


def test_panel_view_may_be_framed(settings: Settings) -> None:
    settings.static_dir.mkdir(parents=True)
    (settings.static_dir / "index.html").write_text("<!doctype html><title>Nexus</title>", encoding="utf-8")
    with TestClient(create_app(settings)) as client:
        normal = client.get("/")
        assert normal.status_code == 200 and "Nexus" in normal.text
        assert "frame-ancestors 'none'" in normal.headers["content-security-policy"]
        assert normal.headers["x-frame-options"] == "DENY"
        panel = client.get("/?widok=panel")
        assert panel.status_code == 200 and "Nexus" in panel.text
        csp = panel.headers["content-security-policy"]
        assert "frame-ancestors * chrome-extension: moz-extension:" in csp and "'none'" not in csp
        assert panel.headers["x-frame-options"] == ""
        assert panel.headers["cache-control"] == "no-cache"


def test_panel_csp_helper() -> None:
    assert panel_csp("default-src 'self'; frame-ancestors 'none'; base-uri 'self'", "chrome-extension:") == (
        "default-src 'self'; frame-ancestors chrome-extension:; base-uri 'self'"
    )
    assert panel_csp("default-src 'self';", "*") == "default-src 'self'; frame-ancestors *"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
