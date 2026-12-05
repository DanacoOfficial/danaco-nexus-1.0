# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Szablony usług pomocniczych (pg_hba.conf, valkey.conf, config.yaml Qdranta, Caddyfile chmury,
ustawienia PHP chmury) i skrypty chmury.

PostgreSQL, Valkey i Qdrant nie rozwijają zmiennych, więc instalacja renderuje szablony
(``*.szablon``) z wartościami serwera ns341156 do ``config/`` produkcji: konto danaco-nexus
i dane w /danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/data.
Repozytorium nie trzyma gotowych plików.

``deploy/chmura/occ.sh`` woła Nexus przy zakładaniu kont chmury. Bez parametrów działa na koncie
i w katalogach produkcji ns341156, z parametrami — w podanych.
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

from nexus.config import KATALOG_PLATFORMY
from nexus.sciezki_programow import sciezka_programu

KORZEN = Path(__file__).resolve().parents[2]
DEPLOY = KORZEN / "deploy"
RENDERER = KATALOG_PLATFORMY / "kontrole" / "renderuj.py"
#: Katalog plików wartości serwera (``wartosci-<serwer>.env``, wspólnych z jednostkami systemd).
WARTOSCI = KATALOG_PLATFORMY / "kontrole"
OCC = DEPLOY / "chmura" / "occ.sh"
FRANKENPHP = sciezka_programu("frankenphp", "frankenphp")
#: Szablon → plik w ``konfiguracja/`` produkcji, który czyta usługa (względem deploy/ i konfiguracja/).
SZABLONY = {
    "postgres/pg_hba.conf.szablon": "postgres/pg_hba.conf",
    "postgres/pg_ident.conf.szablon": "postgres/pg_ident.conf",
    "valkey/valkey.conf.szablon": "valkey/valkey.conf",
    "qdrant/config.yaml.szablon": "qdrant/config.yaml",
    "chmura/Caddyfile.szablon": "chmura/Caddyfile",
    "chmura/php.szablon/nextcloud.ini.szablon": "chmura/php/nextcloud.ini",
}
DANE_NS341156 = "/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/data/"
KONFIGURACJA_NS341156 = "/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/config/"
# Wzorzec ścieżek w teście zaczyna dopasowanie od „/danaco/”, więc przedrostek /etc/ nie wchodzi do wyniku.
SEKRETY_NS341156 = "/danaco/secrets/danaco-nexus-1.0/nexus/production/"


def _zaladuj_renderer() -> ModuleType:
    spec = importlib.util.spec_from_file_location("renderuj", RENDERER)
    assert spec is not None and spec.loader is not None
    modul = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modul)
    return modul


renderer = _zaladuj_renderer()


def _wynik(szablon: str, serwer: str) -> str:
    wartosci = renderer.wczytaj_wartosci(WARTOSCI / f"wartosci-{serwer}.env")
    # Jak w deploy/instalacja.sh: sekret SSO chmury leży w katalogu sekretów etapu produkcji.
    wartosci["CHMURA_SEKRETY"] = wartosci["PRODUCTION_SEKRETY"]
    return renderer.renderuj(renderer.czytaj(DEPLOY / szablon), wartosci)


def _renderuj(*argumenty: str | Path) -> subprocess.CompletedProcess[str]:
    polecenie = [sys.executable, str(RENDERER), *map(str, argumenty)]
    return subprocess.run(polecenie, capture_output=True, text=True, check=False)


@pytest.mark.parametrize(("szablon", "plik"), sorted(SZABLONY.items()))
def test_repozytorium_trzyma_tylko_szablony(szablon: str, plik: str) -> None:
    """Gotowe pliki powstają w konfiguracja/ serwera, nie w repozytorium."""
    assert (DEPLOY / szablon).is_file()
    assert not (DEPLOY / plik).exists(), plik
    assert sorted(p.name for p in WARTOSCI.glob("wartosci*")) == ["wartosci-ns341156.env"]


@pytest.mark.parametrize("szablon", sorted(SZABLONY))
def test_wartosci_ns341156_daja_uklad_nowego_serwera(szablon: str) -> None:
    tekst = _wynik(szablon, "ns341156")

    assert "{{" not in tekst
    assert "danaco-serwis" not in tekst
    assert "/danaco/projekty" not in tekst
    sciezki = re.findall(r"/danaco(?:-nexus)?/[^\s\"']+", tekst)
    dozwolone = (DANE_NS341156, KONFIGURACJA_NS341156, SEKRETY_NS341156)
    assert [sciezka for sciezka in sciezki if not sciezka.startswith(dozwolone)] == []


def test_pg_hba_ns341156_wpuszcza_przez_peer_role_danaco_nexus() -> None:
    wpisy = [
        wiersz.split()
        for wiersz in _wynik("postgres/pg_hba.conf.szablon", "ns341156").splitlines()
        if wiersz.strip() and not wiersz.startswith("#")
    ]

    assert wpisy == [
        ["local", "nextcloud", "nextcloud", "scram-sha-256"],
        # Chmura testowa przedsionka: osobna rola i baza (deploy/chmura/staging.sh).
        ["local", "nextcloud_test", "nextcloud_test", "scram-sha-256"],
        # Serwer Sync Nexus One: własna rola z hasłem, tylko jego baza.
        ["local", "nexus_one_sync", "nexus_one_sync", "scram-sha-256"],
        ["local", "nexus_one_sync_test", "nexus_one_sync_test", "scram-sha-256"],
        # Rola aplikacji produkcji bez superużytkownika — tylko baza nexus, przez mapę pg_ident.
        ["local", "nexus", "nexus_app", "peer", "map=nexus"],
        # Przedsionek na własnym koncie — tylko jego baza, przez mapę pg_ident.
        ["local", "nexus_przedsionek", "nexus_test_app", "peer", "map=przedsionek"],
        # Nexus Home: role etapów przez mapy pg_ident (nexus-home/kod/deploy/README.md, „Baza”).
        ["local", "nexus_home", "nexus_home_app", "peer", "map=nexus_home"],
        ["local", "nexus_home_przedsionek", "nexus_home_test_app", "peer", "map=nexus_home_przedsionek"],
        # Konto usług Nexusa (NEXUS_UZYTKOWNIK, rola superużytkownika klastra) — peer przez mapę nexus_admin.
        ["local", "all", "danaco-nexus", "peer", "map=nexus_admin"],
        ["local", "replication", "danaco-nexus", "peer", "map=nexus_admin"],
    ]


def test_pg_ident_ns341156_mapuje_konto_uslug_na_role_aplikacji() -> None:
    wpisy = [
        wiersz.split()
        for wiersz in _wynik("postgres/pg_ident.conf.szablon", "ns341156").splitlines()
        if wiersz.strip() and not wiersz.startswith("#")
    ]

    assert wpisy == [
        # Etap B podziału kont (API, worker, media, monitor na danaco-nexus-agent, NEXUS_ETAP_B_UZYTKOWNIK).
        ["nexus", "danaco-nexus-agent", "nexus_app"],
        ["przedsionek", "danaco-nexus-test", "nexus_test_app"],
        ["nexus_home", "danaco-nexus", "nexus_home_app"],
        ["nexus_home_przedsionek", "danaco-nexus", "nexus_home_test_app"],
        ["nexus", "danaco-nexus", "nexus_app"],
        # Superużytkownik klastra: konto usług i (do przełączenia etapu B) konto agenta.
        ["nexus_admin", "danaco-nexus", "danaco-nexus"],
        ["nexus_admin", "danaco-nexus-agent", "danaco-nexus"],
    ]


def test_qdrant_z_tokenami_jwt_dopiero_po_oddzieleniu_przedsionka() -> None:
    """jwt_rbac wymaga klucza API; do oddzielenia przedsionka wyłączony."""
    assert "  jwt_rbac: false\n" in _wynik("qdrant/config.yaml.szablon", "ns341156")


def test_kazdy_szablon_php_chmury_trafia_do_instalacji() -> None:
    """PHP wczytuje każdy plik *.ini z katalogu — instalacja renderuje każdy szablon z php.szablon/."""
    szablony = {f"chmura/php.szablon/{p.name}" for p in (DEPLOY / "chmura" / "php.szablon").iterdir()}

    assert szablony and szablony <= set(SZABLONY)


def test_symbol_bez_wartosci_zatrzymuje_renderowanie() -> None:
    with pytest.raises(renderer.BladSzablonu, match="DANE"):
        renderer.renderuj("dir {{DANE}}/valkey\n", {"KONTO": "danaco-nexus"})


@pytest.mark.parametrize("tekst", ["{{dane}}/x", "{{ DANE }}/x", "{{DANE/x", "{{{DANE}}/x"])
def test_niepoprawny_symbol_zatrzymuje_renderowanie(tekst: str) -> None:
    with pytest.raises(renderer.BladSzablonu, match="bez poprawnego symbolu"):
        renderer.renderuj(tekst, {"DANE": "/dane"})


def test_zapis_i_sprawdzenie_wyniku(tmp_path: Path) -> None:
    wynik = tmp_path / "valkey.conf"
    wartosci = WARTOSCI / "wartosci-ns341156.env"
    polecenie = ("-w", wartosci, DEPLOY / "valkey" / "valkey.conf.szablon", "-o", wynik)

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

    blad = _renderuj("-w", WARTOSCI / "wartosci-ns341156.env", szablon, "-o", tmp_path / "usluga.conf")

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


@pytest.mark.skipif(_biezace_konto() == "danaco-nexus", reason="konto usługi uruchomiłoby prawdziwy occ")
def test_occ_bez_parametrow_przechodzi_na_konto_danaco_nexus(tmp_path: Path) -> None:
    """Bez parametrów: z innego konta sudo na konto usług danaco-nexus, bez dodatkowego env."""
    programy, zapis = _atrapa_sudo(tmp_path)
    srodowisko = _srodowisko_occ(programy)
    assert shutil.which("sudo", path=srodowisko["PATH"]) == str(programy / "sudo")

    wynik = subprocess.run([str(OCC), "status"], env=srodowisko, capture_output=True, text=True, check=False)

    assert wynik.returncode == 0, wynik.stderr
    assert zapis.read_text(encoding="utf-8").splitlines() == ["-u", "danaco-nexus", str(OCC), "status"]


def test_occ_przekazuje_przez_sudo_ustawione_parametry(tmp_path: Path) -> None:
    """sudo czyści środowisko — bez przekazania wprost podane parametry by przepadły."""
    programy, zapis = _atrapa_sudo(tmp_path)
    parametry = {
        "NEXUS_CHMURA_KONTO": "konto-testowe-occ",
        "NEXUS_CHMURA_KATALOG": (
            "/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/data/nextcloud"
        ),
        "NEXUS_CHMURA_TMP": (
            "/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/data/tmp"
        ),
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


INSTALACJA = DEPLOY / "instalacja.sh"
KONFIGURACJA_CHMURY = DEPLOY / "chmura" / "konfiguracja.sh"
#: sudo instalacji: bez zmiany konta, a „install -d -o … -g …” bez właściciela (test nie jest rootem).
ATRAPA_SUDO_INSTALACJI = """sudo() {
    if [ "$1" = -u ]; then shift 2; fi
    if [ "$1" = install ]; then install -d -m 0700 "${@: -1}"; return; fi
    "$@"
}
"""


def _zainstaluj_konfiguracje(konfiguracja: Path) -> subprocess.CompletedProcess[str]:
    """``zainstaluj_konfiguracje_uslug`` z deploy/instalacja.sh z wartościami ns341156."""
    # Jak w instalacji: katalog sekretów produkcji to katalog pliku środowiska etapu.
    sekrety_produkcji = renderer.wczytaj_wartosci(WARTOSCI / "wartosci-ns341156.env")["PRODUCTION_SEKRETY"]
    skrypt = (
        "set -euo pipefail\n"
        f"eval \"$(sed -n '/^zainstaluj_konfiguracje_uslug() {{/,/^}}/p' {INSTALACJA})\"\n"
        f"{ATRAPA_SUDO_INSTALACJI}"
        f"PROJEKT={KORZEN} PLATFORMA={KATALOG_PLATFORMY} PYTHON={sys.executable}"
        f" USLUGA_UZYTKOWNIK=konto GRUPA_USLUG=grupa SEKRETY_PRODUKCJI={sekrety_produkcji}"
        f" WARTOSCI_USLUG={WARTOSCI / 'wartosci-ns341156.env'} KONFIGURACJA_USLUG={konfiguracja}\n"
        "ZMIENIONE_USLUGI=()\n"
        "zainstaluj_konfiguracje_uslug\n"
        'echo "zmienione: ${ZMIENIONE_USLUGI[*]}"\n'
    )
    return subprocess.run(
        ["bash", "-c", skrypt],
        capture_output=True,
        text=True,
        timeout=60,
        check=False,
        stdin=subprocess.DEVNULL,
    )


def test_instalacja_renderuje_konfiguracje_uslug_do_katalogu_konfiguracji(tmp_path: Path) -> None:
    """Jednostki czytają pliki usług z konfiguracja/, więc instalacja je tam renderuje."""
    konfiguracja = tmp_path / "konfiguracja"

    wynik = _zainstaluj_konfiguracje(konfiguracja)

    assert wynik.returncode == 0, wynik.stderr[-2000:]
    oczekiwane = {plik: _wynik(szablon, "ns341156") for szablon, plik in SZABLONY.items()}
    zapisane = {str(p.relative_to(konfiguracja)) for p in konfiguracja.rglob("*") if p.is_file()}
    assert zapisane == set(oczekiwane)
    for plik, tekst in oczekiwane.items():
        assert (konfiguracja / plik).read_text(encoding="utf-8") == tekst, plik
        assert (konfiguracja / plik).stat().st_mode & 0o777 == 0o640, plik
    assert konfiguracja.stat().st_mode & 0o777 == 0o700
    assert "zmienione: danaco-nexus-postgres.service danaco-nexus-valkey.service" in wynik.stdout

    powtorka = _zainstaluj_konfiguracje(konfiguracja)
    assert powtorka.returncode == 0, powtorka.stderr[-2000:]
    assert "zapisano" not in powtorka.stdout
    assert powtorka.stdout.splitlines()[-1] == "zmienione: "

    (konfiguracja / "valkey" / "valkey.conf").write_text("port 6379\n", encoding="utf-8")
    naprawa = _zainstaluj_konfiguracje(konfiguracja)
    assert naprawa.returncode == 0, naprawa.stderr[-2000:]
    assert naprawa.stdout.splitlines()[-1] == "zmienione: danaco-nexus-valkey.service"
    assert (konfiguracja / "valkey" / "valkey.conf").read_text(encoding="utf-8") == oczekiwane[
        "valkey/valkey.conf"
    ]


STARE_SCIEZKI_CHMURY = "'datadirectory' => '/stary/dane', 'dbhost' => '/stary/run:5433'"


def _frankenphp_konfiguracji() -> Path | None:
    for sciezka in (
        Path("/danaco-nexus/danaco-services/frankenphp/frankenphp"),
        Path("/danaco-nexus/danaco-programs/bin/frankenphp"),
    ):
        if os.access(sciezka, os.X_OK):
            return sciezka
    return None


@pytest.mark.skipif(
    _frankenphp_konfiguracji() is None, reason="brak FrankenPHP konfiguracja.sh na tym serwerze"
)
@pytest.mark.parametrize(
    ("instalacja", "occ_dziala", "przeniesiona"),
    [
        (f"'installed' => true, {STARE_SCIEZKI_CHMURY}", False, True),
        (f"'installed' => false, {STARE_SCIEZKI_CHMURY}", False, False),
        ("'installed' => true, 'datadirectory' => '{dane}', 'dbhost' => '{run}:5433'", False, False),
        # Inne ścieżki, ale occ wstaje i zgłasza instalację: działająca instancja idzie dalej.
        (f"'installed' => true, {STARE_SCIEZKI_CHMURY}", True, False),
    ],
)
def test_konfiguracja_chmury_nie_instaluje_na_przeniesionej_instancji(
    tmp_path: Path, instalacja: str, occ_dziala: bool, przeniesiona: bool
) -> None:
    """config.php z innymi katalogami: kod 3 przed krokiem bazy (bez nowego db-haslo), bez instalacji."""
    katalog = tmp_path / "nextcloud"
    (katalog / "nextcloud" / "config").mkdir(parents=True)
    if occ_dziala:
        (katalog / "nextcloud" / "occ").write_text(
            "<?php\necho json_encode(['installed' => true]), \"\\n\";\n", encoding="utf-8"
        )
    dane, gniazda = tmp_path / "chmura", tmp_path / "run"
    wpisy = instalacja.format(dane=dane, run=gniazda)
    (katalog / "nextcloud" / "config" / "config.php").write_text(
        f"<?php\n$CONFIG = array ({wpisy});\n", encoding="utf-8"
    )
    for podkatalog in ("php", "tmp", "run"):
        (tmp_path / podkatalog).mkdir()
    srodowisko = _srodowisko_occ(
        NEXUS_CHMURA_KONTO=_biezace_konto(),
        NEXUS_CHMURA_KATALOG=str(katalog),
        NEXUS_CHMURA_DANE=str(dane),
        NEXUS_CHMURA_GNIAZDA=str(gniazda),
        NEXUS_CHMURA_TMP=str(tmp_path / "tmp"),
        NEXUS_CHMURA_PHP_INI=str(tmp_path / "php"),
        NEXUS_CHMURA_TOKEN_FILE=str(tmp_path / "chmura-token"),
    )

    wynik = subprocess.run(
        [str(KONFIGURACJA_CHMURY)], env=srodowisko, capture_output=True, text=True, check=False, timeout=120
    )

    if przeniesiona:
        assert wynik.returncode == 3, wynik.stdout[-1000:] + wynik.stderr[-1000:]
        assert "popraw datadirectory i dbhost" in wynik.stderr
        assert "== Baza danych" not in wynik.stdout
        assert not (katalog / "db-haslo").exists(), "krok bazy ruszył mimo przeniesionej instancji"
    else:
        # Dalej jak dotąd: krok bazy (tu bez klastra, więc kończy się błędem, ale nie kodem 3).
        assert wynik.returncode not in (0, 3), wynik.stdout[-1000:] + wynik.stderr[-1000:]
        assert "== Baza danych nextcloud" in wynik.stdout
        assert (katalog / "db-haslo").exists()


def _parametry_instalacji(**wartosci: str) -> dict[str, dict[str, str]]:
    """Tablice PARAMETRY_CLI i PARAMETRY_CHMURY z deploy/instalacja.sh przy podanych wartościach."""
    skrypt = (
        "set -euo pipefail\n"
        + "".join(f"{nazwa}={wartosc}\n" for nazwa, wartosc in wartosci.items())
        + f"eval \"$(sed -n '/^# Skrypty pomocnicze dostają/,/NEXUS_CHMURA_PHP_INI=/p' {INSTALACJA})\"\n"
        'printf "CLI %s\\n" "${PARAMETRY_CLI[@]}"\n'
        'printf "CHMURA %s\\n" "${PARAMETRY_CHMURY[@]}"\n'
    )
    wynik = subprocess.run(
        ["bash", "-c", skrypt],
        capture_output=True,
        text=True,
        timeout=30,
        check=True,
        stdin=subprocess.DEVNULL,
    )
    tablice: dict[str, dict[str, str]] = {"CLI": {}, "CHMURA": {}}
    for wiersz in wynik.stdout.splitlines():
        tablica, _, para = wiersz.partition(" ")
        nazwa, _, wartosc = para.partition("=")
        tablice[tablica][nazwa] = wartosc
    return tablice


@pytest.mark.parametrize(
    "uzytkownicy",
    ["/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/data/uzytkownicy", ""],
)
def test_instalacja_przekazuje_skryptom_chmury_i_cli_komplet_parametrow(uzytkownicy: str) -> None:
    """Parametry instalacji pod nazwami, które czytają skrypty pomocnicze.

    Bez któregokolwiek z nich deploy/nexus-cli.sh albo deploy/chmura/*.sh po cichu wraca do
    swoich wartości domyślnych, a te nie muszą zgadzać się z NEXUS_KONTO czy NEXUS_DANE instalacji.
    """
    dane = "/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/data"
    tablice = _parametry_instalacji(
        USLUGA_UZYTKOWNIK="danaco-nexus",
        WYDANIE_PRODUKCJI="/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/current",
        ENV_WSPOLNE="/k/nexus.env",
        ENV_ETAPU="/k/produkcja.env",
        DANE=dane,
        UZYTKOWNICY=uzytkownicy,
        KONFIGURACJA_USLUG="/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/config",
    )
    assert tablice["CLI"] == {
        "NEXUS_USLUGA_UZYTKOWNIK": "danaco-nexus",
        "NEXUS_PRODUKCJA_WERSJA": (
            "/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/current"
        ),
        "NEXUS_PRODUKCJA_KONFIGURACJA": "/k/nexus.env:/k/produkcja.env",
        "NEXUS_PRODUKCJA_DOM": dane,
    }
    assert tablice["CHMURA"] == {
        "NEXUS_CHMURA_KONTO": "danaco-nexus",
        "NEXUS_CHMURA_KATALOG": f"{dane}/nextcloud",
        "NEXUS_CHMURA_DANE": f"{uzytkownicy}/chmura" if uzytkownicy else f"{dane}/nextcloud/dane",
        "NEXUS_CHMURA_GNIAZDA": f"{dane}/run",
        "NEXUS_CHMURA_TMP": f"{dane}/tmp",
        "NEXUS_CHMURA_PHP_INI": (
            "/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/config/chmura/php"
        ),
    }
    cli = (DEPLOY / "nexus-cli.sh").read_text(encoding="utf-8")
    chmura = KONFIGURACJA_CHMURY.read_text(encoding="utf-8")
    assert all(nazwa in cli for nazwa in tablice["CLI"]), "nexus-cli.sh nie czyta któregoś parametru"
    assert all(nazwa in chmura for nazwa in tablice["CHMURA"]), "konfiguracja.sh nie czyta któregoś parametru"


def test_instalacja_buduje_wydanie_z_katalogiem_aplikacji_i_path_uslug() -> None:
    """Pierwsze wydanie instalacji idzie wspólnymi skryptami wydań z PATH usług dla kontroli."""
    tekst = INSTALACJA.read_text(encoding="utf-8")
    assert re.search(r'NEXUS_PATH_USLUGI="\$PATH_USLUGI" "\$WYDANIA/zbuduj\.sh" nexus', tekst), (
        "instalacja woła zbuduj.sh bez NEXUS_PATH_USLUGI"
    )
    assert re.search(r'\[ ! -d "\$WERSJE/\$ZNACZNIK" \]', tekst)
    assert '"$WYDANIA/wypchnij.sh" nexus produkcja "$ZNACZNIK"' in tekst
    haki = (DEPLOY / "wydania" / "aplikacja.sh").read_text(encoding="utf-8")
    assert "NEXUS_PATH_USLUGI" in haki


def _wartosci_domyslne(skrypt: Path, od: str, do: str, nazwy: list[str]) -> dict[str, str]:
    """Wartości zmiennych z bloku ``od``…``do`` skryptu wyliczone bez parametrów NEXUS_CHMURA_*."""
    wypisz = "".join(f'printf "%s=%s\\n" {nazwa} "${nazwa}"\n' for nazwa in nazwy)
    polecenie = f"set -euo pipefail\neval \"$(sed -n '/^{od}/,/^{do}/p' {skrypt})\"\n{wypisz}"
    wynik = subprocess.run(
        ["bash", "-c", polecenie], env=_srodowisko_occ(), capture_output=True, text=True, check=True
    )
    return dict(wiersz.split("=", 1) for wiersz in wynik.stdout.splitlines())


def test_skrypty_chmury_bez_parametrow_biora_uklad_produkcji() -> None:
    """Wartości domyślne occ.sh i konfiguracja.sh to katalogi produkcji ns341156, jak na serwerze."""
    produkcja = "/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus"

    assert _wartosci_domyslne(
        OCC, "PRODUKCJA=", "TYMCZASOWE=", ["KONTO", "KATALOG", "PHP_INI", "TYMCZASOWE"]
    ) == {
        "KONTO": "danaco-nexus",
        "KATALOG": f"{produkcja}/data/nextcloud",
        "PHP_INI": f"{produkcja}/config/chmura/php",
        "TYMCZASOWE": f"{produkcja}/data/tmp",
    }
    assert _wartosci_domyslne(
        KONFIGURACJA_CHMURY,
        "PRODUKCJA=",
        "PHP_INI=",
        ["KONTO", "NC_KATALOG", "NC_DANE", "GNIAZDA", "PHP_INI", "BAZA", "VALKEY", "PROXY", "SCIEZKA_CHMURY"],
    ) == {
        "KONTO": "danaco-nexus",
        "NC_KATALOG": f"{produkcja}/data/nextcloud",
        "NC_DANE": f"{produkcja}/data/uzytkownicy/chmura",
        "GNIAZDA": f"{produkcja}/data/run",
        "PHP_INI": f"{produkcja}/config/chmura/php",
        # Produkcja: rola nextcloud, Valkey z gniazd produkcji, Caddy z 127.0.0.1, bez prefiksu ścieżki.
        "BAZA": "nextcloud",
        "VALKEY": f"{produkcja}/data/run/valkey.sock",
        "PROXY": "127.0.0.1",
        "SCIEZKA_CHMURY": "",
    }
    tekst = KONFIGURACJA_CHMURY.read_text(encoding="utf-8")
    assert 'TOKEN="${NEXUS_CHMURA_TOKEN_FILE:-$(nexus_sekrety_etapu produkcja)/cloud-token}"' in tekst


PRZEDSIONEK = "/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus"
CHMURA_PRZEDSIONKA = DEPLOY / "chmura" / "staging.sh"


def _wynik_przedsionka(szablon: str) -> str:
    """Szablon chmury z wartościami przedsionka — tak renderuje go deploy/chmura/staging.sh."""
    wartosci = renderer.wczytaj_wartosci(WARTOSCI / "wartosci-ns341156.env")
    wartosci |= {
        "CHMURA_DANE": wartosci["STAGING_DANE"],
        "CHMURA_KONFIGURACJA": wartosci["STAGING_KONFIGURACJA"],
        # Katalog sekretów przedsionka = katalog jego pliku środowiska (deploy/chmura/staging.sh).
        "CHMURA_SEKRETY": str(Path(wartosci["STAGING_ENV_ETAPU"]).parent),
        "CHMURA_PORT": wartosci["STAGING_CHMURA_PORT"],
    }
    return renderer.renderuj(renderer.czytaj(DEPLOY / szablon), wartosci)


@pytest.mark.parametrize("szablon", ["chmura/Caddyfile.szablon", "chmura/php.szablon/nextcloud.ini.szablon"])
def test_chmura_przedsionka_nie_siega_katalogow_produkcji(szablon: str) -> None:
    tekst = _wynik_przedsionka(szablon)

    assert "/produkcja" not in tekst
    sciezki = re.findall(r"/danaco(?:-nexus)?/[^\s\"']+", tekst)
    dozwolone = (
        f"{PRZEDSIONEK}/data/",
        f"{PRZEDSIONEK}/config/",
        # Wzorzec wyłapuje ścieżkę od „/danaco/”, więc sekrety etapu zaczynają się tu od /danaco/secrets/.
        "/danaco/secrets/danaco-nexus-1.0/nexus/staging/",
    )
    assert sciezki and all(s.startswith(dozwolone) for s in sciezki), sciezki


def test_chmura_przedsionka_na_wlasnym_porcie_i_z_wlasnym_sekretem() -> None:
    wartosci = renderer.wczytaj_wartosci(WARTOSCI / "wartosci-ns341156.env")
    tekst = _wynik_przedsionka("chmura/Caddyfile.szablon")

    assert wartosci["STAGING_CHMURA_PORT"] != wartosci["CHMURA_PORT"]
    assert f"http://:{wartosci['STAGING_CHMURA_PORT']} {{\n\tbind 127.0.0.1\n" in tekst
    # Sekret SSO z katalogu sekretów przedsionka, nie produkcji i nie z config/.
    assert "/etc/danaco/secrets/danaco-nexus-1.0/nexus/staging/cloud-sso-secret" in tekst
    assert f"{PRZEDSIONEK}/config/chmura-sso-sekret" not in tekst
    assert wartosci["STAGING_KONFIGURACJA"] == f"{PRZEDSIONEK}/config"


def test_chmura_przedsionka_przekazuje_skryptom_komplet_parametrow() -> None:
    """Bez któregoś parametru konfiguracja.sh albo occ.sh wraca do instancji produkcji."""
    skrypt = CHMURA_PRZEDSIONKA.read_text(encoding="utf-8")
    wywolanie = skrypt[
        skrypt.index("jako env NEXUS_CHMURA_KONTO=") : skrypt.index(
            '"$PROJEKT/deploy/chmura/konfiguracja.sh"'
        )
    ]
    czytane = set(re.findall(r"NEXUS_CHMURA_[A-Z_]+", KONFIGURACJA_CHMURY.read_text(encoding="utf-8")))
    przekazane = set(re.findall(r"(NEXUS_CHMURA_[A-Z_]+)=", wywolanie))

    assert czytane == przekazane, czytane ^ przekazane
    assert "NEXUS_CHMURA_BAZA=nextcloud_test" in wywolanie
    assert "NEXUS_CHMURA_VALKEY= " in wywolanie, "chmura przedsionka nie może dzielić bazy 1 Valkey produkcji"
    # Nexus przedsionka woła occ.sh wydania przedsionka z parametrami tej instancji (przedsionek.env).
    zmienne = skrypt[skrypt.index("ZMIENNE=(") : skrypt.index(")\n", skrypt.index("ZMIENNE=("))]
    occ = set(re.findall(r"NEXUS_CHMURA_[A-Z_]+", OCC.read_text(encoding="utf-8")))
    assert occ <= set(re.findall(r'"(NEXUS_CHMURA_[A-Z_]+)=', zmienne))
    for nazwa in (
        "NEXUS_CHMURA_URL",
        "NEXUS_CHMURA_PUBLIC_URL",
        "NEXUS_CHMURA_TOKEN_FILE",
        "NEXUS_CHMURA_OCC",
    ):
        assert f'"{nazwa}=' in zmienne, nazwa


@pytest.mark.parametrize(
    ("zmienna", "wartosc"),
    [
        ("NEXUS_CHMURA_BAZA", "nextcloud; DROP"),
        ("NEXUS_CHMURA_BAZA", "1baza"),
        ("NEXUS_CHMURA_SCIEZKA", "chmura"),
    ],
)
def test_konfiguracja_chmury_odrzuca_zle_parametry(zmienna: str, wartosc: str) -> None:
    wynik = subprocess.run(
        [str(KONFIGURACJA_CHMURY)],
        env=_srodowisko_occ(**{zmienna: wartosc}),
        capture_output=True,
        text=True,
        check=False,
        timeout=30,
    )

    assert wynik.returncode == 2, wynik.stderr
    assert zmienna in wynik.stderr and "== Baza" not in wynik.stdout


def test_baza_chmury_z_parametru_w_sql_i_instalacji() -> None:
    """Rola i baza tylko z NEXUS_CHMURA_BAZA: druga instancja nie zmieni hasła roli nextcloud produkcji."""
    tekst = KONFIGURACJA_CHMURY.read_text(encoding="utf-8")
    sql = tekst[tekst.index("<<'SQL'") : tekst.index("\nSQL\n")]

    assert "nextcloud" not in sql
    assert 'ALTER ROLE :"baza" PASSWORD' in sql
    assert '--database-name "$BAZA" --database-user "$BAZA"' in tekst


def test_zapis_miniatury_jest_atomowy_i_nie_zostawia_plikow_tymczasowych(tmp_path: Path) -> None:
    """``write_thumbnail`` zapisuje przez plik tymczasowy i podmianę (BUG-05)."""
    import uuid

    from nexus.storage import PRZYROSTEK_TYMCZASOWY, DiskFileStorage

    magazyn = DiskFileStorage(tmp_path / "pliki", tmp_path / "miniatury")
    plik_id = uuid.uuid4()
    magazyn.write_thumbnail(plik_id, b"jpeg-1")
    magazyn.write_thumbnail(plik_id, b"jpeg-2" * 1000)
    assert magazyn.read_thumbnail(plik_id) == b"jpeg-2" * 1000
    pozostale = [p.name for p in (tmp_path / "miniatury").iterdir()]
    assert pozostale == [f"{plik_id.hex}.jpg"]
    assert not any(nazwa.endswith(PRZYROSTEK_TYMCZASOWY) for nazwa in pozostale)
