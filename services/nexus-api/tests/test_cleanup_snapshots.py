# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_cleanup_snapshots.py
# Responsibility:   Implements test_cleanup_snapshots.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Proces porządków (zdarzenia, katalogi robocze, osierocone pliki) i migawki zapisów sesji CLI."""

from __future__ import annotations

import asyncio
import io
import os
import tarfile
import time
import uuid
from datetime import timedelta
from pathlib import Path

import pytest
from sqlalchemy import select

from nexus import snapshots_session as migawki_sesji
from nexus.config import Settings
from nexus.db import Conversation, Database, Run, RunEvent, StoredFile, utcnow
from nexus.process_cleanup import (
    ZNACZNIK_BEZ_ROZMOWY,
    oznacz_pliki_bez_rozmowy,
    usun_osierocone_pliki,
    usun_stare_katalogi_robocze,
    usun_stare_zdarzenia,
    usun_wektory_bez_pliku,
    wykonaj_porzadki,
)
from nexus.storage import PREFIKS_SESJI_CLI, DiskFileStorage


def _ustawienia(tmp_path: Path, **pola: object) -> Settings:
    return Settings(
        data_dir=tmp_path / "dane",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'k.db').as_posix()}",
        claude_profile_dir=tmp_path / "profil",
        **pola,  # type: ignore[arg-type]
    )


def test_stare_zdarzenia_zostaja_tylko_kluczowe_i_tylko_zakonczonych(tmp_path: Path) -> None:
    ustawienia = _ustawienia(tmp_path, porzadki_zdarzenia_dni=30)

    async def scenariusz() -> None:
        baza = Database(ustawienia.database_url)
        await baza.create_schema()
        rozmowa = Conversation(id=uuid.uuid4(), owner_id=uuid.uuid4(), title="R")
        stare = utcnow() - timedelta(days=40)
        zakonczony = Run(id=uuid.uuid4(), conversation_id=rozmowa.id, status="done")
        trwajacy = Run(id=uuid.uuid4(), conversation_id=rozmowa.id, status="running")
        async with baza.session() as sesja:
            sesja.add_all([rozmowa, zakonczony, trwajacy])
            sesja.add_all(
                RunEvent(run_id=run.id, type=typ, data={}, created_at=data)
                for run in (zakonczony, trwajacy)
                for typ, data in (
                    ("text.delta", stare),
                    ("tool.started", stare),
                    ("run.started", stare),
                    ("run.completed", stare),
                    ("text.delta", utcnow()),
                )
            )
        assert await usun_stare_zdarzenia(ustawienia, baza) == 2
        async with baza.session() as sesja:
            pozostale = (await sesja.execute(select(RunEvent.run_id, RunEvent.type))).all()
        zakonczone = sorted(typ for run_id, typ in pozostale if run_id == zakonczony.id)
        assert zakonczone == ["run.completed", "run.started", "text.delta"]
        assert len([1 for run_id, _ in pozostale if run_id == trwajacy.id]) == 5
        await baza.close()

    asyncio.run(scenariusz())


def test_katalogi_robocze_znikaja_po_czasie_najdluzszego_zadania(tmp_path: Path) -> None:
    ustawienia = _ustawienia(tmp_path, run_timeout_minutes=60, run_timeout_research_minutes=120)
    ustawienia.work_dir.mkdir(parents=True)
    stary = ustawienia.work_dir / "run_abc_1"
    swiezy = ustawienia.work_dir / "run_def_2"
    for katalog in (stary, swiezy):
        katalog.mkdir()
        (katalog / "wynik.bin").write_bytes(b"x")
    dawno = time.time() - 4 * 3600
    os.utime(stary, (dawno, dawno))
    assert usun_stare_katalogi_robocze(ustawienia) == 1
    assert not stary.exists() and swiezy.exists()


def test_katalogi_robocze_poza_przedrostkami_tymczasowymi_zostaja(tmp_path: Path) -> None:
    ustawienia = _ustawienia(tmp_path, run_timeout_minutes=60, run_timeout_research_minutes=120)
    ustawienia.work_dir.mkdir(parents=True)
    dawno = time.time() - 48 * 3600
    tymczasowe = ["run_abc_1", "cli-0f", "pobrane_x", "chmura_y"]
    trwale = ["terminal-projekt", "tworczy-maski", "tlumacz", "inny"]
    for nazwa in (*tymczasowe, *trwale):
        katalog = ustawienia.work_dir / nazwa
        katalog.mkdir()
        os.utime(katalog, (dawno, dawno))
    assert usun_stare_katalogi_robocze(ustawienia) == len(tymczasowe)
    assert [n for n in tymczasowe if (ustawienia.work_dir / n).exists()] == []
    assert all((ustawienia.work_dir / n).is_dir() for n in trwale)


def test_osierocone_pliki_znikaja_po_zapasie_wieku(tmp_path: Path) -> None:
    ustawienia = _ustawienia(tmp_path, porzadki_osierocone_h=24)
    magazyn = DiskFileStorage(ustawienia.files_dir)

    async def scenariusz() -> None:
        baza = Database(ustawienia.database_url)
        await baza.create_schema()
        znany_id, znany_klucz, rozmiar, suma = magazyn.save_stream(io.BytesIO(b"a"), "a.txt", 100)
        osierocony_id, osierocony_klucz, _, _ = magazyn.save_stream(io.BytesIO(b"b"), "b.txt", 100)
        swiezy_id, swiezy_klucz, _, _ = magazyn.save_stream(io.BytesIO(b"c"), "c.txt", 100)
        async with baza.session() as sesja:
            sesja.add(
                StoredFile(
                    id=znany_id,
                    owner_id=uuid.uuid4(),
                    origin="upload",
                    name="a.txt",
                    mime="text/plain",
                    size=rozmiar,
                    sha256=suma,
                    storage_path=znany_klucz,
                    meta={},
                )
            )
        obcy = ustawienia.files_dir / "obce" / "plik.bin"
        obcy.parent.mkdir()
        obcy.write_bytes(b"d")
        dawno = time.time() - 48 * 3600
        for sciezka in (ustawienia.files_dir / znany_klucz, ustawienia.files_dir / osierocony_klucz, obcy):
            os.utime(sciezka, (dawno, dawno))
        assert await usun_osierocone_pliki(ustawienia, baza, magazyn) == 1
        assert obcy.exists(), "obiekt o kluczu spoza kształtu ab/<uuid>.<rozszerzenie> zostaje"
        assert not (ustawienia.files_dir / osierocony_klucz).exists()
        assert (ustawienia.files_dir / znany_klucz).exists()
        assert (ustawienia.files_dir / swiezy_klucz).exists(), "plik świeższy niż zapas wieku zostaje"
        assert osierocony_id != swiezy_id
        await baza.close()

    asyncio.run(scenariusz())


def test_przebieg_porzadkow_nie_zatrzymuje_sie_na_bledzie_kroku(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    ustawienia = _ustawienia(tmp_path)

    async def zepsuty(*_: object) -> int:
        raise RuntimeError("awaria kroku")

    async def bez_wektorow(*_: object) -> int:
        return 0

    monkeypatch.setattr("nexus.process_cleanup.usun_stare_zdarzenia", zepsuty)
    monkeypatch.setattr("nexus.process_cleanup.usun_wektory_bez_pliku", bez_wektorow)

    async def scenariusz() -> None:
        baza = Database(ustawienia.database_url)
        await baza.create_schema()
        wynik = await wykonaj_porzadki(ustawienia, baza, DiskFileStorage(ustawienia.files_dir))
        assert wynik["zdarzenia"] == -1
        assert wynik["katalogi_robocze"] == 0 and wynik["osierocone_pliki"] == 0
        assert wynik["pliki_bez_rozmowy_oznaczone"] == 0 and wynik["wektory_bez_pliku"] == 0
        await baza.close()

    asyncio.run(scenariusz())


def test_pliki_bez_rozmowy_sa_oznaczane_i_nie_usuwane(tmp_path: Path) -> None:
    ustawienia = _ustawienia(tmp_path, porzadki_pliki_bez_rozmowy_dni=90)
    magazyn = DiskFileStorage(ustawienia.files_dir)

    async def scenariusz() -> None:
        baza = Database(ustawienia.database_url)
        await baza.create_schema()
        stary, swiezy = utcnow() - timedelta(days=120), utcnow() - timedelta(days=5)
        rozmowa = Conversation(id=uuid.uuid4(), owner_id=uuid.uuid4(), title="R")
        pliki = {}
        for nazwa, utworzono, rozmowa_id in (
            ("stary-bez-rozmowy", stary, None),
            ("swiezy-bez-rozmowy", swiezy, None),
            ("stary-z-rozmowa", stary, rozmowa.id),
        ):
            identyfikator, klucz, rozmiar, suma = magazyn.save_stream(io.BytesIO(b"x"), f"{nazwa}.txt", 100)
            pliki[nazwa] = (identyfikator, klucz)
            async with baza.session() as sesja:
                if rozmowa_id is not None:
                    sesja.add(rozmowa)
                    await sesja.flush()
                sesja.add(
                    StoredFile(
                        id=identyfikator,
                        conversation_id=rozmowa_id,
                        owner_id=uuid.uuid4(),
                        origin="upload",
                        name=f"{nazwa}.txt",
                        mime="text/plain",
                        size=rozmiar,
                        sha256=suma,
                        storage_path=klucz,
                        meta={},
                        created_at=utworzono,
                    )
                )
        assert await oznacz_pliki_bez_rozmowy(ustawienia, baza) == 1
        assert await oznacz_pliki_bez_rozmowy(ustawienia, baza) == 0, "drugi przebieg nie oznacza ponownie"
        async with baza.session() as sesja:
            meta = {
                nazwa: (await sesja.get(StoredFile, identyfikator)).meta  # type: ignore[union-attr]
                for nazwa, (identyfikator, _klucz) in pliki.items()
            }
        assert ZNACZNIK_BEZ_ROZMOWY in meta["stary-bez-rozmowy"]
        assert ZNACZNIK_BEZ_ROZMOWY not in meta["swiezy-bez-rozmowy"]
        assert ZNACZNIK_BEZ_ROZMOWY not in meta["stary-z-rozmowa"]
        istnieja = [(ustawienia.files_dir / klucz).exists() for _id, klucz in pliki.values()]
        assert all(istnieja), "nic nie jest usuwane"
        await baza.close()

    asyncio.run(scenariusz())


def test_wektory_bez_pliku_sa_usuwane_z_bazy_wiedzy(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    ustawienia = _ustawienia(tmp_path)
    istniejacy, usuniety = uuid.uuid4(), uuid.uuid4()

    class AtrapaWiedzy:
        usuniete: list[uuid.UUID]

        def __init__(self) -> None:
            self.usuniete = []

        def file_ids(self) -> set[str]:
            return {str(istniejacy), str(usuniety)}

        def delete(self, file_id: uuid.UUID) -> None:
            self.usuniete.append(file_id)

    atrapa = AtrapaWiedzy()
    monkeypatch.setattr("nexus.knowledge.baza_wiedzy", lambda _ustawienia: atrapa)

    async def scenariusz() -> None:
        baza = Database(ustawienia.database_url)
        await baza.create_schema()
        async with baza.session() as sesja:
            sesja.add(
                StoredFile(
                    id=istniejacy,
                    owner_id=uuid.uuid4(),
                    origin="upload",
                    name="a.txt",
                    mime="text/plain",
                    size=1,
                    sha256="0" * 64,
                    storage_path="aa/a",
                    meta={},
                )
            )
        assert await usun_wektory_bez_pliku(ustawienia, baza) == 1
        assert atrapa.usuniete == [usuniety]
        await baza.close()

    asyncio.run(scenariusz())


def _zapis_sesji(profil: Path, wlasciciel: uuid.UUID, sesja: str) -> Path:
    katalog = profil / "konta" / f"k{wlasciciel.hex}" / "projects" / f"k{wlasciciel.hex}"
    (katalog / sesja).mkdir(parents=True)
    plik = katalog / f"{sesja}.jsonl"
    plik.write_text('{"type":"user"}\n', encoding="utf-8")
    (katalog / sesja / "podagent.jsonl").write_text("{}\n", encoding="utf-8")
    return plik


def test_migawka_sesji_przywraca_zapis_na_innej_maszynie(tmp_path: Path) -> None:
    magazyn = DiskFileStorage(tmp_path / "wspolny")
    wlasciciel, sesja = uuid.uuid4(), str(uuid.uuid4())
    plik = _zapis_sesji(tmp_path / "maszyna-a", wlasciciel, sesja)
    migawki_sesji.zrob_migawke(magazyn, tmp_path / "tmp-a", wlasciciel, plik)
    assert any(k.startswith(PREFIKS_SESJI_CLI) for k, _ in magazyn.list_keys())
    cel = tmp_path / "maszyna-b" / "projects"
    assert migawki_sesji.odtworz(magazyn, tmp_path / "tmp-b", wlasciciel, sesja, cel)
    assert (cel / f"{sesja}.jsonl").read_text(encoding="utf-8") == '{"type":"user"}\n'
    assert (cel / sesja / "podagent.jsonl").is_file()


def test_brak_migawki_nie_odtwarza_sesji(tmp_path: Path) -> None:
    magazyn = DiskFileStorage(tmp_path / "wspolny")
    assert not migawki_sesji.odtworz(
        magazyn, tmp_path / "tmp", uuid.uuid4(), str(uuid.uuid4()), tmp_path / "cel"
    )


def test_uszkodzona_migawka_nie_zapisuje_poza_katalogiem_sesji(tmp_path: Path) -> None:
    magazyn = DiskFileStorage(tmp_path / "wspolny")
    wlasciciel, sesja = uuid.uuid4(), str(uuid.uuid4())
    archiwum = tmp_path / "zla.tar.gz"
    with tarfile.open(archiwum, "w:gz") as tar:
        informacja = tarfile.TarInfo("../../ucieczka.txt")
        informacja.size = 3
        tar.addfile(informacja, io.BytesIO(b"zle"))
    magazyn.put_object(migawki_sesji.klucz_migawki(wlasciciel, sesja), archiwum)
    cel = tmp_path / "cel" / "projects"
    with pytest.raises(tarfile.FilterError):
        migawki_sesji.odtworz(magazyn, tmp_path / "tmp", wlasciciel, sesja, cel)
    assert not (tmp_path / "ucieczka.txt").exists()


def test_sprzatanie_migawek_usuwa_te_bez_rozmowy(tmp_path: Path) -> None:
    ustawienia = _ustawienia(tmp_path, migawki_sesji=True)
    magazyn = DiskFileStorage(tmp_path / "wspolny")
    wlasciciel = uuid.uuid4()
    zywa, martwa, swieza = str(uuid.uuid4()), str(uuid.uuid4()), str(uuid.uuid4())
    for sesja in (zywa, martwa, swieza):
        plik = _zapis_sesji(tmp_path / "maszyna", wlasciciel, sesja)
        migawki_sesji.zrob_migawke(magazyn, tmp_path / "tmp", wlasciciel, plik)
    dawno = time.time() - 2 * migawki_sesji.MINIMALNY_WIEK_SPRZATANIA_S
    for sesja in (zywa, martwa):
        sciezka = tmp_path / "wspolny" / migawki_sesji.klucz_migawki(wlasciciel, sesja)
        os.utime(sciezka, (dawno, dawno))

    async def scenariusz() -> None:
        baza = Database(ustawienia.database_url)
        await baza.create_schema()
        async with baza.session() as sesja_bazy:
            sesja_bazy.add(Conversation(owner_id=wlasciciel, title="R", claude_session_id=zywa))
        assert await migawki_sesji.sprzataj(ustawienia, baza, magazyn) == 1
        klucze = {k for k, _ in magazyn.list_keys(f"{PREFIKS_SESJI_CLI}/")}
        assert klucze == {
            migawki_sesji.klucz_migawki(wlasciciel, zywa),
            migawki_sesji.klucz_migawki(wlasciciel, swieza),
        }, "migawka młodsza niż godzina zostaje mimo braku rozmowy"
        await baza.close()

    asyncio.run(scenariusz())


def test_usuniecie_migawki_rozmowy_i_migawek_konta(tmp_path: Path) -> None:
    magazyn = DiskFileStorage(tmp_path / "wspolny")
    wlasciciel, inny = uuid.uuid4(), uuid.uuid4()
    sesje = [str(uuid.uuid4()) for _ in range(3)]
    for konto, sesja in ((wlasciciel, sesje[0]), (wlasciciel, sesje[1]), (inny, sesje[2])):
        plik = _zapis_sesji(tmp_path / "maszyna", konto, sesja)
        migawki_sesji.zrob_migawke(magazyn, tmp_path / "tmp", konto, plik)

    migawki_sesji.usun_migawke(magazyn, wlasciciel, sesje[0])
    migawki_sesji.usun_migawke(magazyn, wlasciciel, None)
    migawki_sesji.usun_migawke(magazyn, wlasciciel, str(uuid.uuid4()))
    assert {k for k, _ in magazyn.list_keys(f"{PREFIKS_SESJI_CLI}/")} == {
        migawki_sesji.klucz_migawki(wlasciciel, sesje[1]),
        migawki_sesji.klucz_migawki(inny, sesje[2]),
    }
    assert migawki_sesji.usun_migawki_konta(magazyn, wlasciciel) == 1
    assert {k for k, _ in magazyn.list_keys(f"{PREFIKS_SESJI_CLI}/")} == {
        migawki_sesji.klucz_migawki(inny, sesje[2])
    }

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
