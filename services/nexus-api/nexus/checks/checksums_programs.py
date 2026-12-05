# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/checks/checksums_programs.py
# Responsibility:   Implements checksums_programs.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kontrola „sumy programów”: programy agenta są tymi, które zainstalowano.

Katalog programów należy do konta administratora, na którym pracują też sesje zautomatyzowane —
podmieniony plik programu wykonałby się w zadaniu agenta. Operator zapisuje przy wpisie rejestru sumę
SHA-256 (pole ``sha256``); kontrola porównuje sumy plików programów z rejestrem.
Wpisów będących katalogami (np. SDK) kontrola nie liczy — ich suma to spis tysięcy plików.
"""

from __future__ import annotations

import hashlib
from pathlib import Path
from typing import TYPE_CHECKING

from nexus.checks import CIEZKA, Check, kontrola

if TYPE_CHECKING:
    from nexus.config import Settings

NAZWA = "sumy programów"
BLOK = 1 << 20


def suma_pliku(sciezka: Path) -> str:
    skrot = hashlib.sha256()
    with sciezka.open("rb") as plik:
        while kawalek := plik.read(BLOK):
            skrot.update(kawalek)
    return skrot.hexdigest()


@kontrola(CIEZKA, kolejnosc=75)
def sprawdz(settings: Settings, rejestr: Path | None = None) -> Check:
    from nexus.programs_server import wpisy_katalogu

    try:
        wpisy = wpisy_katalogu(rejestr)
    except FileNotFoundError as blad:
        return Check(NAZWA, True, f"{blad} — nie dotyczy")
    z_suma = [w for w in wpisy if w.get("sha256")]
    niezgodne: list[str] = []
    katalogi = 0
    for wpis in z_suma:
        sciezka = Path(wpis["sciezka"])
        if sciezka.is_dir():
            katalogi += 1
            continue
        try:
            if suma_pliku(sciezka.resolve(strict=True)) != wpis["sha256"]:
                niezgodne.append(wpis.get("prawdziwe") or wpis["polecenie"])
        except OSError:
            niezgodne.append(wpis.get("prawdziwe") or wpis["polecenie"])
    opis = f"z sumą {len(z_suma)} z {len(wpisy)} programów (katalogi: {katalogi} — bez sprawdzenia)"
    if niezgodne:
        return Check(
            NAZWA,
            False,
            f"suma inna niż w rejestrze: {', '.join(sorted(niezgodne)[:10])} — {opis}; "
            "sprawdź zmianę pliku przed kolejnym zadaniem agenta",
        )
    if len(z_suma) < len(wpisy):
        return Check(
            NAZWA,
            True,
            f"{opis} — bez sumy {len(wpisy) - len(z_suma)} (pole sha256 wpisu rejestru)",
            ostrzezenie=True,
        )
    return Check(NAZWA, True, opis)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
