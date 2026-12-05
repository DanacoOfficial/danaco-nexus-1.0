# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_deletion_sync.py
# Responsibility:   Implements test_deletion_sync.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Usuwanie danych Sync Nexus One po usunięciu konta (``nexus_accounts.sync_deletion``).

Testy jednostkowe biegną na atrapie transportu httpx, test integracyjny — na prawdziwym procesie
aplikacji i atrapie serwera Sync na pętli zwrotnej, która sprawdza trasę i sekret jak serwer Sync.
"""

from __future__ import annotations

import asyncio
import json
import logging
import re
import threading
import time
import uuid
from collections.abc import Callable, Iterator
from datetime import timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError
from sqlalchemy import func, select, update

from nexus_accounts import accounts as konta
from nexus_accounts import sync_deletion as sync_usuwanie
from nexus_home import cli
from nexus_home.api.app import create_app
from nexus_home.config import Settings, get_settings
from nexus_home.db import Database, utcnow
from nexus_home.models.accounts import PortalUser
from nexus_home.models.sync import UsuniecieSync

SEKRET = "sekret-testowy-sync-0123456789abcdefghijkl"
HEADERS = {"X-Nexus-Request": "1"}
TRASA = re.compile(r"^/wewnetrzne/konta/([0-9a-fA-F-]{36})/usun$")


def _settings(tmp_path: Path, **zmiany: Any) -> Settings:
    plik = tmp_path / "konfiguracja" / "sekrety" / "nexus-one-sync-sekret"
    plik.parent.mkdir(parents=True, exist_ok=True)
    plik.write_text(f"{SEKRET}\n", encoding="utf-8")
    pola: dict[str, Any] = {
        "data_dir": tmp_path / "dane",
        "database_url": f"sqlite+aiosqlite:///{(tmp_path / 'konta.db').as_posix()}",
        "cookie_secure": False,
        "sync_url": "http://sync.test",
        "sync_sekret_plik": plik,
    }
    return Settings(**(pola | zmiany))


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return _settings(tmp_path)


@pytest.fixture
async def database(settings: Settings) -> Any:
    baza = Database(settings.database_url)
    await baza.create_schema()
    yield baza
    await baza.close()


class Sync:
    """Atrapa transportu: zapisuje żądania i odpowiada kolejnymi statusami (ostatni się powtarza)."""

    def __init__(self, *statusy: int | Exception) -> None:
        self.statusy = list(statusy) or [204]
        self.zadania: list[httpx.Request] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.zadania.append(request)
        status = self.statusy.pop(0) if len(self.statusy) > 1 else self.statusy[0]
        if isinstance(status, Exception):
            raise status
        return httpx.Response(status)

    @property
    def transport(self) -> httpx.MockTransport:
        return httpx.MockTransport(self)


async def _konto(database: Database, email: str = "klient@example.com") -> uuid.UUID:
    async with database.session() as session:
        user = PortalUser(email=email, password_hash="x")
        session.add(user)
    return user.id


async def _usun(database: Database, konto: uuid.UUID) -> None:
    async with database.session() as session:
        await konta.usun_konto(session, await session.get(PortalUser, konto))


async def _wpis(database: Database, konto: uuid.UUID) -> UsuniecieSync | None:
    async with database.session() as session:
        return await session.get(UsuniecieSync, konto)


async def _zmien(database: Database, konto: uuid.UUID, **pola: Any) -> None:
    async with database.session() as session:
        await session.execute(update(UsuniecieSync).where(UsuniecieSync.owner_id == konto).values(**pola))


async def test_usuniecie_konta_zapisuje_wpis_w_tej_samej_transakcji(database: Database) -> None:
    konto = await _konto(database)
    with pytest.raises(RuntimeError, match="przerwana"):
        async with database.session() as session:
            await konta.usun_konto(session, await session.get(PortalUser, konto))
            raise RuntimeError("transakcja przerwana")
    assert await _wpis(database, konto) is None
    async with database.session() as session:
        assert await session.get(PortalUser, konto) is not None

    przed = utcnow()
    await _usun(database, konto)
    wpis = await _wpis(database, konto)
    assert wpis is not None and wpis.wykonane_at is None and wpis.proby == 0 and wpis.ostatni_blad == ""
    assert przed <= wpis.nastepna_at <= utcnow() and wpis.utworzone_at == wpis.nastepna_at


async def test_ponowne_zgloszenie_przywraca_wpis_do_kolejki(database: Database) -> None:
    konto = await _konto(database)
    await _usun(database, konto)
    pozniej = utcnow() + timedelta(hours=3)
    await _zmien(database, konto, wykonane_at=utcnow(), nastepna_at=pozniej, proby=2)
    async with database.session() as session:
        await sync_usuwanie.zglos(session, konto)
    wpis = await _wpis(database, konto)
    assert wpis is not None and wpis.wykonane_at is None and wpis.nastepna_at <= utcnow()
    assert wpis.proby == 2


@pytest.mark.parametrize("status", [200, 202, 204])
async def test_potwierdzone_usuniecie_oznacza_wpis_jako_wykonany(
    settings: Settings, database: Database, status: int
) -> None:
    konto = await _konto(database)
    await _usun(database, konto)
    sync = Sync(status)
    wynik = await sync_usuwanie.ponow_oczekujace(settings, database, sync.transport)
    assert wynik == {"wykonane": 1, "bledy": 0}
    assert await sync_usuwanie.wyslij(settings, konto, SEKRET, sync.transport) == status
    zadanie = sync.zadania.pop()
    assert sync.zadania[0].url == zadanie.url
    [zadanie] = sync.zadania
    assert zadanie.method == "POST"
    assert str(zadanie.url) == f"http://sync.test/wewnetrzne/konta/{konto}/usun"
    assert zadanie.headers["X-Nexus-One-Sekret"] == SEKRET
    assert zadanie.extensions["timeout"]["read"] == sync_usuwanie.CZAS_ZADANIA_S == 10.0
    wpis = await _wpis(database, konto)
    assert wpis is not None and wpis.wykonane_at is not None and wpis.ostatni_blad == ""
    assert await sync_usuwanie.ponow_oczekujace(settings, database, sync.transport) == {
        "wykonane": 0,
        "bledy": 0,
    }
    assert len(sync.zadania) == 1


@pytest.mark.parametrize(
    ("odpowiedz", "opis"),
    [
        (404, "pod adresem serwera Sync nie ma punktu usuwania konta (404)"),
        (403, "serwer Sync odrzucił sekret (403)"),
        (500, "serwer Sync odpowiedział 500"),
        (201, "serwer Sync odpowiedział 201"),
        (httpx.ConnectError("odmowa"), "brak połączenia z serwerem Sync (ConnectError)"),
    ],
)
async def test_nieudane_usuniecie_czeka_na_kolejna_probe(
    settings: Settings, database: Database, odpowiedz: int | Exception, opis: str, caplog: Any
) -> None:
    konto = await _konto(database)
    await _usun(database, konto)
    sync = Sync(odpowiedz)
    przed = utcnow()
    with caplog.at_level(logging.WARNING, logger="nexus_accounts.sync_deletion"):
        wynik = await sync_usuwanie.ponow_oczekujace(settings, database, sync.transport)
    assert wynik == {"wykonane": 0, "bledy": 1}
    assert SEKRET not in caplog.text and str(konto) in caplog.text
    wpis = await _wpis(database, konto)
    assert wpis is not None and wpis.wykonane_at is None and wpis.proby == 1 and wpis.ostatni_blad == opis
    assert przed + timedelta(minutes=2) <= wpis.nastepna_at <= utcnow() + timedelta(minutes=2)

    assert await sync_usuwanie.ponow_oczekujace(settings, database, sync.transport) == {
        "wykonane": 0,
        "bledy": 0,
    }
    assert len(sync.zadania) == 1
    udane = Sync(204)
    wynik = await sync_usuwanie.ponow_oczekujace(settings, database, udane.transport, wszystkie=True)
    assert wynik == {"wykonane": 1, "bledy": 0} and len(udane.zadania) == 1


@pytest.mark.parametrize(
    ("proby", "przerwa"),
    [
        (0, timedelta(minutes=1)),
        (1, timedelta(minutes=2)),
        (3, timedelta(minutes=8)),
        (10, timedelta(minutes=1024)),
        (11, timedelta(hours=24)),
        (10_000, timedelta(hours=24)),
    ],
)
def test_przerwa_miedzy_probami(proby: int, przerwa: timedelta) -> None:
    assert sync_usuwanie.przerwa(proby) == przerwa


async def test_po_limicie_prob_blad_w_dzienniku_i_dalsze_ponawianie(
    settings: Settings, database: Database, caplog: Any
) -> None:
    konto = await _konto(database)
    await _usun(database, konto)
    await _zmien(database, konto, proby=sync_usuwanie.MAKS_PROB - 2)
    sync = Sync(503)
    with caplog.at_level(logging.ERROR, logger="nexus_accounts.sync_deletion"):
        await sync_usuwanie.ponow_oczekujace(settings, database, sync.transport)
        assert not [r for r in caplog.records if r.levelno == logging.ERROR]
        await sync_usuwanie.ponow_oczekujace(settings, database, sync.transport, wszystkie=True)
        bledy = [r for r in caplog.records if r.levelno == logging.ERROR]
        assert len(bledy) == 1 and f"po {sync_usuwanie.MAKS_PROB} próbach" in bledy[0].getMessage()
        await sync_usuwanie.ponow_oczekujace(settings, database, sync.transport, wszystkie=True)
        assert len([r for r in caplog.records if r.levelno == logging.ERROR]) == 1
    assert sync_usuwanie.MAKS_PROB == 20
    wpis = await _wpis(database, konto)
    assert wpis is not None and wpis.proby == sync_usuwanie.MAKS_PROB + 1 and wpis.wykonane_at is None
    assert len(sync.zadania) == 3


@pytest.mark.parametrize(
    "zmiany", [{"sync_url": ""}, {"sync_sekret_plik": Path("/nie/ma/takiego/pliku")}], ids=["adres", "sekret"]
)
async def test_bez_adresu_albo_sekretu_nic_nie_jest_wysylane(tmp_path: Path, zmiany: dict[str, Any]) -> None:
    settings = _settings(tmp_path, **zmiany)
    database = Database(settings.database_url)
    await database.create_schema()
    konto = await _konto(database)
    await _usun(database, konto)
    sync = Sync(204)
    assert await sync_usuwanie.ponow_oczekujace(settings, database, sync.transport) == {
        "wykonane": 0,
        "bledy": 0,
    }
    assert sync.zadania == [] and not sync_usuwanie.wlaczone(settings)
    if "sync_sekret_plik" in zmiany:
        assert sync_usuwanie.sekret(settings) == ""
    wpis = await _wpis(database, konto)
    assert wpis is not None and wpis.wykonane_at is None
    await database.close()


def test_sekret_bez_bialych_znakow_i_pusty_plik(tmp_path: Path) -> None:
    settings = _settings(tmp_path)
    assert sync_usuwanie.sekret(settings) == SEKRET and sync_usuwanie.wlaczone(settings)
    settings.sync_sekret_plik.write_text(" \n", encoding="utf-8")
    assert sync_usuwanie.sekret(settings) == "" and not sync_usuwanie.wlaczone(settings)


async def test_jeden_proces_przejmuje_wpis(settings: Settings, database: Database) -> None:
    konto = await _konto(database)
    await _usun(database, konto)
    teraz = utcnow()
    assert await sync_usuwanie._przejmij(database, konto, teraz, False)
    assert not await sync_usuwanie._przejmij(database, konto, teraz, False)
    wpis = await _wpis(database, konto)
    assert wpis is not None and wpis.nastepna_at == teraz + sync_usuwanie.ZAJECIE
    assert sync_usuwanie.ZAJECIE == timedelta(minutes=5)
    assert not await sync_usuwanie._przejmij(database, konto, teraz + timedelta(minutes=4), False)
    assert await sync_usuwanie._przejmij(database, konto, teraz + sync_usuwanie.ZAJECIE, False)
    assert await sync_usuwanie._przejmij(database, konto, teraz, True)
    await _zmien(database, konto, wykonane_at=teraz)
    assert not await sync_usuwanie._przejmij(database, konto, teraz + timedelta(days=1), True)


async def test_wpis_przejety_przez_inny_proces_nie_wstrzymuje_reszty(
    settings: Settings, database: Database, monkeypatch: pytest.MonkeyPatch
) -> None:
    przejety, wolny = await _konto(database, "a@example.com"), await _konto(database, "b@example.com")
    for konto in (przejety, wolny):
        await _usun(database, konto)
    await _zmien(database, przejety, utworzone_at=utcnow() - timedelta(minutes=1))
    przejmij = sync_usuwanie._przejmij

    async def inny_proces_wzial_pierwszy(baza: Database, owner: uuid.UUID, *argumenty: Any) -> bool:
        return owner != przejety and await przejmij(baza, owner, *argumenty)

    monkeypatch.setattr(sync_usuwanie, "_przejmij", inny_proces_wzial_pierwszy)
    sync = Sync(204)
    assert await sync_usuwanie.ponow_oczekujace(settings, database, sync.transport) == {
        "wykonane": 1,
        "bledy": 0,
    }
    assert [str(z.url) for z in sync.zadania] == [f"http://sync.test/wewnetrzne/konta/{wolny}/usun"]


async def test_rownolegle_procesy_wysylaja_wpis_raz(settings: Settings, database: Database) -> None:
    konta_usuniete = [await _konto(database, f"k{numer}@example.com") for numer in range(3)]
    for konto in konta_usuniete:
        await _usun(database, konto)
    sync = Sync(204)
    wyniki = await asyncio.gather(
        *(sync_usuwanie.ponow_oczekujace(settings, database, sync.transport) for _ in range(3))
    )
    assert sum(wynik["wykonane"] for wynik in wyniki) == 3
    assert sorted(str(z.url) for z in sync.zadania) == sorted(
        f"http://sync.test/wewnetrzne/konta/{konto}/usun" for konto in konta_usuniete
    )


async def test_paczka_i_kolejnosc_od_najstarszego(settings: Settings, database: Database) -> None:
    teraz = utcnow()
    async with database.session() as session:
        session.add_all(
            UsuniecieSync(
                owner_id=uuid.UUID(int=numer + 1),
                utworzone_at=teraz - timedelta(minutes=numer),
                nastepna_at=teraz,
            )
            for numer in range(sync_usuwanie.PACZKA + 1)
        )
    sync = Sync(204)
    wynik = await sync_usuwanie.ponow_oczekujace(settings, database, sync.transport)
    assert wynik["wykonane"] == sync_usuwanie.PACZKA == 100
    najmlodszy = await _wpis(database, uuid.UUID(int=1))
    assert najmlodszy is not None and najmlodszy.wykonane_at is None
    assert str(sync.zadania[0].url).endswith(f"/{uuid.UUID(int=sync_usuwanie.PACZKA + 1)}/usun")


async def test_wykonane_wpisy_znikaja_po_30_dniach(settings: Settings, database: Database) -> None:
    stare, swieze = await _konto(database, "a@example.com"), await _konto(database, "b@example.com")
    for konto in (stare, swieze):
        await _usun(database, konto)
    teraz = utcnow()
    await _zmien(database, stare, wykonane_at=teraz - timedelta(days=30, minutes=1))
    await _zmien(database, swieze, wykonane_at=teraz - timedelta(days=29, hours=23))
    await sync_usuwanie.ponow_oczekujace(settings, database, Sync(204).transport)
    assert await _wpis(database, stare) is None
    assert await _wpis(database, swieze) is not None
    assert sync_usuwanie.ZACHOWAJ_WYKONANE == timedelta(days=30)


async def test_zakonczenie_wpisu_usunietego_w_miedzyczasie(database: Database) -> None:
    await sync_usuwanie._zakoncz(database, uuid.uuid4(), None)
    await sync_usuwanie._zakoncz(database, uuid.uuid4(), "błąd")
    async with database.session() as session:
        assert await session.scalar(select(func.count()).select_from(UsuniecieSync)) == 0


async def test_stan_kolejki(database: Database) -> None:
    teraz = utcnow()
    prog = teraz - sync_usuwanie.ALARM_PO
    wiersze = {
        "swiezy": {"utworzone_at": prog + timedelta(seconds=1)},
        "na_progu": {"utworzone_at": prog},
        "zalegly": {"utworzone_at": prog - timedelta(seconds=1)},
        "po_limicie": {"utworzone_at": teraz, "proby": sync_usuwanie.MAKS_PROB},
        "przed_limitem": {"utworzone_at": teraz, "proby": sync_usuwanie.MAKS_PROB - 1},
        "wykonany": {"utworzone_at": prog - timedelta(days=1), "wykonane_at": teraz},
    }
    async with database.session() as session:
        session.add_all(UsuniecieSync(owner_id=uuid.uuid4(), **pola) for pola in wiersze.values())
    assert await sync_usuwanie.stan_kolejki(database, teraz) == {
        "oczekujace": 5,
        "zalegle": 1,
        "po_limicie": 1,
        "wykonane": 1,
    }
    assert sync_usuwanie.ALARM_PO == timedelta(hours=48) and sync_usuwanie.ALARM_PO_H == 48
    # Bez podanej chwili liczy się bieżąca, a wpis „na progu” zdążył już przekroczyć próg.
    assert (await sync_usuwanie.stan_kolejki(database))["zalegle"] == 2


@pytest.mark.parametrize(
    ("odpowiedz", "wynik"),
    [
        (httpx.Response(200, json={"status": "ok"}), "ok — http://sync.test/health/live → HTTP 200"),
        (httpx.Response(503, json={"status": "ok"}), "→ HTTP 503: pod adresem DANACO_NEXUS_1_HOME_SYNC_URL"),
        (httpx.Response(200, json={"status": "inny"}), "→ HTTP 200: pod adresem"),
        (httpx.Response(200, json=["ok"]), "→ HTTP 200: pod adresem"),
        (httpx.Response(200, text="<html>"), "→ HTTP 200: pod adresem"),
        (httpx.ConnectError("odmowa"), "http://sync.test/health/live: brak połączenia (ConnectError)"),
    ],
)
async def test_sprawdzenie_serwera_sync(
    settings: Settings, odpowiedz: httpx.Response | Exception, wynik: str
) -> None:
    def obsluz(request: httpx.Request) -> httpx.Response:
        assert request.method == "GET" and request.url.path == "/health/live"
        if isinstance(odpowiedz, Exception):
            raise odpowiedz
        return odpowiedz

    opis = await sync_usuwanie.sprawdz_serwer(settings, httpx.MockTransport(obsluz))
    assert wynik in opis and opis.startswith("ok") == wynik.startswith("ok")


def test_konfiguracja_adresu_i_pliku_sekretu(tmp_path: Path) -> None:
    assert Settings(sync_url=" http://127.0.0.1:8991/ ").sync_url == "http://127.0.0.1:8991"
    assert Settings(sync_url="https://sync.example.com").sync_url == "https://sync.example.com"
    assert Settings().sync_url == "" and Settings().sync_odstep_s == 60.0
    for zly in ("ftp://127.0.0.1:8991", "http://", "http://127.0.0.1:8991/?a=1", "127.0.0.1:8991"):
        with pytest.raises(ValidationError, match="DANACO_NEXUS_1_HOME_SYNC_URL"):
            Settings(sync_url=zly)
    with pytest.raises(ValidationError):
        Settings(sync_odstep_s=0)
    etap = Settings(data_dir=tmp_path / "etap" / "dane")
    assert etap.sync_sekret_plik == tmp_path / "etap" / "konfiguracja" / "secrets" / "nexus-one-sync-secret"


async def test_petla_ponawia_i_przetrwa_blad(
    settings: Settings, monkeypatch: pytest.MonkeyPatch, caplog: Any
) -> None:
    wyniki: list[dict[str, int] | Exception] = [
        RuntimeError("baza niedostępna"),
        {"wykonane": 0, "bledy": 0},
        {"wykonane": 2, "bledy": 1},
    ]
    gotowe = asyncio.Event()

    async def ponow(*_args: Any, **_kwargs: Any) -> dict[str, int]:
        wynik = wyniki.pop(0)
        if not wyniki:
            gotowe.set()
        if isinstance(wynik, Exception):
            raise wynik
        return wynik

    monkeypatch.setattr(sync_usuwanie, "ponow_oczekujace", ponow)
    szybkie = settings.model_copy(update={"sync_odstep_s": 0.01})
    with caplog.at_level(logging.INFO, logger="nexus_accounts.sync_deletion"):
        zadanie = asyncio.create_task(sync_usuwanie.petla(szybkie, Database(settings.database_url)))
        await asyncio.wait_for(gotowe.wait(), 5)
        await asyncio.sleep(0.05)
        zadanie.cancel()
        with pytest.raises(asyncio.CancelledError):
            await zadanie
    komunikaty = [r.getMessage() for r in caplog.records]
    assert "Błąd wysyłki usunięć danych Sync" in komunikaty
    assert [k for k in komunikaty if k.startswith("Usuwanie danych Sync")] == [
        "Usuwanie danych Sync: {'wykonane': 2, 'bledy': 1}"
    ]


class AtrapaSync:
    """Serwer HTTP na pętli zwrotnej z trasą usuwania jak w umowie ``umowy/sync``."""

    def __init__(self, sekret: str) -> None:
        self.sekret = sekret
        self.niedostepny = 0
        self.usuniete: list[str] = []
        atrapa = self

        class Obsluga(BaseHTTPRequestHandler):
            def log_message(self, *_args: Any) -> None:
                return

            def _odpowiedz(self, status: int, tresc: dict[str, Any] | None = None) -> None:
                dane = json.dumps(tresc).encode() if tresc is not None else b""
                self.send_response(status)
                if tresc is not None:
                    self.send_header("Content-Type", "application/problem+json")
                self.send_header("Content-Length", str(len(dane)))
                self.end_headers()
                self.wfile.write(dane)

            def do_GET(self) -> None:  # noqa: N802 - nazwa z BaseHTTPRequestHandler
                if self.path == "/health/live":
                    dane = b'{"status":"ok"}'
                    self.send_response(200)
                    self.send_header("Content-Type", "application/json")
                    self.send_header("Content-Length", str(len(dane)))
                    self.end_headers()
                    self.wfile.write(dane)
                    return
                self._odpowiedz(404, {"status": 404, "code": "not_found"})

            def do_POST(self) -> None:  # noqa: N802 - nazwa z BaseHTTPRequestHandler
                trasa = TRASA.match(self.path)
                if trasa is None:
                    self._odpowiedz(404, {"status": 404, "code": "not_found"})
                    return
                if atrapa.niedostepny:
                    atrapa.niedostepny -= 1
                    self._odpowiedz(503, {"status": 503, "code": "unavailable"})
                    return
                if self.headers.get("X-Nexus-One-Sekret") != atrapa.sekret:
                    self._odpowiedz(403, {"status": 403, "code": "forbidden"})
                    return
                atrapa.usuniete.append(trasa.group(1).lower())
                self._odpowiedz(204)

        self.serwer = ThreadingHTTPServer(("127.0.0.1", 0), Obsluga)
        self.adres = f"http://127.0.0.1:{self.serwer.server_address[1]}"
        self.watek = threading.Thread(target=self.serwer.serve_forever, daemon=True)

    def __enter__(self) -> AtrapaSync:
        self.watek.start()
        return self

    def __exit__(self, *_args: object) -> None:
        self.serwer.shutdown()
        self.serwer.server_close()


@pytest.fixture
def atrapa_sync() -> Iterator[AtrapaSync]:
    with AtrapaSync(SEKRET) as atrapa:
        yield atrapa


def _czekaj(warunek: Callable[[], bool], limit_s: float = 10.0) -> None:
    koniec = time.monotonic() + limit_s
    while not warunek():
        assert time.monotonic() < koniec, "warunek nie spełnił się w czasie"
        time.sleep(0.02)


def test_usluga_wysyla_usuniecie_do_serwera_sync(tmp_path: Path, atrapa_sync: AtrapaSync) -> None:
    settings = _settings(tmp_path, sync_url=atrapa_sync.adres, sync_odstep_s=0.05)
    with TestClient(create_app(settings, dzienniki=False)) as client:
        odpowiedz = client.post(
            "/api/account/registration",
            json={"email": "klient@example.com", "password": "klient-portalu-2026", "zgoda": True},
            headers=HEADERS,
        )
        assert odpowiedz.status_code == 201, odpowiedz.text
        konto = uuid.UUID(odpowiedz.json()["id"])

        async def usun() -> None:
            database = Database(settings.database_url)
            await _usun(database, konto)
            await database.close()

        asyncio.run(usun())
        _czekaj(lambda: atrapa_sync.usuniete == [str(konto)])

        async def wpis() -> UsuniecieSync | None:
            database = Database(settings.database_url)
            wynik = await _wpis(database, konto)
            await database.close()
            return wynik

        _czekaj(lambda: (asyncio.run(wpis()) or UsuniecieSync()).wykonane_at is not None)


def test_polecenie_usuwanie_sync(
    tmp_path: Path, atrapa_sync: AtrapaSync, monkeypatch: pytest.MonkeyPatch, capsys: Any
) -> None:
    settings = _settings(tmp_path, sync_url=atrapa_sync.adres)
    monkeypatch.setenv("DANACO_NEXUS_1_HOME_DATA_DIR", str(settings.data_dir))
    monkeypatch.setenv("DANACO_NEXUS_1_HOME_DATABASE_URL", settings.database_url)
    monkeypatch.setenv("DANACO_NEXUS_1_HOME_SYNC_SECRET_FILE", str(settings.sync_sekret_plik))
    monkeypatch.setenv("DANACO_NEXUS_1_HOME_SYNC_URL", "")
    get_settings.cache_clear()
    try:
        assert cli.main(["usuwanie-sync", "kontrola"]) == 0
        assert "Wysyłka wyłączona" in capsys.readouterr().out
        assert cli.main(["usuwanie-sync", "ponow"]) == 1
        assert "Wysyłka wyłączona" in capsys.readouterr().out

        monkeypatch.setenv("DANACO_NEXUS_1_HOME_SYNC_URL", atrapa_sync.adres)
        get_settings.cache_clear()

        async def przygotuj() -> tuple[uuid.UUID, uuid.UUID]:
            database = Database(settings.database_url)
            pierwsze = await _konto(database, "a@example.com")
            drugie = await _konto(database, "b@example.com")
            for konto in (pierwsze, drugie):
                await _usun(database, konto)
            await _zmien(database, pierwsze, utworzone_at=utcnow() - timedelta(hours=49))
            await database.close()
            return pierwsze, drugie

        pierwsze, drugie = asyncio.run(przygotuj())
        assert cli.main(["usuwanie-sync", "kontrola"]) == 1
        wyjscie = capsys.readouterr().out
        assert "oczekujące 2, zaległe (ponad 48 h) 1, po 20 próbach 0, wykonane 0." in wyjscie
        assert f"Serwer Sync: ok — {atrapa_sync.adres}/health/live → HTTP 200" in wyjscie

        atrapa_sync.niedostepny = 1
        assert cli.main(["usuwanie-sync", "ponow"]) == 1
        assert "Wysłane usunięcia danych Sync: 1, z błędem: 1." in capsys.readouterr().out
        assert cli.main(["usuwanie-sync", "ponow"]) == 0
        assert "Wysłane usunięcia danych Sync: 1, z błędem: 0." in capsys.readouterr().out
        assert sorted(atrapa_sync.usuniete) == sorted([str(pierwsze), str(drugie)])
        assert cli.main(["usuwanie-sync", "kontrola"]) == 0
        assert "oczekujące 0, zaległe (ponad 48 h) 0, po 20 próbach 0, wykonane 2." in capsys.readouterr().out
        assert SEKRET not in capsys.readouterr().out
    finally:
        get_settings.cache_clear()


def test_kontrola_zglasza_wpisy_po_limicie_prob(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: Any
) -> None:
    settings = _settings(tmp_path, sync_url="")
    monkeypatch.setenv("DANACO_NEXUS_1_HOME_DATA_DIR", str(settings.data_dir))
    monkeypatch.setenv("DANACO_NEXUS_1_HOME_DATABASE_URL", settings.database_url)
    get_settings.cache_clear()

    async def przygotuj() -> None:
        database = Database(settings.database_url)
        await database.create_schema()
        async with database.session() as session:
            session.add(UsuniecieSync(owner_id=uuid.uuid4(), proby=sync_usuwanie.MAKS_PROB))
        await database.close()

    try:
        asyncio.run(przygotuj())
        assert cli.main(["usuwanie-sync", "kontrola"]) == 1
        assert "po 20 próbach 1" in capsys.readouterr().out
    finally:
        get_settings.cache_clear()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
