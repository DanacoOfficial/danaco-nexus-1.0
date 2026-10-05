"""Kontrole „usuwanie danych Sync” i „serwer Sync Nexus One” (nexus.kontrole.usuwanie_sync)."""

from __future__ import annotations

import asyncio
import uuid
from datetime import timedelta
from pathlib import Path

import httpx
import pytest

from nexus.config import Settings
from nexus.db import Database, utcnow
from nexus.kontrole import usuwanie_sync
from nexus.models.nexus_one import UsuniecieSync


@pytest.fixture
def ustawienia(tmp_path: Path) -> Settings:
    sekret = tmp_path / "nexus-one-sync-sekret"
    sekret.write_text("sekret-testowy\n", encoding="utf-8")
    return Settings(
        data_dir=tmp_path / "dane",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        sync_nexus_one_url="http://127.0.0.1:8960",
        sync_nexus_one_sekret_file=sekret,
    )


def _wpisy(ustawienia: Settings, *wieki_h: int) -> None:
    async def run() -> None:
        database = Database(ustawienia.database_url)
        await database.create_schema()
        async with database.session() as session:
            for wiek in wieki_h:
                session.add(
                    UsuniecieSync(
                        owner_id=uuid.uuid4(),
                        utworzone_at=utcnow() - timedelta(hours=wiek),
                        nastepna_at=utcnow() + timedelta(hours=1),
                    )
                )
        await database.close()

    asyncio.run(run())


def test_pusta_kolejka(ustawienia: Settings) -> None:
    _wpisy(ustawienia)
    wynik = asyncio.run(usuwanie_sync.check_kolejka_usuniec_sync(ustawienia))
    assert wynik.ok and not wynik.ostrzezenie


def test_swieze_wpisy_to_ostrzezenie(ustawienia: Settings) -> None:
    _wpisy(ustawienia, 1, 5)
    wynik = asyncio.run(usuwanie_sync.check_kolejka_usuniec_sync(ustawienia))
    assert wynik.ok and wynik.ostrzezenie and "2 kont" in wynik.detail


def test_zalegle_wpisy_to_blad(ustawienia: Settings) -> None:
    _wpisy(ustawienia, 1, usuwanie_sync.ALARM_PO_H + 1)
    wynik = asyncio.run(usuwanie_sync.check_kolejka_usuniec_sync(ustawienia))
    assert not wynik.ok and "1 usuniętych kont" in wynik.detail


def _odpowiedz(monkeypatch: pytest.MonkeyPatch, kod: int, tresc: object) -> list[str]:
    adresy: list[str] = []

    def atrapa(adres: str, **_: object) -> httpx.Response:
        adresy.append(adres)
        return httpx.Response(kod, json=tresc)

    monkeypatch.setattr(usuwanie_sync.httpx, "get", atrapa)
    return adresy


def test_serwer_sync_odpowiada(ustawienia: Settings, monkeypatch: pytest.MonkeyPatch) -> None:
    adresy = _odpowiedz(monkeypatch, 200, {"status": "ok"})
    wynik = usuwanie_sync.check_serwer_sync(ustawienia)
    assert adresy == ["http://127.0.0.1:8960/health/live"]
    assert wynik.ok and not wynik.ostrzezenie


@pytest.mark.parametrize(
    ("kod", "tresc"),
    [(404, {"ok": False, "kod": "nie-ma"}), (200, {"ok": True, "serwer": "danaco-nexus"}), (200, ["ok"])],
)
def test_inna_usluga_na_porcie_sync_to_ostrzezenie(
    ustawienia: Settings, monkeypatch: pytest.MonkeyPatch, kod: int, tresc: object
) -> None:
    _odpowiedz(monkeypatch, kod, tresc)
    wynik = usuwanie_sync.check_serwer_sync(ustawienia)
    assert wynik.ok and wynik.ostrzezenie and "nie odpowiada serwer Sync" in wynik.detail


def test_bez_sekretu_nie_dotyczy(ustawienia: Settings, tmp_path: Path) -> None:
    ustawienia.sync_nexus_one_sekret_file = tmp_path / "brak"
    wynik = usuwanie_sync.check_serwer_sync(ustawienia)
    assert wynik.ok and "wyłączona" in wynik.detail
