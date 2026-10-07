"""Dokumenty platformy: strony `strona/*.html` są wynikiem generatora z `deploy/dokumenty/tresc.json`."""

from __future__ import annotations

import importlib.util
import re
from pathlib import Path

import pytest

KORZEN = Path(__file__).resolve().parents[2]
STRONA = KORZEN / "strona"
STRONY = ("regulamin", "prywatnosc", "cookies", "kontakt")


@pytest.fixture(scope="module")
def generator():
    specyfikacja = importlib.util.spec_from_file_location(
        "generuj_dokumenty", KORZEN / "deploy" / "dokumenty" / "generuj.py"
    )
    assert specyfikacja and specyfikacja.loader
    modul = importlib.util.module_from_spec(specyfikacja)
    specyfikacja.loader.exec_module(modul)
    return modul


def test_strony_odpowiadaja_plikowi_danych(generator) -> None:
    for nazwa, tresc in generator.wygeneruj().items():
        assert (STRONA / nazwa).read_text(encoding="utf-8") == tresc, nazwa


@pytest.mark.parametrize("nazwa", STRONY)
def test_zakazane_sformulowania_nie_wracaja(nazwa: str) -> None:
    tresc = (STRONA / f"{nazwa}.html").read_text(encoding="utf-8").lower()
    zakazane = ("wyprobuj", "wypróbuj", "bez rejestracji", "konto próbne", "okres próbny", "pokaz bez konta")
    for wzorzec in zakazane:
        assert wzorzec not in tresc, (nazwa, wzorzec)
    assert not re.search(r"plan\w* (osobist|pro\b|grupa)", tresc), nazwa


@pytest.mark.parametrize("nazwa", ("regulamin", "prywatnosc", "cookies"))
def test_spis_tresci_prowadzi_do_rozdzialow(nazwa: str) -> None:
    tresc = (STRONA / f"{nazwa}.html").read_text(encoding="utf-8")
    spis = set(re.findall(r'<li><a href="#([a-z-]+)">', tresc))
    rozdzialy = set(re.findall(r'<h2 id="([a-z-]+)">', tresc))
    assert spis and spis <= rozdzialy


def test_regulamin_odsyla_do_cennika_z_nazwami_planow() -> None:
    tresc = (STRONA / "regulamin.html").read_text(encoding="utf-8")
    assert 'href="https://danaco-nexus.pl/#plany"' in tresc
    for plan in ("Nexus Free", "Personal Standard", "Personal Premium", "Professional", "Ultra AI"):
        assert plan in tresc


def test_formularz_zakladania_konta_linkuje_do_dokumentow() -> None:
    formularz = (STRONA / "zaloz-konto.html").read_text(encoding="utf-8")
    assert 'href="regulamin"' in formularz
    assert 'href="prywatnosc"' in formularz


@pytest.mark.parametrize("nazwa", ("regulamin", "prywatnosc"))
def test_nazwy_planow_zgodne_z_katalogiem(nazwa: str) -> None:
    from nexus_home.platnosci.plany import KATALOG

    tresc = (STRONA / f"{nazwa}.html").read_text(encoding="utf-8")
    for plan in KATALOG:
        assert plan.nazwa in tresc, (nazwa, plan.nazwa)
    assert "grup" not in tresc.lower(), nazwa
