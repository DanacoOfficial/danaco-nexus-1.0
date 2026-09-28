"""Ścieżki programów serwera: nowy układ /danaco/programy według dziedzin albo stary.

Ten sam kod działa na ns3066572 (stary układ do przeprowadzki) i na ns341156 (nowy), więc
o katalogu programu rozstrzyga dysk: najpierw nowy układ, potem stary, a ustawienie podane
wprost wygrywa z obydwoma.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest

from nexus.sciezki_programow import UKLAD, katalog_programu, sciezka_programu

REPO = Path(__file__).resolve().parents[2]
WARTOSCI_SERWEROW = REPO / "deploy" / "serwer"


def _zaloz(korzen: Path, *katalogi: str) -> None:
    for katalog in katalogi:
        (korzen / katalog).mkdir(parents=True)


def test_nowy_uklad_wygrywa_ze_starym(tmp_path: Path) -> None:
    _zaloz(tmp_path, "uslugi/postgresql", "postgresql-18")

    assert katalog_programu("postgresql", tmp_path) == tmp_path / "uslugi/postgresql"
    wynik = sciezka_programu("postgresql", "usr", "lib", korzen=tmp_path)
    assert wynik == tmp_path / "uslugi/postgresql/usr/lib"


def test_sam_stary_uklad_daje_stara_sciezke(tmp_path: Path) -> None:
    _zaloz(tmp_path, "srodowiska/mowa", "motion-zasoby")

    wynik = sciezka_programu("mowa", "bin", "python", korzen=tmp_path)
    assert wynik == tmp_path / "srodowiska/mowa/bin/python"
    assert katalog_programu("ruch", tmp_path) == tmp_path / "motion-zasoby"


def test_bez_zadnego_ukladu_nowa_sciezka(tmp_path: Path) -> None:
    assert sciezka_programu("tika", "tika-app-4.0.0.jar", korzen=tmp_path) == (
        tmp_path / "uslugi/tika/tika-app-4.0.0.jar"
    )


def test_rozstrzyga_katalog_pozycji_a_nie_plik_w_srodku(tmp_path: Path) -> None:
    """Blokada Fluttera powstaje dopiero przy pracy — i tak ma leżeć w katalogu z serwera."""
    _zaloz(tmp_path, "flutter/bin")

    assert sciezka_programu("flutter", "bin", "cache", "lockfile", korzen=tmp_path) == (
        tmp_path / "flutter/bin/cache/lockfile"
    )


def test_katalog_dziedziny_o_starej_nazwie_nie_myli_zasobow(tmp_path: Path) -> None:
    """Na ns341156 ``grafika/`` i ``web/`` to dziedziny programów, a zasoby są w ``zasoby/``."""
    _zaloz(tmp_path, "grafika/resvg/program", "web/lychee/program", "zasoby/grafika", "zasoby/web")

    assert katalog_programu("grafika", tmp_path) == tmp_path / "zasoby/grafika"
    assert katalog_programu("web", tmp_path) == tmp_path / "zasoby/web"


def test_stary_katalog_web_nie_udaje_playwrighta_nowego_ukladu(tmp_path: Path) -> None:
    _zaloz(tmp_path, "web/kit", "playwright")

    assert katalog_programu("playwright", tmp_path) == tmp_path / "playwright"


@pytest.mark.parametrize("nadpisanie", ["/inne/tika.jar", Path("/inne/tika.jar")])
def test_ustawienie_wygrywa_z_ukladem(tmp_path: Path, nadpisanie: str | Path) -> None:
    _zaloz(tmp_path, "uslugi/tika", "tika")

    assert sciezka_programu("tika", "tika-app-4.0.0.jar", nadpisanie=nadpisanie, korzen=tmp_path) == Path(
        "/inne/tika.jar"
    )


def test_puste_ustawienie_nie_nadpisuje(tmp_path: Path) -> None:
    _zaloz(tmp_path, "tika")

    assert sciezka_programu("tika", "x.jar", nadpisanie="", korzen=tmp_path) == tmp_path / "tika/x.jar"


def test_mapa_ma_sciezki_wzgledne_i_rozne_uklady() -> None:
    for pozycja, (nowa, stara) in UKLAD.items():
        assert not nowa.startswith("/") and not stara.startswith("/"), pozycja
        assert nowa != stara, pozycja


@pytest.mark.parametrize(("plik", "uklad"), [("wartosci-ns341156.env", 0), ("wartosci-danaco-server.env", 1)])
def test_programy_jednostek_systemd_z_mapy(plik: str, uklad: int) -> None:
    """Jednostki systemd biorą katalogi usług z pliku wartości serwera — zgodnie z mapą tutaj."""
    wiersze = (WARTOSCI_SERWEROW / plik).read_text(encoding="utf-8").splitlines()
    katalogi = dict(wiersz.split("=", 1) for wiersz in wiersze if wiersz.startswith("PROGRAMY_"))

    assert katalogi
    for nazwa, katalog in katalogi.items():
        assert katalog == UKLAD[nazwa.removeprefix("PROGRAMY_").lower()][uklad], nazwa


# Skrypty powłoki z parami „nowy układ, stary układ”: wywołania ``program_katalog NOWY STARY``
# oraz zapasowe przypisania ``X=/danaco/programy/NOWY`` + ``[ -d|-x "$X" ] || X=/danaco/programy/STARY``.
PARY_PROGRAM_KATALOG = re.compile(r"program_katalog (\S+) (\S+?)\)")
PARY_ZAPASOWE = re.compile(
    r"^(\w+)=/danaco/programy/(\S+)\n\[\[? -[dex] \"\$\1\" \]\]? \|\| \1=/danaco/programy/(\S+)$",
    re.MULTILINE,
)


def _para_z_mapy(nowa: str, stara: str) -> bool:
    """Para zgodna z ``UKLAD`` — wprost albo z tym samym plikiem w środku katalogu (``…/frankenphp``)."""
    for nowy, stary in UKLAD.values():
        if (nowa, stara) == (nowy, stary):
            return True
        if nowa.startswith(f"{nowy}/") and stara == stary + nowa.removeprefix(nowy):
            return True
    return False


@pytest.mark.parametrize(
    "skrypt",
    [
        "deploy/instalacja.sh",
        "deploy/android/buduj-apk.sh",
        "deploy/kopia-zapasowa.sh",
        "deploy/chmura/occ.sh",
        "extension/buduj.sh",
        "extension/e2e/uruchom.sh",
    ],
)
def test_pary_sciezek_w_skryptach_z_mapy(skrypt: str) -> None:
    """Skrypty wybierają katalog programu z par zgodnych z ``UKLAD`` — i nie mają ścieżek spoza par."""
    tresc = (REPO / skrypt).read_text(encoding="utf-8")
    pary = PARY_PROGRAM_KATALOG.findall(tresc) + [
        (nowa, stara) for _, nowa, stara in PARY_ZAPASOWE.findall(tresc)
    ]

    assert pary, "brak par nowy/stary — zmienił się zapis w skrypcie, popraw wzorzec testu"
    for nowa, stara in pary:
        assert _para_z_mapy(nowa, stara), f"{skrypt}: para {nowa} / {stara} spoza sciezki_programow.UKLAD"
    w_parach = {
        f"/danaco/programy/{sciezka}" for _, *para in PARY_ZAPASOWE.findall(tresc) for sciezka in para
    }
    for sciezka in re.findall(r"/danaco/programy/[^\s\"')]+", tresc):
        assert sciezka in w_parach, f"{skrypt}: {sciezka} poza parą nowy/stary"
