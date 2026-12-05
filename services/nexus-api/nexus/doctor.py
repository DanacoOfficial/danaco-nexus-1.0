# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/doctor.py
# Responsibility:   Implements doctor.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Diagnostyka środowiska: baza, usługi pomocnicze, programy narzędziowe, Claude Code CLI.

Każda kontrola zwraca wynik z opisem. Bez ``--online`` żadna nie korzysta
z modelu; z ``--online`` CLI wykonuje jedno krótkie zapytanie testowe. ``--cykliczny``
wykonuje wyłącznie kontrole lekkie (kontrola z timera, bez ciężkich programów).

Kontrole wbudowane stoją w tym pliku; nowe trafiają do osobnych modułów pakietu
``nexus.checks``, które diagnostyka odkrywa sama.
"""

from __future__ import annotations

import asyncio
import inspect
import json
import os
import shutil
import subprocess
import sys
import tempfile
import uuid
from datetime import timedelta
from pathlib import Path

import httpx
from sqlalchemy import text

from nexus.agent import accounts as konta
from nexus.checks import CIEZKA, LEKKA, ONLINE, Check, Kontrola, odkryj

# Kontrole przeniesione do modułów zostają dostępne pod dotychczasowymi nazwami.
from nexus.checks.backup import check_kopia_zapasowa  # noqa: F401 - dotychczasowa nazwa w module doctor
from nexus.code_cli_profile import ProfileError, environment, profile_command
from nexus.config import Settings
from nexus.db import Database
from nexus.layout import uklad_etapu
from nexus.ocr.pdf_processor import PdfProcessingError, find_text_layer_font
from nexus.repo_layout import CODE_ROOT

REQUIRED_TESSERACT_LANGUAGES = ("pol", "eng", "osd")
TOKEN_PATTERN = konta.WZOR_TOKENU
#: Limit jednego sprawdzenia konta, gdy miejsce kontroli nie ustawia własnego.
LIMIT_KONTROLI_KONTA_S = 180
PROGRAMS = ("soffice", "ffmpeg", "ffprobe", "magick", "unpaper", "inkscape")
#: Programy wywoływane przez narzędzia agenta przez ``_program()``. Lista jest pusta: nakładek na
#: programy nie ma, agent uruchamia programy sam przez ``run_program``. Narzędzie widnieje
#: w rejestrze niezależnie od tego, czy jego program jest na ścieżce — brak wychodzi
#: dopiero przy wywołaniu, komunikatem „… jest niedostępne na tym serwerze”, czyli już
#: przy użytkowniku. Dlatego pyta o nie diagnostyka. Zgodności tej listy ze źródłami
#: pilnuje ``backend/tests/test_tools.py``.
PROGRAMY_NARZEDZI: tuple[str, ...] = ()


def _run(
    arguments: list[str], timeout: int = 60, env: dict[str, str] | None = None
) -> subprocess.CompletedProcess[str]:
    return subprocess.run(arguments, capture_output=True, text=True, timeout=timeout, check=False, env=env)


def check_programs() -> list[Check]:
    """Obecność programów narzędziowych i języków Tesseract."""
    checks = []
    tesseract = shutil.which("tesseract")
    if tesseract:
        languages = {line.strip() for line in _run([tesseract, "--list-langs"]).stdout.splitlines()[1:]}
        missing = [lang for lang in REQUIRED_TESSERACT_LANGUAGES if lang not in languages]
        checks.append(
            Check(
                "tesseract",
                not missing,
                f"języki: {', '.join(sorted(languages))}" + (f"; brak: {missing}" if missing else ""),
            )
        )
    else:
        checks.append(Check("tesseract", False, "brak programu"))
    for program in PROGRAMS:
        path = shutil.which(program)
        checks.append(Check(program, path is not None, path or "brak programu"))
    return checks


def check_realesrgan(settings: Settings) -> Check:
    """Real-ESRGAN: plik wykonywalny, modele i test na obrazie 16×16 (Vulkan na CPU)."""
    root = settings.realesrgan_dir
    executable = root / "realesrgan-ncnn-vulkan"
    if not executable.is_file():
        return Check("real-esrgan", False, f"brak {executable}")
    from PIL import Image

    from nexus.tools.images import _lavapipe_icd

    with tempfile.TemporaryDirectory() as directory:
        source, target = Path(directory) / "a.png", Path(directory) / "b.png"
        Image.new("RGB", (16, 16), "white").save(source)
        completed = _run(
            [
                str(executable),
                "-i",
                str(source),
                "-o",
                str(target),
                "-n",
                "realesr-animevideov3-x2",
                "-s",
                "2",
                "-m",
                str(root / "models"),
            ],
            timeout=120,
            env={**os.environ, "VK_ICD_FILENAMES": _lavapipe_icd()},
        )
        ok = target.is_file()
    return Check(
        "real-esrgan",
        ok,
        "działa (Vulkan: " + (_lavapipe_icd() or "domyślny") + ")" if ok else completed.stderr.strip()[-300:],
    )


def check_font() -> Check:
    """Czcionka warstwy tekstowej PDF."""
    try:
        return Check("czcionka PDF", True, str(find_text_layer_font()))
    except PdfProcessingError as error:
        return Check("czcionka PDF", False, str(error))


def check_data_dir(settings: Settings) -> Check:
    """Katalog danych z prawem zapisu."""
    try:
        settings.data_dir.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=settings.data_dir):
            pass
        return Check("katalog danych", True, str(settings.data_dir))
    except OSError as error:
        return Check("katalog danych", False, f"{settings.data_dir}: {error}")


def check_tika_app(settings: Settings) -> Check:
    """Apache Tika w trybie wsadowym (tika-app)."""
    if not settings.tika_app_jar.is_file():
        return Check("tika", False, f"brak {settings.tika_app_jar}")
    completed = _run([settings.java_bin, "-jar", str(settings.tika_app_jar), "--version"], timeout=120)
    version = completed.stdout.strip().splitlines()[-1] if completed.stdout.strip() else ""
    return Check("tika", completed.returncode == 0, version or completed.stderr.strip()[-300:])


def check_chmura(settings: Settings) -> Check:
    """Chmura osobista: Nextcloud zainstalowany i dostęp WebDAV hasłem aplikacji Nexusa.

    Puste ``DANACO_NEXUS_1_CLOUD_URL`` to chmura wyłączona z wyboru (tak domyślnie w przedsionku, bo chmura
    jest jedna, produkcyjna) — ostrzeżenie z nazwą ustawienia, a nie błąd ``UnsupportedProtocol``
    z zapytania pod adres bez schematu.
    """
    from nexus.tools.base import ToolError
    from nexus.tools.cloud import CloudClient

    if not settings.chmura_url.strip():
        return Check(
            "chmura",
            True,
            "wyłączona (puste DANACO_NEXUS_1_CLOUD_URL) — moduł Chmura nie działa w tym etapie",
            ostrzezenie=True,
        )
    try:
        status = httpx.get(f"{settings.chmura_url}/status.php", timeout=10).json()
    except (httpx.HTTPError, ValueError) as error:
        return Check("chmura", False, f"{settings.chmura_url}: {error.__class__.__name__}")
    if not status.get("installed"):
        return Check("chmura", False, "Nextcloud nie jest zainstalowany")
    try:
        client = CloudClient(settings)
        try:
            entries = client.list("/")
        finally:
            client.close()
    except ToolError as error:
        return Check("chmura", False, f"Nextcloud {status.get('versionstring')}: {error}")
    return Check(
        "chmura", True, f"Nextcloud {status.get('versionstring')}, WebDAV OK ({len(entries)} pozycji)"
    )


def check_redis(settings: Settings) -> Check:
    """Redis (Valkey) projektu – powiadomienia o zdarzeniach zadań."""
    if not settings.redis_url:
        return Check("redis", True, "wyłączony (strumienie odpytują bazę)")
    import redis

    try:
        client = redis.from_url(settings.redis_url, socket_timeout=5, socket_connect_timeout=2)
        info = client.info("server")
        client.close()
    except redis.RedisError as error:
        return Check("redis", False, f"{error.__class__.__name__}: {error}"[:300])
    name = "Valkey" if info.get("valkey_version") else "Redis"
    return Check("redis", True, f"{name} {info.get('valkey_version') or info.get('redis_version')}")


def check_whisper(settings: Settings) -> Check:
    """Transkrypcja mowy: interpreter z faster-whisper i model."""
    if not Path(settings.whisper_python).is_file():
        return Check("transkrypcja", False, f"brak {settings.whisper_python}")
    if not (settings.whisper_model_dir / "model.bin").is_file():
        return Check("transkrypcja", False, f"brak modelu w {settings.whisper_model_dir}")
    completed = _run(
        [settings.whisper_python, "-c", "import faster_whisper; print(faster_whisper.__version__)"]
    )
    version = completed.stdout.strip()
    return Check(
        "transkrypcja", bool(version), f"faster-whisper {version}" if version else completed.stderr[-300:]
    )


def check_google_speech(settings: Settings) -> Check:
    """Mowa Google Cloud: lista głosów, synteza i rozpoznanie próbki (gdy zapisano klucz)."""
    from nexus.voice_google import GoogleSpeech, GoogleSpeechError

    google = GoogleSpeech(settings.voice_google_key_file)
    if not google.available():
        return Check("mowa google", True, "brak klucza – rozmowa głosowa używa modeli lokalnych")
    try:
        voices = google.voices()
        if not voices:
            return Check(
                "mowa google", False, "brak polskich głosów – sprawdź, czy Text-to-Speech API jest włączone"
            )
        audio = google.speak("Dzień dobry, tu Nexus.", voices[0]["id"])
        with tempfile.NamedTemporaryFile(suffix=".mp3") as sample:
            sample.write(audio)
            sample.flush()
            text, _ = google.transcribe(Path(sample.name))
    except (GoogleSpeechError, ValueError) as error:
        return Check("mowa google", False, str(error)[:300])
    except OSError as error:
        # Rozpoznanie mowy przepuszcza nagranie przez ffmpeg; brak programu to brak
        # programu, a nie powód do przerwania diagnostyki.
        brakujacy = error.filename or ""
        return Check("mowa google", False, f"{error.strerror or error} {brakujacy}".strip())
    finally:
        google.close()
    return Check(
        "mowa google", bool(text), f"{len(voices)} głosów ({voices[0]['name']}…), rozpoznano: „{text}”"
    )


def check_http(name: str, url: str) -> Check:
    """Dostępność usługi HTTP."""
    try:
        response = httpx.get(url, timeout=10)
        return Check(name, response.status_code < 500, f"{url} → HTTP {response.status_code}")
    except httpx.HTTPError as error:
        return Check(name, False, f"{url}: {error.__class__.__name__}")


def check_qdrant(settings: Settings) -> Check:
    """Czy aplikacja ma dostęp do Qdranta — z kluczem API, jeśli jest ustawiony, albo bez.

    ``/readyz`` Qdrant udostępnia bez klucza, więc kontrola zawsze pyta o ``/collections`` —
    inaczej zły albo brakujący klucz przeszedłby diagnostykę na zielono. Dotyczy to też
    Qdranta z kluczem przy aplikacji bez ustawienia (zła kolejność wdrożenia klucza): baza
    wiedzy dostaje wtedy 401 i diagnostyka ma to pokazać.

    Na etapie produkcja albo przedsionek Qdrant przyjmujący zapytania bez klucza to błąd: każdy proces
    serwera czyta, nadpisuje i kasuje wektory bazy wiedzy wszystkich klientów.
    """
    naglowki: dict[str, str] = {}
    if settings.qdrant_api_key_file is not None:
        klucz = settings.qdrant_api_key
        if not klucz:
            plik = settings.qdrant_api_key_file
            return Check("qdrant", False, f"brak klucza API: plik {plik} nieczytelny albo pusty")
        naglowki = {"api-key": klucz}
    url = f"{settings.qdrant_url}/collections"
    try:
        response = httpx.get(url, headers=naglowki, timeout=10)
    except httpx.HTTPError as error:
        return Check("qdrant", False, f"{url}: {error.__class__.__name__}")
    if response.status_code == 401 and not naglowki:
        powod = "Qdrant wymaga klucza API, a DANACO_NEXUS_1_QDRANT_API_KEY_FILE jest pusty"
        return Check("qdrant", False, f"{url} → HTTP 401: {powod}")
    sposob = "z kluczem API" if naglowki else "bez klucza API"
    uklad = uklad_etapu(settings.data_dir)
    etap = uklad.etap if uklad else ""
    if response.status_code == 200 and not naglowki and etap in ("produkcja", "przedsionek"):
        powod = "Qdrant etapu przyjmuje zapytania bez klucza — deploy/zapisz-klucz-qdrant.sh"
        return Check("qdrant", False, f"{url} {sposob} → HTTP 200: {powod}")
    return Check("qdrant", response.status_code == 200, f"{url} {sposob} → HTTP {response.status_code}")


async def check_database(settings: Settings, tylko_polaczenie: bool = False) -> Check:
    """Połączenie i rewizja schematu (odczyt); ``tylko_polaczenie`` (cykliczna): samo ``SELECT 1``."""
    from nexus import migrations as migracje

    database = Database(settings.database_url)
    opis = settings.database_url.split("@")[-1]
    try:
        async with database.engine.connect() as connection:
            await connection.execute(text("SELECT 1"))
        if not tylko_polaczenie and database.engine.dialect.name == "postgresql":
            docelowa = migracje.rewizja_docelowa()
            biezaca = await migracje.rewizja_bazy(database)
            if not migracje.kod_obsluzy_rewizje(biezaca, docelowa):
                powod = f"schemat w rewizji {biezaca or 'brak'}, kod wymaga {docelowa}"
                return Check("baza danych", False, f"{opis}: {powod} — {migracje.POLECENIE_MIGRACJI}")
            opis = f"{opis}, rewizja schematu {biezaca}"
        return Check("baza danych", True, opis)
    except Exception as error:  # noqa: BLE001 - wynik diagnostyki
        return Check("baza danych", False, f"{error.__class__.__name__}: {error}"[:300])
    finally:
        await database.close()


# Po tylu minutach w kolejce, przy wolnych miejscach, zadanie nie czeka już na miejsce,
# tylko na proces, którego nie ma. Przebieg może trwać dobę, ale *podjęcie* zadania to
# ułamek sekundy — proces roboczy odpytuje bazę co sekundę.
KOLEJKA_ALARM_MIN = 5


async def check_poczta_portalu(settings: Settings) -> Check:
    """Czy wiadomości portalu (odpowiedzi na zgłoszenia, zapowiedzi wycofania stron) wychodzą.

    Domyślny nadawca zapisuje je do dziennika. Wiadomości kont (potwierdzenie adresu, nowe hasło)
    wysyła Nexus Home. Przy wysyłce SMTP kontrola sprawdza, czy nagłówek From jest w domenie konta —
    inaczej wiadomość wychodzi, ale nie przechodzi DMARC.
    """
    from nexus.portal.mail_portal import konto_wysylki, plik_konta, rozjazd_dmarc
    from nexus.portal.settings import NADAWCA_SMTP, portal_settings

    portal = portal_settings(settings)
    adres_konta = konto_wysylki(settings, portal) if portal.mail_sender == NADAWCA_SMTP else ""
    if adres_konta:
        rozjazd = rozjazd_dmarc(portal, adres_konta)
        if rozjazd:
            return Check("poczta portalu", False, rozjazd)
        konto = f"kontem systemowym {adres_konta}" if portal.mail_konto else "kontem aplikacji"
        return Check("poczta portalu", True, f"wysyłka {konto} (SMTP)")
    if portal.mail_sender != NADAWCA_SMTP:
        powod = "nadawca „dziennik”"
    elif portal.mail_konto:
        plik = plik_konta(settings, portal)
        powod = f"wybrano SMTP, ale konta systemowego {portal.mail_konto} nie ma w {plik}"
    else:
        powod = "wybrano SMTP, ale konto pocztowe nie jest podłączone"
    return Check("poczta portalu", True, f"{powod} — odpowiedzi na zgłoszenia trafiają do dziennika", True)


async def check_korespondencja(settings: Settings) -> Check:
    """Stopka wiadomości i kolejka poczty — ostrzeżenie, nie błąd.

    Spółka podaje w korespondencji siedzibę, sąd rejestrowy, KRS, NIP i kapitał (art. 206 KSH).
    Pusty ``DANACO_NEXUS_1_PORTAL_COMPANY_ADDRESS`` albo ``DANACO_NEXUS_1_PORTAL_COMPANY_REGISTRY`` nie psuje
    wiadomości —
    wiersz znika — ale stopka jest wtedy niepełna. Kolejka mówi, czy proces roboczy wysyła pocztę.
    """
    from nexus.portal import queue_mail as kolejka_poczty
    from nexus.portal.settings import portal_settings

    portal = portal_settings(settings)
    uwagi = []
    dane_spolki = (
        ("DANACO_NEXUS_1_PORTAL_COMPANY_ADDRESS", portal.firma_adres),
        ("DANACO_NEXUS_1_PORTAL_COMPANY_REGISTRY", portal.firma_rejestr),
    )
    brak = [nazwa for nazwa, wartosc in dane_spolki if not wartosc]
    if brak:
        uwagi.append(f"stopka wiadomości bez danych spółki (art. 206 KSH) — uzupełnij {', '.join(brak)}")
    database = Database(settings.database_url)
    try:
        stan = await kolejka_poczty.stan(database)
    except Exception as error:  # noqa: BLE001 - brak bazy rozstrzyga inna kontrola
        stan = {}
        uwagi.append(f"kolejka poczty nieczytelna ({error.__class__.__name__})")
    finally:
        await database.close()
    if stan.get("zalegle"):
        uwagi.append(f"{stan['zalegle']} wiadomości czeka w kolejce ponad 30 min — sprawdź proces roboczy")
    if stan.get("nieudane"):
        uwagi.append(f"{stan['nieudane']} wiadomości nie wyszło w ostatnim tygodniu (stan „blad”)")
    if uwagi:
        return Check("korespondencja", True, "; ".join(uwagi), ostrzezenie=True)
    return Check("korespondencja", True, f"stopka: {portal.firma_nazwa}; kolejka poczty bez zaległości")


#: Poniżej tylu procent wolnego miejsca kontrola dysku zgłasza błąd.
WOLNE_MIEJSCE_PROG = 10

#: Powyżej tylu wydań na dysku warto posprzątać (`deploy/server-release/prune.sh nexus`).
WYDAN_PROG = 20


def check_miejsce(settings: Settings) -> Check:
    """Czy na dysku zostaje miejsce — i czy nie zjadają go stare wydania.

    Każde wydanie to ok. 0,65 GB, a powstaje ich po kilkanaście dziennie. Nic ich nie
    kasuje samoczynnie: `prune.sh` uruchamia człowiek. Brak miejsca odbija się na
    wszystkim naraz — baza przestaje zapisywać, kopia zapasowa się nie kończy, agent nie
    ma gdzie odłożyć wyniku — a widać to dopiero po awarii. Dlatego pyta o to diagnostyka.
    """
    try:
        uzycie = shutil.disk_usage(settings.data_dir if settings.data_dir.exists() else Path("/"))
    except OSError as error:
        return Check("miejsce na dysku", False, f"nie udało się odczytać: {error}")
    wolne_gb = uzycie.free / 1024**3
    wolne_proc = uzycie.free * 100 / uzycie.total if uzycie.total else 0

    # Katalog wydań leży w korzeniu repozytorium, a nie obok danych: przedsionek trzyma
    # swoje dane **wewnątrz** `wydania/`, więc wyprowadzanie ścieżki z `data_dir` dawało
    # dla niego `wydania/wydania/wersje`. Korzeń liczymy od położenia tego modułu.
    # W układzie produkcyjnym kod działa z wersji w magazynie, więc korzeń modułu to wnętrze
    # wersji — magazyn podaje wtedy ustawienie (DANACO_NEXUS_1_VERSIONS_DIR, jak skryptom wydań).
    if settings.wersje_dir:
        wersje = Path(settings.wersje_dir)
    else:
        wersje = CODE_ROOT / "releases"
    # W magazynie leżą też punkty cofnięcia (rollback/); wersja ma nazwę zaczynającą się od daty.
    ile_wydan = sum(1 for p in wersje.iterdir() if p.name[:1].isdigit()) if wersje.is_dir() else 0
    ogon = f"; wydań na dysku: {ile_wydan}" if ile_wydan else ""

    if wolne_proc < WOLNE_MIEJSCE_PROG:
        sprzataj = " — uruchom deploy/server-release/prune.sh nexus --wykonaj"
        rada = sprzataj if ile_wydan > WYDAN_PROG else ""
        return Check(
            "miejsce na dysku",
            False,
            f"wolne {wolne_gb:.0f} GB ({wolne_proc:.0f}%){ogon}{rada}",
        )
    if ile_wydan > WYDAN_PROG:
        return Check(
            "miejsce na dysku",
            True,
            f"wolne {wolne_gb:.0f} GB ({wolne_proc:.0f}%); {ile_wydan} wydań — "
            "warto posprzątać (deploy/server-release/prune.sh nexus)",
        )
    return Check("miejsce na dysku", True, f"wolne {wolne_gb:.0f} GB ({wolne_proc:.0f}%){ogon}")


def check_programy_serwera() -> Check:
    """Ile programów serwera agent ma w dziedzinach (``programy_serwera``).

    Dziedziny powstają z katalogu serwera przy każdym zadaniu. Pusty katalog nie psuje rozmowy,
    ale agent nie wiedziałby wtedy o żadnym programie — stąd ostrzeżenie w treści.
    """
    from nexus.programs_server import liczba_programow

    liczba = liczba_programow()
    if not liczba:
        return Check("programy serwera", True, "katalog programów niedostępny — agent nie ma dziedzin")
    return Check("programy serwera", True, f"{liczba} programów w dziedzinach agenta")


def check_programy_narzedzi() -> Check:
    """Czy każdy program wywoływany przez narzędzia agenta jest na ścieżce usługi."""
    brakujace = [program for program in PROGRAMY_NARZEDZI if shutil.which(program) is None]
    if not brakujace:
        return Check("programy narzędzi", True, f"{len(PROGRAMY_NARZEDZI)} programów na ścieżce")
    return Check(
        "programy narzędzi",
        False,
        f"poza ścieżką: {', '.join(brakujace)} — sprawdź PATH w .env",
    )


async def check_kolejka(settings: Settings) -> Check:
    """Czy ktokolwiek odbiera zadania z kolejki.

    Kolejką jest tabela ``runs``; zadanie czeka w stanie ``queued``, dopóki nie weźmie go
    proces roboczy. Instalacja bez procesu roboczego dla tej właśnie bazy przyjmuje zadania
    i nigdy ich nie wykonuje — API odpowiada 202, a w oknie w nieskończoność migają kropki.
    Widać to wyłącznie po zaległości w kolejce, więc kontrola pyta o nią wprost.
    """
    from sqlalchemy import func, select

    from nexus.db import Run, utcnow

    database = Database(settings.database_url)
    prog = utcnow() - timedelta(minutes=KOLEJKA_ALARM_MIN)
    # Przebieg wznowiony po restarcie wraca do kolejki z chwilą powrotu w `heartbeat_at`:
    # liczy się czas czekania, a nie wiek zadania.
    w_kolejce_od = func.coalesce(Run.heartbeat_at, Run.created_at)
    try:
        async with database.session() as session:
            zalegle = await session.scalar(
                select(func.count()).select_from(Run).where(Run.status == "queued", w_kolejce_od < prog)
            )
            najstarsze = await session.scalar(
                select(func.min(w_kolejce_od)).where(Run.status == "queued", w_kolejce_od < prog)
            )
            trwajace = await session.scalar(
                select(func.count()).select_from(Run).where(Run.status == "running")
            )
    except Exception as error:  # noqa: BLE001 - wynik diagnostyki
        return Check("kolejka zadań", False, f"{error.__class__.__name__}: {error}"[:300])
    finally:
        await database.close()
    if not zalegle:
        return Check("kolejka zadań", True, "brak zaległości")
    if (trwajace or 0) >= settings.worker_concurrency:
        # Wszystkie miejsca zajmuje praca (zadania trwają do doby): kolejka czeka na miejsce.
        return Check(
            "kolejka zadań",
            True,
            f"{zalegle} zadań czeka na wolne miejsce (zajęte: {trwajace}/{settings.worker_concurrency})",
        )
    wiek = utcnow() - najstarsze if najstarsze else timedelta()
    minuty = int(wiek.total_seconds() // 60)
    return Check(
        "kolejka zadań",
        False,
        f"{zalegle} zadań czeka ponad {KOLEJKA_ALARM_MIN} min (najstarsze: {minuty} min)"
        " — sprawdź proces roboczy tej bazy",
    )


def _plik_konta(profile: Path, konto: konta.Konto) -> Path:
    if konto.nazwa == konta.PLIK_TOKENU:
        return profile / konta.PLIK_TOKENU
    return profile / konta.KATALOG_KONT / konto.nazwa


def check_claude_cli(settings: Settings) -> list[Check]:
    """Claude Code CLI: program, profil projektu i token OAuth każdego konta."""
    executable = shutil.which(settings.claude_bin)
    if not executable:
        return [Check("claude cli", False, f"brak programu {settings.claude_bin}")]
    version = _run([executable, "--version"], timeout=30).stdout.strip()
    profile = settings.claude_profile_dir
    wyniki = [Check("claude cli", bool(version), f"{executable} ({version or 'brak wersji'})")]
    lista = konta.konta(profile)
    if not lista:
        wyniki.append(
            Check(
                "token claude",
                True,
                "brak kont w profilu: silnik łączy się przez bramę API, tokeny dostawcy są w magazynie bramy",
                ostrzezenie=True,
            )
        )
        return wyniki
    for konto in lista:
        plik = _plik_konta(profile, konto)
        if TOKEN_PATTERN.fullmatch(konto.token):
            wyniki.append(Check(f"token {konto.nazwa}", True, f"{plik} ({len(konto.token)} znaków)"))
        else:
            wyniki.append(
                Check(
                    f"token {konto.nazwa}",
                    False,
                    f"{plik} – nieprawidłowy format (oczekiwano sk-" f"ant-oat01-…); "
                    f"zapisz token ponownie: deploy/zapisz-token.sh --konto {konto.nazwa}",
                )
            )
    return wyniki


async def _list_mcp_tools() -> list[str]:
    from mcp import ClientSession
    from mcp.client.stdio import StdioServerParameters, stdio_client

    parameters = StdioServerParameters(
        command=sys.executable,
        args=["-m", "nexus.mcp_server"],
        env={**os.environ, "DANACO_NEXUS_1_RUN_ID": str(uuid.uuid4()), "DANACO_NEXUS_1_CONVERSATION_ID": ""},
    )
    async with stdio_client(parameters) as (read_stream, write_stream):
        async with ClientSession(read_stream, write_stream) as session:
            await session.initialize()
            result = await session.list_tools()
    return [tool.name for tool in result.tools]


def check_mcp_server() -> Check:
    """Serwer MCP narzędzi: uruchomienie i lista narzędzi."""
    from nexus.tools import registry

    try:
        names = asyncio.run(asyncio.wait_for(_list_mcp_tools(), 120))
    except Exception as error:  # noqa: BLE001 - wynik diagnostyki
        return Check("serwer MCP", False, f"{error.__class__.__name__}: {error}"[:300])
    expected = set(registry.agent_names())
    missing = sorted(expected - set(names))
    return Check(
        "serwer MCP",
        not missing,
        f"{len(names)} narzędzi" + (f"; brak: {missing}" if missing else ""),
    )


def check_claude_online(settings: Settings) -> list[Check]:
    """Krótkie zapytanie testowe przez profil kontroli kont (brama API, token i dostęp do modelu)."""
    from nexus.agent.runner import friendly_error

    name = "claude online"
    profile = settings.code_cli_miejsce_kontrola_kont
    try:
        command = profile_command(settings, profile)
    except ProfileError as error:
        return [Check(name, False, f"profil Code CLI {profile} niedostępny: {error}"[:300])]
    with tempfile.TemporaryDirectory() as directory:
        completed = _run(
            command.command("--", "Odpowiedz jednym słowem: OK"),
            timeout=LIMIT_KONTROLI_KONTA_S,
            env=environment(settings, Path(directory)),
        )
    try:
        payload = json.loads(completed.stdout)
    except json.JSONDecodeError:
        payload = {}
    if completed.returncode == 0 and isinstance(payload, dict) and not payload.get("is_error"):
        return [Check(name, True, f"profil {profile} odpowiada")]
    text = completed.stdout + completed.stderr
    if konta.rodzaj_bledu(text) == konta.LIMIT:
        reason = (
            payload.get("result")
            if isinstance(payload, dict) and isinstance(payload.get("result"), str)
            else ""
        )
        return [Check(name, False, f"brama API: konta wyczerpały limit użycia {reason}".strip())]
    return [Check(name, False, friendly_error(text))]


def kontrole_wbudowane(settings: Settings, cykliczny: bool = False) -> list[Kontrola]:
    """Kontrole zapisane w tym pliku z rodzajem i miejscem na liście (co 10).

    Luki w numeracji zajmują kontrole z modułów ``nexus.checks``: ścieżki etapu (32), limit
    czasu zadania (34), pliki konfiguracji (36), kopia zapasowa (100)
    i kolejne — każda w swoim pliku, z miejscem na liście podanym w dekoratorze.
    """
    # Tika w trybie usługi to jedno zapytanie HTTP; bez usługi — start Javy z tika-app.
    tika_rodzaj = LEKKA if settings.tika_url else CIEZKA

    def tika(ustawienia: Settings) -> Check:
        if ustawienia.tika_url:
            return check_http("tika", f"{ustawienia.tika_url}/version")
        return check_tika_app(ustawienia)

    kroki = (
        (10, LEKKA, lambda s: asyncio.run(check_database(s, tylko_polaczenie=cykliczny))),
        (20, LEKKA, lambda s: asyncio.run(check_kolejka(s))),
        (30, LEKKA, lambda s: check_data_dir(s)),
        (40, LEKKA, lambda s: check_font()),
        (50, LEKKA, lambda s: check_programs()),
        (60, LEKKA, lambda s: check_programy_narzedzi()),
        (70, LEKKA, lambda s: check_programy_serwera()),
        (90, LEKKA, lambda s: check_miejsce(s)),
        (110, LEKKA, lambda s: asyncio.run(check_poczta_portalu(s))),
        (120, LEKKA, lambda s: asyncio.run(check_korespondencja(s))),
        (130, CIEZKA, lambda s: check_realesrgan(s)),
        (140, LEKKA, lambda s: check_qdrant(s)),
        (150, tika_rodzaj, tika),
        (160, LEKKA, lambda s: check_http("languagetool", f"{s.languagetool_url}/v2/languages")),
        (170, LEKKA, lambda s: check_redis(s)),
        (180, CIEZKA, lambda s: check_whisper(s)),
        (190, CIEZKA, lambda s: check_google_speech(s)),
        (200, LEKKA, lambda s: check_chmura(s)),
        # ``claude --version`` uruchamia Node — nie na każdy cykl timera.
        (210, CIEZKA, lambda s: check_claude_cli(s)),
        (220, CIEZKA, lambda s: check_mcp_server()),
        (2000, ONLINE, lambda s: check_claude_online(s)),
    )
    return [Kontrola(funkcja, rodzaj, kolejnosc, __name__) for kolejnosc, rodzaj, funkcja in kroki]


def run_checks(settings: Settings, online: bool = False, cykliczny: bool = False) -> list[Check]:
    """Wykonuje kontrole: wbudowane i z modułów ``nexus.checks``.

    ``online`` dokłada zapytanie do modelu; ``cykliczny`` zostawia wyłącznie kontrole lekkie
    (bez modelu, bez ciężkich programów — kontrola z timera) i wyklucza ``online``.
    """
    z_modulow, bledy_modulow = odkryj()
    dozwolone = {LEKKA} if cykliczny else {LEKKA, CIEZKA, ONLINE} if online else {LEKKA, CIEZKA}
    kontrole = sorted(
        (
            pozycja
            for pozycja in (*kontrole_wbudowane(settings, cykliczny), *z_modulow)
            if pozycja.rodzaj in dozwolone
        ),
        key=lambda pozycja: pozycja.kolejnosc,
    )
    results: list[Check] = []
    for pozycja in kontrole:
        try:
            outcome = pozycja.funkcja(settings)
            if inspect.isawaitable(outcome):
                outcome = asyncio.run(outcome)
        except Exception as error:  # noqa: BLE001 - diagnostyka ma dojść do końca
            # Kontrola, która się wysypie, nie może zabrać ze sobą pozostałych: po to się
            # uruchamia diagnostykę, żeby zobaczyć **wszystko**, co nie działa, a nie
            # pierwszą rzecz, która nie działa. Wyjątek jest tu wynikiem, nie awarią.
            outcome = Check("kontrola przerwana", False, f"{error.__class__.__name__}: {error}"[:300])
        results.extend(outcome if isinstance(outcome, list) else [outcome])
    # Moduł kontroli, którego nie dało się wczytać, to błąd w każdym trybie — także cyklicznym.
    return results + bledy_modulow

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
