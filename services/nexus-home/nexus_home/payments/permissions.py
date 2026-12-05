# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/payments/permissions.py
# Responsibility:   Implements permissions.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Plan konta, jego usługi i limity rozstrzygane po stronie serwera Nexus Home.

Rozstrzyga subskrypcja konta, nigdy dane przysłane przez klienta. Konto bez opłaconego planu
pracuje na planie bezpłatnym. Nexus Home egzekwuje przydział kredytów
(``nexus_home/payments/credits.py``); pozostałe limity egzekwują aplikacje.
"""

from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy import select

from nexus_home.db import Database
from nexus_home.payments.model import STATUS_BRAK, STATUSY_UPRAWNIAJACE, Subskrypcja
from nexus_home.payments.plans import PLAN_DOMYSLNY, kod_dla_aplikacji, pozycja_katalogu


@dataclass(frozen=True)
class Limity:
    """Plan obowiązujący konto: kod, usługi, krotność pracy agenta i limity."""

    plan: str
    nazwa_planu: str
    status: str
    uslugi: tuple[str, ...]
    krotnosc_agenta: int
    zadania_rownolegle: int
    automatyzacje: int
    konta: int
    przestrzen_mb: int
    skrzynki: int
    wersjonowanie: bool
    synchronizacja: bool

    def mapa(self) -> dict[str, int]:
        """Limity jako słownik (odpowiedź API, interfejs)."""
        return {
            "zadania_rownolegle": self.zadania_rownolegle,
            "automatyzacje": self.automatyzacje,
            "konta": self.konta,
            "przestrzen_mb": self.przestrzen_mb,
            "skrzynki": self.skrzynki,
            "wersjonowanie": int(self.wersjonowanie),
            "synchronizacja": int(self.synchronizacja),
        }


def opis_przestrzeni(mb: int) -> str:
    """Przestrzeń w postaci, w jakiej mówi o niej człowiek: „100 MB”, „1 GB”, „10 GB”."""
    if mb < 1024:
        return f"{mb} MB"
    gb = mb / 1024
    return f"{gb:.0f} GB" if gb == int(gb) else f"{gb:.1f} GB"


def limity_planu(kod: str, status: str) -> Limity:
    """Limity dla kodu planu; nieznany plan i brak opłaty dają plan bezpłatny."""
    pozycja = pozycja_katalogu(kod) if status in STATUSY_UPRAWNIAJACE else None
    if pozycja is None:
        pozycja = pozycja_katalogu(PLAN_DOMYSLNY)
    assert pozycja is not None  # katalog zawsze zawiera plan domyślny
    wartosci = pozycja.limity
    return Limity(
        plan=kod_dla_aplikacji(pozycja.kod),
        nazwa_planu=pozycja.nazwa,
        status=status,
        uslugi=pozycja.uslugi,
        krotnosc_agenta=pozycja.krotnosc_agenta,
        zadania_rownolegle=int(wartosci.get("zadania_rownolegle", 0)),
        automatyzacje=int(wartosci.get("automatyzacje", 0)),
        konta=int(wartosci.get("konta", 1)),
        przestrzen_mb=pozycja.przestrzen_mb,
        skrzynki=int(wartosci.get("skrzynki", 0)),
        wersjonowanie=bool(wartosci.get("wersjonowanie", 0)),
        synchronizacja=bool(wartosci.get("synchronizacja", 0)),
    )


def limity_subskrypcji(subskrypcja: Subskrypcja | None) -> Limity:
    """Limity wynikające z rekordu subskrypcji (brak rekordu = plan bezpłatny)."""
    if subskrypcja is None:
        return limity_planu(PLAN_DOMYSLNY, STATUS_BRAK)
    return limity_planu(subskrypcja.plan_kod, subskrypcja.status)


async def limity_uzytkownika(database: Database, uzytkownik: str) -> Limity:
    """Limity konta o podanym kluczu subskrypcji; sam odczyt, bez zakładania rekordu."""
    async with database.session() as session:
        rekord = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == uzytkownik))
    return limity_subskrypcji(rekord)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
