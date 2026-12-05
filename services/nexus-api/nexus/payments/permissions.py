# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/payments/permissions.py
# Responsibility:   Implements permissions.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Egzekwowanie limitów planu po stronie serwera.

Limity planu podaje Nexus Home (``/api/access/accounts/{id}/settlement``), nigdy dane przysłane przez
klienta. Nexus egzekwuje: przydział
kredytów (``nexus/payments/credits.py``), liczbę zadań
naraz (``nexus/api/conversations.py``), przestrzeń konta (``nexus/api/files.py``) i — przy
włączonej kontroli ``DANACO_NEXUS_1_PAGES_LIMITS`` — liczba opublikowanych stron
(``nexus/payments/publishing.py``).
Rozmiar jednego pliku pozostaje ustawieniem serwera (``DANACO_NEXUS_1_UPLOAD_LIMIT_MB``) wspólnym
dla wszystkich planów, a ``automatyzacje`` nie mają jeszcze modułu, w którym dałoby się
je sprawdzić — i dlatego katalog ich nie sprzedaje. Miejsca wpięcia i stan egzekwowania:
``dokumentacja/payments/README.md``, sekcja „Limity planu: kredyty i reszta katalogu”.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass

from nexus.config import Settings, get_settings
from nexus.home import settlement as rozliczenie
from nexus.payments.pitfalls import KLUCZ_DOMYSLNY, KLUCZ_PROBNY, PLAN_BEZ_OPLATY, odczytaj_pulapy

#: Plany z mniej niż największą przestrzenią (umowa planów platformy): rada „przejdź na wyższy plan” ma sens.
PLANY_Z_MNIEJSZA_PRZESTRZENIA = frozenset({"free", "standard", "premium"})

# Nazwa limitu → dopełniacz używany w komunikacie dla użytkownika.
OPISY = {
    "zadania_rownolegle": "liczba zadań wykonywanych jednocześnie",
    "plik_mb": "rozmiar jednego pliku w MB",
    "automatyzacje": "liczba automatyzacji",
    "konta": "liczba kont w zespole",
    "strony": "liczba opublikowanych stron",
}

#: ``Limity.strony`` przy wyłączonej kontroli publikacji (``DANACO_NEXUS_1_PAGES_LIMITS`` puste): bez limitu.
STRONY_BEZ_LIMITU = -1


class LimitPrzekroczony(Exception):
    """Żądanie wykracza poza limit aktywnego planu."""

    def __init__(self, rodzaj: str, limit: int, wartosc: int, plan: str) -> None:
        opis = OPISY.get(rodzaj, rodzaj)
        if limit <= 0:
            komunikat = f"Plan {plan} nie obejmuje tej możliwości ({opis})."
        else:
            komunikat = f"Plan {plan} dopuszcza {opis}: {limit}. Żądanie: {wartosc}."
        super().__init__(komunikat)
        self.rodzaj, self.limit, self.wartosc, self.plan = rodzaj, limit, wartosc, plan
        # 402 Payment Required: dalsze korzystanie wymaga wyższego planu.
        self.status = 402


@dataclass(frozen=True)
class Limity:
    """Limity obowiązujące użytkownika wraz z planem, z którego wynikają."""

    plan: str
    nazwa_planu: str
    status: str
    zadania_rownolegle: int
    plik_mb: int
    automatyzacje: int
    konta: int
    # Przestrzeń konta w MB — wspólna dla plików i chmury; poczta nie ma przydziału.
    przestrzen_mb: int = 0
    skrzynki: int = 0
    wersjonowanie: bool = False
    synchronizacja: bool = False
    # Konto bez opłaconego planu (plan `free`): zakres jest węższy niż w opłaconym planie.
    probny: bool = False
    # Ile stron konto może mieć opublikowanych naraz; ``STRONY_BEZ_LIMITU`` — kontrola wyłączona.
    strony: int = STRONY_BEZ_LIMITU

    def limit(self, rodzaj: str) -> int:
        """Wartość limitu o podanej nazwie (0 = możliwość niedostępna)."""
        return int(getattr(self, rodzaj, 0))

    def mapa(self) -> dict[str, int]:
        """Limity jako słownik (odpowiedź API, interfejs)."""
        return {
            "zadania_rownolegle": self.zadania_rownolegle,
            "plik_mb": self.plik_mb,
            "automatyzacje": self.automatyzacje,
            "konta": self.konta,
            "przestrzen_mb": self.przestrzen_mb,
            "skrzynki": self.skrzynki,
            "wersjonowanie": int(self.wersjonowanie),
            "synchronizacja": int(self.synchronizacja),
            "strony": self.strony,
        }


def opis_przestrzeni(mb: int) -> str:
    """Przestrzeń w postaci, w jakiej mówi o niej człowiek: „100 MB”, „1 GB”, „10 GB”."""
    if mb < 1024:
        return f"{mb} MB"
    gb = mb / 1024
    return f"{gb:.0f} GB" if gb == int(gb) else f"{gb:.1f} GB"


def opis_rozmiaru(bajty: int) -> str:
    """Rozmiar zapisany jak na pasku przestrzeni w module Pliki: „512 B”, „1,5 MB”, „20 MB”."""
    if bajty < 1024:
        return f"{bajty} B"
    wartosc = bajty / 1024
    jednostki = ("KB", "MB", "GB")
    stopien = 0
    while wartosc >= 1024 and stopien < len(jednostki) - 1:
        wartosc /= 1024
        stopien += 1
    liczba = f"{wartosc:.1f}".removesuffix(".0") if wartosc < 10 else f"{wartosc:.0f}"
    return f"{liczba.replace('.', ',')} {jednostki[stopien]}"


def jest_plan_z_wieksza_przestrzenia(limity: Limity) -> bool:
    """Czy wyższy plan daje więcej miejsca (plany poniżej Professional)."""
    return limity.probny or limity.plan in PLANY_Z_MNIEJSZA_PRZESTRZENIA


#: Plany, ponad którymi nie ma planu z większą liczbą zadań naraz: w katalogu Nexus Home Professional
#: i Ultra AI mają po osiem zadań, więc rada „przejdź na wyższy plan” ma sens tylko poniżej Professional.
PLANY_NAJWYZSZE = frozenset({"professional", "ultra", "bez_limitu"})


def jest_plan_z_wiekszym_limitem_zadan(limity: Limity) -> bool:
    """Czy rada „przejdź na wyższy plan” ma sens przy limicie zadań naraz."""
    return limity.probny or limity.plan not in PLANY_NAJWYZSZE


def komunikat_braku_miejsca(limity: Limity, zajete: int, nazwa: str = "") -> str:
    """Powód odmowy przyjęcia pliku, który nie mieści się w przestrzeni konta.

    Wspólny dla wysyłki (``nexus/api/files.py``) i importu z chmury
    (``nexus/api/modules/cloud.py``). Rada o wyższym planie pada tylko wtedy, gdy wyższy
    plan daje więcej miejsca (``jest_plan_z_wieksza_przestrzenia``).
    """
    opis = opis_przestrzeni(limity.przestrzen_mb)
    wolne = limity.przestrzen_mb * 1024 * 1024 - zajete
    if wolne <= 0:
        powod = f"Przestrzeń konta ({opis}) jest pełna."
    else:
        plik = f"Plik {nazwa}" if nazwa else "Plik"
        powod = (
            f"{plik} nie mieści się w przestrzeni konta ({opis}): "
            f"wolnego miejsca zostało {opis_rozmiaru(wolne)}."
        )
    if jest_plan_z_wieksza_przestrzenia(limity):
        return f"{powod} Usuń niepotrzebne pliki albo przejdź na wyższy plan."
    return f"{powod} Usuń niepotrzebne pliki."


def limit_stron(kod: str, probny: bool) -> int:
    """Ile stron plan pozwala mieć opublikowanych naraz (``DANACO_NEXUS_1_PAGES_LIMITS``, decyzja
    właściciela).

    Pusty wpis to kontrola wyłączona (``STRONY_BEZ_LIMITU``). Konto
    bez opłaconego planu bierze klucz „probny” (bez niego 0); plan — swój kod, potem „*” (bez nich 0).
    """
    limity = odczytaj_pulapy(get_settings().strony_limity, "DANACO_NEXUS_1_PAGES_LIMITS")
    if not limity:
        return STRONY_BEZ_LIMITU
    if probny:
        return limity.get(KLUCZ_PROBNY, 0)
    return limity.get(kod, limity.get(KLUCZ_DOMYSLNY, 0))


#: Limity przestrzeni administratora bez konta Home (``DANACO_NEXUS_1_ADMIN_SUB`` pusty).
NIEOGRANICZONE = 1_000_000


def _z_rozliczenia(settings: Settings, stan: rozliczenie.Rozliczenie | None) -> Limity:
    if stan is None:
        return Limity(
            plan="bez_limitu",
            nazwa_planu="Bez limitu",
            status="aktywna",
            zadania_rownolegle=NIEOGRANICZONE,
            plik_mb=settings.upload_limit_mb,
            automatyzacje=NIEOGRANICZONE,
            konta=NIEOGRANICZONE,
            przestrzen_mb=NIEOGRANICZONE,
            skrzynki=NIEOGRANICZONE,
            wersjonowanie=True,
            synchronizacja=True,
            strony=STRONY_BEZ_LIMITU,
        )
    wartosci = stan.limity
    return Limity(
        plan=stan.plan,
        nazwa_planu=stan.nazwa_planu,
        status=stan.status,
        zadania_rownolegle=int(wartosci.get("zadania_rownolegle", 1)),
        plik_mb=settings.upload_limit_mb,
        automatyzacje=int(wartosci.get("automatyzacje", 0)),
        konta=int(wartosci.get("konta", 1)),
        przestrzen_mb=int(wartosci.get("przestrzen_mb", 0)),
        skrzynki=int(wartosci.get("skrzynki", 0)),
        wersjonowanie=bool(wartosci.get("wersjonowanie", 0)),
        synchronizacja=bool(wartosci.get("synchronizacja", 0)),
        probny=stan.probny,
        strony=limit_stron(stan.plan, stan.probny or stan.plan == PLAN_BEZ_OPLATY),
    )


async def limity_uzytkownika(settings: Settings, owner: uuid.UUID) -> Limity:
    """Limity konta przestrzeni ``owner`` według planu w Nexus Home."""
    return _z_rozliczenia(settings, await rozliczenie.pobierz(settings, owner))


def sprawdz(limity: Limity, rodzaj: str, wartosc: int) -> None:
    """Sprawdza jedną wartość wobec limitu; przekroczenie zgłasza ``LimitPrzekroczony``."""
    limit = limity.limit(rodzaj)
    if limit <= 0 or wartosc > limit:
        raise LimitPrzekroczony(rodzaj, limit, wartosc, limity.nazwa_planu)


async def sprawdz_limit(settings: Settings, owner: uuid.UUID, rodzaj: str, wartosc: int) -> Limity:
    """Sprawdza limit planu przed wykonaniem działania i zwraca obowiązujące limity."""
    limity = await limity_uzytkownika(settings, owner)
    sprawdz(limity, rodzaj, wartosc)
    return limity

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
