# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_scene_hero.py
# Responsibility:   Implements test_scene_hero.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Scena hero strony produktu: wycinek filmu budowany przy zasobach (frontend/scripts/scene-hero.py)."""

from __future__ import annotations

import importlib.util
import shutil
import subprocess
from pathlib import Path

import pytest
from product_root import product_root

REPO = product_root()
FFMPEG = shutil.which("ffmpeg") or "/opt/test-programs/video/ffmpeg-9/program/bin/ffmpeg"


def _wczytaj():
    spec = importlib.util.spec_from_file_location(
        "scena_hero", REPO / "frontend" / "scripts" / "scene-hero.py"
    )
    assert spec is not None and spec.loader is not None
    modul = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modul)
    return modul


def test_czas_trwania_to_wycinek_i_zatrzymana_klatka() -> None:
    modul = _wczytaj()
    assert 10 <= modul.czas_trwania() <= 15
    assert modul.NAZWA == "scena-hero"


def test_polecenia_pisza_webm_i_mp4_bez_dzwieku() -> None:
    modul = _wczytaj()
    webm, mp4 = modul.polecenia("ffmpeg", Path("film.mp4"), Path("wyjscie"))
    assert webm[-1].endswith("scena-hero.webm") and mp4[-1].endswith("scena-hero.mp4")
    assert "-an" in webm and "-an" in mp4


@pytest.mark.skipif(not Path(FFMPEG).exists(), reason="brak ffmpeg")
def test_zbuduj_tworzy_pliki_a_zbyt_ciezki_wynik_je_usuwa(tmp_path: Path) -> None:
    modul = _wczytaj()
    film = tmp_path / "film.mp4"
    subprocess.run(
        [
            FFMPEG,
            "-v",
            "error",
            "-f",
            "lavfi",
            "-i",
            "testsrc=size=320x180:rate=30:duration=35",
            "-pix_fmt",
            "yuv420p",
            str(film),
        ],
        check=True,
    )
    wyjscie = tmp_path / "wyjscie"
    assert modul.zbuduj(FFMPEG, film, wyjscie) == []
    assert {p.name for p in wyjscie.iterdir()} == {"scena-hero.webm", "scena-hero.mp4", "scena-hero.png"}

    modul.LIMIT_MP4 = 1
    assert modul.zbuduj(FFMPEG, film, wyjscie)
    assert list(wyjscie.iterdir()) == []

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
