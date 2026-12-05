# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/checks/indexes.py
# Responsibility:   Implements indexes.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kontrola indeksów schematu: zadeklarowane w modelach, a nieobecne albo nieważne w bazie."""

from __future__ import annotations

from nexus.checks import LEKKA, Check, kontrola
from nexus.config import Settings
from nexus.db import Database

#: Tyle nazw brakujących indeksów wypisuje kontrola; resztę podaje liczbą.
POKAZ_NAZW = 8


@kontrola(LEKKA, kolejnosc=15)
async def check_indeksy_schematu(settings: Settings) -> Check:
    """Czy baza ma wszystkie indeksy z modeli — ostrzeżenie, nie błąd.

    Brak indeksu nie psuje usługi, tylko spowalnia zapytania po właścicielu wraz ze wzrostem
    tabel; zakłada je ``nexus-cli schemat --indeksy`` poza startem usług. Nieważny indeks
    (po nieudanej budowie) jest utrzymywany przy zapisach, a zapytania z niego nie korzystają.
    """
    from nexus import indexes as indeksy

    database = Database(settings.database_url)
    try:
        braki = await indeksy.brakujace(database)
        niewazne = await indeksy.niewazne(database)
    except Exception as blad:  # noqa: BLE001 - brak bazy rozstrzyga kontrola „baza danych”
        opis = f"nie sprawdzono ({blad.__class__.__name__})"
        return Check("indeksy schematu", True, opis, ostrzezenie=True)
    finally:
        await database.close()
    if not braki and not niewazne:
        return Check("indeksy schematu", True, "0 brakujących, 0 nieważnych")
    uwagi = []
    if braki:
        nazwy = ", ".join(str(indeks.name) for indeks in braki[:POKAZ_NAZW])
        reszta = f" i {len(braki) - POKAZ_NAZW} innych" if len(braki) > POKAZ_NAZW else ""
        uwagi.append(f"brakujące: {len(braki)} ({nazwy}{reszta})")
    if niewazne:
        uwagi.append(f"nieważne: {', '.join(niewazne)}")
    return Check(
        "indeksy schematu",
        True,
        "; ".join(uwagi) + " — uruchom nexus-cli schemat --indeksy",
        ostrzezenie=True,
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
