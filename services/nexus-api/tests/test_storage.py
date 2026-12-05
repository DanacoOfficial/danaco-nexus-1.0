# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_storage.py
# Responsibility:   Implements test_storage.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Magazyn plików: interfejs, implementacja dyskowa i S3, wybór z konfiguracji, migracja plików."""

from __future__ import annotations

import asyncio
import hashlib
import io
import os
import time
import uuid
from collections.abc import Iterator
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest
from storage_s3_help import KlientS3WPamieci

from nexus import storage as modul_magazynu
from nexus import storage_s3
from nexus.config import Settings
from nexus.db import Database, StoredFile
from nexus.migration_files import migruj_pliki
from nexus.storage import (
    DiskFileStorage,
    StorageError,
    create_storage,
    file_keys,
    sha256_of_path,
)
from nexus.storage_s3 import S3FileStorage, read_credentials

TRESC = b"zawartosc pliku testowego\n" * 100


def _rekord(sciezka: str, plik_id: uuid.UUID, tresc: bytes = TRESC) -> StoredFile:
    return StoredFile(
        id=plik_id,
        owner_id=uuid.uuid4(),
        origin="upload",
        name="a.txt",
        mime="text/plain",
        size=len(tresc),
        sha256=hashlib.sha256(tresc).hexdigest(),
        storage_path=sciezka,
        meta={},
    )


@pytest.fixture(params=["dysk", "s3"])
def magazyn(request: pytest.FixtureRequest, tmp_path: Path) -> modul_magazynu.FileStorage:
    """Te same przypadki dla obu implementacji interfejsu ``FileStorage``."""
    if request.param == "dysk":
        return DiskFileStorage(tmp_path / "pliki", tmp_path / "miniatury")
    return S3FileStorage(KlientS3WPamieci(), "kubelek", "nexus/", tmp_path / "spool")


def test_zapis_strumienia_zwraca_rozmiar_i_sume(magazyn: modul_magazynu.FileStorage) -> None:
    plik_id, klucz, rozmiar, suma = magazyn.save_stream(io.BytesIO(TRESC), "Raport.TXT", 10**6)
    assert klucz == f"{plik_id.hex[:2]}/{plik_id.hex}.txt"
    assert rozmiar == len(TRESC)
    assert suma == hashlib.sha256(TRESC).hexdigest()
    rekord = _rekord(klucz, plik_id)
    assert magazyn.exists(rekord)
    assert magazyn.read_bytes(rekord) == TRESC


def test_przekroczenie_limitu_nie_zostawia_sladu(magazyn: modul_magazynu.FileStorage) -> None:
    with pytest.raises(ValueError, match="limit"):
        magazyn.save_stream(io.BytesIO(TRESC), "duzy.bin", 100)
    assert list(file_keys(magazyn)) == []


def test_import_pliku_usuwa_zrodlo(magazyn: modul_magazynu.FileStorage, tmp_path: Path) -> None:
    zrodlo = tmp_path / "wynik.txt"
    zrodlo.write_bytes(TRESC)
    plik_id, klucz, rozmiar, suma = magazyn.import_file(zrodlo, "wynik.txt")
    assert not zrodlo.exists()
    assert (rozmiar, suma) == (len(TRESC), hashlib.sha256(TRESC).hexdigest())
    assert magazyn.read_bytes(_rekord(klucz, plik_id)) == TRESC


def test_pobranie_do_sciezki_lokalnej_i_zwolnienie(
    magazyn: modul_magazynu.FileStorage, tmp_path: Path
) -> None:
    plik_id, klucz, _, _ = magazyn.save_stream(io.BytesIO(TRESC), "a.txt", 10**6)
    rekord = _rekord(klucz, plik_id)
    katalog = tmp_path / "robocze"
    katalog.mkdir()
    lokalny = magazyn.fetch(rekord, katalog)
    assert lokalny.path.read_bytes() == TRESC
    lokalny.release()
    if isinstance(magazyn, S3FileStorage):
        assert not lokalny.path.exists()
    else:
        assert lokalny.path.exists(), "magazyn dyskowy oddaje sam plik i go nie usuwa"


def test_brak_pliku_to_wyjatek_braku(magazyn: modul_magazynu.FileStorage) -> None:
    rekord = _rekord("aa/brak.txt", uuid.uuid4())
    assert not magazyn.exists(rekord)
    with pytest.raises(FileNotFoundError):
        magazyn.fetch(rekord)


def test_podmiana_tresci_pod_tym_samym_kluczem(
    magazyn: modul_magazynu.FileStorage,
) -> None:
    plik_id, klucz, _, _ = magazyn.save_stream(io.BytesIO(TRESC), "a.txt", 10**6)
    rekord = _rekord(klucz, plik_id)
    tymczasowy = magazyn.temporary_path(rekord)
    tymczasowy.write_bytes(b"nowa tresc")
    magazyn.replace_content(rekord, tymczasowy)
    assert magazyn.read_bytes(rekord) == b"nowa tresc"
    assert not tymczasowy.exists()


def test_miniatura_jest_kasowana_razem_z_plikiem(magazyn: modul_magazynu.FileStorage) -> None:
    plik_id, klucz, _, _ = magazyn.save_stream(io.BytesIO(TRESC), "a.png", 10**6)
    assert magazyn.read_thumbnail(plik_id) is None
    magazyn.write_thumbnail(plik_id, b"jpeg")
    assert magazyn.read_thumbnail(plik_id) == b"jpeg"
    assert magazyn.thumbnail_ids() == [plik_id.hex]
    magazyn.delete(_rekord(klucz, plik_id))
    assert magazyn.read_thumbnail(plik_id) is None
    assert not magazyn.exists(_rekord(klucz, plik_id))


def test_spis_plikow_pomija_miniatury_i_migawki(magazyn: modul_magazynu.FileStorage, tmp_path: Path) -> None:
    plik_id, klucz, _, _ = magazyn.save_stream(io.BytesIO(TRESC), "a.txt", 10**6)
    magazyn.write_thumbnail(plik_id, b"jpeg")
    migawka = tmp_path / "m.tar.gz"
    migawka.write_bytes(b"x")
    magazyn.put_object(f"{modul_magazynu.PREFIKS_SESJI_CLI}/account/s.tar.gz", migawka)
    assert [k for k, _ in file_keys(magazyn)] == [klucz]
    assert any(k.startswith(modul_magazynu.PREFIKS_SESJI_CLI) for k, _ in magazyn.list_keys())


def test_obiekt_dowolny_klucz_odczyt_i_brak(magazyn: modul_magazynu.FileStorage, tmp_path: Path) -> None:
    zrodlo = tmp_path / "z.bin"
    zrodlo.write_bytes(b"abc")
    magazyn.put_object("inne/k.bin", zrodlo)
    cel = tmp_path / "cel.bin"
    assert magazyn.get_object("inne/k.bin", cel) is True
    assert cel.read_bytes() == b"abc"
    assert magazyn.get_object("inne/brak.bin", tmp_path / "nic.bin") is False


def test_wybor_magazynu_z_konfiguracji(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    ustawienia = Settings(data_dir=tmp_path / "dane")
    assert isinstance(create_storage(ustawienia), DiskFileStorage)
    zbudowano: list[Settings] = []

    def sztuczny(s: Settings) -> S3FileStorage:
        zbudowano.append(s)
        return S3FileStorage(KlientS3WPamieci(), "k", "", tmp_path / "spool")

    monkeypatch.setattr(storage_s3, "create_s3_storage", sztuczny)
    s3 = Settings(data_dir=tmp_path / "dane", storage_backend="s3", s3_prefix="nexus")
    assert isinstance(create_storage(s3), S3FileStorage)
    assert zbudowano == [s3]


def test_s3_wymaga_kubelka_i_pliku_poswiadczen(tmp_path: Path) -> None:
    with pytest.raises(StorageError, match="DANACO_NEXUS_1_S3_BUCKET"):
        storage_s3.create_s3_storage(Settings(data_dir=tmp_path, storage_backend="s3", s3_prefix="nexus"))


@pytest.mark.parametrize("prefiks", ["", "/", "  "])
def test_magazyn_s3_bez_przedrostka_nie_przechodzi_walidacji(tmp_path: Path, prefiks: str) -> None:
    with pytest.raises(ValueError, match="DANACO_NEXUS_1_S3_PREFIX"):
        Settings(data_dir=tmp_path, storage_backend="s3", s3_prefix=prefiks)


def test_poswiadczenia_z_pliku_sekretow(tmp_path: Path) -> None:
    plik = tmp_path / "s3.env"
    plik.write_text("# klucz\nACCESS_KEY_ID=abc\nSECRET_ACCESS_KEY='tajne=wartosc'\n", encoding="utf-8")
    os.chmod(plik, 0o600)
    assert read_credentials(plik) == ("abc", "tajne=wartosc")
    plik.write_text("ACCESS_KEY_ID=abc\n", encoding="utf-8")
    with pytest.raises(StorageError, match="SECRET_ACCESS_KEY"):
        read_credentials(plik)
    with pytest.raises(StorageError, match="Nie można odczytać"):
        read_credentials(tmp_path / "brak.env")


def test_prefiks_kubelka_oddziela_dane(tmp_path: Path) -> None:
    klient = KlientS3WPamieci()
    magazyn = S3FileStorage(klient, "k", "nexus/", tmp_path / "spool")
    plik_id, klucz, _, _ = magazyn.save_stream(io.BytesIO(TRESC), "a.txt", 10**6)
    assert list(klient.obiekty) == [f"nexus/{klucz}"]
    assert [k for k, _ in file_keys(magazyn)] == [klucz]


def test_spis_s3_pobiera_strony_leniwie(tmp_path: Path) -> None:
    pobrane: list[int] = []

    class KlientStronicowany(KlientS3WPamieci):
        def paginate(self, Bucket: str, Prefix: str) -> Iterator[dict[str, Any]]:  # noqa: N803
            for numer in range(3):
                pobrane.append(numer)
                yield {"Contents": [{"Key": f"k{numer}", "LastModified": datetime.now(UTC)}]}

    magazyn = S3FileStorage(KlientStronicowany(), "k", "", tmp_path / "spool")
    spis = magazyn.list_keys()
    assert next(spis)[0] == "k0"
    assert pobrane == [0], "kolejne strony są pobierane dopiero przy dalszej iteracji"
    assert [klucz for klucz, _ in spis] == ["k1", "k2"]


def test_spis_dysku_pomija_pliki_tymczasowe(tmp_path: Path) -> None:
    magazyn = DiskFileStorage(tmp_path / "pliki")
    plik_id, klucz, _, _ = magazyn.save_stream(io.BytesIO(TRESC), "a.txt", 10**6)
    rekord = _rekord(klucz, plik_id)
    magazyn.temporary_path(rekord).write_bytes(b"zapis w toku")
    assert [k for k, _ in magazyn.list_keys()] == [klucz]


def test_migracja_plikow_kopiuje_i_weryfikuje_sume(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    ustawienia = Settings(
        data_dir=tmp_path / "dane",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'k.db').as_posix()}",
    )
    dysk = DiskFileStorage(ustawienia.files_dir)
    klient = KlientS3WPamieci()
    s3 = S3FileStorage(klient, "k", "", tmp_path / "spool")
    monkeypatch.setattr("nexus.migration_files.create_s3_storage", lambda _: s3)

    async def scenariusz() -> None:
        baza = Database(ustawienia.database_url)
        await baza.create_schema()
        poprawny_id, poprawny_klucz, _, _ = dysk.save_stream(io.BytesIO(TRESC), "a.txt", 10**6)
        uszkodzony_id, uszkodzony_klucz, _, _ = dysk.save_stream(io.BytesIO(TRESC), "b.txt", 10**6)
        brak_id = uuid.uuid4()
        rekordy = [
            _rekord(poprawny_klucz, poprawny_id),
            _rekord(uszkodzony_klucz, uszkodzony_id, b"inna tresc zapisana w bazie"),
            _rekord("zz/brak.txt", brak_id),
        ]
        async with baza.session() as sesja:
            sesja.add_all(rekordy)
        podglad = await migruj_pliki(ustawienia, baza, wykonaj=False)
        assert (podglad.razem, podglad.do_skopiowania, len(klient.obiekty)) == (3, 1, 0)
        wynik = await migruj_pliki(ustawienia, baza, wykonaj=True)
        assert wynik.skopiowane == 1 and not wynik.udana
        assert wynik.brak_na_dysku == [brak_id] and wynik.niezgodne == [uszkodzony_id]
        assert list(klient.obiekty) == [poprawny_klucz]
        assert klient.metadane[poprawny_klucz] == {"sha256": hashlib.sha256(TRESC).hexdigest()}
        odczyty_przed_wznowieniem = len(klient.odczytane)
        powtorka = await migruj_pliki(ustawienia, baza, wykonaj=True)
        assert powtorka.juz_w_magazynie == 1 and powtorka.skopiowane == 0
        assert len(klient.odczytane) == odczyty_przed_wznowieniem, "wznowienie nie pobiera obiektów ponownie"
        await baza.close()

    asyncio.run(scenariusz())


def test_suma_sha256_pliku_lokalnego(tmp_path: Path) -> None:
    plik = tmp_path / "a.bin"
    plik.write_bytes(TRESC)
    assert sha256_of_path(plik) == hashlib.sha256(TRESC).hexdigest()
    assert time.time() - plik.stat().st_mtime < 60

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
