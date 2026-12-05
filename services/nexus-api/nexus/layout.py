# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/layout.py
# Responsibility:   Implements layout.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Układ katalogów etapów Nexusa na serwerze.

Układ projektu: ``<projekt>/environments/<production|staging>/nexus`` z ``app`` (dowiązanie na wersję),
``config/`` i ``data/``, wersje w ``<projekt>/releases/nexus``, repozytorium w ``<projekt>/repository``.
Poprzedni układ ``<projekt>/nexus/<produkcja|przedsionek>`` z ``biezaca``/``wersja``, ``konfiguracja/``
i ``dane/`` oraz ``<projekt>/nexus/wersje`` jest rozpoznawany, dopóki serwer stoi na nim.
Etap wynika z katalogu danych (``DANACO_NEXUS_1_DATA_DIR``). Zmienne ``DANACO_NEXUS_1_PROJECT_DIR``,
``DANACO_NEXUS_1_CONFIGURATION_DIR``, ``DANACO_NEXUS_1_SECRETS_DIR``, ``DANACO_NEXUS_1_PRODUCTION_DIR``,
``DANACO_NEXUS_1_PLATFORMA_DIR``
i ``DANACO_NEXUS_1_VERSIONS_DIR`` nadpisują wartości wyznaczone z układu.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from nexus.host_paths import host_dir

PROJEKT_DIR = Path(os.environ.get("DANACO_NEXUS_1_PROJECT_DIR") or host_dir("DANACO_NEXUS_1_PROJECT_DIR"))
ELEMENT = "nexus"
#: korzeń sekretów Nexusa na serwerze (``<korzeń>/<production|staging>``); ``DANACO_NEXUS_1_SECRETS_DIR`` go
#: zmienia
KORZEN_SEKRETOW = str(host_dir("DANACO_NEXUS_1_SECRETS_DIR") / "nexus")
#: katalog etapu w ``environments/`` → nazwa etapu używana w kontrolach i wykazach
ETAPY_SRODOWISK = {"production": "produkcja", "staging": "przedsionek"}
KATALOGI_ETAPOW = {etap: katalog for katalog, etap in ETAPY_SRODOWISK.items()}
#: platforma repozytorium, z którego działa kod (``<repozytorium>/platforma`` obok ``nexus/``); wersja
#: w ``releases/nexus`` jej nie ma
PLATFORMA_DRZEWA = Path(__file__).resolve().parents[3] / "platforma"
POPRZEDNIE_ETAPY = ("produkcja", "przedsionek")
POPRZEDNIE_DOWIAZANIA = {"produkcja": "biezaca", "przedsionek": "wersja"}


@dataclass(frozen=True)
class UkladEtapu:
    """Katalogi jednego etapu: ``katalog`` etapu, ``dane``, ``konfiguracja`` i dowiązanie na wersję."""

    etap: str
    katalog: Path
    dane: Path
    konfiguracja: Path
    dowiazanie: Path
    nowy: bool

    def katalog_etapu(self, etap: str) -> Path:
        """Katalog innego etapu w tym samym układzie (kontrola rozdzielenia etapów)."""
        if self.nowy:
            return self.katalog.parent.parent / KATALOGI_ETAPOW[etap] / self.katalog.name
        return self.katalog.parent / etap

    def dane_etapu(self, etap: str) -> Path:
        return self.katalog_etapu(etap) / self.dane.name


def uklad_etapu(dane: Path | str) -> UkladEtapu | None:
    """Układ etapu wyznaczony z katalogu danych albo None, gdy katalog nie leży w układzie etapów."""
    dane = Path(dane)
    katalog = dane.parent
    if dane.name == "data" and katalog.parent.name in ETAPY_SRODOWISK:
        return UkladEtapu(
            etap=ETAPY_SRODOWISK[katalog.parent.name],
            katalog=katalog,
            dane=dane,
            konfiguracja=katalog / "config",
            dowiazanie=katalog / "current",
            nowy=True,
        )
    if dane.name == "dane" and katalog.name in POPRZEDNIE_ETAPY:
        return UkladEtapu(
            etap=katalog.name,
            katalog=katalog,
            dane=dane,
            konfiguracja=katalog / "konfiguracja",
            dowiazanie=katalog / POPRZEDNIE_DOWIAZANIA[katalog.name],
            nowy=False,
        )
    return None


def katalog_konfiguracji(dane: Path | str) -> Path:
    """Konfiguracja etapu: ``DANACO_NEXUS_1_CONFIGURATION_DIR`` albo katalog obok danych według układu."""
    jawny = os.environ.get("DANACO_NEXUS_1_CONFIGURATION_DIR")
    if jawny:
        return Path(jawny)
    uklad = uklad_etapu(dane)
    if uklad is not None:
        return uklad.konfiguracja
    return Path(dane).parent / "konfiguracja"


def katalog_sekretow(dane: Path | str) -> Path:
    """Katalog sekretów etapu: pojedyncze sekrety (klucze, tokeny, poczta systemowa) i pliki ``*.env``.

    W układzie projektu to ``<DANACO_NEXUS_1_SECRETS_DIR>/<production|staging>`` (domyślnie
    ``<DANACO_NEXUS_1_SECRETS_DIR>/nexus``), tak samo jak ``nexus_sekrety_etapu`` w
    ``deploy/uklad.sh``. W poprzednim układzie i poza układem etapów sekrety zostają w katalogu
    konfiguracji (``katalog_konfiguracji``).
    """
    uklad = uklad_etapu(dane)
    if uklad is not None and uklad.nowy:
        korzen = os.environ.get("DANACO_NEXUS_1_SECRETS_DIR") or KORZEN_SEKRETOW
        return Path(korzen) / KATALOGI_ETAPOW[uklad.etap]
    return katalog_konfiguracji(dane)


def _pierwszy_istniejacy(nowy: Path, poprzedni: Path) -> Path:
    """Ścieżka układu projektu, a gdy jej nie ma, a poprzednia istnieje — poprzednia."""
    return poprzedni if not nowy.exists() and poprzedni.exists() else nowy


def katalog_produkcji() -> Path:
    """Katalog etapu produkcji: ``DANACO_NEXUS_1_PRODUCTION_DIR`` albo ``environments/production/nexus``."""
    jawny = os.environ.get("DANACO_NEXUS_1_PRODUCTION_DIR")
    if jawny:
        return Path(jawny)
    return _pierwszy_istniejacy(
        PROJEKT_DIR / "environments" / "production" / ELEMENT, PROJEKT_DIR / ELEMENT / "produkcja"
    )


def dowiazanie_produkcji() -> Path:
    """Dowiązanie na wersję produkcji w katalogu etapu produkcji (``current`` albo ``biezaca``)."""
    katalog = katalog_produkcji()
    return katalog / ("biezaca" if katalog.name == "produkcja" else "current")


def katalog_platformy() -> Path:
    """Platforma serwera w repozytorium głównym: ``DANACO_NEXUS_1_PLATFORMA_DIR``, platforma drzewa, z którego
    działa kod (monorepo: ``<repozytorium>/platforma`` obok ``nexus/``), albo katalog w repozytorium projektu.

    Drzewo kodu ma pierwszeństwo, żeby testy kopii do budowy i klonów sprawdzały platformę z tego samego
    commita co kod. Wersja w ``releases/nexus`` nie zawiera platformy, więc usługi biorą ją z repozytorium.
    """
    jawny = os.environ.get("DANACO_NEXUS_1_PLATFORMA_DIR")
    if jawny:
        return Path(jawny)
    if (PLATFORMA_DRZEWA / "jednostki").is_dir():
        return PLATFORMA_DRZEWA
    return _pierwszy_istniejacy(
        PROJEKT_DIR / "repository" / "platforma",
        PROJEKT_DIR / "repozytorium" / "platforma",
    )


def magazyn_wersji_produkcji() -> Path:
    """Magazyn wersji: ``DANACO_NEXUS_1_VERSIONS_DIR`` albo ``releases/nexus`` projektu."""
    jawny = os.environ.get("DANACO_NEXUS_1_VERSIONS_DIR")
    if jawny:
        return Path(jawny)
    return _pierwszy_istniejacy(PROJEKT_DIR / "releases" / ELEMENT, PROJEKT_DIR / ELEMENT / "wersje")


def magazyn_wersji(wersja: Path) -> Path | None:
    """Magazyn, w którym leży wersja (``releases/nexus`` albo ``nexus/wersje``); None poza magazynem."""
    magazyn = wersja.parent
    if (magazyn.name == ELEMENT and magazyn.parent.name == "releases") or magazyn.name == "wersje":
        return magazyn
    return None


def dowiazania_etapow(magazyn: Path) -> tuple[tuple[str, Path], ...]:
    """Dowiązania etapów na wersje dla magazynu wersji (układ projektu albo poprzedni)."""
    if magazyn.name == "wersje":
        aplikacja = magazyn.parent
        return tuple((etap, aplikacja / etap / POPRZEDNIE_DOWIAZANIA[etap]) for etap in POPRZEDNIE_ETAPY)
    projekt = magazyn.parent.parent
    return tuple(
        (etap, projekt / "environments" / katalog / magazyn.name / "current")
        for katalog, etap in ETAPY_SRODOWISK.items()
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
