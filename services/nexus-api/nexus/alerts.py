# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/alerts.py
# Responsibility:   Implements alerts.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Alarmy progowe: reguły nad stanem systemu (``nexus.metrics.StanSystemu``) i kod wyjścia dla ``OnFailure=``.

``nexus-cli alerts`` ocenia reguły, wypisuje każdą z wartością i progiem, a przy choć jednym alarmie
kończy się kodem 1. Środowisko uruchamia polecenie cyklicznie i przekazuje niezerowy kod wyjścia jako
powiadomienie
e-mail; wypisane wiersze trafiają do dziennika zadania.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

from nexus.config import Settings
from nexus.db import Database
from nexus.metrics import StanSystemu, zbierz_stan
from nexus.models.creative import STAN_OCZEKUJE

#: Zapis limitów konta starszy niż tyle sekund nie jest podstawą alarmu — proces roboczy nie pracuje.
LIMIT_KONTA_WAZNY_S = 6 * 3600


@dataclass(frozen=True, slots=True)
class WynikReguly:
    nazwa: str
    alarm: bool
    opis: str


@dataclass(frozen=True, slots=True)
class Regula:
    """Reguła: nazwa i funkcja stanu na wynik (``alarm`` wymaga opisu z wartością i progiem)."""

    nazwa: str
    ocen: Callable[[StanSystemu, Settings], WynikReguly]


def _kolejka_glebokosc(stan: StanSystemu, settings: Settings) -> WynikReguly:
    prog = settings.alarm_kolejka_glebokosc
    opis = f"w kolejce {stan.kolejka_glebokosc} przebiegów (próg {prog})"
    return WynikReguly("głębokość kolejki", stan.kolejka_glebokosc > prog, opis)


def _kolejka_wiek(stan: StanSystemu, settings: Settings) -> WynikReguly:
    prog = settings.alarm_kolejka_wiek_s
    opis = f"najstarszy przebieg czeka {stan.kolejka_najstarsze_s:.0f} s (próg {prog} s)"
    return WynikReguly("wiek najstarszego zadania", stan.kolejka_najstarsze_s > prog, opis)


def _zadania_modulow(stan: StanSystemu, settings: Settings) -> WynikReguly:
    prog = settings.alarm_kolejka_wiek_s
    czeka = stan.zadania_modulow.get(STAN_OCZEKUJE, 0)
    wiek = f"{stan.zadania_modulow_najstarsze_s:.0f}"
    opis = f"najstarsze zadanie modułu czeka {wiek} s (próg {prog} s, oczekujących {czeka})"
    return WynikReguly("zadania modułów bez procesu media", stan.zadania_modulow_najstarsze_s > prog, opis)


def _udzial_awarii(stan: StanSystemu, settings: Settings) -> WynikReguly:
    prog = settings.alarm_udzial_bledow
    opis = (
        f"awarie w {stan.awarie_godzina} z {stan.zakonczone_godzina} przebiegów z ostatniej godziny "
        f"({stan.udzial_awarii:.0%}, próg {prog:.0%})"
    )
    return WynikReguly(
        "udział przebiegów z błędem", stan.zakonczone_godzina >= 5 and stan.udzial_awarii > prog, opis
    )


def _uslugi(stan: StanSystemu, settings: Settings) -> WynikReguly:
    niedostepne = sorted(nazwa for nazwa, dziala in stan.uslugi.items() if not dziala)
    opis = (
        f"niedostępne: {', '.join(niedostepne)}" if niedostepne else "wszystkie usługi pomocnicze odpowiadają"
    )
    return WynikReguly("usługa pomocnicza", bool(niedostepne), opis)


def _limit_konta(stan: StanSystemu, settings: Settings) -> WynikReguly:
    prog = settings.alarm_limit_konta
    swiezy = stan.limity_odczyt_s is not None and stan.limity_odczyt_s <= LIMIT_KONTA_WAZNY_S
    najwyzsze = max(stan.limity_okna.items(), key=lambda para: para[1], default=("", 0.0))
    opis = f"okno {najwyzsze[0] or '-'}: {najwyzsze[1]:.0%} limitu konta Claude (próg {prog:.0%})"
    return WynikReguly("limit konta Claude", swiezy and najwyzsze[1] >= prog, opis)


def _utrata_sesji(stan: StanSystemu, settings: Settings) -> WynikReguly:
    opis = f"przebiegi bez wznowionej sesji CLI: {stan.utraty_sesji_godzina} w ostatniej godzinie (próg 0)"
    return WynikReguly("utrata sesji CLI", stan.utraty_sesji_godzina > 0, opis)


def _zadania_martwe(stan: StanSystemu, settings: Settings) -> WynikReguly:
    martwe = stan.kolejka.martwe_doba if stan.kolejka is not None else 0
    razem = stan.kolejka.martwe if stan.kolejka is not None else 0
    opis = f"zadania martwe: {martwe} z ostatniej doby, {razem} do decyzji (próg 0)"
    return WynikReguly("kolejka zadań martwych", martwe > 0, opis)


REGULY: tuple[Regula, ...] = (
    Regula("głębokość kolejki", _kolejka_glebokosc),
    Regula("wiek najstarszego zadania", _kolejka_wiek),
    Regula("zadania modułów bez procesu media", _zadania_modulow),
    Regula("udział przebiegów z błędem", _udzial_awarii),
    Regula("usługa pomocnicza", _uslugi),
    Regula("limit konta Claude", _limit_konta),
    Regula("utrata sesji CLI", _utrata_sesji),
    Regula("kolejka zadań martwych", _zadania_martwe),
)


async def ocen(settings: Settings, database: Database) -> list[WynikReguly]:
    """Ocenia wszystkie reguły na jednej migawce stanu."""
    stan = await zbierz_stan(settings, database)
    return [regula.ocen(stan, settings) for regula in REGULY]


def raport(wyniki: list[WynikReguly]) -> tuple[str, bool]:
    """Tekst do dziennika jednostki i informacja, czy choć jeden alarm jest aktywny."""
    wiersze = [f"{'ALARM' if wynik.alarm else 'OK   '}  {wynik.nazwa}: {wynik.opis}" for wynik in wyniki]
    aktywne = sum(wynik.alarm for wynik in wyniki)
    wiersze.append(f"\nAlarmy aktywne: {aktywne} z {len(wyniki)}.")
    return "\n".join(wiersze), aktywne > 0

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
