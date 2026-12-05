# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_documents_platform.py
# Responsibility:   Implements test_documents_platform.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Dokumenty platformy: strony `strona/*.html` są wynikiem generatora z `deploy/documents/content.json`."""

from __future__ import annotations

import importlib.util
import re
from pathlib import Path

import pytest
from product_root import product_root

KORZEN = product_root()
STRONA = KORZEN / "strona"
STRONY = ("terms", "privacy", "cookies", "contact")


@pytest.fixture(scope="module")
def generator():
    specyfikacja = importlib.util.spec_from_file_location(
        "generuj_dokumenty", KORZEN / "deploy" / "documents" / "generate.py"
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


@pytest.mark.parametrize("nazwa", ("terms", "privacy", "cookies"))
def test_spis_tresci_prowadzi_do_rozdzialow(nazwa: str) -> None:
    tresc = (STRONA / f"{nazwa}.html").read_text(encoding="utf-8")
    spis = set(re.findall(r'<li><a href="#([a-z-]+)">', tresc))
    rozdzialy = set(re.findall(r'<h2 id="([a-z-]+)">', tresc))
    assert spis and spis <= rozdzialy


def test_regulamin_odsyla_do_cennika_z_nazwami_planow() -> None:
    tresc = (STRONA / "terms.html").read_text(encoding="utf-8")
    assert 'href="https://danaco-nexus.pl/#plany"' in tresc
    for plan in ("Nexus Free", "Personal Standard", "Personal Premium", "Professional", "Ultra AI"):
        assert plan in tresc


def test_formularz_zakladania_konta_linkuje_do_dokumentow() -> None:
    formularz = (STRONA / "create-account.html").read_text(encoding="utf-8")
    assert 'href="terms"' in formularz
    assert 'href="privacy"' in formularz


@pytest.mark.parametrize("nazwa", ("terms", "privacy"))
def test_nazwy_planow_zgodne_z_katalogiem(nazwa: str) -> None:
    from nexus_home.payments.plans import KATALOG

    tresc = (STRONA / f"{nazwa}.html").read_text(encoding="utf-8")
    for plan in KATALOG:
        assert plan.nazwa in tresc, (nazwa, plan.nazwa)
    assert "grup" not in tresc.lower(), nazwa


def test_wersje_dokumentow_w_pakiecie_zgodne_z_danymi(generator) -> None:
    plik = KORZEN / "backend" / "nexus_home" / "documents_versions.json"
    assert plik.read_text(encoding="utf-8") == generator.wersje_dokumentow()


def test_kontakt_ma_formularz_zgodny_z_zapleczem() -> None:
    tresc = (STRONA / "contact.html").read_text(encoding="utf-8")
    assert 'id="kontakt-formularz"' in tresc and 'src="js/contact.js"' in tresc
    for pole in ("imie", "email", "temat", "tresc"):
        assert f'name="{pole}"' in tresc, pole


def _tekst(plik: Path) -> str:
    bez_znacznikow = re.sub(r"<[^>]+>", "", plik.read_text(encoding="utf-8"))
    return " ".join(bez_znacznikow.split())


@pytest.mark.parametrize("plik", ["create-account.html", "account/plans.html"])
def test_zgody_na_stronach_maja_brzmienie_zapisywane_w_rejestrze(plik: str) -> None:
    from nexus_accounts import consents as zgody

    tresc = _tekst(STRONA / plik)
    if plik == "create-account.html":
        assert zgody.TRESC_REJESTRACJA in tresc
    else:
        assert zgody.TRESC_REGULAMIN in tresc
        assert zgody.TRESC_NATYCHMIASTOWE in tresc
    glowna = _tekst(STRONA / "index.html")
    assert zgody.TRESC_REJESTRACJA in glowna


def test_strona_glowna_nie_ma_dawnego_cennika_ani_kont_probnych() -> None:
    tresc = _tekst(STRONA / "index.html").lower()
    for dawne in ("osobisty", "grupa", "7 dni próbnych", "wypróbuj bez konta", "wyprobuj"):
        assert dawne not in tresc, dawne

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
