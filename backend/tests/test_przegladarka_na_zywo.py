"""Przeglądarka agenta na żywo: sterownik (gniazdo sesji CDP, pośrednik, sterowanie, bezczynność).

Testy sterownika uruchamiają prawdziwy Chromium przez Node i pomijają się tam, gdzie go nie ma.
Nie wychodzą do internetu: strony to ``about:blank`` i serwer na pętli zwrotnej (który pośrednik
sieci ma odrzucić).
"""

from __future__ import annotations

import http.server
import json
import socket
import threading
import time
import uuid
from collections.abc import Iterator
from pathlib import Path

import pytest

from nexus.tworczy.przegladarka import NODE, BladPrzegladarki, Przegladarka, gniazdo_konta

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
def test_inne_konto_ma_wlasna_sesje(przegladarka: Przegladarka) -> None:
    przegladarka.polecenie({"akcja": "otworz", "adres": "about:blank"})
    inne = Przegladarka(uuid.uuid4())
    try:
        inne.polecenie({"akcja": "otworz", "adres": "about:blank"})
        assert gniazdo_konta(inne.wlasciciel).exists()
    finally:
        inne.zamknij()


@BEZ_CHROMIUM
def test_ruch_przegladarki_do_adresu_serwera_odrzuca_posrednik(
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
    monkeypatch.setenv("NEXUS_CZEKANIE_NA_ODDANIE_MS", "10000")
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
    monkeypatch.setenv("NEXUS_CZEKANIE_NA_ODDANIE_MS", "300")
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
    assert time.monotonic() - czas < 5


@BEZ_CHROMIUM
def test_bezczynnosc_zamyka_sesje_a_agent_dostaje_wyjasnienie(
    przegladarka: Przegladarka, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("NEXUS_BEZCZYNNOSC_MS", "500")
    monkeypatch.setenv("NEXUS_BEZCZYNNOSC_KROK_MS", "100")
    przegladarka.polecenie({"akcja": "otworz", "adres": "about:blank"})
    gniazdo = gniazdo_konta(przegladarka.wlasciciel)
    koniec = time.monotonic() + 8
    while gniazdo.exists() and time.monotonic() < koniec:
        time.sleep(0.1)
    assert not gniazdo.exists(), "po bezczynności gniazdo sesji ma zniknąć"
    with pytest.raises(BladPrzegladarki, match="wygasła po 10 minutach"):
        przegladarka.polecenie({"akcja": "klik", "co": "cokolwiek"})
    # Nowe otwarcie strony zakłada sesję od nowa.
    przegladarka.polecenie({"akcja": "otworz", "adres": "about:blank"})
    assert gniazdo.exists()
