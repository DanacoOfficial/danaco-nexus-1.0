# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_browser_on_live.py
# Responsibility:   Implements test_browser_on_live.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Przeglądarka agenta na żywo: sterownik (gniazdo sesji CDP, proxy, sterowanie, bezczynność).

Testy sterownika uruchamiają prawdziwy Chromium przez Node i pomijają się tam, gdzie go nie ma.
Nie wychodzą do internetu: strony to ``about:blank`` i serwer na pętli zwrotnej (który proxy
sieci ma odrzucić).
"""

from __future__ import annotations

import http.server
import json
import shutil
import socket
import threading
import time
import uuid
from collections.abc import Iterator
from pathlib import Path

import pytest

from nexus.creative.browser import NODE, BladPrzegladarki, Przegladarka, gniazdo_konta

BEZ_CHROMIUM = pytest.mark.skipif(not Path(NODE).exists(), reason="brak środowiska Node")


class KlientGniazda:
    """Minimalny klient protokołu gniazda sesji (wiersze JSON) do sprawdzania sterownika."""

    def __init__(self, sciezka: Path) -> None:
        self.gniazdo = socket.socket(socket.AF_UNIX)
        self.gniazdo.settimeout(15)
        self.gniazdo.connect(str(sciezka))
        self.plik = self.gniazdo.makefile("rw", encoding="utf-8")
        self._numer = 0

    def wyslij(self, metoda: str, parametry: dict | None = None) -> dict:
        self._numer += 1
        self.plik.write(json.dumps({"id": self._numer, "m": metoda, "p": parametry or {}}) + "\n")
        self.plik.flush()
        while True:
            odpowiedz = json.loads(self.plik.readline())
            if odpowiedz.get("id") == self._numer:
                return odpowiedz

    def zamknij(self) -> None:
        self.plik.close()
        self.gniazdo.close()


@pytest.fixture
def przegladarka() -> Iterator[Przegladarka]:
    okno = Przegladarka(uuid.uuid4())
    yield okno
    okno.zamknij()
    shutil.rmtree(gniazdo_konta(okno.wlasciciel).parent, ignore_errors=True)


@pytest.fixture
def serwer_lokalny() -> Iterator[tuple[int, list[str]]]:
    zadania: list[str] = []

    class Obsluga(http.server.BaseHTTPRequestHandler):
        def do_GET(self) -> None:  # noqa: N802
            zadania.append(self.path)
            self.send_response(200)
            self.end_headers()
            self.wfile.write(b"<title>wewnetrzny</title>tajne dane serwera")

        def log_message(self, *_: object) -> None:
            pass

    serwer = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Obsluga)
    watek = threading.Thread(target=serwer.serve_forever, daemon=True)
    watek.start()
    yield serwer.server_address[1], zadania
    serwer.shutdown()


@BEZ_CHROMIUM
def test_sesja_ma_gniazdo_a_druga_sesja_konta_jest_odrzucona(przegladarka: Przegladarka) -> None:
    przegladarka.polecenie({"akcja": "otworz", "adres": "about:blank"})
    gniazdo = gniazdo_konta(przegladarka.wlasciciel)
    assert gniazdo.exists()

    druga = Przegladarka(przegladarka.wlasciciel)
    with pytest.raises(BladPrzegladarki, match="jedna sesja na konto"):
        druga.polecenie({"akcja": "otworz", "adres": "about:blank"})
    druga.zamknij()
    assert gniazdo.exists(), "odrzucona druga sesja nie może usunąć gniazda pierwszej"

    przegladarka.zamknij()
    assert not gniazdo.exists()


@BEZ_CHROMIUM
def test_podglad_dostaje_zdarzenie_o_poleceniu_agenta(przegladarka: Przegladarka) -> None:
    przegladarka.polecenie({"akcja": "otworz", "adres": "about:blank"})
    klient = KlientGniazda(gniazdo_konta(przegladarka.wlasciciel))
    try:
        przegladarka.polecenie({"akcja": "stan"})
        while True:
            wiadomosc = json.loads(klient.plik.readline())
            if wiadomosc.get("zd") == "@agent":
                break
    finally:
        klient.zamknij()


@BEZ_CHROMIUM
def test_inne_konto_ma_wlasna_sesje(przegladarka: Przegladarka) -> None:
    przegladarka.polecenie({"akcja": "otworz", "adres": "about:blank"})
    inne = Przegladarka(uuid.uuid4())
    try:
        inne.polecenie({"akcja": "otworz", "adres": "about:blank"})
        assert gniazdo_konta(inne.wlasciciel).exists()
    finally:
        inne.zamknij()
        shutil.rmtree(gniazdo_konta(inne.wlasciciel).parent, ignore_errors=True)


@BEZ_CHROMIUM
def test_ruch_przegladarki_do_adresu_serwera_odrzuca_proxy(
    przegladarka: Przegladarka, serwer_lokalny: tuple[int, list[str]]
) -> None:
    port, zadania = serwer_lokalny
    stan = przegladarka.polecenie({"akcja": "otworz", "adres": f"http://127.0.0.1:{port}/"})
    assert "tajne dane" not in stan["tekst"]
    assert zadania == [], "żądanie do adresu własnego serwera nie może dojść do celu"


@BEZ_CHROMIUM
def test_zamkniecie_zabija_proces_sterownika_i_sprzata_gniazdo() -> None:
    okno = Przegladarka(uuid.uuid4())
    okno.polecenie({"akcja": "otworz", "adres": "about:blank"})
    proces = okno._proces
    assert proces is not None
    okno.zamknij()
    assert proces.poll() is not None
    assert not gniazdo_konta(okno.wlasciciel).exists()
    assert okno._przekaznik is None
    shutil.rmtree(gniazdo_konta(okno.wlasciciel).parent, ignore_errors=True)


@BEZ_CHROMIUM
def test_po_padzie_sterownika_nowy_start_nie_zostawia_starego_proxy() -> None:
    okno = Przegladarka(uuid.uuid4())
    try:
        okno.polecenie({"akcja": "otworz", "adres": "about:blank"})
        stara_siec = okno._siec
        stary_proces = okno._proces
        assert stara_siec is not None and stary_proces is not None
        stary_proces.kill()
        stary_proces.wait()
        okno.polecenie({"akcja": "otworz", "adres": "about:blank"})  # nowy sterownik, nowe proxy
        assert okno._siec is not stara_siec
        assert not stara_siec.katalog.exists(), "poprzednie proxy musi zostać zamknięte"
    finally:
        okno.zamknij()
        shutil.rmtree(gniazdo_konta(okno.wlasciciel).parent, ignore_errors=True)
    assert okno._siec is None and okno._przekaznik is None


@BEZ_CHROMIUM
def test_gniazdo_odrzuca_metody_spoza_wykazu(przegladarka: Przegladarka) -> None:
    przegladarka.polecenie({"akcja": "otworz", "adres": "about:blank"})
    klient = KlientGniazda(gniazdo_konta(przegladarka.wlasciciel))
    try:
        assert "niedostępna" in klient.wyslij("Browser.close")["blad"]
        assert "niedostępna" in klient.wyslij("Target.createTarget", {"url": "about:blank"})["blad"]
        zrzut = klient.wyslij("Page.captureScreenshot", {"format": "jpeg", "quality": 30})
        assert zrzut["wynik"]["data"]
    finally:
        klient.zamknij()


@BEZ_CHROMIUM
def test_przejecie_wstrzymuje_agenta_a_oddanie_go_wznawia(
    przegladarka: Przegladarka, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("DANACO_NEXUS_1_WAIT_FOR_RETURN_MS", "10000")
    przegladarka.polecenie({"akcja": "otworz", "adres": "about:blank"})
    klient = KlientGniazda(gniazdo_konta(przegladarka.wlasciciel))
    try:
        assert klient.wyslij("@sterowanie", {"stan": "uzytkownik"})["wynik"]["sterowanie"] == "uzytkownik"
        wynik: dict = {}

        def agent() -> None:
            wynik["stan"] = przegladarka.polecenie({"akcja": "stan"})

        watek = threading.Thread(target=agent)
        watek.start()
        watek.join(1.0)
        assert watek.is_alive(), "agent ma czekać, dopóki użytkownik ma sterowanie"
        klient.wyslij("@sterowanie", {"stan": "agent"})
        watek.join(10)
        assert not watek.is_alive()
        assert wynik["stan"]["adres"] == "about:blank"
    finally:
        klient.zamknij()


@BEZ_CHROMIUM
def test_agent_dostaje_informacje_gdy_sterowanie_nie_wraca(
    przegladarka: Przegladarka, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("DANACO_NEXUS_1_WAIT_FOR_RETURN_MS", "300")
    przegladarka.polecenie({"akcja": "otworz", "adres": "about:blank"})
    klient = KlientGniazda(gniazdo_konta(przegladarka.wlasciciel))
    try:
        klient.wyslij("@sterowanie", {"stan": "uzytkownik"})
        with pytest.raises(BladPrzegladarki, match="przejął sterowanie"):
            przegladarka.polecenie({"akcja": "stan"})
    finally:
        klient.zamknij()


@BEZ_CHROMIUM
def test_rozlaczenie_podgladu_oddaje_sterowanie_agentowi(przegladarka: Przegladarka) -> None:
    przegladarka.polecenie({"akcja": "otworz", "adres": "about:blank"})
    klient = KlientGniazda(gniazdo_konta(przegladarka.wlasciciel))
    klient.wyslij("@sterowanie", {"stan": "uzytkownik"})
    klient.zamknij()
    czas = time.monotonic()
    assert przegladarka.polecenie({"akcja": "stan"})["adres"] == "about:blank"
    # Bez oddania agent czekałby pełne 30 s (CZEKANIE_NA_ODDANIE_MS); granica z zapasem na obciążenie.
    assert time.monotonic() - czas < 20


@BEZ_CHROMIUM
def test_bezczynnosc_zamyka_sesje_a_agent_dostaje_wyjasnienie(
    przegladarka: Przegladarka, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("DANACO_NEXUS_1_IDLE_MS", "500")
    monkeypatch.setenv("DANACO_NEXUS_1_IDLE_STEP_MS", "100")
    przegladarka.polecenie({"akcja": "otworz", "adres": "about:blank"})
    gniazdo = gniazdo_konta(przegladarka.wlasciciel)
    koniec = time.monotonic() + 30
    while gniazdo.exists() and time.monotonic() < koniec:
        time.sleep(0.1)
    assert not gniazdo.exists(), "po bezczynności gniazdo sesji ma zniknąć"
    with pytest.raises(BladPrzegladarki, match="wygasła po 10 minutach"):
        przegladarka.polecenie({"akcja": "klik", "co": "cokolwiek"})
    # Nowe otwarcie strony zakłada sesję od nowa.
    przegladarka.polecenie({"akcja": "otworz", "adres": "about:blank"})
    assert gniazdo.exists()


# ======================================================================================
# Kanał WebSocket: atrapa sesji CDP (bez Chromium)
# ======================================================================================

import asyncio  # noqa: E402
import base64  # noqa: E402
from typing import Any  # noqa: E402

from fastapi.testclient import TestClient  # noqa: E402
from starlette.websockets import WebSocketDisconnect  # noqa: E402
from test_api import login, przygotuj_baze  # noqa: E402

from nexus.api.app import create_app  # noqa: E402
from nexus.api.modules import browser_on_live as kanal  # noqa: E402
from nexus.api.modules.browser_on_live import (  # noqa: E402
    BladCdp,
    LimitWiadomosci,
    SesjaPodgladu,
    SledzenieSieci,
    klawisz_na_cdp,
    pudelko_elementu,
    wpis_konsoli,
    wpis_wyjatku,
)
from nexus.config import Settings  # noqa: E402
from nexus.db import ADMIN_OWNER, Database, UserSession, utcnow  # noqa: E402

JPEG = base64.b64encode(b"\xff\xd8\xff\xe0jpeg-atrapa").decode()


class AtrapaCdp:
    """Sesja CDP karty agenta: zapisuje polecenia, na żądanie emituje klatki i zdarzenia."""

    def __init__(self, klatek: int = 0) -> None:
        self.wywolania: list[tuple[str, dict[str, Any]]] = []
        self.sluchacze: list[Any] = []
        self.sterowanie = "agent"
        self.zamknieta = False
        self.klatek = klatek
        self.odpowiedzi: dict[str, Any] = {}
        self._petla: asyncio.AbstractEventLoop | None = None

    def metody(self) -> list[str]:
        return [m for m, _ in self.wywolania]

    def parametry(self, metoda: str) -> list[dict[str, Any]]:
        return [p for m, p in self.wywolania if m == metoda]

    async def wyslij(self, metoda: str, parametry: dict[str, Any] | None = None) -> dict[str, Any]:
        self._petla = asyncio.get_running_loop()
        self.wywolania.append((metoda, dict(parametry or {})))
        if metoda == "Page.startScreencast":
            for numer in range(self.klatek):
                self._petla.call_soon(self.emituj, "Page.screencastFrame", klatka(numer + 1))
        elif metoda == "@stan":
            return {"sterowanie": self.sterowanie, "adres": "https://przyklad.pl/", "tytul": "Przykład"}
        elif metoda == "@sterowanie":
            self.sterowanie = (parametry or {})["stan"]
            return {"sterowanie": self.sterowanie}
        elif metoda in self.odpowiedzi:
            odpowiedz = self.odpowiedzi[metoda]
            if isinstance(odpowiedz, Exception):
                raise odpowiedz
            return odpowiedz(parametry) if callable(odpowiedz) else odpowiedz
        return {}

    def subskrybuj(self, wywolanie: Any) -> Any:
        self.sluchacze.append(wywolanie)
        return lambda: self.sluchacze.remove(wywolanie) if wywolanie in self.sluchacze else None

    async def zamknij(self) -> None:
        self.zamknieta = True

    def emituj(self, nazwa: str, p: dict[str, Any]) -> None:
        for sluchacz in list(self.sluchacze):
            sluchacz(nazwa, p)


def klatka(numer: int, *, teraz: float | None = None) -> dict[str, Any]:
    return {
        "data": JPEG,
        "sessionId": numer,
        "metadata": {
            "deviceWidth": 1440,
            "deviceHeight": 900,
            "timestamp": teraz if teraz is not None else time.time(),
        },
    }


class Zegar:
    def __init__(self) -> None:
        self.teraz = 1000.0

    def __call__(self) -> float:
        return self.teraz


class Odbiornik:
    """Zbiera wiadomości wysłane do klienta; opcjonalnie wolny (każde wysłanie czeka)."""

    def __init__(self, opoznienie: float = 0.0) -> None:
        self.wiadomosci: list[dict[str, Any]] = []
        self.opoznienie = opoznienie

    async def __call__(self, ramka: dict[str, Any]) -> None:
        if self.opoznienie:
            await asyncio.sleep(self.opoznienie)
        self.wiadomosci.append(ramka)

    def typy(self, typ: str) -> list[dict[str, Any]]:
        return [w for w in self.wiadomosci if w["typ"] == typ]


async def uruchom(sesja: SesjaPodgladu) -> asyncio.Task[Any]:
    return asyncio.create_task(sesja.petla_wysylki())


async def poczekaj(warunek: Any, limit: float = 15.0) -> None:
    """Czeka na warunek do terminu; termin z zapasem na obciążoną maszynę, nie stałe opóźnienie."""
    koniec = time.monotonic() + limit
    while not warunek():
        assert time.monotonic() < koniec, "warunek nie został spełniony"
        await asyncio.sleep(0.01)


async def oproznij(sesja: SesjaPodgladu) -> None:
    """Czeka, aż pętla wysyłki dostarczy wszystko, co czekało w kolejkach."""
    await poczekaj(lambda: not (sesja._krytyczne or sesja._zwykle or sesja._klatka))
    await asyncio.sleep(0)


async def sesja_z_atrapa(
    atrapa: AtrapaCdp | None = None, odbiornik: Odbiornik | None = None, **opcje: Any
) -> tuple[SesjaPodgladu, AtrapaCdp, Odbiornik, asyncio.Task[Any]]:
    atrapa = atrapa or AtrapaCdp()
    odbiornik = odbiornik or Odbiornik()
    sesja = SesjaPodgladu(odbiornik, ADMIN_OWNER, **opcje)
    zadanie = await uruchom(sesja)
    await sesja.podlacz(atrapa)
    return sesja, atrapa, odbiornik, zadanie


# ---- obraz --------------------------------------------------------------------------------


async def test_screencast_przekazuje_klatki_i_potwierdza_kazda() -> None:
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa(AtrapaCdp(klatek=3))
    try:
        await poczekaj(lambda: len(atrapa.parametry("Page.screencastFrameAck")) == 3)
        assert "Page.startScreencast" in atrapa.metody()
        start = atrapa.parametry("Page.startScreencast")[0]
        assert start["format"] == "jpeg" and start["maxWidth"] and start["quality"]
        klatki = odbiornik.typy("klatka")
        assert klatki, "klatka musi dojść do klienta"
        assert klatki[0]["dane"] == JPEG and klatki[0]["w"] == 1440 and klatki[0]["h"] == 900
        assert klatki[0]["t"] > 0 and klatki[0]["s"] >= klatki[0]["t"] - 1
        assert sorted(p["sessionId"] for p in atrapa.parametry("Page.screencastFrameAck")) == [1, 2, 3]
        numery = [w["seq"] for w in odbiornik.wiadomosci]
        assert numery == sorted(numery) and len(set(numery)) == len(numery), "seq rośnie bez powtórzeń"
    finally:
        zadanie.cancel()


async def test_wolny_odbiorca_gubi_stare_klatki_i_zostaje_najnowsza() -> None:
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa(odbiornik=Odbiornik(opoznienie=0.15))
    try:
        for numer in range(1, 9):
            atrapa.emituj("Page.screencastFrame", klatka(numer))
        await poczekaj(lambda: len(atrapa.parametry("Page.screencastFrameAck")) == 8, 20)
        wyslane = odbiornik.typy("klatka")
        assert len(wyslane) < 8, "wolny odbiorca nie dostaje wszystkich klatek"
        assert sesja.zgubione_klatki >= 1
        assert sesja.zgubione_klatki + len(wyslane) == 8
        # ostatnia klatka nigdy nie jest zgubiona — użytkownik widzi aktualny stan strony
        assert wyslane[-1]["dane"] == JPEG
        assert sorted(p["sessionId"] for p in atrapa.parametry("Page.screencastFrameAck")) == list(
            range(1, 9)
        ), "zgubione klatki też są potwierdzane, żeby Chromium nie wstrzymał strumienia"
    finally:
        zadanie.cancel()


async def test_zmiana_rozmiaru_panelu_restartuje_screencast_z_ograniczeniami() -> None:
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa()
    try:
        await sesja.obsluz({"typ": "rozmiar", "szerokosc": 640, "wysokosc": 400, "jakosc": 500})
        assert atrapa.metody().count("Page.stopScreencast") == 1
        ostatni = atrapa.parametry("Page.startScreencast")[-1]
        assert (ostatni["maxWidth"], ostatni["maxHeight"], ostatni["quality"]) == (640, 400, 90)
        await sesja.obsluz({"typ": "rozmiar", "szerokosc": "duzy", "wysokosc": 1})
        await oproznij(sesja)
        assert odbiornik.typy("blad")[-1]["kod"] == "format"
    finally:
        zadanie.cancel()


# ---- wejście i przejęcie ----------------------------------------------------------------------


async def test_wejscie_bez_przejecia_jest_odrzucane() -> None:
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa()
    try:
        atrapa.emituj("Page.screencastFrame", klatka(1))
        await sesja.obsluz({"typ": "mysz", "zdarzenie": "wcisnieto", "x": 10, "y": 10, "przycisk": "lewy"})
        await sesja.obsluz({"typ": "klawisz", "zdarzenie": "wcisnieto", "klawisz": "a", "kod": "KeyA"})
        await sesja.obsluz({"typ": "nawiguj", "adres": "https://przyklad.pl"})
        await sesja.obsluz({"typ": "wskazywanie", "wlacz": True})
        await poczekaj(lambda: len(odbiornik.typy("blad")) == 4)
        assert {b["kod"] for b in odbiornik.typy("blad")} == {"bez_przejecia"}
        assert not [m for m in atrapa.metody() if m.startswith("Input.") or m == "Page.navigate"]
    finally:
        zadanie.cancel()


async def test_po_przejeciu_mysz_i_klawiatura_trafiaja_do_przegladarki_a_oddanie_je_wylacza() -> None:
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa()
    try:
        atrapa.emituj("Page.screencastFrame", klatka(1))
        await sesja.obsluz({"typ": "przejmij"})
        assert atrapa.sterowanie == "uzytkownik" and sesja.przejete
        await oproznij(sesja)
        assert odbiornik.typy("stan")[-1]["sterowanie"] == "uzytkownik"

        await sesja.obsluz(
            {"typ": "mysz", "zdarzenie": "wcisnieto", "x": 100.5, "y": 200, "przycisk": "lewy"}
        )
        await sesja.obsluz(
            {"typ": "mysz", "zdarzenie": "puszczono", "x": 100.5, "y": 200, "przycisk": "lewy"}
        )
        await sesja.obsluz({"typ": "mysz", "zdarzenie": "kolo", "x": 5, "y": 5, "dx": 0, "dy": 120})
        await sesja.obsluz({"typ": "klawisz", "zdarzenie": "wcisnieto", "klawisz": "a", "kod": "KeyA"})
        await sesja.obsluz({"typ": "klawisz", "zdarzenie": "puszczono", "klawisz": "a", "kod": "KeyA"})
        mysz = atrapa.parametry("Input.dispatchMouseEvent")
        assert [m["type"] for m in mysz] == ["mousePressed", "mouseReleased", "mouseWheel"]
        assert mysz[0]["x"] == 100.5 and mysz[0]["y"] == 200 and mysz[0]["button"] == "left"
        assert mysz[2]["deltaY"] == 120
        klawisze = atrapa.parametry("Input.dispatchKeyEvent")
        assert [k["type"] for k in klawisze] == ["keyDown", "keyUp"] and klawisze[0]["text"] == "a"

        await sesja.obsluz({"typ": "oddaj"})
        assert atrapa.sterowanie == "agent" and not sesja.przejete
        await sesja.obsluz({"typ": "mysz", "zdarzenie": "ruch", "x": 1, "y": 1})
        assert len(atrapa.parametry("Input.dispatchMouseEvent")) == 3
        await oproznij(sesja)
        assert odbiornik.typy("blad")[-1]["kod"] == "bez_przejecia"
    finally:
        zadanie.cancel()


async def test_wspolrzedne_z_poza_strony_sa_przycinane_a_smieci_odrzucane() -> None:
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa()
    try:
        atrapa.emituj("Page.screencastFrame", klatka(1))
        await sesja.obsluz({"typ": "przejmij"})
        await sesja.obsluz({"typ": "mysz", "zdarzenie": "ruch", "x": 99999, "y": -5})
        await sesja.obsluz({"typ": "mysz", "zdarzenie": "ruch", "x": "a", "y": 1})
        await sesja.obsluz({"typ": "mysz", "zdarzenie": "ruch", "x": float("nan"), "y": 1})
        await sesja.obsluz({"typ": "mysz", "zdarzenie": "eksplozja", "x": 1, "y": 1})
        assert atrapa.parametry("Input.dispatchMouseEvent") == [
            {"type": "mouseMoved", "x": 1440.0, "y": 0.0, "button": "none", "modifiers": 0}
        ]
    finally:
        zadanie.cancel()


def test_klawisze_specjalne_znaki_ascii_i_polskie_litery() -> None:
    enter = klawisz_na_cdp({"zdarzenie": "wcisnieto", "klawisz": "Enter", "kod": "Enter"})
    assert enter == [
        (
            "Input.dispatchKeyEvent",
            {
                "type": "keyDown",
                "key": "Enter",
                "code": "Enter",
                "windowsVirtualKeyCode": 13,
                "modifiers": 0,
                "text": "\r",
            },
        )
    ]
    strzalka = klawisz_na_cdp({"zdarzenie": "wcisnieto", "klawisz": "ArrowDown", "kod": "ArrowDown"})
    assert strzalka[0][1]["type"] == "rawKeyDown" and strzalka[0][1]["windowsVirtualKeyCode"] == 40
    assert klawisz_na_cdp({"zdarzenie": "wcisnieto", "klawisz": "ł"}) == [("Input.insertText", {"text": "ł"})]
    assert klawisz_na_cdp({"zdarzenie": "puszczono", "klawisz": "ł"}) == []
    skrot = klawisz_na_cdp({"zdarzenie": "wcisnieto", "klawisz": "a", "kod": "KeyA", "modyfikatory": 2})
    assert skrot[0][1]["type"] == "rawKeyDown" and "text" not in skrot[0][1]
    assert klawisz_na_cdp({"zdarzenie": "wcisnieto", "klawisz": "F5"}) == []
    assert klawisz_na_cdp({}) == []


# ---- nawigacja i SSRF --------------------------------------------------------------------------


@pytest.mark.parametrize(
    "adres",
    [
        "http://127.0.0.1:18946/api/health",
        "http://10.0.0.1/",
        "http://169.254.169.254/latest/meta-data/",
        "http://localhost/",
        "file:///etc/passwd",
        "javascript:alert(1)",
    ],
)
async def test_nawigacja_do_adresu_wewnetrznego_jest_odrzucona_przez_check_url(adres: str) -> None:
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa()
    try:
        await sesja.obsluz({"typ": "przejmij"})
        await sesja.obsluz({"typ": "nawiguj", "adres": adres})
        await poczekaj(lambda: odbiornik.typy("blad"))
        blad = odbiornik.typy("blad")[-1]
        assert blad["kod"] == "adres" and "Nie można otworzyć" in blad["komunikat"]
        assert "Page.navigate" not in atrapa.metody()
    finally:
        zadanie.cancel()


async def test_nawigacja_do_adresu_zewnetrznego_idzie_po_sprawdzeniu() -> None:
    sprawdzone: list[str] = []

    def sprawdz(adres: str) -> str:
        sprawdzone.append(adres)
        return adres

    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa(sprawdz_adres=sprawdz)
    try:
        await sesja.obsluz({"typ": "przejmij"})
        await sesja.obsluz({"typ": "nawiguj", "adres": "przyklad.pl/cennik"})
        assert sprawdzone == ["https://przyklad.pl/cennik"]
        assert atrapa.parametry("Page.navigate") == [{"url": "https://przyklad.pl/cennik"}]
    finally:
        zadanie.cancel()


async def test_bez_sesji_przegladarki_nawigacja_uruchamia_wlasna_po_sprawdzeniu() -> None:
    atrapa = AtrapaCdp()
    uruchomiono: list[str] = []

    async def uruchom_wlasna(wlasciciel: Any, adres: str) -> AtrapaCdp:
        uruchomiono.append(adres)
        return atrapa

    odbiornik = Odbiornik()
    sesja = SesjaPodgladu(odbiornik, ADMIN_OWNER, sprawdz_adres=lambda a: a, uruchom_wlasna=uruchom_wlasna)
    zadanie = await uruchom(sesja)
    try:
        await sesja.obsluz({"typ": "nawiguj", "adres": "https://przyklad.pl/"})
        assert uruchomiono == ["https://przyklad.pl/"] and sesja.zrodlo is atrapa
        await sesja.obsluz({"typ": "nawiguj", "adres": "http://127.0.0.1:1/"})
        assert uruchomiono == ["https://przyklad.pl/"]
    finally:
        zadanie.cancel()


async def test_historia_wstecz_dalej_odswiez() -> None:
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa()
    try:
        atrapa.odpowiedzi["Page.getNavigationHistory"] = {
            "currentIndex": 1,
            "entries": [{"id": 7}, {"id": 8}, {"id": 9}],
        }
        await sesja.obsluz({"typ": "przejmij"})
        await sesja.obsluz({"typ": "historia", "akcja": "wstecz"})
        await sesja.obsluz({"typ": "historia", "akcja": "dalej"})
        await sesja.obsluz({"typ": "historia", "akcja": "odswiez"})
        assert [p["entryId"] for p in atrapa.parametry("Page.navigateToHistoryEntry")] == [7, 9]
        assert "Page.reload" in atrapa.metody()
    finally:
        zadanie.cancel()


# ---- konsola, sieć --------------------------------------------------------------------------


async def test_konsola_i_wyjatki_trafiaja_do_klienta_z_miejscem_w_kodzie() -> None:
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa()
    try:
        atrapa.emituj(
            "Runtime.consoleAPICalled",
            {
                "type": "warning",
                "args": [{"type": "string", "value": "uwaga"}, {"type": "number", "value": 3}],
                "timestamp": 1750000000000,
                "stackTrace": {
                    "callFrames": [{"url": "https://przyklad.pl/app.js", "lineNumber": 11, "columnNumber": 4}]
                },
            },
        )
        atrapa.emituj(
            "Runtime.exceptionThrown",
            {
                "exceptionDetails": {
                    "text": "Uncaught",
                    "lineNumber": 41,
                    "columnNumber": 8,
                    "url": "https://przyklad.pl/app.js",
                    "exception": {"description": "TypeError: x is undefined\n    at f (app.js:42:9)"},
                }
            },
        )
        await poczekaj(lambda: len(odbiornik.typy("konsola")) == 2)
        ostrzezenie, blad = odbiornik.typy("konsola")
        assert (
            ostrzezenie["poziom"],
            ostrzezenie["tekst"],
            ostrzezenie["wiersz"],
            ostrzezenie["kolumna"],
        ) == ("warn", "uwaga 3", 12, 5)
        assert ostrzezenie["zrodlo"].endswith("app.js") and ostrzezenie["czas"] == 1750000000000
        assert (blad["poziom"], blad["tekst"], blad["wiersz"]) == ("error", "TypeError: x is undefined", 42)
    finally:
        zadanie.cancel()


def test_przeksztalcenia_konsoli_maja_wartosci_domyslne() -> None:
    assert wpis_konsoli({"type": "trace", "args": []}, 5)["poziom"] == "log"
    assert (
        wpis_konsoli({"type": "log", "args": [{"type": "object", "description": "Object"}]}, 5)["tekst"]
        == "Object"
    )
    assert wpis_wyjatku({}, 9)["tekst"] == "Nieznany błąd"


async def test_siec_sklada_wpis_z_adresu_statusu_i_czasu_takze_dla_bledow_i_przekierowan() -> None:
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa()
    try:
        atrapa.emituj(
            "Network.requestWillBeSent",
            {
                "requestId": "1",
                "timestamp": 10.0,
                "type": "Fetch",
                "request": {"url": "https://przyklad.pl/api", "method": "POST"},
            },
        )
        atrapa.emituj("Network.responseReceived", {"requestId": "1", "response": {"status": 201}})
        atrapa.emituj("Network.loadingFinished", {"requestId": "1", "timestamp": 10.25})
        atrapa.emituj(
            "Network.requestWillBeSent",
            {
                "requestId": "2",
                "timestamp": 20.0,
                "type": "Image",
                "request": {"url": "https://przyklad.pl/a.png", "method": "GET"},
            },
        )
        atrapa.emituj("Network.loadingFailed", {"requestId": "2", "timestamp": 20.5})
        atrapa.emituj(
            "Network.requestWillBeSent",
            {
                "requestId": "3",
                "timestamp": 30.0,
                "type": "Document",
                "request": {"url": "http://przyklad.pl/", "method": "GET"},
            },
        )
        atrapa.emituj(
            "Network.requestWillBeSent",
            {
                "requestId": "3",
                "timestamp": 30.1,
                "type": "Document",
                "request": {"url": "https://przyklad.pl/", "method": "GET"},
                "redirectResponse": {"status": 301},
            },
        )
        await poczekaj(lambda: len(odbiornik.typy("siec")) == 3)
        api, obraz, przekierowanie = odbiornik.typy("siec")
        assert (api["metoda"], api["adres"], api["status"], api["czasMs"], api["rodzaj"]) == (
            "POST",
            "https://przyklad.pl/api",
            201,
            250,
            "fetch",
        )
        assert (obraz["status"], obraz["rodzaj"], obraz["czasMs"]) == (0, "zasob", 500)
        assert (przekierowanie["status"], przekierowanie["adres"], przekierowanie["rodzaj"]) == (
            301,
            "http://przyklad.pl/",
            "dokument",
        )
    finally:
        zadanie.cancel()


def test_sledzenie_sieci_ogranicza_liczbe_sledzonych_zadan() -> None:
    siec = SledzenieSieci()
    for numer in range(SledzenieSieci.LIMIT + 50):
        siec.zdarzenie(
            "Network.requestWillBeSent", {"requestId": str(numer), "request": {"url": "https://x.pl/"}}
        )
    assert len(siec._zadania) == SledzenieSieci.LIMIT


async def test_kolejka_konsoli_jest_ograniczona_a_stan_nie_ginie() -> None:
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa(odbiornik=Odbiornik(opoznienie=0.05))
    zadanie.cancel()  # wstrzymujemy wysyłkę: kolejki rosną
    for numer in range(kanal.LIMIT_KOLEJKI + 20):
        atrapa.emituj("Runtime.consoleAPICalled", {"type": "log", "args": [{"value": str(numer)}]})
    sesja.blad("test", "komunikat krytyczny")
    assert sesja.zgubione_wpisy == 20
    assert len(sesja._zwykle) == kanal.LIMIT_KOLEJKI
    assert sesja._zwykle[0]["tekst"] == "20", "giną najstarsze wpisy"
    assert any(k["typ"] == "blad" for k in sesja._krytyczne)


# ---- inspektor --------------------------------------------------------------------------------


def _model() -> dict[str, Any]:
    return {
        "width": 200,
        "height": 40,
        "content": [50, 50, 250, 50, 250, 90, 50, 90],
        "padding": [40, 40, 260, 40, 260, 100, 40, 100],
        "border": [38, 38, 262, 38, 262, 102, 38, 102],
        "margin": [18, 28, 282, 28, 282, 112, 18, 112],
    }


def test_pudelko_elementu_liczy_grubosc_warstw_i_obrys() -> None:
    pudelko, obrys = pudelko_elementu(_model())
    assert pudelko == {
        "szerokosc": 200,
        "wysokosc": 40,
        "margines": [10, 20, 10, 20],
        "ramka": [2, 2, 2, 2],
        "wypelnienie": [10, 10, 10, 10],
    }
    assert obrys == {"x": 38.0, "y": 38.0, "w": 224.0, "h": 64.0}


def _przygotuj_inspektora(atrapa: AtrapaCdp) -> None:
    atrapa.odpowiedzi.update(
        {
            "DOM.pushNodesByBackendIdsToFrontend": {"nodeIds": [77]},
            "DOM.describeNode": {
                "node": {
                    "nodeName": "BUTTON",
                    "attributes": ["class", "kup", "id", "kup-teraz"],
                    "children": [
                        {"nodeType": 1, "nodeName": "SPAN", "attributes": ["class", "a"]},
                        {"nodeType": 1, "nodeName": "SPAN"},
                        {"nodeType": 3, "nodeName": "#text"},
                    ],
                }
            },
            "DOM.resolveNode": {"object": {"objectId": "obj-1"}},
            "Runtime.callFunctionOn": {"result": {"value": "main > button#kup-teraz"}},
            "DOM.getOuterHTML": {"outerHTML": '<button class="kup" id="kup-teraz">Kup</button>'},
            "CSS.getComputedStyleForNode": {
                "computedStyle": [
                    {"name": "display", "value": "inline-block"},
                    {"name": "cursor", "value": "pointer"},
                    {"name": "color", "value": "rgb(0, 0, 0)"},
                ]
            },
            "DOM.getBoxModel": {"model": _model()},
            "DOM.getDocument": {"root": {"nodeId": 1}},
            "DOM.querySelector": {"nodeId": 77},
        }
    )


async def test_select_an_element_wlacza_tryb_wskazywania_i_opisuje_kliknity_element() -> None:
    atrapa = AtrapaCdp()
    _przygotuj_inspektora(atrapa)
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa(atrapa)
    try:
        await sesja.obsluz({"typ": "przejmij"})
        await sesja.obsluz({"typ": "wskazywanie", "wlacz": True})
        tryb = atrapa.parametry("Overlay.setInspectMode")[-1]
        assert tryb["mode"] == "searchForNode" and tryb["highlightConfig"]["showInfo"]
        assert {"DOM.enable", "Overlay.enable", "CSS.enable"} <= set(atrapa.metody())

        atrapa.emituj("Overlay.inspectNodeRequested", {"backendNodeId": 5})
        await poczekaj(lambda: odbiornik.typy("wskazano"))
        wskazano = odbiornik.typy("wskazano")[0]
        wezel = wskazano["wezel"]
        assert wezel["selektor"] == "main > button#kup-teraz" and wezel["znacznik"] == "button"
        assert wezel["atrybuty"] == {"class": "kup", "id": "kup-teraz"}
        assert wezel["outerHTML"].startswith("<button")
        assert wezel["style"] == {"display": "inline-block", "color": "rgb(0, 0, 0)"}, (
            "tylko wybrane style obliczone"
        )
        assert wezel["pudelko"]["margines"] == [10, 20, 10, 20]
        assert [d["selektor"] for d in wezel["dzieci"]] == [
            "main > button#kup-teraz > span:nth-of-type(1)",
            "main > button#kup-teraz > span:nth-of-type(2)",
        ]
        assert wskazano["obrys"]["w"] == 224.0
        assert atrapa.parametry("DOM.pushNodesByBackendIdsToFrontend") == [{"backendNodeIds": [5]}]
        assert atrapa.parametry("Overlay.setInspectMode")[-1]["mode"] == "none", (
            "tryb wskazywania jest jednorazowy"
        )
        assert not sesja.wskazywanie
    finally:
        zadanie.cancel()


async def test_najazd_we_wskazywaniu_wysyla_obrys_elementu_pod_wskaznikiem() -> None:
    atrapa = AtrapaCdp()
    _przygotuj_inspektora(atrapa)
    atrapa.odpowiedzi["DOM.getNodeForLocation"] = {"backendNodeId": 9}
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa(atrapa)
    try:
        atrapa.emituj("Page.screencastFrame", klatka(1))
        await sesja.obsluz({"typ": "przejmij"})
        await sesja.obsluz(
            {"typ": "mysz", "zdarzenie": "ruch", "x": 60, "y": 60}
        )  # bez wskazywania: brak najazdu
        await oproznij(sesja)
        assert not odbiornik.typy("najazd")
        await sesja.obsluz({"typ": "wskazywanie", "wlacz": True})
        await sesja.obsluz({"typ": "mysz", "zdarzenie": "ruch", "x": 60, "y": 60})
        await poczekaj(lambda: odbiornik.typy("najazd"))
        assert atrapa.parametry("DOM.getNodeForLocation") == [{"x": 60, "y": 60}]
        assert odbiornik.typy("najazd")[-1]["obrys"] == {"x": 38.0, "y": 38.0, "w": 224.0, "h": 64.0}
        await sesja.obsluz({"typ": "wskazywanie", "wlacz": False})
        await oproznij(sesja)
        assert odbiornik.typy("najazd")[-1]["obrys"] is None
    finally:
        zadanie.cancel()


async def test_pobranie_wezla_po_selektorze() -> None:
    atrapa = AtrapaCdp()
    _przygotuj_inspektora(atrapa)
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa(atrapa)
    try:
        await sesja.obsluz({"typ": "wezel", "id": 4, "selektor": "#kup-teraz"})
        await oproznij(sesja)
        odpowiedz = odbiornik.typy("wezel")[0]
        assert odpowiedz["id"] == 4 and odpowiedz["wezel"]["znacznik"] == "button"
        assert atrapa.parametry("DOM.querySelector") == [{"nodeId": 1, "selector": "#kup-teraz"}]
        atrapa.odpowiedzi["DOM.querySelector"] = {"nodeId": 0}
        await sesja.obsluz({"typ": "wezel", "id": 5, "selektor": "#brak"})
        await oproznij(sesja)
        assert odbiornik.typy("wezel")[1]["wezel"] is None
    finally:
        zadanie.cancel()


async def test_zrzut_zwraca_obraz_png() -> None:
    atrapa = AtrapaCdp()
    atrapa.odpowiedzi["Page.captureScreenshot"] = {"data": "UE5H"}
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa(atrapa)
    try:
        await sesja.obsluz({"typ": "zrzut", "id": 9})
        await oproznij(sesja)
        assert odbiornik.typy("zrzut") == [
            {"typ": "zrzut", "seq": odbiornik.typy("zrzut")[0]["seq"], "id": 9, "dane": "UE5H"}
        ]
    finally:
        zadanie.cancel()


async def test_blad_polecenia_cdp_nie_przerywa_sesji() -> None:
    atrapa = AtrapaCdp()
    atrapa.odpowiedzi["Page.captureScreenshot"] = BladCdp("Sesja przeglądarki nie odpowiada.")
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa(atrapa)
    try:
        await sesja.obsluz({"typ": "zrzut", "id": 1})
        await sesja.obsluz({"typ": "ping", "t": 5})
        await oproznij(sesja)
        assert odbiornik.typy("zrzut")[0]["dane"] == ""
        assert odbiornik.typy("pong")
    finally:
        zadanie.cancel()


# ---- limity ------------------------------------------------------------------------------------


async def test_bezczynnosc_10_minut_zamyka_sesje_przegladarki_wg_wstrzyknietego_zegara() -> None:
    zegar = Zegar()
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa(zegar=zegar)
    try:
        zegar.teraz += 599
        assert not await sesja.sprawdz_bezczynnosc()
        await sesja.obsluz(
            {"typ": "mysz", "zdarzenie": "ruch", "x": 1, "y": 1}
        )  # aktywność (choćby odrzucona)
        zegar.teraz += 599
        assert not await sesja.sprawdz_bezczynnosc()
        atrapa.emituj("@agent", {})  # polecenie agenta też odświeża
        zegar.teraz += 599
        assert not await sesja.sprawdz_bezczynnosc()
        zegar.teraz += 2
        assert await sesja.sprawdz_bezczynnosc()
        assert "@zamknij" in atrapa.metody() and sesja.zamkniete == "bezczynnosc"
    finally:
        zadanie.cancel()


async def test_ping_nie_jest_aktywnoscia() -> None:
    zegar = Zegar()
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa(zegar=zegar)
    try:
        zegar.teraz += 601
        await sesja.obsluz({"typ": "ping", "t": 1})
        assert await sesja.sprawdz_bezczynnosc()
        assert odbiornik.typy("pong") or sesja._krytyczne
    finally:
        zadanie.cancel()


def test_limit_wiadomosci_na_sekunde() -> None:
    zegar = Zegar()
    limit = LimitWiadomosci(10, zegar)
    assert [limit.wolno() for _ in range(12)].count(True) == 10
    assert limit.odrzucone_z_rzedu == 2
    zegar.teraz += 0.5
    assert [limit.wolno() for _ in range(6)].count(True) == 5
    zegar.teraz += 10
    assert limit.wolno() and limit.odrzucone_z_rzedu == 0


async def test_przekroczenie_limitu_pomija_wejscie_i_ostrzega_raz() -> None:
    zegar = Zegar()
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa(zegar=zegar, limit_wiadomosci=5)
    try:
        atrapa.emituj("Page.screencastFrame", klatka(1))
        await sesja.obsluz({"typ": "przejmij"})
        for _ in range(30):
            await sesja.obsluz({"typ": "mysz", "zdarzenie": "ruch", "x": 1, "y": 1})
        assert len(atrapa.parametry("Input.dispatchMouseEvent")) == 4
        await oproznij(sesja)
        assert [b["kod"] for b in odbiornik.typy("blad")].count("limit") == 1
    finally:
        zadanie.cancel()


async def test_zamkniecie_sesji_przez_przegladarke_daje_komunikat_i_wylacza_wejscie() -> None:
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa()
    try:
        await sesja.obsluz({"typ": "przejmij"})
        atrapa.emituj("@zamknieto", {"powod": "bezczynnosc"})
        await oproznij(sesja)
        assert odbiornik.typy("zamkniete")[0]["powod"] == "bezczynnosc"
        assert sesja.zrodlo is None and not sesja.przejete
        assert odbiornik.typy("stan")[-1]["aktywna"] is False
    finally:
        zadanie.cancel()


async def test_zdarzenie_sterowania_z_przegladarki_odswieza_stan() -> None:
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa()
    try:
        await sesja.obsluz({"typ": "przejmij"})
        atrapa.emituj("@sterowanie", {"stan": "agent"})
        await oproznij(sesja)
        assert odbiornik.typy("stan")[-1]["sterowanie"] == "agent"
        assert not sesja.przejete
    finally:
        zadanie.cancel()


async def test_zakonczenie_polaczenia_oddaje_sterowanie_agentowi() -> None:
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa()
    try:
        await sesja.obsluz({"typ": "przejmij"})
        await sesja.zakoncz()
        assert atrapa.sterowanie == "agent" and atrapa.zamknieta
    finally:
        zadanie.cancel()


async def test_nieczytelne_wiadomosci_dostaja_blad_a_nie_wyjatek() -> None:
    sesja, atrapa, odbiornik, zadanie = await sesja_z_atrapa()
    try:
        for smiec in ("tekst", 5, None, {"bez": "typu"}, {"typ": "nieznany"}):
            await sesja.obsluz(smiec)
        await oproznij(sesja)
        assert [b["kod"] for b in odbiornik.typy("blad")] == [
            "format",
            "format",
            "format",
            "format",
            "nieznany",
        ]
    finally:
        zadanie.cancel()


# ---- punkt WebSocket: uwierzytelnienie, Origin, jedna sesja na konto ------------------------


@pytest.fixture
def ustawienia(tmp_path: Path) -> Settings:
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
    )


@pytest.fixture
def klient(ustawienia: Settings) -> Iterator[TestClient]:
    przygotuj_baze(ustawienia)
    with TestClient(create_app(ustawienia)) as testowy:
        login(testowy)
        yield testowy


@pytest.fixture
def atrapa_konta(monkeypatch: pytest.MonkeyPatch) -> dict[uuid.UUID, AtrapaCdp]:
    """Przeglądarki kont: ``otworz_zrodlo`` zwraca atrapę konta albo ``None``."""
    atrapy: dict[uuid.UUID, AtrapaCdp] = {}

    async def otworz(wlasciciel: uuid.UUID) -> AtrapaCdp | None:
        return atrapy.get(wlasciciel)

    monkeypatch.setattr(kanal, "otworz_zrodlo", otworz)
    kanal._widzowie.clear()
    return atrapy


ORIGIN = {"origin": "http://testserver"}


def _pobierz_stan(ws: Any) -> dict[str, Any]:
    while True:
        wiadomosc = ws.receive_json()
        if wiadomosc["typ"] == "stan":
            return wiadomosc


def _czekaj_na(ws: Any, typ: str) -> dict[str, Any]:
    for _ in range(50):
        wiadomosc = ws.receive_json()
        if wiadomosc["typ"] == typ:
            return wiadomosc
    raise AssertionError(f"brak wiadomości {typ}")


def test_ws_bez_sesji_jest_odrzucony(ustawienia: Settings, atrapa_konta: dict) -> None:
    with TestClient(create_app(ustawienia)) as anonim:
        with anonim.websocket_connect("/api/przegladarka-na-zywo/ws", headers=ORIGIN) as ws:
            with pytest.raises(WebSocketDisconnect) as blad:
                ws.receive_json()
            assert blad.value.code == kanal.KOD_BRAK_SESJI


def test_ws_z_obcym_originem_jest_odrzucony(klient: TestClient, atrapa_konta: dict) -> None:
    for naglowki in ({"origin": "https://zlosliwa.example"}, {}):
        with klient.websocket_connect("/api/przegladarka-na-zywo/ws", headers=naglowki) as ws:
            with pytest.raises(WebSocketDisconnect) as blad:
                ws.receive_json()
            assert blad.value.code == kanal.KOD_OBCY_ORIGIN


def test_ws_z_originem_publicznego_adresu_jest_przyjety(
    klient: TestClient, atrapa_konta: dict, ustawienia: Settings
) -> None:
    atrapa_konta[ADMIN_OWNER] = AtrapaCdp()
    klient.app.state.settings.public_url = "https://nexus.przyklad.pl"
    try:
        with klient.websocket_connect(
            "/api/przegladarka-na-zywo/ws", headers={"origin": "https://nexus.przyklad.pl"}
        ) as ws:
            assert _pobierz_stan(ws)["aktywna"] is True
    finally:
        klient.app.state.settings.public_url = ""


def test_ws_dziala_na_sesji_swojego_konta_i_przekazuje_klatki(klient: TestClient, atrapa_konta: dict) -> None:
    atrapa_konta[ADMIN_OWNER] = AtrapaCdp(klatek=2)
    with klient.websocket_connect("/api/przegladarka-na-zywo/ws", headers=ORIGIN) as ws:
        stan = _pobierz_stan(ws)
        assert stan["aktywna"] and stan["sterowanie"] == "agent" and stan["adres"] == "https://przyklad.pl/"
        klatka_klienta = _czekaj_na(ws, "klatka")
        assert klatka_klienta["dane"] == JPEG
        ws.send_json({"typ": "ping", "t": 123})
        pong = _czekaj_na(ws, "pong")
        assert pong["t"] == 123 and pong["s"] > 0
        ws.send_json({"typ": "mysz", "zdarzenie": "ruch", "x": 1, "y": 1})
        assert _czekaj_na(ws, "blad")["kod"] == "bez_przejecia"
        ws.send_json({"typ": "przejmij"})
        assert _czekaj_na(ws, "stan")["sterowanie"] == "uzytkownik"
        ws.send_json({"typ": "mysz", "zdarzenie": "ruch", "x": 30, "y": 40})
        ws.send_json({"typ": "ping", "t": 1})
        _czekaj_na(ws, "pong")
        atrapa = atrapa_konta[ADMIN_OWNER]
        assert atrapa.parametry("Input.dispatchMouseEvent")[0]["x"] == 30
        # Rozłączenie klienta: sprzątanie serwera ma dojść do końca, zanim wyjście z bloku `with`
        # anuluje zadanie aplikacji (TestClient anuluje je zaraz po zamknięciu gniazda, więc
        # sprawdzanie dopiero po wyjściu ścigało się z tym anulowaniem). Termin z zapasem na
        # obciążoną maszynę, bez stałej liczby krótkich odczekań.
        ws.close(1000)
        koniec = time.monotonic() + 30
        while not (atrapa.sterowanie == "agent" and atrapa.zamknieta) and time.monotonic() < koniec:
            time.sleep(0.02)
    assert atrapa.sterowanie == "agent", "zamknięcie karty oddaje sterowanie agentowi"
    assert atrapa.zamknieta


def test_ws_widzi_tylko_przegladarke_wlasnego_konta(
    klient: TestClient, atrapa_konta: dict, ustawienia: Settings
) -> None:
    obce = uuid.uuid4()
    atrapa_konta[obce] = AtrapaCdp()  # cudza przeglądarka istnieje, ale to nie konto admina
    with klient.websocket_connect("/api/przegladarka-na-zywo/ws", headers=ORIGIN) as ws:
        stan = _pobierz_stan(ws)
        assert stan["aktywna"] is False
        assert atrapa_konta[obce].wywolania == []

    async def zaloz_sesje() -> str:
        baza = Database(ustawienia.database_url)
        token = uuid.uuid4().hex
        async with baza.session() as sesja:
            sesja.add(
                UserSession(
                    token_hash=kanal.token_hash(token),
                    owner_id=obce,
                    expires_at=utcnow().replace(year=utcnow().year + 1),
                )
            )
        await baza.close()
        return token

    token = asyncio.run(zaloz_sesje())
    inny = TestClient(klient.app)
    inny.cookies.set(ustawienia.cookie_name, token)
    with inny.websocket_connect("/api/przegladarka-na-zywo/ws", headers=ORIGIN) as ws:
        assert _pobierz_stan(ws)["aktywna"] is True
    assert atrapa_konta[obce].wywolania, "konto obce dostało swoją przeglądarkę"


def test_ws_druga_sesja_tego_samego_konta_jest_odrzucona(klient: TestClient, atrapa_konta: dict) -> None:
    atrapa_konta[ADMIN_OWNER] = AtrapaCdp()
    with klient.websocket_connect("/api/przegladarka-na-zywo/ws", headers=ORIGIN) as pierwsza:
        _pobierz_stan(pierwsza)
        with klient.websocket_connect("/api/przegladarka-na-zywo/ws", headers=ORIGIN) as druga:
            blad = druga.receive_json()
            assert blad["typ"] == "blad" and blad["kod"] == "zajete" and "innym oknie" in blad["komunikat"]
            with pytest.raises(WebSocketDisconnect) as rozlaczenie:
                druga.receive_json()
            assert rozlaczenie.value.code == kanal.KOD_ZAJETE
        pierwsza.send_json({"typ": "ping", "t": 1})
        assert _czekaj_na(pierwsza, "pong")
    # po zamknięciu pierwszej można otworzyć nową
    with klient.websocket_connect("/api/przegladarka-na-zywo/ws", headers=ORIGIN) as trzecia:
        assert _pobierz_stan(trzecia)["aktywna"]


def test_ws_bezczynnosc_zamyka_polaczenie_wg_wstrzyknietego_zegara(
    klient: TestClient, atrapa_konta: dict, monkeypatch: pytest.MonkeyPatch
) -> None:
    zegar = Zegar()
    monkeypatch.setattr(kanal, "ZEGAR", zegar)
    monkeypatch.setattr(kanal, "KROK_BEZCZYNNOSCI_S", 0.05)
    atrapa_konta[ADMIN_OWNER] = AtrapaCdp()
    with klient.websocket_connect("/api/przegladarka-na-zywo/ws", headers=ORIGIN) as ws:
        _pobierz_stan(ws)
        zegar.teraz += 601
        assert _czekaj_na(ws, "blad")["kod"] == "bezczynnosc"
        with pytest.raises(WebSocketDisconnect) as blad:
            ws.receive_json()
        assert blad.value.code == kanal.KOD_BEZCZYNNOSC
    assert "@zamknij" in atrapa_konta[ADMIN_OWNER].metody()


def test_ws_czeka_na_przegladarke_agenta_i_podlacza_sie_gdy_powstanie(
    klient: TestClient, atrapa_konta: dict, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(kanal, "ODSTEP_SZUKANIA_S", 0.05)
    with klient.websocket_connect("/api/przegladarka-na-zywo/ws", headers=ORIGIN) as ws:
        assert _pobierz_stan(ws)["aktywna"] is False
        atrapa_konta[ADMIN_OWNER] = AtrapaCdp(klatek=1)
        assert _pobierz_stan(ws)["aktywna"] is True
        assert _czekaj_na(ws, "klatka")["dane"] == JPEG


def test_ws_nieczytelny_tekst_nie_zrywa_polaczenia(klient: TestClient, atrapa_konta: dict) -> None:
    atrapa_konta[ADMIN_OWNER] = AtrapaCdp()
    with klient.websocket_connect("/api/przegladarka-na-zywo/ws", headers=ORIGIN) as ws:
        _pobierz_stan(ws)
        ws.send_text("{nie json")
        assert _czekaj_na(ws, "blad")["kod"] == "format"
        ws.send_json({"typ": "ping", "t": 2})
        assert _czekaj_na(ws, "pong")["t"] == 2


def test_modul_jest_rejestrowany_automatycznie_bez_zmian_w_app() -> None:
    from nexus.api.modules import routers

    assert kanal.router in routers()
    sciezki = {r.path for r in kanal.router.routes}
    assert "/api/przegladarka-na-zywo/ws" in sciezki


# ======================================================================================
# Prawdziwy Chromium: sterownik + PolaczenieGniazdo + SesjaPodgladu (bez internetu)
# ======================================================================================

STRONA = (
    "data:text/html;charset=utf-8,"
    "<title>Sklep</title><body style='margin:0'>"
    "<main><h1>Witaj</h1>"
    "<button id='kup' style='position:absolute;left:100px;top:100px;width:200px;height:60px' "
    "onclick=\"document.title='Kliknieto'\">Kup</button></main>"
    "<script>console.log('witaj z konsoli');console.error('blad testowy');"
    "setTimeout(()=>{throw new Error('boom')},50);"
    "fetch('__ADRES__').catch(()=>{});</script>"
)


async def kliknij_do_skutku(
    sesja: SesjaPodgladu, przegladarka: Przegladarka, x: int, y: int, tytul: str, limit: float = 30.0
) -> dict[str, Any]:
    """Klika jako użytkownik, oddaje sterowanie i czeka na tytuł strony; bez skutku klika ponownie.

    Sterowanie wraca do agenta przed każdym odczytem stanu (polecenia agenta czekają na oddanie).
    Odczyt stanu przechodzi przez sterownik Chromium, więc każdy przebieg ma własny, krótki termin.
    """
    koniec = time.monotonic() + limit
    stan: dict[str, Any] = {}
    while time.monotonic() < koniec:
        await sesja.obsluz({"typ": "przejmij"})
        for zdarzenie in ("wcisnieto", "puszczono"):
            await sesja.obsluz({"typ": "mysz", "zdarzenie": zdarzenie, "x": x, "y": y, "przycisk": "lewy"})
        await sesja.obsluz({"typ": "oddaj"})
        probka = time.monotonic() + 2.0
        while time.monotonic() < probka:
            stan = await asyncio.to_thread(przegladarka.polecenie, {"akcja": "stan"})
            if stan.get("tytul") == tytul:
                return stan
            await asyncio.sleep(0.05)
    return stan


@BEZ_CHROMIUM
async def test_na_prawdziwym_chromium_obraz_wejscie_konsola_siec_i_inspektor(
    przegladarka: Przegladarka, serwer_lokalny: tuple[int, list[str]]
) -> None:
    import io

    from PIL import Image

    port, _ = serwer_lokalny
    strona = STRONA.replace("__ADRES__", f"http://127.0.0.1:{port}/dane")
    await asyncio.to_thread(przegladarka.polecenie, {"akcja": "otworz", "adres": strona})
    zrodlo = await kanal.PolaczenieGniazdo.polacz(str(gniazdo_konta(przegladarka.wlasciciel)))
    assert zrodlo is not None
    odbiornik = Odbiornik()
    sesja = SesjaPodgladu(odbiornik, ADMIN_OWNER)
    wysylka = await uruchom(sesja)
    try:
        await sesja.obsluz({"typ": "rozmiar", "szerokosc": 640, "wysokosc": 400, "jakosc": 50})
        await sesja.podlacz(zrodlo)
        await poczekaj(lambda: odbiornik.typy("klatka"), 10)
        obraz = Image.open(io.BytesIO(base64.b64decode(odbiornik.typy("klatka")[0]["dane"])))
        assert obraz.format == "JPEG" and obraz.width <= 640
        assert odbiornik.typy("klatka")[0]["w"] == 1440
        assert sesja.adres.startswith("data:")

        # Odświeżenie strony: konsola i sieć pokazują wpisy strony (Runtime.enable oddaje też starsze).
        await sesja.obsluz({"typ": "przejmij"})
        await sesja.obsluz({"typ": "historia", "akcja": "odswiez"})
        await poczekaj(lambda: any("boom" in w["tekst"] for w in odbiornik.typy("konsola")), 10)
        konsola = odbiornik.typy("konsola")
        assert any(w["poziom"] == "log" and w["tekst"] == "witaj z konsoli" for w in konsola)
        assert any(w["poziom"] == "error" and w["tekst"] == "blad testowy" for w in konsola)
        wyjatek = next(w for w in konsola if "boom" in w["tekst"])
        assert wyjatek["poziom"] == "error" and wyjatek["wiersz"] >= 1
        await poczekaj(lambda: any(w["adres"].endswith("/dane") for w in odbiornik.typy("siec")), 10)
        zadanie_sieci = next(w for w in odbiornik.typy("siec") if w["adres"].endswith("/dane"))
        assert zadanie_sieci["metoda"] == "GET" and zadanie_sieci["status"] in (0, 403)

        # Klik użytkownika w przycisk zmienia tytuł strony (mapowanie współrzędnych 1:1 w pikselach strony).
        # Strona bywa jeszcze nierysowana, gdy przychodzi pierwszy klik (obciążony serwer), więc klik
        # powtarza się do skutku w terminie z zapasem, zamiast czekać stałą chwilę.
        stan = await kliknij_do_skutku(sesja, przegladarka, 150, 130, "Kliknieto")
        assert stan["tytul"] == "Kliknieto"

        # Select an element: ruch i klik w trybie wskazywania kończą się opisem elementu.
        await sesja.obsluz({"typ": "przejmij"})
        await sesja.obsluz({"typ": "wskazywanie", "wlacz": True})
        await sesja.obsluz({"typ": "mysz", "zdarzenie": "ruch", "x": 150, "y": 130})
        for zdarzenie in ("wcisnieto", "puszczono"):
            await sesja.obsluz(
                {"typ": "mysz", "zdarzenie": zdarzenie, "x": 150, "y": 130, "przycisk": "lewy"}
            )
        await poczekaj(lambda: odbiornik.typy("wskazano"), 10)
        wezel = odbiornik.typy("wskazano")[0]["wezel"]
        assert wezel["selektor"] == "button#kup" and wezel["znacznik"] == "button"
        assert wezel["atrybuty"]["id"] == "kup" and "Kup" in wezel["outerHTML"]
        assert wezel["style"]["display"] and wezel["pudelko"]["szerokosc"] == 200

        await sesja.obsluz({"typ": "wezel", "id": 1, "selektor": "h1"})
        await poczekaj(lambda: odbiornik.typy("wezel"), 10)
        assert odbiornik.typy("wezel")[0]["wezel"]["znacznik"] == "h1"
        await sesja.obsluz({"typ": "zrzut", "id": 2})
        await poczekaj(lambda: odbiornik.typy("zrzut"), 10)
        assert base64.b64decode(odbiornik.typy("zrzut")[0]["dane"])[:4] == b"\x89PNG"
    finally:
        wysylka.cancel()
        await sesja.zakoncz()


# ---- katalog gniazd wspólny dla usług z PrivateTmp -----------------------------------------------


@pytest.fixture
def krotki_katalog() -> Iterator[Path]:
    import shutil
    import tempfile

    # Krótka baza: sprawdzane są długości od 61 znaków, a TMPDIR testów bywa dłuższy.
    katalog = Path(tempfile.mkdtemp(prefix="kg-", dir="/tmp"))
    try:
        yield katalog
    finally:
        shutil.rmtree(katalog, ignore_errors=True)


def _katalog_o_dlugosci(baza: Path, dlugosc_katalogu_gniazd: int) -> Path:
    """Katalog tymczasowy, dla którego ``<katalog>/nexus-browser`` ma zadaną długość."""
    dopelnienie = dlugosc_katalogu_gniazd - len("/nexus-browser") - len(str(baza)) - 1
    assert dopelnienie > 0, "katalog bazowy testu jest za długi"
    katalog = baza / ("t" * dopelnienie)
    katalog.mkdir()
    return katalog


def test_katalog_gniazd_zostaje_w_tmpdir_o_dlugosci_jak_na_produkcji(
    krotki_katalog: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Usługi API i robocza mają PrivateTmp, więc gniazdo musi leżeć we wspólnym TMPDIR.

    Na produkcji
    ``TMPDIR=/opt/test-project/environments/production/nexus/data/tmp``;
    obie ścieżki gniazd (produkcja i przedsionek) muszą się mieścić w limicie 107 bajtów.
    """
    import tempfile

    from nexus.creative import browser as modul

    for dlugosc in (61, 64, modul.LIMIT_SCIEZKI_GNIAZDA - 1 - modul.DLUGOSC_NAZWY_GNIAZDA):
        tmp = _katalog_o_dlugosci(krotki_katalog, dlugosc)
        monkeypatch.setattr(tempfile, "tempdir", str(tmp))
        katalog = modul.katalog_sesji()
        assert katalog == tmp / "nexus-browser"
        assert len(str(gniazdo_konta(uuid.uuid4()))) <= modul.LIMIT_SCIEZKI_GNIAZDA
        (krotki_katalog / tmp.name).rename(krotki_katalog / f"uzyty-{dlugosc}")


def test_katalog_gniazd_poza_limitem_sciezki_przechodzi_do_tmp(
    krotki_katalog: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    import os
    import tempfile

    from nexus.creative import browser as modul

    tmp = _katalog_o_dlugosci(krotki_katalog, modul.LIMIT_SCIEZKI_GNIAZDA - modul.DLUGOSC_NAZWY_GNIAZDA)
    monkeypatch.setattr(tempfile, "tempdir", str(tmp))
    assert modul.katalog_sesji() == Path("/tmp") / f"nexus-browser-{os.getuid()}"


def test_chromium_nie_wysyla_udp_z_pominieciem_proxy() -> None:
    """Proxy sieci obejmuje tylko TCP – WebRTC musi mieć wyłączone UDP poza proxy."""
    zrodlo = (Path(__file__).parents[1] / "nexus/creative/browser.mjs").read_text(encoding="utf-8")
    assert "--force-webrtc-ip-handling-policy=disable_non_proxied_udp" in zrodlo

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
