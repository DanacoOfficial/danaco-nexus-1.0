# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_likeness.py
# Responsibility:   Implements test_likeness.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zgoda na przetwarzanie wizerunku: rejestr zgód, kontrola programów twarzy, wycofanie, usunięcie.

Programy do twarzy przetwarzają dane biometryczne (art. 9 RODO), więc agent uruchamia je dopiero po zgodzie
konta zapisanej w rejestrze (kto, kiedy, wersja treści). Wycofanie blokuje programy i usuwa pliki zostawione
przez programy twarzy; razem z kontem znika cały rejestr zgód.
"""

from __future__ import annotations

import asyncio
import io
import threading
import uuid
from pathlib import Path

import pytest
from sqlalchemy import func, select

from nexus import audit as audyt
from nexus import likeness as wizerunek
from nexus.config import Settings
from nexus.db import Database, StoredFile
from nexus.deletion_accounts import usun_dane_konta
from nexus.models.audit import WpisAudytu
from nexus.models.consents import Zgoda
from nexus.storage import DiskFileStorage
from nexus.tools.base import ToolContext, ToolError


@pytest.fixture
def ustawienia(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "dane",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        chmura_url="",
        qdrant_url="http://127.0.0.1:1",
    )


@pytest.mark.parametrize(
    "polecenie",
    [
        "danaco-twarze",
        "python-twarze",
        "python-awatar-facefusion",
        "bash -c 'danaco-twarze przywroc.py portret.jpg'",
        "/opt/test-programs/images/twarze/srodowisko/bin/python",
        "/opt/test-programs/video/awatary/musetalk/bin/python",
    ],
)
def test_rozpoznaje_programy_twarzy(polecenie: str) -> None:
    assert wizerunek.dotyczy_twarzy(polecenie)


@pytest.mark.parametrize("polecenie", ["realesrgan", "rembg", "convert", "python-dzwiek", "python-twarzowy"])
def test_inne_programy_nie_wymagaja_zgody(polecenie: str) -> None:
    assert not wizerunek.dotyczy_twarzy(polecenie)


def test_skrypt_wolajacy_program_twarzy_tez_wymaga_zgody() -> None:
    assert wizerunek.dotyczy_twarzy("bash", "skrypt.sh", "#!/bin/sh\npython-awatar-wav2lip --face a.mp4\n")


def test_agent_bez_zgody_dostaje_odmowe_z_znacznikiem(tmp_path: Path) -> None:
    from nexus.tools import programs as programy

    ctx = ToolContext(
        Settings(data_dir=tmp_path / "dane"),
        uuid.uuid4(),
        resolve_file=lambda _id: (_ for _ in ()).throw(AssertionError("plik nie powinien być czytany")),
        cancel=threading.Event(),
        progress=lambda _t: None,
        owner_id=uuid.uuid4(),
        opis_przed_uzyciem=True,
        zgoda_wizerunku=lambda: False,
    )
    assert not ctx.zgoda_na_wizerunek()
    with pytest.raises(ToolError) as blad:
        programy.run_program(ctx, programy.UruchomInput(polecenie="danaco-twarze", argumenty=["-c", "1"]))
    assert str(blad.value).startswith(wizerunek.ZNACZNIK_ODMOWY)


def test_agent_bez_wywolania_zgody_nie_ma_zgody(tmp_path: Path) -> None:
    """Kontekst agenta bez funkcji zgody (na przykład pominięta w wiązaniu) traktuje brak zgody jak odmowę."""
    ctx = ToolContext(
        Settings(data_dir=tmp_path / "dane"),
        uuid.uuid4(),
        resolve_file=lambda _id: None,  # type: ignore[arg-type,return-value]
        cancel=threading.Event(),
        progress=lambda _t: None,
        owner_id=uuid.uuid4(),
        opis_przed_uzyciem=True,
    )
    assert not ctx.zgoda_na_wizerunek()


def test_zgoda_wycofanie_i_dane_biometryczne(ustawienia: Settings) -> None:
    async def run() -> None:
        database = Database(ustawienia.database_url)
        await database.create_schema()
        magazyn = DiskFileStorage(ustawienia.files_dir)
        konto, inne = uuid.uuid4(), uuid.uuid4()

        assert not await wizerunek.zgoda_aktualna(database, konto)
        with pytest.raises(ValueError):
            await wizerunek.udziel(database, konto, "stara-wersja")
        await wizerunek.udziel(database, konto, wizerunek.WERSJA_TRESCI)
        await wizerunek.udziel(database, konto, wizerunek.WERSJA_TRESCI)  # powtórzenie nie dubluje wpisu
        assert await wizerunek.zgoda_aktualna(database, konto)
        assert not await wizerunek.zgoda_aktualna(database, inne), "zgoda jest per konto"

        sciezki: dict[str, Path] = {}
        pliki = ((konto, "twarz0.png", True), (konto, "raport.txt", False), (inne, "twarz1.png", True))
        for wlasciciel, nazwa, biometryczny in pliki:
            plik_id, wzgledna, rozmiar, skrot = magazyn.save_stream(io.BytesIO(b"dane"), nazwa, 10**6)
            async with database.session() as session:
                session.add(
                    StoredFile(
                        id=plik_id,
                        owner_id=wlasciciel,
                        origin="result",
                        name=nazwa,
                        mime="application/octet-stream",
                        size=rozmiar,
                        sha256=skrot,
                        storage_path=wzgledna,
                        meta={wizerunek.POLE_META: True} if biometryczny else {},
                    )
                )
            sciezki[f"{wlasciciel}:{nazwa}"] = magazyn.root / wzgledna

        usuniete = await wizerunek.wycofaj(ustawienia, database, konto)

        assert usuniete == 1
        assert not await wizerunek.zgoda_aktualna(database, konto)
        assert not sciezki[f"{konto}:twarz0.png"].exists(), "wzorce twarzy konta znikają z dysku"
        assert sciezki[f"{konto}:raport.txt"].is_file(), "zwykłe pliki zostają"
        assert sciezki[f"{inne}:twarz1.png"].is_file(), "cudze pliki zostają"
        async with database.session() as session:
            dzialania = {
                w.dzialanie
                for w in (await session.scalars(select(WpisAudytu).where(WpisAudytu.owner_id == konto))).all()
            }
            wiersz = (await session.scalars(select(Zgoda).where(Zgoda.owner_id == konto))).one()
        assert dzialania == {audyt.ZGODA_WIZERUNEK_UDZIELONA, audyt.ZGODA_WIZERUNEK_WYCOFANA}
        assert wiersz.wycofana_at is not None and wiersz.wersja_tresci == wizerunek.WERSJA_TRESCI
        # Po wycofaniu można zgodzić się ponownie (nowy wiersz rejestru).
        await wizerunek.udziel(database, konto, wizerunek.WERSJA_TRESCI)
        assert await wizerunek.zgoda_aktualna(database, konto)
        await database.close()

    asyncio.run(run())


def test_usuniecie_konta_kasuje_rejestr_zgod(ustawienia: Settings) -> None:
    async def run() -> None:
        database = Database(ustawienia.database_url)
        await database.create_schema()
        konto, inne = uuid.uuid4(), uuid.uuid4()
        await wizerunek.udziel(database, konto, wizerunek.WERSJA_TRESCI)
        await wizerunek.udziel(database, inne, wizerunek.WERSJA_TRESCI)

        await usun_dane_konta(ustawienia, database, konto)

        async with database.session() as session:
            pozostale = (await session.scalars(select(Zgoda.owner_id))).all()
            liczba = await session.scalar(select(func.count()).select_from(Zgoda))
        assert pozostale == [inne] and liczba == 1
        await database.close()

    asyncio.run(run())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
