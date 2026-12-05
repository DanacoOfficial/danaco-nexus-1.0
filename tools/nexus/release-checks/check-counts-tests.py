# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/release-checks/check-counts-tests.py
# Responsibility:   Implements check-counts-tests.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Czy pytest wykonał wszystkie zebrane testy – bez cichego odznaczania.

    python3 tools/nexus/release-checks/check-counts-tests.py <zebrane> <dozwolone odznaczone> <wynik pytest>

``<zebrane>`` to liczba z ``pytest --collect-only -q`` w tym samym środowisku i bez żadnego
``--deselect``/``-m``/``-k``. ``<dozwolone odznaczone>`` to liczba testów odznaczonych jawnie w
kroku pytest (``--deselect`` z wykazu w build.sh). ``<wynik pytest>`` to plik z wyjściem przebiegu
(ostatni wiersz: ``1 failed, 1735 passed, 38 skipped, 1 deselected, 15 warnings in 200.66s``).

Warunek: passed + failed + skipped + xfailed + xpassed + error == zebrane − dozwolone odznaczone,
a odznaczonych w wyniku (o ile podsumowanie je podaje; pytest-xdist nie podaje) jest dokładnie tyle, ile
dozwolonych. Inaczej – kod 1 i komunikat z liczbami:
znacznik (``-m``), wyrażenie (``-k``) albo ``--deselect`` z ``PYTEST_ADDOPTS`` zmniejszyłby kontrolę
po cichu: dziennik mówiłby „passed”, choć część testów (np. katalog programów serwera) się nie wykonała.

Na standardowe wyjście idzie jeden wiersz podsumowania (do dziennika wydania).
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

WYNIKI = ("passed", "failed", "skipped", "xfailed", "xpassed", "error", "errors")
LICZBY = re.compile(r"\d+ (passed|failed|skipped|error|deselected|xfailed|xpassed)")


def podsumowanie(tekst: str) -> dict[str, int]:
    """Liczby z ostatniego wiersza podsumowania pytest (`-q` i zwykłego)."""
    for wiersz in reversed(tekst.splitlines()):
        wiersz = wiersz.strip()
        if " in " not in wiersz or not LICZBY.search(wiersz):
            continue
        liczby: dict[str, int] = {}
        for ile, nazwa in re.findall(r"(\d+) ([a-z]+)", wiersz.split(" in ")[0]):
            liczby[nazwa] = liczby.get(nazwa, 0) + int(ile)
        return liczby
    return {}


def main(argv: list[str]) -> int:
    if len(argv) != 3:
        print(__doc__, file=sys.stderr)
        return 2
    zebrane, dozwolone, plik = int(argv[0]), int(argv[1]), Path(argv[2])
    liczby = podsumowanie(plik.read_text(encoding="utf-8", errors="replace"))
    if not liczby:
        print(
            "KONTROLA LICZBY TESTÓW: w wyniku pytest brak wiersza podsumowania",
            file=sys.stderr,
        )
        return 1
    wykonane = sum(liczby.get(nazwa, 0) for nazwa in WYNIKI)
    odznaczone = liczby.get("deselected", 0)
    opis = (
        f"zebrane {zebrane}, odznaczone jawnie {dozwolone}, wykonane {wykonane} "
        f"(zaliczone {liczby.get('passed', 0)}, pominięte {liczby.get('skipped', 0)}, "
        f"niezaliczone {liczby.get('failed', 0) + liczby.get('error', 0) + liczby.get('errors', 0)})"
    )
    # pytest-xdist nie wypisuje liczby odznaczonych: wtedy rozstrzyga sama liczba wykonanych.
    odznaczone_niezgodne = "deselected" in liczby and odznaczone != dozwolone
    if odznaczone_niezgodne or wykonane != zebrane - dozwolone:
        print(
            f"KONTROLA LICZBY TESTÓW: {opis}, odznaczone w wyniku {odznaczone}. "
            f"Oczekiwano: wykonane = zebrane − {dozwolone} = {zebrane - dozwolone}, odznaczone = {dozwolone}. "
            "Ktoś zawęził przebieg (-m, -k, --deselect w PYTEST_ADDOPTS) albo zbieranie różni się od wykonania.",
            file=sys.stderr,
        )
        return 1
    print(f"liczba testów zgodna: {opis}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
