"""Skrypty wydań na atrapie magazynu: promocje, cofanie, sprzątanie i budowa bez plików `.env`.

Skrypty z `deploy/wydania` kopiujemy do katalogu tymczasowego, a `systemctl`, `sudo`, `npm`
i `uv` zastępują atrapy, które tylko zapisują wywołanie — test nie może zrestartować żadnej
prawdziwej usługi. Wersje to prawie puste katalogi: sprawdzamy dowiązania, nie budowę.
"""

from __future__ import annotations

import fcntl
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import time
from datetime import UTC, datetime, timedelta
from pathlib import Path
from typing import Any

import pytest

KORZEN = Path(__file__).resolve().parents[2]
SKRYPTY = KORZEN / "deploy" / "wydania"
#: Znaczniki w kolejności budowy (nazwy sortują się jak daty).
Z = [f"2026010{nr}-120000-abc{nr:04d}" for nr in range(1, 9)]

ATRAPA_SYSTEMCTL = """\
echo "systemctl $*" >> "$DZIENNIK_ATRAP"
# Jednostka „istnieje”, więc wypchnij.sh jej nie pomija.
if [ "${1:-}" = list-unit-files ]; then echo "${!#} enabled enabled"; fi
"""
# `npm ci` zakłada node_modules z ukrytą blokadą jak prawdziwy npm; `npm test` w katalogu
# z plikiem `.atrapa-testow` wypisuje go jako wynik testów (kod z `.atrapa-kod`); reszta udaje
# budowę interfejsu.
ATRAPA_NPM = """\
echo "npm $*" >> "$DZIENNIK_ATRAP"
if [ "${1:-}" = ci ]; then
  mkdir -p node_modules && cp package-lock.json node_modules/.package-lock.json && exit 0
fi
if [ "${1:-}" = test ] && [ -f .atrapa-testow ]; then
  cat .atrapa-testow
  exit "$(cat .atrapa-kod 2>/dev/null || echo 0)"
fi
# Budowa, która po drodze zmienia plik śledzony (jak hak `prebuild` z katalogiem narzędzi).
if [ "${1:-} ${2:-}" = "run build" ] && [ -n "${ATRAPA_ZMIEN_PLIK:-}" ]; then
  echo "// zmienione przez budowę" >> "$ATRAPA_ZMIEN_PLIK"
fi
mkdir -p dist && echo interfejs > dist/index.html
"""
# Interpreter bramki: `-m pytest --collect-only` podaje liczbę zebranych testów, `-m pytest` – wiersz
# podsumowania (ATRAPA_PYTEST_PODSUMOWANIE) i zapisuje PYTEST_ADDOPTS, który dostał; reszta wywołań
# (`-c …`) kończy się kodem 0 bez wyjścia; `-c "import xdist"` – kodem ATRAPA_XDIST_KOD (1 = bez xdist).
ATRAPA_PYTHON = """\
#!/bin/sh
case "$*" in
  *"import xdist"*) exit "${ATRAPA_XDIST_KOD:-0}" ;;
  *"-m pytest"*--collect-only*) echo "6 tests collected in 0.01s" ;;
  *"-m pytest"*)
    echo "pytest [${PYTEST_ADDOPTS-nieustawione}] $*" >> "$DZIENNIK_ATRAP"
    echo "${ATRAPA_PYTEST_PODSUMOWANIE:-5 passed, 1 deselected in 0.10s}"
    exit "${ATRAPA_PYTEST_KOD:-0}"
    ;;
esac
exit 0
"""
ATRAPA_UV = """\
echo "uv $*" >> "$DZIENNIK_ATRAP"
if [ "$1" = venv ]; then
  mkdir -p "${!#}/bin"
  printf '#!/bin/sh\\nexit 0\\n' > "${!#}/bin/python"
  chmod 755 "${!#}/bin/python"
fi
if [ "$1 $2" = "pip freeze" ]; then echo "pakiet==1.0"; fi
"""
# Test dymny (dym.sh) pyta curl o /api/health i stronę główną. Atrapa odpowiada kodem
# ATRAPA_HTTP_KOD (domyślnie 200) i treścią jak prawdziwe API — nic nie wychodzi do sieci.
ATRAPA_CURL = """\
echo "curl $*" >> "$DZIENNIK_ATRAP"
wyjscie=""
format=""
adres=""
while [ $# -gt 0 ]; do
  case "$1" in
    -o) wyjscie="$2"; shift 2 ;;
    -w) format="$2"; shift 2 ;;
    -D) : > "$2"; shift 2 ;;
    -H|-X|--data-binary|--max-time) shift 2 ;;
    -*) shift ;;
    *) adres="$1"; shift ;;
  esac
done
case "$adres" in
  */api/health) tresc='{"status":"ok","version":"1.0.0"}' ;;
  *) tresc='<!doctype html><html><body>Nexus</body></html>' ;;
esac
if [ -n "$wyjscie" ]; then printf '%s' "$tresc" > "$wyjscie"; fi
if [ -n "$format" ]; then printf '%s' "${ATRAPA_HTTP_KOD:-200}"; fi
"""
ATRAPA_SENDMAIL = """\
echo "sendmail $*" >> "$DZIENNIK_ATRAP"
cat >> "$DZIENNIK_ATRAP"
"""


def _atrapa(katalog: Path, nazwa: str, tresc: str) -> None:
    plik = katalog / nazwa
    plik.write_text("#!/usr/bin/env bash\n" + tresc, encoding="utf-8")
    plik.chmod(0o755)


@pytest.fixture
def repo(tmp_path: Path) -> Path:
    """Katalog udający repozytorium ze skryptami wydań oraz atrapy poleceń w `tmp_path/bin`."""
    repo = tmp_path / "repo"
    (repo / "deploy" / "wydania").mkdir(parents=True)
    for plik in [*SKRYPTY.glob("*.sh"), *SKRYPTY.glob("*.py")]:
        shutil.copy2(plik, repo / "deploy" / "wydania" / plik.name)
    # Kontrole wołane przez bramkę (dryf node_modules, komentarze z historią i ich próg).
    (repo / "tools" / "kontrola").mkdir(parents=True)
    for wzorzec in ("*.mjs", "*.py", "*.prog"):
        for plik in (KORZEN / "tools" / "kontrola").glob(wzorzec):
            shutil.copy2(plik, repo / "tools" / "kontrola" / plik.name)
    atrapy = tmp_path / "bin"
    atrapy.mkdir()
    _atrapa(atrapy, "systemctl", ATRAPA_SYSTEMCTL)
    _atrapa(atrapy, "sudo", 'echo "sudo $*" >> "$DZIENNIK_ATRAP"\n')
    _atrapa(atrapy, "npm", ATRAPA_NPM)
    _atrapa(atrapy, "uv", ATRAPA_UV)
    _atrapa(atrapy, "curl", ATRAPA_CURL)
    _atrapa(atrapy, "sendmail", ATRAPA_SENDMAIL)
    return repo


def _srodowisko(tmp_path: Path, aplikacja: Path | None, **dodatkowe: str) -> dict[str, str]:
    env = {klucz: wartosc for klucz, wartosc in os.environ.items() if not klucz.startswith("NEXUS_")}
    env["PATH"] = f"{tmp_path / 'bin'}:{os.environ['PATH']}"
    env["DZIENNIK_ATRAP"] = str(tmp_path / "atrapy.log")
    env["UV"] = str(tmp_path / "bin" / "uv")
    env.pop("BRAMKA_LOCK", None)
    for zmienna in ("SUDO_USER", "DANACO_POWIADOM_DO"):
        env.pop(zmienna, None)
    # Test dymny: krótki limit, adres, pod którym nic nie słucha (odpowiada atrapa curl), konto
    # testowe i brama spoza serwera — skrypty wydań nie sięgną do prawdziwych etapów ani /etc/caddy.
    env["DYM_LIMIT_S"] = "2"
    env["NEXUS_DYM_ADRES"] = "http://127.0.0.1:1"
    # Klienci natywni (Z53) mają własny test; bramka na atrapach buduje ich tylko jawnie
    # (test_bramka_uruchamia_testy_klientow), a certyfikat i klucz ze środowiska nie przenikają.
    env["NEXUS_WYDANIE_KLIENCI"] = "0"
    for zmienna in ("NEXUS_PODPIS_PFX", "KLUCZE"):
        env.pop(zmienna, None)
    env["NEXUS_DYM_KONTO"] = str(tmp_path / "brak-konta-testowego.env")
    env["NEXUS_CADDY_WITRYNY"] = str(tmp_path / "brama-atrapa")
    env["NEXUS_JEDNOSTKI_SYSTEMD"] = str(tmp_path / "jednostki-atrapa")
    # Warunek promocji z własnym testem niżej: konto testowe produkcji. Tu wyłączony.
    env["NEXUS_DYM_KONTO_WYMAGANE"] = "0"
    if aplikacja is not None:
        env["NEXUS_APLIKACJA_DIR"] = str(aplikacja)
    env.update(dodatkowe)
    # Bezpiecznik: atrapy muszą wygrać z prawdziwymi poleceniami, zanim cokolwiek ruszy —
    # systemctl i sudo (usługi), curl (etapy na serwerze), sendmail (poczta do właściciela).
    for polecenie in ("systemctl", "sudo", "curl", "sendmail"):
        assert shutil.which(polecenie, path=env["PATH"]) == str(tmp_path / "bin" / polecenie)
    return env


def _uruchom(
    repo: Path, env: dict[str, str], skrypt: str, *argumenty: str, kod: int = 0
) -> subprocess.CompletedProcess[str]:
    wynik = subprocess.run(
        ["bash", str(repo / "deploy" / "wydania" / skrypt), *argumenty],
        capture_output=True,
        text=True,
        env=env,
        cwd=repo,
        timeout=120,
        check=False,
    )
    assert wynik.returncode == kod, (skrypt, argumenty, wynik.stdout, wynik.stderr)
    return wynik


def _cel(dowiazanie: Path) -> str | None:
    return Path(os.readlink(dowiazanie)).name if dowiazanie.is_symlink() else None


def _poprzednie(aplikacja: Path) -> dict[str, str]:
    katalog = aplikacja / "produkcja" / "poprzednie"
    return {
        wpis.name: Path(os.readlink(wpis)).name for wpis in katalog.iterdir() if not wpis.name.startswith(".")
    }


def _jezyk(wersja: Path, wynik: str = "sprawdzony", powod: str = "") -> None:
    """Zapis wyniku sprawdzenia języka witryny, jaki zbuduj.sh kładzie w wersji (WYDANIE-JEZYK)."""
    (wersja / "WYDANIE-JEZYK").write_text(f"wynik={wynik}\npowod={powod}\n", encoding="utf-8")


def _aplikacja(tmp_path: Path, znaczniki: list[str]) -> Path:
    aplikacja = tmp_path / "aplikacja"
    (aplikacja / "wersje").mkdir(parents=True)
    for znacznik in znaczniki:
        (aplikacja / "wersje" / znacznik).mkdir()
        _jezyk(aplikacja / "wersje" / znacznik)
    (aplikacja / "przedsionek").mkdir()
    (aplikacja / "produkcja").mkdir()
    return aplikacja


def test_uklad_aplikacji_promocje_cofniecia_i_sprzatanie(repo: Path, tmp_path: Path) -> None:
    aplikacja = _aplikacja(tmp_path, Z)
    env = _srodowisko(tmp_path, aplikacja)
    biezaca = aplikacja / "produkcja" / "biezaca"

    # Siedem promocji drogą codzienną: przedsionek, potem produkcja. Atrapy wersji nie mają
    # commita, a atrapa repozytorium nie jest gitem — pochodzenie z origin/main sprawdza osobny
    # test (Z47), tu promocje idą trybem pilnym.
    for znacznik in Z[:7]:
        _uruchom(repo, env, "wypchnij.sh", "przedsionek", znacznik)
        _uruchom(repo, env, "wypchnij.sh", "produkcja", "--pilne")
    assert _cel(biezaca) == Z[6]
    assert _cel(aplikacja / "przedsionek" / "wersja") == Z[6]
    # poprzednie/1 to wersja sprzed bieżącej; lista mieści 20 wydań, więc zostają wszystkie poprzednie.
    assert _poprzednie(aplikacja) == {"1": Z[5], "2": Z[4], "3": Z[3], "4": Z[2], "5": Z[1], "6": Z[0]}
    # Dowiązania bezwzględne do katalogów magazynu — nic nie jest kopiowane ani przenoszone.
    assert os.path.isabs(os.readlink(biezaca))
    assert biezaca.resolve() == (aplikacja / "wersje" / Z[6]).resolve()
    assert all((aplikacja / "wersje" / znacznik).is_dir() for znacznik in Z)
    restarty = (tmp_path / "atrapy.log").read_text(encoding="utf-8")
    assert restarty.count("systemctl restart danaco-nexus-api.service") == 7
    assert restarty.count("systemctl restart danaco-nexus-worker.service") == 7
    assert restarty.count("systemctl restart danaco-nexus-przedsionek.service") == 7
    assert "sudo" not in restarty

    # cofnij.sh 1: bieżąca = poprzednie/1, a wycofana Z[6] nie wraca na listę.
    _uruchom(repo, env, "cofnij.sh", "1")
    assert _cel(biezaca) == Z[5]
    assert _poprzednie(aplikacja) == {"1": Z[4], "2": Z[3], "3": Z[2], "4": Z[1], "5": Z[0]}

    # cofnij.sh 2: cel to poprzednie/2 (Z[3]); przeskoczona Z[4] i wycofana Z[5] wypadają.
    _uruchom(repo, env, "cofnij.sh", "2")
    assert _cel(biezaca) == Z[3]
    assert _poprzednie(aplikacja) == {"1": Z[2], "2": Z[1], "3": Z[0]}
    assert not {Z[4], Z[5], Z[6]} & set(_poprzednie(aplikacja).values())

    # Numer bez wersji, numer spoza listy i znacznik zamiast numeru nic nie zmieniają.
    _uruchom(repo, env, "cofnij.sh", "4", kod=1)
    _uruchom(repo, env, "cofnij.sh", "21", kod=2)
    _uruchom(repo, env, "cofnij.sh", Z[0], kod=2)
    assert _cel(biezaca) == Z[3]
    assert _poprzednie(aplikacja) == {"1": Z[2], "2": Z[1], "3": Z[0]}

    # Promocja wskazanej wersji (przedsionek stoi dalej na Z[6]).
    _uruchom(repo, env, "wypchnij.sh", "produkcja", Z[7], "--pilne")
    assert _cel(biezaca) == Z[7]
    assert _poprzednie(aplikacja) == {"1": Z[3], "2": Z[2], "3": Z[1], "4": Z[0]}
    # Wersja bazowa wybrana przez właściciela: poza listą poprzednich, chroniona przed sprzątaniem.
    (aplikacja / "produkcja" / "bazowa").symlink_to(aplikacja / "wersje" / Z[5])
    stan = _uruchom(repo, env, "wersje.sh").stdout
    assert f"produkcja:   {Z[7]}" in stan and f"poprzednie/1: {Z[3]}" in stan
    assert f"bazowa:      {Z[5]}" in stan

    # Sprzątanie: podgląd nic nie usuwa; --wykonaj zostawia każdą wersję z dowiązaniem
    # (przedsionek Z[6], bieżąca Z[7], poprzednie Z[3]–Z[0], bazowa Z[5]) i najnowszą (--ile 1).
    podglad = _uruchom(repo, env, "sprzataj.sh", "--ile", "1").stdout
    assert "do usunięcia" in podglad
    assert all((aplikacja / "wersje" / znacznik).is_dir() for znacznik in Z)
    _uruchom(repo, env, "sprzataj.sh", "--ile", "1", "--wykonaj")
    zostaly = sorted(wpis.name for wpis in (aplikacja / "wersje").iterdir())
    assert zostaly == [Z[0], Z[1], Z[2], Z[3], Z[5], Z[6], Z[7]]
    for dowiazanie in (biezaca, aplikacja / "przedsionek" / "wersja"):
        assert dowiazanie.resolve().is_dir()
    for wpis in (aplikacja / "produkcja" / "poprzednie").glob("[0-9]*"):
        assert wpis.resolve().is_dir()


def test_blokada_promocji_obejmuje_oba_etapy_i_cofniecie(repo: Path, tmp_path: Path) -> None:
    """Jedna blokada zmian etapów (produkcja/poprzednie/.blokada) na cały przebieg skryptu.

    Wypchnięcie do przedsionka, promocja i cofnięcie czekają na zajętą blokadę i po czasie
    oczekiwania odmawiają bez żadnej zmiany; automatyczne cofnięcie po nieudanym teście dymnym
    biegnie pod blokadą promocji i nie czeka samo na siebie.
    """
    aplikacja = _aplikacja(tmp_path, Z[:3])
    env = _srodowisko(tmp_path, aplikacja, NEXUS_PROMOCJA_CZEKAJ_S="1")
    przedsionek = aplikacja / "przedsionek" / "wersja"
    biezaca = aplikacja / "produkcja" / "biezaca"
    _uruchom(repo, env, "wypchnij.sh", "przedsionek", Z[0])
    _uruchom(repo, env, "wypchnij.sh", "produkcja", "--pilne")
    _uruchom(repo, env, "wypchnij.sh", "przedsionek", Z[1])

    with (aplikacja / "produkcja" / "poprzednie" / ".blokada").open("a") as uchwyt:
        fcntl.flock(uchwyt, fcntl.LOCK_EX)
        for argumenty in (
            ("wypchnij.sh", "przedsionek", Z[2]),
            ("wypchnij.sh", "produkcja", "--pilne"),
            ("cofnij.sh", "1"),
        ):
            wynik = _uruchom(repo, env, *argumenty, kod=1)
            assert "Inna promocja albo cofnięcie" in wynik.stderr, argumenty
    assert _cel(przedsionek) == Z[1] and _cel(biezaca) == Z[0]

    wynik = _uruchom(repo, {**env, "ATRAPA_HTTP_KOD": "500"}, "wypchnij.sh", "produkcja", "--pilne", kod=1)
    assert "automatyczne cofnięcie" in wynik.stderr and "Inna promocja" not in wynik.stderr
    assert "produkcja cofnięta" in wynik.stderr and _cel(biezaca) == Z[0]


def test_sprzataj_wersje_utwardzone_przez_kosz(repo: Path, tmp_path: Path) -> None:
    """Z52: wersji root bez prawa zapisu konto budujące nie usunie — idzie przez sudo do kosza."""
    aplikacja = _aplikacja(tmp_path, Z[:3])
    env = _srodowisko(tmp_path, aplikacja, NEXUS_KOSZ_RM="/danaco/programy/bin/rm")
    utwardzona = aplikacja / "wersje" / Z[0]
    utwardzona.chmod(0o555)
    try:
        _uruchom(repo, env, "sprzataj.sh", "--ile", "1", "--wykonaj")
    finally:
        utwardzona.chmod(0o755)
    wywolania = (tmp_path / "atrapy.log").read_text(encoding="utf-8")
    assert f"sudo -n /danaco/programy/bin/rm -rf {utwardzona}" in wywolania
    # Zwykła (zapisywalna) wersja usuwa się jak dotąd, bez sudo.
    assert not (aplikacja / "wersje" / Z[1]).exists()
    assert f"{aplikacja / 'wersje' / Z[1]}" not in wywolania


def test_sprzataj_przycina_dziennik_promocji(repo: Path, tmp_path: Path) -> None:
    """Dziennik promocji rośnie przy każdym wydaniu; --wykonaj zostawia wpisy z ostatnich N dni."""
    aplikacja = _aplikacja(tmp_path, Z[:1])
    env = _srodowisko(tmp_path, aplikacja, NEXUS_PROMOCJE_DNI="90")
    dziennik = repo / ".logs" / "promocje.log"
    dziennik.parent.mkdir()
    stary = (datetime.now(UTC) - timedelta(days=120)).strftime("%Y-%m-%dT%H:%M:%S+00:00")
    nowy = (datetime.now(UTC) - timedelta(days=2)).strftime("%Y-%m-%dT%H:%M:%S+00:00")
    dziennik.write_text(
        f"{stary} [produkcja] promocja stara\nplik: OK\n{nowy} [produkcja] promocja nowa\nplik: OK\n",
        encoding="utf-8",
    )

    _uruchom(repo, env, "sprzataj.sh", "--ile", "1")
    assert "promocja stara" in dziennik.read_text(encoding="utf-8"), "podgląd niczego nie zmienia"

    _uruchom(repo, env, "sprzataj.sh", "--ile", "1", "--wykonaj")
    assert dziennik.read_text(encoding="utf-8") == f"{nowy} [produkcja] promocja nowa\nplik: OK\n"
    assert sorted(p.name for p in dziennik.parent.iterdir()) == ["promocje.log"]


def test_uklad_domyslny_dziala_jak_dotad(repo: Path, tmp_path: Path) -> None:
    """Bez NEXUS_APLIKACJA_DIR: wydania/ w repozytorium i jeden zapamiętany znacznik."""
    wydania = repo / "wydania"
    for znacznik in Z[:3]:
        (wydania / "wersje" / znacznik).mkdir(parents=True)
    env = _srodowisko(tmp_path, None)

    _uruchom(repo, env, "wypchnij.sh", "przedsionek")
    assert _cel(wydania / "przedsionek") == Z[2]
    _uruchom(repo, env, "wypchnij.sh", "produkcja", Z[0])
    _uruchom(repo, env, "wypchnij.sh", "produkcja")
    assert _cel(wydania / "produkcja") == Z[2]
    assert (wydania / "POPRZEDNIA-PRODUKCJA").read_text(encoding="utf-8") == Z[0] + "\n"

    # cofnij.sh bez argumentu przełącza tam i z powrotem; ze znacznikiem — na wskazane.
    _uruchom(repo, env, "cofnij.sh")
    assert _cel(wydania / "produkcja") == Z[0]
    assert (wydania / "POPRZEDNIA-PRODUKCJA").read_text(encoding="utf-8") == Z[2] + "\n"
    _uruchom(repo, env, "cofnij.sh")
    assert _cel(wydania / "produkcja") == Z[2]
    _uruchom(repo, env, "cofnij.sh", Z[1])
    assert _cel(wydania / "produkcja") == Z[1]
    assert os.path.isabs(os.readlink(wydania / "produkcja"))

    # Sprzątanie chroni przedsionek (Z[2]), produkcję (Z[1]) i znacznik cofnięcia (Z[2]).
    _uruchom(repo, env, "sprzataj.sh", "--ile", "1", "--wykonaj")
    assert sorted(wpis.name for wpis in (wydania / "wersje").iterdir()) == [Z[1], Z[2]]
    assert "cofnięcie:   " + Z[2] in _uruchom(repo, env, "wersje.sh").stdout
    # Ani śladu nowego układu.
    assert not (tmp_path / "aplikacja").exists()
    assert {wpis.name for wpis in wydania.iterdir()} == {
        "POPRZEDNIA-PRODUKCJA",
        "przedsionek",
        "produkcja",
        "wersje",
    }


def _szkielet(repo: Path) -> None:
    """Wszystko, co zbuduj.sh liczy w odcisku źródeł i pakuje do wydania — po jednym pliku."""
    for nazwa in (
        "backend/nexus/__init__.py",
        "backend/tests/test_nic.py",
        "backend/pyproject.toml",
        "backend/uv.lock",
        "frontend/src/main.ts",
        "frontend/src/dane/narzedzia.ts",
        "frontend/scripts/zasoby.py",
        "frontend/vite.config.ts",
        "frontend/index.html",
        "frontend/package.json",
        "frontend/package-lock.json",
        "frontend/tsconfig.json",
        "frontend/public/ladowanie/opcje.js",
        "desktop/src/main.js",
        "desktop/package.json",
        "desktop/test/main.test.js",
        "desktop/assets/ikona.txt",
        "extension/src/tlo.ts",
        "android/scripts/buduj.sh",
        "marka/landing/ladowanie/ladowanie.js",
        "marka/landing/ladowanie/ladowanie.css",
        "README.md",
        "CHANGELOG.md",
        "NOWOSCI.md",
        ".gitignore",
        ".gitleaks.toml",
    ):
        (repo / nazwa).parent.mkdir(parents=True, exist_ok=True)
        (repo / nazwa).write_text("atrapa\n", encoding="utf-8")
    # Pliki etapów leżą w prawdziwym repozytorium obok skryptów, poza gitem.
    for nazwa in ("deploy/wydania/produkcja.env", "deploy/wydania/przedsionek.env", "extension/.env"):
        (repo / nazwa).write_text("NEXUS_ATRAPA=1\n", encoding="utf-8")
    # Blokada interfejsu i zainstalowane node_modules zgodne ze sobą (kontrola dryfu, Z43).
    blokada = '{"lockfileVersion": 3, "packages": {"": {"name": "atrapa"}}}\n'
    (repo / "frontend" / "package-lock.json").write_text(blokada, encoding="utf-8")
    (repo / "frontend" / "node_modules").mkdir(parents=True, exist_ok=True)
    (repo / "frontend" / "node_modules" / ".package-lock.json").write_text(blokada, encoding="utf-8")
    python = repo / ".venv" / "bin" / "python"
    python.parent.mkdir(parents=True)
    python.write_text(ATRAPA_PYTHON, encoding="utf-8")
    python.chmod(0o755)


def test_zbuduj_nie_zabiera_plikow_env_w_obu_ukladach(repo: Path, tmp_path: Path) -> None:
    _szkielet(repo)

    # Układ domyślny: wydanie w wydania/wersje, bez .env, bez własnego .venv. Atrapa nie jest
    # repozytorium git, więc wydanie powstaje tylko jako podgląd (Z45).
    env = _srodowisko(tmp_path, None)
    wynik = _uruchom(repo, env, "zbuduj.sh", "--bez-bramki", kod=1)
    assert "ODMOWA" in wynik.stderr and "nie jest korzeniem repozytorium git" in wynik.stderr
    znacznik = _uruchom(repo, env, "zbuduj.sh", "--bez-bramki", "--podglad").stdout.strip().splitlines()[-1]
    wydanie = repo / "wydania" / "wersje" / znacznik
    assert (wydanie / "deploy" / "wydania" / "zbuduj.sh").is_file()
    assert (wydanie / "frontend" / "dist" / "index.html").is_file()
    assert (wydanie / "zrodla" / "extension" / "src" / "tlo.ts").is_file()
    assert not list(wydanie.rglob("*.env"))
    assert not (wydanie / ".venv").exists()
    assert (repo / "wydania" / ".bramka.lock").exists()
    # Poza gitem źródło wydania jest nieznane — i wydanie mówi to wprost; bez bramki nie trafi na produkcję.
    zrodlo = (wydanie / "WYDANIE-ZRODLO").read_text(encoding="utf-8")
    assert "na-origin-main=nieznane" in zrodlo and "podglad=tak" in zrodlo and "bramka=pominieta" in zrodlo
    assert (wydanie / "WYDANIE-ZMIANY").read_text(encoding="utf-8") == ""

    # Układ ns341156: wersja w aplikacja/wersje z własnym .venv, blokada poza magazynem.
    aplikacja = _aplikacja(tmp_path, [])
    env = _srodowisko(tmp_path, aplikacja)
    shutil.rmtree(repo / "wydania")
    znacznik = _uruchom(repo, env, "zbuduj.sh", "--bez-bramki", "--podglad").stdout.strip().splitlines()[-1]
    wersja = aplikacja / "wersje" / znacznik
    assert (wersja / "deploy" / "wydania" / "zbuduj.sh").is_file()
    assert (wersja / "backend" / "pyproject.toml").is_file()
    assert (wersja / ".venv" / "bin" / "python").is_file()
    assert not list(wersja.rglob("*.env"))
    assert sorted(wpis.name for wpis in (aplikacja / "wersje").iterdir()) == [znacznik]
    assert (repo / ".logs" / ".bramka.lock").exists()
    assert not (repo / "wydania").exists()
    wywolania = (tmp_path / "atrapy.log").read_text(encoding="utf-8")
    assert f"uv venv --relocatable --python {repo}/.venv/bin/python {wersja}.tmp/.venv" in wywolania
    # Z42: zależności z zatwierdzonej blokady z sumami skrótu, projekt osobno i bez zależności.
    instalacje = [wiersz for wiersz in wywolania.splitlines() if wiersz.startswith("uv pip install")]
    assert len(instalacje) == 2 and all(" -e " not in wiersz for wiersz in instalacje)
    assert "--require-hashes -r" in instalacje[0]
    assert "--no-deps" in instalacje[1] and "--require-hashes" not in instalacje[1]
    assert "uv lock --check" in wywolania
    assert "uv export --frozen --no-dev --no-emit-project --format requirements-txt" in wywolania
    assert "uv pip freeze --python" in wywolania and "--constraints" not in wywolania
    assert (wersja / "backend" / "uv.lock").is_file()
    # Z52: manifest sum zgodny z plikami (także WYDANIE-*), utwardzenie przez sudo przed przemianowaniem.
    manifest = (wersja / "MANIFEST.sha256").read_text(encoding="utf-8")
    assert "./WYDANIE-ZRODLO" in manifest and "./backend/pyproject.toml" in manifest
    sprawdzenie = subprocess.run(
        ["sha256sum", "--strict", "-c", "MANIFEST.sha256"],
        cwd=wersja,
        capture_output=True,
        text=True,
        check=False,
    )
    assert sprawdzenie.returncode == 0, sprawdzenie.stdout + sprawdzenie.stderr
    assert f"sudo -n chown -R root:root {wersja}.tmp" in wywolania
    assert f"sudo -n chmod -R a-w {wersja}.tmp" in wywolania

    # Z bramką układ ns341156 wymaga PATH usług — przerywa od razu, zanim ruszy pytest.
    wynik = _uruchom(repo, env, "zbuduj.sh", kod=2)
    assert "NEXUS_PATH_USLUGI" in wynik.stderr


def test_zbuduj_przerywa_przy_dryfie_node_modules(repo: Path, tmp_path: Path) -> None:
    """Z43: node_modules rozjechane z package-lock.json zatrzymują budowę, zanim powstanie wersja."""
    _szkielet(repo)
    ukryta = repo / "frontend" / "node_modules" / ".package-lock.json"
    stan = json.loads(ukryta.read_text(encoding="utf-8"))
    stan["packages"]["node_modules/lodash"] = {"version": "4.17.21"}
    ukryta.write_text(json.dumps(stan), encoding="utf-8")

    wynik = _uruchom(repo, _srodowisko(tmp_path, None), "zbuduj.sh", "--bez-bramki", "--podglad", kod=1)
    assert "spoza blokady: node_modules/lodash@4.17.21" in wynik.stderr
    assert "npm ci" in wynik.stderr
    wersje = repo / "wydania" / "wersje"
    assert not wersje.exists() or not any(wersje.iterdir())
    atrapy = tmp_path / "atrapy.log"
    assert not atrapy.exists() or "npm run build" not in atrapy.read_text(encoding="utf-8")


def _git(katalog: Path, env: dict[str, str], *argumenty: str) -> str:
    wynik = subprocess.run(
        ["git", "-C", str(katalog), *argumenty], capture_output=True, text=True, env=env, check=False
    )
    assert wynik.returncode == 0, (argumenty, wynik.stdout, wynik.stderr)
    return wynik.stdout.strip()


def _srodowisko_git(tmp_path: Path, aplikacja: Path | None) -> dict[str, str]:
    """Środowisko z atrapami i gitem odciętym od konfiguracji konta (tożsamość, haki, podpisy)."""
    env = _srodowisko(tmp_path, aplikacja)
    env.pop("DZIENNIKI_WYDAN", None)
    env.update(
        GIT_CONFIG_NOSYSTEM="1",
        GIT_CONFIG_GLOBAL=os.devnull,
        GIT_AUTHOR_NAME="Test",
        GIT_AUTHOR_EMAIL="test@example.com",
        GIT_COMMITTER_NAME="Test",
        GIT_COMMITTER_EMAIL="test@example.com",
    )
    return env


def _repozytorium_z_origin(repo: Path, tmp_path: Path, env: dict[str, str]) -> str:
    """Zamienia atrapę w repozytorium git z „origin/main” (lokalny klon bez sieci).

    Zwraca skrót origin/main. Drzewo główne stoi potem na gałęzi `praca` z commitem,
    którego origin nie ma — tak jak drzewo wspólne na serwerze.
    """
    _szkielet(repo)
    # Jak w prawdziwym .gitignore: `.venv` i `node_modules` bez ukośnika, bo w kopii do budowy to
    # dowiązania (Z45); z pakietu marki w gicie jest kod ekranu ładowania, reszta poza nim (Z61).
    (repo / ".gitignore").write_text(
        ".venv\nnode_modules\n/marka/*\n!/marka/landing/\n/marka/landing/*\n!/marka/landing/ladowanie/\n"
        "/marka/landing/ladowanie/*\n!/marka/landing/ladowanie/*.js\n!/marka/landing/ladowanie/*.css\n"
        ".logs/\n.tmp/\n/wydania/\n*.env\ndist/\n",
        encoding="utf-8",
    )
    # Nagranie ekranu ładowania — materiał pakietu marki, poza gitem.
    (repo / "marka" / "landing" / "ladowanie" / "ladowanie-1920x1080.mp4").write_bytes(b"nagranie")
    (repo / "frontend" / "node_modules").mkdir(exist_ok=True)
    _git(repo, env, "init", "-q", "-b", "main")
    _git(repo, env, "add", "-A")
    _git(repo, env, "commit", "-q", "-m", "stan wyjściowy")
    origin = tmp_path / "origin.git"
    subprocess.run(["git", "clone", "-q", "--bare", str(repo), str(origin)], env=env, check=True)
    _git(repo, env, "remote", "add", "origin", str(origin))
    _git(repo, env, "fetch", "-q", "origin")
    _git(repo, env, "switch", "-q", "-c", "praca")
    (repo / "backend" / "nexus" / "__init__.py").write_text("zmiana spoza main\n", encoding="utf-8")
    _git(repo, env, "commit", "-q", "-am", "praca spoza main")
    return _git(repo, env, "rev-parse", "origin/main")


def _zrodlo(wersja: Path) -> dict[str, str]:
    tekst = (wersja / "WYDANIE-ZRODLO").read_text(encoding="utf-8")
    return dict(wiersz.split("=", 1) for wiersz in tekst.splitlines())


def test_kopia_budowy_z_origin_main_i_zrodlo_wydania(repo: Path, tmp_path: Path) -> None:
    """Z10: wydanie z origin/main w czystej kopii; źródło każdej wersji zapisane w niej samej."""
    aplikacja = _aplikacja(tmp_path, [])
    env = _srodowisko_git(tmp_path, aplikacja)
    origin_main = _repozytorium_z_origin(repo, tmp_path, env)

    # Budowa w drzewie głównym z commita, którego nie ma na żadnej gałęzi zdalnej: odmowa (Z45).
    wynik = _uruchom(repo, env, "zbuduj.sh", "--bez-bramki", kod=1)
    assert "ODMOWA: commit" in wynik.stderr and "nie jest na żadnej gałęzi zdalnej" in wynik.stderr
    assert not list((aplikacja / "wersje").iterdir())
    # Podgląd lokalny przechodzi, ale ostrzega i zapisuje stan.
    wynik = _uruchom(repo, env, "zbuduj.sh", "--bez-bramki", "--podglad")
    znacznik = wynik.stdout.strip().splitlines()[-1]
    zrodlo = _zrodlo(aplikacja / "wersje" / znacznik)
    assert zrodlo["na-origin-main"] == "nie"
    assert zrodlo["commit"] == _git(repo, env, "rev-parse", "HEAD")
    assert zrodlo["origin/main"] == origin_main
    assert zrodlo["galezie-zdalne"] == "-"
    assert zrodlo["podglad"] == "tak"
    assert "UWAGA: commit spoza origin/main" in wynik.stderr and "UWAGA: podgląd" in wynik.stderr

    # Kopia z origin/main: odłączony HEAD, podpięte .venv i node_modules; kod ekranu ładowania
    # z gita (Z61), bez dowiązania do pakietów marki i bez ich materiałów.
    kopia = Path(_uruchom(repo, env, "kopia-budowy.sh").stdout.strip().splitlines()[-1])
    assert kopia.parent == (repo / ".tmp").resolve()
    assert _git(kopia, env, "rev-parse", "HEAD") == origin_main
    assert (kopia / ".venv").is_symlink() and (kopia / ".venv").resolve() == (repo / ".venv").resolve()
    assert not (kopia / "marka").is_symlink()
    assert (kopia / "marka" / "landing" / "ladowanie" / "ladowanie.js").is_file()
    assert not (kopia / "marka" / "landing" / "ladowanie" / "ladowanie-1920x1080.mp4").exists()
    # Z43, etap B: zależności interfejsu kopii z `npm ci`, nie z drzewa głównego.
    assert not (kopia / "frontend" / "node_modules").is_symlink()
    assert (kopia / "frontend" / "node_modules" / ".package-lock.json").is_file()
    assert "npm ci --prefer-offline --no-audit --no-fund" in (tmp_path / "atrapy.log").read_text(
        encoding="utf-8"
    )
    # Druga kopia tego samego commita w tym samym miejscu — odmowa zamiast nadpisania.
    _uruchom(repo, env, "kopia-budowy.sh", "--bez-pobrania", kod=1)

    # Budowa z kopii: wydanie z origin/main, dziennik i blokada w drzewie głównym.
    wynik = subprocess.run(
        ["bash", str(kopia / "deploy" / "wydania" / "zbuduj.sh"), "--bez-bramki"],
        capture_output=True,
        text=True,
        env=env,
        cwd=kopia,
        timeout=120,
        check=False,
    )
    assert wynik.returncode == 0, wynik.stderr
    znacznik = wynik.stdout.strip().splitlines()[-1]
    zrodlo = _zrodlo(aplikacja / "wersje" / znacznik)
    assert zrodlo == {
        "commit": origin_main,
        "origin/main": origin_main,
        "na-origin-main": "tak",
        "galezie-zdalne": "origin/main",
        "drzewo": "czyste",
        "podglad": "nie",
        "bramka": "pominieta",
    }
    assert (aplikacja / "wersje" / znacznik / "WYDANIE-ZMIANY").read_text(encoding="utf-8") == ""
    # Jedyna uwaga to niesprawdzony język witryny (atrapa nie ma prerenderu); o źródle wydania nie ma żadnej.
    assert "UWAGA" not in wynik.stderr.replace("UWAGA: język witryny: pominiety", "")
    # Źródła wydania niosą kod ekranu ładowania z gita (Z61, Z87), bez materiałów pakietu marki.
    zrodla_marki = aplikacja / "wersje" / znacznik / "zrodla" / "marka" / "landing" / "ladowanie"
    assert sorted(plik.name for plik in zrodla_marki.iterdir()) == ["ladowanie.css", "ladowanie.js"]
    assert (repo / ".logs" / f"wydanie-{znacznik}.log").is_file()
    assert (repo / ".logs" / ".bramka.lock").exists()
    assert not (kopia / ".logs").exists()

    # Usuwanie: nie drzewo główne i nie kopia z gałęzią; kopia do budowy znika, cele dowiązań zostają.
    _uruchom(repo, env, "kopia-budowy.sh", "--usun", str(repo), kod=1)
    z_galezia = tmp_path / "z-galezia"
    _git(repo, env, "worktree", "add", "-q", "-b", "cudza", str(z_galezia), "origin/main")
    _uruchom(repo, env, "kopia-budowy.sh", "--usun", str(z_galezia), kod=1)
    assert z_galezia.is_dir()
    _uruchom(repo, env, "kopia-budowy.sh", "--usun", str(kopia))
    assert not kopia.exists()
    assert (repo / "marka" / "landing" / "ladowanie" / "ladowanie.js").is_file()
    assert (repo / ".venv" / "bin" / "python").is_file()
    assert str(kopia) not in _git(repo, env, "worktree", "list")


def test_budowa_tylko_ze_stanu_zatwierdzonego_i_wypchnietego(repo: Path, tmp_path: Path) -> None:
    """Z45: zmieniony plik śledzony, plik nieśledzony i zmiana w trakcie bramki zatrzymują budowę."""
    aplikacja = _aplikacja(tmp_path, [])
    env = _srodowisko_git(tmp_path, aplikacja)
    _repozytorium_z_origin(repo, tmp_path, env)
    kopia = Path(_uruchom(repo, env, "kopia-budowy.sh").stdout.strip().splitlines()[-1])
    wersje = aplikacja / "wersje"

    def buduj(*argumenty: str, kod: int = 0, **dodatkowe: str) -> subprocess.CompletedProcess[str]:
        wynik = subprocess.run(
            ["bash", str(kopia / "deploy" / "wydania" / "zbuduj.sh"), "--bez-bramki", *argumenty],
            capture_output=True,
            text=True,
            env={**env, **dodatkowe},
            cwd=kopia,
            timeout=120,
            check=False,
        )
        assert wynik.returncode == kod, (argumenty, wynik.stdout, wynik.stderr)
        return wynik

    # Zmieniony plik śledzony.
    modul = kopia / "backend" / "nexus" / "__init__.py"
    pierwotny = modul.read_text(encoding="utf-8")
    modul.write_text("zmiana poza commitem\n", encoding="utf-8")
    wynik = buduj(kod=1)
    assert "ODMOWA: drzewo robocze ma niezatwierdzone zmiany" in wynik.stderr
    assert "M backend/nexus/__init__.py" in wynik.stderr
    assert not list(wersje.iterdir())
    # Podgląd z tego samego stanu przechodzi i mówi w wersji, co było zmienione.
    znacznik = buduj("--podglad").stdout.strip().splitlines()[-1]
    zrodlo = _zrodlo(wersje / znacznik)
    assert zrodlo["podglad"] == "tak" and zrodlo["drzewo"] == "zmienione"
    zmiany = (wersje / znacznik / "WYDANIE-ZMIANY").read_text(encoding="utf-8")
    assert " M backend/nexus/__init__.py" in zmiany
    modul.write_text(pierwotny, encoding="utf-8")

    # Plik nieśledzony w kodzie (moduł API rejestruje się sam) — też odmowa.
    obcy = kopia / "backend" / "nexus" / "obcy.py"
    obcy.write_text("print('spoza repozytorium')\n", encoding="utf-8")
    wynik = buduj(kod=1)
    assert "?? backend/nexus/obcy.py" in wynik.stderr
    obcy.unlink()

    # Bramka zmieniła plik śledzony (katalog narzędzi odtworzony inaczej niż zatwierdzony).
    katalog = kopia / "frontend" / "src" / "dane" / "narzedzia.ts"
    wynik = buduj(kod=1, ATRAPA_ZMIEN_PLIK=str(katalog))
    assert "ODMOWA: bramka zmieniła pliki śledzone" in wynik.stderr
    assert "npm run narzedzia" in wynik.stderr
    assert len(list(wersje.iterdir())) == 1
    _git(kopia, env, "checkout", "--", "frontend/src/dane/narzedzia.ts")

    # Stan zatwierdzony i wypchnięty: wydanie z pustym WYDANIE-ZMIANY. Znacznik ma rozdzielczość
    # sekundy, a podgląd z tego samego commita powstał przed chwilą — inaczej budowa odmówi.
    time.sleep(1.1)
    znacznik = buduj().stdout.strip().splitlines()[-1]
    assert _zrodlo(wersje / znacznik)["podglad"] == "nie"
    assert (wersje / znacznik / "WYDANIE-ZMIANY").read_text(encoding="utf-8") == ""
    _uruchom(repo, env, "kopia-budowy.sh", "--usun", str(kopia))


def test_promocja_origin_main_brama_indeksy_dym_i_cofniecie(repo: Path, tmp_path: Path) -> None:
    """Z47: promocja tylko z origin/main, podgląd nigdzie, test dymny z cofnięciem, tag."""
    aplikacja = _aplikacja(tmp_path, [])
    env = _srodowisko_git(tmp_path, aplikacja)
    origin_main = _repozytorium_z_origin(repo, tmp_path, env)
    praca = _git(repo, env, "rev-parse", "HEAD")
    wersje = aplikacja / "wersje"
    biezaca = aplikacja / "produkcja" / "biezaca"
    przedsionek = aplikacja / "przedsionek" / "wersja"
    atrapy = tmp_path / "atrapy.log"

    def wersja(znacznik: str, commit: str, podglad: str = "nie") -> Path:
        katalog = wersje / znacznik
        katalog.mkdir()
        (katalog / "WYDANIE-COMMIT").write_text(commit + "\n", encoding="utf-8")
        _jezyk(katalog)
        (katalog / "WYDANIE-ZRODLO").write_text(
            f"commit={commit}\npodglad={podglad}\nbramka=pelna\n", encoding="utf-8"
        )
        return katalog

    z_main, spoza, podglad, swieza, zepsuta = Z[:5]
    wersja(z_main, origin_main)
    wersja(spoza, praca)
    wersja(podglad, origin_main, podglad="tak")
    nowa = wersja(swieza, origin_main)
    wersja(zepsuta, origin_main)

    # Podgląd lokalny nie trafia nawet do przedsionka.
    wynik = _uruchom(repo, env, "wypchnij.sh", "przedsionek", podglad, kod=1)
    assert "podgląd lokalny" in wynik.stderr and not przedsionek.exists()

    # Commit z origin/main: przedsionek i produkcja z testem dymnym, tag wypchnięty do origin.
    # Bez tożsamości gita w środowisku i konfiguracji (jak na serwerze) tag dostaje tożsamość
    # commitów repozytorium.
    bez_tozsamosci = {k: v for k, v in env.items() if not k.startswith(("GIT_AUTHOR_", "GIT_COMMITTER_"))}
    wynik = _uruchom(repo, env, "wypchnij.sh", "przedsionek", z_main)
    assert "dym: przedsionek działa" in wynik.stderr
    wynik = _uruchom(repo, bez_tozsamosci, "wypchnij.sh", "produkcja")
    assert _cel(biezaca) == z_main and "dym: produkcja działa" in wynik.stderr
    assert f"wydanie-{z_main}" in _git(repo, env, "tag", "-l", "wydanie-*")
    assert f"wydanie-{z_main}" in _git(tmp_path / "origin.git", env, "tag", "-l")
    tagujacy = _git(repo, env, "for-each-ref", f"refs/tags/wydanie-{z_main}", "--format=%(taggername)")
    assert tagujacy == "DanacoGroup"

    # Commit spoza origin/main: odmowa; w trybie pilnym przechodzi i zostaje w dzienniku.
    _uruchom(repo, env, "wypchnij.sh", "przedsionek", spoza)
    wynik = _uruchom(repo, env, "wypchnij.sh", "produkcja", kod=1)
    assert "nie jest na origin/main" in wynik.stderr and _cel(biezaca) == z_main
    _uruchom(repo, env, "wypchnij.sh", "produkcja", "--pilne")
    assert _cel(biezaca) == spoza
    dziennik = (repo / ".logs" / "promocje.log").read_text(encoding="utf-8")
    assert "PILNE:" in dziennik and spoza in dziennik

    # Bez czasu oczekiwania w przedsionku (decyzja właściciela 06.10.2026): wersja świeżo wystawiona
    # i po teście dymnym przedsionka idzie od razu na produkcję. Po drodze: brama różni się od wydania
    # (ostrzeżenie) i indeksy kodem nowej wersji.
    (nowa / "deploy" / "caddy").mkdir(parents=True)
    (nowa / "deploy" / "caddy" / "danaco-nexus.caddy").write_text("nowa brama\n", encoding="utf-8")
    brama = tmp_path / "brama"
    brama.mkdir()
    (brama / "danaco-nexus.caddy").write_text("stara brama\n", encoding="utf-8")
    (nowa / "backend" / "nexus").mkdir(parents=True)
    (nowa / "backend" / "nexus" / "cli.py").write_text("# schemat --indeksy\n", encoding="utf-8")
    cli = 'echo "nexus-cli $* wersja=$NEXUS_PRODUKCJA_WERSJA" >> "$DZIENNIK_ATRAP"\n'
    _atrapa(nowa / "deploy", "nexus-cli.sh", cli)
    z_brama = {**env, "NEXUS_CADDY_WITRYNY": str(brama)}
    _uruchom(repo, z_brama, "wypchnij.sh", "przedsionek", swieza)
    wynik = _uruchom(repo, z_brama, "wypchnij.sh", "produkcja")
    assert _cel(biezaca) == swieza
    assert "konfiguracja bramy w wydaniu różni się" in wynik.stderr and "danaco-nexus.caddy" in wynik.stderr
    assert f"nexus-cli schemat --indeksy wersja={nowa}" in atrapy.read_text(encoding="utf-8")

    # Zepsute API po przełączeniu: test dymny nie przechodzi — cofnięcie, kod 1, powiadomienie, bez tagu.
    _uruchom(repo, env, "wypchnij.sh", "przedsionek", zepsuta)
    wynik = _uruchom(repo, {**env, "ATRAPA_HTTP_KOD": "500"}, "wypchnij.sh", "produkcja", kod=1)
    assert "automatyczne cofnięcie" in wynik.stderr and "dym: produkcja NIE DZIAŁA" in wynik.stderr
    assert _cel(biezaca) == swieza
    wywolania = atrapy.read_text(encoding="utf-8")
    assert "sendmail -t" in wywolania and f"wydanie {zepsuta} cofnięte do {swieza}" in wywolania
    assert f"wydanie-{zepsuta}" not in _git(repo, env, "tag", "-l", "wydanie-*")
    assert "sudo" not in wywolania


def _renderer_atrapa(wersja: Path, kod: int) -> None:
    """Renderer jednostek w wersji: wynik --sprawdz z różnicą (kod 1) albo bez (kod 0)."""
    (wersja / "deploy" / "systemd").mkdir(parents=True)
    (wersja / "deploy" / "serwer").mkdir(parents=True)
    (wersja / "deploy" / "serwer" / "wartosci-ns341156.env").write_text(
        "NEXUS_UZYTKOWNIK=x\n", encoding="utf-8"
    )
    roznica = "print('RÓŻNICA  danaco-nexus-worker.service')\n" if kod else ""
    (wersja / "deploy" / "systemd" / "renderuj.py").write_text(
        f"import sys\nprint('OK       danaco-nexus-api.service')\n{roznica}sys.exit({kod})\n",
        encoding="utf-8",
    )


def test_promocja_porownuje_jednostki_systemd_z_szablonami_wersji(repo: Path, tmp_path: Path) -> None:
    """Jednostki z 28.09 bez limitów Z51 stały na serwerze, a wydania tego nie widziały (audyt 03.10.2026)."""
    aplikacja = _aplikacja(tmp_path, Z[:2])
    env = _srodowisko(tmp_path, aplikacja)
    biezaca = aplikacja / "produkcja" / "biezaca"
    _renderer_atrapa(aplikacja / "wersje" / Z[0], kod=1)
    _renderer_atrapa(aplikacja / "wersje" / Z[1], kod=0)

    wynik = _uruchom(repo, env, "wypchnij.sh", "przedsionek", Z[0])
    assert "UWAGA: jednostki systemd" in wynik.stderr and "danaco-nexus-worker.service" in wynik.stderr
    wynik = _uruchom(repo, env, "wypchnij.sh", "produkcja", "--pilne")
    assert _cel(biezaca) == Z[0] and "UWAGA: jednostki systemd" in wynik.stderr
    dziennik = (repo / ".logs" / "promocje.log").read_text(encoding="utf-8")
    assert "RÓŻNICA  danaco-nexus-worker.service" in dziennik

    _uruchom(repo, env, "wypchnij.sh", "przedsionek", Z[1])
    wynik = _uruchom(repo, env, "wypchnij.sh", "produkcja", "--pilne")
    assert _cel(biezaca) == Z[1] and "jednostki systemd: zgodne z szablonami" in wynik.stderr


def test_produkcja_wymaga_pelnej_lokalnej_bramki_bez_czasu_oczekiwania(repo: Path, tmp_path: Path) -> None:
    """Na produkcję tylko wersja po pełnej bramce na serwerze; GitHub nie uruchamia testów (06.10.2026)."""
    aplikacja = _aplikacja(tmp_path, [])
    env = _srodowisko_git(tmp_path, aplikacja)
    origin_main = _repozytorium_z_origin(repo, tmp_path, env)
    biezaca = aplikacja / "produkcja" / "biezaca"

    def wersja(znacznik: str, bramka: str | None) -> None:
        katalog = aplikacja / "wersje" / znacznik
        katalog.mkdir()
        (katalog / "WYDANIE-COMMIT").write_text(origin_main + "\n", encoding="utf-8")
        pole = f"bramka={bramka}\n" if bramka else ""
        zrodlo = f"commit={origin_main}\npodglad=nie\n{pole}"
        (katalog / "WYDANIE-ZRODLO").write_text(zrodlo, encoding="utf-8")
        _jezyk(katalog)

    # Wersja z bramką częściową, pominiętą albo sprzed tego warunku (bez pola) — odmowa.
    for znacznik, bramka in zip(Z[:3], ["czesciowa", "pominieta", None], strict=True):
        wersja(znacznik, bramka)
        _uruchom(repo, env, "wypchnij.sh", "przedsionek", znacznik)
        wynik = _uruchom(repo, env, "wypchnij.sh", "produkcja", kod=1)
        assert f"bramka={bramka or 'brak'}" in wynik.stderr and not biezaca.exists()

    # Pełna bramka: świeżo wystawiona wersja idzie od razu na produkcję, bez czasu oczekiwania.
    wersja(Z[3], "pelna")
    _uruchom(repo, env, "wypchnij.sh", "przedsionek", Z[3])
    wynik = _uruchom(repo, env, "wypchnij.sh", "produkcja")
    assert _cel(biezaca) == Z[3] and "przeszła pełną lokalną bramkę" in wynik.stderr


def test_dym_produkcji_wymaga_konta_testowego(repo: Path, tmp_path: Path) -> None:
    """Bez konta testowego test dymny produkcji nie sprawdza logowania — to błąd, nie ostrzeżenie."""
    aplikacja = _aplikacja(tmp_path, [])
    env = {k: v for k, v in _srodowisko(tmp_path, aplikacja).items() if k != "NEXUS_DYM_KONTO_WYMAGANE"}
    wynik = _uruchom(repo, env, "dym.sh", "produkcja", kod=1)
    assert "dym: brak pliku konta testowego" in wynik.stdout
    assert "dym: produkcja NIE DZIAŁA (1)" in wynik.stdout
    wynik = _uruchom(repo, env, "dym.sh", "przedsionek")
    assert "UWAGA — brak pliku konta testowego" in wynik.stdout and "dym: przedsionek działa" in wynik.stdout


def test_produkcja_odmawia_wersji_z_niesprawdzonym_jezykiem(repo: Path, tmp_path: Path) -> None:
    """R3-G1-w4: wersja z jezykiem „pominięty”/„niedostępny”/bez zapisu nie trafia na produkcję."""
    aplikacja = _aplikacja(tmp_path, Z[:5])
    env = _srodowisko(tmp_path, aplikacja)
    biezaca = aplikacja / "produkcja" / "biezaca"
    przedsionek = aplikacja / "przedsionek" / "wersja"
    dobra, pominieta, niedostepna, sprzed, obejscie = Z[:5]
    wersje = aplikacja / "wersje"
    _jezyk(wersje / pominieta, "pominiety", "budowa z --bez-bramki")
    _jezyk(wersje / niedostepna, "niedostepny", "usługa LanguageTool niedostępna (kod 2)")
    (wersje / sprzed / "WYDANIE-JEZYK").unlink()
    _jezyk(wersje / obejscie, "pominiety", "NEXUS_WYDANIE_PRERENDER=0")

    _uruchom(repo, env, "wypchnij.sh", "przedsionek", dobra)
    _uruchom(repo, env, "wypchnij.sh", "produkcja", "--pilne")
    assert _cel(biezaca) == dobra

    for znacznik, powod in (
        (pominieta, "--bez-bramki"),
        (niedostepna, "niedostępna"),
        (sprzed, "brak WYDANIE-JEZYK"),
    ):
        # Przedsionek tylko ostrzega, produkcja odmawia – także w trybie pilnym.
        wynik = _uruchom(repo, env, "wypchnij.sh", "przedsionek", znacznik)
        assert "UWAGA: język witryny" in wynik.stderr and _cel(przedsionek) == znacznik
        wynik = _uruchom(repo, env, "wypchnij.sh", "produkcja", "--pilne", kod=1)
        assert "ODMOWA: język witryny" in wynik.stderr and powod in wynik.stderr
        assert "danaco-nexus-languagetool" in wynik.stderr and "zbuduj" in wynik.stderr
        assert "NEXUS_WYPCHNIJ_BEZ_JEZYKA=1" in wynik.stderr
        assert _cel(biezaca) == dobra
    dziennik = (repo / ".logs" / "promocje.log").read_text(encoding="utf-8")
    assert "[produkcja] ODMOWA: język witryny" in dziennik
    assert "[przedsionek] UWAGA: język witryny" in dziennik

    # Jawne obejście przechodzi i zostaje w dzienniku ostrzeżeń na ekranie.
    _uruchom(repo, env, "wypchnij.sh", "przedsionek", obejscie)
    wynik = _uruchom(repo, {**env, "NEXUS_WYPCHNIJ_BEZ_JEZYKA": "1"}, "wypchnij.sh", "produkcja", "--pilne")
    assert "NEXUS_WYPCHNIJ_BEZ_JEZYKA=1" in wynik.stderr and _cel(biezaca) == obejscie


def test_klienci_wersja_z_commita_manifest_i_podpis_warunkowy(repo: Path, tmp_path: Path) -> None:
    """Z53: klienci z wersją 1.0.<liczba commitów>, MANIFEST.json z sumami i pominiętymi.

    Bez certyfikatu i klucza pulpit i Android są pomijane z powodem, a skrypt kończy się kodem 0;
    z nimi trafiają do wydania z tą samą wersją. Certyfikat albo klucz wskazany, ale nieczytelny,
    to błąd. Budowa nie zmienia stanu repozytorium.
    """
    env = _srodowisko_git(tmp_path, None)
    _repozytorium_z_origin(repo, tmp_path, env)
    commit = _git(repo, env, "rev-parse", "HEAD")
    liczba = _git(repo, env, "rev-list", "--count", "HEAD")
    # Atrapy skryptów budowy klientów: zapisują, z jaką wersją (i kluczem) je wołano.
    wersja_json = 'printf \'{"version": "%s", "version_name": "%s"}\' "$NEXUS_WERSJA" "$NEXUS_WERSJA_OPIS"'
    _atrapa(
        repo / "extension",
        "buduj.sh",
        'echo "rozszerzenie $NEXUS_WERSJA $NEXUS_WERSJA_OPIS" >> "$DZIENNIK_ATRAP"\n'
        f'mkdir -p "$1"\n{wersja_json} > "$1/manifest.json"\nprintf zip > "$1/nexus-rozszerzenie.zip"\n',
    )
    instalator = tmp_path / "Nexus-Desktop-Setup.exe"
    instalator.write_bytes(b"MZ podpisany")
    _atrapa(
        repo / "desktop", "buduj.sh", f'echo "pulpit $NEXUS_WERSJA" >> "$DZIENNIK_ATRAP"\necho {instalator}\n'
    )
    (repo / "deploy" / "android").mkdir()
    _atrapa(
        repo / "deploy" / "android",
        "buduj-apk.sh",
        'echo "android $* KLUCZE=$KLUCZE kod=$NEXUS_WERSJA_KOD" >> "$DZIENNIK_ATRAP"\n'
        'mkdir -p "$WYJSCIE" && printf apk > "$WYJSCIE/nexus-android.apk"\n',
    )
    stan_przed = _git(repo, env, "status", "--porcelain")

    def klienci(katalog: Path, kod: int = 0, **dodatkowe: str) -> subprocess.CompletedProcess[str]:
        wynik = subprocess.run(
            ["bash", str(repo / "deploy" / "wydania" / "klienci.sh"), str(katalog)],
            capture_output=True,
            text=True,
            env={**env, **dodatkowe},
            timeout=120,
            check=False,
        )
        assert wynik.returncode == kod, (wynik.stdout, wynik.stderr)
        return wynik

    # Bez certyfikatu i klucza: tylko rozszerzenie; pulpit i Android pominięte z powodem — na
    # standardowym wyjściu (zbuduj.sh pokazuje je na ekranie) i w manifeście.
    bez = tmp_path / "bez-podpisu"
    wynik = klienci(bez)
    assert f"klienci 1.0.{liczba}+{commit[:12]}: nexus-rozszerzenie.zip" in wynik.stdout
    assert "pominięty — pulpit: brak certyfikatu Authenticode (NEXUS_PODPIS_PFX, decyzja D23)" in wynik.stdout
    assert "pominięty — Android: brak klucza podpisu APK" in wynik.stdout and "D24" in wynik.stdout
    manifest = json.loads((bez / "MANIFEST.json").read_text(encoding="utf-8"))
    assert manifest["commit"] == commit and manifest["wersja"] == f"1.0.{liczba}"
    assert manifest["opis"] == f"1.0.{liczba}+{commit[:12]}"
    assert [plik["nazwa"] for plik in manifest["pliki"]] == ["nexus-rozszerzenie.zip"]
    zip_ = bez / "nexus-rozszerzenie.zip"
    assert manifest["pliki"][0]["sha256"] == hashlib.sha256(zip_.read_bytes()).hexdigest()
    assert [wpis["klient"] for wpis in manifest["pominiete"]] == ["pulpit", "Android"]
    assert sorted(wpis.name for wpis in bez.iterdir()) == ["MANIFEST.json", "nexus-rozszerzenie.zip"]
    wywolania = (tmp_path / "atrapy.log").read_text(encoding="utf-8")
    assert f"rozszerzenie 1.0.{liczba} 1.0.{liczba}+{commit[:12]}" in wywolania

    # Z certyfikatem i kluczem: wszystkie trzy paczki w wydaniu, z tą samą wersją i versionCode.
    certyfikat = tmp_path / "cert.pfx"
    certyfikat.write_bytes(b"pfx")
    klucze = tmp_path / "klucze"
    klucze.mkdir()
    for nazwa in ("keystore.properties", "nexus-release.jks"):
        (klucze / nazwa).write_text("atrapa\n", encoding="utf-8")
    z = tmp_path / "z-podpisem"
    wynik = klienci(z, NEXUS_PODPIS_PFX=str(certyfikat), KLUCZE=str(klucze))
    assert "pominięty" not in wynik.stdout
    manifest = json.loads((z / "MANIFEST.json").read_text(encoding="utf-8"))
    assert [plik["nazwa"] for plik in manifest["pliki"]] == [
        "nexus-android.apk",
        "nexus-desktop-setup.exe",
        "nexus-rozszerzenie.zip",
    ]
    assert manifest["pominiete"] == []
    assert (z / "nexus-desktop-setup.exe").read_bytes() == b"MZ podpisany"
    wywolania = (tmp_path / "atrapy.log").read_text(encoding="utf-8")
    assert f"pulpit 1.0.{liczba}" in wywolania
    assert f"android  KLUCZE={klucze} kod={liczba}" in wywolania
    assert not (z / ".android").exists() and not (z / ".rozszerzenie").exists()

    # Wskazany, ale nieczytelny certyfikat albo klucz: konfiguracja zepsuta — błąd, nie pominięcie.
    wynik = klienci(tmp_path / "zly-pfx", kod=1, NEXUS_PODPIS_PFX=str(tmp_path / "brak.pfx"))
    assert "NEXUS_PODPIS_PFX" in wynik.stderr and "nie da się odczytać" in wynik.stderr
    wynik = klienci(tmp_path / "zle-klucze", kod=1, KLUCZE=str(tmp_path / "brak-kluczy"))
    assert "KLUCZE=" in wynik.stderr and "brak nexus-release.jks" in wynik.stderr

    # Budowa klientów nie zmienia stanu repozytorium (pliki śledzone i nieśledzone).
    assert _git(repo, env, "status", "--porcelain") == stan_przed


def test_katalog_narzedzi_odtwarza_sie_z_kodu_bez_zmiany_liczby_programow(tmp_path: Path) -> None:
    """Z45: hak `prebuild` nie może zmieniać pliku śledzonego — katalog narzędzi wynika z kodu.

    Liczba programów zależy od katalogu serwera, więc generator zostawia zapisaną, dopóki nie
    dostanie `--odswiez-programy`; reszta pliku musi być taka jak zatwierdzona w repozytorium.
    """
    projekt = tmp_path / "projekt"
    skrypt = projekt / "frontend" / "scripts" / "narzedzia.py"
    skrypt.parent.mkdir(parents=True)
    shutil.copy2(KORZEN / "frontend" / "scripts" / "narzedzia.py", skrypt)
    (projekt / "backend").symlink_to(KORZEN / "backend")
    cel = projekt / "frontend" / "src" / "dane" / "narzedzia.ts"
    cel.parent.mkdir(parents=True)
    cel.write_text("export const LICZBA_PROGRAMOW = 777;\n", encoding="utf-8")

    def generuj(*argumenty: str) -> str:
        polecenie = [sys.executable, str(skrypt), *argumenty]
        wynik = subprocess.run(polecenie, capture_output=True, text=True, timeout=300, check=False)
        assert wynik.returncode == 0, wynik.stderr
        return cel.read_text(encoding="utf-8")

    def bez_liczby(tekst: str) -> str:
        return re.sub(r"LICZBA_PROGRAMOW = \d+;", "LICZBA_PROGRAMOW = N;", tekst)

    wygenerowany = generuj()
    assert "export const LICZBA_PROGRAMOW = 777;" in wygenerowany
    zatwierdzony = (KORZEN / "frontend" / "src" / "dane" / "narzedzia.ts").read_text(encoding="utf-8")
    assert bez_liczby(wygenerowany) == bez_liczby(zatwierdzony), (
        "katalog narzędzi w repozytorium nie odpowiada rejestrowi w kodzie — "
        "cd frontend && npm run narzedzia, potem zatwierdź frontend/src/dane/narzedzia.ts"
    )
    assert "LICZBA_PROGRAMOW = 777;" not in generuj("--odswiez-programy")


NODE = shutil.which("node") or "/danaco/programy/kod/node/bin/node"
NPM = shutil.which("npm") or "/danaco/programy/kod/node/bin/npm"
DRYF = KORZEN / "tools" / "kontrola" / "dryf-node-modules.mjs"


@pytest.mark.skipif(not Path(NODE).exists(), reason="brak node")
def test_kontrola_dryfu_node_modules(tmp_path: Path) -> None:
    """Z43: node_modules różne od package-lock.json zatrzymują bramkę; pakiety innych platform nie."""
    projekt = tmp_path / "projekt"
    (projekt / "node_modules").mkdir(parents=True)
    blokada = {
        "lockfileVersion": 3,
        "packages": {
            "": {"name": "projekt"},
            "node_modules/react": {"version": "19.3.0", "integrity": "sha512-a"},
            "node_modules/@esbuild/win32-x64": {"version": "0.28.2", "optional": True, "os": ["win32"]},
        },
    }
    zainstalowane = {"packages": {"node_modules/react": {"version": "19.3.0", "integrity": "sha512-a"}}}
    (projekt / "package-lock.json").write_text(json.dumps(blokada), encoding="utf-8")
    ukryta = projekt / "node_modules" / ".package-lock.json"

    def sprawdz(stan: dict[str, Any]) -> subprocess.CompletedProcess[str]:
        ukryta.write_text(json.dumps(stan), encoding="utf-8")
        return subprocess.run([NODE, str(DRYF), str(projekt)], capture_output=True, text=True, check=False)

    assert sprawdz(zainstalowane).returncode == 0
    inna = {"packages": {"node_modules/react": {"version": "19.2.0", "integrity": "sha512-b"}}}
    wynik = sprawdz(inna)
    assert (
        wynik.returncode == 1
        and "blokada 19.3.0, zainstalowana 19.2.0" in wynik.stdout
        and "npm ci" in wynik.stdout
    )
    obca = {"packages": {**zainstalowane["packages"], "node_modules/lodash": {"version": "4.17.21"}}}
    assert "spoza blokady: node_modules/lodash@4.17.21" in sprawdz(obca).stdout
    # Wywołanie przez dowiązanie i ze ścieżki z polskimi znakami nadal sprawdza (a nie kończy
    # się po cichu kodem 0, jak przy porównaniu import.meta.url z argv).
    polska = tmp_path / "kontrola-zależności"
    polska.mkdir()
    shutil.copy2(DRYF, polska / "dryf.mjs")
    (tmp_path / "dowiazanie.mjs").symlink_to(DRYF)
    for skrypt in (polska / "dryf.mjs", tmp_path / "dowiazanie.mjs"):
        wynik = subprocess.run([NODE, str(skrypt), str(projekt)], capture_output=True, text=True, check=False)
        assert wynik.returncode == 1 and "spoza blokady" in wynik.stdout, (skrypt, wynik.stdout)
    ukryta.unlink()
    assert subprocess.run([NODE, str(DRYF), str(projekt)], capture_output=True, check=False).returncode == 1

    # Na kopii prawdziwej blokady interfejsu: zmieniona wersja jednej paczki w node_modules.
    prawdziwa = json.loads((KORZEN / "frontend" / "package-lock.json").read_text(encoding="utf-8"))
    (projekt / "package-lock.json").write_text(json.dumps(prawdziwa), encoding="utf-8")
    kopia = {
        "packages": {
            sciezka: dict(dane)
            for sciezka, dane in prawdziwa["packages"].items()
            if sciezka and not dane.get("optional")
        }
    }
    assert sprawdz(kopia).returncode == 0
    kopia["packages"]["node_modules/react"]["version"] = "0.0.1"
    assert sprawdz(kopia).returncode == 1


def _wynik_node(przypadki: int, zaliczone: int, pominiete: int, niezaliczone: int) -> str:
    """Podsumowanie `node --test` (reporter spec) — tak kończy się wyjście testów pulpitu."""
    return (
        f"✔ coś działa (0.5ms)\nℹ tests {przypadki}\nℹ suites 0\nℹ pass {zaliczone}\n"
        f"ℹ fail {niezaliczone}\nℹ cancelled 0\nℹ skipped {pominiete}\nℹ todo 0\nℹ duration_ms 54.2\n"
    )


def _klienci(repo: Path) -> None:
    """Pulpit i rozszerzenie z blokadą npm, bez node_modules — bramka zrobi `npm ci`."""
    for klient in ("desktop", "extension"):
        (repo / klient).mkdir(exist_ok=True)
        pakiet = {"name": klient, "scripts": {"test": "atrapa"}}
        (repo / klient / "package.json").write_text(json.dumps(pakiet), encoding="utf-8")
        blokada = {"lockfileVersion": 3, "packages": {"": {"name": klient}}}
        (repo / klient / "package-lock.json").write_text(json.dumps(blokada), encoding="utf-8")


def test_bramka_uruchamia_testy_klientow(repo: Path, tmp_path: Path) -> None:
    """Z44: testy pulpitu i rozszerzenia w bramce.

    Sekcje i liczby przypadków w dzienniku; czerwony test albo zero przypadków zatrzymuje wydanie.
    """
    _szkielet(repo)
    _klienci(repo)
    atrapy = tmp_path / "bin"
    for polecenie in ("gitleaks", "osv-scanner", "npx"):
        _atrapa(atrapy, polecenie, f'echo "{polecenie} $*" >> "$DZIENNIK_ATRAP"\n')
    # vulture zapisuje katalog, w którym go wołano; kod 3 (martwy kod) z ATRAPA_VULTURE_KOD.
    _atrapa(
        atrapy,
        "vulture",
        'echo "vulture $* (w $(basename "$PWD"))" >> "$DZIENNIK_ATRAP"\nexit "${ATRAPA_VULTURE_KOD:-0}"\n',
    )
    _atrapa(repo / ".venv" / "bin", "ruff", 'echo "ruff $*" >> "$DZIENNIK_ATRAP"\n')
    # Klienci natywni (Z53): prawdziwy klienci.sh, atrapa budowy rozszerzenia; bez certyfikatu
    # i klucza pulpit i Android są pomijane.
    _atrapa(
        repo / "extension",
        "buduj.sh",
        'echo "rozszerzenie $NEXUS_WERSJA" >> "$DZIENNIK_ATRAP"\nmkdir -p "$1"\n'
        'printf zip > "$1/nexus-rozszerzenie.zip"\n',
    )
    env = _srodowisko(tmp_path, None, NEXUS_WYDANIE_KLIENCI="1")
    env.pop("DZIENNIKI_WYDAN", None)
    for polecenie in ("gitleaks", "osv-scanner", "npx", "vulture"):
        assert shutil.which(polecenie, path=env["PATH"]) == str(atrapy / polecenie)
    pulpit, rozszerzenie = repo / "desktop", repo / "extension"
    (pulpit / ".atrapa-testow").write_text(_wynik_node(115, 113, 2, 0), encoding="utf-8")
    vitest = "\n Test Files  6 passed (6)\n      Tests  73 passed (73)\n   Duration  725ms\n"
    (rozszerzenie / ".atrapa-testow").write_text(vitest, encoding="utf-8")

    # Atrapa nie jest repozytorium git — budowa z bramką jako podgląd (Z45).
    wynik = _uruchom(repo, env, "zbuduj.sh", "--podglad")
    dzienniki = sorted((repo / ".logs").glob("wydanie-*.log"))
    dziennik = dzienniki[-1].read_text(encoding="utf-8")
    pulpit_ok = "desktop: przypadków 115, zaliczonych 113, pominiętych 2, niezaliczonych 0"
    rozszerzenie_ok = "extension: przypadków 73, zaliczonych 73, pominiętych 0, niezaliczonych 0"
    for tekst in (pulpit_ok, rozszerzenie_ok):
        assert tekst in dziennik and tekst in wynik.stderr
    kolejnosc = [
        dziennik.index(znacznik)
        for znacznik in (
            "--- ruff ---",
            "--- martwy kod (vulture) ---",
            "--- pytest ---",
            "--- testy interfejsu ---",
            "--- testy desktopu ---",
            pulpit_ok,
            "--- testy rozszerzenia ---",
            rozszerzenie_ok,
            "--- budowa interfejsu ---",
            "--- klienci natywni ---",
            "--- odcisk źródeł ---",
        )
    ]
    assert kolejnosc == sorted(kolejnosc)
    # Liczba testów w dzienniku: zebrane, jawnie odznaczone i wykonane; pytest bez PYTEST_ADDOPTS.
    assert "testy zebrane: 6" in dziennik
    assert "liczba testów zgodna: zebrane 6, odznaczone jawnie 1, wykonane 5 (zaliczone 5" in dziennik
    assert "--deselect tests/test_research.py::test_openalex_real_network" in (
        tmp_path / "atrapy.log"
    ).read_text(encoding="utf-8")
    # Klienci: podsumowanie i pominięci na ekranie, paczki z manifestem w <wersja>/pobieranie,
    # objęte manifestem sum wersji (Z52); katalog roboczy klientów przeniesiony, nie skopiowany.
    assert "klienci 1.0.0+brak: nexus-rozszerzenie.zip" in wynik.stderr
    assert "pominięty — pulpit: brak certyfikatu Authenticode" in wynik.stderr
    assert "pominięty — Android: brak klucza podpisu APK" in wynik.stderr
    (wersja_klientow,) = (repo / "wydania" / "wersje").iterdir()
    pobieranie = wersja_klientow / "pobieranie"
    manifest_klientow = json.loads((pobieranie / "MANIFEST.json").read_text(encoding="utf-8"))
    assert [plik["nazwa"] for plik in manifest_klientow["pliki"]] == ["nexus-rozszerzenie.zip"]
    assert (pobieranie / "nexus-rozszerzenie.zip").read_bytes() == b"zip"
    sumy = (wersja_klientow / "MANIFEST.sha256").read_text(encoding="utf-8")
    assert "./pobieranie/MANIFEST.json" in sumy and "./pobieranie/nexus-rozszerzenie.zip" in sumy
    assert not list((repo / ".tmp").glob("klienci-*"))
    # Pełne wyjście testów w dzienniku, nie na ekranie.
    assert "Test Files  6 passed (6)" in dziennik and "Test Files" not in wynik.stderr
    # Bez node_modules — npm ci w obu katalogach; kontrola typów z package.json (--if-present).
    wywolania = (tmp_path / "atrapy.log").read_text(encoding="utf-8")
    assert "vulture nexus vulture_wyjatki.py --min-confidence 80 (w backend)" in wywolania
    assert wywolania.count("npm ci --prefer-offline --no-audit --no-fund") == 2
    assert wywolania.count("npm run --if-present typecheck") == 2
    assert (pulpit / "node_modules" / ".package-lock.json").is_file()
    wersje = repo / "wydania" / "wersje"
    assert len(list(wersje.iterdir())) == 1

    # Czerwony test pulpitu (node_modules już są — tym razem przez kontrolę dryfu, bez npm ci).
    (pulpit / ".atrapa-testow").write_text(_wynik_node(116, 113, 2, 1), encoding="utf-8")
    (pulpit / ".atrapa-kod").write_text("1", encoding="utf-8")
    wynik = _uruchom(repo, env, "zbuduj.sh", "--podglad", kod=1)
    assert "przerwano na kroku: --- testy desktopu ---" in wynik.stderr
    assert "desktop: przypadków 116, zaliczonych 113, pominiętych 2, niezaliczonych 1" in wynik.stderr
    assert "desktop: node_modules zgodne z package-lock.json" in wynik.stderr
    assert len(list(wersje.iterdir())) == 1
    wywolania = (tmp_path / "atrapy.log").read_text(encoding="utf-8")
    assert wywolania.count("npm run build") == 1 and wywolania.count("npm ci ") == 2

    # Zero przypadków (node --test bez pasującego pliku kończy się kodem 0) też zatrzymuje.
    (pulpit / ".atrapa-testow").write_text(_wynik_node(0, 0, 0, 0), encoding="utf-8")
    (pulpit / ".atrapa-kod").write_text("0", encoding="utf-8")
    wynik = _uruchom(repo, env, "zbuduj.sh", "--podglad", kod=1)
    assert "desktop: testy nie wykonały ani jednego przypadku" in wynik.stderr

    # Czerwony test rozszerzenia: liczby z podsumowania vitest.
    (pulpit / ".atrapa-testow").write_text(_wynik_node(115, 113, 2, 0), encoding="utf-8")
    vitest = "\n Test Files  1 failed | 5 passed (6)\n      Tests  1 failed | 72 passed (73)\n"
    (rozszerzenie / ".atrapa-testow").write_text(vitest, encoding="utf-8")
    (rozszerzenie / ".atrapa-kod").write_text("1", encoding="utf-8")
    wynik = _uruchom(repo, env, "zbuduj.sh", "--podglad", kod=1)
    assert "przerwano na kroku: --- testy rozszerzenia ---" in wynik.stderr
    assert "extension: przypadków 73, zaliczonych 72, pominiętych 0, niezaliczonych 1" in wynik.stderr
    assert len(list(wersje.iterdir())) == 1

    # Z87: komentarz z narracją i datą ponad próg zatrzymuje bramkę.
    (rozszerzenie / ".atrapa-testow").write_text(
        "\n Test Files  6 passed (6)\n      Tests  73 passed (73)\n", encoding="utf-8"
    )
    (rozszerzenie / ".atrapa-kod").write_text("0", encoding="utf-8")
    (repo / "tools" / "kontrola" / "komentarze-historia.prog").write_text("0\n", encoding="utf-8")
    (repo / "frontend" / "src" / "nowy.ts").write_text(
        "// Wcześniej stał tu przycisk (28.09.2026).\nexport const x = 1;\n", encoding="utf-8"
    )
    wynik = _uruchom(repo, env, "zbuduj.sh", "--podglad", kod=1)
    assert "przerwano na kroku: --- komentarze z historią ---" in wynik.stderr
    assert "komentarze z narracją historii albo datą: 1 (próg: 0)" in wynik.stderr
    assert len(list(wersje.iterdir())) == 1

    # Martwy kod (vulture kończy się kodem 3) zatrzymuje bramkę przed testami; bramka kończy się
    # kodem polecenia, które ją przerwało.
    wynik = _uruchom(repo, {**env, "ATRAPA_VULTURE_KOD": "3"}, "zbuduj.sh", "--podglad", kod=3)
    assert "przerwano na kroku: --- martwy kod (vulture) ---" in wynik.stderr
    assert len(list(wersje.iterdir())) == 1


def _bramka_do_pytest(repo: Path, tmp_path: Path) -> dict[str, str]:
    """Środowisko bramki z atrapami wszystkiego, co idzie przed krokiem pytest."""
    _szkielet(repo)
    atrapy = tmp_path / "bin"
    for polecenie in ("gitleaks", "osv-scanner", "vulture", "npx"):
        _atrapa(atrapy, polecenie, f'echo "{polecenie} $*" >> "$DZIENNIK_ATRAP"\n')
    _atrapa(repo / ".venv" / "bin", "ruff", 'echo "ruff $*" >> "$DZIENNIK_ATRAP"\n')
    env = _srodowisko(tmp_path, None)
    env.pop("DZIENNIKI_WYDAN", None)
    return env


def test_bramka_pytest_nie_dziedziczy_zawezen_i_pilnuje_liczby_testow(repo: Path, tmp_path: Path) -> None:
    """Zawężenie przebiegu (`-m`, `--deselect` w PYTEST_ADDOPTS) nie może po cichu zmniejszyć bramki.

    Przebieg z `-m "not serwer"` ze środowiska pomija testy katalogu programów serwera, a dziennik
    mówi tylko „passed”. Bramka zeruje PYTEST_ADDOPTS, a kontrola porównuje zebrane testy z wykonanymi.
    """
    env = _bramka_do_pytest(repo, tmp_path)
    zawezenie = '-m "not serwer" --deselect tests/test_katalog_serwera.py::test_kazdy_program_ma_skill'
    env["PYTEST_ADDOPTS"] = zawezenie

    # Zawężenie ze środowiska nie dociera do pytest: przebieg pełny (zebrane 6 = 5 + 1 jawnie odznaczony).
    wynik = _uruchom(repo, env, "zbuduj.sh", "--podglad", kod=1)
    wywolania = (tmp_path / "atrapy.log").read_text(encoding="utf-8")
    assert "pytest [] " in wywolania and "not serwer" not in wywolania
    assert "liczba testów zgodna: zebrane 6, odznaczone jawnie 1, wykonane 5" in wynik.stderr

    # Z pytest-xdist w środowisku bramki przebieg jest równoległy (podział wg testów); bez niego
    # albo z PYTEST_XDIST_N=0 – sekwencyjny, z tym samym wynikiem i kontrolą liczby.
    rdzenie = len(os.sched_getaffinity(0))
    procesy = rdzenie - 8 if rdzenie > 12 else 4
    podzial = "podział wg testów, pliki ze wspólnymi zasobami razem"
    assert f"pytest: równolegle, procesy {procesy} (pytest-xdist, {podzial})" in wynik.stderr
    assert f"-n {procesy} --dist loadgroup" in wywolania
    for dodatki, oczekiwany in (
        ({"ATRAPA_XDIST_KOD": "1"}, "pytest: sekwencyjnie"),
        ({"PYTEST_XDIST_N": "0"}, "pytest: sekwencyjnie"),
        ({"PYTEST_XDIST_N": "2"}, "pytest: równolegle, procesy 2"),
    ):
        (tmp_path / "atrapy.log").unlink()
        wynik = _uruchom(repo, {**env, **dodatki}, "zbuduj.sh", "--podglad", kod=1)
        wywolania = (tmp_path / "atrapy.log").read_text(encoding="utf-8")
        assert oczekiwany in wynik.stderr, dodatki
        assert ("--dist loadgroup" in wywolania) == ("równolegle" in oczekiwany), dodatki
        assert "liczba testów zgodna: zebrane 6, odznaczone jawnie 1, wykonane 5" in wynik.stderr

    # Wynik mniejszy od zebranych (pytest cicho pominął 2 testy przez `-m` z innego źródła) przerywa.
    for podsumowanie in (
        "3 passed, 3 deselected in 0.10s",
        "4 passed in 0.10s",
        "5 passed, 1 deselected, 1 skipped in 1s",
    ):
        wynik = _uruchom(
            repo, {**env, "ATRAPA_PYTEST_PODSUMOWANIE": podsumowanie}, "zbuduj.sh", "--podglad", kod=1
        )
        assert "KONTROLA LICZBY TESTÓW" in wynik.stderr, podsumowanie
        assert "przerwano na kroku: --- pytest ---" in wynik.stderr
    # Brak podsumowania (np. przerwany przebieg) też jest błędem, a czerwony test zachowuje swój kod.
    wynik = _uruchom(repo, {**env, "ATRAPA_PYTEST_PODSUMOWANIE": "brak"}, "zbuduj.sh", "--podglad", kod=1)
    assert "brak wiersza podsumowania" in wynik.stderr
    wynik = _uruchom(
        repo,
        {
            **env,
            "ATRAPA_PYTEST_PODSUMOWANIE": "1 failed, 4 passed, 1 deselected in 1s",
            "ATRAPA_PYTEST_KOD": "1",
        },
        "zbuduj.sh",
        "--podglad",
        kod=1,
    )
    assert "przerwano na kroku: --- pytest ---" in wynik.stderr
    # Liczby są w dzienniku także przy czerwonym teście.
    assert "liczba testów zgodna: zebrane 6, odznaczone jawnie 1, wykonane 5 (zaliczone 4" in wynik.stderr
    assert not list((repo / "wydania" / "wersje").iterdir())


def test_bramka_z_baza_testmon_bez_wydania_produkcyjnego_robi_pelny_przebieg(
    repo: Path, tmp_path: Path
) -> None:
    """Audyt 03.10.2026: wydanie produkcyjne przeszło bramkę po 2 testach z 2598 (pytest-testmon).

    Z bazą powiązań testmon, ale bez commitu wydania produkcyjnego do porównania (i bez znacznika
    ostatniego pełnego przebiegu) bramka wykonuje wszystkie testy i pilnuje ich liczby.
    """
    env = _bramka_do_pytest(repo, tmp_path)
    (repo / "wydania").mkdir(exist_ok=True)
    (repo / "wydania" / ".testmondata").write_bytes(b"")
    wynik = _uruchom(repo, env, "zbuduj.sh", "--podglad", kod=1)
    wywolania = (tmp_path / "atrapy.log").read_text(encoding="utf-8")
    assert "pełny przebieg: brak commitu wydania produkcyjnego w historii" in wynik.stderr
    assert "--testmon-noselect" in wywolania
    assert "liczba testów zgodna: zebrane 6, odznaczone jawnie 1, wykonane 5" in wynik.stderr


def test_bramka_sprzata_katalogi_tymczasowe_po_bledzie(repo: Path, tmp_path: Path) -> None:
    """Czerwony pytest przerywa bramkę; katalogi z mktemp (testy w tle, porównanie środowiska) znikają."""
    env = _bramka_do_pytest(repo, tmp_path)
    # Testy interfejsu w tle trwają długo: sprzątanie ma je zakończyć wraz z blokadą bramki.
    _atrapa(tmp_path / "bin", "npx", "sleep 120\n")
    tymczasowy = tmp_path / "tmp"
    tymczasowy.mkdir()
    env["TMPDIR"] = str(tymczasowy)

    czerwony = {
        "ATRAPA_PYTEST_PODSUMOWANIE": "1 failed, 4 passed, 1 deselected in 1s",
        "ATRAPA_PYTEST_KOD": "1",
    }
    wynik = _uruchom(repo, {**env, **czerwony}, "zbuduj.sh", "--podglad", kod=1)

    assert "przerwano na kroku: --- pytest ---" in wynik.stderr
    assert sorted(p.name for p in tymczasowy.iterdir()) == []
    wywolania = (tmp_path / "atrapy.log").read_text(encoding="utf-8")
    assert "gitleaks git --no-banner --redact" in wywolania and "gitleaks detect" not in wywolania
    ponowny = _uruchom(repo, {**env, **czerwony}, "zbuduj.sh", "--podglad", kod=1)
    assert "Inna budowa wydania już trwa" not in ponowny.stderr


def test_kontrola_liczby_testow_liczy_wszystkie_wyniki(tmp_path: Path) -> None:
    skrypt = SKRYPTY / "kontrola-liczby-testow.py"

    def kontroluj(zebrane: int, dozwolone: int, wynik: str) -> subprocess.CompletedProcess[str]:
        plik = tmp_path / "wynik.txt"
        plik.write_text(wynik, encoding="utf-8")
        return subprocess.run(
            [sys.executable, str(skrypt), str(zebrane), str(dozwolone), str(plik)],
            capture_output=True,
            text=True,
            check=False,
        )

    zgodny = kontroluj(
        1788,
        1,
        "..F.s\n1 failed, 1700 passed, 38 skipped, 2 xfailed, 1 xpassed, 45 error, 1 deselected, "
        "15 warnings in 200.66s (0:03:20)\n",
    )
    assert zgodny.returncode == 0, zgodny.stderr
    assert "wykonane 1787" in zgodny.stdout
    # Jeden test mniej albo więcej odznaczonych niż dozwolonych – odmowa z liczbami.
    for zebrane, dozwolone, wynik in (
        (1788, 1, "1786 passed, 1 deselected, 1 warning in 5.0s"),
        (1788, 1, "1774 passed, 14 deselected in 5.0s"),
        (1788, 0, "1787 passed, 1 deselected in 5.0s"),
        (1788, 1, "1786 passed in 5.0s"),
    ):
        odmowa = kontroluj(zebrane, dozwolone, wynik)
        assert odmowa.returncode == 1 and "KONTROLA LICZBY TESTÓW" in odmowa.stderr, wynik
    assert kontroluj(3, 0, "no tests ran in 0.01s").returncode == 1
    # pytest-xdist nie podaje liczby odznaczonych: rozstrzyga liczba wykonanych.
    assert kontroluj(1788, 1, "1787 passed in 5.0s").returncode == 0


def _buduj_aplikacje(repo: Path, tmp_path: Path, **dodatkowe: str) -> Path:
    """Podgląd wersji w układzie ns341156 (bez bramki, na atrapach); zwraca katalog wersji."""
    aplikacja = _aplikacja(tmp_path, [])
    env = _srodowisko(tmp_path, aplikacja, **dodatkowe)
    znacznik = _uruchom(repo, env, "zbuduj.sh", "--bez-bramki", "--podglad").stdout.strip().splitlines()[-1]
    return aplikacja / "wersje" / znacznik


def _sprawdz_manifest(wersja: Path) -> None:
    sprawdzenie = subprocess.run(
        ["sha256sum", "--strict", "-c", "MANIFEST.sha256"],
        cwd=wersja,
        capture_output=True,
        text=True,
        check=False,
    )
    assert sprawdzenie.returncode == 0, sprawdzenie.stdout + sprawdzenie.stderr


def test_zbuduj_bez_prerenderu_usuwa_stare_dist_ssr_i_prerender(repo: Path, tmp_path: Path) -> None:
    """R3-G1-w4 (a): pominięty prerender nie zostawia starego dist-ssr ani dist/prerender w wydaniu."""
    _szkielet(repo)
    (repo / "frontend" / "scripts" / "prerender.ts").write_text("atrapa\n", encoding="utf-8")
    for stary in ("frontend/dist-ssr/entry-server.js", "frontend/dist/prerender/oferta/index.html"):
        (repo / stary).parent.mkdir(parents=True, exist_ok=True)
        (repo / stary).write_text("stare\n", encoding="utf-8")

    wersja = _buduj_aplikacje(repo, tmp_path, NEXUS_WYDANIE_PRERENDER="0")

    assert not (repo / "frontend" / "dist-ssr").exists()
    assert not (repo / "frontend" / "dist" / "prerender").exists()
    assert not (wersja / "zrodla" / "frontend" / "dist-ssr").exists()
    assert not (wersja / "frontend" / "dist" / "prerender").exists()
    dziennik = next((repo / ".logs").glob("wydanie-*.log")).read_text(encoding="utf-8")
    komunikat = "prerender: pominięte (NEXUS_WYDANIE_PRERENDER=0; usunięto stare dist-ssr i dist/prerender)"
    assert komunikat in dziennik
    _sprawdz_manifest(wersja)

    # Bez skryptu prerenderu to samo, z innym powodem w komunikacie.
    (repo / "frontend" / "scripts" / "prerender.ts").unlink()
    (repo / "frontend" / "dist-ssr").mkdir()
    (repo / "frontend" / "dist-ssr" / "entry-server.js").write_text("stare\n", encoding="utf-8")
    shutil.rmtree(tmp_path / "aplikacja")
    wersja = _buduj_aplikacje(repo, tmp_path)
    assert not (wersja / "zrodla" / "frontend" / "dist-ssr").exists()
    dziennik = "".join(plik.read_text(encoding="utf-8") for plik in (repo / ".logs").glob("wydanie-*.log"))
    assert "prerender: pominięte (brak frontend/scripts/prerender.ts; usunięto stare dist-ssr" in dziennik


def test_zbuduj_zapisuje_wynik_jezyka_w_wersji_i_manifescie(repo: Path, tmp_path: Path) -> None:
    """R3-G1-w4 (b): WYDANIE-JEZYK powstaje przed manifestem; pominięty język jest w nim jawny."""
    _szkielet(repo)
    wersja = _buduj_aplikacje(repo, tmp_path)
    zapis = (wersja / "WYDANIE-JEZYK").read_text(encoding="utf-8")
    # Atrapa nie ma skryptu prerenderu, więc to on jest powodem (krok LanguageTool w ogóle nie biegł).
    assert zapis == "wynik=pominiety\npowod=brak frontend/scripts/prerender.ts\n"
    assert "./WYDANIE-JEZYK" in (wersja / "MANIFEST.sha256").read_text(encoding="utf-8")
    _sprawdz_manifest(wersja)
    dziennik = next((repo / ".logs").glob("wydanie-*.log")).read_text(encoding="utf-8")
    assert "UWAGA: język witryny: pominiety" in dziennik

    # Zmiana zapisu po budowie łamie manifest (wypchnij.sh staje na sprawdz_manifest przed sprawdz_jezyk).
    (wersja / "WYDANIE-JEZYK").chmod(0o644)
    (wersja / "WYDANIE-JEZYK").write_text("wynik=sprawdzony\npowod=\n", encoding="utf-8")
    sprawdzenie = subprocess.run(
        ["sha256sum", "--strict", "-c", "MANIFEST.sha256"],
        cwd=wersja,
        capture_output=True,
        text=True,
        check=False,
    )
    assert sprawdzenie.returncode != 0 and "./WYDANIE-JEZYK: FAILED" in sprawdzenie.stdout


def test_zbuduj_ustawia_wynik_jezyka_dla_kazdego_kodu_languagetool() -> None:
    """Krok LanguageTool: kod 0 = sprawdzony, kod 2 = niedostępny, brak bramki/skryptu = pominięty."""
    skrypt = (SKRYPTY / "zbuduj.sh").read_text(encoding="utf-8")
    assert "JEZYK_STAN=pominiety" in skrypt.split("# Prerender (karta 5.1)", 1)[0]
    poczatek = skrypt.split('powiedz "--- język witryny (LanguageTool) ---"', 1)[1]
    krok = poczatek.split("# Klienci natywni", 1)[0]
    assert re.search(r"0\) JEZYK_STAN=sprawdzony", krok)
    assert re.search(r"2\)\n(?:.*\n)*?\s*JEZYK_STAN=niedostepny", krok)
    assert 'JEZYK_POWOD="brak deploy/seo/languagetool_witryny.py"' in krok
    assert 'JEZYK_POWOD="budowa z --bez-bramki"' in krok
    # Zapis leży przed manifestem: manifest go obejmuje.
    assert skrypt.index("WYDANIE-JEZYK") < skrypt.index('powiedz "--- manifest sum SHA-256 ---"')


def test_zbuduj_zawiera_kontrole_liczby_testow() -> None:
    """Krok pytest w zbuduj.sh zbiera testy, zeruje PYTEST_ADDOPTS i woła kontrolę liczby."""
    skrypt = (SKRYPTY / "zbuduj.sh").read_text(encoding="utf-8")
    krok = skrypt.split('powiedz "--- pytest ---"', 1)[1].split('powiedz "--- testy interfejsu ---"', 1)[0]
    assert "pytest --collect-only" in krok
    assert 'PYTEST_ADDOPTS="" timeout' in krok
    assert 'PYTEST_ADDOPTS="" "$PYTHON" -m pytest --collect-only' in krok
    assert "kontrola-liczby-testow.py" in krok
    # Odznaczenia wyłącznie z wykazu, bez -m/-k w wywołaniu pytest.
    assert "ODZNACZONE_TESTY=(" in krok and "--deselect" in krok
    assert not re.search(r"pytest[^\n]* -[mk] ", krok)


def test_readme_opisuje_kroki_budowy() -> None:
    """Tabela „Kroki budowy” w deploy/wydania/README.md = kroki `--- … ---` z zbuduj.sh, w tej kolejności.

    Opis bramki rozjeżdżał się ze skryptem (README mówiło o siedmiu, potem o dziesięciu krokach,
    gdy skrypt miał ich więcej). Komunikaty o pominięciu kroku („…: pominięte (brak …)”) krokami nie są.
    """
    skrypt = (SKRYPTY / "zbuduj.sh").read_text(encoding="utf-8")
    kroki = [nazwa for nazwa in re.findall(r'powiedz "--- (.+?) ---"', skrypt) if ": pominięte" not in nazwa]
    readme = (SKRYPTY / "README.md").read_text(encoding="utf-8")
    sekcja = readme.split("### Kroki budowy", 1)[1]
    sekcja = re.split(r"\n#{1,3} ", sekcja, maxsplit=1)[0]
    tabela = re.findall(r"^\| `([^`]+)` \|", sekcja, re.M)
    assert len(kroki) >= 15
    assert tabela == kroki


@pytest.mark.skipif(not (Path(NODE).exists() and Path(NPM).exists()), reason="brak node albo npm")
def test_testy_klientow_na_prawdziwych_testach_pulpitu(repo: Path, tmp_path: Path) -> None:
    """Z44: prawdziwe testy pulpitu przez krok bramki.

    Błąd wstrzyknięty w powershellPolicy.test.js zatrzymuje krok (kryterium akceptacji Z44).
    """
    pulpit = repo / "desktop"
    for czesc in ("src", "test"):
        shutil.copytree(KORZEN / "desktop" / czesc, pulpit / czesc)
    shutil.copy2(KORZEN / "desktop" / "package.json", pulpit / "package.json")
    # Testy pulpitu to czysty Node: node_modules wystarczy pusta ukryta blokada zgodna z blokadą
    # (bez npm ci i bez sieci). Prawdziwe npm i node, bez atrap.
    blokada = {"lockfileVersion": 3, "packages": {"": {"name": "nexus-desktop"}}}
    (pulpit / "package-lock.json").write_text(json.dumps(blokada), encoding="utf-8")
    (pulpit / "node_modules").mkdir()
    ukryta = pulpit / "node_modules" / ".package-lock.json"
    ukryta.write_text(json.dumps(blokada), encoding="utf-8")
    env = {
        klucz: wartosc for klucz, wartosc in os.environ.items() if not klucz.startswith(("NEXUS_", "npm_"))
    }
    env["PATH"] = os.pathsep.join([str(Path(NODE).parent), str(Path(NPM).parent), os.environ["PATH"]])
    env["npm_config_cache"] = str(tmp_path / "npm-cache")
    env["npm_config_update_notifier"] = "false"

    def krok() -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            ["bash", str(repo / "deploy" / "wydania" / "testy-klientow.sh"), "desktop"],
            cwd=repo,
            env=env,
            capture_output=True,
            text=True,
            timeout=300,
            check=False,
        )

    wynik = krok()
    assert wynik.returncode == 0, (wynik.stdout[-3000:], wynik.stderr)
    liczby = re.search(
        r"desktop: przypadków (\d+), zaliczonych (\d+), pominiętych (\d+), niezaliczonych 0", wynik.stderr
    )
    assert liczby, wynik.stderr
    przypadki, zaliczone, pominiete = map(int, liczby.groups())
    # Kryterium Z44: co najmniej 12 przypadków, a pominięte to wyłącznie testy tylko dla Windows.
    assert przypadki >= 12 and przypadki == zaliczone + pominiete
    tylko_windows = re.findall(
        r"^﹣ .* # narzędzia plikowe działają na ścieżkach Windows$", wynik.stdout, re.M
    )
    assert pominiete == (0 if sys.platform == "win32" else len(tylko_windows))

    # Wstrzyknięty błąd: `Get-Process` jest tylko do odczytu, test twierdzi inaczej.
    polityka = pulpit / "test" / "powershellPolicy.test.js"
    polityka.write_text(
        polityka.read_text(encoding="utf-8")
        + "\ntest('wstrzyknięty błąd (Z44)', () => {\n"
        + "  assert.equal(classifyPowerShell('Get-Process').readOnly, false);\n});\n",
        encoding="utf-8",
    )
    wynik = krok()
    assert wynik.returncode == 1
    czerwony = (
        f"przypadków {przypadki + 1}, zaliczonych {zaliczone}, pominiętych {pominiete}, niezaliczonych 1"
    )
    assert f"desktop: {czerwony}" in wynik.stderr
    assert "wstrzyknięty błąd (Z44)" in wynik.stdout and "desktop: testy nie przeszły" in wynik.stderr

    # Dryf node_modules: krok odmawia, zanim uruchomi testy.
    ukryta.write_text(json.dumps({"packages": {"node_modules/ws": {"version": "8.0.0"}}}), encoding="utf-8")
    wynik = krok()
    assert wynik.returncode == 1
    assert "spoza blokady: node_modules/ws@8.0.0" in wynik.stderr and "przypadków" not in wynik.stderr


def test_zgodnosc_srodowiska_z_blokada(tmp_path: Path) -> None:
    """Z42: środowisko wersji = eksport blokady po ocenie znaczników platformy."""
    eksport = tmp_path / "blokada"
    eksport.write_text(
        "# wygenerowane przez uv\n"
        "anyio==4.10.0\n"
        "Pydantic_Core==2.41.4\n"
        "colorama==0.4.6 ; sys_platform == 'win32'\n"
        "uvloop==0.21.0 ; sys_platform != 'win32' and platform_python_implementation != 'PyPy'\n",
        encoding="utf-8",
    )
    zamrozenie = tmp_path / "zamrozenie"
    zamrozenie.write_text(
        "anyio==4.10.0\npydantic-core==2.41.4\nuvloop==0.21.0\ndanaco-nexus @ file:///tmp/pakiet\n",
        encoding="utf-8",
    )
    skrypt = SKRYPTY / "zgodnosc-blokady.py"

    def uruchom() -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            [sys.executable, str(skrypt), str(eksport), str(zamrozenie)],
            capture_output=True,
            text=True,
            check=False,
        )

    wynik = uruchom()
    assert wynik.returncode == 0, wynik.stdout + wynik.stderr
    assert "zgodne z blokadą: 3 pakietów" in wynik.stdout
    # Inna wersja, pakiet spoza blokady i brakujący pakiet — każdy z nazwy.
    zamrozenie.write_text("anyio==4.11.0\nuvloop==0.21.0\nrequests==2.32.0\n", encoding="utf-8")
    wynik = uruchom()
    assert wynik.returncode == 1
    assert "anyio: blokada 4.10.0, środowisko 4.11.0" in wynik.stdout
    assert "pydantic-core: blokada 2.41.4, środowisko —" in wynik.stdout
    assert "requests: blokada —, środowisko 2.32.0" in wynik.stdout


def test_diagnostyka_liczy_wersje_z_ustawienia(tmp_path: Path) -> None:
    from nexus.config import Settings
    from nexus.doctor import check_miejsce

    aplikacja = _aplikacja(tmp_path, Z[:3])
    dane = tmp_path / "dane"
    dane.mkdir()

    wynik = check_miejsce(Settings(data_dir=dane, aplikacja_dir=str(aplikacja)))
    assert "wydań na dysku: 3" in wynik.detail

    # Pusty parametr: katalog wydań liczony jak dotąd, od korzenia modułu.
    domyslny = check_miejsce(Settings(data_dir=dane, aplikacja_dir=""))
    wersje = KORZEN / "wydania" / "wersje"
    ile = len(list(wersje.iterdir())) if wersje.is_dir() else 0
    if ile:
        assert f"wydań na dysku: {ile}" in domyslny.detail or f"{ile} wydań" in domyslny.detail
    else:
        assert "wydań" not in domyslny.detail


def test_nazwy_wersji_czytelne_i_kolejnosc_starych_z_nowymi(repo: Path, tmp_path: Path) -> None:
    """Lista wersji łączy stary układ nazw (data-godzina-commit) z nowym (data_godzina_nr-N) po dacie."""
    aplikacja = _aplikacja(tmp_path, [])
    env = _srodowisko(tmp_path, aplikacja)
    wersje = aplikacja / "wersje"
    nazwy = [
        "20261004-063821-e0abe00c",
        "2026-10-06_2005_nr-9",
        "20261006-185828-b19fccaa",
        "2026-10-06_2005_nr-10",
        "2026-10-07_0901_nr-11",
    ]
    for nazwa in nazwy:
        (wersje / nazwa).mkdir()
    lista = subprocess.run(
        ["bash", "-c", f'. "{repo}/deploy/wydania/uklad.sh"; lista_wersji'],
        capture_output=True,
        text=True,
        env=env,
        check=True,
    ).stdout.split()
    assert lista == [nazwy[0], nazwy[2], nazwy[1], nazwy[3], nazwy[4]]
