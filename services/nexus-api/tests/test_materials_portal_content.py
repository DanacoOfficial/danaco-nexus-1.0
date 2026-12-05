# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_materials_portal_content.py
# Responsibility:   Implements test_materials_portal_content.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Treści portalu w ``services/nexus-api/content/portal``: tytuły SEO 30–60 znaków, kontrakt adresów stron."""

from __future__ import annotations

import importlib.util
import re
from pathlib import Path

import pytest
from product_root import product_root

from nexus.api import markers as znaczniki

KORZEN = product_root()
KATALOG = KORZEN / "services/nexus-api/content/portal"
_spec = importlib.util.spec_from_file_location(
    "jezyk_witryny", KORZEN / "tools" / "nexus" / "seo" / "language_sites.py"
)
assert _spec and _spec.loader
jw = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(jw)
PODKATALOGI = ("content-blog", "content-knowledge", "content-starter", "content-pages")
NAZWA = re.compile(r"^\d\d-[a-z0-9-]+\.md$")
MARKA = "Danaco Nexus"

#: Adresy stron rodzaju „strona” (/portal/s/<slug>) – kontrakt grupy G2, nie zmieniać.
SLUGI_STRON = {
    "o-danaco-nexus",
    "ocr-skan-na-tekst-i-arkusz",
    "odnawianie-zdjec",
    "tlumaczenie-pdf-z-zachowaniem-ukladu",
    "transkrypcja-nagran",
}


def _pliki() -> list[Path]:
    return [p for d in PODKATALOGI for p in sorted((KATALOG / d).iterdir()) if NAZWA.match(p.name)]


def _pole(plik: Path, klucz: str) -> str:
    wiersz = re.search(rf"^{klucz}: (.*)$", plik.read_text(encoding="utf-8"), re.M)
    assert wiersz, f"{plik.name}: brak pola {klucz}"
    return wiersz.group(1).strip()


def _z_marka(tytul: str) -> str:
    # Serwerowy odpowiednik ``tytulZMarka`` z frontend/src/portal/seo.ts.
    return znaczniki.z_marka(tytul)


@pytest.mark.parametrize("plik", _pliki(), ids=lambda p: f"{p.parent.name}/{p.name}")
def test_tytul_seo_ma_30_do_60_znakow(plik: Path) -> None:
    pelny = _z_marka(_pole(plik, "seo_tytul"))
    assert 30 <= len(pelny) <= 60, f"{len(pelny)} znaków: {pelny}"


@pytest.mark.parametrize("plik", _pliki(), ids=lambda p: f"{p.parent.name}/{p.name}")
def test_opis_seo_ma_70_do_160_znakow(plik: Path) -> None:
    opis = _pole(plik, "seo_opis")
    assert 70 <= len(opis) <= 160, f"{len(opis)} znaków: {opis}"


def test_strony_maja_adresy_z_kontraktu() -> None:
    slugi = {p.name[3:-3] for p in (KATALOG / "content-pages").iterdir() if NAZWA.match(p.name)}
    assert slugi == SLUGI_STRON


def test_nowe_teksty_bez_nazw_silnika_i_form_sam() -> None:
    for plik in (KATALOG / "content-pages").iterdir():
        if not NAZWA.match(plik.name):
            continue
        tekst = plik.read_text(encoding="utf-8")
        assert not re.search(r"claude|anthropic|opus|sonnet", tekst, re.I), plik.name
        assert not re.search(r"\bsam[aeiy]?\b", tekst, re.I), plik.name
        assert "—" not in tekst, plik.name


def test_tytul_z_marka_ma_polpauze_a_tresci_bez_pauzy() -> None:
    assert _z_marka("Cennik") == f"Cennik \u2013 {MARKA}"
    for plik in _pliki():
        tekst = plik.read_text(encoding="utf-8")
        assert "\u2014" not in _z_marka(_pole(plik, "seo_tytul")), plik.name
        assert "\u2014" not in tekst, f"{plik.parent.name}/{plik.name}"


def test_tresci_portalu_bez_nazw_silnika_i_form_sam() -> None:
    for plik in _pliki():
        tekst = plik.read_text(encoding="utf-8")
        assert not re.search(r"\b(?:claude|anthropic|opus|sonnet)\b|modele?u?m?\s+językow", tekst, re.I), (
            plik.name
        )
        formy = [t.group(0) for wiersz in tekst.splitlines() for t in jw.forma_sam(wiersz, False)]
        assert not formy, f"{plik.parent.name}/{plik.name}: {formy}"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
