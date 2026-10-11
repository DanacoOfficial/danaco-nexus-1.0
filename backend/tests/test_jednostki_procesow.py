"""Szablony jednostek procesów Nexusa z ``deploy/jednostki`` (media, powiadomienia, alarmy, mowa, repliki…).

Szablony leżą w repozytorium Nexusa, a renderuje je renderer platformy (``platforma/jednostki``) z pliku
wartości serwera; do katalogu szablonów platformy przenosi je wdrożenie platformy. Test sprawdza, że
renderują się bez nierozpoznanych symboli i że opisują istniejące moduły.
"""

from __future__ import annotations

import importlib.util
import re
from pathlib import Path
from types import ModuleType

import pytest

from nexus.config import KATALOG_PLATFORMY

KORZEN = Path(__file__).resolve().parents[2]
JEDNOSTKI = KORZEN / "deploy" / "jednostki"
RENDERER = KATALOG_PLATFORMY / "jednostki" / "renderuj.py"
WARTOSCI = KATALOG_PLATFORMY / "kontrole" / "wartosci-ns341156.env"

pytestmark = pytest.mark.skipif(not RENDERER.is_file(), reason="Brak platformy repozytorium głównego")


def _renderer() -> ModuleType:
    spec = importlib.util.spec_from_file_location("renderuj_jednostki", RENDERER)
    assert spec is not None and spec.loader is not None
    modul = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modul)
    return modul


def _szablony() -> list[Path]:
    return sorted(JEDNOSTKI.glob("*.szablon"))


def _wyrenderowane() -> dict[str, str]:
    renderer = _renderer()
    wartosci = renderer.wczytaj_wartosci(WARTOSCI)
    return {
        plik.name: renderer.renderuj(plik.read_text(encoding="utf-8"), wartosci, plik.name)
        for plik in _szablony()
    }


def test_szablony_istnieja_i_renderuja_sie_wartosciami_serwera() -> None:
    nazwy = {plik.name for plik in _szablony()}
    assert {
        "danaco-nexus-media.service.szablon",
        "danaco-nexus-media-przedsionek.service.szablon",
        "danaco-nexus-powiadomienia.service.szablon",
        "danaco-nexus-powiadomienia-przedsionek.service.szablon",
        "danaco-nexus-alarmy.service.szablon",
        "danaco-nexus-alarmy.timer.szablon",
        "danaco-nexus-api-replika.service.szablon",
        "danaco-nexus-worker-2.service.szablon",
        "danaco-nexus-mowa.service.szablon",
        "danaco-nexus-indexer.service.szablon",
        "danaco-nexus-porzadki.service.szablon",
    } <= nazwy
    for nazwa, tresc in _wyrenderowane().items():
        assert not re.search(r"@\??[A-Z_]+@", tresc), nazwa


def test_kazda_usluga_zglasza_upadek_przez_powiadom() -> None:
    for nazwa, tresc in _wyrenderowane().items():
        if nazwa.endswith(".service.szablon"):
            assert "OnFailure=danaco-powiadom@%n.service" in tresc, nazwa


def test_procesy_uruchamiaja_istniejace_moduly() -> None:
    for nazwa, tresc in _wyrenderowane().items():
        for modul in re.findall(r"-m (nexus\.[a-z_]+)", tresc):
            sciezka = KORZEN / "backend" / (modul.replace(".", "/") + ".py")
            assert sciezka.is_file(), f"{nazwa}: {modul} nie istnieje"


def test_porty_metryk_sa_wewnetrzne_i_niepowtarzalne() -> None:
    porty = [
        (nazwa, int(port))
        for nazwa, tresc in _wyrenderowane().items()
        for port in re.findall(r"NEXUS_METRYKI_PORT=(\d+)", tresc)
    ]
    assert len(porty) == 9
    assert len({port for _, port in porty}) == len(porty), porty
    assert all(8960 <= port <= 8979 for _, port in porty)


def test_alarmy_sprawdzane_czesciej_niz_co_piec_minut() -> None:
    tresc = _wyrenderowane()["danaco-nexus-alarmy.timer.szablon"]
    interwal = re.search(r"OnUnitActiveSec=(\d+)min", tresc)
    assert interwal is not None and int(interwal.group(1)) < 5
