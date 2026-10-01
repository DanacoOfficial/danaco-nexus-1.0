"""Skrypt ``deploy/nexus-one/sekret-sync.sh``: kopia sekretu Sync w katalogu docelowym (nie /etc)."""

from __future__ import annotations

import os
import shutil
import stat
import subprocess
from pathlib import Path

import pytest

KORZEN = Path(__file__).resolve().parents[2]
SKRYPT = KORZEN / "deploy" / "nexus-one" / "sekret-sync.sh"
SEKRET = "A" * 20 + "b-_" * 10 + "\n"

#: Atrapa CLI: zapisuje argumenty i zmienną strażnika do dziennika, a ``pokaz``, ``zaloz`` i ``rotuj`` robią
#: to, co prawdziwe polecenie (ścieżka pliku z STUB_SEKRET; STUB_NIE_ZAPISUJ=1 — rotacja bez zapisu pliku).
ATRAPA_CLI = """#!/usr/bin/env bash
echo "$* guard=${NEXUS_SEKRET_SYNC_SKRYPT:-}" >>"$STUB_DZIENNIK"
[ "${1:-}" = "--przedsionek" ] && shift
[ "$1" = sync-sekret ] || exit 3
case "$2" in
  pokaz)
    if [ -f "$STUB_SEKRET" ]; then echo "Sekret jest ustawiony: $STUB_SEKRET."
    else echo "Sekret nie jest ustawiony: $STUB_SEKRET."; fi ;;
  zaloz)
    [ -f "$STUB_SEKRET" ] || printf 'zalozony-%s-zalozony-%s-zalozony-zalozony\\n' 1 2 >"$STUB_SEKRET"
    echo "Zapisano nowy sekret: $STUB_SEKRET (prawa 0600)." ;;
  rotuj)
    [ "${STUB_NIE_ZAPISUJ:-}" = 1 ] ||
      printf 'zrotowany-%s-zrotowany-%s-zrotowany\\n' "$RANDOM" "$RANDOM" >"$STUB_SEKRET"
    echo "Zapisano nowy sekret: $STUB_SEKRET (prawa 0600)." ;;
esac
"""


@pytest.fixture
def srodowisko(tmp_path: Path) -> dict[str, str]:
    cli = tmp_path / "cli.sh"
    cli.write_text(ATRAPA_CLI, encoding="utf-8")
    cli.chmod(0o755)
    etc = tmp_path / "etc"
    etc.mkdir()
    sekret = tmp_path / "konfiguracja" / "nexus-one-sync-sekret"
    sekret.parent.mkdir()
    sekret.write_text(SEKRET, encoding="utf-8")
    os.utime(sekret, (1_000_000, 1_000_000))
    return {
        **os.environ,
        "NEXUS_ONE_ETC": str(etc),
        "NEXUS_CLI": str(cli),
        "STUB_SEKRET": str(sekret),
        "STUB_DZIENNIK": str(tmp_path / "dziennik"),
    }


def _uruchom(srodowisko: dict[str, str], *argumenty: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [str(SKRYPT), *argumenty], env=srodowisko, capture_output=True, text=True, timeout=30, check=False
    )


def _dziennik(srodowisko: dict[str, str]) -> str:
    plik = Path(srodowisko["STUB_DZIENNIK"])
    return plik.read_text(encoding="utf-8") if plik.exists() else ""


def _etc(srodowisko: dict[str, str]) -> Path:
    return Path(srodowisko["NEXUS_ONE_ETC"])


@pytest.mark.parametrize(
    ("argumenty", "nazwa"), [(("--przedsionek", "kopiuj"), "sync-sekret-test"), (("kopiuj",), "sync-sekret")]
)
def test_kopiuj_zapisuje_te_same_bajty_z_prawami_640(
    srodowisko: dict[str, str], argumenty, nazwa: str
) -> None:
    wynik = _uruchom(srodowisko, *argumenty)
    assert wynik.returncode == 0, wynik.stderr
    cel = _etc(srodowisko) / nazwa
    assert cel.read_text(encoding="utf-8") == SEKRET
    assert stat.S_IMODE(cel.stat().st_mode) == 0o640
    assert [p.name for p in _etc(srodowisko).iterdir()] == [nazwa]
    assert SEKRET.strip() not in wynik.stdout + wynik.stderr
    assert "rotuj" not in _dziennik(srodowisko) and "zaloz" not in _dziennik(srodowisko)


def test_kopiuj_jest_idempotentne(srodowisko: dict[str, str]) -> None:
    assert _uruchom(srodowisko, "--przedsionek", "kopiuj").returncode == 0
    cel = _etc(srodowisko) / "sync-sekret-test"
    przed = cel.stat()
    wynik = _uruchom(srodowisko, "--przedsionek", "kopiuj")
    assert wynik.returncode == 0 and "bez zmian" in wynik.stdout
    assert (cel.stat().st_ino, cel.stat().st_mtime_ns) == (przed.st_ino, przed.st_mtime_ns)


def test_kopiuj_poprawia_prawa_i_nieaktualna_tresc(srodowisko: dict[str, str]) -> None:
    cel = _etc(srodowisko) / "sync-sekret-test"
    cel.write_text("stary\n", encoding="utf-8")
    cel.chmod(0o644)
    assert _uruchom(srodowisko, "--przedsionek", "kopiuj").returncode == 0
    assert cel.read_text(encoding="utf-8") == SEKRET and stat.S_IMODE(cel.stat().st_mode) == 0o640


def test_zaloz_wola_cli_ze_straznikiem_i_kopiuje(srodowisko: dict[str, str]) -> None:
    Path(srodowisko["STUB_SEKRET"]).unlink()
    assert _uruchom(srodowisko, "--przedsionek", "zaloz").returncode == 0
    assert "--przedsionek sync-sekret zaloz guard=1" in _dziennik(srodowisko)
    assert (_etc(srodowisko) / "sync-sekret-test").read_text(encoding="utf-8") == Path(
        srodowisko["STUB_SEKRET"]
    ).read_text(encoding="utf-8")


def test_rotuj_zapisuje_nowy_sekret_w_kopii(srodowisko: dict[str, str]) -> None:
    wynik = _uruchom(srodowisko, "rotuj")
    assert wynik.returncode == 0, wynik.stderr
    nowy = Path(srodowisko["STUB_SEKRET"]).read_text(encoding="utf-8")
    assert nowy != SEKRET
    assert (_etc(srodowisko) / "sync-sekret").read_text(encoding="utf-8") == nowy


def test_rotuj_bez_katalogu_kopii_konczy_sie_bledem_przed_rotacja(srodowisko: dict[str, str]) -> None:
    shutil.rmtree(_etc(srodowisko))
    wynik = _uruchom(srodowisko, "rotuj")
    assert wynik.returncode != 0 and "Brak katalogu kopii" in wynik.stderr
    assert "rotuj" not in _dziennik(srodowisko)
    assert Path(srodowisko["STUB_SEKRET"]).read_text(encoding="utf-8") == SEKRET


def test_rotuj_gdy_cli_nie_zapisalo_pliku_konczy_sie_bledem(srodowisko: dict[str, str]) -> None:
    wynik = _uruchom({**srodowisko, "STUB_NIE_ZAPISUJ": "1"}, "rotuj")
    assert wynik.returncode != 0 and "nie zapisało nowego sekretu" in wynik.stderr
    assert list(_etc(srodowisko).iterdir()) == []


@pytest.mark.skipif(os.geteuid() == 0, reason="root pisze także do katalogu tylko do odczytu")
def test_nieudana_kopia_po_rotacji_to_blad_z_poleceniem_naprawy(srodowisko: dict[str, str]) -> None:
    etc = _etc(srodowisko)
    etc.chmod(0o555)
    try:
        wynik = _uruchom(srodowisko, "--przedsionek", "rotuj")
    finally:
        etc.chmod(0o755)
    assert wynik.returncode != 0
    assert "NIE została zapisana" in wynik.stderr and "--przedsionek kopiuj" in wynik.stderr
    assert list(etc.iterdir()) == []


def test_kopiuj_bez_ustawionego_sekretu_nie_tworzy_kopii(srodowisko: dict[str, str]) -> None:
    Path(srodowisko["STUB_SEKRET"]).unlink()
    wynik = _uruchom(srodowisko, "kopiuj")
    assert wynik.returncode != 0 and "nie jest ustawiony" in wynik.stderr
    assert list(_etc(srodowisko).iterdir()) == []


@pytest.mark.parametrize(
    "tresc",
    [
        "krotki\n",
        "dwie-linie-dwie-linie-dwie-linie-dwie-linie\nx\n",
        "spacja w srodku-----------------------\n",
    ],
)
def test_kopiuj_odrzuca_nieoczekiwana_postac_sekretu(srodowisko: dict[str, str], tresc: str) -> None:
    Path(srodowisko["STUB_SEKRET"]).write_text(tresc, encoding="utf-8")
    wynik = _uruchom(srodowisko, "kopiuj")
    assert wynik.returncode != 0 and "nieoczekiwaną postać" in wynik.stderr
    assert list(_etc(srodowisko).iterdir()) == []


def test_kopiuj_odrzuca_dowiazanie_zamiast_pliku_sekretu(srodowisko: dict[str, str], tmp_path: Path) -> None:
    sekret = Path(srodowisko["STUB_SEKRET"])
    inny = tmp_path / "inny"
    inny.write_text(SEKRET, encoding="utf-8")
    sekret.unlink()
    sekret.symlink_to(inny)
    wynik = _uruchom(srodowisko, "kopiuj")
    assert wynik.returncode != 0 and "dowiązaniem" in wynik.stderr
    assert list(_etc(srodowisko).iterdir()) == []


@pytest.mark.parametrize("argumenty", [(), ("usun",), ("--przedsionek",), ("rotuj", "kopiuj")])
def test_nieznane_dzialanie_to_blad_uzycia(srodowisko: dict[str, str], argumenty) -> None:
    wynik = _uruchom(srodowisko, *argumenty)
    assert wynik.returncode == 2 and "Użycie" in wynik.stderr


@pytest.mark.parametrize(
    ("argumenty", "oczekiwane"),
    [
        (("--przedsionek", "sync-sekret", "rotuj"), "--przedsionek rotuj"),
        (("sync-sekret", "zaloz"), "zaloz"),
    ],
)
def test_nexus_cli_kieruje_zaloz_i_rotuj_przez_skrypt_kopii(
    tmp_path: Path, argumenty, oczekiwane: str
) -> None:
    drzewo = tmp_path / "drzewo"
    (drzewo / "deploy" / "nexus-one").mkdir(parents=True)
    shutil.copy(KORZEN / "deploy" / "nexus-cli.sh", drzewo / "deploy" / "nexus-cli.sh")
    dziennik = tmp_path / "dziennik"
    atrapa = drzewo / "deploy" / "nexus-one" / "sekret-sync.sh"
    atrapa.write_text(f'#!/usr/bin/env bash\necho "$*" >"{dziennik}"\n', encoding="utf-8")
    atrapa.chmod(0o755)
    env = {k: v for k, v in os.environ.items() if k != "NEXUS_SEKRET_SYNC_SKRYPT"}
    wynik = subprocess.run(
        [str(drzewo / "deploy" / "nexus-cli.sh"), *argumenty],
        env=env,
        capture_output=True,
        text=True,
        timeout=30,
        check=False,
    )
    assert wynik.returncode == 0, wynik.stderr
    assert dziennik.read_text(encoding="utf-8").strip() == oczekiwane


def test_nexus_cli_przekazuje_straznika_skryptu_przez_sudo(tmp_path: Path) -> None:
    """Wywołanie ze skryptu roota przechodzi przez sudo do konta usługi i nie wraca do skryptu kopii."""
    drzewo = tmp_path / "drzewo"
    (drzewo / "deploy").mkdir(parents=True)
    shutil.copy(KORZEN / "deploy" / "nexus-cli.sh", drzewo / "deploy" / "nexus-cli.sh")
    bin_atrap = tmp_path / "bin"
    bin_atrap.mkdir()
    dziennik = tmp_path / "sudo-argumenty"
    atrapa = bin_atrap / "sudo"
    atrapa.write_text(f'#!/usr/bin/env bash\nprintf "%s\\n" "$@" >"{dziennik}"\n', encoding="utf-8")
    atrapa.chmod(0o755)
    env = {
        **os.environ,
        "PATH": f"{bin_atrap}:{os.environ['PATH']}",
        "NEXUS_SEKRET_SYNC_SKRYPT": "1",
        "NEXUS_USLUGA_UZYTKOWNIK": "konto-uslugi-ktorego-nie-ma",
    }
    wynik = subprocess.run(
        [str(drzewo / "deploy" / "nexus-cli.sh"), "sync-sekret", "zaloz"],
        env=env,
        capture_output=True,
        text=True,
        timeout=30,
        check=False,
    )
    assert wynik.returncode == 0, wynik.stderr
    assert "NEXUS_SEKRET_SYNC_SKRYPT=1" in dziennik.read_text(encoding="utf-8").splitlines()
