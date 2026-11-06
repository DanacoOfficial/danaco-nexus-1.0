"""Wspólne skrypty wydań (wydania/*.sh) na aplikacji próbnej w katalogu tymczasowym.

Aplikacja próbna leży w katalogu `probna/` repozytorium projektu (monorepo) z „origin” (lokalne
repozytorium bez sieci), ma konfigurację w osobnym katalogu (WYDANIA_KONFIGURACJA) i dzienniki
w katalogu tymczasowym (DZIENNIKI_WYDAN).
`systemctl`, `sudo`, `sendmail` i `danaco-quality-check` zastępują atrapy, które tylko zapisują wywołanie —
test nie może zrestartować żadnej prawdziwej usługi ani dotknąć prawdziwych etapów.
"""

from __future__ import annotations

import fcntl
import hashlib
import os
import re
import shutil
import subprocess
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

SKRYPTY = Path(__file__).resolve().parents[1]
APLIKACJA = "probna"

ATRAPA_SYSTEMCTL = """\
echo "systemctl $*" >> "$DZIENNIK_ATRAP"
case "${1:-}" in
  # Jak systemd: list-unit-files zna pliki jednostek (także szablony nazwa@.service), nie instancje.
  list-unit-files) case "${!#}" in *@?*.*) ;; *) echo "${!#} enabled enabled" ;; esac ;;
  is-active) [ -z "${ATRAPA_NIEAKTYWNE:-}" ] ;;
  # Restart wskazanej jednostki zawodzi (także przez sudo — patrz ATRAPA_SUDO).
  restart) [ "${2:-}" != "${ATRAPA_RESTART_ZLY:-}" ] ;;
esac
"""
# sudo zapisuje wywołanie; współdzielenie plików (hardlink) wykonuje naprawdę, żeby test widział
# twarde dowiązania — niczego poza katalogiem testu nie dotyka.
ATRAPA_SUDO = """\
echo "sudo $*" >> "$DZIENNIK_ATRAP"
[ "${1:-}" = -n ] && shift
if [ "${1:-}" = hardlink ]; then exec "$@"; fi
if [ "${1:-}" = systemctl ] && [ "${2:-}" = restart ] && [ "${3:-}" = "${ATRAPA_RESTART_ZLY:-}" ]; then
  exit 1
fi
"""
ATRAPA_SENDMAIL = """\
echo "sendmail $*" >> "$DZIENNIK_ATRAP"
cat >> "$DZIENNIK_ATRAP"
"""
ATRAPA_KONTROLA = """\
echo "danaco-quality-check $*" >> "$DZIENNIK_ATRAP"
exit "${ATRAPA_KONTROLA_KOD:-0}"
"""
# Testy E2E platformy wymagają żywego przedsionka: tu tylko zapis wywołania i wynik na żądanie.
ATRAPA_E2E = """\
echo "e2e $*" >> "$DZIENNIK_ATRAP"
echo "WYNIK: atrapa E2E ${ATRAPA_E2E_KOD:-0}"
exit "${ATRAPA_E2E_KOD:-0}"
"""
# Haki aplikacji próbnej: artefakt to pliki commita i plik od haka, kontrola etapu odmawia na
# żądanie, test dymny pada na żądanie (ATRAPA_DYM_ZLY), krok po przełączeniu — dla wskazanej
# wersji (ATRAPA_PO_PRZELACZENIU_ZLY).
HAKI = """\
# shellcheck shell=bash
artefakt_aplikacji() {
  git archive --format=tar HEAD | tar -xf - -C "$1"
  echo z-haka > "$1/OD-HAKA"
}
kontrole_etapu_aplikacji() {
  if [ -n "${ATRAPA_ODMOWA_ETAPU:-}" ]; then mow "ODMOWA: kontrola aplikacji ($ETAP, $1)"; exit 1; fi
  mow "kontrola aplikacji: $ETAP $1"
}
dym_aplikacji() {
  if [ -n "${ATRAPA_DYM_ZLY:-}" ]; then echo "dym: aplikacja nie odpowiada"; return 1; fi
  echo "dym: aplikacja $1 odpowiada"
}
po_usunieciu_wersji_aplikacji() {
  echo "po usunięciu $1: katalog $([ -e "$WERSJE/$1" ] && echo jest || echo usunięty)" >> "$DZIENNIK_ATRAP"
  [ -z "${ATRAPA_HAK_USUNIECIA_ZLY:-}" ]
}
po_przelaczeniu_aplikacji() {
  echo "po przełączeniu $ETAP $1" >> "$DZIENNIK_ATRAP"
  if [ "$1" = "${ATRAPA_PO_PRZELACZENIU_ZLY:-}" ]; then echo "Caddy nie przyjął wersji $1" >&2; return 1; fi
  echo "serwer Caddy przeładowany: $1" >&2
}
"""


def _atrapa(katalog: Path, nazwa: str, tresc: str) -> None:
    plik = katalog / nazwa
    plik.write_text("#!/usr/bin/env bash\n" + tresc, encoding="utf-8")
    plik.chmod(0o755)


def _git(katalog: Path, env: dict[str, str], *argumenty: str) -> str:
    wynik = subprocess.run(
        ["git", "-C", str(katalog), *argumenty],
        capture_output=True,
        text=True,
        env=env,
        check=False,
    )
    assert wynik.returncode == 0, (argumenty, wynik.stdout, wynik.stderr)
    return wynik.stdout.strip()


class Proba:
    """Aplikacja próbna: katalogi etapów, repozytorium projektu (monorepo) z origin i katalogiem aplikacji."""

    def __init__(self, tmp_path: Path) -> None:
        self.tmp = tmp_path
        self.katalog = tmp_path / "probna"
        self.glowne = tmp_path / "glowne"
        self.kod = self.glowne / APLIKACJA
        self.wersje = self.katalog / "wersje"
        self.biezaca = self.katalog / "produkcja" / "biezaca"
        self.przedsionek = self.katalog / "przedsionek" / "wersja"
        self.przywracanie = self.katalog / "przywracanie"
        self.dzienniki = tmp_path / "dzienniki"
        self.konfiguracja = tmp_path / "konfiguracja"
        atrapy = tmp_path / "bin"
        atrapy.mkdir()
        for nazwa, tresc in (
            ("systemctl", ATRAPA_SYSTEMCTL),
            ("sudo", ATRAPA_SUDO),
            ("sendmail", ATRAPA_SENDMAIL),
            ("danaco-quality-check", ATRAPA_KONTROLA),
            ("e2e", ATRAPA_E2E),
        ):
            _atrapa(atrapy, nazwa, tresc)
        env = {k: v for k, v in os.environ.items() if not k.startswith(("WYDANIA_", "GIT_", "SUDO_"))}
        env.update(
            PATH=f"{atrapy}:{os.environ['PATH']}",
            DZIENNIK_ATRAP=str(tmp_path / "atrapy.log"),
            DZIENNIKI_WYDAN=str(self.dzienniki),
            WYDANIA_KONFIGURACJA=str(self.konfiguracja),
            DYM_LIMIT_S="1",
            WYDANIA_E2E=str(atrapy / "e2e"),
            GIT_CONFIG_NOSYSTEM="1",
            GIT_CONFIG_GLOBAL=os.devnull,
            GIT_AUTHOR_NAME="Test",
            GIT_AUTHOR_EMAIL="test@example.com",
            GIT_COMMITTER_NAME="Test",
            GIT_COMMITTER_EMAIL="test@example.com",
        )
        env.pop("KONTROLA_LOCK", None)
        env.pop("DANACO_POWIADOM_DO", None)
        for polecenie in ("systemctl", "sudo", "sendmail", "danaco-quality-check"):
            assert shutil.which(polecenie, path=env["PATH"]) == str(atrapy / polecenie)
        self.env = env
        for katalog in (
            self.wersje,
            self.biezaca.parent,
            self.przedsionek.parent,
            self.konfiguracja,
        ):
            katalog.mkdir(parents=True)
        self.konfiguruj()
        self._repozytorium_kodu()

    def konfiguruj(self, **dodatkowe: str) -> None:
        wiersze = {
            "KATALOG_APLIKACJI": str(self.katalog),
            "HAKI": "wydania-haki.sh",
            "UTWARDZ": "0",
            "REPOZYTORIUM_GLOWNE": str(self.glowne),
            "JEDNOSTKI_PRZEDSIONKA": "(probna-przedsionek.service)",
            "JEDNOSTKI_PRODUKCJI": "(probna.service probna-worker.service)",
            "ADRES_PRODUKCJI": "https://probna.example",
            **dodatkowe,
        }
        tresc = "".join(f"{klucz}={wartosc}\n" for klucz, wartosc in wiersze.items())
        (self.konfiguracja / f"{APLIKACJA}.conf").write_text(tresc, encoding="utf-8")

    def _repozytorium_kodu(self) -> None:
        """Repozytorium projektu: README w korzeniu, aplikacja w probna/, druga aplikacja obok."""
        self.kod.mkdir(parents=True)
        (self.glowne / "README.md").write_text("główne\n", encoding="utf-8")
        (self.glowne / ".gitignore").write_text(".tmp/\n", encoding="utf-8")
        (self.glowne / "inna").mkdir()
        (self.glowne / "inna" / "plik.txt").write_text("inna aplikacja\n", encoding="utf-8")
        (self.kod / "aplikacja.txt").write_text("wersja 1\n", encoding="utf-8")
        (self.kod / "duzy.bin").write_bytes(b"x" * 4096)
        (self.kod / "wydania-haki.sh").write_text(HAKI, encoding="utf-8")
        (self.kod / ".gitignore").write_text(".logs/\n.tmp/\n", encoding="utf-8")
        _git(self.glowne, self.env, "init", "-q", "-b", "main")
        _git(self.glowne, self.env, "add", "-A")
        _git(self.glowne, self.env, "commit", "-q", "-m", "pierwszy")
        self.origin = self.tmp / "origin.git"
        subprocess.run(
            ["git", "clone", "-q", "--bare", str(self.glowne), str(self.origin)],
            env=self.env,
            check=True,
        )
        _git(self.glowne, self.env, "remote", "add", "origin", str(self.origin))
        _git(self.glowne, self.env, "fetch", "-q", "origin")

    def zatwierdz(self, tresc: str, wypchnij: bool = True) -> str:
        (self.kod / "aplikacja.txt").write_text(tresc, encoding="utf-8")
        _git(self.kod, self.env, "commit", "-q", "-am", tresc.strip())
        if wypchnij:
            _git(self.kod, self.env, "push", "-q", "origin", "main")
        return _git(self.kod, self.env, "rev-parse", "HEAD")

    def uruchom(
        self, skrypt: str, *argumenty: str, kod: int = 0, **env: str
    ) -> subprocess.CompletedProcess[str]:
        wynik = subprocess.run(
            ["bash", str(SKRYPTY / skrypt), APLIKACJA, *argumenty],
            capture_output=True,
            text=True,
            env={**self.env, **env},
            cwd=self.tmp,
            timeout=120,
            check=False,
        )
        assert wynik.returncode == kod, (skrypt, argumenty, wynik.stdout, wynik.stderr)
        return wynik

    def zbuduj(self, *argumenty: str, **env: str) -> str:
        return self.uruchom("zbuduj.sh", *argumenty, **env).stdout.strip().splitlines()[-1]

    def atrapy(self) -> str:
        plik = self.tmp / "atrapy.log"
        return plik.read_text(encoding="utf-8") if plik.exists() else ""

    def punkty(self) -> dict[str, str]:
        return {
            wpis.name: Path(os.readlink(wpis)).name
            for wpis in self.przywracanie.iterdir()
            if not wpis.name.startswith(".")
        }

    def zrodlo(self, znacznik: str) -> dict[str, str]:
        tekst = (self.wersje / znacznik / "WYDANIE-ZRODLO").read_text(encoding="utf-8")
        return dict(wiersz.split("=", 1) for wiersz in tekst.splitlines())


def _cel(dowiazanie: Path) -> str | None:
    return Path(os.readlink(dowiazanie)).name if dowiazanie.is_symlink() else None


@pytest.fixture
def proba(tmp_path: Path) -> Proba:
    return Proba(tmp_path)


def _atrapy_wersji(proba: Proba, liczba: int) -> list[str]:
    """Wersje bez commita (puste katalogi) — do prób układu, promocje idą trybem pilnym."""
    znaczniki = [f"2026-01-0{nr}_1200_nr-{nr}" for nr in range(1, liczba + 1)]
    for znacznik in znaczniki:
        (proba.wersje / znacznik).mkdir()
    return znaczniki


def test_promocje_punkty_przywracania_cofniecie_i_sprzatanie(proba: Proba) -> None:
    z = _atrapy_wersji(proba, 8)
    for znacznik in z[:7]:
        proba.uruchom("wypchnij.sh", "przedsionek", znacznik)
        proba.uruchom("wypchnij.sh", "produkcja", "--pilne")
    assert _cel(proba.biezaca) == z[6] and _cel(proba.przedsionek) == z[6]
    assert proba.punkty() == {
        "1": z[5],
        "2": z[4],
        "3": z[3],
        "4": z[2],
        "5": z[1],
        "6": z[0],
    }
    # Względne dowiązanie przeżywa przeniesienie katalogu projektu.
    assert not os.path.isabs(os.readlink(proba.biezaca))
    assert proba.biezaca.resolve() == (proba.wersje / z[6]).resolve()
    restarty = proba.atrapy()
    assert restarty.count("systemctl restart probna.service") == 7
    assert restarty.count("systemctl restart probna-worker.service") == 7
    assert restarty.count("systemctl restart probna-przedsionek.service") == 7
    assert "sudo" not in restarty
    # Dzienniki etapów w katalogu aplikacji (DZIENNIKI_WYDAN/<aplikacja>/<etap>).
    assert "PILNE" in (proba.dzienniki / APLIKACJA / "produkcja" / "promocje.log").read_text(encoding="utf-8")
    assert "przedsionek:" in (proba.dzienniki / APLIKACJA / "przedsionek" / "promocje.log").read_text(
        encoding="utf-8"
    )

    proba.uruchom("cofnij.sh", "1")
    assert _cel(proba.biezaca) == z[5]
    assert proba.punkty() == {"1": z[4], "2": z[3], "3": z[2], "4": z[1], "5": z[0]}
    proba.uruchom("cofnij.sh", "2")
    assert _cel(proba.biezaca) == z[3]
    assert proba.punkty() == {"1": z[2], "2": z[1], "3": z[0]}
    proba.uruchom("cofnij.sh", "4", kod=1)
    proba.uruchom("cofnij.sh", "21", kod=2)
    proba.uruchom("cofnij.sh", z[0], kod=2)
    assert _cel(proba.biezaca) == z[3]
    assert "produkcja cofnięta" in (proba.dzienniki / APLIKACJA / "produkcja" / "promocje.log").read_text(
        encoding="utf-8"
    )

    proba.uruchom("wypchnij.sh", "produkcja", z[7], "--pilne")
    assert _cel(proba.biezaca) == z[7]
    assert proba.punkty() == {"1": z[3], "2": z[2], "3": z[1], "4": z[0]}
    (proba.przywracanie / "bazowa").symlink_to(proba.wersje / z[5])
    stan = proba.uruchom("wersje.sh").stdout
    assert re.search(rf"produkcja: +{z[7]}", stan) and re.search(rf"przywracanie/1: +{z[3]}", stan)
    assert f"przywracanie/bazowa: {z[5]}" in stan

    podglad = proba.uruchom("sprzataj.sh", "--ile", "1").stdout
    assert "do usunięcia" in podglad and all((proba.wersje / znacznik).is_dir() for znacznik in z)
    proba.uruchom("sprzataj.sh", "--ile", "1", "--wykonaj")
    assert sorted(wpis.name for wpis in proba.wersje.iterdir()) == [
        z[0],
        z[1],
        z[2],
        z[3],
        z[5],
        z[6],
        z[7],
    ]


def test_dwadziescia_punktow_przywracania(proba: Proba) -> None:
    z = [f"2026-02-{nr:02d}_1200_nr-{nr}" for nr in range(1, 24)]
    for znacznik in z:
        (proba.wersje / znacznik).mkdir()
        proba.uruchom("wypchnij.sh", "produkcja", znacznik, "--pilne")
    punkty = proba.punkty()
    assert len(punkty) == 20 and punkty["1"] == z[21] and punkty["20"] == z[2]


def test_blokada_etapow_obejmuje_oba_etapy_i_cofniecie(proba: Proba) -> None:
    z = _atrapy_wersji(proba, 3)
    proba.uruchom("wypchnij.sh", "przedsionek", z[0])
    proba.uruchom("wypchnij.sh", "produkcja", "--pilne")
    proba.uruchom("wypchnij.sh", "przedsionek", z[1])
    with (proba.przywracanie / ".blokada").open("a") as uchwyt:
        fcntl.flock(uchwyt, fcntl.LOCK_EX)
        for argumenty in (
            ("wypchnij.sh", "przedsionek", z[2]),
            ("wypchnij.sh", "produkcja", "--pilne"),
            ("cofnij.sh", "1"),
        ):
            wynik = proba.uruchom(*argumenty, kod=1, WYDANIA_CZEKAJ_S="1")
            assert "Inna promocja albo cofnięcie" in wynik.stderr, argumenty
    assert _cel(proba.przedsionek) == z[1] and _cel(proba.biezaca) == z[0]


def test_budowa_z_kopii_zrodlo_manifest_i_twarde_dowiazania(proba: Proba) -> None:
    commit = proba.zatwierdz("wersja 2\n")
    # Drzewo główne z niezatwierdzoną zmianą nie przeszkadza: budowa idzie w kopii z origin/main.
    (proba.kod / "aplikacja.txt").write_text("brudne drzewo\n", encoding="utf-8")
    pierwsza = proba.zbuduj("--bez-kontroli")
    assert re.fullmatch(r"\d{4}-\d{2}-\d{2}_\d{4}_nr-1", pierwsza)
    wersja = proba.wersje / pierwsza
    assert (wersja / "aplikacja.txt").read_text(encoding="utf-8") == "wersja 2\n"
    assert (wersja / "OD-HAKA").is_file() and not (wersja / ".git").exists()
    assert proba.zrodlo(pierwsza) == {
        "commit": commit,
        "galaz-zrodlowa": "origin/main",
        "galaz-zrodlowa-commit": commit,
        "na-galezi-zrodlowej": "tak",
        "galezie-zdalne": "origin/main",
        "drzewo": "czyste",
        "podglad": "nie",
        "kontrola": "pominieta",
    }
    assert (wersja / "WYDANIE-COMMIT").read_text(encoding="utf-8").strip() == commit
    assert (wersja / "WYDANIE-ZMIANY").read_text(encoding="utf-8") == ""
    sprawdzenie = subprocess.run(
        ["sha256sum", "--strict", "-c", "MANIFEST.sha256"],
        cwd=wersja,
        capture_output=True,
        check=False,
    )
    assert sprawdzenie.returncode == 0
    assert (proba.dzienniki / APLIKACJA / "budowa" / f"wydanie-{pierwsza}.log").is_file()
    assert (proba.kod / ".logs" / ".kontrola.lock").exists()
    # Kopia do budowy usunięta, drzewo główne nietknięte.
    assert not list((proba.kod / ".tmp").glob("budowa-*"))
    assert "budowa-" not in _git(proba.kod, proba.env, "worktree", "list")
    assert (proba.kod / "aplikacja.txt").read_text(encoding="utf-8") == "brudne drzewo\n"
    _git(proba.kod, proba.env, "checkout", "--", "aplikacja.txt")

    proba.zatwierdz("wersja 3\n")
    druga = proba.zbuduj("--bez-kontroli")
    assert druga.endswith("_nr-2")
    # Plik niezmieniony to jeden i-węzeł w obu wersjach; zmieniony — osobny.
    assert (wersja / "duzy.bin").stat().st_ino == (proba.wersje / druga / "duzy.bin").stat().st_ino
    assert (wersja / "aplikacja.txt").stat().st_ino != (proba.wersje / druga / "aplikacja.txt").stat().st_ino
    assert "hardlink --keep-oldest --ignore-time" not in proba.atrapy()  # bez utwardzenia — bez sudo


def test_utwardzenie_i_dowiazania_przez_sudo(proba: Proba) -> None:
    proba.konfiguruj(UTWARDZ="1")
    proba.zbuduj("--bez-kontroli")
    znacznik = proba.zbuduj("--bez-kontroli")
    wywolania = proba.atrapy()
    assert f"sudo -n chown -R root:root {proba.wersje / znacznik}.tmp" in wywolania
    assert f"sudo -n chmod -R a-w {proba.wersje / znacznik}.tmp" in wywolania
    assert f"sudo -n hardlink --keep-oldest --ignore-time {proba.wersje / znacznik}.tmp" in wywolania
    # WYDANIA_UTWARDZ=0 pomija utwardzenie (próba poza serwerem).
    proba.zbuduj("--bez-kontroli", WYDANIA_UTWARDZ="0")
    assert proba.atrapy().count("sudo -n chown") == 2


def test_budowa_tylko_ze_stanu_zatwierdzonego(proba: Proba) -> None:
    # Commit lokalny, którego nie ma w origin: z kopii (origin/main) powstaje stara wersja,
    # a --kod z drzewa głównego odmawia.
    proba.zatwierdz("wersja lokalna\n", wypchnij=False)
    wynik = proba.uruchom("zbuduj.sh", "--bez-kontroli", "--kod", str(proba.kod), kod=1)
    assert "nie jest ani na origin/main, ani na żadnej gałęzi zdalnej" in wynik.stderr
    (proba.kod / "aplikacja.txt").write_text("zmiana\n", encoding="utf-8")
    wynik = proba.uruchom("zbuduj.sh", "--bez-kontroli", "--kod", str(proba.kod), kod=1)
    assert "ODMOWA: drzewo robocze ma niezatwierdzone zmiany" in wynik.stderr
    assert not list(proba.wersje.iterdir())
    # Podgląd przechodzi i zapisuje stan w wersji; promować go nie wolno.
    podglad = proba.zbuduj("--bez-kontroli", "--podglad", "--kod", str(proba.kod))
    zrodlo = proba.zrodlo(podglad)
    assert (
        zrodlo["podglad"] == "tak"
        and zrodlo["drzewo"] == "zmienione"
        and zrodlo["na-galezi-zrodlowej"] == "nie"
    )
    assert f" M {APLIKACJA}/aplikacja.txt" in (proba.wersje / podglad / "WYDANIE-ZMIANY").read_text(
        encoding="utf-8"
    )
    wynik = proba.uruchom("wypchnij.sh", "przedsionek", podglad, kod=1)
    assert "to podgląd" in wynik.stderr


def test_kontrola_domyslna_i_jej_rodzaj(proba: Proba) -> None:
    znacznik = proba.zbuduj()
    assert proba.zrodlo(znacznik)["kontrola"] == "pelna"
    # Kontrola stoi w katalogu aplikacji kopii (worktree całego repozytorium w probna/.tmp).
    wzor = r"danaco-quality-check /\S+/glowne/probna/\.tmp/budowa-[0-9a-f]{12}/probna --full"
    assert re.search(wzor, proba.atrapy())
    wynik = proba.uruchom("zbuduj.sh", kod=1, ATRAPA_KONTROLA_KOD="1")
    assert "przerwano na kroku: --- kontrola jakości" in wynik.stderr
    assert sorted(wpis.name for wpis in proba.wersje.iterdir()) == [znacznik]
    assert not list((proba.kod / ".tmp").glob("budowa-*"))


def test_produkcja_przyjmuje_wersje_z_dawna_nazwa_pola_kontroli(proba: Proba) -> None:
    """Wersje sprzed 17.10.2026 (katalog releases/ bez zmian) mają rodzaj kontroli pod dawną nazwą pola."""
    znacznik = proba.zbuduj(WYDANIA_UTWARDZ="0")
    wersja = proba.wersje / znacznik
    zrodlo = wersja / "WYDANIE-ZRODLO"
    stara_suma = hashlib.sha256(zrodlo.read_bytes()).hexdigest()
    dawne = zrodlo.read_text(encoding="utf-8").replace("kontrola=pelna", "bramka=pelna")
    zrodlo.write_text(dawne, encoding="utf-8")
    manifest = wersja / "MANIFEST.sha256"
    nowa_suma = hashlib.sha256(zrodlo.read_bytes()).hexdigest()
    manifest.write_text(manifest.read_text(encoding="utf-8").replace(stara_suma, nowa_suma), encoding="utf-8")
    proba.uruchom("wypchnij.sh", "przedsionek")
    wynik = proba.uruchom("wypchnij.sh", "produkcja")
    assert _cel(proba.biezaca) == znacznik
    assert f"kontrola: wersja {znacznik} przeszła pełną kontrolę" in wynik.stderr

def test_produkcja_tylko_z_galezi_zrodlowej_z_pelna_kontrola(proba: Proba) -> None:
    proba.zatwierdz("lokalna\n", wypchnij=False)
    lokalna = proba.zbuduj("--bez-kontroli", "--kod", str(proba.kod), "--podglad")
    # Podgląd: nigdzie. Wersja z commitem spoza origin/main i bez pełnej kontroli: przedsionek tak,
    # produkcja dopiero w trybie pilnym.
    proba.uruchom("wypchnij.sh", "produkcja", lokalna, kod=1)
    _git(proba.kod, proba.env, "push", "-q", "origin", "HEAD:refs/heads/inna")
    _git(proba.kod, proba.env, "fetch", "-q", "origin")
    spoza = proba.zbuduj("--bez-kontroli", "--kod", str(proba.kod))
    proba.uruchom("wypchnij.sh", "przedsionek", spoza)
    wynik = proba.uruchom("wypchnij.sh", "produkcja", kod=1)
    assert "nie jest na origin/main" in wynik.stderr
    assert _cel(proba.biezaca) is None
    _git(proba.kod, proba.env, "push", "-q", "origin", "HEAD:main")
    wynik = proba.uruchom("wypchnij.sh", "produkcja", kod=1)
    assert (
        "jest na origin/main" in wynik.stderr
        and "nie przeszła pełnej kontroli (kontrola=pominieta)" in wynik.stderr
    )
    pelna = proba.zbuduj()
    proba.uruchom("wypchnij.sh", "przedsionek")
    wynik = proba.uruchom("wypchnij.sh", "produkcja")
    assert _cel(proba.biezaca) == pelna
    assert (
        "kontrola aplikacji: produkcja" in wynik.stderr
        and "dym: aplikacja produkcja odpowiada" in wynik.stderr
    )


def test_manifest_i_kontrola_aplikacji_zatrzymuja_promocje(proba: Proba) -> None:
    znacznik = proba.zbuduj()
    wynik = proba.uruchom("wypchnij.sh", "przedsionek", kod=1, ATRAPA_ODMOWA_ETAPU="1")
    assert "ODMOWA: kontrola aplikacji (przedsionek" in wynik.stderr and _cel(proba.przedsionek) is None
    (proba.wersje / znacznik / "aplikacja.txt").write_text("podmienione\n", encoding="utf-8")
    wynik = proba.uruchom("wypchnij.sh", "przedsionek", kod=1)
    assert "różnią się od MANIFEST.sha256" in wynik.stderr and _cel(proba.przedsionek) is None


def test_nieudany_dym_cofa_produkcje_i_powiadamia(proba: Proba) -> None:
    pierwsza = proba.zbuduj()
    proba.uruchom("wypchnij.sh", "przedsionek")
    proba.uruchom("wypchnij.sh", "produkcja")
    proba.zatwierdz("wersja zepsuta\n")
    druga = proba.zbuduj()
    # Przedsionek nie cofa się sam, a po nieudanym teście dymnym testy E2E nie ruszają.
    przebiegi_e2e = proba.atrapy().count("e2e przedsionek")
    wynik = proba.uruchom("wypchnij.sh", "przedsionek", kod=1, ATRAPA_DYM_ZLY="1")
    assert "test dymny przedsionka nie przeszedł" in wynik.stderr and _cel(proba.przedsionek) == druga
    assert proba.atrapy().count("e2e przedsionek") == przebiegi_e2e
    proba.uruchom("wypchnij.sh", "przedsionek")
    wynik = proba.uruchom("wypchnij.sh", "produkcja", kod=1, ATRAPA_DYM_ZLY="1")
    assert "automatyczne cofnięcie" in wynik.stderr and "Inna promocja" not in wynik.stderr
    assert _cel(proba.biezaca) == pierwsza
    assert "sendmail -t" in proba.atrapy() and f"wydanie {druga} cofnięte do {pierwsza}" in proba.atrapy()
    # Nieaktywna jednostka też jest porażką testu dymnego.
    wynik = proba.uruchom("dym.sh", "produkcja", kod=1, ATRAPA_NIEAKTYWNE="1")
    assert "jednostki nieaktywne" in wynik.stdout


def test_produkcja_zaklada_tag_aplikacji_w_monorepo(proba: Proba) -> None:
    """Tag wydanie-<aplikacja>-<znacznik> na commicie wersji, wypchnięty; repozytorium bez scaleń."""
    commit = proba.zatwierdz("wersja do repozytorium\n")
    znacznik = proba.zbuduj()
    proba.uruchom("wypchnij.sh", "przedsionek")
    glowa_przed = _git(proba.glowne, proba.env, "rev-parse", "HEAD")
    wynik = proba.uruchom("wypchnij.sh", "produkcja")
    tag = f"wydanie-{APLIKACJA}-{znacznik}"
    assert tag in _git(proba.glowne, proba.env, "tag").splitlines()
    assert _git(proba.glowne, proba.env, "rev-parse", f"{tag}^{{commit}}") == commit
    assert (
        tag
        in subprocess.run(
            ["git", "-C", str(proba.origin), "tag"],
            capture_output=True,
            text=True,
            env=proba.env,
            check=True,
        ).stdout.splitlines()
    )
    assert f"tag {tag} wypchnięty do origin" in wynik.stderr
    # Kod wersji już jest w repozytorium: produkcja niczego nie scala ani nie zatwierdza.
    assert _git(proba.glowne, proba.env, "rev-parse", "HEAD") == glowa_przed
    assert "subtree" not in wynik.stderr and "repozytorium główne" not in wynik.stderr


def test_monorepo_zmiany_poza_aplikacja_i_brak_katalogu(proba: Proba) -> None:
    """Drzewo liczy się w katalogu aplikacji; commit bez katalogu aplikacji i zły prefiks to odmowa."""
    proba.zatwierdz("wersja 2\n")
    (proba.glowne / "inna" / "plik.txt").write_text("praca innej aplikacji\n", encoding="utf-8")
    znacznik = proba.zbuduj("--bez-kontroli", "--kod", str(proba.kod))
    assert proba.zrodlo(znacznik)["drzewo"] == "czyste"
    assert not (proba.wersje / znacznik / "inna").exists()
    assert (proba.wersje / znacznik / "aplikacja.txt").read_text(encoding="utf-8") == "wersja 2\n"
    _git(proba.glowne, proba.env, "checkout", "--", "inna/plik.txt")
    # --kod w korzeniu repozytorium (nie w katalogu aplikacji) nie daje commita wersji.
    wynik = proba.uruchom("zbuduj.sh", "--bez-kontroli", "--kod", str(proba.glowne), kod=1)
    assert "nie jest katalogiem aplikacji probna/" in wynik.stderr
    proba.konfiguruj(PREFIKS_REPOZYTORIUM="brak-aplikacji")
    wynik = proba.uruchom("zbuduj.sh", "--bez-kontroli", kod=1)
    assert "nie ma katalogu aplikacji brak-aplikacji/" in wynik.stderr
    proba.konfiguruj(PREFIKS_REPOZYTORIUM="../poza")
    proba.uruchom("wersje.sh", kod=2)


@pytest.mark.skipif(os.geteuid() == 0, reason="root usuwa bez kosza sudo")
def test_sprzataj_utwardzone_przez_kosz_i_przycina_dzienniki(proba: Proba) -> None:
    z = _atrapy_wersji(proba, 3)
    utwardzona = proba.wersje / z[0]
    utwardzona.chmod(0o555)
    dziennik = proba.dzienniki / APLIKACJA / "produkcja" / "promocje.log"
    dziennik.parent.mkdir(parents=True)
    stary = (datetime.now(UTC) - timedelta(days=120)).strftime("%Y-%m-%dT%H:%M:%S+00:00")
    nowy = (datetime.now(UTC) - timedelta(days=2)).strftime("%Y-%m-%dT%H:%M:%S+00:00")
    dziennik.write_text(
        f"{stary} [produkcja] stara\nplik: OK\n{nowy} [produkcja] nowa\n",
        encoding="utf-8",
    )
    try:
        proba.uruchom(
            "sprzataj.sh",
            "--ile",
            "1",
            "--wykonaj",
            WYDANIA_KOSZ_RM="/danaco-nexus/danaco-programs/bin/rm",
        )
    finally:
        if utwardzona.exists():
            utwardzona.chmod(0o755)
    assert f"sudo -n /danaco-nexus/danaco-programs/bin/rm -rf {utwardzona}" in proba.atrapy()
    assert not (proba.wersje / z[1]).exists()
    assert dziennik.read_text(encoding="utf-8") == f"{nowy} [produkcja] nowa\n"


def test_sprzataj_wola_hak_aplikacji_po_usunieciu_wersji(proba: Proba) -> None:
    """Hak po_usunieciu_wersji_aplikacji: tylko przy --wykonaj, po usunięciu katalogu usuniętej wersji."""
    z = _atrapy_wersji(proba, 4)
    proba.uruchom("wypchnij.sh", "produkcja", z[1], "--pilne")
    proba.uruchom("sprzataj.sh", "--ile", "1")
    assert "po usunięciu" not in proba.atrapy()

    wynik = proba.uruchom("sprzataj.sh", "--ile", "1", "--wykonaj", ATRAPA_HAK_USUNIECIA_ZLY="1")
    atrapy = proba.atrapy()
    assert f"po usunięciu {z[0]}: katalog usunięty" in atrapy
    assert f"po usunięciu {z[2]}: katalog usunięty" in atrapy
    assert f"po usunięciu {z[1]}" not in atrapy and f"po usunięciu {z[3]}" not in atrapy
    # Błąd haka nie przerywa sprzątania: wersji już nie ma, zostaje ostrzeżenie.
    assert f"UWAGA: hak po_usunieciu_wersji_aplikacji wersji {z[0]} nie powiódł się" in wynik.stderr
    assert sorted(wpis.name for wpis in proba.wersje.iterdir()) == [z[1], z[3]]


def test_sprzataj_wykonaj_wymaga_blokady_etapow(proba: Proba) -> None:
    """--wykonaj bierze blokadę etapów (przy zajętej: kod 1, nic nie znika); podgląd jej nie bierze."""
    z = _atrapy_wersji(proba, 4)
    dziennik = proba.dzienniki / APLIKACJA / "produkcja" / "promocje.log"
    dziennik.parent.mkdir(parents=True)
    stary = (datetime.now(UTC) - timedelta(days=120)).strftime("%Y-%m-%dT%H:%M:%S+00:00")
    dziennik.write_text(f"{stary} [produkcja] stara\n", encoding="utf-8")
    proba.przywracanie.mkdir(exist_ok=True)
    with (proba.przywracanie / ".blokada").open("a") as uchwyt:
        fcntl.flock(uchwyt, fcntl.LOCK_EX)
        podglad = proba.uruchom("sprzataj.sh", "--ile", "1")
        assert "do usunięcia:" in podglad.stdout
        wynik = proba.uruchom("sprzataj.sh", "--ile", "1", "--wykonaj", kod=1, WYDANIA_CZEKAJ_S="1")
        assert "Inna promocja albo cofnięcie" in wynik.stderr
        assert "usunięte:" not in wynik.stdout
        assert sorted(wpis.name for wpis in proba.wersje.iterdir()) == z
        assert dziennik.read_text(encoding="utf-8") == f"{stary} [produkcja] stara\n"
    # Po zwolnieniu blokady to samo polecenie usuwa najstarsze wersje.
    proba.uruchom("sprzataj.sh", "--ile", "1", "--wykonaj", WYDANIA_CZEKAJ_S="1")
    assert [wpis.name for wpis in proba.wersje.iterdir()] == [z[3]]


def test_cofnij_nieudany_restart_nie_przerywa_reszty_i_haka(proba: Proba) -> None:
    """Restart jednostki, który zawodzi, nie zatrzymuje restartu pozostałych ani haka; wynik: kod 1."""
    z = _atrapy_wersji(proba, 3)
    proba.uruchom("wypchnij.sh", "przedsionek", z[0])
    proba.uruchom("wypchnij.sh", "produkcja", "--pilne")
    proba.uruchom("wypchnij.sh", "przedsionek", z[1])
    proba.uruchom("wypchnij.sh", "produkcja", "--pilne")
    przed = len(proba.atrapy())
    wynik = proba.uruchom("cofnij.sh", "1", kod=1, ATRAPA_RESTART_ZLY="probna.service")
    atrapy = proba.atrapy()[przed:]
    assert "systemctl restart probna.service" in atrapy
    assert "systemctl restart probna-worker.service" in atrapy
    assert f"po przełączeniu produkcja {z[0]}" in atrapy
    assert "BŁĄD: restart probna.service" in wynik.stderr
    assert _cel(proba.biezaca) == z[0]
    promocje = (proba.dzienniki / APLIKACJA / "produkcja" / "promocje.log").read_text(encoding="utf-8")
    assert "BŁĄD: restart probna.service" in promocje


def test_kolejnosc_starych_i_nowych_nazw(proba: Proba) -> None:
    for znacznik in (
        "20261006-185828-b19fccaa",
        "2026-10-06_1858_nr-12",
        "2026-10-06_1858_nr-3",
        "20261001-124942-6b56faec",
    ):
        (proba.wersje / znacznik).mkdir()
    stan = proba.uruchom("wersje.sh").stdout
    kolejnosc = [wiersz.strip() for wiersz in stan.splitlines() if wiersz.startswith("  ")]
    # Ta sama minuta: nazwa dawna (bez numeru) przed nowymi, nowe po numerze, nie alfabetycznie.
    assert kolejnosc == [
        "20261001-124942-6b56faec",
        "20261006-185828-b19fccaa",
        "2026-10-06_1858_nr-3",
        "2026-10-06_1858_nr-12",
    ]
    assert proba.zbuduj("--bez-kontroli").endswith("_nr-13")


def test_argumenty_i_konfiguracja(proba: Proba) -> None:
    wynik = subprocess.run(
        ["bash", str(SKRYPTY / "wersje.sh")],
        capture_output=True,
        text=True,
        env=proba.env,
        check=False,
    )
    assert wynik.returncode == 2 and APLIKACJA in wynik.stderr
    wynik = subprocess.run(
        ["bash", str(SKRYPTY / "wersje.sh"), "brak"],
        capture_output=True,
        text=True,
        env=proba.env,
        check=False,
    )
    assert wynik.returncode == 2 and "Nie ma konfiguracji" in wynik.stderr
    proba.uruchom("wypchnij.sh", "gdzies", kod=2)


def test_konfiguracje_aplikacji_poprawne() -> None:
    for konfiguracja in SKRYPTY.glob("*.conf"):
        wynik = subprocess.run(
            [
                "bash",
                "-c",
                f'set -eu; . "{konfiguracja}"; [ "${{KATALOG_PROJEKTU#/}}" != "$KATALOG_PROJEKTU" ]; '
                "declare -p PRODUCTION_UNITS STAGING_UNITS STAGING_URL PRODUCTION_URL",
            ],
            capture_output=True,
            text=True,
            check=False,
        )
        assert wynik.returncode == 0, (konfiguracja, wynik.stderr)


def test_shellcheck_skryptow() -> None:
    shellcheck = (
        shutil.which("shellcheck") or "/danaco-nexus/danaco-programs/code/narzedzia/shellcheck/shellcheck"
    )
    if not Path(shellcheck).is_file():
        pytest.skip("brak shellcheck")
    pliki = sorted(str(p) for p in SKRYPTY.glob("*.sh"))
    wynik = subprocess.run(
        [shellcheck, "-x", *pliki],
        capture_output=True,
        text=True,
        cwd=SKRYPTY,
        check=False,
    )
    assert wynik.returncode == 0, wynik.stdout


def test_formatowanie_skryptow_shfmt() -> None:
    shfmt = shutil.which("shfmt")
    if shfmt is None:
        pytest.skip("brak shfmt")
    pliki = sorted(str(p) for p in SKRYPTY.glob("*.sh"))
    wynik = subprocess.run(
        [shfmt, "-i", "2", "-ci", "-d", *pliki], capture_output=True, text=True, check=False
    )
    assert wynik.returncode == 0, wynik.stdout


def test_odmowa_przed_migracja_dawnego_ukladu(proba: Proba) -> None:
    """Dawne punkty cofnięcia (produkcja/poprzednie, bazowa): zmiany etapów i sprzątanie odmawiają."""
    z = _atrapy_wersji(proba, 3)
    poprzednie = proba.katalog / "produkcja" / "poprzednie"
    poprzednie.mkdir()
    (poprzednie / "1").symlink_to(proba.wersje / z[0])
    for argumenty in (
        ("wypchnij.sh", "przedsionek", z[2]),
        ("cofnij.sh", "1"),
        ("sprzataj.sh", "--ile", "1", "--wykonaj"),
    ):
        wynik = proba.uruchom(*argumenty, kod=1)
        assert "najpierw migracja" in wynik.stderr, argumenty
    assert all((proba.wersje / znacznik).is_dir() for znacznik in z) and _cel(proba.przedsionek) is None
    assert "wersje w" in proba.uruchom("wersje.sh").stdout


def test_instancja_szablonu_jest_restartowana(proba: Proba) -> None:
    """Jednostka-instancja (nazwa@etap.service) ma plik szablonu nazwa@.service i też jest restartowana."""
    proba.konfiguruj(JEDNOSTKI_PRZEDSIONKA="(probna@przedsionek.service)")
    [znacznik] = _atrapy_wersji(proba, 1)
    wynik = proba.uruchom("wypchnij.sh", "przedsionek", znacznik)
    assert "nie ma jednostki" not in wynik.stdout + wynik.stderr
    atrapy = proba.atrapy()
    assert "systemctl list-unit-files --no-legend probna@.service" in atrapy
    assert "systemctl restart probna@przedsionek.service" in atrapy


def test_hak_po_przelaczeniu_w_promocjach_i_cofnieciu(proba: Proba) -> None:
    """po_przelaczeniu_aplikacji: po przełączeniu każdego etapu i po cofnięciu; porażka jak zły dym."""
    pierwsza = proba.zbuduj()
    proba.uruchom("wypchnij.sh", "przedsionek")
    wynik = proba.uruchom("wypchnij.sh", "produkcja")
    atrapy = proba.atrapy()
    assert (
        f"po przełączeniu przedsionek {pierwsza}" in atrapy
        and f"po przełączeniu produkcja {pierwsza}" in atrapy
    )
    # Kolejność: restart jednostek, potem hak — przed testem dymnym.
    assert atrapy.index("systemctl restart probna.service") < atrapy.index(
        f"po przełączeniu produkcja {pierwsza}"
    )
    assert f"serwer Caddy przeładowany: {pierwsza}" in wynik.stderr
    promocje = (proba.dzienniki / APLIKACJA / "produkcja" / "promocje.log").read_text(encoding="utf-8")
    assert f"[produkcja] serwer Caddy przeładowany: {pierwsza}" in promocje

    proba.zatwierdz("druga\n")
    druga = proba.zbuduj()
    wynik = proba.uruchom("wypchnij.sh", "przedsionek", kod=1, ATRAPA_PO_PRZELACZENIU_ZLY=druga)
    assert "krok po przełączeniu przedsionka (hak po_przelaczeniu_aplikacji) nie przeszedł" in wynik.stderr
    assert "dym: aplikacja przedsionek odpowiada" not in wynik.stderr
    proba.uruchom("wypchnij.sh", "przedsionek")
    wynik = proba.uruchom(
        "wypchnij.sh", "produkcja", kod=1, ATRAPA_PO_PRZELACZENIU_ZLY=druga
    )
    assert "krok po przełączeniu produkcji (hak po_przelaczeniu_aplikacji) nie przeszedł" in wynik.stderr
    assert f"automatyczne cofnięcie {druga} → {pierwsza}" in wynik.stderr
    assert _cel(proba.biezaca) == pierwsza
    # Cofnięcie woła hak wersji, na którą cofnięto.
    assert (
        f"po przełączeniu produkcja {pierwsza}"
        in proba.atrapy().split(f"po przełączeniu produkcja {druga}")[1]
    )
    assert "nie przeszedł; produkcja wróciła do" in proba.atrapy()

    proba.uruchom("wypchnij.sh", "produkcja", druga)
    wynik = proba.uruchom("cofnij.sh", "1", kod=1, ATRAPA_PO_PRZELACZENIU_ZLY=pierwsza)
    assert f"po cofnięciu do {pierwsza} nie przeszedł" in wynik.stderr and _cel(proba.biezaca) == pierwsza


def test_prefiks_tagu_z_konfiguracji(proba: Proba) -> None:
    proba.konfiguruj(PREFIKS_TAGU="wydanie-probnej-")
    proba.zatwierdz("wersja z prefiksem\n")
    znacznik = proba.zbuduj()
    proba.uruchom("wypchnij.sh", "przedsionek")
    proba.uruchom("wypchnij.sh", "produkcja")
    tagi = _git(proba.kod, proba.env, "tag").splitlines()
    assert f"wydanie-probnej-{znacznik}" in tagi and f"wydanie-{APLIKACJA}-{znacznik}" not in tagi


def test_migracja_ukladu_plan_i_wykonanie(proba: Proba) -> None:
    z = _atrapy_wersji(proba, 4)
    poprzednie = proba.katalog / "produkcja" / "poprzednie"
    poprzednie.mkdir()
    (poprzednie / ".blokada").touch()
    (poprzednie / "1").symlink_to(proba.wersje / z[1])
    (poprzednie / "2").symlink_to(proba.wersje / z[0])
    (poprzednie / "3").symlink_to(proba.wersje / "nie-ma-takiej")
    (proba.katalog / "produkcja" / "bazowa").symlink_to(proba.wersje / z[0])
    proba.biezaca.symlink_to(proba.wersje / z[2])
    kontrola = proba.katalog / "kontrola"
    (kontrola / z[2]).mkdir(parents=True)
    (kontrola / z[2] / "podsumowanie.txt").write_text("axe: 0\n", encoding="utf-8")

    plan = proba.uruchom("migracja-ukladu.sh")
    assert f"przywracanie/1 → {z[1]}" in plan.stdout and f"przywracanie/bazowa → {z[0]}" in plan.stdout
    assert "POMINIĘTE" in plan.stderr and "To był plan" in plan.stdout
    assert poprzednie.is_dir() and not proba.przywracanie.exists() and (kontrola / z[2]).is_dir()
    proba.uruchom("wypchnij.sh", "przedsionek", z[3], kod=1)

    wynik = proba.uruchom("migracja-ukladu.sh", "--wykonaj", WYDANIA_KOSZ_RM="rm")
    assert "gotowe" in wynik.stdout
    assert proba.punkty() == {"1": z[1], "2": z[0], "bazowa": z[0]}
    assert not poprzednie.exists() and not (proba.katalog / "produkcja" / "bazowa").is_symlink()
    assert _cel(proba.biezaca) == z[2]
    assert (proba.wersje / z[2] / "kontrola" / "podsumowanie.txt").read_text(encoding="utf-8") == "axe: 0\n"
    assert not kontrola.exists()
    # Po migracji wspólne skrypty pracują: cofnięcie bierze dawny punkt 1.
    proba.uruchom("cofnij.sh", "1")
    assert _cel(proba.biezaca) == z[1]
    # Drugi przebieg nie ma nic do zrobienia.
    assert "brak dawnych punktów przywracania" in proba.uruchom("migracja-ukladu.sh", "--wykonaj").stdout


def test_migracja_ukladu_konflikt_nic_nie_zmienia(proba: Proba) -> None:
    z = _atrapy_wersji(proba, 2)
    poprzednie = proba.katalog / "produkcja" / "poprzednie"
    poprzednie.mkdir()
    (poprzednie / "1").symlink_to(proba.wersje / z[0])
    proba.przywracanie.mkdir()
    (proba.przywracanie / "1").symlink_to(proba.wersje / z[1])
    wynik = proba.uruchom("migracja-ukladu.sh", "--wykonaj", kod=1, WYDANIA_KOSZ_RM="rm")
    assert "KONFLIKT" in wynik.stderr
    assert (poprzednie / "1").is_symlink() and _cel(proba.przywracanie / "1") == z[1]


def test_e2e_przedsionka_jest_warunkiem_produkcji(proba: Proba) -> None:
    pierwsza = proba.zbuduj()
    wynik = proba.uruchom("wypchnij.sh", "przedsionek", kod=1, ATRAPA_E2E_KOD="1")
    assert "testy E2E platformy na przedsionku nie przeszły (kod 1)" in wynik.stderr
    assert "WYNIK: atrapa E2E 1" in wynik.stderr and "e2e przedsionek" in proba.atrapy()
    # Wersja stoi w przedsionku (do obejrzenia), ale na produkcję nie idzie.
    assert _cel(proba.przedsionek) == pierwsza
    wynik = proba.uruchom("wypchnij.sh", "produkcja", kod=1)
    assert f"wersja {pierwsza} nie ma zielonych testów E2E" in wynik.stderr and "żadna" in wynik.stderr
    assert _cel(proba.biezaca) is None

    wynik = proba.uruchom("wypchnij.sh", "przedsionek")
    assert f"testy E2E platformy na przedsionku: zielone dla {pierwsza}" in wynik.stderr
    wynik = proba.uruchom("wypchnij.sh", "produkcja")
    assert f"wersja {pierwsza} przeszła je w przedsionku" in wynik.stderr
    assert _cel(proba.biezaca) == pierwsza
    dziennik = (proba.dzienniki / APLIKACJA / "przedsionek" / "promocje.log").read_text(encoding="utf-8")
    assert "[przedsionek] e2e: WYNIK: atrapa E2E 0" in dziennik

    # Nowa wersja z czerwonym E2E: produkcja odmawia mimo zielonej poprzedniej, tryb pilny przepuszcza.
    proba.zatwierdz("druga\n")
    druga = proba.zbuduj()
    proba.uruchom("wypchnij.sh", "przedsionek", kod=1, ATRAPA_E2E_KOD="1")
    wynik = proba.uruchom("wypchnij.sh", "produkcja", kod=1)
    assert f"ostatnio zielona: {pierwsza}" in wynik.stderr and _cel(proba.biezaca) == pierwsza
    wynik = proba.uruchom("wypchnij.sh", "produkcja", "--pilne")
    assert f"PILNE: {druga} bez zielonych testów E2E" in wynik.stderr and _cel(proba.biezaca) == druga


# Jako root e2e.sh nie używa sudo, tylko od razu `env … python-testow`; atrapa zapisuje to samo co
# atrapa sudo (zmienne środowiska i argumenty), więc asercje działają dla obu kont.
ATRAPA_PYTHON_TESTOW = """\
echo "env E2E_NODE=$E2E_NODE PLAYWRIGHT_BROWSERS_PATH=$PLAYWRIGHT_BROWSERS_PATH" \
  "E2E_PLIK_KONTA=${E2E_PLIK_KONTA:-} python-testow $*" >> "$DZIENNIK_ATRAP"
"""


def test_e2e_sh_uruchamia_testy_platformy_jako_root(proba: Proba) -> None:
    _atrapa(proba.tmp / "bin", "python-testow", ATRAPA_PYTHON_TESTOW)
    skrypt = SKRYPTY / "e2e.sh"
    wynik = subprocess.run(["bash", str(skrypt), "gdzies"], capture_output=True, text=True, check=False)
    assert wynik.returncode == 2 and "przedsionek albo produkcja" in wynik.stderr
    wynik = subprocess.run(
        ["bash", str(skrypt), "przedsionek"],
        capture_output=True,
        text=True,
        env={**proba.env, "E2E_PYTHON": "python-testow", "E2E_PLIK_KONTA": "/x/konto.env"},
        check=False,
    )
    assert wynik.returncode == 0, wynik.stderr
    wywolanie = proba.atrapy()
    assert wywolanie.startswith("env E2E_NODE=" if os.geteuid() == 0 else "sudo -n env E2E_NODE=")
    assert "PLAYWRIGHT_BROWSERS_PATH=/danaco-nexus/danaco-programs/web/playwright" in wywolanie
    assert "E2E_PLIK_KONTA=/x/konto.env" in wywolanie
    assert f"python-testow {SKRYPTY.parent / 'testy-e2e' / 'e2e_platformy.py'} przedsionek" in wywolanie


def test_e2e_script_accepts_staging_and_passes_the_internal_stage_value(proba: Proba) -> None:
    _atrapa(proba.tmp / "bin", "python-testow", ATRAPA_PYTHON_TESTOW)
    result = subprocess.run(
        ["bash", str(SKRYPTY / "e2e.sh"), "staging", "--oczekujace"],
        capture_output=True,
        text=True,
        env={**proba.env, "E2E_PYTHON": "python-testow", "E2E_PLIK_KONTA": "/x/konto.env"},
        check=False,
    )
    assert result.returncode == 0, result.stderr
    assert f"{SKRYPTY.parent / 'testy-e2e' / 'e2e_platformy.py'} przedsionek --oczekujace" in proba.atrapy()


def test_english_stage_names_behave_like_the_legacy_polish_names(proba: Proba) -> None:
    """staging and production are canonical; przedsionek and produkcja stay accepted as input aliases."""
    versions = _atrapy_wersji(proba, 2)
    proba.konfiguruj(STAGING_UNITS="(probna-staging.service)", PRODUCTION_UNITS="(probna.service)")
    proba.uruchom("wypchnij.sh", "staging", versions[0])
    proba.uruchom("wypchnij.sh", "production", "--pilne")
    assert _cel(proba.przedsionek) == versions[0] and _cel(proba.biezaca) == versions[0]
    proba.uruchom("wypchnij.sh", "przedsionek", versions[1])
    proba.uruchom("wypchnij.sh", "produkcja", "--pilne")
    assert _cel(proba.przedsionek) == versions[1] and _cel(proba.biezaca) == versions[1]
    restarts = proba.atrapy()
    assert restarts.count("systemctl restart probna-staging.service") == 2
    assert restarts.count("systemctl restart probna.service") == 2
    assert "probna-przedsionek.service" not in restarts
    assert "dym:" in proba.uruchom("dym.sh", "production").stdout
    assert "dym:" in proba.uruchom("dym.sh", "staging").stdout
    unknown = proba.uruchom("wypchnij.sh", "nieznany", kod=2)
    assert "staging albo production" in unknown.stderr and "przedsionek albo produkcja" in unknown.stderr
    assert "staging albo production" in proba.uruchom("dym.sh", kod=2).stderr
