"""Haki wydań witryny (witryna/wydania/aplikacja.sh) uruchamiane wspólnymi skryptami wydań.

Wspólne skrypty (zbuduj.sh, wypchnij.sh, dym.sh) leżą w repozytorium głównym (repozytorium/wydania)
z konfiguracją nexus-witryna.conf i mają własne testy układu i promocji. Tu sprawdzamy to, co dokłada
witryna: kroki bramki, skład wersji, kontrole etapu, przeładowanie bramy i test dymny. Repozytorium
próbne ma prawdziwe haki, generator i szablon fragmentu Caddy oraz mapę przekierowań; Astro,
kontrole cen, odnośników i dostępności, vnu, LanguageTool, `systemctl` i `sudo` zastępują atrapy,
które zapisują wywołanie. Podgląd i test dymny idą przez prawdziwy Caddy na 127.0.0.1.
"""

from __future__ import annotations

import os
import shutil
import socket
import subprocess
import time
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path

import pytest

KORZEN = Path(__file__).resolve().parents[2]
WITRYNA = KORZEN / "witryna"
CADDY = shutil.which("caddy") or "/danaco/programy/bin/caddy"
NODE = shutil.which("node") or "/danaco/programy/bin/node"


def _skrypty_wydan() -> Path | None:
    kandydaci = [os.environ.get("WYDANIA_SKRYPTY", ""), str(KORZEN.parent / "wydania")]
    kandydaci += [str(sciezka / "repozytorium" / "wydania") for sciezka in KORZEN.parents]
    for kandydat in kandydaci:
        if kandydat and (Path(kandydat) / "nexus-witryna.conf").is_file():
            return Path(kandydat)
    return None


WYDANIA = _skrypty_wydan()
pytestmark = [
    pytest.mark.skipif(WYDANIA is None, reason="brak wspólnych skryptów wydań z nexus-witryna.conf"),
    pytest.mark.skipif(not (Path(CADDY).exists() and Path(NODE).exists()), reason="brak caddy albo node"),
]

STRONA = (
    '<!DOCTYPE html><html lang="pl"><head><title>{0}</title></head><body><header>Menu</header>'
    '<main id="tresc"><h1>{0}</h1><p>Treść strony {0}.</p></main></body></html>'
)
# Astro: strony z <main>, strona błędu, plik spoza HTML; TRESCI_PORTALU trafia do dziennika atrap.
ATRAPA_ASTRO = f"""\
echo "astro $* TRESCI_PORTALU=$TRESCI_PORTALU" >> "$DZIENNIK_ATRAP"
mkdir -p dist/portal
printf '%s' '{STRONA.format("Strona główna")}' > dist/index.html
printf '%s' '{STRONA.format("Nexus")}' > dist/nexus.html
printf '%s' '{STRONA.format("Blog")}' > dist/portal/blog.html
if [ -z "${{ATRAPA_BEZ_404:-}}" ]; then
  printf '%s' '{STRONA.format("Nie ma takiej strony")}' > dist/404.html
fi
echo 'User-agent: *' > dist/robots.txt
"""
# Kontrole witryny (node narzedzia/kontrola/<nazwa>.mjs): wywołanie do dziennika, kod z ATRAPA_<NAZWA>_KOD.
ATRAPA_KONTROLI = """\
import {{ appendFileSync }} from "node:fs";
appendFileSync(process.env.DZIENNIK_ATRAP, `{nazwa} ${{process.argv.slice(2).join(" ")}}\\n`);
console.log("{nazwa}: wynik atrapy");
process.exitCode = Number(process.env.ATRAPA_{zmienna}_KOD ?? 0);
"""
# Bramka języka: liczy strony przygotowane przez jezyk.mjs (prawdziwy), kod z ATRAPA_LT_KOD.
ATRAPA_LT = """\
import os, sys
from pathlib import Path
katalog = Path(sys.argv[sys.argv.index("--katalog") + 1])
strony = sorted(str(p.relative_to(katalog)) for p in katalog.rglob("index.html"))
with open(os.environ["DZIENNIK_ATRAP"], "a", encoding="utf-8") as dziennik:
    dziennik.write(f"languagetool {' '.join(strony)}\\n")
print(f"LanguageTool: {len(strony)} adresów, błędów po odsiewie: 0")
sys.exit(int(os.environ.get("ATRAPA_LT_KOD", "0")))
"""
ATRAPA_VNU = """\
echo "vnu $*" >> "$DZIENNIK_ATRAP"
if [ -n "${ATRAPA_VNU_KOD:-}" ]; then
  echo '"file:dist/index.html":1.1: error: Bad element.'
  exit "$ATRAPA_VNU_KOD"
fi
"""
ATRAPA_SYSTEMCTL = """\
echo "systemctl $*" >> "$DZIENNIK_ATRAP"
if [ "${1:-}" = reload ] && [ -n "${ATRAPA_RELOAD_ZLY:-}" ]; then exit 1; fi
"""
ATRAPA_SUDO = """\
echo "sudo $*" >> "$DZIENNIK_ATRAP"
if [ -n "${ATRAPA_RELOAD_ZLY:-}" ]; then exit 1; fi
"""
TRESCI = (
    '{"wersja": 1, "rodzaje": {"blog": [], "wiedza": [{"adres": "a"}], "dokumentacja": [], "strona": []}}\n'
)


def _atrapa(plik: Path, tresc: str) -> None:
    plik.parent.mkdir(parents=True, exist_ok=True)
    plik.write_text("#!/usr/bin/env bash\n" + tresc, encoding="utf-8")
    plik.chmod(0o755)


def _git(katalog: Path, *argumenty: str) -> str:
    return subprocess.run(
        ["git", "-C", str(katalog), *argumenty], capture_output=True, text=True, check=True
    ).stdout.strip()


def _wolny_port() -> int:
    with socket.socket() as gniazdo:
        gniazdo.bind(("127.0.0.1", 0))
        return gniazdo.getsockname()[1]


class Witryna:
    """Repozytorium próbne z witryną, układ etapów i konfiguracja wydań w katalogu tymczasowym."""

    def __init__(self, tmp: Path) -> None:
        self.tmp = tmp
        self.kod = tmp / "kod"
        self.aplikacja = tmp / "witryna"
        self.wersje = self.aplikacja / "wersje"
        self.przedsionek = self.aplikacja / "przedsionek" / "wersja"
        kod = self.kod
        for wzgledna in (
            "witryna/wydania/aplikacja.sh",
            "witryna/wydania/caddy/witryna.szablon.caddy",
            "witryna/narzedzia/caddy.mjs",
            "witryna/narzedzia/kontrola/jezyk.mjs",
            "witryna/src/dane/przekierowania.json",
        ):
            (kod / wzgledna).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(KORZEN / wzgledna, kod / wzgledna)
        for nazwa in ("cennik", "migracja", "odnosniki", "axe"):
            (kod / "witryna" / "narzedzia" / "kontrola" / f"{nazwa}.mjs").write_text(
                ATRAPA_KONTROLI.format(nazwa=nazwa, zmienna=nazwa.upper()), encoding="utf-8"
            )
        (kod / "witryna" / "tresci").mkdir()
        (kod / "witryna" / "tresci" / "tresci-portalu.json").write_text(TRESCI, encoding="utf-8")
        (kod / "deploy" / "seo").mkdir(parents=True)
        (kod / "deploy" / "seo" / "languagetool_witryny.py").write_text(ATRAPA_LT, encoding="utf-8")
        (kod / "deploy" / "seo" / "languagetool_wyjatki.json").write_text("{}\n", encoding="utf-8")
        (kod / ".gitignore").write_text("node_modules/\ndist/\n.logs/\n.tmp/\n", encoding="utf-8")
        _atrapa(kod / "witryna" / "node_modules" / ".bin" / "astro", ATRAPA_ASTRO)
        self.env = {
            k: v
            for k, v in os.environ.items()
            if not k.startswith(("WYDANIA_", "WITRYNA_", "CENNIK_", "GIT_"))
        }
        self.env.update(
            GIT_CONFIG_NOSYSTEM="1",
            GIT_CONFIG_GLOBAL=os.devnull,
            GIT_AUTHOR_NAME="Test",
            GIT_AUTHOR_EMAIL="test@example.com",
            GIT_COMMITTER_NAME="Test",
            GIT_COMMITTER_EMAIL="test@example.com",
        )
        _git(kod, "init", "-q", "-b", "main")
        subprocess.run(["git", "-C", str(kod), "add", "-A"], check=True, env=self.env)
        subprocess.run(["git", "-C", str(kod), "commit", "-q", "-m", "witryna"], check=True, env=self.env)

        atrapy = tmp / "bin"
        _atrapa(atrapy / "vnu", ATRAPA_VNU)
        _atrapa(atrapy / "systemctl", ATRAPA_SYSTEMCTL)
        _atrapa(atrapy / "sudo", ATRAPA_SUDO)
        _atrapa(atrapy / "e2e", 'echo "e2e $*" >> "$DZIENNIK_ATRAP"\n')
        for katalog in (self.wersje, self.przedsionek.parent, self.aplikacja / "produkcja"):
            katalog.mkdir(parents=True)
        konfiguracja = tmp / "konfiguracja"
        konfiguracja.mkdir()
        assert WYDANIA is not None
        (konfiguracja / "nexus-witryna.conf").write_text(
            f". {WYDANIA / 'nexus-witryna.conf'}\nKATALOG_APLIKACJI={self.aplikacja}\nKOD={kod}\nUTWARDZ=0\n",
            encoding="utf-8",
        )
        self.brama = tmp / "brama.caddy"
        self.brama.write_text("# brama bez importu witryny\n", encoding="utf-8")
        self.env.update(
            PATH=f"{atrapy}:{os.path.dirname(CADDY)}:{os.path.dirname(NODE)}:{os.environ['PATH']}",
            DZIENNIK_ATRAP=str(tmp / "atrapy.log"),
            DZIENNIKI_WYDAN=str(tmp / "dzienniki"),
            WYDANIA_KONFIGURACJA=str(konfiguracja),
            WYDANIA_REPOZYTORIUM="0",
            WITRYNA_TRESCI="migawka",
            WITRYNA_BRAMA=str(self.brama),
            WYDANIA_E2E=str(atrapy / "e2e"),
            CADDY=CADDY,
            DYM_LIMIT_S="1",
            BRAMKA_LOCK=str(tmp / "budowa.lock"),
        )

    def uruchom(
        self, skrypt: str, *argumenty: str, kod: int = 0, **env: str
    ) -> subprocess.CompletedProcess[str]:
        assert WYDANIA is not None
        wynik = subprocess.run(
            ["bash", str(WYDANIA / skrypt), "nexus-witryna", *argumenty],
            capture_output=True,
            text=True,
            env={**self.env, **env},
            cwd=self.tmp,
            timeout=180,
            check=False,
        )
        assert wynik.returncode == kod, (skrypt, argumenty, wynik.stdout, wynik.stderr)
        return wynik

    def zbuduj(self, **env: str) -> str:
        return self.uruchom("zbuduj.sh", "--kod", str(self.kod), **env).stdout.strip().splitlines()[-1]

    def atrapy(self) -> str:
        plik = self.tmp / "atrapy.log"
        return plik.read_text(encoding="utf-8") if plik.exists() else ""

    def zrodlo(self, znacznik: str) -> dict[str, str]:
        tekst = (self.wersje / znacznik / "WYDANIE-ZRODLO").read_text(encoding="utf-8")
        return dict(wiersz.split("=", 1) for wiersz in tekst.splitlines())


@pytest.fixture
def witryna(tmp_path: Path) -> Witryna:
    return Witryna(tmp_path)


@contextmanager
def _brama(witryna: Witryna) -> Iterator[str]:
    """Caddy na 127.0.0.1 z fragmentem i stronami wersji z przedsionka (jak brama witryny); przedsionek
    musi już wskazywać wersję, bo Caddy czyta fragment przy starcie."""
    port = _wolny_port()
    katalog = witryna.tmp / "caddy"
    katalog.mkdir()
    (katalog / "Caddyfile").write_text(
        "{\n\tadmin off\n\tauto_https off\n\tpersist_config off\n"
        f"\tstorage file_system {katalog / 'dane'}\n}}\n"
        f"http://127.0.0.1:{port} {{\n"
        f"\timport {witryna.przedsionek}/caddy/witryna.caddy {witryna.przedsionek}/strona\n}}\n",
        encoding="utf-8",
    )
    proces = subprocess.Popen(
        [CADDY, "run", "--config", str(katalog / "Caddyfile"), "--adapter", "caddyfile"],
        env={**witryna.env, "XDG_DATA_HOME": str(katalog / "dane"), "XDG_CONFIG_HOME": str(katalog / "konf")},
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    adres = f"http://127.0.0.1:{port}"
    try:
        for _ in range(50):
            try:
                socket.create_connection(("127.0.0.1", port), timeout=0.2).close()
                break
            except OSError:
                time.sleep(0.1)
        yield adres
    finally:
        proces.terminate()
        proces.wait(timeout=10)


def test_budowa_pelna_bramka_i_sklad_wersji(witryna: Witryna) -> None:
    znacznik = witryna.zbuduj()
    wersja = witryna.wersje / znacznik
    assert witryna.zrodlo(znacznik)["bramka"] == "pelna"
    for plik in (
        "strona/index.html",
        "strona/404.html",
        "strona/robots.txt",
        "caddy/witryna.caddy",
        "zrodla/tresci-portalu.json",
        "witryna/wydania/aplikacja.sh",
        "MANIFEST.sha256",
    ):
        assert (wersja / plik).is_file(), plik
    fragment = (wersja / "caddy" / "witryna.caddy").read_text(encoding="utf-8")
    assert "redir /portal/cennik /cennik{?query} 301" in fragment
    assert sorted(p.name for p in (wersja / "kontrola").iterdir()) == [
        "adresy.txt",
        "axe.txt",
        "cennik.txt",
        "jezyk.txt",
        "migracja.txt",
        "odnosniki.txt",
        "vnu.txt",
    ]
    adresy = (wersja / "kontrola" / "adresy.txt").read_text(encoding="utf-8")
    assert "— 200, HTML" in adresy and "na właściwe cele" in adresy and "— 404, strona błędu" in adresy
    tresci = (wersja / "WYDANIE-TRESCI").read_text(encoding="utf-8")
    assert "migawka z commita" in tresci and "pozycje: blog 0, wiedza 1, dokumentacja 0, strona 0" in tresci
    atrapy = witryna.atrapy()
    assert "TRESCI_PORTALU=" in atrapy and "zrodla/tresci-portalu.json" in atrapy
    # Bramka języka dostaje każdą stronę HTML pod adresem witryny (/ z index.html).
    assert "languagetool 404/index.html index.html nexus/index.html portal/blog/index.html" in atrapy
    assert "vnu --errors-only --skip-non-html" in atrapy
    assert "axe http://127.0.0.1:" in atrapy
    # Kolejność kroków: Astro, fragment Caddy, cennik, cele adresów, odnośniki, HTML, język, podgląd, axe.
    dziennik = next((witryna.tmp / "dzienniki" / "nexus-witryna" / "budowa").glob("wydanie-*.log")).read_text(
        encoding="utf-8"
    )
    kroki = [
        "budowa Astro",
        "fragment Caddy",
        "bramka cen",
        "cele adresów",
        "odnośniki",
        "HTML",
        "język",
        "podgląd",
        "dostępność",
    ]
    pozycje = [dziennik.index(f"--- {krok}") for krok in kroki]
    assert pozycje == sorted(pozycje)
    # Podgląd Caddy nie zostaje po budowie.
    assert not list(witryna.kod.glob("witryna/.tmp*"))


def test_bramka_czesciowa_bez_languagetool_albo_z_cennikiem_z_pliku(witryna: Witryna) -> None:
    znacznik = witryna.zbuduj(ATRAPA_LT_KOD="2")
    assert witryna.zrodlo(znacznik)["bramka"] == "czesciowa"
    cennik = witryna.tmp / "cennik.json"
    cennik.write_text("{}\n", encoding="utf-8")
    znacznik = witryna.zbuduj(CENNIK_PLIK=str(cennik))
    assert witryna.zrodlo(znacznik)["bramka"] == "czesciowa"
    assert f"cennik {cennik}" in witryna.atrapy()


@pytest.mark.parametrize(
    ("zmienna", "komunikat"),
    [
        ("ATRAPA_CENNIK_KOD", "przerwano na kroku: --- bramka cen"),
        ("ATRAPA_MIGRACJA_KOD", "przerwano na kroku: --- cele adresów"),
        ("ATRAPA_ODNOSNIKI_KOD", "przerwano na kroku: --- odnośniki"),
        ("ATRAPA_VNU_KOD", "Nu Html Checker zgłosił błędy HTML"),
        ("ATRAPA_LT_KOD", "LanguageTool znalazł błędy w tekstach witryny"),
        ("ATRAPA_AXE_KOD", "axe zgłosił naruszenia dostępności"),
        ("ATRAPA_BEZ_404", "budowa Astro nie dała"),
    ],
)
def test_czerwona_kontrola_przerywa_budowe(witryna: Witryna, zmienna: str, komunikat: str) -> None:
    wynik = witryna.uruchom("zbuduj.sh", "--kod", str(witryna.kod), kod=1, **{zmienna: "1"})
    assert komunikat in wynik.stderr
    assert [p.name for p in witryna.wersje.iterdir()] == []


def test_parametry_budowy(witryna: Witryna) -> None:
    wynik = witryna.uruchom(
        "zbuduj.sh", "--kod", str(witryna.kod), kod=2, WITRYNA_TRESCI="/nie/ma/pliku.json"
    )
    assert "WITRYNA_TRESCI: nie ma pliku" in wynik.stderr
    wynik = witryna.uruchom("zbuduj.sh", "--kod", str(witryna.kod), kod=2, CENNIK_PLIK="/nie/ma/cennika.json")
    assert "CENNIK_PLIK: nie ma pliku" in wynik.stderr
    plik = witryna.tmp / "eksport.json"
    plik.write_text(TRESCI, encoding="utf-8")
    znacznik = witryna.zbuduj(WITRYNA_TRESCI=str(plik))
    assert f"zrodlo: plik {plik}" in (witryna.wersje / znacznik / "WYDANIE-TRESCI").read_text(
        encoding="utf-8"
    )


def test_przedsionek_przeladowuje_brame_i_sprawdza_adresy(witryna: Witryna) -> None:
    znacznik = witryna.zbuduj()
    witryna.przedsionek.symlink_to(witryna.wersje / znacznik)
    with _brama(witryna) as adres:
        wynik = witryna.uruchom("wypchnij.sh", "przedsionek", znacznik, WITRYNA_DYM_ADRES=adres)
    assert f"fragment Caddy wersji {znacznik}: poprawny" in wynik.stderr
    assert f"UWAGA: brama {witryna.brama} nie importuje" in wynik.stderr
    assert "systemctl reload danaco-caddy.service" in witryna.atrapy()
    assert "brama danaco-caddy.service przeładowana" in wynik.stderr
    assert "przekierowania 301 starych adresów" in wynik.stderr and "404, strona błędu" in wynik.stderr

    # Brama, która importuje układ etapu, nie daje ostrzeżenia; nieudane przeładowanie zatrzymuje etap.
    witryna.brama.write_text(
        f"import {witryna.przedsionek}/caddy/witryna.caddy {witryna.przedsionek}/strona\n", encoding="utf-8"
    )
    wynik = witryna.uruchom("wypchnij.sh", "przedsionek", znacznik, kod=1, ATRAPA_RELOAD_ZLY="1")
    assert "nie importuje" not in wynik.stderr
    assert "przeładowanie danaco-caddy.service nie powiodło się" in wynik.stderr
    assert "krok po przełączeniu przedsionka" in wynik.stderr


def test_dym_wykrywa_brak_przekierowan_i_404(witryna: Witryna, tmp_path: Path) -> None:
    znacznik = witryna.zbuduj()
    witryna.przedsionek.symlink_to(witryna.wersje / znacznik)
    with _brama(witryna) as adres:
        wynik = witryna.uruchom("dym.sh", "przedsionek", WITRYNA_DYM_ADRES=adres)
        assert "dym: nexus-witryna przedsionek działa" in wynik.stdout
    # Serwer plików bez fragmentu wersji: brak 301 i 404 bez strony błędu.
    port = _wolny_port()
    proces = subprocess.Popen(
        [
            CADDY,
            "file-server",
            "--listen",
            f"127.0.0.1:{port}",
            "--root",
            str(witryna.przedsionek / "strona"),
        ],
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        env={**witryna.env, "XDG_DATA_HOME": str(tmp_path / "fs"), "XDG_CONFIG_HOME": str(tmp_path / "fs")},
    )
    try:
        for _ in range(50):
            try:
                socket.create_connection(("127.0.0.1", port), timeout=0.2).close()
                break
            except OSError:
                time.sleep(0.1)
        wynik = witryna.uruchom("dym.sh", "przedsionek", kod=1, WITRYNA_DYM_ADRES=f"http://127.0.0.1:{port}")
    finally:
        proces.terminate()
        proces.wait(timeout=10)
    assert "oczekiwane 301 na /cennik" in wynik.stdout
    assert "oczekiwane 404 ze stroną błędu" in wynik.stdout
    assert "NIE DZIAŁA" in wynik.stdout


def test_kontrole_etapu_odmawiaja_wersji_bez_strony_bledu(witryna: Witryna) -> None:
    niepelna = witryna.wersje / "2026-01-01_1200_nr-1"
    (niepelna / "strona").mkdir(parents=True)
    (niepelna / "strona" / "index.html").write_text("<html></html>", encoding="utf-8")
    wynik = witryna.uruchom("wypchnij.sh", "przedsionek", niepelna.name, kod=1)
    assert "nie ma strona/404.html — to nie jest wersja witryny" in wynik.stderr
    assert not witryna.przedsionek.is_symlink()


def test_jezyk_mjs_strony_pod_adresami_witryny(tmp_path: Path) -> None:
    strona = tmp_path / "dist"
    (strona / "portal" / "blog").mkdir(parents=True)
    (strona / "index.html").write_text(STRONA.format("Główna"), encoding="utf-8")
    (strona / "portal" / "blog.html").write_text(STRONA.format("Blog"), encoding="utf-8")
    (strona / "portal" / "blog" / "wpis.html").write_text(STRONA.format("Wpis"), encoding="utf-8")
    wyjscie = tmp_path / "jezyk"
    wynik = subprocess.run(
        [NODE, str(WITRYNA / "narzedzia" / "kontrola" / "jezyk.mjs"), str(strona), str(wyjscie)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert wynik.returncode == 0, wynik.stderr
    assert sorted(str(p.relative_to(wyjscie)) for p in wyjscie.rglob("index.html")) == [
        "index.html",
        "portal/blog/index.html",
        "portal/blog/wpis/index.html",
    ]
    glowna = (wyjscie / "index.html").read_text(encoding="utf-8")
    assert '<div id="root"><main id="tresc"><h1>Główna</h1>' in glowna and "Menu" not in glowna

    (strona / "pusta.html").write_text(
        "<html><body><main><script>x()</script></main></body></html>", encoding="utf-8"
    )
    (strona / "bez.html").write_text("<html><body><p>Tekst</p></body></html>", encoding="utf-8")
    wynik = subprocess.run(
        [NODE, str(WITRYNA / "narzedzia" / "kontrola" / "jezyk.mjs"), str(strona), str(wyjscie)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert wynik.returncode == 1 and "bez.html" in wynik.stderr and "pusta.html" in wynik.stderr
