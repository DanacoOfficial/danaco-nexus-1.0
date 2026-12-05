# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_tasks_modules.py
# Responsibility:   Implements test_tasks_modules.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zadania modułów twórczych w bazie: kolejka, odzyskiwanie po restarcie, wykonanie w procesie media."""

from __future__ import annotations

import io
import uuid
from datetime import timedelta
from pathlib import Path

import pytest
from sqlalchemy import select

from nexus import process_media as proces_media
from nexus.config import Settings
from nexus.creative import tasks as zadania
from nexus.db import Database, StoredFile, utcnow
from nexus.file_service import FileService
from nexus.models.creative import (
    STAN_ANULOWANE,
    STAN_BLAD,
    STAN_GOTOWE,
    STAN_OCZEKUJE,
    STAN_WYKONYWANE,
    ZadanieModulu,
)
from nexus.tools.base import OutputFile, ToolContext, ToolHandler, ToolInput, ToolRegistry, ToolResult


@pytest.fixture
async def baza(tmp_path: Path) -> Database:
    database = Database(f"sqlite+aiosqlite:///{tmp_path}/zadania.db")
    await database.create_schema()
    yield database
    await database.close()


async def _zapisz(baza: Database, **pola: object) -> ZadanieModulu:
    wlasciciel = uuid.uuid4()
    zadanie = ZadanieModulu(owner_id=wlasciciel, konto_id=wlasciciel, **{"kind": "upscale_image", **pola})
    async with baza.session() as sesja:
        sesja.add(zadanie)
    return zadanie


async def _odczytaj(baza: Database, zadanie: ZadanieModulu) -> ZadanieModulu:
    async with baza.session() as sesja:
        odczytane = await sesja.get(ZadanieModulu, zadanie.id)
    assert odczytane is not None
    return odczytane


def test_klient_widzi_oczekujace_zadanie_jako_trwajace() -> None:
    oczekujace = ZadanieModulu(
        id=uuid.uuid4(), kind="upscale_image", status=STAN_OCZEKUJE, progress="", error=""
    )
    gotowe = ZadanieModulu(id=uuid.uuid4(), kind="upscale_image", status=STAN_GOTOWE, progress="", error="")

    assert zadania.payload(oczekujace)["status"] == "running"
    assert zadania.payload(gotowe)["status"] == "done"
    assert zadania.payload(oczekujace)["id"] == oczekujace.id.hex


async def test_pobranie_przejmuje_najstarsze_oczekujace_zadanie_tylko_raz(baza: Database) -> None:
    starsze = await _zapisz(baza, created_at=utcnow() - timedelta(minutes=5))
    mlodsze = await _zapisz(baza)

    pierwsze = await zadania.pobierz_nastepne(baza, "proces-a")
    drugie = await zadania.pobierz_nastepne(baza, "proces-b")
    trzecie = await zadania.pobierz_nastepne(baza, "proces-c")

    assert (pierwsze, drugie, trzecie) == (starsze.id, mlodsze.id, None)
    przejete = await _odczytaj(baza, starsze)
    assert przejete.status == STAN_WYKONYWANE and przejete.worker_id == "proces-a"


async def test_zadanie_bez_sygnalu_zycia_wraca_do_kolejki_a_potem_konczy_sie_bledem(baza: Database) -> None:
    porzucone = await _zapisz(
        baza, status=STAN_WYKONYWANE, worker_id="padniety", heartbeat_at=utcnow() - timedelta(minutes=10)
    )

    for _ in range(zadania.MAX_WZNOWIEN):
        assert await zadania.odzyskaj_porzucone(baza, set()) == 1
        assert (await _odczytaj(baza, porzucone)).status == STAN_OCZEKUJE
        assert await zadania.pobierz_nastepne(baza, "nastepny") == porzucone.id
        async with baza.session() as sesja:
            (await sesja.get(ZadanieModulu, porzucone.id)).heartbeat_at = utcnow() - timedelta(minutes=10)

    assert await zadania.odzyskaj_porzucone(baza, set()) == 1
    zamkniete = await _odczytaj(baza, porzucone)
    assert zamkniete.status == STAN_BLAD and zamkniete.error == zadania.POWOD_PRZERWANIA


async def test_odzyskiwanie_pomija_zadania_wykonywane_przez_ten_proces(baza: Database) -> None:
    wlasne = await _zapisz(
        baza, status=STAN_WYKONYWANE, worker_id="ja", heartbeat_at=utcnow() - timedelta(hours=1)
    )

    assert await zadania.odzyskaj_porzucone(baza, {wlasne.id}) == 0
    assert (await _odczytaj(baza, wlasne)).status == STAN_WYKONYWANE


async def test_zakonczenie_nie_nadpisuje_zadania_przejetego_przez_inny_proces(baza: Database) -> None:
    zadanie = await _zapisz(baza, status=STAN_WYKONYWANE, worker_id="nowy")

    zapisane = await zadania.zakoncz(
        baza, zadanie.id, "stary", status=STAN_GOTOWE, wynik={"summary": "x"}, blad="", postep=""
    )

    assert zapisane is False
    assert (await _odczytaj(baza, zadanie)).status == STAN_WYKONYWANE


async def test_sygnal_zycia_zapisuje_postep_i_zwraca_prosbe_o_anulowanie(baza: Database) -> None:
    zadanie = await _zapisz(baza, status=STAN_WYKONYWANE, worker_id="ja")

    assert await zadania.sygnal_zycia(baza, zadanie.id, "ja", "połowa") is False
    async with baza.session() as sesja:
        (await sesja.get(ZadanieModulu, zadanie.id)).cancel_requested = True
    assert await zadania.sygnal_zycia(baza, zadanie.id, "ja", "prawie") is True
    odczytane = await _odczytaj(baza, zadanie)
    assert odczytane.progress == "prawie" and odczytane.heartbeat_at is not None


async def test_stare_zakonczone_zadania_sa_usuwane_a_trwajace_zostaja(baza: Database) -> None:
    dawno = utcnow() - zadania.ZAKONCZONE_PRZECHOWYWANE - timedelta(minutes=1)
    stare = await _zapisz(baza, status=STAN_GOTOWE, finished_at=dawno)
    swieze = await _zapisz(baza, status=STAN_GOTOWE, finished_at=utcnow())
    trwajace = await _zapisz(baza, status=STAN_WYKONYWANE)

    assert await zadania.usun_stare(baza) == 1
    async with baza.session() as sesja:
        assert await sesja.get(ZadanieModulu, stare.id) is None
        assert await sesja.get(ZadanieModulu, swieze.id) is not None
        assert await sesja.get(ZadanieModulu, trwajace.id) is not None


class WejscieProbne(ToolInput):
    liczba: int = 1


def _rejestr(handler: ToolHandler) -> ToolRegistry:
    rejestr = ToolRegistry()
    rejestr.register("narzedzie_probne", "Narzędzie próbne.", WejscieProbne)(handler)
    return rejestr


@pytest.fixture
def proces(tmp_path: Path, baza: Database) -> proces_media.ProcesMedia:
    ustawienia = Settings(data_dir=tmp_path / "dane", database_url=str(baza.engine.url))
    return proces_media.ProcesMedia(ustawienia, baza)


async def test_proces_media_wykonuje_narzedzie_i_zapisuje_wynik(
    proces: proces_media.ProcesMedia, baza: Database, monkeypatch: pytest.MonkeyPatch
) -> None:
    def narzedzie(kontekst: ToolContext, wejscie: WejscieProbne) -> ToolResult:
        return ToolResult(data={"liczba": wejscie.liczba}, summary="gotowe")

    monkeypatch.setattr(proces_media, "registry", _rejestr(narzedzie))
    zadanie = await _zapisz(
        baza,
        kind="narzedzie_probne",
        arguments={"liczba": 7},
        status=STAN_WYKONYWANE,
        worker_id=proces._worker_id,
    )

    await proces._wykonaj_zadanie(zadanie.id)

    gotowe = await _odczytaj(baza, zadanie)
    assert gotowe.status == STAN_GOTOWE and gotowe.finished_at is not None
    assert gotowe.result == {"summary": "gotowe", "files": [], "data": {"liczba": 7}}


async def test_proces_media_zapisuje_blad_narzedzia_bez_wnetrza_serwera(
    proces: proces_media.ProcesMedia, baza: Database, monkeypatch: pytest.MonkeyPatch
) -> None:
    def narzedzie(kontekst: ToolContext, wejscie: WejscieProbne) -> ToolResult:
        raise RuntimeError("/sekretna/sciezka/na/serwerze")

    monkeypatch.setattr(proces_media, "registry", _rejestr(narzedzie))
    zadanie = await _zapisz(
        baza, kind="narzedzie_probne", status=STAN_WYKONYWANE, worker_id=proces._worker_id
    )

    await proces._wykonaj_zadanie(zadanie.id)

    nieudane = await _odczytaj(baza, zadanie)
    assert nieudane.status == STAN_BLAD
    assert "sekretna" not in nieudane.error and str(zadanie.id)[:8] in nieudane.error


async def test_prosba_o_anulowanie_konczy_zadanie_jako_anulowane(
    proces: proces_media.ProcesMedia, baza: Database, monkeypatch: pytest.MonkeyPatch
) -> None:
    def narzedzie(kontekst: ToolContext, wejscie: WejscieProbne) -> ToolResult:
        kontekst.cancel.set()
        return ToolResult(data={}, summary="przerwane")

    monkeypatch.setattr(proces_media, "registry", _rejestr(narzedzie))
    zadanie = await _zapisz(
        baza, kind="narzedzie_probne", status=STAN_WYKONYWANE, worker_id=proces._worker_id
    )

    await proces._wykonaj_zadanie(zadanie.id)

    assert (await _odczytaj(baza, zadanie)).status == STAN_ANULOWANE


async def test_wynik_nieprzyjety_przez_baze_nie_zostawia_plikow(
    proces: proces_media.ProcesMedia, baza: Database, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Zadanie przejęte przez inny proces: pliki zapisane przez to wykonanie znikają z magazynu i bazy."""

    def narzedzie(kontekst: ToolContext, wejscie: WejscieProbne) -> ToolResult:
        return ToolResult(data={}, summary="gotowe")

    zadanie = await _zapisz(
        baza, kind="narzedzie_probne", status=STAN_WYKONYWANE, worker_id=proces._worker_id
    )
    magazyn = proces._storage

    async def zapisz_wynik(
        self: FileService,
        run_id: uuid.UUID | None,
        conversation_id: uuid.UUID | None,
        outputs: list[OutputFile],
    ) -> list[dict[str, object]]:
        plik_id, klucz, rozmiar, suma = magazyn.save_stream(io.BytesIO(b"wynik"), "wynik.txt", 1000)
        async with baza.session() as sesja:
            sesja.add(
                StoredFile(
                    id=plik_id,
                    owner_id=zadanie.owner_id,
                    origin="result",
                    name="wynik.txt",
                    mime="text/plain",
                    size=rozmiar,
                    sha256=suma,
                    storage_path=klucz,
                    meta={},
                )
            )
        return [{"id": str(plik_id), "name": "wynik.txt", "mime": "text/plain", "size": rozmiar}]

    async def przejete(*_: object, **__: object) -> bool:
        return False

    monkeypatch.setattr(proces_media, "registry", _rejestr(narzedzie))
    monkeypatch.setattr(FileService, "store_outputs", zapisz_wynik)
    monkeypatch.setattr(zadania, "zakoncz", przejete)

    await proces._wykonaj_zadanie(zadanie.id)

    async with baza.session() as sesja:
        assert (await sesja.scalars(select(StoredFile))).all() == []
    assert [sciezka for sciezka in proces._settings.files_dir.rglob("*") if sciezka.is_file()] == []

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
