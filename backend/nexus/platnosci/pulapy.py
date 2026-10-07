"""Pułapy jednego zadania: ile kredytów może zużyć przebieg, niezależnie od salda konta.

Strażnik przebiegu zatrzymywał dotąd pracę dopiero przy wyczerpanym saldzie, więc jedno
zadanie konta z dużym saldem mogło zużyć cały przydział okresu (a na koncie próbnym —
cały zakres naraz). Pułap według planu ustawia ``NEXUS_PULAP_PRZEBIEGU`` („gosc=…,probny=…,
osobisty=…,pro=…,grupa=…,*=…”); bez wpisu pułapu nie ma, jak dotąd. Wartości ustala
właściciel (decyzja D12).
"""

from __future__ import annotations

import logging
import uuid

from nexus.config import Settings
from nexus.db import ADMIN_OWNER
from nexus.home import rozliczenie

logger = logging.getLogger(__name__)

#: Konto próbne założone bez rejestracji („Wypróbuj”).
KLUCZ_GOSCIA = "gosc"
#: Okres próbny planu i konto bez opłaconego planu (węższy zakres).
KLUCZ_PROBNY = "probny"
#: Wartość dla planów bez własnego wpisu.
KLUCZ_DOMYSLNY = "*"


def odczytaj_pulapy(tekst: str, zmienna: str = "NEXUS_PULAP_PRZEBIEGU") -> dict[str, int]:
    """Pary „klucz=liczba” rozdzielone przecinkiem albo średnikiem; błędne wpisy są pomijane.

    ``zmienna`` to nazwa ustawienia w ostrzeżeniu o błędnym wpisie (ten sam zapis ma
    ``NEXUS_STRONY_LIMITY``).
    """
    pulapy: dict[str, int] = {}
    for wpis in tekst.replace(";", ",").split(","):
        klucz, _, wartosc = wpis.partition("=")
        klucz = klucz.strip().lower()
        try:
            liczba = int(wartosc.strip())
        except ValueError:
            if wpis.strip():
                logger.warning("%s: pominięty wpis %r (oczekiwano klucz=liczba)", zmienna, wpis)
            continue
        if klucz and liczba >= 0:
            pulapy[klucz] = liczba
    return pulapy


def pulap_dla(pulapy: dict[str, int], klucz: str) -> int:
    """Pułap dla klucza planu (0 = bez pułapu); brak wpisu — wartość „*”."""
    return pulapy.get(klucz, pulapy.get(KLUCZ_DOMYSLNY, 0))


async def czy_gosc(settings: Settings, owner: uuid.UUID) -> bool:
    """Czy konto jest kontem próbnym bez rejestracji (Nexus Home: ``konto_probne``)."""
    stan = await rozliczenie.pobierz(settings, owner)
    return stan is not None and stan.konto_probne


async def klucz_planu(settings: Settings, owner: uuid.UUID) -> str:
    """Klucz pułapu konta: „gosc”, „probny” albo kod opłaconego planu; pusty dla właściciela instalacji."""
    if owner == ADMIN_OWNER:
        return ""
    stan = await rozliczenie.pobierz(settings, owner)
    if stan is None:
        return ""
    if stan.konto_probne:
        return KLUCZ_GOSCIA
    return KLUCZ_PROBNY if stan.probny else stan.plan


async def pulap_przebiegu(settings: Settings, owner: uuid.UUID) -> int:
    """Ile kredytów może zużyć jedno zadanie konta (0 = bez pułapu)."""
    pulapy = odczytaj_pulapy(settings.pulap_przebiegu)
    if not pulapy:
        return 0
    klucz = await klucz_planu(settings, owner)
    return pulap_dla(pulapy, klucz) if klucz else 0
