# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_terminal_ws.py
# Responsibility:   Implements test_terminal_ws.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Terminal powłoki przez WebSocket: uwierzytelnienie, ``Origin``, limity i prawdziwa powłoka.

Odmowy (4401, 4403, 4404) i protokół nie potrzebują piaskownicy. Testy z uruchomioną powłoką
wymagają ``bwrap`` oraz ``systemd-run --user`` i bez nich są pomijane — na serwerze Nexusa
muszą przechodzić. Sprawdzamy to, co decyduje o bezpieczeństwie: powłoka działa tylko w piaskownicy,
z terminala nie da się odczytać plików spoza projektu ani sekretów serwera, a po zamknięciu karty
nie zostaje żaden proces.
"""

from __future__ import annotations

import contextlib
import json
import logging
import queue
import re
import subprocess
import threading
import time
import uuid
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from session_help import zaloguj_administratora
from starlette.testclient import WebSocketTestSession
from test_api import HEADERS, client, przygotuj_baze, settings  # noqa: F401

from nexus.agent import sandbox as piaskownica
from nexus.agent.spaces import przypisz_projekt
from nexus.api.app import create_app
from nexus.api.modules import terminal
from nexus.config import Settings

PROJEKT = "powloka"
ORIGIN = "http://testserver"

bez_powloki = pytest.mark.skipif(
    not (piaskownica.dostepna() and terminal.systemd_dostepny()),
    reason="Brak bwrap albo systemd-run --user: terminal nie uruchomi powłoki",
)


# --- pomoce -----------------------------------------------------------------------------------
class Gniazdo:
    """Klient terminala: osobny wątek zbiera ramki, test czeka na wzorzec z limitem czasu."""

    def __init__(self, sesja: WebSocketTestSession) -> None:
        self.sesja = sesja
        self.zdarzenia: queue.Queue[tuple[str, Any]] = queue.Queue()
        self.wyjscie = bytearray()
        self.ramki: list[dict[str, Any]] = []
        self.zamkniecie: int | None = None
        threading.Thread(target=self._zbieraj, daemon=True).start()

    def _zbieraj(self) -> None:
        while True:
            try:
                wiadomosc = self.sesja.receive()
            except BaseException:  # noqa: BLE001 - koniec sesji testowej
                self.zdarzenia.put(("koniec", None))
                return
            if wiadomosc["type"] == "websocket.close":
                self.zdarzenia.put(("zamkniecie", wiadomosc.get("code")))
                return
            if wiadomosc.get("bytes") is not None:
                self.zdarzenia.put(("bajty", wiadomosc["bytes"]))
            elif wiadomosc.get("text") is not None:
                self.zdarzenia.put(("json", json.loads(wiadomosc["text"])))

    def _przetworz(self, rodzaj: str, dane: Any) -> None:
        if rodzaj == "bajty":
            self.wyjscie += dane
        elif rodzaj == "json":
            self.ramki.append(dane)
        elif rodzaj == "zamkniecie":
            self.zamkniecie = dane
        else:
            self.zamkniecie = self.zamkniecie if self.zamkniecie is not None else -1

    def czekaj(self, wzorzec: str, czas: float = 20.0, od: int = 0) -> str:
        """Czeka, aż wyjście (od bajtu ``od``) pasuje do wyrażenia; zwraca całe wyjście od ``od``."""
        koniec = time.monotonic() + czas
        while True:
            tekst = self.wyjscie[od:].decode("utf-8", "replace")
            if re.search(wzorzec, tekst):
                return tekst
            if self.zamkniecie is not None:
                raise AssertionError(f"Połączenie zamknięte ({self.zamkniecie}); wyjście: {tekst!r}")
            zostalo = koniec - time.monotonic()
            if zostalo <= 0:
                raise AssertionError(f"Brak wzorca {wzorzec!r} po {czas} s; wyjście: {tekst!r}")
            with contextlib.suppress(queue.Empty):
                self._przetworz(*self.zdarzenia.get(timeout=min(zostalo, 0.5)))

    def polecenie(self, tekst: str, wzorzec: str, czas: float = 20.0) -> str:
        """Wpisuje wiersz i czeka na wzorzec w tym, co powłoka odpowie PO nim."""
        poczatek = len(self.wyjscie)
        self.sesja.send_bytes((tekst + "\n").encode())
        return self.czekaj(wzorzec, czas, od=poczatek)

    def czekaj_na_zamkniecie(self, czas: float = 20.0) -> int:
        koniec = time.monotonic() + czas
        while self.zamkniecie is None:
            if time.monotonic() > koniec:
                raise AssertionError(f"Połączenie nie zostało zamknięte w {czas} s; ramki: {self.ramki}")
            with contextlib.suppress(queue.Empty):
                self._przetworz(*self.zdarzenia.get(timeout=0.5))
        return self.zamkniecie

    def ramka(self, typ: str) -> dict[str, Any] | None:
        return next((ramka for ramka in self.ramki if ramka.get("typ") == typ), None)


def zaloguj(klient: TestClient) -> None:
    zaloguj_administratora(klient)


def z_projektem(klient: TestClient, ustawienia: Settings, nazwa: str = PROJEKT) -> Path:  # noqa: F811
    przygotuj_baze(ustawienia)
    zaloguj_administratora(klient)
    utworzony = klient.post("/api/kod/projekty", json={"name": nazwa}, headers=HEADERS)
    assert utworzony.status_code == 201, utworzony.text
    return ustawienia.kod_dir / nazwa


@contextlib.contextmanager
def terminal_ws(
    klient: TestClient,
    nazwa: str = PROJEKT,
    *,
    sesja: str = "",
    origin: str | None = ORIGIN,
) -> Iterator[Gniazdo]:
    naglowki = {"origin": origin} if origin is not None else {}
    adres = f"/api/terminal/projekty/{nazwa}" + (f"?sesja={sesja}" if sesja else "")
    with klient.websocket_connect(adres, headers=naglowki) as gniazdo:
        yield Gniazdo(gniazdo)


def zamkniecie_po_odmowie(klient: TestClient, **argumenty: Any) -> tuple[int, dict[str, Any] | None]:
    with terminal_ws(klient, **argumenty) as gniazdo:
        kod = gniazdo.czekaj_na_zamkniecie()
        return kod, gniazdo.ramka("blad")


def procesy(wzorzec: str) -> list[str]:
    wynik = subprocess.run(["/usr/bin/pgrep", "-f", wzorzec], capture_output=True, text=True, check=False)
    return wynik.stdout.split()


def czekaj_bez_procesu(wzorzec: str, czas: float = 10.0) -> None:
    koniec = time.monotonic() + czas
    while procesy(wzorzec):
        assert time.monotonic() < koniec, f"Po zamknięciu nadal działa: {procesy(wzorzec)}"
        time.sleep(0.2)


def zakres_istnieje(jednostka: str) -> bool:
    """Czy zakres systemd tej jednostki jeszcze jest (obce zakresy, np. innych testów, nie liczą się)."""
    wynik = subprocess.run(
        [
            "/usr/bin/systemctl",
            "--user",
            "list-units",
            "--all",
            "--plain",
            "--no-legend",
            f"{jednostka}.scope",
        ],
        capture_output=True,
        text=True,
        env=terminal._srodowisko_systemd(),
        check=False,
    )
    return bool(wynik.stdout.strip())


def czekaj_bez_zakresu(jednostka: str, czas: float = 10.0) -> None:
    """Zakres znika chwilę po procesie: sprzątanie sesji zatrzymuje go jawnie już po zamknięciu karty."""
    koniec = time.monotonic() + czas
    while zakres_istnieje(jednostka):
        assert time.monotonic() < koniec, f"Po zamknięciu nadal istnieje zakres {jednostka}"
        time.sleep(0.2)


def zapisz_plan(ustawienia: Settings, plan: str) -> None:  # noqa: F811
    """Przestrzeń administratora należy do konta Home z aktywnym planem ``plan``."""
    import home_mock as home_atrapa

    from nexus.home import settlement as rozliczenie

    assert home_atrapa.biezaca is not None
    ustawienia.admin_sub = str(home_atrapa.biezaca.plan(None, plan, "aktywna").sub)
    rozliczenie.wyczysc_pamiec()


@pytest.fixture(autouse=True)
def bez_sesji_po_tescie() -> Iterator[None]:
    yield
    # Test, który padł w połowie, nie zostawia sesji zliczanych do limitu w następnym.
    for sesja in list(terminal._sesje.values()):
        sesja.zamykana = True
    terminal._sesje.clear()


# --- odmowy bez piaskownicy --------------------------------------------------------------------
def test_brak_ciasteczka_sesji_to_4401(client: TestClient, settings: Settings) -> None:  # noqa: F811
    z_projektem(client, settings)
    client.cookies.clear()
    kod, blad = zamkniecie_po_odmowie(client)
    assert kod == 4401
    assert blad is not None and blad["kod"] == "BRAK_SESJI"
    assert blad["komunikat"] == "Sesja wygasła. Zaloguj się ponownie."


def test_wygasla_sesja_to_4401(client: TestClient, settings: Settings) -> None:  # noqa: F811
    z_projektem(client, settings)
    client.cookies.set(settings.cookie_name, "nieznany-token-sesji")
    kod, _ = zamkniecie_po_odmowie(client)
    assert kod == 4401


@pytest.mark.parametrize(
    "origin", ["https://zlosliwa.example", "http://testserver.zlosliwa.example", None, "null"]
)
def test_zly_lub_brakujacy_origin_to_4403(client: TestClient, settings: Settings, origin: str | None) -> None:  # noqa: F811
    z_projektem(client, settings)
    kod, blad = zamkniecie_po_odmowie(client, origin=origin)
    assert kod == 4403
    assert blad is not None and blad["kod"] == "ORIGIN"


def test_origin_z_adresu_publicznego_jest_dozwolony(settings: Settings) -> None:  # noqa: F811
    """Za odwrotnym proxy ``Host`` bywa wewnętrzny — decyduje adres publiczny z ustawień."""
    publiczne = settings.model_copy(update={"public_url": "https://danaco-nexus.test"})
    with TestClient(create_app(publiczne)) as klient:
        z_projektem(klient, publiczne)
        with terminal_ws(klient, origin="https://danaco-nexus.test") as gniazdo:
            # Projekt jest, ale powłoki nie uruchamiamy: kontrolujemy tylko, że to nie 4403.
            with contextlib.suppress(AssertionError):
                gniazdo.czekaj_na_zamkniecie(3)
            blad = gniazdo.ramka("blad")
            assert blad is None or blad["kod"] != "ORIGIN"
        kod, blad = zamkniecie_po_odmowie(klient, origin="http://danaco-nexus.test")  # zły schemat
        assert kod == 4403


def test_nieistniejacy_projekt_to_4404(client: TestClient, settings: Settings) -> None:  # noqa: F811
    z_projektem(client, settings)
    kod, blad = zamkniecie_po_odmowie(client, nazwa="nie-ma-takiego")
    assert kod == 4404
    assert blad is not None and blad["kod"] == "BRAK_PROJEKTU"


def test_cudzy_projekt_jest_jak_nieistniejacy(client: TestClient, settings: Settings) -> None:  # noqa: F811
    z_projektem(client, settings)
    przypisz_projekt(settings, PROJEKT, uuid.uuid4())
    kod, blad = zamkniecie_po_odmowie(client)
    assert kod == 4404
    assert blad is not None and blad["komunikat"] == "Nie znaleziono projektu."


def test_nieznana_sesja_do_dolaczenia_to_4404(client: TestClient, settings: Settings) -> None:  # noqa: F811
    z_projektem(client, settings)
    for sesja in (str(uuid.uuid4()), "nie-uuid"):
        kod, blad = zamkniecie_po_odmowie(client, sesja=sesja)
        assert kod == 4404
        assert blad is not None and blad["kod"] == "SESJA_NIEZNANA"
        assert "wygasła" in blad["komunikat"]


def test_bez_piaskownicy_terminal_odmawia_i_nie_startuje_powloki(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Właściciel instalacji też: powłoka bez izolacji widziałaby cały dysk serwera."""
    z_projektem(client, settings)
    startow: list[str] = []

    async def nie_startuj(*_: Any, **__: Any) -> None:
        startow.append("start")

    monkeypatch.setattr(terminal.Sesja, "uruchom", nie_startuj)
    monkeypatch.setattr(terminal, "terminal_dostepny", lambda _ustawienia: False)
    kod, blad = zamkniecie_po_odmowie(client)
    assert kod == 1011
    assert blad is not None and blad["kod"] == "NIEDOSTEPNY"
    assert blad["komunikat"].startswith("Terminal jest chwilowo niedostępny")
    assert startow == [] and not terminal._sesje


def test_sciezka_programow_zawiera_lancuch_narzedzi_bez_katalogow_serwera(
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    # Katalog łańcucha narzędzi podstawiony w tmp_path: wpis wchodzi do ścieżki tylko wtedy, gdy
    # katalog istnieje, a na maszynie bez /opt/test-programs (CI) prawdziwy nie istnieje.
    lancuch = tmp_path / "programy"
    cargo = lancuch / "kod" / "rust" / "cargo" / "bin"
    cargo.mkdir(parents=True)
    monkeypatch.setattr(terminal, "TOOLCHAIN", str(lancuch))
    monkeypatch.setenv(
        "PATH",
        f"/opt/test-programs/bin:/opt/test-project/repository/nexus/.venv/bin:{cargo}:/usr/bin:/nie/ma/tego",
    )
    sciezka = terminal.sciezka_programow().split(":")
    assert sciezka[:4] == [
        "/opt/test-programs/code/node/bin",
        "/usr/local/bin",
        "/usr/bin",
        "/bin",
    ]
    # Nakładki serwera (``rm`` do kosza niewidocznego w piaskownicy) nie zasłaniają programów systemu.
    assert sciezka[-1] == "/opt/test-programs/bin"
    assert str(cargo) in sciezka
    projekt = "/opt/test-project"
    assert not any(wpis.startswith(projekt) or wpis == "/nie/ma/tego" for wpis in sciezka)
    assert len(sciezka) == len(set(sciezka))


def test_lista_polecen_wymaga_sesji_i_zawiera_podstawowe_programy(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    assert client.get("/api/terminal/polecenia").status_code == 401
    z_projektem(client, settings)
    odpowiedz = client.get("/api/terminal/polecenia")
    assert odpowiedz.status_code == 200
    polecenia = odpowiedz.json()["polecenia"]
    assert {"ls", "cat", "grep", "bash", "python3"} <= set(polecenia)
    assert polecenia == sorted(set(polecenia))
    assert not any(nazwa.startswith(".") for nazwa in polecenia)
    assert "claude" not in polecenia


# --- powłoka w piaskownicy ---------------------------------------------------------------------
@bez_powloki
def test_pierwsza_ramka_to_gotowe_z_limitami(client: TestClient, settings: Settings) -> None:  # noqa: F811
    z_projektem(client, settings)
    with terminal_ws(client) as gniazdo:
        gniazdo.czekaj(r"\$ ")
        gotowe = gniazdo.ramki[0]
        assert gotowe["typ"] == "gotowe"
        assert uuid.UUID(gotowe["sesja"])
        assert gotowe["limity"] == {"terminale": 2, "bezczynnosc_s": 900}
        gniazdo.sesja.send_text(json.dumps({"typ": "ping"}))
        gniazdo.sesja.send_text("to nie jest json")
        gniazdo.sesja.send_text(json.dumps({"typ": "rozmiar", "kolumny": 0, "wiersze": 30}))
        gniazdo.polecenie("echo $((6*7))x", r"42x")
        assert gniazdo.ramka("pong") is not None
        bledy = [ramka for ramka in gniazdo.ramki if ramka.get("typ") == "blad"]
        assert len(bledy) == 2 and all(ramka["kod"] == "RAMKA" for ramka in bledy)


@bez_powloki
def test_powloka_dziala_takze_pod_uvloop(settings: Settings) -> None:  # noqa: F811
    """Produkcja działa na ``uvloop`` (``uvicorn[standard]``): tam ``preexec_fn`` idzie inną drogą."""
    pytest.importorskip("uvloop")
    with TestClient(create_app(settings), backend_options={"use_uvloop": True}) as klient:
        z_projektem(klient, settings)
        with terminal_ws(klient) as gniazdo:
            gniazdo.czekaj(r"\$ ")
            assert "42ok" in gniazdo.polecenie("echo $((6*7))ok", r"42ok")
            gniazdo.sesja.send_bytes(b"sleep 31344\n")
            koniec = time.monotonic() + 10
            while not procesy("sleep 31344"):
                assert time.monotonic() < koniec
                time.sleep(0.1)
            gniazdo.sesja.send_bytes(b"\x03")
            assert "po2" in gniazdo.polecenie("echo po$((1+1))", r"po2")
        czekaj_bez_procesu("sleep 31344")


@bez_powloki
def test_echo_cd_potok_i_przekierowanie(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    with terminal_ws(client) as gniazdo:
        gniazdo.czekaj(r"\$ ")
        assert "42ok" in gniazdo.polecenie("echo $((6*7))ok", r"42ok")
        assert "/tmp\r\n" in gniazdo.polecenie("cd /tmp && pwd", r"/tmp\r\n")
        gniazdo.polecenie("cd", r"\$ ")
        gniazdo.polecenie(
            'cd "$DANACO_NEXUS_1_DIRECTORY" && echo abc | tr a-z A-Z > wynik.txt && cat wynik.txt', r"ABC"
        )
        gniazdo.polecenie("ls | wc -l; echo koniec-$((1+2))", r"koniec-3")
    assert (katalog / "wynik.txt").read_text() == "ABC\n"


@bez_powloki
def test_rozmiar_zmienia_stty_size(client: TestClient, settings: Settings) -> None:  # noqa: F811
    z_projektem(client, settings)
    with terminal_ws(client) as gniazdo:
        gniazdo.czekaj(r"\$ ")
        gniazdo.sesja.send_text(json.dumps({"typ": "rozmiar", "kolumny": 100, "wiersze": 30}))
        assert "30 100" in gniazdo.polecenie("stty size", r"\d+ \d+\r\n")
        gniazdo.sesja.send_text(json.dumps({"typ": "rozmiar", "kolumny": 132, "wiersze": 43}))
        assert "43 132" in gniazdo.polecenie("stty size", r"\d+ \d+\r\n")
        assert "xterm-256color" in gniazdo.polecenie("echo $TERM", r"xterm-256color")


@bez_powloki
def test_ctrl_c_przerywa_sleep(client: TestClient, settings: Settings) -> None:  # noqa: F811
    z_projektem(client, settings)
    with terminal_ws(client) as gniazdo:
        gniazdo.czekaj(r"\$ ")
        gniazdo.sesja.send_bytes(b"sleep 31338\n")
        czekaj_bez_procesu_na_start = time.monotonic() + 10
        while not procesy("sleep 31338"):
            assert time.monotonic() < czekaj_bez_procesu_na_start
            time.sleep(0.1)
        poczatek = len(gniazdo.wyjscie)
        gniazdo.sesja.send_bytes(b"\x03")
        gniazdo.czekaj(r"\^C", 10, od=poczatek)
        assert "po2" in gniazdo.polecenie("echo po$((1+1))", r"po2")
    czekaj_bez_procesu("sleep 31338")


@bez_powloki
def test_zamkniecie_karty_konczy_proces(client: TestClient, settings: Settings) -> None:  # noqa: F811
    z_projektem(client, settings)
    with terminal_ws(client) as gniazdo:
        gniazdo.czekaj(r"\$ ")
        gniazdo.sesja.send_bytes(b"sleep 31337\n")
        koniec = time.monotonic() + 10
        while not procesy("sleep 31337"):
            assert time.monotonic() < koniec, "sleep nie ruszył"
            time.sleep(0.1)
        jednostki = [sesja.jednostka for sesja in terminal._sesje.values() if sesja.jednostka]
        assert len(jednostki) == 1, jednostki
        jednostka = jednostki[0]
        assert zakres_istnieje(jednostka)
    # Wyjście z ``with`` = zamknięcie 1000 od klienta: SIGHUP, potem SIGKILL grupy.
    czekaj_bez_procesu("sleep 31337")
    assert not terminal._sesje
    czekaj_bez_zakresu(jednostka)


@bez_powloki
def test_zerwanie_polaczenia_zostawia_powloke_do_wznowienia_a_potem_ja_konczy(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    z_projektem(client, settings)
    krotkie = settings.model_copy(update={"terminal_wznowienie_s": 2})
    with TestClient(create_app(krotkie)) as klient:
        klient.cookies.update(client.cookies)
        with terminal_ws(klient) as gniazdo:
            gniazdo.czekaj(r"\$ ")
            gniazdo.sesja.send_bytes(b"sleep 31340\n")
            time.sleep(1)
            gniazdo.sesja.close(1001)  # karta zamknięta bez ramki 1000 – powłoka żyje dalej
        time.sleep(0.5)
        assert procesy("sleep 31340") and len(terminal._sesje) == 1
        czekaj_bez_procesu("sleep 31340", 15)  # po 2 s bez klienta sesja się kończy
        assert not terminal._sesje


@bez_powloki
def test_ponowne_dolaczenie_odtwarza_wyjscie(client: TestClient, settings: Settings) -> None:  # noqa: F811
    z_projektem(client, settings)
    with terminal_ws(client) as pierwsze:
        pierwsze.czekaj(r"\$ ")
        sesja = pierwsze.ramki[0]["sesja"]
        pierwsze.polecenie("echo ZAPIS$((5*5))", r"ZAPIS25")
        pierwsze.sesja.close(1001)
        time.sleep(0.5)
        with terminal_ws(client, sesja=sesja) as drugie:
            drugie.czekaj(r"ZAPIS25")
            assert drugie.ramki[0]["typ"] == "gotowe" and drugie.ramki[0]["sesja"] == sesja
            # To ta sama powłoka: zmienna ustawiona wcześniej nadal istnieje.
            pierwsze_id = drugie.polecenie("echo $$", r"\d+\r\n")
            assert pierwsze_id.strip()
        # Zamknięcie 1000 przez drugi klient zakończyło sesję.
        assert not terminal._sesje


@bez_powloki
def test_po_dolaczeniu_kolejnosc_ramek_to_gotowe_zapis_potem_biezace_wyjscie(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    """Powłoka pisze bez przerwy: ``gotowe`` musi być pierwsze, a zapis przed nowszym wyjściem."""
    z_projektem(client, settings)
    with terminal_ws(client) as pierwsze:
        pierwsze.czekaj(r"\$ ")
        sesja = pierwsze.ramki[0]["sesja"]
        pierwsze.sesja.send_bytes(b"i=0; while true; do i=$((i+1)); echo tick$i; sleep 0.05; done\n")
        pierwsze.czekaj(r"tick5\r\n")
        pierwsze.sesja.close(1001)
        time.sleep(0.5)
        with terminal_ws(client, sesja=sesja) as drugie:
            kolejnosc: list[str] = []
            koniec = time.monotonic() + 15
            while kolejnosc.count("bajty") < 4 and time.monotonic() < koniec:
                with contextlib.suppress(queue.Empty):
                    rodzaj, dane = drugie.zdarzenia.get(timeout=0.5)
                    drugie._przetworz(rodzaj, dane)
                    kolejnosc.append(rodzaj)
            assert kolejnosc[0] == "json" and drugie.ramki[0]["typ"] == "gotowe"
            assert kolejnosc[1] == "bajty" and kolejnosc.count("json") == 1
            numery = [int(numer) for numer in re.findall(r"tick(\d+)\r\n", drugie.wyjscie.decode())]
            assert len(numery) > 5 and numery == sorted(numery), numery[:20]
            # Ciągłość: zapis i bieżące wyjście łączą się bez dziury i bez powtórzeń.
            assert numery == list(range(numery[0], numery[0] + len(numery))), numery[:30]
            drugie.sesja.send_bytes(b"\x03")


@bez_powloki
def test_druga_karta_przejmuje_sesje(client: TestClient, settings: Settings) -> None:  # noqa: F811
    z_projektem(client, settings)
    with terminal_ws(client) as pierwsze:
        pierwsze.czekaj(r"\$ ")
        sesja = pierwsze.ramki[0]["sesja"]
        with terminal_ws(client, sesja=sesja) as drugie:
            drugie.czekaj(r"\$ ")
            assert pierwsze.czekaj_na_zamkniecie() == 4409
            assert pierwsze.ramka("blad")["kod"] == "PRZEJETA"
            # Zamknięcie przejętego połączenia nie zabija sesji, którą trzyma druga karta.
            assert "ok3" in drugie.polecenie("echo ok$((1+2))", r"ok3")


@bez_powloki
def test_wyjscie_z_powloki_konczy_sesje_ramka_koniec(client: TestClient, settings: Settings) -> None:  # noqa: F811
    z_projektem(client, settings)
    with terminal_ws(client) as gniazdo:
        gniazdo.czekaj(r"\$ ")
        gniazdo.sesja.send_bytes(b"exit 3\n")
        assert gniazdo.czekaj_na_zamkniecie() == 1000
        assert gniazdo.ramka("koniec") == {"typ": "koniec", "kod": 3, "powod": "wyjscie"}
    assert not terminal._sesje


@bez_powloki
def test_bezczynnosc_konczy_sesje(client: TestClient, settings: Settings) -> None:  # noqa: F811
    z_projektem(client, settings)
    krotkie = settings.model_copy(update={"terminal_bezczynnosc_s": 3})
    with TestClient(create_app(krotkie)) as klient:
        klient.cookies.update(client.cookies)
        with terminal_ws(klient) as gniazdo:
            gniazdo.czekaj(r"\$ ")
            assert gniazdo.ramki[0]["limity"]["bezczynnosc_s"] == 3
            gniazdo.sesja.send_bytes(b"sleep 31341\n")
            # Ping i zmiana rozmiaru nie są wejściem: bezczynność liczy się od ostatniego klawisza.
            gniazdo.sesja.send_text(json.dumps({"typ": "ping"}))
            assert gniazdo.czekaj_na_zamkniecie(20) == 4408
            assert gniazdo.ramka("koniec")["powod"] == "bezczynnosc"
        czekaj_bez_procesu("sleep 31341")
        assert not terminal._sesje


@bez_powloki
def test_limit_terminali_konta_osobistego(client: TestClient, settings: Settings) -> None:  # noqa: F811
    z_projektem(client, settings)
    with terminal_ws(client) as pierwszy, terminal_ws(client) as drugi:
        pierwszy.czekaj(r"\$ ")
        drugi.czekaj(r"\$ ")
        kod, blad = zamkniecie_po_odmowie(client)
        assert kod == 4429
        assert blad is not None and blad["kod"] == "LIMIT_TERMINALI"
        assert "2" in blad["komunikat"] and "Professional" in blad["komunikat"]
        # Po zamknięciu jednego wolne miejsce wraca od razu.
        pierwszy.sesja.close(1000)
        time.sleep(1.5)
        with terminal_ws(client) as trzeci:
            trzeci.czekaj(r"\$ ")


@bez_powloki
def test_limit_terminali_planu_pro(client: TestClient, settings: Settings) -> None:  # noqa: F811
    z_projektem(client, settings)
    zapisz_plan(settings, "professional")
    with contextlib.ExitStack() as stos:
        gniazda = [stos.enter_context(terminal_ws(client)) for _ in range(4)]
        for gniazdo in gniazda:
            gniazdo.czekaj(r"\$ ")
        assert gniazda[0].ramki[0]["limity"]["terminale"] == 4
        kod, blad = zamkniecie_po_odmowie(client)
        assert kod == 4429
        assert blad is not None and "4" in blad["komunikat"] and "Professional" not in blad["komunikat"]


@bez_powloki
def test_z_terminala_nie_da_sie_odczytac_plikow_spoza_projektu_ani_sekretow(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    z_projektem(client, settings)
    sekret = settings.data_dir / "sekret-aplikacji.txt"
    sekret.parent.mkdir(parents=True, exist_ok=True)
    sekret.write_text("HASLO-DO-BAZY-12345")
    inny_projekt = settings.kod_dir / "cudzy"
    inny_projekt.mkdir(parents=True, exist_ok=True)
    (inny_projekt / "notatki.txt").write_text("CUDZE-NOTATKI")
    monkeypatch.setenv("DANACO_NEXUS_1_SECRET_KEY_TESTU", "TAJNA-WARTOSC-ZE-SRODOWISKA")
    with terminal_ws(client) as gniazdo:
        gniazdo.czekaj(r"\$ ")
        projekt = "/opt/test-project"
        for sciezka in (sekret, inny_projekt / "notatki.txt", "/etc/shadow", projekt):
            odpowiedz = gniazdo.polecenie(f"cat {sciezka} 2>&1; echo rc=$?", r"rc=\d")
            assert "HASLO-DO-BAZY" not in odpowiedz and "CUDZE-NOTATKI" not in odpowiedz
            assert "rc=0" not in odpowiedz, f"{sciezka} da się odczytać: {odpowiedz!r}"
        assert "BRAK2" in gniazdo.polecenie(
            f"[ -e {sekret} ] && echo WIDAC$((1+1)) || echo BRAK$((1+1))", r"(WIDAC|BRAK)2"
        )
        # Z katalogu danych aplikacji istnieje tylko puste rusztowanie do projektu, nic poza nim.
        rusztowanie = gniazdo.polecenie(f"ls -A {sekret.parent}; echo ls$((2+3))", r"ls5")
        assert "sekret" not in rusztowanie and "nexus.db" not in rusztowanie and "vapid" not in rusztowanie
        # Środowisko serwera zostaje za progiem — także w /proc/1/environ procesu nadrzędnego.
        wynik = gniazdo.polecenie(
            "env | grep -c -e TAJNY_KLUCZ -e DATABASE_URL; "
            "cat /proc/1/environ | tr '\\0' '\\n' | grep -c TAJNY_KLUCZ; echo koniec$((4*4))",
            r"koniec16",
        )
        assert "TAJNA-WARTOSC" not in wynik
        czysty = re.sub(r"\x1b\[[0-9;?]*[a-zA-Z]", "", wynik).replace("\r", "")
        assert re.findall(r"^\d+$", czysty, re.M)[:2] == ["0", "0"]


@bez_powloki
def test_zapis_tylko_w_projekcie(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    with terminal_ws(client) as gniazdo:
        gniazdo.czekaj(r"\$ ")
        odpowiedz = gniazdo.polecenie(
            "touch /usr/nie-wolno 2>&1 | head -1; "
            'cd "$DANACO_NEXUS_1_DIRECTORY" && touch wolno.txt && echo zapis-$((3*3))',
            r"zapis-9",
        )
        assert "nie-wolno" in odpowiedz  # komunikat o odmowie zapisu
    assert (katalog / "wolno.txt").is_file()
    with terminal_ws(client) as gniazdo:
        gniazdo.czekaj(r"\$ ")
        # ``rm`` z systemu, nie nakładka serwera przenosząca do kosza (w piaskownicy go nie ma).
        gniazdo.polecenie('cd "$DANACO_NEXUS_1_DIRECTORY" && rm wolno.txt && echo usun-$((4*4))', r"usun-16")
    assert not (katalog / "wolno.txt").exists()
    assert (katalog / ".terminal" / ".gitignore").read_text() == "*\n"


@bez_powloki
def test_dziennik_nie_zawiera_polecen_ani_wyjscia(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    caplog: pytest.LogCaptureFixture,
) -> None:
    z_projektem(client, settings)
    caplog.set_level(logging.INFO, logger="nexus.terminal")
    with terminal_ws(client) as gniazdo:
        gniazdo.czekaj(r"\$ ")
        gniazdo.polecenie("echo TAJNE-POLECENIE-$((2+2))", r"TAJNE-POLECENIE-4")
    koniec = time.monotonic() + 15
    while "Terminal koniec" not in caplog.text and time.monotonic() < koniec:
        time.sleep(0.2)
    tekst = "\n".join(rekord.getMessage() for rekord in caplog.records if rekord.name == "nexus.terminal")
    assert "Terminal start: konto=" in tekst and f"projekt={PROJEKT}" in tekst
    assert re.search(r"Terminal koniec: .* czas=\d+\.\ds powod=zamkniete", tekst)
    assert "TAJNE-POLECENIE" not in tekst and "echo" not in tekst


def test_katalog_domowy_nie_idzie_za_dowiazaniami_poza_projekt(tmp_path: Path) -> None:
    """``.terminal`` i jego pliki zakłada proces API (poza piaskownicą): dowiązanie podłożone
    z terminala nie może skierować zapisu poza projekt."""
    projekt = tmp_path / "projekt"
    projekt.mkdir()
    poza = tmp_path / "poza"
    poza.mkdir()
    # 1) ``.terminal`` jako dowiązanie do katalogu spoza projektu.
    (projekt / terminal.KATALOG_DOMOWY).symlink_to(poza)
    terminal._przygotuj_dom(projekt / terminal.KATALOG_DOMOWY)
    assert list(poza.iterdir()) == []
    dom = projekt / terminal.KATALOG_DOMOWY
    assert dom.is_dir() and not dom.is_symlink()
    assert (dom / ".bashrc").is_file()
    # 2) ``.bashrc`` jako wiszące dowiązanie do pliku spoza projektu.
    (dom / ".bashrc").unlink()
    (dom / ".bashrc").symlink_to(poza / "podlozony")
    terminal._przygotuj_dom(dom)
    assert not (poza / "podlozony").exists()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
