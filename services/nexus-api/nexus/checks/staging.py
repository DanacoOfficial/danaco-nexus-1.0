# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/checks/staging.py
# Responsibility:   Implements staging.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kontrola „ścieżki etapu”: etap nie wskazuje w zmiennych środowiska plików innego etapu.

Przedsionek i produkcja stoją obok siebie w
``<DANACO_NEXUS_1_PROJECT_DIR>/environments/<etap>/nexus`` (układ etapu:
``nexus.layout``). Do pełnego oddzielenia przedsionek dzieli z produkcją wyłącznie gniazda bazy i Valkey
w ``data/run`` produkcji. Każde inne wskazanie produkcji w zmiennych przedsionka — katalog danych,
``TMPDIR``, pamięć podręczna, plik klucza aplikacji Home, token chmury — znaczy, że test na przedsionku
czyta albo zapisuje dane i sekrety klientów produkcji. Kontrola patrzy na wszystkie zmienne procesu, a
nie na wybrane nazwy: nadpisanie w ``przedsionek.env`` łatwo pominąć przy nowej zmiennej.
"""

from __future__ import annotations

import os
import re
from collections.abc import Mapping
from typing import TYPE_CHECKING

from nexus.checks import LEKKA, Check, kontrola
from nexus.layout import UkladEtapu, uklad_etapu

if TYPE_CHECKING:
    from nexus.config import Settings

NAZWA = "ścieżki etapu"
ETAPY = ("produkcja", "przedsionek")
#: Jedyne zmienne, którym wolno wskazywać inny etap — i to tylko jego gniazda w ``dane/run``.
GNIAZDA = frozenset({"DANACO_NEXUS_1_DATABASE_URL", "DANACO_NEXUS_1_REDIS_URL"})
#: Ślady wywołania, nie konfiguracja etapu. ``nexus-cli.sh --przedsionek doctor`` uruchomiony z wersji
#: produkcji robi ``cd`` do swojego drzewa (PWD) i zostawia polecenie w SUDO_COMMAND — obie wskazują
#: produkcję, choć przedsionek niczego z niej nie czyta. W usłudze PWD to katalog roboczy jednostki.
SLADY_WYWOLANIA = frozenset({"PWD", "OLDPWD", "SUDO_COMMAND", "_"})


def naruszenia(etap: str, uklad: UkladEtapu, srodowisko: Mapping[str, str]) -> list[str]:
    """Nazwy zmiennych etapu ``etap``, które wskazują katalog innego etapu (poza dozwolonymi gniazdami)."""
    wynik = []
    for inny in (e for e in ETAPY if e != etap):
        katalog = uklad.katalog_etapu(inny)
        korzen = re.escape(str(katalog))
        wzor = re.compile(korzen + r"(?=/|$)")
        # Gniazdo w adresie bazy kończy się parametrem (…/data/run&port=5433), w Valkey — plikiem.
        gniazda = re.compile(re.escape(str(uklad.dane_etapu(inny) / "run")) + r"(?=[/&?#]|$)")
        for nazwa, wartosc in srodowisko.items():
            if nazwa in SLADY_WYWOLANIA:
                continue
            trafienia = [m.start() for m in wzor.finditer(wartosc)]
            if not trafienia:
                continue
            if nazwa in GNIAZDA and all(gniazda.match(wartosc, poczatek) for poczatek in trafienia):
                continue
            wynik.append(nazwa)
    return sorted(set(wynik))


@kontrola(LEKKA, kolejnosc=32)
def sprawdz(settings: Settings, srodowisko: Mapping[str, str] | None = None) -> Check:

    uklad = uklad_etapu(settings.data_dir)
    if uklad is None or uklad.etap not in ETAPY:
        return Check(NAZWA, True, "układ bez etapów produkcja/przedsionek — nie dotyczy")
    etap = uklad.etap
    zle = naruszenia(etap, uklad, os.environ if srodowisko is None else srodowisko)
    if zle:
        return Check(NAZWA, False, f"{etap}: zmienne wskazują pliki innego etapu — {', '.join(zle)}")
    return Check(NAZWA, True, f"{etap}: inne etapy tylko przez gniazda bazy i Valkey")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
