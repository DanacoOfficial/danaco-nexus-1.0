"""Klucz API Qdranta: bez ustawienia połączenie jak dotąd, z plikiem klucza — klucz wszędzie.

Qdrant z ``QDRANT__SERVICE__API_KEY`` odpowiada 401 na każde zapytanie bez nagłówka ``api-key``,
poza sprawdzeniami zdrowia (``/readyz``, ``/healthz``, ``/livez``). Atrapa na pętli zwrotnej
zachowuje się tak samo, więc test widzi to, co Nexus zobaczy na serwerze z kluczem: baza wiedzy,
gotowość pokazu i diagnostyka muszą ten nagłówek wysyłać.
"""

from __future__ import annotations

import json
import threading
from collections.abc import Iterator
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any

import pytest
from qdrant_client.http.exceptions import UnexpectedResponse

from nexus import doctor, knowledge
from nexus.config import Settings, get_settings
from nexus.demo import gotowosc
from nexus.knowledge import KnowledgeBase

KLUCZ = "klucz-testowy-qdrant"


class _Obsluga(BaseHTTPRequestHandler):
    """Odpowiedzi Qdranta z kluczem API: zdrowie bez klucza, reszta tylko z nagłówkiem ``api-key``."""

    server: _AtrapaQdranta

    def do_GET(self) -> None:
        klucz = self.headers.get("api-key")
        self.server.naglowki.append(klucz)
        if self.path != "/readyz" and klucz != KLUCZ:
            self._odpowiedz(401, {"status": {"error": "Must provide an API key"}})
        elif self.path.endswith("/exists"):
            self._odpowiedz(200, {"result": {"exists": False}, "status": "ok", "time": 0.0})
        else:
            self._odpowiedz(200, {"result": {"collections": []}, "status": "ok", "time": 0.0})

    def _odpowiedz(self, kod: int, tresc: dict[str, Any]) -> None:
        dane = json.dumps(tresc).encode()
        self.send_response(kod)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(dane)))
        self.end_headers()
        self.wfile.write(dane)

    def log_message(self, *args: Any) -> None:
        """Bez wpisu na stderr przy każdym zapytaniu."""


class _AtrapaQdranta(ThreadingHTTPServer):
    """Qdrant z kluczem API na losowym porcie pętli zwrotnej; zapamiętuje nagłówki ``api-key``."""

    def __init__(self) -> None:
        super().__init__(("127.0.0.1", 0), _Obsluga)
        self.naglowki: list[str | None] = []

    @property
    def adres(self) -> str:
        return f"http://127.0.0.1:{self.server_address[1]}"


@pytest.fixture
def qdrant() -> Iterator[_AtrapaQdranta]:
    serwer = _AtrapaQdranta()
    threading.Thread(target=serwer.serve_forever, daemon=True).start()
    try:
        yield serwer
    finally:
        serwer.shutdown()
        serwer.server_close()


@pytest.fixture
def plik_klucza(tmp_path: Path) -> Path:
    plik = tmp_path / "qdrant-api-key"
    plik.write_text(f"{KLUCZ}\n", encoding="utf-8")
    plik.chmod(0o600)
    return plik


@pytest.fixture(autouse=True)
def bez_klucza_w_srodowisku(monkeypatch: pytest.MonkeyPatch) -> Iterator[None]:
    """Każdy test zaczyna bez ustawienia, a ustawienia instalacji czyta od nowa."""
    monkeypatch.delenv("NEXUS_QDRANT_API_KEY_FILE", raising=False)
    # Pokaz zapamiętuje wynik sprawdzenia na minutę — test ma pytać Qdranta naprawdę.
    monkeypatch.setattr(gotowosc, "_qdrant_cache", (float("-inf"), False))
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


def _klucz_w_srodowisku(monkeypatch: pytest.MonkeyPatch, plik: Path) -> None:
    """Ustawienie instalacji, tak jak podaje je plik zmiennych etapu."""
    monkeypatch.setenv("NEXUS_QDRANT_API_KEY_FILE", str(plik))
    get_settings.cache_clear()


def _tworzenie_klienta(monkeypatch: pytest.MonkeyPatch) -> list[dict[str, Any]]:
    """Podmienia klienta Qdranta na zapis opcji, z którymi tworzy go ``KnowledgeBase``."""
    wywolania: list[dict[str, Any]] = []
    monkeypatch.setattr(knowledge, "QdrantClient", lambda **opcje: wywolania.append(opcje))
    return wywolania


def test_bez_ustawienia_klient_powstaje_jak_dotad(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    """Stary serwer nie ma klucza: klient powstaje bez niego, z tymi samymi opcjami co dotąd."""
    wywolania = _tworzenie_klienta(monkeypatch)

    KnowledgeBase("http://127.0.0.1:6335", "nexus_documents", "model", tmp_path)

    assert wywolania == [
        {"url": "http://127.0.0.1:6335", "timeout": 60, "check_compatibility": False, "api_key": None}
    ]


def test_z_plikiem_klucza_klient_dostaje_klucz(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, plik_klucza: Path
) -> None:
    """Klucz bierze się z ustawień instalacji — pięć miejsc tworzących bazę wiedzy nic nie przekazuje."""
    _klucz_w_srodowisku(monkeypatch, plik_klucza)
    wywolania = _tworzenie_klienta(monkeypatch)

    KnowledgeBase("http://127.0.0.1:6335", "nexus_documents", "model", tmp_path)

    assert [opcje["api_key"] for opcje in wywolania] == [KLUCZ], "klucz bez znaku końca wiersza z pliku"


@pytest.mark.filterwarnings("ignore:Api key is used with an insecure connection")
def test_baza_wiedzy_przechodzi_przez_qdranta_z_kluczem(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, plik_klucza: Path, qdrant: _AtrapaQdranta
) -> None:
    """Bez klucza Qdrant odmawia (401), z kluczem odpowiada — nadal po HTTP pętli zwrotnej.

    Biblioteka przy kluczu domyślnie przechodzi na HTTPS; schemat ``http://`` w adresie ma
    pierwszeństwo, a Qdrant słucha na 127.0.0.1 bez TLS.
    """
    bez_klucza = KnowledgeBase(qdrant.adres, "nexus_documents", "model", tmp_path)
    with pytest.raises(UnexpectedResponse) as odmowa:
        bez_klucza.search("umowa najmu")
    assert odmowa.value.status_code == 401

    _klucz_w_srodowisku(monkeypatch, plik_klucza)
    z_kluczem = KnowledgeBase(qdrant.adres, "nexus_documents", "model", tmp_path)

    assert z_kluczem.search("umowa najmu") == []  # kolekcji brak, ale Qdrant przyjął zapytanie
    assert qdrant.naglowki == [None, KLUCZ]


def test_gotowosc_pokazu_wysyla_naglowek_klucza(
    monkeypatch: pytest.MonkeyPatch, plik_klucza: Path, qdrant: _AtrapaQdranta
) -> None:
    """Bez nagłówka pokaz uznałby bazę wiedzy za niedostępną i odtwarzał nagranie zamiast pracy na żywo."""
    assert gotowosc.qdrant_dostepny(Settings(qdrant_url=qdrant.adres)) is False

    monkeypatch.setattr(gotowosc, "_qdrant_cache", (float("-inf"), False))
    ustawienia = Settings(qdrant_url=qdrant.adres, qdrant_api_key_file=plik_klucza)

    assert gotowosc.qdrant_dostepny(ustawienia) is True
    assert qdrant.naglowki == [None, KLUCZ]


def test_diagnostyka_sprawdza_klucz_a_bez_niego_pyta_jak_dotad(
    tmp_path: Path, plik_klucza: Path, qdrant: _AtrapaQdranta
) -> None:
    """``/readyz`` odpowiada bez klucza, więc z kluczem diagnostyka pyta o kolekcje."""
    dotad = doctor.check_qdrant(Settings(qdrant_url=qdrant.adres))
    assert dotad.ok and dotad.detail.endswith("/readyz → HTTP 200"), dotad.detail

    z_kluczem = doctor.check_qdrant(Settings(qdrant_url=qdrant.adres, qdrant_api_key_file=plik_klucza))
    assert z_kluczem.ok, z_kluczem.detail

    zly = tmp_path / "zly-klucz"
    zly.write_text("inny-klucz\n", encoding="utf-8")
    odrzucony = doctor.check_qdrant(Settings(qdrant_url=qdrant.adres, qdrant_api_key_file=zly))
    assert not odrzucony.ok and "HTTP 401" in odrzucony.detail, odrzucony.detail

    brak = doctor.check_qdrant(Settings(qdrant_url=qdrant.adres, qdrant_api_key_file=tmp_path / "brak"))
    assert not brak.ok and "brak klucza API" in brak.detail, brak.detail

    assert qdrant.naglowki == [None, KLUCZ, "inny-klucz"]


def test_pusta_zmienna_znaczy_bez_klucza(monkeypatch: pytest.MonkeyPatch) -> None:
    """``NEXUS_QDRANT_API_KEY_FILE=`` wyłącza klucz, a nie wskazuje katalogu bieżącego (``Path("")``)."""
    monkeypatch.setenv("NEXUS_QDRANT_API_KEY_FILE", "")

    ustawienia = Settings()

    assert ustawienia.qdrant_api_key_file is None
    assert ustawienia.qdrant_api_key == ""
