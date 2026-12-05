# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/portal/formats_mail.py
# Responsibility:   Implements formats_mail.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wartości zmiennych korespondencji w postaci, jakiej oczekują szablony.

Daty w czasie polskim z miesiącem w dopełniaczu, imię do powitania i typografia wartości.
Zasady: ``narzedzia/mail/content.py`` i projekt korespondencji (rozdz. 5.4).
"""

from __future__ import annotations

import re
from datetime import datetime
from zoneinfo import ZoneInfo

NBSP = " "
STREFA = ZoneInfo("Europe/Warsaw")
MIESIACE = (
    "stycznia",
    "lutego",
    "marca",
    "kwietnia",
    "maja",
    "czerwca",
    "lipca",
    "sierpnia",
    "września",
    "października",
    "listopada",
    "grudnia",
)
_ADRES = re.compile(r"https?://\S+|mailto:\S+|[^\s@]+@[^\s@]+")


def _lokalnie(wartosc: datetime) -> datetime:
    return wartosc.astimezone(STREFA)


def data(wartosc: datetime) -> str:
    """„5 października 2026”."""
    chwila = _lokalnie(wartosc)
    return f"{chwila.day}{NBSP}{MIESIACE[chwila.month - 1]} {chwila.year}"


def data_czas(wartosc: datetime) -> str:
    """„28 września 2026, 14:05” (zegar 24-godzinny)."""
    return f"{data(wartosc)}, {_lokalnie(wartosc):%H:%M}"


def imie(nazwa: str) -> str:
    """Imię do powitania: nazwa z profilu w mianowniku, bez adresu i bez długich nazw firm."""
    wartosc = (nazwa or "").strip()
    if not wartosc or len(wartosc) > 40 or "@" in wartosc:
        return ""
    return wartosc


# --- typografia wartości -------------------------------------------------------------------------


def typografia(tekst: str) -> str:
    """Spacje nierozdzielające w wartości: po jednoliterowych wyrazach, przed pauzą, między liczbą
    a jednostką, po skrótach — to samo, co generator robi z tekstem stałym szablonów."""
    wynik = re.sub(r"(?<![\w.@/])([aiouwzAIOUWZ])\s+(?=\S|$)", lambda m: m.group(1) + NBSP, tekst)
    wynik = re.sub(r"(?<=\S) +—", NBSP + "—", wynik)
    wynik = re.sub(r"(?<=\d) +(?=[A-Za-zżźćńółęąśŻŹĆŃÓŁĘĄŚ%×])", NBSP, wynik)
    return re.sub(r"\b(rozdz\.|pkt|ust\.|art\.|nr|ok\.|np\.|tzw\.) +", lambda m: m.group(1) + NBSP, wynik)


def do_html(wartosc: object) -> object:
    """Wartość do wersji HTML: typografia w tekście, adresy bez zmian (także w listach i słownikach)."""
    if isinstance(wartosc, str):
        return wartosc if _ADRES.fullmatch(wartosc.strip()) else typografia(wartosc)
    if isinstance(wartosc, list):
        return [do_html(element) for element in wartosc]
    if isinstance(wartosc, dict):
        return {klucz: do_html(element) for klucz, element in wartosc.items()}
    return wartosc


def do_tekstu(wartosc: object) -> object:
    """Wartość do wersji tekstowej i tematu: zwykłe spacje, jak w tekście stałym szablonu."""
    if isinstance(wartosc, str):
        return wartosc.replace(NBSP, " ")
    if isinstance(wartosc, list):
        return [do_tekstu(element) for element in wartosc]
    if isinstance(wartosc, dict):
        return {klucz: do_tekstu(element) for klucz, element in wartosc.items()}
    return wartosc

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
