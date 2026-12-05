# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/conftest.py
# Responsibility:   Implements conftest.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wspólne dane testów: syntetyczne skany, kontekst narzędzi, ustawienia."""

from __future__ import annotations

import atexit
import contextlib
import getpass
import os
import re
import shutil
import sys
import tempfile
import threading
import uuid
from collections.abc import Iterator
from pathlib import Path

import cv2
import numpy as np
import pymupdf
import pytest

# Katalogi hosta w testach: zmienne środowiska wskazują katalogi testowe (moduły czytają je przy imporcie).
for _variable, _value in {
    "DANACO_NEXUS_1_PROGRAMS_DIR": "/opt/test-programs",
    "DANACO_NEXUS_1_SERVICES_DIR": "/opt/test-services",
    "DANACO_NEXUS_1_HOST_CACHE_DIR": "/opt/test-cache",
    "DANACO_NEXUS_1_MAIL_SERVER_DIR": "/opt/test-mail-server",
    "DANACO_NEXUS_1_PROJECT_DIR": "/opt/test-project",
    "DANACO_NEXUS_1_SECRETS_DIR": "/opt/test-secrets",
    "DANACO_NEXUS_1_RULES_DIR": "/opt/test-rules",
    "DANACO_NEXUS_1_API_KEYS_DIR": "/opt/test-api-keys",
    "DANACO_NEXUS_1_RUNTIME_DIR": "/opt/test-runtime",
    "DANACO_NEXUS_1_AGENT_STREAM_ROOTS": (
        "/opt/test-project/environments/production/nexus/data:"
        "/opt/test-project/environments/staging/nexus/data"
    ),
}.items():
    os.environ.setdefault(_variable, _value)

BACKEND = Path(__file__).resolve().parent.parent

# Katalog bazowy pytest (pytest-of-<użytkownik>) zostaje po sesji pusty; po zakończeniu procesu usuwamy go,
# jeśli żaden inny proces (worker xdist) go nie używa.
_BAZA_PYTEST = Path(tempfile.gettempdir()) / f"pytest-of-{getpass.getuser()}"


def _usun_pusta_baze_pytest() -> None:
    with contextlib.suppress(OSError):
        _BAZA_PYTEST.rmdir()


atexit.register(_usun_pusta_baze_pytest)


@pytest.fixture(scope="session", autouse=True)
def _katalog_tymczasowy_sesji() -> Iterator[None]:
    """Katalogi z ``tempfile`` (także z kodu produktu) trafiają do krótkiego katalogu usuwanego po sesji.

    Krótka ścieżka jest potrzebna gniazdom uniksowym (limit 107 bajtów); zmienna TMPDIR zostaje bez zmian.
    """
    baza = Path(tempfile.mkdtemp(prefix="nx-", dir="/tmp"))
    poprzedni = tempfile.tempdir
    tempfile.tempdir = str(baza)
    try:
        yield
    finally:
        tempfile.tempdir = poprzedni
        shutil.rmtree(baza, ignore_errors=True)
if str(BACKEND) not in sys.path:
    sys.path.insert(0, str(BACKEND))

from nexus.config import Settings  # noqa: E402
from nexus.db import ADMIN_OWNER  # noqa: E402
from nexus.ocr.pdf_processor import find_text_layer_font  # noqa: E402
from nexus.storage import guess_mime  # noqa: E402
from nexus.tools.base import FileRef, ToolContext, ToolError  # noqa: E402

SAMPLE_TEXT = (
    "Umowa o świadczenie usług nr 17/2026\n"
    "zawarta w dniu 12 września 2026 r. w Łodzi pomiędzy:\n"
    "Przedsiębiorstwem Handlowym Żuraw Sp. z o.o. z siedzibą w Gdańsku,\n"
    "a firmą Ćma Grzegorz Łęcki, zwaną dalej Wykonawcą.\n"
    "§ 1. Przedmiot umowy\n"
    "Wykonawca zobowiązuje się do przeprowadzenia przeglądu technicznego.\n"
    "Łączne wynagrodzenie wynosi 12 450,00 zł brutto.\n"
    "Zażółć gęślą jaźń, pchnąć w tę łódź jeża lub ośm skrzyń fig.\n"
)
FONT_FILE = str(find_text_layer_font())
HAS_TESSERACT = (
    shutil.which("tesseract") is not None or Path(r"C:\Program Files\Tesseract-OCR\tesseract.exe").is_file()
)

requires_tesseract = pytest.mark.skipif(not HAS_TESSERACT, reason="Brak programu Tesseract")


def requires_program(name: str) -> pytest.MarkDecorator:
    """Pomija test, gdy program narzędziowy nie jest zainstalowany."""
    return pytest.mark.skipif(shutil.which(name) is None, reason=f"Brak programu {name}")


def character_error_rate(expected: str, actual: str) -> float:
    """Współczynnik błędów znakowych (odległość Levenshteina / długość wzorca)."""
    a = re.sub(r"\s+", " ", expected).strip()
    b = re.sub(r"\s+", " ", actual).strip()
    previous = list(range(len(b) + 1))
    for i, char_a in enumerate(a, 1):
        current = [i]
        for j, char_b in enumerate(b, 1):
            current.append(min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (char_a != char_b)))
        previous = current
    return previous[-1] / max(len(a), 1)


def render_text_image(
    text: str = SAMPLE_TEXT,
    dpi: int = 300,
    skew: float = 0.0,
    rotate_clockwise: int = 0,
    noise: float = 0.0,
    font_size: float = 12,
) -> np.ndarray:
    """Strona A4 z tekstem jako obraz w skali szarości (symulacja skanu)."""
    with pymupdf.open() as document:
        page = document.new_page(width=595, height=842)
        page.insert_font(fontname="doc", fontfile=FONT_FILE)
        page.insert_textbox(
            pymupdf.Rect(60, 70, 540, 800), text, fontname="doc", fontsize=font_size, lineheight=1.6
        )
        pixmap = page.get_pixmap(dpi=dpi, colorspace=pymupdf.csGRAY)
        image = np.frombuffer(pixmap.samples, np.uint8).reshape(pixmap.height, pixmap.width).copy()
    if skew:
        height, width = image.shape
        matrix = cv2.getRotationMatrix2D((width / 2, height / 2), skew, 1.0)
        image = cv2.warpAffine(image, matrix, (width, height), borderValue=255)
    if noise:
        generator = np.random.default_rng(7)
        image = np.clip(image + generator.normal(0, noise, image.shape), 0, 255).astype(np.uint8)
    if rotate_clockwise:
        image = np.ascontiguousarray(np.rot90(image, k=-(rotate_clockwise // 90)))
    return image


def write_image(path: Path, image: np.ndarray, quality: int = 92) -> Path:
    """Zapisuje obraz (obsługuje ścieżki ze znakami spoza ASCII)."""
    params = [cv2.IMWRITE_JPEG_QUALITY, quality] if path.suffix.lower() in {".jpg", ".jpeg"} else []
    ok, data = cv2.imencode(path.suffix, image, params)
    assert ok
    path.write_bytes(data.tobytes())
    return path


def write_scanned_pdf(path: Path, images: list[np.ndarray], dpi: int = 300) -> Path:
    """PDF, którego strony zawierają wyłącznie obrazy."""
    with pymupdf.open() as document:
        for image in images:
            ok, encoded = cv2.imencode(".png", image)
            assert ok
            height, width = image.shape[:2]
            page = document.new_page(width=width * 72 / dpi, height=height * 72 / dpi)
            page.insert_image(page.rect, stream=encoded.tobytes())
        document.save(path)
    return path


def write_text_pdf(path: Path, pages: list[str]) -> Path:
    """PDF z widocznym tekstem cyfrowym (jedna pozycja listy = jedna strona)."""
    with pymupdf.open() as document:
        for text in pages:
            page = document.new_page(width=595, height=842)
            page.insert_font(fontname="doc", fontfile=FONT_FILE)
            page.insert_textbox(pymupdf.Rect(60, 60, 540, 800), text, fontname="doc", fontsize=12)
        document.save(path)
    return path


class ToolHarness:
    """Kontekst narzędzi z plikami rejestrowanymi w pamięci (bez bazy danych)."""

    def __init__(self, root: Path) -> None:
        self.settings = Settings(data_dir=root / "data", database_url="sqlite+aiosqlite:///:memory:")
        self.files: dict[uuid.UUID, FileRef] = {}
        self.progress: list[str] = []
        self.indexed: list[uuid.UUID] = []
        self.cancel = threading.Event()

    def add(self, path: Path, name: str | None = None) -> str:
        file_id = uuid.uuid4()
        name = name or path.name
        self.files[file_id] = FileRef(file_id, name, guess_mime(name), path.stat().st_size, path, {})
        return str(file_id)

    def _resolve(self, file_id: uuid.UUID) -> FileRef:
        if file_id not in self.files:
            raise ToolError(f"Plik {file_id} nie istnieje.")
        return self.files[file_id]

    def context(self) -> ToolContext:
        return ToolContext(
            self.settings,
            uuid.uuid4(),
            resolve_file=self._resolve,
            cancel=self.cancel,
            progress=self.progress.append,
            mark_indexed=self.indexed.append,
            owner_id=ADMIN_OWNER,
        )


@pytest.fixture
def harness(tmp_path: Path) -> ToolHarness:
    """Środowisko wykonywania narzędzi."""
    return ToolHarness(tmp_path)


def adres_bazy_procesu(adres: str, proces: str) -> tuple[str, str]:
    """Adres i nazwa bazy PostgreSQL testów dla procesu pytest-xdist (``nexus_test`` → ``nexus_test_gw3``)."""
    from sqlalchemy.engine import make_url

    url = make_url(adres)
    nazwa = f"{url.database}_{proces}"
    return url.set(database=nazwa).render_as_string(hide_password=False), nazwa


def _zaloz_baze_procesu(adres: str, nazwa: str) -> None:
    """Zakłada pustą bazę ``nazwa`` w klastrze z ``adres`` (rola testów musi mieć CREATEDB)."""
    import asyncio

    import asyncpg
    from sqlalchemy.engine import make_url

    url = make_url(adres)
    zapytanie = {klucz: str(wartosc) for klucz, wartosc in url.query.items()}

    async def zaloz() -> None:
        polaczenie = await asyncpg.connect(
            user=url.username,
            password=url.password,
            host=url.host or zapytanie.get("host"),
            port=url.port or (int(zapytanie["port"]) if "port" in zapytanie else None),
            database=url.database,
        )
        try:
            await polaczenie.execute(f'DROP DATABASE IF EXISTS "{nazwa}" WITH (FORCE)')
            await polaczenie.execute(f'CREATE DATABASE "{nazwa}"')
        finally:
            await polaczenie.close()

    asyncio.run(zaloz())


def _baza_postgres_procesu(config: pytest.Config) -> None:
    """Każdy proces pytest-xdist dostaje własną bazę PostgreSQL testów.

    Fikstury trybu PostgreSQL (``test_api._reset_postgres``, ``test_postgres``, ``test_lejek``…) wołają
    ``drop_all``/``create_all`` na bazie z ``DANACO_NEXUS_1_TEST_POSTGRES_URL``. Procesy na jednej bazie
    kasowały
    sobie nawzajem tabele w trakcie testów (CI na main: ``relation "sessions" does not exist``).
    Zmiana zmiennej w ``pytest_configure`` wyprzedza zbieranie testów, więc widzą ją także moduły,
    które czytają adres przy imporcie.
    """
    adres = os.environ.get("DANACO_NEXUS_1_TEST_POSTGRES_URL", "")
    proces = os.environ.get("PYTEST_XDIST_WORKER") or getattr(config, "workerinput", {}).get("workerid", "")
    if not adres or not proces:
        return
    nowy, nazwa = adres_bazy_procesu(adres, proces)
    _zaloz_baze_procesu(adres, nazwa)
    os.environ["DANACO_NEXUS_1_TEST_POSTGRES_URL"] = nowy


def pytest_configure(config: pytest.Config) -> None:
    _baza_postgres_procesu(config)
    os.environ.setdefault("DANACO_NEXUS_1_DATABASE_URL", "sqlite+aiosqlite:///:memory:")
    # Blokada ciężkich modeli stoi domyślnie w /dev/shm, wspólna z procesami roboczymi
    # serwera — test nie może czekać w kolejce za prawdziwym zleceniem produkcji.
    os.environ.setdefault(
        "DANACO_NEXUS_1_LOCK_MODELS",
        str(Path(tempfile.gettempdir()) / f"nexus-test-models-{os.getpid()}.lock"),
    )
    # Domyślny occ to prawdziwy skrypt Nextcloud serwera — test nie może zakładać ani
    # usuwać kont w produkcyjnej chmurze. Testy podają własną atrapę occ wprost.
    os.environ["DANACO_NEXUS_1_CLOUD_OCC"] = "/nie-istnieje/occ.sh"
    # Maszyna testowa nie musi mieć programów narzędzi na ścieżce; gotowość procesu roboczego sprawdza
    # osobny test (``test_readiness_process_work.py``), który włącza wymóg wprost.
    os.environ.setdefault("DANACO_NEXUS_1_WORKER_REQUIRES_PROGRAMS", "0")
    # Izolacja narzędzi jest domyślnie włączona i wymaga działającego bwrap;
    # testy narzędzi uruchamiają
    # programy bezpośrednio, a izolację włączają wprost
    # (``test_tools_limits.py``, ``test_isolation_tools.py``).
    os.environ.setdefault("DANACO_NEXUS_1_TOOLS_ISOLATION", "wylaczona")


def pytest_unconfigure(config: pytest.Config) -> None:
    # Usuwa tylko zamek utworzony przez ten proces; zamka ustawionego z zewnątrz nie dotyka.
    lock_path = Path(os.environ.get("DANACO_NEXUS_1_LOCK_MODELS", ""))
    if lock_path.name == f"nexus-test-models-{os.getpid()}.lock":
        lock_path.unlink(missing_ok=True)


# Ustawienia produkcyjne (na przykład z .env serwera), które zmieniają zachowanie aplikacji
# w testach: domena ciasteczka, adresy publiczne, klucze usług zewnętrznych, katalog
# dzienników (bez niego dzienniki idą za `data_dir` testu, czyli do katalogu tymczasowego).
PRODUCTION_ONLY_SETTINGS = (
    "DANACO_NEXUS_1_COOKIE_DOMAIN",
    "DANACO_NEXUS_1_PUBLIC_URL",
    "DANACO_NEXUS_1_CLOUD_PUBLIC_URL",
    "DANACO_NEXUS_1_COOKIE_SECURE",
    "DANACO_NEXUS_1_VOICE_GOOGLE_KEY_FILE",
    "DANACO_NEXUS_1_LOGS_DIR",
    # Katalogi danych z .env serwera skierowałyby pliki testów do danych kont klientów.
    "DANACO_NEXUS_1_USERS_DIR",
    "DANACO_NEXUS_1_WORK_DIR",
    "DANACO_NEXUS_1_CACHE_DIR",
    "DANACO_NEXUS_1_DOWNLOAD_DIR",
    # /pobierz z klientów wersji — test przełącznika włącza go sam.
    "DANACO_NEXUS_1_DOWNLOAD_FROM_RELEASES",
    "DANACO_NEXUS_1_ASSETLINKS_FILE",
)


# Testy narzędzi, które sprawdzają zachowanie **po** kontroli piaskownicy (bubblewrap).
# Na runnerze CI (bez bwrap i bez /opt/test-programs) narzędzie odmawia wcześniej — „piaskownica
# nie działa na tym serwerze” — i test nie ma czego sprawdzić. Na serwerze biegną w kontroli wydań.
WYMAGAJA_PIASKOWNICY = frozenset(
    {
        "tests/test_programs.py::test_cudza_albo_nieistniejaca_strona_to_blad",
        "tests/test_programs.py::test_nieznany_projekt_to_blad",
    }
)


# Pliki, których testy dzielą zasoby systemu (zakresy systemd terminala konta, gniazda przeglądarki):
# przy `--dist loadgroup` każdy z nich idzie w całości do jednego procesu, reszta testów dzieli się
# pojedynczo między wszystkie procesy.
WSPOLNE_ZASOBY = frozenset(
    {
        "test_terminal_ws.py",
        "test_code_terminal.py",
        "test_browser_agent.py",
        "test_browser_on_live.py",
    }
)


def _host_programs_missing() -> bool:
    katalog = os.environ.get("DANACO_NEXUS_1_PROGRAMS_DIR", "")
    return not Path(katalog).is_dir()


def pytest_collection_modifyitems(config: pytest.Config, items: list[pytest.Item]) -> None:
    if _host_programs_missing():
        brak_programow = pytest.mark.skip(
            reason="wymaga katalogu programów hosta (DANACO_NEXUS_1_PROGRAMS_DIR)"
        )
        for item in items:
            if (
                item.path.name in HOST_PROGRAMS_FILES
                or f"{item.path.name}::{item.name}" in HOST_PROGRAMS_TESTS
            ):
                item.add_marker(brak_programow)
    for item in items:
        if item.path.name in WSPOLNE_ZASOBY:
            item.add_marker(pytest.mark.xdist_group(item.path.stem))
    if not any(item.nodeid in WYMAGAJA_PIASKOWNICY for item in items):
        return
    from nexus.agent import sandbox as piaskownica

    if piaskownica.dostepna():
        return
    pomin = pytest.mark.skip(reason="Piaskownica (bwrap) niedostępna — test biegnie w kontroli wydań")
    for item in items:
        if item.nodeid in WYMAGAJA_PIASKOWNICY:
            item.add_marker(pomin)


@pytest.fixture(autouse=True)
def _isolated_settings(monkeypatch: pytest.MonkeyPatch) -> None:
    """Testy nie zależą od ustawień produkcyjnych obecnych w środowisku."""
    for name in PRODUCTION_ONLY_SETTINGS:
        monkeypatch.delenv(name, raising=False)


@pytest.fixture(scope="session")
def _code_cli_broker_socket():  # type: ignore[no-untyped-def]
    """Jeden mock brokera Code CLI na przebieg testów; zatrzymanie po ostatnim teście."""
    from code_cli_broker_mock import start_broker, stop_brokers

    yield start_broker()
    stop_brokers()


@pytest.fixture(autouse=True)
def _code_cli_broker_mock(monkeypatch: pytest.MonkeyPatch, _code_cli_broker_socket: Path) -> None:
    """Broker Code CLI funkcji pomocniczych z mocka: testy nie zależą od jednostki i launchera serwera."""
    monkeypatch.setenv("DANACO_NEXUS_1_CODE_CLI_SOCKET", str(_code_cli_broker_socket))


@pytest.fixture(autouse=True)
def home(monkeypatch: pytest.MonkeyPatch, tmp_path_factory: pytest.TempPathFactory):  # type: ignore[no-untyped-def]
    """Atrapa Nexus Home (konta, rozliczenie, tokeny) dla każdego testu; prawdziwy Home: test integracyjny."""
    import home_mock as home_atrapa
    import httpx
    from home_mock import ADRES, KLUCZ_APLIKACJI, AtrapaHome

    from nexus.home import asset as zasob
    from nexus.home import client as klient
    from nexus.home import settlement as rozliczenie
    from nexus.home import tokens as tokeny

    atrapa = AtrapaHome()
    plik = tmp_path_factory.mktemp("home") / "klucz"
    plik.write_text(KLUCZ_APLIKACJI + "\n", encoding="utf-8")
    monkeypatch.setenv("DANACO_NEXUS_1_HOME_URL", ADRES)
    monkeypatch.setenv("DANACO_NEXUS_1_HOME_KEY_FILE", str(plik))
    monkeypatch.setattr(klient, "TRANSPORT", httpx.MockTransport(atrapa.obsluz))
    for modul in (rozliczenie, tokeny, zasob):
        modul.wyczysc_pamiec()
    monkeypatch.setattr(home_atrapa, "biezaca", atrapa)
    yield atrapa
    for modul in (rozliczenie, tokeny, zasob):
        modul.wyczysc_pamiec()


#: Testy wymagające żywego katalogu programów hosta (``DANACO_NEXUS_1_PROGRAMS_DIR``): bez niego są pomijane.
HOST_PROGRAMS_TESTS = frozenset(
    {
        "test_clone_sandbox.py::test_klon_repozytorium_w_piaskownicy",
        "test_sandbox.py::test_lancuch_narzedzi_zostaje_dostepny",
        "test_sandbox.py::test_srodowisko_cli_przepuszcza_tylko_ustawienia_cli",
        "test_sandbox.py::test_srodowisko_serwera_nie_wchodzi_do_piaskownicy",
        "test_sandbox.py::test_z_etc_danaco_montowany_jest_tylko_katalog_kluczy_api",
        "test_sandbox.py::test_z_run_program_nie_widac_systemu",
        "test_paths_programs.py::test_programy_jednostek_systemd_z_mapy",
        "test_paths_programs.py::test_skrypty_bez_sciezek_starego_ukladu_programow",
        "test_paths_programs.py::test_uslugi_samego_nexusa_leza_w_uslugach",
        "test_releases.py::test_katalog_narzedzi_odtwarza_sie_z_kodu_a_liczbe_programow_z_rejestru",
    }
)
#: Pliki testów, w których wszystkie testy wymagają żywego katalogu programów hosta.
HOST_PROGRAMS_FILES = frozenset({"test_programs.py"})

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
