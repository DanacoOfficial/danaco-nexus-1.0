# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_queue_priorities.py
# Responsibility:   Implements test_queue_priorities.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kolejka przebiegów: priorytety, ponowienia po błędach przejściowych, zadania martwe, pule, widok."""

from __future__ import annotations

import asyncio
import uuid
from datetime import timedelta
from pathlib import Path

import pytest

from nexus import queue_tasks as kolejka_zadan
from nexus.agent import errors as bledy
from nexus.config import Settings
from nexus.db import Conversation, Database, Run, utcnow
from nexus.worker import claim_next


def _baza(tmp_path: Path) -> Database:
    return Database(f"sqlite+aiosqlite:///{(tmp_path / 'k.db').as_posix()}")


def _rozmowa(pula: str = "") -> Conversation:
    return Conversation(id=uuid.uuid4(), owner_id=uuid.uuid4(), title="R", pula=pula)


def test_priorytet_zalezy_od_trybu_i_glosu() -> None:
    ustawienia = Settings()
    assert kolejka_zadan.priorytet_przebiegu(ustawienia, "chat", glos=True) == 20
    assert kolejka_zadan.priorytet_przebiegu(ustawienia, "chat", glos=False) == 10
    assert kolejka_zadan.priorytet_przebiegu(ustawienia, "research", glos=False) == 0
    assert kolejka_zadan.priorytet_przebiegu(ustawienia, "nieznany", glos=False) == 0


def test_opoznienie_ponowienia_rosnie_i_ma_granice() -> None:
    ustawienia = Settings(ponowienie_opoznienie_s=30, ponowienie_opoznienie_max_s=100)
    opoznienia = [
        kolejka_zadan.opoznienie_ponowienia(ustawienia, proby).total_seconds() for proby in range(4)
    ]
    assert opoznienia == [30, 60, 100, 100]


def test_ponowic_mozna_do_limitu_prob_i_wznowien() -> None:
    ustawienia = Settings(ponowienia_max=3, run_resume_max=10)
    assert kolejka_zadan.mozna_ponowic(ustawienia, Run(proby=2, wznowienia=2))
    assert not kolejka_zadan.mozna_ponowic(ustawienia, Run(proby=3, wznowienia=3))
    assert not kolejka_zadan.mozna_ponowic(ustawienia, Run(proby=0, wznowienia=10))


@pytest.mark.parametrize(
    ("tekst", "rodzaj"),
    [
        ("API Error: 529 overloaded_error", kolejka_zadan.RODZAJ_PRZEJSCIOWY),
        ("kod wyjścia 1\nfetch failed ECONNRESET", kolejka_zadan.RODZAJ_PRZEJSCIOWY),
        ("API Error: 503 Service Unavailable", kolejka_zadan.RODZAJ_PRZEJSCIOWY),
        ("prompt is too long: 250000 tokens", kolejka_zadan.RODZAJ_MODEL),
        ("invalid_request_error: messages.0", kolejka_zadan.RODZAJ_MODEL),
        ("rate limit reached for the session", kolejka_zadan.RODZAJ_WEWNETRZNY),
        ("Please run /login", kolejka_zadan.RODZAJ_WEWNETRZNY),
        ("coś zupełnie innego", kolejka_zadan.RODZAJ_WEWNETRZNY),
    ],
)
def test_klasyfikacja_bledow(tekst: str, rodzaj: str) -> None:
    assert bledy.klasyfikuj(tekst) == rodzaj


def test_liczba_z_wiekszego_ciagu_nie_jest_kodem_http() -> None:
    assert bledy.klasyfikuj("wczytano 15030 rekordów") == kolejka_zadan.RODZAJ_WEWNETRZNY
    assert bledy.klasyfikuj("wersja 1.503.2") == kolejka_zadan.RODZAJ_WEWNETRZNY


def test_zadanie_o_wyzszym_priorytecie_wyprzedza_starsze(tmp_path: Path) -> None:
    async def scenariusz() -> None:
        baza = _baza(tmp_path)
        await baza.create_schema()
        badanie, glos = _rozmowa(), _rozmowa()
        teraz = utcnow()
        stare = Run(conversation_id=badanie.id, priorytet=0, created_at=teraz - timedelta(minutes=30))
        nowe = Run(conversation_id=glos.id, priorytet=20, created_at=teraz)
        async with baza.session() as sesja:
            sesja.add_all([badanie, glos, stare, nowe])
        assert await claim_next(baza, "w1") == nowe.id
        assert await claim_next(baza, "w1") == stare.id
        await baza.close()

    asyncio.run(scenariusz())


def test_zadanie_czekajace_na_ponowienie_nie_jest_podejmowane(tmp_path: Path) -> None:
    async def scenariusz() -> None:
        baza = _baza(tmp_path)
        await baza.create_schema()
        rozmowa = _rozmowa()
        run = Run(conversation_id=rozmowa.id, nastepna_proba_at=utcnow() + timedelta(minutes=5))
        async with baza.session() as sesja:
            sesja.add_all([rozmowa, run])
        assert await claim_next(baza, "w1") is None
        migawka = await kolejka_zadan.migawka_kolejki(baza)
        assert (migawka.glebokosc, migawka.opoznione) == (0, 1)
        async with baza.session() as sesja:
            zapisany = await sesja.get(Run, run.id)
            assert zapisany is not None
            zapisany.nastepna_proba_at = utcnow() - timedelta(seconds=1)
        assert await claim_next(baza, "w1") == run.id
        await baza.close()

    asyncio.run(scenariusz())


def test_rozmowa_wraca_do_swojej_puli_a_po_czasie_przechodzi(tmp_path: Path) -> None:
    async def scenariusz() -> None:
        baza = _baza(tmp_path)
        await baza.create_schema()
        rozmowa = _rozmowa(pula="b")
        run = Run(conversation_id=rozmowa.id, created_at=utcnow() - timedelta(seconds=10))
        async with baza.session() as sesja:
            sesja.add_all([rozmowa, run])
        assert await claim_next(baza, "w-a", pula="a", przejecie_s=180) is None
        assert await claim_next(baza, "w-a", pula="a", przejecie_s=5) == run.id
        async with baza.session() as sesja:
            przeniesiona = await sesja.get(Conversation, rozmowa.id)
            assert przeniesiona is not None and przeniesiona.pula == "a"
        await baza.close()

    asyncio.run(scenariusz())


def test_proces_bez_puli_podejmuje_kazda_rozmowe(tmp_path: Path) -> None:
    async def scenariusz() -> None:
        baza = _baza(tmp_path)
        await baza.create_schema()
        rozmowa = _rozmowa(pula="b")
        run = Run(conversation_id=rozmowa.id)
        async with baza.session() as sesja:
            sesja.add_all([rozmowa, run])
        assert await claim_next(baza, "w1") == run.id
        await baza.close()

    asyncio.run(scenariusz())


def test_zadanie_martwe_wraca_do_kolejki_na_polecenie(tmp_path: Path) -> None:
    async def scenariusz() -> None:
        baza = _baza(tmp_path)
        await baza.create_schema()
        rozmowa = _rozmowa()
        martwe = Run(
            conversation_id=rozmowa.id,
            status="failed",
            error="Zadanie nie zostało ukończone.",
            proby=3,
            wznowienia=3,
            rodzaj_bledu=kolejka_zadan.RODZAJ_PRZEJSCIOWY,
            martwe_at=utcnow(),
            finished_at=utcnow(),
        )
        zwykle = Run(conversation_id=rozmowa.id, status="failed", finished_at=utcnow())
        async with baza.session() as sesja:
            sesja.add_all([rozmowa, martwe, zwykle])
        assert [run.id for run in await kolejka_zadan.zadania_martwe(baza)] == [martwe.id]
        assert (await kolejka_zadan.migawka_kolejki(baza)).martwe == 1
        assert not await kolejka_zadan.ponow_martwe(baza, zwykle.id)
        assert await kolejka_zadan.ponow_martwe(baza, martwe.id)
        async with baza.session() as sesja:
            wrocony = await sesja.get(Run, martwe.id)
        assert wrocony is not None
        assert (wrocony.status, wrocony.proby, wrocony.martwe_at, wrocony.finished_at) == (
            "queued",
            0,
            None,
            None,
        )
        assert wrocony.wznowienia == 3
        await baza.close()

    asyncio.run(scenariusz())


def test_widok_kolejki_dzieli_zadania_na_priorytety_i_pule(tmp_path: Path) -> None:
    async def scenariusz() -> None:
        baza = _baza(tmp_path)
        await baza.create_schema()
        a, b = _rozmowa(pula="a"), _rozmowa()
        teraz = utcnow()
        async with baza.session() as sesja:
            sesja.add_all(
                [
                    a,
                    b,
                    Run(conversation_id=a.id, priorytet=10, created_at=teraz - timedelta(seconds=90)),
                    Run(conversation_id=b.id, priorytet=20, created_at=teraz),
                    Run(conversation_id=b.id, priorytet=20, created_at=teraz),
                ]
            )
        migawka = await kolejka_zadan.migawka_kolejki(baza)
        assert migawka.glebokosc == 3
        assert migawka.wedlug_priorytetu == {10: 1, 20: 2}
        assert migawka.wedlug_puli == {"a": 1, "": 2}
        assert 85 <= migawka.najstarsze_s <= 120
        await baza.close()

    asyncio.run(scenariusz())


def test_pozycja_uwzglednia_priorytet_z_waga(tmp_path: Path) -> None:
    async def scenariusz() -> None:
        baza = _baza(tmp_path)
        await baza.create_schema()
        rozmowy = [_rozmowa() for _ in range(2)]
        teraz = utcnow()
        stare = Run(conversation_id=rozmowy[0].id, priorytet=0, created_at=teraz - timedelta(seconds=60))
        pilne = Run(conversation_id=rozmowy[1].id, priorytet=10, created_at=teraz)
        async with baza.session() as sesja:
            sesja.add_all([*rozmowy, stare, pilne])
        assert await kolejka_zadan.pozycja(baza, stare, waga_priorytetu_s=30) == 2
        assert await kolejka_zadan.pozycja(baza, pilne, waga_priorytetu_s=30) == 1
        assert await kolejka_zadan.pozycja(baza, pilne, waga_priorytetu_s=0) == 2
        await baza.close()

    asyncio.run(scenariusz())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
