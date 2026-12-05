# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_checks_role_databases.py
# Responsibility:   Implements test_checks_role_databases.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kontrola „rola bazy”: ostrzeżenie, gdy aplikacja łączy się z PostgreSQL superużytkownikiem."""

from __future__ import annotations

import pytest

from nexus.checks import role_databases as rola_bazy
from nexus.config import Settings

URL_PG = "postgresql+asyncpg://nexus_app@/nexus?host=/tmp/brak&port=5433"


def _rola(monkeypatch: pytest.MonkeyPatch, nazwa: str, superuzytkownik: bool) -> None:
    async def atrapa(url: str) -> tuple[str, bool]:
        assert url == URL_PG
        return nazwa, superuzytkownik

    monkeypatch.setattr(rola_bazy, "rola", atrapa)


def test_superuzytkownik_daje_ostrzezenie(monkeypatch: pytest.MonkeyPatch) -> None:
    _rola(monkeypatch, "danaco-nexus", True)
    wynik = rola_bazy.sprawdz(Settings(database_url=URL_PG))
    assert wynik.ok and wynik.ostrzezenie and "superużytkownika „danaco-nexus”" in wynik.detail


def test_rola_aplikacji_bez_uwag(monkeypatch: pytest.MonkeyPatch) -> None:
    _rola(monkeypatch, "nexus_app", False)
    wynik = rola_bazy.sprawdz(Settings(database_url=URL_PG))
    assert wynik.ok and not wynik.ostrzezenie and "nexus_app" in wynik.detail


def test_blad_polaczenia_to_blad_kontroli() -> None:
    wynik = rola_bazy.sprawdz(Settings(database_url=URL_PG))
    assert not wynik.ok


def test_sqlite_nie_dotyczy() -> None:
    wynik = rola_bazy.sprawdz(Settings(database_url="sqlite+aiosqlite:///:memory:"))
    assert wynik.ok and "nie dotyczy" in wynik.detail


def test_w_rejestrze_kontroli_tuz_po_bazie() -> None:
    """Rejestr odkrywa kontrolę sam; lekka, więc chodzi też w ``doctor --cykliczny``."""
    from nexus.checks import LEKKA, odkryj

    kontrole, bledy = odkryj()
    assert not bledy
    [pozycja] = [k for k in kontrole if k.zrodlo == "nexus.checks.role_databases"]
    assert pozycja.rodzaj == LEKKA and pozycja.kolejnosc == 12

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
