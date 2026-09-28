"""Szablony usług pomocniczych dla ns341156 obok plików czytanych na żywo przez ns3066572.

Usługi serwera ns3066572 czytają pg_hba.conf, valkey.conf, config.yaml Qdranta, Caddyfile
i ustawienia PHP chmury wprost z drzewa roboczego, a PostgreSQL, Valkey i Qdrant nie rozwijają
zmiennych. Te pliki zostają więc gotowe, a szablony (``*.szablon``) leżą obok. Szablon
z wartościami ns3066572 ma dawać bajt w bajt dzisiejszy plik — zmiana jednego bez drugiego
rozjechałaby serwery — a z wartościami ns341156 układ nowego serwera: konto danaco-nexus
i dane w /danaco/nexus/aplikacja/produkcja/dane.

``deploy/chmura/occ.sh`` woła Nexus przy zakładaniu kont chmury. Bez parametrów ma działać jak
dziś na ns3066572, z parametrami — na koncie i w katalogach nowego serwera.
"""

from __future__ import annotations

import importlib.util
import json
import os
import pwd
import re
import shutil
import subprocess
import sys
from pathlib import Path
from types import ModuleType

import pytest

from nexus.sciezki_programow import sciezka_programu

KORZEN = Path(__file__).resolve().parents[2]
DEPLOY = KORZEN / "deploy"
RENDERER = DEPLOY / "serwer" / "renderuj.py"
WARTOSCI = DEPLOY / "serwer" / "wartosci"
OCC = DEPLOY / "chmura" / "occ.sh"
FRANKENPHP = sciezka_programu("frankenphp", "frankenphp")
#: Szablon → plik, który usługa serwera ns3066572 czyta na żywo (ścieżki względem deploy/).
SZABLONY = {
    "postgres/pg_hba.conf.szablon": "postgres/pg_hba.conf",
    "valkey/valkey.conf.szablon": "valkey/valkey.conf",
    "qdrant/config.yaml.szablon": "qdrant/config.yaml",
    "chmura/Caddyfile.szablon": "chmura/Caddyfile",
    "chmura/php.szablon/nextcloud.ini.szablon": "chmura/php/nextcloud.ini",
}
DANE_NS341156 = "/danaco/nexus/aplikacja/produkcja/dane/"


def _zaladuj_renderer() -> ModuleType:
    spec = importlib.util.spec_from_file_location("renderuj", RENDERER)
    assert spec is not None and spec.loader is not None
    modul = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modul)
    return modul


renderer = _zaladuj_renderer()


def _wynik(szablon: str, serwer: str) -> str:
    wartosci = renderer.wczytaj_wartosci(WARTOSCI / f"{serwer}.txt")
    return renderer.renderuj(renderer.czytaj(DEPLOY / szablon), wartosci)


def _renderuj(*argumenty: str | Path) -> subprocess.CompletedProcess[str]:
    polecenie = [sys.executable, str(RENDERER), *map(str, argumenty)]
    return subprocess.run(polecenie, capture_output=True, text=True, check=False)


@pytest.mark.parametrize(("szablon", "plik"), sorted(SZABLONY.items()))
def test_wartosci_ns3066572_daja_plik_czytany_dzis_przez_usluge(szablon: str, plik: str) -> None:
    assert _wynik(szablon, "ns3066572").encode("utf-8") == (DEPLOY / plik).read_bytes()


@pytest.mark.parametrize("szablon", sorted(SZABLONY))
def test_wartosci_ns341156_daja_uklad_nowego_serwera(szablon: str) -> None:
    tekst = _wynik(szablon, "ns341156")

    assert "{{" not in tekst
    assert "danaco-serwis" not in tekst
    assert "/danaco/projekty" not in tekst
    sciezki = re.findall(r"/danaco/[^\s\"']+", tekst)
    assert [sciezka for sciezka in sciezki if not sciezka.startswith(DANE_NS341156)] == []


def test_pg_hba_ns341156_wpuszcza_przez_peer_role_danaco_nexus() -> None:
    wpisy = [
        wiersz.split()
        for wiersz in _wynik("postgres/pg_hba.conf.szablon", "ns341156").splitlines()
        if wiersz.strip() and not wiersz.startswith("#")
    ]

    assert wpisy == [
        ["local", "nextcloud", "nextcloud", "scram-sha-256"],
        ["local", "all", "danaco-nexus", "peer"],
        ["local", "replication", "danaco-nexus", "peer"],
    ]


def test_kazde_ustawienie_php_chmury_ma_szablon() -> None:
    """PHP wczytuje każdy plik *.ini z katalogu — plik bez szablonu nie trafiłby na ns341156."""
    ini = {sciezka.name for sciezka in (DEPLOY / "chmura" / "php").iterdir()}

    assert {f"chmura/php.szablon/{nazwa}.szablon" for nazwa in ini} <= set(SZABLONY)


def test_symbol_bez_wartosci_zatrzymuje_renderowanie() -> None:
    with pytest.raises(renderer.BladSzablonu, match="DANE"):
        renderer.renderuj("dir {{DANE}}/valkey\n", {"KONTO": "danaco-nexus"})


@pytest.mark.parametrize("tekst", ["{{dane}}/x", "{{ DANE }}/x", "{{DANE/x", "{{{DANE}}/x"])
def test_niepoprawny_symbol_zatrzymuje_renderowanie(tekst: str) -> None:
    with pytest.raises(renderer.BladSzablonu, match="bez poprawnego symbolu"):
        renderer.renderuj(tekst, {"DANE": "/dane"})


def test_zapis_i_sprawdzenie_wyniku(tmp_path: Path) -> None:
    wynik = tmp_path / "valkey.conf"
    polecenie = ("-w", WARTOSCI / "ns341156.txt", DEPLOY / "valkey" / "valkey.conf.szablon", "-o", wynik)

    assert _renderuj(*polecenie).returncode == 0
    assert wynik.read_text(encoding="utf-8") == _wynik("valkey/valkey.conf.szablon", "ns341156")
    assert _renderuj(*polecenie, "--sprawdz").returncode == 0

    wynik.write_text(wynik.read_text(encoding="utf-8") + "maxmemory 1gb\n", encoding="utf-8")
    rozny = _renderuj(*polecenie, "--sprawdz")

    assert rozny.returncode == 1
    assert "-maxmemory 1gb" in rozny.stdout
    assert wynik.read_text(encoding="utf-8").endswith("maxmemory 1gb\n"), "--sprawdz niczego nie zapisuje"


def test_blad_szablonu_nie_zostawia_pliku(tmp_path: Path) -> None:
    szablon = tmp_path / "usluga.conf.szablon"
    szablon.write_text("dir {{BRAK}}/usluga\n", encoding="utf-8")

    blad = _renderuj("-w", WARTOSCI / "ns341156.txt", szablon, "-o", tmp_path / "usluga.conf")

    assert blad.returncode == 2
    assert "BRAK" in blad.stderr
    assert list(tmp_path.iterdir()) == [szablon]


def _biezace_konto() -> str:
    return pwd.getpwuid(os.getuid()).pw_name


def _atrapa_sudo(katalog: Path) -> tuple[Path, Path]:
    """sudo, które niczego nie uruchamia, tylko zapisuje swoje argumenty po jednym w wierszu."""
    programy = katalog / "bin"
    programy.mkdir()
    zapis = katalog / "sudo-argumenty.txt"
    sudo = programy / "sudo"
    sudo.write_text(f'#!/bin/sh\nprintf "%s\\n" "$@" > "{zapis}"\n', encoding="utf-8")
    sudo.chmod(0o755)
    return programy, zapis


def _srodowisko_occ(programy: Path | None = None, **parametry: str) -> dict[str, str]:
    """Środowisko testów bez parametrów chmury, opcjonalnie z atrapami na początku PATH."""
    srodowisko = {
        nazwa: wartosc for nazwa, wartosc in os.environ.items() if not nazwa.startswith("NEXUS_CHMURA_")
    }
    if programy is not None:
        srodowisko["PATH"] = f"{programy}{os.pathsep}{srodowisko.get('PATH', '/usr/bin:/bin')}"
    srodowisko.update(parametry)
    return srodowisko


@pytest.mark.skipif(_biezace_konto() == "danaco-serwis", reason="konto usługi uruchomiłoby prawdziwy occ")
def test_occ_bez_parametrow_przechodzi_na_konto_danaco_serwis(tmp_path: Path) -> None:
    """Jak dziś na ns3066572: z innego konta sudo na danaco-serwis, bez dodatkowego env."""
    programy, zapis = _atrapa_sudo(tmp_path)
    srodowisko = _srodowisko_occ(programy)
    assert shutil.which("sudo", path=srodowisko["PATH"]) == str(programy / "sudo")

    wynik = subprocess.run([str(OCC), "status"], env=srodowisko, capture_output=True, text=True, check=False)

    assert wynik.returncode == 0, wynik.stderr
    assert zapis.read_text(encoding="utf-8").splitlines() == ["-u", "danaco-serwis", str(OCC), "status"]


def test_occ_przekazuje_przez_sudo_ustawione_parametry(tmp_path: Path) -> None:
    """sudo czyści środowisko — bez przekazania wprost parametry nowego serwera by przepadły."""
    programy, zapis = _atrapa_sudo(tmp_path)
    parametry = {
        "NEXUS_CHMURA_KONTO": "konto-testowe-occ",
        "NEXUS_CHMURA_KATALOG": "/danaco/nexus/aplikacja/produkcja/dane/nextcloud",
        "NEXUS_CHMURA_TMP": "/danaco/nexus/aplikacja/produkcja/dane/tmp",
    }

    wynik = subprocess.run(
        [str(OCC), "user:delete", "jan"],
        env=_srodowisko_occ(programy, **parametry),
        capture_output=True,
        text=True,
        check=False,
    )

    assert wynik.returncode == 0, wynik.stderr
    assert zapis.read_text(encoding="utf-8").splitlines() == [
        "-u",
        "konto-testowe-occ",
        "env",
        *(f"{nazwa}={wartosc}" for nazwa, wartosc in parametry.items()),
        str(OCC),
        "user:delete",
        "jan",
    ]


@pytest.mark.skipif(not FRANKENPHP.exists(), reason="brak FrankenPHP na tym serwerze")
def test_occ_uruchamia_occ_nextcloud_w_katalogach_z_parametrow(tmp_path: Path) -> None:
    """Gałąź konta usługi: ustawienia PHP, katalogi i argumenty trafiają do occ Nextcloud."""
    katalog = tmp_path / "nextcloud"
    (katalog / "nextcloud").mkdir(parents=True)
    (katalog / "nextcloud" / "occ").write_text(
        "<?php echo json_encode(['ini' => getenv('PHP_INI_SCAN_DIR'), 'tmp' => getenv('TMPDIR'),"
        " 'home' => getenv('HOME'), 'cwd' => getcwd(), 'argv' => array_slice($argv, 1)]);\n",
        encoding="utf-8",
    )
    (tmp_path / "php").mkdir()
    (tmp_path / "tmp").mkdir()
    srodowisko = _srodowisko_occ(
        NEXUS_CHMURA_KONTO=_biezace_konto(),
        NEXUS_CHMURA_KATALOG=str(katalog),
        NEXUS_CHMURA_PHP_INI=str(tmp_path / "php"),
        NEXUS_CHMURA_TMP=str(tmp_path / "tmp"),
        # Te trzy skrypt ustawia sam — wartości wywołującego nie mogą dojść do occ.
        PHP_INI_SCAN_DIR="/nie-istnieje",
        TMPDIR="/nie-istnieje",
        HOME="/nie-istnieje",
    )

    wynik = subprocess.run(
        [str(OCC), "user:add", "--password-from-env", "jan"],
        env=srodowisko,
        capture_output=True,
        text=True,
        check=False,
        timeout=60,
    )

    assert wynik.returncode == 0, wynik.stderr
    odczyt = json.loads(wynik.stdout)
    assert Path(odczyt.pop("cwd")).resolve() == (katalog / "nextcloud").resolve()
    assert odczyt == {
        "ini": str(tmp_path / "php"),
        "tmp": str(tmp_path / "tmp"),
        "home": str(katalog),
        "argv": ["user:add", "--password-from-env", "jan"],
    }
