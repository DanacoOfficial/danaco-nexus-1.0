# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_materials_examples.py
# Responsibility:   Implements test_materials_examples.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Pliki przykładowe witryny: każdy odnośnik ``/examples/…`` w treściach portalu
i w komponentach strony produktu wskazuje istniejący plik do 300 kB; cztery strony zastosowań
mają przykład i wstęp 80–120 słów."""

from __future__ import annotations

import re
from pathlib import Path

import pytest
from product_root import product_root

KORZEN = product_root()
PRZYKLADY = KORZEN / "frontend" / "public" / "examples"
LIMIT = 300_000
ODNOSNIK = re.compile(r"/examples/[^\s)\"'`<>]+")
STRONY_ZASTOSOWAN = sorted((KORZEN / "services/nexus-api/content/portal/content-pages").glob("0[1-4]-*.md"))


def _zrodla() -> list[Path]:
    landing = [
        p
        for p in (KORZEN / "frontend" / "src" / "landing").glob("*")
        if p.suffix in {".ts", ".tsx"} and ".test." not in p.name
    ]
    return sorted((KORZEN / "services/nexus-api/content/portal").rglob("*.md")) + sorted(landing)


def _odnosniki() -> list[tuple[str, str]]:
    wynik: list[tuple[str, str]] = []
    for plik in _zrodla():
        for adres in ODNOSNIK.findall(plik.read_text(encoding="utf-8")):
            wynik.append((str(plik.relative_to(KORZEN)), adres))
    return wynik


def test_sa_odnosniki_do_przykladow() -> None:
    assert len(_odnosniki()) >= 12


@pytest.mark.parametrize(("zrodlo", "adres"), sorted(set(_odnosniki())))
def test_odnosnik_wskazuje_istniejacy_plik_do_300_kb(zrodlo: str, adres: str) -> None:
    plik = PRZYKLADY / adres.removeprefix("/examples/")
    assert plik.is_file(), f"{zrodlo}: brak pliku {adres}"
    assert plik.stat().st_size <= LIMIT, f"{adres}: {plik.stat().st_size} B"


def test_zaden_plik_przykladowy_nie_przekracza_limitu() -> None:
    za_duze = [p.name for p in PRZYKLADY.iterdir() if p.stat().st_size > LIMIT]
    assert not za_duze


def _wstep(plik: Path) -> str:
    tekst = plik.read_text(encoding="utf-8")
    dopasowanie = re.search(r"^# [^\n]*\n\n(.*?)\n(?=## )", tekst, re.S | re.M)
    assert dopasowanie, plik.name
    return dopasowanie.group(1)


@pytest.mark.parametrize("plik", STRONY_ZASTOSOWAN, ids=lambda p: p.name)
def test_wstep_strony_zastosowania_ma_80_do_120_slow(plik: Path) -> None:
    slowa = len(_wstep(plik).split())
    assert 80 <= slowa <= 120, f"{plik.name}: {slowa} słów"


@pytest.mark.parametrize("plik", STRONY_ZASTOSOWAN, ids=lambda p: p.name)
def test_strona_zastosowania_ma_przyklad_z_materialow(plik: Path) -> None:
    tekst = plik.read_text(encoding="utf-8")
    assert "/examples/" in tekst
    assert re.search(r"^## Przykład", tekst, re.M)
    # Obrazy lazy, z wymiarami i opisem – bez przesunięć układu i bez pustego alt.
    for obraz in re.findall(r"<img [^>]*>", tekst):
        assert 'loading="lazy"' in obraz and "width=" in obraz and "height=" in obraz
        assert re.search(r'alt="[^"]{15,}"', obraz)


@pytest.mark.parametrize("plik", STRONY_ZASTOSOWAN, ids=lambda p: p.name)
def test_przyklady_bez_opinii_klientow_i_bez_prywatnych_imion(plik: Path) -> None:
    tekst = plik.read_text(encoding="utf-8")
    assert not re.search(r"opini[aei] klient|„[^”]{20,}” – (klient|pani|pan)\b|polecam", tekst, re.I)
    # Autor stron zostaje w nagłówku; przykład (od pierwszego „## Przykład”) nie ma imion.
    przyklad = tekst[tekst.index("## Przykład") :]
    assert "Dariusz" not in przyklad


@pytest.mark.parametrize("plik", STRONY_ZASTOSOWAN, ids=lambda p: p.name)
def test_zmieniono_nie_jest_starsze_niz_opublikowano(plik: Path) -> None:
    tekst = plik.read_text(encoding="utf-8")
    opublikowano = re.search(r"^opublikowano: (\S+)$", tekst, re.M)
    zmieniono = re.search(r"^zmieniono: (\S+)$", tekst, re.M)
    assert opublikowano and zmieniono
    assert zmieniono.group(1) >= opublikowano.group(1)
    assert zmieniono.group(1) >= "2026-09-30"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
