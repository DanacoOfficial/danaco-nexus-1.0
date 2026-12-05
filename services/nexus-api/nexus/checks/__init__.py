# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/checks/__init__.py
# Responsibility:   Implements __init__.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kontrole diagnostyki (``nexus-cli doctor``) zapisane w osobnych modułach tego pakietu.

``doctor.py`` miał jedną listę kroków, więc każda nowa kontrola zmieniała ten sam plik co
wszystkie pozostałe — przy kilku zmianach naraz kolidowały ze sobą. Moduł tego pakietu
rejestruje swoje kontrole dekoratorem :func:`kontrola`, a diagnostyka odkrywa moduły sama
(``pkgutil``): nowa kontrola to nowy plik w tym katalogu, bez zmiany ``doctor.py``.

Rodzaj kontroli mówi, kiedy się ją wykonuje:

* ``lekka`` — bez modelu, bez usług zewnętrznych i bez ciężkich programów, w kilka sekund;
  tylko te wchodzą do ``doctor --cykliczny`` (kontrola z timera co kilkanaście minut);
* ``ciezka`` — uruchamia programy albo pyta usługi zewnętrzne; zwykły ``doctor``;
* ``online`` — pyta model przez CLI; wyłącznie ``doctor --online``.

Moduły kontroli nie importują ``nexus.doctor`` — to ``doctor`` importuje je.
"""

from __future__ import annotations

import importlib
import pkgutil
from collections.abc import Callable
from dataclasses import dataclass
from typing import TYPE_CHECKING, Any

if TYPE_CHECKING:
    from nexus.config import Settings

LEKKA = "lekka"
CIEZKA = "ciezka"
ONLINE = "online"
RODZAJE = (LEKKA, CIEZKA, ONLINE)

#: Miejsce kontroli bez podanej kolejności: po kontrolach wbudowanych, przed zapytaniem online.
KOLEJNOSC_DOMYSLNA = 1000


@dataclass(slots=True)
class Check:
    """Wynik jednej kontroli. Ostrzeżenie to wynik poprawny, który wymaga uwagi właściciela."""

    name: str
    ok: bool
    detail: str
    ostrzezenie: bool = False


@dataclass(frozen=True, slots=True)
class Kontrola:
    """Kontrola do wykonania: funkcja ``(settings)`` zwracająca wynik (albo współprogram), jej
    rodzaj i miejsce na liście. ``zrodlo`` to moduł, z którego pochodzi — do komunikatów."""

    funkcja: Callable[[Settings], Any]
    rodzaj: str
    kolejnosc: int
    zrodlo: str


def kontrola(rodzaj: str = LEKKA, kolejnosc: int = KOLEJNOSC_DOMYSLNA) -> Callable[[Any], Any]:
    """Rejestruje funkcję ``(settings) -> Check | list[Check]`` (także ``async``) jako kontrolę.

    ``kolejnosc`` ustawia kontrolę między wbudowanymi (co 10 w ``doctor.kontrole_wbudowane``);
    bez niej kontrola idzie na koniec listy, przed zapytaniem online.
    """
    if rodzaj not in RODZAJE:
        raise ValueError(f"Nieznany rodzaj kontroli: {rodzaj!r} (dozwolone: {', '.join(RODZAJE)}).")

    def oznacz(funkcja: Any) -> Any:
        funkcja.__kontrola__ = (rodzaj, kolejnosc)
        return funkcja

    return oznacz


def odkryj() -> tuple[list[Kontrola], list[Check]]:
    """Kontrole ze wszystkich modułów pakietu oraz wyniki modułów, których nie dało się wczytać.

    Moduł, który rzuca przy imporcie, nie może zabrać ze sobą diagnostyki: wychodzi jako
    „kontrola przerwana” z nazwą modułu, a kontrole pozostałych modułów wchodzą normalnie.
    Kolejność: moduły alfabetycznie, w module — kolejność definicji.
    """
    kontrole: list[Kontrola] = []
    bledy: list[Check] = []
    for info in sorted(pkgutil.iter_modules(__path__), key=lambda modul: modul.name):
        if info.name.startswith("_"):
            continue
        nazwa = f"{__name__}.{info.name}"
        try:
            modul = importlib.import_module(nazwa)
        except Exception as blad:  # noqa: BLE001 - diagnostyka ma dojść do końca
            bledy.append(
                Check("kontrola przerwana", False, f"moduł {nazwa}: {blad.__class__.__name__}: {blad}"[:300])
            )
            continue
        for obiekt in vars(modul).values():
            znacznik = getattr(obiekt, "__kontrola__", None)
            # Funkcja zaimportowana z innego modułu kontroli liczy się tylko u siebie.
            if znacznik is None or getattr(obiekt, "__module__", "") != nazwa:
                continue
            rodzaj, kolejnosc = znacznik
            kontrole.append(Kontrola(obiekt, rodzaj, kolejnosc, nazwa))
    return kontrole, bledy

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
