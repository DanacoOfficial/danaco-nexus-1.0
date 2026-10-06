"""Usunięcie konta woła serwer Sync Nexus One; jego awaria nie blokuje usunięcia i jest ponawiana."""

from __future__ import annotations

import asyncio
import stat
import uuid
from datetime import timedelta
from pathlib import Path

import httpx
import pytest
from sqlalchemy import select

from nexus import cli, nexus_one_sync
from nexus.config import Settings
from nexus.db import Conversation, Database, utcnow
from nexus.models.nexus_one import UsuniecieSync
from nexus.usuwanie_konta import usun_dane_konta

SEKRET = "sekret-wspolny-testowy"


@pytest.fixture
def ustawienia(tmp_path: Path) -> Settings:
    sekret = tmp_path / "nexus-one-sync-sekret"
    sekret.write_text(SEKRET + "\n", encoding="utf-8")
    return Settings(
        data_dir=tmp_path / "dane",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        chmura_url="",
        qdrant_url="http://127.0.0.1:1",
        sync_nexus_one_url="http://127.0.0.1:8960",
        sync_nexus_one_sekret_file=sekret,
    )


class Atrapa:
    """Serwer Sync: zapisuje żądania i odpowiada kolejnymi kodami z listy."""

    def __init__(self, *kody: int) -> None:
        self.kody = list(kody)
        self.zadania: list[httpx.Request] = []

    def transport(self) -> httpx.MockTransport:
        def obsluz(zadanie: httpx.Request) -> httpx.Response:
            self.zadania.append(zadanie)
            return httpx.Response(self.kody.pop(0) if len(self.kody) > 1 else self.kody[0])

        return httpx.MockTransport(obsluz)


async def _baza(ustawienia: Settings) -> Database:
    database = Database(ustawienia.database_url)
    await database.create_schema()
    return database


async def _kolejka(database: Database) -> list[UsuniecieSync]:
    async with database.session() as session:
        return list((await session.scalars(select(UsuniecieSync))).all())


def test_usuniecie_konta_wola_serwer_sync_z_sekretem(ustawienia: Settings) -> None:
    async def run() -> None:
        database = await _baza(ustawienia)
        konto = uuid.uuid4()
        async with database.session() as session:
            session.add(Conversation(owner_id=konto))
        atrapa = Atrapa(204)
        await usun_dane_konta(ustawienia, database, konto, atrapa.transport())
        assert [(z.method, z.url.path) for z in atrapa.zadania] == [
            ("POST", f"/wewnetrzne/konta/{konto}/usun")
        ]
        assert atrapa.zadania[0].headers["x-nexus-one-sekret"] == SEKRET
        assert atrapa.zadania[0].url.port == 8960
        assert await _kolejka(database) == []
        await database.close()

    asyncio.run(run())


def test_odpowiedz_404_nie_potwierdza_usuniecia(ustawienia: Settings) -> None:
    """404 daje usługa bez punktu usuwania (03.10.2026: diagnostyka na porcie Sync) — wpis zostaje."""

    async def run() -> None:
        database = await _baza(ustawienia)
        konto = uuid.uuid4()
        assert not await nexus_one_sync.zglos_usuniecie(ustawienia, database, konto, Atrapa(404).transport())
        wpis = (await _kolejka(database))[0]
        assert wpis.owner_id == konto and "404" in wpis.ostatni_blad

        async with database.session() as session:
            (await session.get(UsuniecieSync, konto)).nastepna_at = utcnow() - timedelta(minutes=1)
        wynik = await nexus_one_sync.ponow_oczekujace(ustawienia, database, Atrapa(404).transport())
        assert wynik == {"wykonane": 0, "oczekujace": 1}
        assert (await _kolejka(database))[0].proby == 1
        await database.close()

    asyncio.run(run())


@pytest.mark.parametrize("kod", [200, 202, 204])
def test_potwierdzenie_serwera_sync_zdejmuje_wpis(ustawienia: Settings, kod: int) -> None:
    async def run() -> None:
        database = await _baza(ustawienia)
        assert await nexus_one_sync.zglos_usuniecie(
            ustawienia, database, uuid.uuid4(), Atrapa(kod).transport()
        )
        assert await _kolejka(database) == []
        await database.close()

    asyncio.run(run())


def test_bez_sekretu_integracja_jest_wylaczona(ustawienia: Settings, tmp_path: Path) -> None:
    ustawienia.sync_nexus_one_sekret_file = tmp_path / "brak"

    async def run() -> None:
        database = await _baza(ustawienia)
        atrapa = Atrapa(204)
        await usun_dane_konta(ustawienia, database, uuid.uuid4(), atrapa.transport())
        assert atrapa.zadania == [] and await _kolejka(database) == []
        await database.close()

    asyncio.run(run())


@pytest.mark.parametrize("awaria", [500, "polaczenie"])
def test_awaria_sync_nie_blokuje_usuniecia_i_jest_ponawiana(ustawienia: Settings, awaria) -> None:
    def pada(zadanie: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("serwer Sync nie odpowiada", request=zadanie)

    async def run() -> None:
        database = await _baza(ustawienia)
        konto = uuid.uuid4()
        async with database.session() as session:
            session.add(Conversation(owner_id=konto))
        transport = httpx.MockTransport(pada) if awaria == "polaczenie" else Atrapa(awaria).transport()
        wynik = await usun_dane_konta(ustawienia, database, konto, transport)
        assert wynik["rozmowy"] == 1, "dane w Nexusie zostały usunięte mimo awarii Sync"
        wpis = (await _kolejka(database))[0]
        assert wpis.owner_id == konto and wpis.proby == 0 and wpis.ostatni_blad
        assert wpis.nastepna_at > utcnow()

        # Przed terminem nic się nie dzieje; po terminie nieudana próba odkłada wpis dalej.
        atrapa = Atrapa(500)
        assert await nexus_one_sync.ponow_oczekujace(ustawienia, database, atrapa.transport()) == {
            "wykonane": 0,
            "oczekujace": 1,
        }
        assert atrapa.zadania == []
        async with database.session() as session:
            (await session.get(UsuniecieSync, konto)).nastepna_at = utcnow() - timedelta(minutes=1)
        await nexus_one_sync.ponow_oczekujace(ustawienia, database, atrapa.transport())
        wpis = (await _kolejka(database))[0]
        assert wpis.proby == 1 and wpis.nastepna_at > utcnow()

        # Serwer wrócił: następna próba kasuje wpis z kolejki.
        async with database.session() as session:
            (await session.get(UsuniecieSync, konto)).nastepna_at = utcnow() - timedelta(minutes=1)
        zdrowy = Atrapa(204)
        assert await nexus_one_sync.ponow_oczekujace(ustawienia, database, zdrowy.transport()) == {
            "wykonane": 1,
            "oczekujace": 0,
        }
        assert zdrowy.zadania[0].url.path == f"/wewnetrzne/konta/{konto}/usun"
        await database.close()

    asyncio.run(run())


def test_bez_sekretu_ponowienia_nie_wysylaja_pustego_naglowka(ustawienia: Settings, tmp_path: Path) -> None:
    async def run() -> None:
        database = await _baza(ustawienia)
        async with database.session() as session:
            session.add(UsuniecieSync(owner_id=uuid.uuid4(), nastepna_at=utcnow() - timedelta(hours=1)))
        ustawienia.sync_nexus_one_sekret_file = tmp_path / "brak"
        atrapa = Atrapa(204)
        wynik = await nexus_one_sync.ponow_oczekujace(ustawienia, database, atrapa.transport())
        assert wynik == {"wykonane": 0, "oczekujace": 1} and atrapa.zadania == []
        await database.close()

    asyncio.run(run())


def test_wpis_zostaje_w_kolejce_po_maksymalnej_liczbie_prob(ustawienia: Settings) -> None:
    """Po MAKS_PROB próbach wpis nie znika: dane usuniętego konta czekają, a kontrola alarmuje."""

    async def run() -> None:
        database = await _baza(ustawienia)
        konto = uuid.uuid4()
        async with database.session() as session:
            session.add(
                UsuniecieSync(
                    owner_id=konto,
                    proby=nexus_one_sync.MAKS_PROB - 1,
                    nastepna_at=utcnow() - timedelta(hours=1),
                )
            )
        await nexus_one_sync.ponow_oczekujace(ustawienia, database, Atrapa(500).transport())
        wpis = (await _kolejka(database))[0]
        assert wpis.proby == nexus_one_sync.MAKS_PROB
        assert timedelta(hours=23) < wpis.nastepna_at - utcnow() <= timedelta(hours=24)

        # Następna próba po przerwie dalej działa i po potwierdzeniu zdejmuje wpis.
        async with database.session() as session:
            (await session.get(UsuniecieSync, konto)).nastepna_at = utcnow() - timedelta(minutes=1)
        wynik = await nexus_one_sync.ponow_oczekujace(ustawienia, database, Atrapa(204).transport())
        assert wynik == {"wykonane": 1, "oczekujace": 0}
        await database.close()

    asyncio.run(run())


def test_cli_zaklada_i_rotuje_sekret_z_prawami_600(ustawienia: Settings, tmp_path: Path, monkeypatch) -> None:
    plik = tmp_path / "konfiguracja" / "sekret"
    ustawienia.sync_nexus_one_sekret_file = plik
    monkeypatch.setattr(cli, "get_settings", lambda: ustawienia)
    assert "nie jest ustawiony" in cli._sekret_sync("pokaz")
    assert "Zapisano" in cli._sekret_sync("zaloz")
    pierwszy = plik.read_text(encoding="utf-8")
    assert stat.S_IMODE(plik.stat().st_mode) == 0o600 and len(pierwszy.strip()) >= 48
    assert "jest ustawiony" in cli._sekret_sync("zaloz") and plik.read_text(encoding="utf-8") == pierwszy
    assert "Zapisano" in cli._sekret_sync("rotuj") and plik.read_text(encoding="utf-8") != pierwszy
    assert not plik.with_name("sekret.nowy").exists()
