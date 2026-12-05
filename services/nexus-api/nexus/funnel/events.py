# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/funnel/events.py
# Responsibility:   Implements events.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zdarzenia lejka: taksonomia i zapis zdarzeń, których nie da się wyliczyć z danych.

Założenie konta, płatności, rezygnacje i zaproszenia mają ślad w danych Nexus Home.
Nexus zapisuje zdarzenia, które zachodzą u niego, np. pobranie pliku wynikowego.
"""

from __future__ import annotations

import logging
import uuid
from typing import Any

from sqlalchemy import select

from nexus.db import Database
from nexus.models.funnel import ZdarzenieLejka

logger = logging.getLogger(__name__)

#: Taksonomia lejka w kolejności etapów (16 zdarzeń).
ZDARZENIA: tuple[str, ...] = (
    "wejscie_konto_probne",
    "pierwsze_zadanie",
    "plik_wynikowy_pobrany",
    "rejestracja",
    "adres_potwierdzony",
    "plany_obejrzane",
    "kasa_otwarta",
    "okres_probny_rozpoczety",
    "platnosc_udana",
    "platnosc_nieudana",
    "rezygnacja_zlozona",
    "zakres_85_procent",
    "zakres_wyczerpany",
    "doladowanie",
    "zaproszenie_wyslane",
    "zaproszenie_przyjete",
)
#: Zdarzenia zapisywane w chwili zajścia; pozostałe wylicza widok z istniejących tabel.
ZDARZENIA_ZAPISYWANE: frozenset[str] = frozenset(
    {"plik_wynikowy_pobrany", "plany_obejrzane", "kasa_otwarta", "platnosc_nieudana"}
)
ZDARZENIA_Z_DANYCH: tuple[str, ...] = tuple(nazwa for nazwa in ZDARZENIA if nazwa not in ZDARZENIA_ZAPISYWANE)
#: Wystarczy pierwsze wystąpienie na konto — kolejne niczego nie mówią o przejściu przez lejek.
JEDNORAZOWE: frozenset[str] = frozenset({"plik_wynikowy_pobrany", "plany_obejrzane"})
#: Dopuszczalne szczegóły zdarzenia i ich największa długość; nic poza tym (żadnych adresów, treści).
SZCZEGOLY: dict[str, int] = {"plan": 30, "okres": 10, "kwota_gr": 12, "waluta": 3}


def _szczegoly(dane: dict[str, Any] | None) -> dict[str, Any]:
    wynik: dict[str, Any] = {}
    for klucz, wartosc in (dane or {}).items():
        dlugosc = SZCZEGOLY.get(klucz)
        if dlugosc is None or wartosc is None:
            continue
        if isinstance(wartosc, bool) or not isinstance(wartosc, int | str):
            continue
        tekst = str(wartosc)[:dlugosc]
        wynik[klucz] = int(tekst) if isinstance(wartosc, int) and tekst.lstrip("-").isdigit() else tekst
    return wynik


async def zapisz_zdarzenie(
    database: Database, konto: uuid.UUID, nazwa: str, szczegoly: dict[str, Any] | None = None
) -> bool:
    """Zapisuje zdarzenie lejka; ``True``, gdy powstał nowy wpis.

    Nazwa spoza ``ZDARZENIA_ZAPISYWANE`` to błąd programisty (zdarzenia z danych liczy widok,
    więc ich zapis podwoiłby liczby). Błąd bazy nie wychodzi poza funkcję: pomiar nie może
    zatrzymać pobrania pliku ani zakupu.
    """
    if nazwa not in ZDARZENIA_ZAPISYWANE:
        raise ValueError(f"Zdarzenie „{nazwa}” nie jest zapisywane (zob. ZDARZENIA_ZAPISYWANE).")
    try:
        async with database.session() as session:
            if nazwa in JEDNORAZOWE:
                istnieje = await session.scalar(
                    select(ZdarzenieLejka.id)
                    .where(ZdarzenieLejka.konto_id == konto, ZdarzenieLejka.zdarzenie == nazwa)
                    .limit(1)
                )
                if istnieje is not None:
                    return False
            session.add(ZdarzenieLejka(konto_id=konto, zdarzenie=nazwa, szczegoly=_szczegoly(szczegoly)))
        return True
    except Exception:  # pomiar nie przerywa pracy użytkownika
        logger.warning("Nie zapisano zdarzenia lejka %s", nazwa, exc_info=True)
        return False

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
