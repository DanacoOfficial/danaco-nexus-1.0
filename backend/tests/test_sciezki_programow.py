"""Ścieżki programów serwera: nowy układ (/danaco/programy według dziedzin, usługi samego
Nexusa w /danaco/uslugi) albo stary.

Ten sam kod działa na ns3066572 (stary układ do przeprowadzki) i na ns341156 (nowy), więc
o katalogu programu rozstrzyga dysk: najpierw nowy układ, potem stary, a ustawienie podane
wprost wygrywa z obydwoma.
"""

from __future__ import annotations

import re
from pathlib import Path

import pytest

from nexus.sciezki_programow import (
    PROGRAMY,
    UKLAD,
    USLUGI,
    katalog_programu,
    katalogi_ukladow,
    sciezka_programu,
)

REPO = Path(__file__).resolve().parents[2]
WARTOSCI_SERWEROW = REPO / "deploy" / "serwer"


def _zaloz(korzen: Path, *katalogi: str) -> None:
    for katalog in katalogi:
        (korzen / katalog).mkdir(parents=True)


def test_nowy_uklad_wygrywa_ze_starym(tmp_path: Path) -> None:
    _zaloz(tmp_path, "kod/node", "node")

    assert katalog_programu("node", tmp_path) == tmp_path / "kod/node"
    assert sciezka_programu("node", "bin", "node", korzen=tmp_path) == tmp_path / "kod/node/bin/node"


def test_usluga_nexusa_poza_katalogiem_programow(tmp_path: Path) -> None:
    """Na ns341156 PostgreSQL Nexusa leży w /danaco/uslugi, nie w katalogu programów."""
    programy, uslugi = tmp_path / "programy", tmp_path / "uslugi"
    _zaloz(programy, "postgresql-18", "serwery/postgresql")
    _zaloz(uslugi, "postgresql")

    assert katalog_programu("postgresql", programy, uslugi) == uslugi / "postgresql"
    wynik = sciezka_programu("postgresql", "usr", "lib", korzen=programy, uslugi=uslugi)
    assert wynik == uslugi / "postgresql/usr/lib"


def test_usluga_nexusa_na_starym_serwerze_ze_starego_ukladu(tmp_path: Path) -> None:
    """Bez /danaco/uslugi (ns3066572) zostaje dotychczasowy katalog w /danaco/programy."""
    programy, uslugi = tmp_path / "programy", tmp_path / "uslugi"
    _zaloz(programy, "postgresql-18", "frankenphp")

    assert katalog_programu("postgresql", programy, uslugi) == programy / "postgresql-18"
    assert sciezka_programu("frankenphp", "frankenphp", korzen=programy, uslugi=uslugi) == (
        programy / "frankenphp/frankenphp"
    )


def test_usluga_nexusa_bez_zadnego_ukladu_w_uslugach(tmp_path: Path) -> None:
    programy, uslugi = tmp_path / "programy", tmp_path / "uslugi"

    assert katalog_programu("valkey", programy, uslugi) == uslugi / "valkey"


def test_katalogi_ukladow_bez_dysku() -> None:
    assert katalogi_ukladow("postgresql") == (USLUGI / "postgresql", PROGRAMY / "postgresql-18")
    assert katalogi_ukladow("tika") == (PROGRAMY / "serwery/tika", PROGRAMY / "tika")
    assert katalogi_ukladow("java") == (PROGRAMY / "kod/java/jdk-21", PROGRAMY / "java")
    assert katalogi_ukladow("java-uslugi") == (USLUGI / "java/jdk-21", PROGRAMY / "java")


def test_sam_stary_uklad_daje_stara_sciezke(tmp_path: Path) -> None:
    _zaloz(tmp_path, "srodowiska/mowa", "motion-zasoby")

    wynik = sciezka_programu("mowa", "bin", "python", korzen=tmp_path)
    assert wynik == tmp_path / "srodowiska/mowa/bin/python"
    assert katalog_programu("ruch", tmp_path) == tmp_path / "motion-zasoby"


def test_bez_zadnego_ukladu_nowa_sciezka(tmp_path: Path) -> None:
    assert sciezka_programu("tika", "tika-app-4.0.0.jar", korzen=tmp_path) == (
        tmp_path / "serwery/tika/tika-app-4.0.0.jar"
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
    _zaloz(tmp_path, "serwery/tika", "tika")

    assert sciezka_programu("tika", "tika-app-4.0.0.jar", nadpisanie=nadpisanie, korzen=tmp_path) == Path(
        "/inne/tika.jar"
    )


def test_puste_ustawienie_nie_nadpisuje(tmp_path: Path) -> None:
    _zaloz(tmp_path, "tika")

    assert sciezka_programu("tika", "x.jar", nadpisanie="", korzen=tmp_path) == tmp_path / "tika/x.jar"


def test_mapa_ma_sciezki_wzgledne_albo_uslugi_i_rozne_uklady() -> None:
    """Stary układ zawsze w /danaco/programy; nowy tam albo bezwzględnie w /danaco/uslugi."""
    for pozycja, (nowa, stara) in UKLAD.items():
        assert not stara.startswith("/"), pozycja
        assert not nowa.startswith("/") or Path(nowa).is_relative_to(USLUGI), pozycja
        assert nowa != stara, pozycja
        # Dawna dziedzina „uslugi” w /danaco/programy nazywa się teraz „serwery”.
        assert not nowa.startswith("uslugi/"), pozycja


def test_uslugi_samego_nexusa_leza_w_uslugach() -> None:
    uslugi = {p for p, (nowa, _) in UKLAD.items() if nowa.startswith("/")}
    assert uslugi == {"postgresql", "valkey", "qdrant", "frankenphp", "languagetool", "java-uslugi"}


#: Wartości, których pozycja w ``UKLAD`` nie wynika z nazwy: Java jednostek to JDK usług Nexusa
#: (``java-uslugi``), nie JDK agenta (``java``).
POZYCJE_WARTOSCI = {"PROGRAMY_JAVA": "java-uslugi"}


@pytest.mark.parametrize(("plik", "uklad"), [("wartosci-ns341156.env", 0), ("wartosci-danaco-server.env", 1)])
def test_programy_jednostek_systemd_z_mapy(plik: str, uklad: int) -> None:
    """Jednostki systemd biorą katalogi usług (pełne ścieżki) z pliku wartości serwera — zgodnie z mapą."""
    wiersze = (WARTOSCI_SERWEROW / plik).read_text(encoding="utf-8").splitlines()
    katalogi = dict(wiersz.split("=", 1) for wiersz in wiersze if wiersz.startswith("PROGRAMY_"))

    assert katalogi
    for nazwa, katalog in katalogi.items():
        pozycja = POZYCJE_WARTOSCI.get(nazwa, nazwa.removeprefix("PROGRAMY_").lower())
        assert katalog == str(katalogi_ukladow(pozycja)[uklad]), nazwa


# Skrypty powłoki z parami „nowy układ, stary układ”: wywołania ``program_katalog NOWY STARY``
# oraz zapasowe przypisania ``X=NOWY`` + ``[ -d|-x "$X" ] || X=/danaco/programy/STARY``, gdzie
# NOWY to ``/danaco/programy/…`` albo usługa samego Nexusa ``/danaco/uslugi/…``.
PARY_PROGRAM_KATALOG = re.compile(r"program_katalog (\S+) (\S+?)\)")
PARY_ZAPASOWE = re.compile(
    r"^(\w+)=(/danaco/(?:programy|uslugi)/\S+)\n"
    r"\[\[? -[dex] \"\$\1\" \]\]? \|\| \1=/danaco/programy/(\S+)$",
    re.MULTILINE,
)
SCIEZKI_SERWERA = re.compile(r"/danaco/(?:programy|uslugi)/[^\s\"')]+")


def _para_z_mapy(nowa: str, stara: str) -> bool:
    """Para zgodna z ``UKLAD`` — wprost albo z tym samym plikiem w środku katalogu (``…/frankenphp``).

    ``nowa`` jest względna wobec /danaco/programy albo bezwzględna, ``stara`` — względna.
    """
    nowa = nowa.removeprefix(f"{PROGRAMY}/")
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
        sciezka
        for _, nowa, stara in PARY_ZAPASOWE.findall(tresc)
        for sciezka in (nowa, f"{PROGRAMY}/{stara}")
    }
    w_parach |= {nowa for nowa, _ in PARY_PROGRAM_KATALOG.findall(tresc)}
    for sciezka in SCIEZKI_SERWERA.findall(tresc):
        assert sciezka in w_parach, f"{skrypt}: {sciezka} poza parą nowy/stary"


# Usługi samego Nexusa, które na starym serwerze leżą w /danaco/programy, i ich ślady w starym
# układzie: katalog pozycji, polecenie w bin/ albo katalog bin/ jako PG_BIN (nakładka PostgreSQL).
STARE_SCIEZKI_USLUG = {
    "postgresql": re.compile(
        r"/danaco/programy/(?:postgresql-18\b|bin/(?:psql|pg_\w+|createdb|dropdb|initdb|postgres)\b)"
        r"|PG_BIN=/danaco/programy/bin\b"
    ),
    "valkey": re.compile(r"/danaco/programy/(?:valkey\b|bin/valkey-)"),
    "qdrant": re.compile(r"/danaco/programy/(?:bin/)?qdrant\b"),
    "frankenphp": re.compile(r"/danaco/programy/(?:bin/)?frankenphp\b"),
    "languagetool": re.compile(r"/danaco/programy/(?:bin/)?languagetool"),
    "caddy": re.compile(r"/danaco/programy/(?:bin/)?caddy\b"),
    "stalwart": re.compile(r"/danaco/programy/(?:bin/)?stalwart"),
}


def _samotne_stare_sciezki(tresc: str) -> list[str]:
    """Usługi, których stara ścieżka stoi w skrypcie bez pary ``/danaco/uslugi/<usługa>``."""
    return [
        usluga
        for usluga, wzorzec in STARE_SCIEZKI_USLUG.items()
        if wzorzec.search(tresc) and f"/danaco/uslugi/{usluga}" not in tresc
    ]


def _skrypty_deploy() -> list[Path]:
    """``deploy/**/*.sh`` i skrypty powłoki bez rozszerzenia (np. ``deploy/poczta/danaco-poczta-cert``)."""
    powloki = (b"#!/bin/sh", b"#!/bin/bash", b"#!/usr/bin/env bash", b"#!/usr/bin/env sh")
    return [
        plik
        for plik in sorted((REPO / "deploy").rglob("*"))
        if plik.is_file()
        and "node_modules" not in plik.parts
        and (plik.suffix == ".sh" or plik.read_bytes()[:32].startswith(powloki))
    ]


def test_wzorzec_samotnych_sciezek_lapie_stary_uklad() -> None:
    assert _samotne_stare_sciezki("PG_BIN=/danaco/programy/bin\n") == ["postgresql"]
    assert _samotne_stare_sciezki("X=/danaco/programy/bin/valkey-cli\n") == ["valkey"]
    assert _samotne_stare_sciezki("F=/danaco/uslugi/frankenphp/frankenphp\n") == []
    zapasowa = 'F=/danaco/uslugi/frankenphp/frankenphp\n[ -x "$F" ] || F=/danaco/programy/bin/frankenphp\n'
    assert _samotne_stare_sciezki(zapasowa) == []
    # JDK agenta (buduj-apk.sh) i narzędzia agenta nie są usługami Nexusa.
    assert _samotne_stare_sciezki("JDK=/danaco/programy/kod/java/jdk-21\nT=/danaco/programy/bin/tika\n") == []


def test_skrypty_deploy_bez_samotnych_sciezek_uslug_ze_starego_ukladu() -> None:
    """Stara ścieżka usługi Nexusa w skrypcie wdrożenia tylko w parze z nowym układem.

    Na ns341156 usługi Nexusa leżą w /danaco/uslugi, a /danaco/programy to programy agenta
    (bez postgresql-18, valkey… i bez ich poleceń w bin/). Stara ścieżka zostaje tam, gdzie
    skrypt działa też na starym serwerze — jako gałąź zapasowa obok /danaco/uslugi/<usługa>
    (pliki czytane na żywo, np. deploy/chmura/konfiguracja.sh) albo jako strona źródła
    przeprowadzki obok strony celu (deploy/serwer/przenies-baze.sh).
    """
    skrypty = _skrypty_deploy()
    assert len(skrypty) > 10 and REPO / "deploy/poczta/danaco-poczta-cert" in skrypty
    samotne = {
        str(skrypt.relative_to(REPO)): uslugi
        for skrypt in skrypty
        if (uslugi := _samotne_stare_sciezki(skrypt.read_text(encoding="utf-8")))
    }
    assert samotne == {}
