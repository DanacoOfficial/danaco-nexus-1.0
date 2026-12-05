# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_studio_preview.py
# Responsibility:   Implements test_studio_preview.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Podgląd piaskownicy studia: tylko właściciel rozmowy, hasło i gniazdo nie wychodzą do modelu."""

from __future__ import annotations

import asyncio
import json
import shutil
import socket
import tempfile
import threading
import time
import uuid
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect
from test_api import login, przygotuj_baze
from websockets.asyncio.server import unix_serve

from nexus.api.app import create_app
from nexus.api.auth import token_hash
from nexus.api.modules import studio_preview as studio_podglad
from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Database, UserSession, utcnow

ORIGIN = {"origin": "http://testserver"}
GRAFIKA = "design-studio-graphics"
FILM = "design-studio-video"
HASLO = "haslo123"


class AtrapaBrokera:
    """Gniazdo brokera stref: odpowiada na ``strefy`` i ``podglad`` według ``sesje``, zapisuje żądania."""

    def __init__(self, gniazdo_novnc: str) -> None:
        self.katalog = Path(tempfile.mkdtemp(prefix="broker-"))
        self.sciezka = str(self.katalog / "api.sock")
        self.gniazdo_novnc = gniazdo_novnc
        self.zadania: list[dict[str, Any]] = []
        self.sesje: dict[str, list[dict[str, Any]]] = {}
        self.serwer = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
        self.serwer.bind(self.sciezka)
        self.serwer.listen(16)
        threading.Thread(target=self._petla, daemon=True).start()

    def dodaj_sesje(self, strefa: str, zadanie: str, profil: str = "grafika") -> None:
        self.sesje.setdefault(strefa, []).append(
            {
                "konto": "danaco-nexus",
                "zadanie": zadanie,
                "profil": profil,
                "gotowa": True,
                "projekt": "/tajny/projekt",
            }
        )

    def usun_sesje(self) -> None:
        self.sesje.clear()

    def _strefy(self) -> dict[str, Any]:
        profile = {
            GRAFIKA: ["grafika", "strony"],
            FILM: ["wideo"],
            "design-studio-3d": ["3d", "animacja"],
        }
        return {
            nazwa: {
                "strefa": nazwa,
                "rodzaj": nazwa.removeprefix("design-studio-"),
                "profile": p,
                "sesje": self.sesje.get(nazwa, []),
            }
            for nazwa, p in profile.items()
        }

    def _petla(self) -> None:
        while True:
            try:
                polaczenie, _ = self.serwer.accept()
            except OSError:
                return
            with polaczenie:
                naglowek = json.loads(polaczenie.makefile("rb").readline())
                self.zadania.append(naglowek)
                if naglowek["op"] == "strefy":
                    koniec = {"typ": "koniec", "ok": True, "wynik": self._strefy()}
                elif naglowek["op"] == "podglad":
                    wynik = {"podglad": {"gniazdo": self.gniazdo_novnc, "haslo_vnc": HASLO}}
                    koniec = {"typ": "koniec", "ok": True, "wynik": wynik}
                else:
                    koniec = {"typ": "koniec", "ok": False, "blad": "nieznana operacja"}
                polaczenie.sendall((json.dumps(koniec) + "\n").encode())

    def zamknij(self) -> None:
        self.serwer.close()
        shutil.rmtree(self.katalog, ignore_errors=True)


class AtrapaNoVnc:
    """Serwer WebSocket na gnieździe uniksowym jak ``websockify``: wita się nagłówkiem RFB i odsyła echo."""

    def __init__(self) -> None:
        self.katalog = Path(tempfile.mkdtemp(prefix="novnc-"))
        self.sciezka = str(self.katalog / "novnc.sock")
        self.podprotokoly: list[str | None] = []
        self.petla = asyncio.new_event_loop()
        gotowe = threading.Event()
        threading.Thread(target=self._uruchom, args=(gotowe,), daemon=True).start()
        assert gotowe.wait(10)

    def _uruchom(self, gotowe: threading.Event) -> None:
        asyncio.set_event_loop(self.petla)

        async def obsluga(polaczenie: Any) -> None:
            self.podprotokoly.append(polaczenie.subprotocol)
            await polaczenie.send(b"RFB 003.008\n")
            async for wiadomosc in polaczenie:
                await polaczenie.send(b"echo:" + wiadomosc)

        async def start() -> None:
            self.serwer = await unix_serve(obsluga, self.sciezka, subprotocols=["binary"])
            gotowe.set()
            await self.serwer.serve_forever()

        try:
            self.petla.run_until_complete(start())
        except asyncio.CancelledError:
            pass

    def zamknij(self) -> None:
        self.petla.call_soon_threadsafe(self.serwer.close)
        shutil.rmtree(self.katalog, ignore_errors=True)


@pytest.fixture
def novnc() -> Iterator[AtrapaNoVnc]:
    atrapa = AtrapaNoVnc()
    yield atrapa
    atrapa.zamknij()


@pytest.fixture
def broker(novnc: AtrapaNoVnc) -> Iterator[AtrapaBrokera]:
    atrapa = AtrapaBrokera(novnc.sciezka)
    yield atrapa
    atrapa.zamknij()


@pytest.fixture
def ustawienia(tmp_path: Path, broker: AtrapaBrokera) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="",
        redis_url="",
        voice_warm_up=False,
        voice_stt_model_dir=tmp_path / "brak-modelu",
        voice_tts_dir=tmp_path / "brak-glosow",
        voice_google_key_file=tmp_path / "brak-klucza-google",
        qdrant_url="http://127.0.0.1:1",
        srodowiska_gniazdo=broker.sciezka,
    )


@pytest.fixture
def klient(ustawienia: Settings) -> Iterator[TestClient]:
    przygotuj_baze(ustawienia)
    studio_podglad._widzowie.clear()
    with TestClient(create_app(ustawienia)) as testowy:
        login(testowy)
        yield testowy


def _klient_innego_konta(klient: TestClient, ustawienia: Settings) -> tuple[TestClient, uuid.UUID]:
    obce = uuid.uuid4()

    async def zaloz() -> str:
        baza = Database(ustawienia.database_url)
        token = uuid.uuid4().hex
        async with baza.session() as sesja:
            sesja.add(
                UserSession(
                    token_hash=token_hash(token),
                    owner_id=obce,
                    expires_at=utcnow().replace(year=utcnow().year + 1),
                )
            )
        await baza.close()
        return token

    inny = TestClient(klient.app)
    inny.cookies.set(ustawienia.cookie_name, asyncio.run(zaloz()))
    return inny, obce


def _zamknij_i_poczekaj(ws: Any) -> None:
    """TestClient anuluje aplikację po wyjściu z `with`: sprzątanie serwera musi skończyć się wcześniej."""
    ws.close(1000)
    koniec = time.monotonic() + 30
    while studio_podglad._widzowie and time.monotonic() < koniec:
        time.sleep(0.02)
    assert not studio_podglad._widzowie


def _zadanie(konto: uuid.UUID, rozmowa: uuid.UUID) -> str:
    return f"nexus:{konto}:{rozmowa}"


def _ws(
    klient: TestClient, rozmowa: uuid.UUID, rodzaj: str = "graphics", naglowki: dict[str, str] | None = None
):
    return klient.websocket_connect(
        f"/api/studio/conversations/{rozmowa}/sandboxes/{rodzaj}/ws",
        headers=ORIGIN if naglowki is None else naglowki,
        subprotocols=["binary"],
    )


def test_lista_zawiera_tylko_piaskownice_konta_bez_tajemnic(
    klient: TestClient, broker: AtrapaBrokera
) -> None:
    pierwsza, druga = uuid.uuid4(), uuid.uuid4()
    broker.dodaj_sesje(GRAFIKA, _zadanie(ADMIN_OWNER, pierwsza), "strony")
    broker.dodaj_sesje(FILM, _zadanie(ADMIN_OWNER, druga), "wideo")
    broker.dodaj_sesje(FILM, _zadanie(uuid.uuid4(), uuid.uuid4()), "wideo")
    broker.dodaj_sesje(GRAFIKA, f"nexus:{ADMIN_OWNER}x:{uuid.uuid4()}", "grafika")
    odpowiedz = klient.get("/api/studio/sandboxes")
    assert odpowiedz.status_code == 200
    wynik = {(p["rozmowa"], p["rodzaj"], p["profil"]) for p in odpowiedz.json()["piaskownice"]}
    assert wynik == {(str(pierwsza), "graphics", "strony"), (str(druga), "video", "wideo")}
    tekst = odpowiedz.text
    assert (
        HASLO not in tekst and "/tajny" not in tekst and "novnc" not in tekst and "danaco-nexus" not in tekst
    )


def test_inne_konto_widzi_tylko_swoje_piaskownice(
    klient: TestClient, ustawienia: Settings, broker: AtrapaBrokera
) -> None:
    inny, obce = _klient_innego_konta(klient, ustawienia)
    moja, cudza = uuid.uuid4(), uuid.uuid4()
    broker.dodaj_sesje(GRAFIKA, _zadanie(ADMIN_OWNER, moja))
    broker.dodaj_sesje(GRAFIKA, _zadanie(obce, cudza))
    assert [p["rozmowa"] for p in klient.get("/api/studio/sandboxes").json()["piaskownice"]] == [str(moja)]
    assert [p["rozmowa"] for p in inny.get("/api/studio/sandboxes").json()["piaskownice"]] == [str(cudza)]


def test_hasla_cudzej_piaskownicy_nie_da_sie_pobrac(
    klient: TestClient, ustawienia: Settings, broker: AtrapaBrokera
) -> None:
    inny, obce = _klient_innego_konta(klient, ustawienia)
    rozmowa_obca = uuid.uuid4()
    broker.dodaj_sesje(GRAFIKA, _zadanie(obce, rozmowa_obca))
    assert (
        klient.get(f"/api/studio/conversations/{rozmowa_obca}/sandboxes/graphics/access").status_code == 404
    )
    assert not [z for z in broker.zadania if z["op"] == "podglad"]
    assert inny.get(f"/api/studio/conversations/{rozmowa_obca}/sandboxes/graphics/access").json() == {
        "haslo": HASLO
    }
    assert [z["zadanie"] for z in broker.zadania if z["op"] == "podglad"] == [_zadanie(obce, rozmowa_obca)]


def test_bez_logowania_401(klient: TestClient) -> None:
    rozmowa = uuid.uuid4()
    anonim = TestClient(klient.app)
    assert anonim.get("/api/studio/sandboxes").status_code == 401
    assert anonim.get(f"/api/studio/conversations/{rozmowa}/sandboxes/graphics/access").status_code == 401


def test_dostep_zwraca_haslo_wlascicielowi_piaskownicy(
    klient: TestClient, ustawienia: Settings, broker: AtrapaBrokera
) -> None:
    rozmowa = uuid.uuid4()
    broker.dodaj_sesje(GRAFIKA, _zadanie(ADMIN_OWNER, rozmowa))
    odpowiedz = klient.get(f"/api/studio/conversations/{rozmowa}/sandboxes/graphics/access")
    assert odpowiedz.status_code == 200 and odpowiedz.json() == {"haslo": HASLO}
    podglad = next(z for z in broker.zadania if z["op"] == "podglad")
    assert podglad["strefa"] == GRAFIKA and podglad["zadanie"] == _zadanie(ADMIN_OWNER, rozmowa)


@pytest.mark.parametrize("rodzaj", ["video", "3d", "../x", "GRAPHICS"])
def test_dostep_do_piaskownicy_bez_sesji_to_404(
    klient: TestClient, broker: AtrapaBrokera, rodzaj: str
) -> None:
    rozmowa = uuid.uuid4()
    broker.dodaj_sesje(GRAFIKA, _zadanie(ADMIN_OWNER, rozmowa))
    assert klient.get(f"/api/studio/conversations/{rozmowa}/sandboxes/{rodzaj}/access").status_code == 404
    assert not [z for z in broker.zadania if z["op"] == "podglad"]


def test_ws_przekazuje_strumien_w_obie_strony(
    klient: TestClient, ustawienia: Settings, broker: AtrapaBrokera, novnc: AtrapaNoVnc
) -> None:
    rozmowa = uuid.uuid4()
    broker.dodaj_sesje(GRAFIKA, _zadanie(ADMIN_OWNER, rozmowa))
    with _ws(klient, rozmowa) as ws:
        assert ws.receive_bytes() == b"RFB 003.008\n"
        ws.send_bytes(b"RFB 003.008\n")
        assert ws.receive_bytes() == b"echo:RFB 003.008\n"
        ws.send_bytes(b"\x03\x01\x00\x00")
        assert ws.receive_bytes() == b"echo:\x03\x01\x00\x00"
        _zamknij_i_poczekaj(ws)
    assert novnc.podprotokoly == ["binary"]


def test_ws_bez_sesji_logowania_i_z_obcym_originem_jest_odrzucony(
    klient: TestClient, ustawienia: Settings, broker: AtrapaBrokera
) -> None:
    rozmowa = uuid.uuid4()
    broker.dodaj_sesje(GRAFIKA, _zadanie(ADMIN_OWNER, rozmowa))
    with _ws(TestClient(klient.app), rozmowa) as ws, pytest.raises(WebSocketDisconnect) as blad:
        ws.receive_bytes()
    assert blad.value.code == studio_podglad.KOD_BRAK_SESJI
    with (
        _ws(klient, rozmowa, naglowki={"origin": "https://zlosliwa.example"}) as ws,
        pytest.raises(WebSocketDisconnect) as blad,
    ):
        ws.receive_bytes()
    assert blad.value.code == studio_podglad.KOD_OBCY_ORIGIN
    assert not [z for z in broker.zadania if z["op"] == "podglad"]


def test_ws_cudza_piaskownica_nie_dostaje_strumienia(
    klient: TestClient, ustawienia: Settings, broker: AtrapaBrokera
) -> None:
    inny, obce = _klient_innego_konta(klient, ustawienia)
    rozmowa_obca = uuid.uuid4()
    broker.dodaj_sesje(GRAFIKA, _zadanie(obce, rozmowa_obca))
    with _ws(klient, rozmowa_obca) as ws, pytest.raises(WebSocketDisconnect) as blad:
        ws.receive_bytes()
    assert blad.value.code == studio_podglad.KOD_KONIEC_PIASKOWNICY
    assert not [z for z in broker.zadania if z["op"] == "podglad"]
    with _ws(inny, rozmowa_obca) as ws:
        assert ws.receive_bytes() == b"RFB 003.008\n"
        _zamknij_i_poczekaj(ws)


def test_ws_konto_nie_zobaczy_piaskownicy_cudzej_tozsamosci(
    klient: TestClient, ustawienia: Settings, broker: AtrapaBrokera
) -> None:
    """Rozmowa należy do konta, ale sesja brokera jest cudza (inne zadanie): brak strumienia."""
    rozmowa = uuid.uuid4()
    broker.dodaj_sesje(GRAFIKA, _zadanie(uuid.uuid4(), rozmowa))
    with _ws(klient, rozmowa) as ws, pytest.raises(WebSocketDisconnect) as blad:
        ws.receive_bytes()
    assert blad.value.code == studio_podglad.KOD_KONIEC_PIASKOWNICY


def test_ws_zamyka_polaczenie_po_koncu_piaskownicy(
    klient: TestClient, ustawienia: Settings, broker: AtrapaBrokera, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(studio_podglad, "ODSTEP_KONTROLI_S", 0.2)
    rozmowa = uuid.uuid4()
    broker.dodaj_sesje(GRAFIKA, _zadanie(ADMIN_OWNER, rozmowa))
    with _ws(klient, rozmowa) as ws:
        assert ws.receive_bytes() == b"RFB 003.008\n"
        broker.usun_sesje()
        with pytest.raises(WebSocketDisconnect) as blad:
            ws.receive_bytes()
    assert blad.value.code == studio_podglad.KOD_KONIEC_PIASKOWNICY


def test_ws_ogranicza_liczbe_podgladow_jednej_piaskownicy(
    klient: TestClient, ustawienia: Settings, broker: AtrapaBrokera
) -> None:
    rozmowa = uuid.uuid4()
    broker.dodaj_sesje(GRAFIKA, _zadanie(ADMIN_OWNER, rozmowa))
    klucz = (ADMIN_OWNER, rozmowa, "graphics")
    studio_podglad._widzowie[klucz] = studio_podglad.MAX_WIDZOW_PIASKOWNICY
    with _ws(klient, rozmowa) as ws, pytest.raises(WebSocketDisconnect) as blad:
        ws.receive_bytes()
    assert blad.value.code == studio_podglad.KOD_ZAJETE
    assert studio_podglad._widzowie == {klucz: studio_podglad.MAX_WIDZOW_PIASKOWNICY}


def test_ws_zwalnia_miejsce_po_zamknieciu_podgladu(
    klient: TestClient, ustawienia: Settings, broker: AtrapaBrokera
) -> None:
    rozmowa = uuid.uuid4()
    broker.dodaj_sesje(GRAFIKA, _zadanie(ADMIN_OWNER, rozmowa))
    with _ws(klient, rozmowa) as ws:
        assert ws.receive_bytes() == b"RFB 003.008\n"
        assert studio_podglad._widzowie == {(ADMIN_OWNER, rozmowa, "graphics"): 1}
        _zamknij_i_poczekaj(ws)
    with _ws(klient, rozmowa) as ws:
        assert ws.receive_bytes() == b"RFB 003.008\n"
        _zamknij_i_poczekaj(ws)


def test_niedostepny_broker_to_503_a_nie_wyciek_sciezek(klient: TestClient) -> None:
    klient.app.state.settings.srodowiska_gniazdo = "/nie-istnieje/api.sock"
    odpowiedz = klient.get("/api/studio/sandboxes")
    assert odpowiedz.status_code == 503 and "/nie-istnieje" not in odpowiedz.text

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
