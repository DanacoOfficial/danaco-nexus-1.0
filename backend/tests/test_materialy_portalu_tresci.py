"""Treści portalu w ``docs/portal`` (karta 6.9): tytuły SEO 30–60 znaków, kontrakt adresów stron."""

from __future__ import annotations

import re
from pathlib import Path

import pytest

KATALOG = Path(__file__).resolve().parents[2] / "docs" / "portal"
PODKATALOGI = ("tresci-blog", "tresci-wiedza", "tresci-startowe", "tresci-strony")
NAZWA = re.compile(r"^\d\d-[a-z0-9-]+\.md$")
MARKA = "Danaco Nexus"

#: Adresy stron rodzaju „strona” (/portal/s/<slug>) – kontrakt grupy G2, nie zmieniać.
SLUGI_STRON = {
    "autor",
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
    # Ta sama reguła co ``tytulZMarka`` w frontend/src/portal/seo.ts.
    if MARKA in tytul or ("Nexus" in tytul and len(tytul) > 50):
        return tytul
    return f"{tytul} — {MARKA}"


@pytest.mark.parametrize("plik", _pliki(), ids=lambda p: f"{p.parent.name}/{p.name}")
def test_tytul_seo_ma_30_do_60_znakow(plik: Path) -> None:
    pelny = _z_marka(_pole(plik, "seo_tytul"))
    assert 30 <= len(pelny) <= 60, f"{len(pelny)} znaków: {pelny}"


@pytest.mark.parametrize("plik", _pliki(), ids=lambda p: f"{p.parent.name}/{p.name}")
def test_opis_seo_ma_70_do_160_znakow(plik: Path) -> None:
    opis = _pole(plik, "seo_opis")
    assert 70 <= len(opis) <= 160, f"{len(opis)} znaków: {opis}"


def test_strony_maja_adresy_z_kontraktu() -> None:
    slugi = {p.name[3:-3] for p in (KATALOG / "tresci-strony").iterdir() if NAZWA.match(p.name)}
    assert slugi == SLUGI_STRON


def test_nowe_teksty_bez_nazw_silnika_i_form_sam() -> None:
    for plik in (KATALOG / "tresci-strony").iterdir():
        if not NAZWA.match(plik.name):
            continue
        tekst = plik.read_text(encoding="utf-8")
        assert not re.search(r"claude|anthropic|opus|sonnet", tekst, re.I), plik.name
        assert not re.search(r"\bsam[aeiy]?\b", tekst, re.I), plik.name
        assert "—" not in tekst, plik.name
