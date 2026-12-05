# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Kontrola „kopia zapasowa”: informacja, że aplikacja nie robi kopii zapasowych.

Właściciel nie zgodził się na kopie zapasowe, więc kontrola niczego nie ocenia:
nie szuka katalogu kopii, nie liczy jej wieku ani składników. Zawsze zwraca ostrzeżenie, żeby stan był
widoczny w diagnostyce — awaria dysku oznacza utratę danych, które nie leżą nigdzie indziej.
"""

from __future__ import annotations

from nexus.config import Settings
from nexus.kontrole import LEKKA, Check, kontrola

#: Opis stanu bez kopii: mechanizm kopii usunięty decyzją właściciela.
BEZ_KOPII = (
    "aplikacja nie robi kopii zapasowych (decyzja właściciela) — "
    "serwer nie ma kopii bazy ani danych kont"
)


@kontrola(LEKKA, kolejnosc=100)
def check_kopia_zapasowa(settings: Settings) -> Check:
    """Zawsze ostrzeżenie informacyjne: kopii zapasowych nie ma i nie będzie."""
    del settings
    return Check("kopia zapasowa", True, BEZ_KOPII, ostrzezenie=True)
