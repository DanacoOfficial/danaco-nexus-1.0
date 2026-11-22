# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Ścieżki instalacji w ustawieniach: domyślnie układ serwera ns341156, nadpisywane zmiennymi.

Konfiguracja etapu nie musi podawać każdej ścieżki: skrypt occ bierze się z wersji stojącej na
produkcji, a pliki kluczy z katalogu sekretów etapu (``/etc/danaco/secrets/danaco-nexus-1.0/nexus/<etap>``,
w poprzednim układzie ``konfiguracja/`` obok danych) — produkcja i przedsionek dostają każdy swoje bez
osobnych wpisów.
"""

from __future__ import annotations

import asyncio
from pathlib import Path

import pytest

# Import przy zbieraniu testów, a nie w teście: `nexus.api.app` przy imporcie zapamiętuje
# ustawienia (`get_settings`), a środowisko testu nie ma atrapy occ z conftest.
from nexus import mcp_server, worker
from nexus.api import app as modul_api
from nexus.config import Settings
from nexus.uklad import dowiazanie_produkcji

#: Skrypt occ chmury zawsze z wersji produkcji (chmura jest jedna); katalog etapu według układu serwera.
OCC_PRODUKCJI = dowiazanie_produkcji() / "deploy/chmura/occ.sh"

#: Zmienne, które przestawiają sprawdzane tu ścieżki (conftest ustawia occ na atrapę).
ZMIENNE = (
    "NEXUS_DATA_DIR",
    "NEXUS_LOGI_DIR",
    "NEXUS_CHMURA_OCC",
    "NEXUS_SEKRETY_DIR",
    "NEXUS_VOICE_GOOGLE_KEY_FILE",
    "NEXUS_RESEARCH_SEMANTIC_SCHOLAR_KEY_FILE",
)


@pytest.fixture
def srodowisko(monkeypatch: pytest.MonkeyPatch) -> pytest.MonkeyPatch:
    """Środowisko bez zmiennych ścieżek, więc ustawienia biorą wartości domyślne."""
    for nazwa in ZMIENNE:
        monkeypatch.delenv(nazwa, raising=False)
    return monkeypatch


def test_bez_zmiennych_sciezki_ukladu_serwera(srodowisko: pytest.MonkeyPatch) -> None:
    ustawienia = Settings()

    assert ustawienia.logi_dir == Path("dane/app/logs") == ustawienia.data_dir / "logs"
    assert ustawienia.chmura_occ == OCC_PRODUKCJI
    assert ustawienia.voice_google_key_file == Path("dane/konfiguracja/google-api-key")
    assert ustawienia.research_semantic_scholar_key_file == Path("dane/konfiguracja/semantic-scholar-key")


SEKRETY_NEXUSA = Path("/etc/danaco/secrets/danaco-nexus-1.0/nexus")
PROJEKT_NEXUSA = Path("/danaco-nexus/danaco-projects/danaco-nexus-1.0")


@pytest.mark.parametrize(
    ("katalog", "dane", "sekrety"),
    [
        # Układ projektu: klucze w katalogu sekretów etapu, nie w config/.
        ("environments/production/nexus", "data", SEKRETY_NEXUSA / "production"),
        ("environments/staging/nexus", "data", SEKRETY_NEXUSA / "staging"),
        # Poprzedni układ: klucze nadal w konfiguracja/ obok dane/.
        ("nexus/produkcja", "dane", PROJEKT_NEXUSA / "nexus/produkcja/konfiguracja"),
        ("nexus/przedsionek", "dane", PROJEKT_NEXUSA / "nexus/przedsionek/konfiguracja"),
    ],
)
def test_klucze_etapu_w_jego_sekretach(
    srodowisko: pytest.MonkeyPatch, katalog: str, dane: str, sekrety: Path
) -> None:
    """Klucze etapu w katalogu sekretów etapu (poprzedni układ: konfiguracja/ obok dane/)."""
    etap = PROJEKT_NEXUSA / katalog
    srodowisko.setenv("NEXUS_DATA_DIR", str(etap / dane))

    ustawienia = Settings()

    assert ustawienia.voice_google_key_file == sekrety / "google-api-key"
    assert ustawienia.research_semantic_scholar_key_file == sekrety / "semantic-scholar-key"
    # Chmura jest jedna — occ zawsze z wersji produkcji.
    assert ustawienia.chmura_occ == OCC_PRODUKCJI


def test_dzienniki_ida_za_katalogiem_danych(srodowisko: pytest.MonkeyPatch, tmp_path: Path) -> None:
    """Przedsionek ma własny NEXUS_DATA_DIR, więc jego dzienniki zostają przy jego danych."""
    assert Settings(data_dir=tmp_path / "dane").logi_dir == tmp_path / "dane" / "logs"

    srodowisko.setenv("NEXUS_DATA_DIR", str(tmp_path / "przedsionek"))
    assert Settings().logi_dir == tmp_path / "przedsionek" / "logs"


def test_zmienne_srodowiska_nadpisuja_sciezki(srodowisko: pytest.MonkeyPatch, tmp_path: Path) -> None:
    konfiguracja = tmp_path / "konfiguracja"
    srodowisko.setenv("NEXUS_DATA_DIR", str(tmp_path / "dane"))
    srodowisko.setenv("NEXUS_LOGI_DIR", str(tmp_path / "logi"))
    srodowisko.setenv("NEXUS_CHMURA_OCC", str(konfiguracja / "occ.sh"))
    srodowisko.setenv("NEXUS_VOICE_GOOGLE_KEY_FILE", str(konfiguracja / "google-api-key"))
    srodowisko.setenv("NEXUS_RESEARCH_SEMANTIC_SCHOLAR_KEY_FILE", str(konfiguracja / "semantic-scholar-key"))

    ustawienia = Settings()

    # Podany katalog dzienników nie zależy od katalogu danych.
    assert ustawienia.data_dir == tmp_path / "dane"
    assert ustawienia.logi_dir == tmp_path / "logi"
    assert ustawienia.chmura_occ == konfiguracja / "occ.sh"
    assert ustawienia.voice_google_key_file == konfiguracja / "google-api-key"
    assert ustawienia.research_semantic_scholar_key_file == konfiguracja / "semantic-scholar-key"


class _Zatrzymaj(Exception):
    """Przerywa start procesu zaraz po ustawieniu dziennika."""


def test_api_proces_roboczy_i_serwer_mcp_pisza_do_katalogu_dziennikow(
    srodowisko: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    """Każdy z trzech procesów bierze katalog z ustawienia ``logi_dir``, a nie z ``data_dir``."""
    logi = tmp_path / "logi"
    ustawienia = Settings(data_dir=tmp_path / "dane", static_dir=tmp_path / "static", logi_dir=logi)
    katalogi: dict[str, Path] = {}

    def zapamietaj(katalog: Path, nazwa: str, *_: object, **__: object) -> None:
        katalogi[nazwa] = katalog
        raise _Zatrzymaj

    for modul in (modul_api, worker, mcp_server):
        srodowisko.setattr(modul, "configure_logging", zapamietaj)
    srodowisko.setattr(worker, "get_settings", lambda: ustawienia)
    srodowisko.setattr(mcp_server, "get_settings", lambda: ustawienia)
    aplikacja = modul_api.create_app(ustawienia)

    async def start_api() -> None:
        async with aplikacja.router.lifespan_context(aplikacja):
            pass

    with pytest.raises(_Zatrzymaj):
        asyncio.run(start_api())
    with pytest.raises(_Zatrzymaj):
        asyncio.run(worker.main())
    with pytest.raises(_Zatrzymaj):
        mcp_server.main()

    assert katalogi == {"api": logi, "worker": logi, "mcp": logi}
