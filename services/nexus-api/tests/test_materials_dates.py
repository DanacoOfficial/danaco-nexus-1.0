# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_materials_dates.py
# Responsibility:   Implements test_materials_dates.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Daty materiałów portalu z nagłówka pliku (``opublikowano``, ``zmieniono``).

``lastmod`` w mapie witryny, ``updated`` w kanale Atom i ``datePublished`` w danych
strukturalnych mają opisywać treść, a nie chwilę wczytania pliku do bazy.
"""

from __future__ import annotations

import asyncio
from datetime import UTC, datetime
from pathlib import Path

import pytest

from nexus.db import Database
from nexus.portal import kanaly
from nexus.portal import repository as repozytorium
from nexus.portal.materials import BladMaterialu, wczytaj_katalog, zapisz


def _plik(katalog: Path, nazwa: str, naglowek: str, tresc: str = "Treść materiału.") -> None:
    blok = f"---\n{naglowek}\n---\n" if naglowek else ""
    (katalog / nazwa).write_text(f"{blok}# Tytuł\n\n{tresc}\n", encoding="utf-8")


def _wczytaj_i_zapisz(baza: str, katalog: Path, **argumenty: object) -> list[tuple[str, str]]:
    async def wykonaj() -> tuple[list[tuple[str, str]], list[object]]:
        database = Database(baza)
        await database.create_schema()
        wynik = await zapisz(database, wczytaj_katalog(katalog, "blog"), opublikuj=True, **argumenty)  # type: ignore[arg-type]
        async with database.session() as sesja:
            pozycje = await repozytorium.opublikowane_do_kanalu(sesja)
        await database.close()
        return wynik, list(pozycje)

    wynik, pozycje = asyncio.run(wykonaj())
    _wczytaj_i_zapisz.pozycje = pozycje  # type: ignore[attr-defined]
    return wynik


@pytest.fixture
def baza(tmp_path: Path) -> str:
    return f"sqlite+aiosqlite:///{(tmp_path / 'baza.db').as_posix()}"


def test_data_z_naglowka_trafia_do_publikacji_i_zmiany(tmp_path: Path, baza: str) -> None:
    _plik(tmp_path, "01-wpis.md", "opublikowano: 2026-09-01\nzmieniono: 2026-09-20")

    _wczytaj_i_zapisz(baza, tmp_path)
    (pozycja,) = _wczytaj_i_zapisz.pozycje  # type: ignore[attr-defined]

    assert pozycja.published_at == datetime(2026, 9, 1, tzinfo=UTC)
    assert pozycja.updated_at == datetime(2026, 9, 20, tzinfo=UTC)
    mapa = kanaly.sitemap("https://danaco-nexus.pl", [pozycja])
    assert "<lastmod>2026-09-20T00:00:00+00:00</lastmod>" in mapa


def test_bez_daty_zmiany_zmiana_to_data_publikacji(tmp_path: Path, baza: str) -> None:
    _plik(tmp_path, "01-wpis.md", "opublikowano: 2026-09-21")

    _wczytaj_i_zapisz(baza, tmp_path)
    (pozycja,) = _wczytaj_i_zapisz.pozycje  # type: ignore[attr-defined]

    assert pozycja.updated_at == pozycja.published_at == datetime(2026, 9, 21, tzinfo=UTC)


def test_bez_dat_w_naglowku_zostaje_chwila_zapisu(tmp_path: Path, baza: str) -> None:
    _plik(tmp_path, "01-wpis.md", "")
    przed = datetime.now(UTC)

    _wczytaj_i_zapisz(baza, tmp_path)
    (pozycja,) = _wczytaj_i_zapisz.pozycje  # type: ignore[attr-defined]

    assert pozycja.published_at >= przed


def test_ponowne_wczytanie_bez_zmian_nie_rusza_dat_i_zglasza_brak_zmian(tmp_path: Path, baza: str) -> None:
    _plik(tmp_path, "01-wpis.md", "opublikowano: 2026-09-01\nzmieniono: 2026-09-20")

    assert _wczytaj_i_zapisz(baza, tmp_path) == [("blog/wpis", "nowa")]
    assert _wczytaj_i_zapisz(baza, tmp_path) == [("blog/wpis", "bez zmian")]
    (pozycja,) = _wczytaj_i_zapisz.pozycje  # type: ignore[attr-defined]
    assert pozycja.updated_at == datetime(2026, 9, 20, tzinfo=UTC)


def test_zmiana_tresci_bez_zmiany_daty_w_naglowku_jest_zgloszona(tmp_path: Path, baza: str) -> None:
    _plik(tmp_path, "01-wpis.md", "opublikowano: 2026-09-01\nzmieniono: 2026-09-20")
    _wczytaj_i_zapisz(baza, tmp_path)
    _plik(tmp_path, "01-wpis.md", "opublikowano: 2026-09-01\nzmieniono: 2026-09-20", "Inna treść.")

    assert _wczytaj_i_zapisz(baza, tmp_path) == [("blog/wpis", "zmieniona")]
    (pozycja,) = _wczytaj_i_zapisz.pozycje  # type: ignore[attr-defined]
    # Data zmiany to ta z nagłówka: redakcja podnosi ją świadomie, wczytanie jej nie zmienia.
    assert pozycja.updated_at == datetime(2026, 9, 20, tzinfo=UTC)


def test_nowa_data_w_naglowku_przesuwa_lastmod(tmp_path: Path, baza: str) -> None:
    _plik(tmp_path, "01-wpis.md", "opublikowano: 2026-09-01")
    _wczytaj_i_zapisz(baza, tmp_path)
    _plik(tmp_path, "01-wpis.md", "opublikowano: 2026-09-01\nzmieniono: 2026-09-28")

    assert _wczytaj_i_zapisz(baza, tmp_path) == [("blog/wpis", "zmieniona")]
    (pozycja,) = _wczytaj_i_zapisz.pozycje  # type: ignore[attr-defined]
    assert pozycja.updated_at == datetime(2026, 9, 28, tzinfo=UTC)


def test_bledna_data_w_naglowku_jest_zgloszona_z_nazwa_pliku(tmp_path: Path) -> None:
    _plik(tmp_path, "01-wpis.md", "opublikowano: wczoraj")
    with pytest.raises(BladMaterialu, match=r"01-wpis\.md.*opublikowano"):
        wczytaj_katalog(tmp_path, "blog")


def test_sitemap_bez_daty_zmiany_pomija_lastmod() -> None:
    pozycja = type(
        "Pozycja",
        (),
        {"kind": "blog", "slug": "x", "seo": {}, "updated_at": None, "published_at": None},
    )()
    mapa = kanaly.sitemap("https://danaco-nexus.pl", [pozycja])  # type: ignore[arg-type]
    assert "/portal/blog/x" in mapa
    assert "<lastmod>" not in mapa

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
