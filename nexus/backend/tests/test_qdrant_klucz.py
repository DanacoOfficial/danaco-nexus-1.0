"""Klucz API Qdranta: bez ustawienia połączenie jak dotąd, z plikiem klucza — klucz wszędzie.

Qdrant z ``QDRANT__SERVICE__API_KEY`` odpowiada 401 na każde zapytanie bez nagłówka ``api-key``,
poza sprawdzeniami zdrowia (``/readyz``, ``/healthz``, ``/livez``). Atrapa na pętli zwrotnej
zachowuje się tak samo, więc test widzi to, co Nexus zobaczy na serwerze z kluczem: baza wiedzy,
gotowość pokazu i diagnostyka muszą ten nagłówek wysyłać.
"""

from __future__ import annotations

import base64
import getpass
import hashlib
import hmac
import json
import os
import re
import stat
import subprocess
import threading
import uuid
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
        if self.server.wymaga_klucza and self.path != "/readyz" and klucz != KLUCZ:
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

    def __init__(self, wymaga_klucza: bool = True) -> None:
        super().__init__(("127.0.0.1", 0), _Obsluga)
        self.naglowki: list[str | None] = []
        self.wymaga_klucza = wymaga_klucza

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
        bez_klucza.search("umowa najmu", owner_id=uuid.uuid4())
    assert odmowa.value.status_code == 401

    _klucz_w_srodowisku(monkeypatch, plik_klucza)
    z_kluczem = KnowledgeBase(qdrant.adres, "nexus_documents", "model", tmp_path)

    # Kolekcji brak, ale Qdrant przyjął zapytanie.
    assert z_kluczem.search("umowa najmu", owner_id=uuid.uuid4()) == []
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


def test_diagnostyka_sprawdza_dostep_z_kluczem_i_bez(
    tmp_path: Path, plik_klucza: Path, qdrant: _AtrapaQdranta
) -> None:
    """``/readyz`` odpowiada bez klucza, więc diagnostyka zawsze pyta o kolekcje.

    Qdrant z kluczem przy aplikacji bez ustawienia (zła kolejność wdrożenia klucza) to 401 w bazie
    wiedzy — diagnostyka nie może wtedy świecić na zielono, jak przy pytaniu o ``/readyz``.
    """
    bez_ustawienia = doctor.check_qdrant(Settings(qdrant_url=qdrant.adres))
    assert not bez_ustawienia.ok and "wymaga klucza API" in bez_ustawienia.detail, bez_ustawienia.detail

    z_kluczem = doctor.check_qdrant(Settings(qdrant_url=qdrant.adres, qdrant_api_key_file=plik_klucza))
    assert z_kluczem.ok, z_kluczem.detail

    zly = tmp_path / "zly-klucz"
    zly.write_text("inny-klucz\n", encoding="utf-8")
    odrzucony = doctor.check_qdrant(Settings(qdrant_url=qdrant.adres, qdrant_api_key_file=zly))
    assert not odrzucony.ok and "HTTP 401" in odrzucony.detail, odrzucony.detail

    brak = doctor.check_qdrant(Settings(qdrant_url=qdrant.adres, qdrant_api_key_file=tmp_path / "brak"))
    assert not brak.ok and "brak klucza API" in brak.detail, brak.detail

    assert qdrant.naglowki == [None, KLUCZ, "inny-klucz"]


def test_diagnostyka_qdranta_bez_klucza_przy_qdrancie_bez_klucza() -> None:
    """Instalacja bez klucza po obu stronach przechodzi jak dotąd — tyle że pytaniem o kolekcje."""
    serwer = _AtrapaQdranta(wymaga_klucza=False)
    threading.Thread(target=serwer.serve_forever, daemon=True).start()
    try:
        wynik = doctor.check_qdrant(Settings(qdrant_url=serwer.adres))
    finally:
        serwer.shutdown()
        serwer.server_close()
    assert wynik.ok and wynik.detail.endswith("/collections bez klucza API → HTTP 200"), wynik.detail


def test_pusta_zmienna_znaczy_bez_klucza(monkeypatch: pytest.MonkeyPatch) -> None:
    """``NEXUS_QDRANT_API_KEY_FILE=`` wyłącza klucz, a nie wskazuje katalogu bieżącego (``Path("")``)."""
    monkeypatch.setenv("NEXUS_QDRANT_API_KEY_FILE", "")

    ustawienia = Settings()

    assert ustawienia.qdrant_api_key_file is None
    assert ustawienia.qdrant_api_key == ""


SKRYPT_KLUCZA = Path(__file__).resolve().parents[2] / "deploy" / "zapisz-klucz-qdrant.sh"


def _zapisz_klucz(
    produkcja: Path, przedsionek: Path, *argumenty: str, konto: str | None = None
) -> subprocess.CompletedProcess[str]:
    srodowisko = {
        "PATH": os.environ["PATH"],
        "NEXUS_USLUGA_UZYTKOWNIK": konto or getpass.getuser(),
        "NEXUS_KONFIGURACJA": str(produkcja),
        "NEXUS_PRZEDSIONEK_KONFIGURACJA": str(przedsionek),
    }
    return subprocess.run(
        ["bash", str(SKRYPT_KLUCZA), *argumenty], env=srodowisko, capture_output=True, text=True, check=False
    )


def _srodowiska_etapow(*katalogi: Path) -> None:
    for katalog in katalogi:
        katalog.mkdir()
        (katalog / "nexus.env").write_text("NEXUS_QDRANT_URL=http://127.0.0.1:6335\n", encoding="utf-8")
        (katalog / "nexus.env").chmod(0o600)


def test_zapis_klucza_zaklada_pliki_aplikacji_uslugi_i_przedsionka(tmp_path: Path) -> None:
    """Jeden losowy klucz w trzech plikach 600; drugi przebieg nic nie zmienia, --nowy wymienia wszędzie."""
    produkcja, przedsionek = tmp_path / "produkcja", tmp_path / "przedsionek"
    _srodowiska_etapow(produkcja, przedsionek)
    pliki = (produkcja / "qdrant-api-key", produkcja / "qdrant.env", przedsionek / "qdrant-api-key")

    wynik = _zapisz_klucz(produkcja, przedsionek)
    assert wynik.returncode == 0, wynik.stderr
    klucz = pliki[0].read_text(encoding="utf-8").strip()
    assert re.fullmatch(r"[0-9a-f]{64}", klucz)
    assert pliki[1].read_text(encoding="utf-8") == f"QDRANT__SERVICE__API_KEY={klucz}\n"
    assert pliki[2].read_text(encoding="utf-8").strip() == klucz
    assert all(stat.S_IMODE(p.stat().st_mode) == 0o600 for p in pliki)
    assert klucz not in wynik.stdout + wynik.stderr
    # Aplikacja etapu czyta klucz z NEXUS_QDRANT_API_KEY_FILE — bez niej po restarcie Qdranta dostałaby 401.
    for etap in (produkcja, przedsionek):
        srodowisko = (etap / "nexus.env").read_text(encoding="utf-8")
        assert srodowisko == (
            f"NEXUS_QDRANT_URL=http://127.0.0.1:6335\nNEXUS_QDRANT_API_KEY_FILE={etap / 'qdrant-api-key'}\n"
        )
        assert stat.S_IMODE((etap / "nexus.env").stat().st_mode) == 0o600
    assert not list(tmp_path.rglob("*.nowy"))

    ponownie = _zapisz_klucz(produkcja, przedsionek)
    assert ponownie.returncode == 0 and "bez zmian" in ponownie.stdout
    assert pliki[0].read_text(encoding="utf-8").strip() == klucz
    assert (produkcja / "nexus.env").read_text(encoding="utf-8").count("NEXUS_QDRANT_API_KEY_FILE=") == 1

    wymiana = _zapisz_klucz(produkcja, przedsionek, "--nowy")
    assert wymiana.returncode == 0, wymiana.stderr
    nowy = pliki[0].read_text(encoding="utf-8").strip()
    assert nowy != klucz
    assert pliki[1].read_text(encoding="utf-8") == f"QDRANT__SERVICE__API_KEY={nowy}\n"
    assert pliki[2].read_text(encoding="utf-8").strip() == nowy


def test_istniejacy_klucz_bez_zmiennej_w_srodowisku_dostaje_zmienna(tmp_path: Path) -> None:
    """Stan produkcji 03.10.2026: klucz założony wcześniej, a nexus.env bez NEXUS_QDRANT_API_KEY_FILE."""
    produkcja = tmp_path / "produkcja"
    _srodowiska_etapow(produkcja)
    (produkcja / "nexus.env").write_text(
        "NEXUS_QDRANT_API_KEY_FILE=/stara/sciezka\nINNA=1\n", encoding="utf-8"
    )
    (produkcja / "qdrant-api-key").write_text("a" * 64 + "\n", encoding="utf-8")
    (produkcja / "qdrant.env").write_text("QDRANT__SERVICE__API_KEY=" + "a" * 64 + "\n", encoding="utf-8")
    wynik = subprocess.run(
        ["bash", str(SKRYPT_KLUCZA)],
        env={
            "PATH": os.environ["PATH"],
            "NEXUS_USLUGA_UZYTKOWNIK": getpass.getuser(),
            "NEXUS_KONFIGURACJA": str(produkcja),
            "NEXUS_PRZEDSIONEK_KONFIGURACJA": "",
        },
        capture_output=True,
        text=True,
        check=False,
    )
    assert wynik.returncode == 0 and "bez zmian" in wynik.stdout, wynik.stderr
    assert (produkcja / "nexus.env").read_text(encoding="utf-8") == (
        f"INNA=1\nNEXUS_QDRANT_API_KEY_FILE={produkcja / 'qdrant-api-key'}\n"
    )


def test_zapis_klucza_bez_pliku_srodowiska_niczego_nie_zaklada(tmp_path: Path) -> None:
    produkcja, przedsionek = tmp_path / "produkcja", tmp_path / "przedsionek"
    produkcja.mkdir()
    przedsionek.mkdir()
    wynik = _zapisz_klucz(produkcja, przedsionek)
    assert wynik.returncode == 1 and "Brak pliku środowiska etapu" in wynik.stderr
    assert list(produkcja.iterdir()) == [] and list(przedsionek.iterdir()) == []


def test_diagnostyka_qdranta_bez_klucza_na_etapie_serwera_to_blad(tmp_path: Path) -> None:
    """Qdrant produkcji bez klucza (audyt 03.10.2026): każdy proces serwera ma dostęp do bazy wiedzy."""
    serwer = _AtrapaQdranta(wymaga_klucza=False)
    threading.Thread(target=serwer.serve_forever, daemon=True).start()
    try:
        etap = doctor.check_qdrant(
            Settings(qdrant_url=serwer.adres, data_dir=tmp_path / "aplikacja" / "produkcja" / "dane")
        )
        rozwojowy = doctor.check_qdrant(Settings(qdrant_url=serwer.adres, data_dir=tmp_path / "data"))
    finally:
        serwer.shutdown()
        serwer.server_close()
    assert not etap.ok and "bez klucza" in etap.detail, etap.detail
    assert rozwojowy.ok, rozwojowy.detail


def test_zapis_klucza_tylko_z_konta_uslug(tmp_path: Path) -> None:
    wynik = _zapisz_klucz(tmp_path, tmp_path, konto="konto-ktorego-nie-ma")
    assert wynik.returncode == 1 and "Uruchom jako konto-ktorego-nie-ma" in wynik.stderr
    assert list(tmp_path.iterdir()) == []


SKRYPT_TOKENU = Path(__file__).resolve().parents[2] / "deploy" / "zapisz-token-qdrant-przedsionka.sh"


class _ObslugaKolekcji(BaseHTTPRequestHandler):
    """Qdrant do zakładania kolekcji: istnienie, założenie, indeks pola — tylko z kluczem administratora."""

    server: _AtrapaKolekcji

    def _zapisz(self) -> bool:
        if self.headers.get("api-key") != KLUCZ:
            self.send_response(401)
            self.end_headers()
            return False
        dlugosc = int(self.headers.get("Content-Length") or 0)
        cialo = json.loads(self.rfile.read(dlugosc) or b"null")
        self.server.zadania.append((self.command, self.path, cialo))
        return True

    def do_GET(self) -> None:  # noqa: N802 - nazwa z http.server
        if not self._zapisz():
            return
        kolekcja = self.path.split("/")[2]
        self._odpowiedz({"result": {"exists": kolekcja in self.server.istniejace}})

    def do_PUT(self) -> None:  # noqa: N802
        if self._zapisz():
            self._odpowiedz({"result": True, "status": "ok"})

    def _odpowiedz(self, tresc: dict[str, Any]) -> None:
        dane = json.dumps(tresc).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(dane)))
        self.end_headers()
        self.wfile.write(dane)

    def log_message(self, *args: Any) -> None:
        """Bez wpisu na stderr przy każdym zapytaniu."""


class _AtrapaKolekcji(ThreadingHTTPServer):
    def __init__(self, istniejace: set[str]) -> None:
        super().__init__(("127.0.0.1", 0), _ObslugaKolekcji)
        self.istniejace = istniejace
        self.zadania: list[tuple[str, str, Any]] = []


def _b64(czesc: str) -> bytes:
    return base64.urlsafe_b64decode(czesc + "=" * (-len(czesc) % 4))


def test_token_przedsionka_to_jwt_z_dostepem_tylko_do_jego_kolekcji(tmp_path: Path) -> None:
    produkcja, przedsionek = tmp_path / "produkcja", tmp_path / "przedsionek"
    produkcja.mkdir()
    przedsionek.mkdir()
    (produkcja / "qdrant-api-key").write_text(f"{KLUCZ}\n", encoding="utf-8")
    serwer = _AtrapaKolekcji(istniejace={"nexus_przedsionek"})
    threading.Thread(target=serwer.serve_forever, daemon=True).start()
    try:
        wynik = subprocess.run(
            ["bash", str(SKRYPT_TOKENU)],
            env={
                "PATH": os.environ["PATH"],
                "NEXUS_KONFIGURACJA": str(produkcja),
                "NEXUS_PRZEDSIONEK_KONFIGURACJA": str(przedsionek),
                "NEXUS_QDRANT_URL": f"http://127.0.0.1:{serwer.server_address[1]}",
            },
            capture_output=True,
            text=True,
            check=False,
        )
    finally:
        serwer.shutdown()
        serwer.server_close()

    assert wynik.returncode == 0, wynik.stdout + wynik.stderr
    assert KLUCZ not in wynik.stdout + wynik.stderr
    # Brakującą kolekcję (demo) zakłada klucz administratora — jak aplikacja: 384, cosinus, indeks file_id.
    zalozenia = [(metoda, sciezka, cialo) for metoda, sciezka, cialo in serwer.zadania if metoda == "PUT"]
    assert zalozenia == [
        ("PUT", "/collections/nexus_przedsionek_demo", {"vectors": {"size": 384, "distance": "Cosine"}}),
        (
            "PUT",
            "/collections/nexus_przedsionek_demo/index",
            {"field_name": "file_id", "field_schema": "keyword"},
        ),
    ]
    plik = przedsionek / "qdrant-api-key"
    assert stat.S_IMODE(plik.stat().st_mode) == 0o600
    naglowek, tresc, podpis = plik.read_text(encoding="utf-8").strip().split(".")
    assert json.loads(_b64(naglowek)) == {"alg": "HS256", "typ": "JWT"}
    assert json.loads(_b64(tresc)) == {
        "access": [
            {"collection": "nexus_przedsionek", "access": "rw"},
            {"collection": "nexus_przedsionek_demo", "access": "rw"},
        ]
    }
    oczekiwany = hmac.new(KLUCZ.encode(), f"{naglowek}.{tresc}".encode(), hashlib.sha256).digest()
    assert _b64(podpis) == oczekiwany


def test_wymiana_klucza_nie_nadpisuje_tokenu_przedsionka(tmp_path: Path) -> None:
    """Po Z30 przedsionek ma JWT — skrypt klucza go nie rusza i każe wystawić token na nowo."""
    produkcja, przedsionek = tmp_path / "produkcja", tmp_path / "przedsionek"
    _srodowiska_etapow(produkcja)
    przedsionek.mkdir()
    token = "eyJhbGciOiJIUzI1NiJ9.eyJhY2Nlc3MiOltdfQ.podpis-testowy"
    (przedsionek / "qdrant-api-key").write_text(token + "\n", encoding="utf-8")

    wynik = _zapisz_klucz(produkcja, przedsionek, "--nowy")

    assert wynik.returncode == 0, wynik.stderr
    assert (przedsionek / "qdrant-api-key").read_text(encoding="utf-8").strip() == token
    assert (produkcja / "qdrant-api-key").is_file() and (produkcja / "qdrant.env").is_file()
    assert "zapisz-token-qdrant-przedsionka.sh" in wynik.stdout
