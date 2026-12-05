# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/config.py
# Responsibility:   Implements config.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Konfiguracja aplikacji odczytywana ze zmiennych środowiskowych ``NEXUS_*``.

Agent działa przez Claude Code CLI z własnym profilem projektu
(``DANACO_NEXUS_1_CLAUDE_PROFILE_DIR``); token OAuth konta leży w pliku
``<profil>/oauth-token``.
"""

from __future__ import annotations

import logging
import re
from collections.abc import Callable
from functools import lru_cache
from pathlib import Path
from typing import Any, Literal, Self

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from nexus.env_names import env_name_for
from nexus.host_paths import host_dir
from nexus.layout import (
    dowiazanie_produkcji,
    katalog_platformy,
    katalog_produkcji,
    katalog_sekretow,
    magazyn_wersji_produkcji,
)
from nexus.paths_programs import sciezka_programu

logger = logging.getLogger(__name__)

#: Produkcja na serwerze (katalog etapu produkcji, ``nexus.layout``): ``app`` (dawniej ``biezaca``) to
#: dowiązanie do wersji, na której stoi. Wartość domyślna skryptu occ — chmura jest jedna, produkcyjna.
KATALOG_PRODUKCJI = katalog_produkcji()
#: Platforma serwera Nexus 1.0 w repozytorium głównym: szablony jednostek systemd (``jednostki/``),
#: pliki wartości serwera i skrypty serwera (``checks/``), serwer Caddy (``caddy/``), DNS (``domeny/``).
#: Kod wersji jej nie niesie — wdraża się ją osobno; ``DANACO_NEXUS_1_PLATFORMA_DIR`` wskazuje inną.
KATALOG_PLATFORMY = katalog_platformy()


def _w_sekretach(nazwa: str) -> Callable[[dict[str, Any]], Path]:
    """Wartość domyślna pliku z sekretem: katalog sekretów etapu (``nexus.layout.katalog_sekretow``).

    W układzie projektu to ``<DANACO_NEXUS_1_SECRETS_DIR>/nexus/<production|staging>``; w poprzednim
    układzie i poza układem etapów — katalog konfiguracji obok danych.
    """
    return lambda pola: katalog_sekretow(pola["data_dir"]) / nazwa


# Nazwy zmiennych środowiska: DANACO_NEXUS_1_<NAZWA>. Pole bez wpisu w ENV_SUFFIXES ma nazwę zmiennej równą
# nazwie
# pola wielkimi literami; pozostałe mają jawną angielską nazwę (spis: .env.example składnika).
ENV_SUFFIXES = {
    "agenci_max_podagentow": "AGENTS_MAX_SUBAGENTS",
    "agent_piaskownica": "AGENT_SANDBOX",
    "aktualizacje_desktop_dir": "UPDATES_DESKTOP_DIR",
    "alarm_kolejka_glebokosc": "ALARM_QUEUE_DEPTH",
    "alarm_kolejka_wiek_s": "ALARM_QUEUE_AGE_S",
    "alarm_limit_konta": "ALARM_LIMIT_ACCOUNTS",
    "alarm_udzial_bledow": "ALARM_SHARE_ERRORS",
    "android_wersja_minimalna": "ANDROID_VERSION_MINIMUM",
    "assetlinks_plik": "ASSETLINKS_FILE",
    "baza_nadmiar": "DATABASE_OVERAGE",
    "baza_nadmiar_mcp": "DATABASE_OVERAGE_MCP",
    "baza_nadmiar_pomocnicza": "DATABASE_OVERAGE_HELPER",
    "baza_procesy_robocze": "DATABASE_PROCESSES_WORKING",
    "baza_pula": "DATABASE_POOL",
    "baza_pula_mcp": "DATABASE_POOL_MCP",
    "baza_pula_pomocnicza": "DATABASE_POOL_HELPER",
    "baza_repliki_api": "DATABASE_REPLICAS_API",
    "chmura_occ": "CLOUD_OCC",
    "chmura_occ_socket": "CLOUD_OCC_SOCKET",
    "chmura_public_url": "CLOUD_PUBLIC_URL",
    "chmura_token_file": "CLOUD_TOKEN_FILE",
    "chmura_url": "CLOUD_URL",
    "chmura_user": "CLOUD_USER",
    "claude_effort_tryby": "CLAUDE_EFFORT_MODES",
    "claude_konfiguracja_dir": "CLAUDE_CONFIGURATION_DIR",
    "claude_zasady_serwera": "CLAUDE_RULES_SERVER",
    "code_cli_miejsce_kontrola_kont": "CODE_CLI_PROFILE_CHECK_ACCOUNTS",
    "code_cli_miejsce_szybkie_pytanie": "CODE_CLI_PROFILE_QUICK_QUESTION",
    "code_cli_miejsce_tlumacz": "CODE_CLI_PROFILE_TRANSLATOR",
    "desktop_wersja_minimalna": "DESKTOP_VERSION_MINIMUM",
    "dziennik_json": "LOG_JSON",
    "home_klient": "HOME_CLIENT",
    "home_klucz_file": "HOME_KEY_FILE",
    "home_sekret_wewnetrzny_file": "HOME_SECRET_INTERNAL_FILE",
    "home_url_wewnetrzny": "HOME_URL_INTERNAL",
    "home_wystawca": "HOME_ISSUER",
    "home_zdarzenia_sekret_file": "HOME_EVENTS_SECRET_FILE",
    "incognito_bezczynnosc_min": "INCOGNITO_IDLE_MIN",
    "indexer_gniazdo": "INDEXER_SOCKET",
    "indexer_limit_czasu_s": "INDEXER_LIMIT_TIME_S",
    "kalendarz_default": "CALENDAR_DEFAULT",
    "kalendarz_timezone": "CALENDAR_TIMEZONE",
    "klucz_urzadzenia_waznosc_dni": "KEY_DEVICES_VALIDITY_DAYS",
    "klucze_ostrzegaj": "KEYS_WARN",
    "kod_clone_timeout_s": "CODE_CLONE_TIMEOUT_S",
    "kod_file_preview_kb": "CODE_FILE_PREVIEW_KB",
    "kod_git_email": "CODE_GIT_EMAIL",
    "kod_git_name": "CODE_GIT_NAME",
    "kolejka_priorytety": "QUEUE_PRIORITIES",
    "kolejka_waga_priorytetu_s": "QUEUE_WEIGHT_PRIORITY_S",
    "konto_limit_mb": "ACCOUNT_LIMIT_MB",
    "limit_zadan_adres_min": "LIMIT_TASKS_ADDRESS_MIN",
    "limit_zadan_sesja_min": "LIMIT_TASKS_SESSION_MIN",
    "logi_dir": "LOGS_DIR",
    "logi_mcp_dni": "LOGS_MCP_DAYS",
    "media_wspolbieznosc": "MEDIA_CONCURRENCY",
    "metryki_adres": "METRYKI_ADDRESS",
    "migawki_lokalne_dni": "SNAPSHOTS_LOCAL_DAYS",
    "migawki_sesji": "SNAPSHOTS_SESSION",
    "mowa_gniazdo": "SPEECH_SOCKET",
    "mowa_limit_czasu_s": "SPEECH_LIMIT_TIME_S",
    "narzedzia_cpu_mnoznik": "TOOLS_CPU_MULTIPLIER",
    "narzedzia_izolacja": "TOOLS_ISOLATION",
    "narzedzia_limit_pamieci_mb": "TOOLS_LIMIT_MEMORY_MB",
    "narzedzia_limit_plikow": "TOOLS_LIMIT_FILES",
    "narzedzia_limit_pliku_mb": "TOOLS_LIMIT_FILE_MB",
    "narzedzia_max_plikow_wyniku": "TOOLS_MAX_FILES_RESULT",
    "narzedzia_siec": "TOOLS_NETWORK",
    "petle_produkcyjne": "LOOPS_PRODUCTION",
    "piaskownica_maskuj_sekrety": "SANDBOX_MASK_SECRETS",
    "piaskownica_siec": "SANDBOX_NETWORK",
    "pobieranie_dir": "DOWNLOAD_DIR",
    "pobieranie_z_wydania": "DOWNLOAD_FROM_RELEASES",
    "poczta_attachments_limit_mb": "MAIL_ATTACHMENTS_LIMIT_MB",
    "poczta_config_file": "MAIL_CONFIG_FILE",
    "poczta_timeout_s": "MAIL_TIMEOUT_S",
    "ponowienia_max": "RETRIES_MAX",
    "ponowienie_opoznienie_max_s": "RETRY_DELAY_MAX_S",
    "ponowienie_opoznienie_s": "RETRY_DELAY_S",
    "porzadki_co_s": "CLEANUP_CO_S",
    "porzadki_osierocone_h": "CLEANUP_ORPHANED_H",
    "porzadki_pliki_bez_rozmowy_dni": "CLEANUP_FILES_WITHOUT_CONVERSATIONS_DAYS",
    "porzadki_zdarzenia_dni": "CLEANUP_EVENTS_DAYS",
    "praca_dir": "WORK_DIR",
    "proxy_adresy_wlasne": "PROXY_ADDRESSES_OWN",
    "proxy_porty": "PROXY_PORTS",
    "pula_przejecie_s": "POOL_TAKEOVER_S",
    "pula_robocza": "POOL_WORKING",
    "pulap_przebiegu": "CEILING_RUN",
    "pulpit_confirm_timeout_s": "DESKTOP_CONFIRM_TIMEOUT_S",
    "pulpit_timeout_s": "DESKTOP_TIMEOUT_S",
    "rozszerzenie_wersja_minimalna": "EXTENSION_VERSION_MINIMUM",
    "serwer": "SERVER",
    "sesja_po_kredytach_h": "SESSION_AFTER_CREDITS_H",
    "slady_otlp_adres": "TRACES_OTLP_ADDRESS",
    "slady_probka": "TRACES_SAMPLE",
    "slady_wlaczone": "TRACES_ENABLED",
    "srodowiska_gniazdo": "ENVIRONMENT_SOCKET",
    "strony_karencja_dni": "PAGES_GRACE_DAYS",
    "strony_limity": "PAGES_LIMITS",
    "strumienie_dzierzawa_s": "STREAMS_LEASE_S",
    "strumienie_na_konto": "STREAMS_FOR_ACCOUNT",
    "terminal_bezczynnosc_s": "TERMINAL_IDLE_S",
    "terminal_pamiec": "TERMINAL_MEMORY",
    "terminal_procesy": "TERMINAL_PROCESSES",
    "terminal_terminale": "TERMINAL_TERMINALS",
    "terminal_terminale_pro": "TERMINAL_TERMINALS_PRO",
    "terminal_wznowienie_s": "TERMINAL_RESUME_S",
    "tworczy_rembg_bin": "CREATIVE_REMBG_BIN",
    "tworczy_rembg_fast_model": "CREATIVE_REMBG_FAST_MODEL",
    "tworczy_rembg_model": "CREATIVE_REMBG_MODEL",
    "tworczy_site_max_mb": "CREATIVE_SITE_MAX_MB",
    "tworczy_translate_batch_chars": "CREATIVE_TRANSLATE_BATCH_CHARS",
    "tworczy_translate_timeout_s": "CREATIVE_TRANSLATE_TIMEOUT_S",
    "uzytkownicy_dir": "USERS_DIR",
    "wersje_dir": "VERSIONS_DIR",
    "worker_wymaga_programow": "WORKER_REQUIRES_PROGRAMS",
}


class Settings(BaseSettings):
    """Ustawienia wspólne dla API i procesu roboczego."""

    model_config = SettingsConfigDict(
        alias_generator=env_name_for("DANACO_NEXUS_1_", ENV_SUFFIXES), populate_by_name=True, extra="ignore"
    )

    database_url: str = "postgresql+asyncpg://nexus@127.0.0.1:5433/nexus"
    data_dir: Path = Path("dane/app")
    static_dir: Path = Path("apps/nexus-web/dist")
    # Dzienniki API, procesu roboczego i serwera MCP; bez DANACO_NEXUS_1_LOGS_DIR — ``<data_dir>/logs``.
    logi_dir: Path = Field(default_factory=lambda pola: pola["data_dir"] / "logs")

    # Bez DANACO_NEXUS_1_CLAUDE_BIN: polecenie ``claude`` z PATH (na serwerze
    # <usługi>/code-cli/bin/claude = wersja produkcji). Usługi Nexusa ustawiają pełną ścieżkę
    # ``bin/claude-<etap>`` magazynu Code CLI.
    claude_bin: str = "claude"
    # Gniazdo brokera Code CLI (jednostka danaco-nexus-code-cli), przez które pomocnicze funkcje modelu
    # (szybkie pytanie, tłumacz, kontrola kont) uruchamiają profile ``nexus/*`` launchera.
    code_cli_socket: Path = host_dir("DANACO_NEXUS_1_RUNTIME_DIR") / "code-cli.sock"
    # Gniazdo strumienia agenta (jednostka danaco-nexus-agent-cli): agent idzie przez launcher
    # (profil nexus/agent) i bramę API, bez bwrap i tokenów kont Nexusa. Puste — dawna ścieżka (testy).
    agent_cli_socket: Path | None = None
    code_cli_miejsce_szybkie_pytanie: str = "nexus/quick-question"
    code_cli_miejsce_tlumacz: str = "nexus/translator"
    code_cli_miejsce_kontrola_kont: str = "nexus/account-checks"
    claude_profile_dir: Path = Path("dane/claude-profil")
    # Model główny; musi być na liście availableModels w tools/nexus/agent-config (inaczej CLI po cichu
    # bierze domyślny).
    claude_model: str = "claude-opus-5-5"
    claude_fallback_model: str = "claude-sonnet-5"
    claude_effort: str = ""
    claude_voice_effort: str = "low"
    # Effort według trybu rozmowy (pary „tryb=poziom” po przecinku). DANACO_NEXUS_1_CLAUDE_EFFORT, gdy
    # ustawione, obowiązuje we wszystkich trybach; rozmowa głosowa bierze claude_voice_effort.
    claude_effort_tryby: str = "chat=high,research=xhigh,code=xhigh,strona=high"
    # Najwięcej kroków agenta w jednym zadaniu (--max-turns); 0 = bez limitu po stronie CLI.
    # Zadanie i tak kończą wcześniej kredyty, pułap planu albo bezczynność (strażnik przebiegu).
    claude_max_turns: int = 1000
    # Konfiguracja CLI agenta z wydania (tools/nexus/agent-config): pliki --settings i zmienne procesu według
    # profilu (czat, kod). Bez wartości — katalog tools/nexus/agent-config obok kodu, z którego działa proces.
    claude_konfiguracja_dir: Path | None = None
    # Trwałe zasady serwera i instrukcja właściciela dla modelu Nexusa w jednym pliku: sekcje `nexus`
    # z serwer.md i treść CLAUDE-nexus.md z katalogu DANACO_NEXUS_1_RULES_DIR (odpowiednik
    # CLAUDE.md, edytuje właściciel). Plik składa środowisko; runner dołącza go do
    # instrukcji systemowej każdego przebiegu i podagenta (nad granicą cache).
    claude_zasady_serwera: Path = host_dir("DANACO_NEXUS_1_RULES_DIR") / "nexus.md"
    max_output_tokens: int = 0
    max_tool_output_tokens: int = 60000
    # Doba na jedno zadanie: debugowanie i pisanie dużego kodu trwają nieraz kilkanaście godzin.
    # Wcześniej kończą je kredyty klienta, bezczynność agenta albo usunięcie rozmowy.
    run_timeout_minutes: int = 24 * 60
    # Przebieg bez żadnego zdarzenia CLI (odpowiedzi modelu, narzędzia) przez tyle sekund
    # jest kończony — np. agent zostawił w tle serwer podglądu i już nic nie robi.
    run_idle_s: int = 6 * 3600
    # Co ile sekund strażnik przebiegu sprawdza saldo kredytów i bezczynność agenta.
    run_check_s: float = 30.0
    # Tyle godzin rozmowa zatrzymana z braku kredytów czeka na doładowanie z pełnym
    # kontekstem; potem zapis sesji CLI jest kasowany (rozmowa i jej pliki zostają).
    sesja_po_kredytach_h: int = 24
    # Rozmowa incognito bez wiadomości i bez trwającego zadania przez tyle minut znika razem
    # z plikami i zapisem sesji CLI (DANACO_NEXUS_1_INCOGNITO_IDLE_MIN, nexus.incognito).
    incognito_bezczynnosc_min: int = 120
    # Ile razy przebieg przerwany restartem procesu roboczego (wydanie, awaria) wraca do
    # kolejki i kontynuuje tę samą sesję CLI; granica chroni przed pętlą awarii.
    run_resume_max: int = 10
    # Priorytet przebiegu według trybu rozmowy (pary „tryb=liczba”; „glos” dla rozmowy głosowej).
    # Większa liczba jest podejmowana wcześniej; każdy punkt skraca „wirtualny wiek” zadania
    # o kolejka_waga_priorytetu_s sekund, więc zadanie o niskim priorytecie nie czeka w nieskończoność.
    kolejka_priorytety: str = "glos=20,chat=10,code=5,strona=5,research=0"
    kolejka_waga_priorytetu_s: float = 30.0
    # Błąd przejściowy (przeciążenie usługi, sieć, start CLI) wraca do kolejki najwyżej tyle razy,
    # z opóźnieniem podwajanym od ponowienie_opoznienie_s do ponowienie_opoznienie_max_s;
    # po wyczerpaniu przebieg trafia do kolejki zadań martwych (runs.martwe_at).
    ponowienia_max: int = 3
    ponowienie_opoznienie_s: int = 30
    ponowienie_opoznienie_max_s: int = 900
    # Proces porządków (nexus.process_cleanup): odstęp między przebiegami, wiek zdarzeń przebiegów
    # (po nim zostają tylko zdarzenia kluczowe) i wiek pliku w magazynie bez rekordu w bazie, od którego
    # jest uznany za osierocony. Katalogi robocze znikają po czasie zadania najdłuższego trybu i godzinie.
    porzadki_co_s: int = 3600
    porzadki_zdarzenia_dni: int = 30
    porzadki_osierocone_h: int = 24
    porzadki_pliki_bez_rozmowy_dni: int = 90
    # Otwarte strumienie zdarzeń (SSE) jednego konta naraz, wspólnie dla wszystkich replik API;
    # 0 = bez limitu. Miejsce wraca samo po strumienie_dzierzawa_s bez odnowienia.
    strumienie_na_konto: int = 16
    strumienie_dzierzawa_s: int = 45
    # Klucze urządzeń: ważność nowego klucza w dniach (0 = bez terminu, tylko dla własnej instalacji);
    # klucze sprzed wprowadzenia terminów dostały w migracji 180 dni od jej wykonania.
    klucz_urzadzenia_waznosc_dni: int = 180
    # Tryb ostrzegawczy klucza istniejącego przed wprowadzeniem terminu i zakresu
    # (``device_tokens.tryb_ostrzegawczy``):
    # wygaśnięcie i wyjście poza zakres kończą się wpisem ``klucz_ostrzezenie`` w audycie, nie odrzuceniem. Po
    # sprawdzeniu w audycie, że klienci mają ważne klucze, ustaw 0 (egzekwowanie); nowe klucze zawsze
    # podlegają regułom.
    klucze_ostrzegaj: bool = True
    # Ograniczenie częstości żądań API (Valkey, okno 60 s): osobny licznik na poświadczenie
    # (ciasteczko sesji albo klucz urządzenia) i na adres klienta; 0 = bez limitu. Adres ma pułap
    # wyższy, bo za jednym adresem (sieć firmowa) pracuje wiele osób.
    limit_zadan_sesja_min: int = 600
    limit_zadan_adres_min: int = 3000
    # Programy zewnętrzne uruchamiane przez narzędzia (``ToolContext.run_command``) dostają limity
    # ``prlimit``: pamięć wirtualna w MiB (0 = bez limitu; modele ładowane przez mmap potrzebują dużej
    # przestrzeni adresowej, więc limit ustawia się świadomie), największy zapisywany plik w MiB,
    # liczba otwartych plików i czas procesora jako wielokrotność limitu czasu wywołania (programy
    # wielowątkowe liczą czas wszystkich wątków). Liczbę zadań ogranicza ``TasksMax`` jednostki.
    narzedzia_limit_pamieci_mb: int = 0
    narzedzia_limit_pliku_mb: int = 8192
    narzedzia_limit_plikow: int = 4096
    narzedzia_cpu_mnoznik: int = 8
    # Izolacja plikowa narzędzi (domyślnie włączona): program zewnętrzny widzi w
    # piaskownicy
    # bwrap tylko łańcuch programów (tylko do odczytu), pliki wskazane w argumentach i katalog roboczy
    # przebiegu.
    # ``wlaczona`` wymaga bwrap — bez niego narzędzie nie jest uruchamiane i kończy się czytelnym błędem
    # (kontrola
    # „izolacja narzędzi” w ``nexus-cli doctor`` pokazuje ten stan); ``wylaczona`` to świadoma zmiana, nie
    # awaria.
    narzedzia_izolacja: Literal["wlaczona", "wylaczona"] = "wlaczona"
    # Czy program w piaskownicy narzędzi widzi sieć hosta (większość narzędzi jej nie potrzebuje).
    narzedzia_siec: bool = False
    # Pula procesów roboczych (DANACO_NEXUS_1_POOL_WORKING): rozmowa zapamiętuje pulę, na której leży zapis
    # jej sesji CLI, i wraca do niej. Pusta pula obsługuje każdą rozmowę. Zadanie oczekujące dłużej
    # niż pula_przejecie_s może przejąć każda pula — sesję odtwarza wtedy migawka z magazynu.
    pula_robocza: str = ""
    pula_przejecie_s: int = 180
    # Migawki zapisów sesji CLI w magazynie plików (nexus.snapshots_session): po przebiegu zapis idzie
    # do magazynu, a gdy zapisu brak na dysku procesu, odtwarza go z magazynu. Domyślnie włączone, gdy
    # skonfigurowano magazyn S3 (wspólny dla procesów roboczych); przy magazynie dyskowym domyślnie
    # wyłączone. ``DANACO_NEXUS_1_SNAPSHOTS_SESSION=0`` wyłącza je także przy S3. Migawki znikają razem z
    # rozmową,
    # z danymi konta i z danymi funkcji płatnych ponad plan (``nexus.deletion_accounts``).
    migawki_sesji: bool | None = None
    migawki_lokalne_dni: int = 30
    # Pułap kredytów jednego zadania, niezależny od salda: pary „klucz=kredyty” po przecinku.
    # „osobisty” to podstawa mnożona przez krotność pracy agenta z planu Home
    # (``nexus_krotnosc_agenta``); kod planu bez krotności (np. „bez_limitu”), „probny”
    # (konto bez opłaconego planu) i „*” dla pozostałych. Pusto albo 0 = bez pułapu.
    pulap_przebiegu: str = ""
    tool_timeout_minutes: int = 90
    mcp_startup_timeout_s: int = 60

    # Przebiegi naraz na całą instalację. Plany dają 4–8 zadań naraz każdemu kontu, a przebieg
    # agenta to głównie czekanie na model, więc 4 miejsca blokowały już dwóch użytkowników.
    worker_concurrency: int = 24
    # Zadania modułów twórczych naraz w procesie media (obróbka obrazów liczy na procesorze minutami).
    media_wspolbieznosc: int = 8
    tool_threads: int = 8
    upload_limit_mb: int = 2048
    # Magazyn plików: „disk” (katalog files_dir) albo „s3” (kubełek zgodny z S3). Klucze obiektów
    # to ścieżki z bazy, więc przełączenie nie zmienia rekordów; pliki z dysku przenosi
    # ``nexus-cli migracja-plikow``. Poświadczenia (``ACCESS_KEY_ID=``, ``SECRET_ACCESS_KEY=``)
    # leżą w pliku sekretów 0600, nigdy w zmiennej środowiska.
    storage_backend: Literal["disk", "s3"] = "disk"
    s3_endpoint_url: str = ""
    s3_bucket: str = ""
    s3_region: str = "us-east-1"
    s3_prefix: str = ""
    s3_path_style: bool = True
    s3_credentials_file: Path | None = None
    s3_connect_timeout_s: int = 10
    s3_read_timeout_s: int = 120
    # Pętle procesu roboczego, które zmieniają wspólne dane (ponawianie zdarzeń Stripe,
    # wycofywanie publikacji), działają wyłącznie tam, gdzie DANACO_NEXUS_1_LOOPS_PRODUCTION=1 — czyli
    # w produkcja.env. Przedsionek dzieli z produkcją bazę, więc bez tego ta sama praca szłaby
    # dwa razy, z dwóch wersji kodu. Domyślnie wyłączone: brak wpisu to brak pętli.
    petle_produkcyjne: bool = False
    # Serwer, którego plik wartości (``platforma/kontrole/wartosci-<serwer>.env`` repozytorium
    # głównego) czytają kontrole — ta sama nazwa co DANACO_NEXUS_1_SERVER w ``deploy/instalacja.sh``.
    serwer: str = ""
    # Ile dni zostają dzienniki serwera MCP narzędzi (pliki dobowe ``mcp-RRRR-MM-DD.log``);
    # okres przechowywania dzienników aplikacji rozstrzyga właściciel (propozycja: 30 dni jak serwer Caddy).
    logi_mcp_dni: int = 30
    # --- obserwowalność ---
    # Dzienniki w JSON (nexus.logging_setup); 0 wraca do formatu tekstowego.
    dziennik_json: bool = True
    # Punkt /metrics procesu na porcie wewnętrznym (nexus.metrics); port 0 = wyłączony.
    metryki_adres: str = "127.0.0.1"
    metryki_port: int = 0
    # Ślady OpenTelemetry (nexus.slady): eksport OTLP/HTTP tylko po ustawieniu adresu kolektora.
    slady_wlaczone: bool = True
    slady_otlp_adres: str = ""
    slady_probka: float = 1.0
    # Progi alarmów (nexus.alerts): głębokość i wiek kolejki, udział przebiegów z błędem w ostatniej
    # godzinie oraz wykorzystanie okna limitu konta Claude.
    alarm_kolejka_glebokosc: int = 20
    alarm_kolejka_wiek_s: int = 300
    alarm_udzial_bledow: float = 0.3
    alarm_limit_konta: float = 0.9

    redis_url: str = ""
    qdrant_url: str = "http://127.0.0.1:6335"
    qdrant_collection: str = "nexus_documents"
    # Plik z kluczem API Qdranta (sam klucz, prawa 600); brak = połączenie bez klucza.
    # Qdrant dostaje ten sam klucz w zmiennej QDRANT__SERVICE__API_KEY swojej jednostki.
    qdrant_api_key_file: Path | None = None

    @field_validator("qdrant_api_key_file", "s3_credentials_file", mode="before")
    @classmethod
    def _pusta_sciezka_to_brak(cls, wartosc: object) -> object:
        """Pusta zmienna znaczy „bez klucza”, a nie ścieżkę ``Path("")``, czyli katalog bieżący."""
        return None if wartosc in ("", None) else wartosc

    @model_validator(mode="after")
    def _magazyn_s3_ma_przedrostek(self) -> Self:
        """Porządki kasują osierocone obiekty; bez przedrostka objęłyby cały kubełek, także cudze obiekty."""
        if self.storage_backend == "s3" and not self.s3_prefix.strip().strip("/"):
            raise ValueError("DANACO_NEXUS_1_S3_PREFIX: magazyn S3 wymaga niepustego przedrostka kluczy")
        return self

    @model_validator(mode="after")
    def _migawki_sesji_domyslnie_przy_s3(self) -> Self:
        """Migawki sesji CLI są domyślnie włączone przy magazynie S3."""
        if self.migawki_sesji is None:
            self.migawki_sesji = self.storage_backend == "s3"
        return self

    @property
    def qdrant_api_key(self) -> str:
        """Klucz API Qdranta z pliku ``qdrant_api_key_file`` (pusty = połączenie bez klucza)."""
        if self.qdrant_api_key_file is None:
            return ""
        try:
            return self.qdrant_api_key_file.read_text(encoding="utf-8").strip()
        except OSError as blad:
            logger.warning(
                "Nie można odczytać klucza API Qdranta z pliku %s: %s", self.qdrant_api_key_file, blad
            )
            return ""

    embedding_model: str = "sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2"
    tika_url: str = ""
    tika_app_jar: Path = sciezka_programu("tika", "tika-app-4.0.0.jar")
    java_bin: str = str(sciezka_programu("java", "bin", "java"))
    languagetool_url: str = "http://127.0.0.1:8010"
    chmura_url: str = "http://127.0.0.1:8940"
    chmura_public_url: str = ""
    chmura_user: str = "admin"
    chmura_token_file: Path = Path("dane/app/chmura-token")
    chmura_occ: Path = dowiazanie_produkcji() / "deploy/chmura/occ.sh"
    # Gniazdo brokera occ etapu (jednostka danaco-nexus-occ-<etap>); puste — occ.sh wprost.
    chmura_occ_socket: Path | None = None
    realesrgan_dir: Path = sciezka_programu("realesrgan")
    voice_stt_model_dir: Path = host_dir("DANACO_NEXUS_1_PROGRAMS_DIR") / "models/whisper-large-v3-turbo"
    voice_tts_dir: Path = host_dir("DANACO_NEXUS_1_PROGRAMS_DIR") / "models/piper"
    voice_default: str = ""
    voice_google_key_file: Path = Field(default_factory=_w_sekretach("google-api-key"))
    voice_threads: int = 16
    voice_warm_up: bool = True
    # Pule połączeń PostgreSQL (nexus.pool_connections): proces API i roboczy, procesy pomocnicze (media,
    # powiadomienia, porządki) oraz serwer MCP każdego przebiegu; liczby replik służą do wyliczenia sumy
    # (`nexus-cli baza-polaczenia`) i muszą odpowiadać wdrożeniu.
    baza_pula: int = 10
    baza_nadmiar: int = 5
    baza_pula_pomocnicza: int = 2
    baza_nadmiar_pomocnicza: int = 1
    baza_pula_mcp: int = 1
    baza_nadmiar_mcp: int = 1
    baza_repliki_api: int = 1
    baza_procesy_robocze: int = 1
    # Procesy wydzielone z API (gniazda uniksowe): mowa (STT i TTS) i indeksowanie bazy wiedzy (osadzenia,
    # Qdrant). Puste gniazdo = praca w procesie, który jej potrzebuje; ustawione = klient łączy się z
    # procesem nexus.process_speech albo nexus.process_indexing, który nasłuchuje na tym gnieździe.
    mowa_gniazdo: str = ""
    mowa_limit_czasu_s: float = 180.0
    indexer_gniazdo: str = ""
    indexer_limit_czasu_s: float = 300.0
    whisper_python: str = str(sciezka_programu("mowa", "bin", "python"))
    whisper_model_dir: Path = host_dir("DANACO_NEXUS_1_PROGRAMS_DIR") / "models/mowa"

    session_days: int = 30
    cookie_secure: bool = True
    cookie_domain: str = ""
    # Nazwa ciasteczka sesji aplikacji. Przedsionek dzieli z produkcją bazę sesji, więc pod tą
    # samą nazwą uznałby ciasteczko produkcji (domena nadrzędna) za własne — ma więc własną
    # nazwę i ciasteczko tylko dla swojego hosta (pusta DANACO_NEXUS_1_COOKIE_DOMAIN).
    cookie_name: str = "nexus_session"

    @field_validator("cookie_name")
    @classmethod
    def _nazwa_ciasteczka(cls, wartosc: str) -> str:
        """Pusta nazwa to nazwa domyślna; znaki spoza nazwy ciasteczka zatrzymują start usługi."""
        nazwa = wartosc.strip() or "nexus_session"
        if not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", nazwa):
            raise ValueError(f"DANACO_NEXUS_1_COOKIE_NAME: niedozwolona nazwa ciasteczka {nazwa!r}")
        return nazwa

    public_url: str = ""
    # --- konta Nexus Home (nexus/home) ---
    # Adres Home dla przeglądarki (logowanie, panel konta) i dla zaplecza (pusty — ten sam), wystawca
    # tokenów (pusty — adres Home), identyfikator klienta OIDC i plik z kluczem aplikacji (0600).
    home_url: str = ""
    home_url_wewnetrzny: str = ""
    home_wystawca: str = ""
    home_klient: str = "nexus-web"
    home_klucz_file: Path = Field(default_factory=_w_sekretach("home-app-key"))
    # Sekret, którym Home wywołuje wewnętrzne punkty rodzin i organizacji (``/api/wewnetrzne``); bez pliku
    # albo z pustym plikiem każde takie wywołanie dostaje 401 (``sekret_niezgodny``).
    home_sekret_wewnetrzny_file: Path = Field(default_factory=_w_sekretach("home-sekret-wewnetrzny"))
    # Sekret zdarzeń konta z Home (``POST /api/wewnetrzne/zdarzenia-konta``, nagłówek ``X-Nexus-Sekret``):
    # osobny na aplikację, nie wspólny z punktami rodzin i organizacji; bez pliku albo z pustym plikiem
    # zdarzenie dostaje 401.
    home_zdarzenia_sekret_file: Path = Field(default_factory=_w_sekretach("home-zdarzenia-sekret"))
    # Konto Home właściciela instalacji: loguje się do przestrzeni administratora (``ADMIN_OWNER``).
    admin_sub: str = ""

    @field_validator("admin_sub")
    @classmethod
    def _konto_administratora(cls, wartosc: str) -> str:
        """Identyfikator konta Home to UUID; literówka zatrzymuje start zamiast odciąć administratora."""
        if wartosc.strip():
            import uuid

            return str(uuid.UUID(wartosc.strip()))
        return ""

    @property
    def home_adres_wewnetrzny(self) -> str:
        return (self.home_url_wewnetrzny or self.home_url).rstrip("/")

    @property
    def home_wystawca_tokenow(self) -> str:
        return (self.home_wystawca or self.home_url).rstrip("/")

    # --- moduł research ---
    # Pobieranie stron (web_fetch_page, zapis strony w bazie wiedzy): limity i czas oczekiwania.
    research_page_max_mb: int = 8
    research_page_max_chars: int = 200_000
    research_fetch_timeout_s: int = 30
    # Adres kontaktowy dla OpenAlex/Crossref („polite pool”, szybsza obsługa); pusty = brak.
    research_contact_email: str = ""
    # Własna instancja SearXNG (np. http://127.0.0.1:8888) dla web_search; pusty = DuckDuckGo.
    research_searxng_url: str = ""
    # Opcjonalny klucz API Semantic Scholar (wyższy limit zapytań); zapisuje go
    # deploy/zapisz-klucz-semantic-scholar.sh. Brak pliku = zapytania bez klucza.
    research_semantic_scholar_key_file: Path = Field(default_factory=_w_sekretach("semantic-scholar-key"))
    # --- moduł biuro ---
    # Poczta: plik z loginem, hasłem i serwerami (deploy/zapisz-poczte.sh; ścieżka względna = w data_dir).
    poczta_config_file: Path = Path("poczta.json")
    # Zapasowa przestrzeń konta, gdy Nexus Home nie podaje przestrzeni planu (ta ma pierwszeństwo).
    konto_limit_mb: int = 1024
    poczta_timeout_s: int = 30
    poczta_attachments_limit_mb: int = 25
    # Kalendarz (CalDAV Nextcloud, konto chmura_user): kalendarz domyślny i strefa czasowa.
    kalendarz_default: str = "personal"
    kalendarz_timezone: str = "Europe/Warsaw"
    # --- moduł pulpit ---
    # Limit czasu narzędzi pc_* (odpowiedź komputera) i dodatkowy czas na zgodę użytkownika
    # przy poleceniach PowerShell zmieniających system.
    pulpit_timeout_s: int = 90
    pulpit_confirm_timeout_s: int = 300

    # --- katalogi danych ---
    # Dane kont i katalogi robocze poza data_dir (układ serwera produkcyjnego). Puste = files, kod,
    # strony, work, agent, cache i pobieranie w data_dir, konta poczty i chmury klientów obok
    # plików z kluczami. Podkatalogi: kont — pliki/, kod/, strony/, poczta-konta/, chmura-konta/;
    # pracy — work/, agent/.
    uzytkownicy_dir: Path | None = None
    praca_dir: Path | None = None
    # DANACO_NEXUS_1_CACHE_DIR: nazwę cache_dir nosi katalog wynikowy niżej. Alias równy nazwie pola
    # jest pełną nazwą zmiennej — przedrostek NEXUS_ nie jest do niego doklejany.
    nexus_cache_dir: Path | None = Field(None, validation_alias="DANACO_NEXUS_1_CACHE_DIR")
    pobieranie_dir: Path | None = None
    # /pobierz z klientów zbudowanych w wersji (<wersja>/pobieranie z MANIFEST.json) zamiast
    # z pobieranie_dir. Wyłączone do akceptacji nowych paczek (wersja i kanał rozszerzenia).
    pobieranie_z_wydania: bool = False
    # Odciski certyfikatów podpisu aplikacji Android dla /.well-known/assetlinks.json: {pakiet: [odciski]}.
    # Puste = assetlinks.json w katalogu konfiguracji etapu.
    assetlinks_plik: Path | None = None

    @field_validator(
        "uzytkownicy_dir",
        "praca_dir",
        "nexus_cache_dir",
        "pobieranie_dir",
        "aktualizacje_desktop_dir",
        "assetlinks_plik",
        mode="before",
    )
    @classmethod
    def _pusty_katalog_to_brak(cls, wartosc: object) -> object:
        """Pusta zmienna znaczy „jak dotąd, w data_dir”, a nie katalog bieżący (``Path("")``)."""
        return None if wartosc in ("", None) else wartosc

    @property
    def files_dir(self) -> Path:
        """Katalog przechowywanych plików."""
        if self.uzytkownicy_dir is not None:
            return self.uzytkownicy_dir / "pliki"
        return self.data_dir / "files"

    @property
    def cache_dir(self) -> Path:
        """Katalog pamięci podręcznej modeli (osadzenia, konwersje)."""
        return self.nexus_cache_dir or self.data_dir / "cache"

    @property
    def work_dir(self) -> Path:
        """Katalog roboczy narzędzi (pliki tymczasowe zadań)."""
        return (self.praca_dir or self.data_dir) / "work"

    @property
    def agent_dir(self) -> Path:
        """Katalog bieżący procesu agenta w rozmowie bez przestrzeni projektu."""
        return (self.praca_dir or self.data_dir) / "agent"

    @property
    def strony_dir(self) -> Path:
        """Katalog stron Twórcy stron."""
        return (self.uzytkownicy_dir or self.data_dir) / "strony"

    @property
    def poczta_konta_dir(self) -> Path:
        """Pliki skrzynek kont klientów (``<konto>.json``); właściciel ma ``poczta_config_file``."""
        if self.uzytkownicy_dir is not None:
            return self.uzytkownicy_dir / "poczta-konta"
        return (self.data_dir / self.poczta_config_file).parent / "poczta"

    @property
    def chmura_konta_dir(self) -> Path:
        """Hasła kont Nextcloud klientów i znaczniki ich ustawień."""
        if self.uzytkownicy_dir is not None:
            return self.uzytkownicy_dir / "chmura-konta"
        return self.chmura_token_file.parent / "chmura-konta"

    # --- moduł agenci ---
    claude_subagents: bool = True
    # Piaskownica procesu CLI (bwrap): agent widzi wyłącznie przestrzeń użytkownika,
    # nie kod Nexusa ani cudze projekty na serwerze. Wyłączać tylko do diagnostyki.
    agent_piaskownica: bool = True
    # Pliki z sekretami w łańcuchu narzędzi (.env wydań wzorcowych, gh.env, dane logowania do
    # rejestrów) zasłonięte w piaskownicy pustym plikiem. Wyłączać tylko, gdy maskowanie zabrało
    # programowi potrzebny plik — do czasu poprawki wzorców (nexus/agent/sandbox.py).
    piaskownica_maskuj_sekrety: bool = True
    # Sieć piaskownicy procesu CLI i terminala modułu Kod: „proxy” — bez sieci hosta,
    # internet wyłącznie przez proxy sieci; „host” — sieć hosta (--share-net), tylko jako
    # wyjście awaryjne. Każda inna wartość działa jak „proxy”.
    # run_program zawsze idzie przez proxy.
    piaskownica_siec: str = "proxy"
    # Reguły proxy sieci piaskownicy: porty, na które łączy (po przecinku; pusto = żaden),
    # i adresy albo sieci samego serwera, do których nie łączy — obok adresów jego interfejsów.
    proxy_porty: str = "80,443"
    proxy_adresy_wlasne: str = ""
    # Pule maszyn wirtualnych (W1, P9): gniazdo brokera danaco-vm-broker, z którym
    # łączy się narzędzie ``srodowisko`` (serwer MCP poza piaskownicą). Pusty = narzędzie wyłączone.
    srodowiska_gniazdo: str = str(host_dir("DANACO_NEXUS_1_RUNTIME_DIR") / "environments-broker.sock")
    claude_web_tools: bool = True
    claude_subagent_model: str = ""
    agenci_max_podagentow: int = 15
    run_timeout_research_minutes: int = 360
    worker_stop_grace_s: int = 90
    # Najwięcej plików wynikowych jednego wywołania narzędzia (0 = bez limitu).
    narzedzia_max_plikow_wyniku: int = 200
    # Proces roboczy nie startuje, gdy program wołany przez narzędzia agenta jest poza ścieżką usługi
    # (ta sama kontrola co „programy narzędzi” w ``nexus-cli doctor``); wyłączone = tylko błąd w dzienniku.
    worker_wymaga_programow: bool = True
    kod_git_name: str = "Danaco Nexus"
    kod_git_email: str = "nexus@danaco-nexus.pl"
    kod_clone_timeout_s: int = 600
    kod_file_preview_kb: int = 1024
    # Terminal powłoki (nexus/api/modules/terminal.py, WebSocket + PTY w piaskownicy): bezczynność
    # w sekundach (brak wejścia), liczba terminali na konto (od planu Professional – osobny limit),
    # czas życia powłoki po zerwaniu połączenia oraz limity zasobów zakresu systemd
    # (`systemd-run --user --scope`).
    terminal_bezczynnosc_s: int = 900
    terminal_terminale: int = 2
    terminal_terminale_pro: int = 4
    terminal_wznowienie_s: int = 60
    terminal_pamiec: str = "2G"
    terminal_cpu: str = "100%"
    terminal_procesy: int = 256

    @property
    def kod_dir(self) -> Path:
        """Katalog przestrzeni projektów modułu Kod."""
        return (self.uzytkownicy_dir or self.data_dir) / "kod"

    # --- moduł start ---
    # Powiadomienia Web Push: klucz VAPID (PEM, plik 600) tworzony przy pierwszym starcie API.
    push_enabled: bool = True
    push_vapid_file: Path | None = None
    push_contact: str = ""
    # Kto może osadzać kompaktowy panel (/?widok=panel) w ramce: strony (panel wstrzykiwany przez
    # rozszerzenie), strony rozszerzeń i Nexus Desktop. „*” nie obejmuje schematów innych niż http(s).
    panel_frame_ancestors: str = "* chrome-extension: moz-extension: safari-web-extension: file:"

    @property
    def vapid_file(self) -> Path:
        """Plik klucza prywatnego VAPID (domyślnie ``<data_dir>/vapid``)."""
        return self.push_vapid_file or self.data_dir / "vapid"

    @property
    def downloads_dir(self) -> Path:
        """Katalog instalatorów udostępnianych pod ``/pobierz/<plik>``."""
        return self.pobieranie_dir or self.data_dir / "pobieranie"

    # --- moduł tworczy ---
    # Strony WWW (Twórca stron): limit rozmiaru jednej strony.
    tworczy_site_max_mb: int = 200
    # Ile stron konto może mieć opublikowanych naraz według planu (``platnosci.publikacja``):
    # pary „klucz=liczba” po przecinku — kod planu z katalogu, „probny” (konto bez opłaconego
    # planu; bez wpisu 0) i „*” dla planów bez własnego wpisu
    # (bez wpisu 0). Pusto = kontrola wyłączona, publikacja bez limitu, jak dotąd (decyzja właściciela).
    strony_limity: str = ""
    # Po ilu dniach od wykrycia publikacja ponad limit planu (plan wygasł albo zmienił się na
    # niższy) jest wycofywana; do tego czasu moduł Strony podaje datę wycofania.
    strony_karencja_dni: int = 14
    # Usuwanie tła obrazów: uruchamiacz rembg i model (pusty = domyślny model rembg).
    tworczy_rembg_bin: str = str(host_dir("DANACO_NEXUS_1_PROGRAMS_DIR") / "bin/rembg")
    tworczy_rembg_model: str = ""
    tworczy_rembg_fast_model: str = "isnet-general-use"
    # Tłumacz (Claude Code CLI): limit czasu partii, gdy miejsce go nie ustawia, i rozmiar partii w znakach.
    tworczy_translate_timeout_s: int = 300
    tworczy_translate_batch_chars: int = 6000
    # --- moduł rozszerzenie ---
    # Najstarsze wersje klientów zgodne z serwerem (zwracane klientom: nexus.clients). Wartości odpowiadają
    # wersjom z manifestów i plików budowy; podnosi się je przy zmianie niezgodnej wstecz.
    rozszerzenie_wersja_minimalna: str = "1.0.0"
    desktop_wersja_minimalna: str = "1.0.0"
    android_wersja_minimalna: str = "1.0.0"
    # Aktualizacje Nexus Desktop (electron-updater, dostawca „generic”): katalog z latest.yml i instalatorami
    # (nexus.api.modules.updates); puste = <data_dir>/aktualizacje/desktop.
    aktualizacje_desktop_dir: Path | None = None

    @property
    def aktualizacje_dir(self) -> Path:
        """Katalog plików kanału aktualizacji Nexus Desktop."""
        return self.aktualizacje_desktop_dir or self.data_dir / "aktualizacje" / "desktop"

    # --- wydania ---
    # Magazyn wersji aplikacji (``releases/nexus``, dawniej ``nexus/wersje``) — ten sam, którego
    # skrypty wydań używają według repozytorium/wydania/nexus.conf. Pusty = wersje liczone
    # w katalogu wydania/ repozytorium (próby lokalne).
    wersje_dir: str = str(magazyn_wersji_produkcji())


@lru_cache
def get_settings() -> Settings:
    """Zwraca konfigurację (jednokrotnie odczytaną)."""
    return Settings()


# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
