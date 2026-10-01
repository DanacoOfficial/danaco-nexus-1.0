"""Pakiet katalogu programów serwera: wgraj.sh (przebieg na sucho, podmiana, przywrócenie) i zbierz.sh.

Skrypty pracują na korzeniu z ``DANACO_KORZEN``, więc próby odbywają się w katalogu tymczasowym
i nie dotykają ``/danaco/programy``.
"""

from __future__ import annotations

import hashlib
import os
import shutil
import subprocess
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[2]
PAKIET = REPO / "deploy" / "serwer" / "katalog-naprawa"

pytestmark = pytest.mark.skipif(shutil.which("bash") is None, reason="brak bash")


def _suma(tresc: str) -> str:
    return hashlib.sha256(tresc.encode()).hexdigest()


def _uruchom(skrypt: Path, korzen: Path, *argumenty: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["bash", str(skrypt), *argumenty],
        capture_output=True,
        text=True,
        env={**os.environ, "DANACO_KORZEN": str(korzen)},
        check=False,
    )


def _pakiet_probny(tmp_path: Path, pliki: dict[str, str], baza: dict[str, str]) -> Path:
    """Kopia skryptów z własnym ``programy/`` i ``bazy.sha256`` (ścieżka względna → suma treści bazowej)."""
    pakiet = tmp_path / "pakiet"
    pakiet.mkdir()
    for nazwa in ("wgraj.sh", "zbierz.sh"):
        shutil.copy(PAKIET / nazwa, pakiet / nazwa)
    for wzgledna, tresc in pliki.items():
        cel = pakiet / wzgledna
        cel.parent.mkdir(parents=True, exist_ok=True)
        cel.write_text(tresc, encoding="utf-8")
    (pakiet / "bazy.sha256").write_text(
        "".join(f"{_suma(tresc)}  {wzgledna}\n" for wzgledna, tresc in baza.items()), encoding="utf-8"
    )
    return pakiet


def _serwer(tmp_path: Path, pliki: dict[str, str]) -> Path:
    korzen = tmp_path / "danaco"
    (korzen / "programy").mkdir(parents=True)
    for wzgledna, tresc in pliki.items():
        cel = korzen / wzgledna
        cel.parent.mkdir(parents=True, exist_ok=True)
        cel.write_text(tresc, encoding="utf-8")
    return korzen


def _statusy(wyjscie: str) -> dict[str, str]:
    wiersze = [wiersz.split("\t") for wiersz in wyjscie.splitlines()[1:] if wiersz]
    return {Path(wiersz[0]).name: wiersz[4] for wiersz in wiersze}


def test_przebieg_na_sucho_rozpoznaje_stan_kazdego_pliku(tmp_path: Path) -> None:
    pakiet = _pakiet_probny(
        tmp_path,
        {
            "programy/a/zgodny.md": "nowy",
            "programy/a/podmiana.md": "nowy",
            "programy/a/nowszy.md": "z pakietu",
            "programy/a/brak.md": "z pakietu",
        },
        {
            "programy/a/zgodny.md": "nowy",
            "programy/a/podmiana.md": "stary",
            "programy/a/nowszy.md": "stary",
            "programy/a/brak.md": "stary",
        },
    )
    korzen = _serwer(
        tmp_path,
        {
            "programy/a/zgodny.md": "nowy",
            "programy/a/podmiana.md": "stary",
            "programy/a/nowszy.md": "zmieniony na serwerze",
        },
    )
    wynik = _uruchom(pakiet / "wgraj.sh", korzen, "--sucho")
    assert wynik.returncode == 0, wynik.stderr
    assert wynik.stdout.splitlines()[0] == "plik\tsuma_pakietu\tsuma_bazy\tsuma_dysku\tstatus"
    assert _statusy(wynik.stdout) == {
        "zgodny.md": "zgodny",
        "podmiana.md": "do-podmiany",
        "nowszy.md": "serwer-nowszy",
        "brak.md": "brak-na-serwerze",
    }
    assert (korzen / "programy/a/podmiana.md").read_text(encoding="utf-8") == "stary"


def _pliki_kopii(korzen: Path) -> list[Path]:
    return sorted(p for p in (korzen / "cache" / "wgraj-kopie").rglob("*") if p.is_file())


def test_wgranie_podmienia_tylko_niezmieniony_plik_i_nie_zostawia_kopii(tmp_path: Path) -> None:
    pakiet = _pakiet_probny(
        tmp_path,
        {"programy/a/podmiana.md": "nowy", "programy/a/nowszy.md": "z pakietu"},
        {"programy/a/podmiana.md": "stary", "programy/a/nowszy.md": "stary"},
    )
    korzen = _serwer(
        tmp_path, {"programy/a/podmiana.md": "stary", "programy/a/nowszy.md": "zmieniony na serwerze"}
    )
    dziennik = tmp_path / "dziennik.tsv"
    wynik = _uruchom(pakiet / "wgraj.sh", korzen, "--dziennik", str(dziennik))
    assert wynik.returncode == 0, wynik.stderr
    assert (korzen / "programy/a/podmiana.md").read_text(encoding="utf-8") == "nowy"
    assert (korzen / "programy/a/nowszy.md").read_text(encoding="utf-8") == "zmieniony na serwerze"
    assert "POMINIĘTY" in wynik.stdout
    wpisy = [wiersz.split("\t") for wiersz in dziennik.read_text(encoding="utf-8").splitlines()[1:]]
    assert [(Path(wpis[1]).name, wpis[2]) for wpis in wpisy] == [("podmiana.md", "podmieniony")]
    # Kopia służyła tylko do sprawdzenia sumy po zapisie: po sukcesie jej nie ma na dysku ani w dzienniku.
    assert wpisy[0][3] == "-"
    assert _pliki_kopii(korzen) == []
    assert not list((korzen / "cache" / "wgraj-kopie").glob("*")), "puste katalogi <data> też znikają"


ATRAPA_CAT = """#!/bin/sh
# Zapis pliku z pakietu urywa się po jednym bajcie (jak przy braku miejsca); reszta idzie do prawdziwego cat.
if [ "$1" = "$ATRAPA_ZRODLO" ]; then
  head -c 1 "$1"
  [ -z "${ATRAPA_SYGNAL:-}" ] || { kill "-$ATRAPA_SYGNAL" "$PPID"; sleep 0.3; }
  exit 0
fi
exec /usr/bin/cat "$@"
"""


def _wgraj_z_usterka(
    tmp_path: Path, sygnal: str = ""
) -> tuple[subprocess.CompletedProcess[str], Path, Path]:
    """Podmiana jednego pliku, przy której ``cat`` zapisuje tylko bajt; zwraca wynik, korzeń i dziennik."""
    pakiet = _pakiet_probny(tmp_path, {"programy/a/podmiana.md": "nowy"}, {"programy/a/podmiana.md": "stary"})
    korzen = _serwer(tmp_path, {"programy/a/podmiana.md": "stary"})
    atrapy = tmp_path / "atrapy"
    atrapy.mkdir()
    (atrapy / "cat").write_text(ATRAPA_CAT, encoding="utf-8")
    (atrapy / "cat").chmod(0o755)
    dziennik = tmp_path / "dziennik.tsv"
    wynik = subprocess.run(
        ["bash", str(pakiet / "wgraj.sh"), "--dziennik", str(dziennik)],
        capture_output=True,
        text=True,
        env={
            **os.environ,
            "DANACO_KORZEN": str(korzen),
            "PATH": f"{atrapy}{os.pathsep}{os.environ['PATH']}",
            "ATRAPA_ZRODLO": str(pakiet / "programy/a/podmiana.md"),
            "ATRAPA_SYGNAL": sygnal,
        },
        check=False,
    )
    return wynik, korzen, dziennik


@pytest.mark.skipif(not Path("/usr/bin/cat").exists(), reason="brak /usr/bin/cat")
def test_niezgodna_suma_po_zapisie_wycofuje_plik_z_kopii_i_nie_zostawia_kopii(tmp_path: Path) -> None:
    wynik, korzen, dziennik = _wgraj_z_usterka(tmp_path)
    assert wynik.returncode == 1, wynik.stdout + wynik.stderr
    assert (korzen / "programy/a/podmiana.md").read_text(encoding="utf-8") == "stary"
    assert "suma pliku po zapisie" in wynik.stdout
    assert "WYCOFANY" in wynik.stderr and "błędów 1" in wynik.stderr
    assert _pliki_kopii(korzen) == []
    wpisy = [wiersz.split("\t") for wiersz in dziennik.read_text(encoding="utf-8").splitlines()[1:]]
    assert [(Path(wpis[1]).name, wpis[2], wpis[3]) for wpis in wpisy] == [("podmiana.md", "wycofany", "-")]


@pytest.mark.skipif(not Path("/usr/bin/cat").exists(), reason="brak /usr/bin/cat")
def test_przerwanie_w_trakcie_zapisu_przywraca_plik_z_kopii(tmp_path: Path) -> None:
    wynik, korzen, _dziennik = _wgraj_z_usterka(tmp_path, sygnal="TERM")
    assert wynik.returncode == 143, wynik.stdout + wynik.stderr
    assert (korzen / "programy/a/podmiana.md").read_text(encoding="utf-8") == "stary"
    assert "WYCOFANY" in wynik.stderr
    assert _pliki_kopii(korzen) == []


def test_przywracanie_zaklada_tylko_brakujace_pliki(tmp_path: Path) -> None:
    pakiet = _pakiet_probny(
        tmp_path, {"programy/a/brak.md": "z pakietu"}, {"programy/a/brak.md": "z pakietu"}
    )
    korzen = _serwer(tmp_path, {})
    bez = _uruchom(pakiet / "wgraj.sh", korzen, "--dziennik", str(tmp_path / "d.tsv"))
    assert not (korzen / "programy/a/brak.md").exists()
    assert "BRAK na serwerze" in bez.stdout
    z_opcja = _uruchom(pakiet / "wgraj.sh", korzen, "--przywroc", "--dziennik", str(tmp_path / "d.tsv"))
    assert z_opcja.returncode == 0, z_opcja.stderr
    assert (korzen / "programy/a/brak.md").read_text(encoding="utf-8") == "z pakietu"


def test_zbieranie_wedlug_dziennika_zmian(tmp_path: Path) -> None:
    pakiet = _pakiet_probny(tmp_path, {"programy/a/stary.md": "do usuniecia"}, {})
    korzen = _serwer(
        tmp_path,
        {
            "programy/a/zmieniony.md": "stan serwera",
            "programy/a/nowy.md": "nowy plik",
            "programy/a/skille/indeks.json": "{}",
            "programy/a/tylko-kopia.md": "bez zmiany",
        },
    )
    (korzen / "programy/a/katalog").mkdir()

    def wiersz(plik: str, dzialanie: str) -> str:
        return f"2026-09-30T00:00:00+00:00\tW1\t{korzen}/programy/{plik}\t{dzialanie}\t-\tproba\n"

    dziennik = tmp_path / "zmiany.tsv"
    dziennik.write_text(
        "czas\twykonawca\tplik_serwera\tdzialanie\tkopia\tuzasadnienie\n"
        + wiersz("a/zmieniony.md", "zmiana")
        + wiersz("a/nowy.md", "nowy")
        + wiersz("a/skille/indeks.json", "zmiana")
        + wiersz("a/tylko-kopia.md", "kopia-wstepna")
        + wiersz("a/katalog", "zmiana")
        + wiersz("a/stary.md", "usunięty"),
        encoding="utf-8",
    )
    wynik = _uruchom(pakiet / "zbierz.sh", korzen, str(dziennik))
    assert wynik.returncode == 0, wynik.stderr
    assert (pakiet / "programy/a/zmieniony.md").read_text(encoding="utf-8") == "stan serwera"
    assert (pakiet / "programy/a/nowy.md").read_text(encoding="utf-8") == "nowy plik"
    assert not (pakiet / "programy/a/stary.md").exists()
    assert not (pakiet / "programy/a/skille/indeks.json").exists()
    assert not (pakiet / "programy/a/tylko-kopia.md").exists()
    baza = dict(
        wiersz.split("  ", 1)[::-1]
        for wiersz in (pakiet / "bazy.sha256").read_text(encoding="utf-8").splitlines()
    )
    assert baza == {
        "programy/a/zmieniony.md": _suma("stan serwera"),
        "programy/a/nowy.md": _suma("nowy plik"),
    }
    # Po zebraniu pakiet jest zgodny z serwerem.
    assert set(_statusy(_uruchom(pakiet / "wgraj.sh", korzen, "--sucho").stdout).values()) == {"zgodny"}


def test_wszystkie_pliki_pakietu_maja_wpis_w_bazie() -> None:
    """Pakiet w repozytorium jest spójny: każdy plik ma sumę w bazy.sha256 i odwrotnie."""
    wpisy = dict(
        wiersz.split("  ", 1)[::-1]
        for wiersz in (PAKIET / "bazy.sha256").read_text(encoding="utf-8").splitlines()
        if wiersz
    )
    pliki = {str(plik.relative_to(PAKIET)) for plik in (PAKIET / "programy").rglob("*") if plik.is_file()}
    assert set(wpisy) == pliki
    for wzgledna, suma in wpisy.items():
        assert hashlib.sha256((PAKIET / wzgledna).read_bytes()).hexdigest() == suma, wzgledna
