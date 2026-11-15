# Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
"""Interfejs kont dla planów i płatności: moduły kont wołają zdarzenia, płatności rejestrują obsługę.

Moduły kont nie importują ``platnosci``: usunięcie konta i eksport danych przechodzą przez obsługi
zarejestrowane tu przez pakiet płatności (``nexus_home.platnosci.account_events``). Bez pakietu
płatności (program kont osobno) lista obsług jest pusta.
"""

from __future__ import annotations

import uuid
from collections.abc import Awaitable, Callable
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from nexus_home.db import Database

ObslugaUsuniecia = Callable[[AsyncSession, uuid.UUID], Awaitable[None]]
ObslugaAktywacji = Callable[[AsyncSession], None]
SekcjaEksportu = Callable[[Database, uuid.UUID], Awaitable[Any]]

_obslugi_usuniecia: list[ObslugaUsuniecia] = []
_obslugi_aktywacji: list[ObslugaAktywacji] = []
_sekcje_eksportu: dict[str, SekcjaEksportu] = {}


def przy_usunieciu_konta(obsluga: ObslugaUsuniecia) -> ObslugaUsuniecia:
    """Rejestruje obsługę wołaną w transakcji usunięcia konta, przed usunięciem wiersza konta."""
    if obsluga not in _obslugi_usuniecia:
        _obslugi_usuniecia.append(obsluga)
    return obsluga


async def konto_usuwane(session: AsyncSession, konto_id: uuid.UUID) -> None:
    for obsluga in list(_obslugi_usuniecia):
        await obsluga(session, konto_id)


def przy_aktywacji_konta(obsluga: ObslugaAktywacji) -> ObslugaAktywacji:
    """Rejestruje obsługę pierwszej aktywacji konta (pierwsze logowanie aplikacji), w tej samej transakcji."""
    if obsluga not in _obslugi_aktywacji:
        _obslugi_aktywacji.append(obsluga)
    return obsluga


def konto_aktywowane(session: AsyncSession) -> None:
    for obsluga in list(_obslugi_aktywacji):
        obsluga(session)


def sekcja_eksportu(nazwa: str) -> Callable[[SekcjaEksportu], SekcjaEksportu]:
    """Rejestruje sekcję eksportu danych konta (RODO art. 20) pod kluczem ``nazwa``."""

    def rejestruj(funkcja: SekcjaEksportu) -> SekcjaEksportu:
        _sekcje_eksportu[nazwa] = funkcja
        return funkcja

    return rejestruj


async def sekcje_eksportu(database: Database, konto_id: uuid.UUID) -> dict[str, Any]:
    return {nazwa: await funkcja(database, konto_id) for nazwa, funkcja in _sekcje_eksportu.items()}
