# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_checks_staging.py
# Responsibility:   Implements test_checks_staging.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kontrola „ścieżki etapu”: przedsionek widzi produkcję wyłącznie przez gniazda bazy i Valkey."""

from __future__ import annotations

from pathlib import Path

from nexus.checks import staging as stage_isolation
from nexus.config import Settings

APLIKACJA = "/opt/test-project/nexus"
PRODUKCJA = f"{APLIKACJA}/produkcja"
PRZEDSIONEK = f"{APLIKACJA}/przedsionek"

#: Zmienne przedsionka po oddzieleniu od produkcji: produkcja tylko w gniazdach dane/run.
POPRAWNE = {
    "DANACO_NEXUS_1_DATABASE_URL": f"postgresql+asyncpg://danaco-nexus@/nexus_przedsionek?host={PRODUKCJA}/dane/run&port=5433",
    "DANACO_NEXUS_1_REDIS_URL": f"unix://{PRODUKCJA}/dane/run/valkey.sock?db=2",
    "DANACO_NEXUS_1_DATA_DIR": f"{PRZEDSIONEK}/dane",
    "TMPDIR": f"{PRZEDSIONEK}/dane/tmp",
    "XDG_CACHE_HOME": f"{PRZEDSIONEK}/dane/cache",
    "DANACO_NEXUS_1_STATIC_DIR": f"{PRZEDSIONEK}/wersja/frontend/dist",
    "PATH": "/opt/test-programs/bin:/usr/bin:/bin",
}


def _ustawienia(etap: str) -> Settings:
    return Settings(data_dir=Path(f"{APLIKACJA}/{etap}/dane"))


def test_przedsionek_z_samymi_gniazdami_produkcji_przechodzi() -> None:
    wynik = stage_isolation.sprawdz(_ustawienia("przedsionek"), POPRAWNE)
    assert wynik.ok, wynik.detail


def test_przedsionek_z_katalogami_produkcji_nie_przechodzi() -> None:
    """Stan sprzed oddzielenia: TMPDIR, pamięć podręczna i token chmury ze wspólnego nexus.env produkcji."""
    srodowisko = {
        **POPRAWNE,
        "TMPDIR": f"{PRODUKCJA}/dane/tmp",
        "XDG_CACHE_HOME": f"{PRODUKCJA}/dane/cache",
        "DANACO_NEXUS_1_CLOUD_TOKEN_FILE": f"{PRODUKCJA}/konfiguracja/chmura-token",
    }
    wynik = stage_isolation.sprawdz(_ustawienia("przedsionek"), srodowisko)
    assert not wynik.ok
    assert "DANACO_NEXUS_1_CLOUD_TOKEN_FILE, TMPDIR, XDG_CACHE_HOME" in wynik.detail


def test_gniazdo_dozwolone_tylko_w_katalogu_run() -> None:
    """Baza przedsionka nie może wskazywać katalogu danych produkcji poza gniazdami."""
    srodowisko = {**POPRAWNE, "DANACO_NEXUS_1_DATABASE_URL": f"sqlite+aiosqlite:///{PRODUKCJA}/dane/nexus.db"}
    wynik = stage_isolation.sprawdz(_ustawienia("przedsionek"), srodowisko)
    assert not wynik.ok and "DANACO_NEXUS_1_DATABASE_URL" in wynik.detail


def test_produkcja_nie_wskazuje_przedsionka() -> None:
    srodowisko = {"DANACO_NEXUS_1_DATA_DIR": f"{PRODUKCJA}/dane", "TMPDIR": f"{PRODUKCJA}/dane/tmp"}
    assert stage_isolation.sprawdz(_ustawienia("produkcja"), srodowisko).ok
    zle = {**srodowisko, "DANACO_NEXUS_1_CACHE_DIR": f"{PRZEDSIONEK}/dane/cache"}
    wynik = stage_isolation.sprawdz(_ustawienia("produkcja"), zle)
    assert not wynik.ok and "DANACO_NEXUS_1_CACHE_DIR" in wynik.detail


def test_slady_wywolania_z_wersji_produkcji_to_nie_naruszenie() -> None:
    """``nexus-cli.sh --przedsionek doctor`` z wersji produkcji: PWD i SUDO_COMMAND wskazują produkcję."""
    srodowisko = {
        **POPRAWNE,
        "PWD": f"{PRODUKCJA}/biezaca",
        "OLDPWD": f"{PRODUKCJA}/biezaca/deploy",
        "SUDO_COMMAND": f"/usr/bin/env {PRODUKCJA}/biezaca/deploy/nexus-cli.sh --przedsionek doctor",
        "_": f"{PRODUKCJA}/biezaca/.venv/bin/python",
    }
    wynik = stage_isolation.sprawdz(_ustawienia("przedsionek"), srodowisko)
    assert wynik.ok, wynik.detail
    zle = {**srodowisko, "TMPDIR": f"{PRODUKCJA}/dane/tmp"}
    wynik = stage_isolation.sprawdz(_ustawienia("przedsionek"), zle)
    assert not wynik.ok and wynik.detail.endswith("— TMPDIR"), "ślady wywołania nie trafiają do wyniku"


def test_podobna_nazwa_katalogu_to_nie_inny_etap() -> None:
    """``produkcja-archiwum`` to nie ``produkcja``: dopasowanie kończy się na granicy katalogu."""
    srodowisko = {**POPRAWNE, "DANACO_NEXUS_1_ARCHIVE": f"{APLIKACJA}/produkcja-archiwum/x"}
    assert stage_isolation.sprawdz(_ustawienia("przedsionek"), srodowisko).ok


def test_uklad_bez_etapow_nie_dotyczy(tmp_path: Path) -> None:
    wynik = stage_isolation.sprawdz(Settings(data_dir=tmp_path / "dane" / "app"), {"TMPDIR": "/tmp"})
    assert wynik.ok and "nie dotyczy" in wynik.detail

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
