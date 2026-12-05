# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/attempt_limits.py
# Responsibility:   Implements attempt_limits.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Trwałe limity nieudanych prób (logowanie, odzyskiwanie hasła, kody drugiego składnika).

Każda nieudana próba to wiersz w bazie (``PortalProbaLogowania``), więc licznik jest wspólny dla wszystkich
procesów uvicorn i przeżywa restart. Zapis idzie własną transakcją: odmowa żądania (wyjątek HTTP) nie cofa
zapisanej próby. Klucze (adres IP, login) trafiają do bazy wyłącznie jako skrót.
"""

from __future__ import annotations

import hashlib
from datetime import timedelta

from fastapi import Request
from sqlalchemy import delete, func, select

from nexus_home.config import Settings
from nexus_home.db import Database, utcnow
from nexus_home.models.login_two_step import PortalProbaLogowania

OKNO = timedelta(minutes=15)


def _skrot(klucz: str) -> str:
    return hashlib.sha256(klucz.encode("utf-8")).hexdigest()


class TrwalyLimit:
    """Limit ``prob`` nieudanych prób w oknie 15 minut dla klucza w obrębie licznika ``licznik``."""

    def __init__(self, database: Database, licznik: str, prob: int) -> None:
        self._database = database
        self._licznik = licznik[:40]
        self._prob = max(1, prob)

    async def zablokowany(self, klucz: str) -> bool:
        async with self._database.session() as session:
            liczba = await session.scalar(
                select(func.count())
                .select_from(PortalProbaLogowania)
                .where(
                    PortalProbaLogowania.licznik == self._licznik,
                    PortalProbaLogowania.klucz_hash == _skrot(klucz),
                    PortalProbaLogowania.czas > utcnow() - OKNO,
                )
            )
        return int(liczba or 0) >= self._prob

    async def porazka(self, klucz: str) -> None:
        teraz = utcnow()
        async with self._database.session() as session:
            await session.execute(
                delete(PortalProbaLogowania).where(PortalProbaLogowania.czas < teraz - OKNO)
            )
            session.add(PortalProbaLogowania(licznik=self._licznik, klucz_hash=_skrot(klucz), czas=teraz))

    async def sukces(self, klucz: str) -> None:
        async with self._database.session() as session:
            await session.execute(
                delete(PortalProbaLogowania).where(
                    PortalProbaLogowania.licznik == self._licznik,
                    PortalProbaLogowania.klucz_hash == _skrot(klucz),
                )
            )


def z_zadania(request: Request, licznik: str, prob: int | None = None) -> TrwalyLimit:
    """Limit prób ``licznik`` dla bieżącej aplikacji; domyślnie ``login_attempts_per_15_min`` z ustawień."""
    ustawienia: Settings = request.app.state.settings
    return TrwalyLimit(request.app.state.database, licznik, prob or ustawienia.login_attempts_per_15_min)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
