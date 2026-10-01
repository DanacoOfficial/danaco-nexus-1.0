"""Pakiet katalogu programów (``deploy/serwer/katalog-naprawa``): tryb ``--usun`` i prawa blokady Fluttera.

``wgraj.sh`` odtwarzał tylko pliki, więc usunięcia wpisów rejestru z ``USUNIETE.tsv`` przepadały przy
odtworzeniu serwera z pakietu. Próby idą wyłącznie na kopii (``DANACO_KORZEN`` i ``DANACO_BLOKADA``
w ``tmp_path``) – prawdziwego ``/danaco`` nie dotykają. Test praw czyta blokadę Fluttera na serwerze
i pomija się tam, gdzie pliku nie ma (CI, świeży klon).
"""

from __future__ import annotations

import csv
import json
import os
import shutil
import stat
import subprocess
from pathlib import Path

import pytest

PAKIET = Path(__file__).resolve().parents[2] / "deploy" / "serwer" / "katalog-naprawa"
WGRAJ = PAKIET / "wgraj.sh"
BLOKADA_FLUTTERA = Path("/danaco/programy/kod/flutter/bin/cache/lockfile")
GIT_FLUTTERA = Path("/danaco/programy/kod/flutter/.git")

pytestmark = pytest.mark.skipif(shutil.which("bash") is None, reason="brak bash")


def _wykaz() -> list[tuple[str, str]]:
    with (PAKIET / "USUNIETE.tsv").open(encoding="utf-8", newline="") as plik:
        wiersze = list(csv.DictReader(plik, delimiter="\t"))
    return [(w["polecenie"], w["plik_rejestru"]) for w in wiersze]


def _zapis(rejestr: dict) -> str:
    return json.dumps(rejestr, ensure_ascii=False, indent=2) + "\n"


@pytest.fixture
def korzen(tmp_path: Path) -> Path:
    """Kopia rejestru: każdy plik z wykazu ma wpisy do usunięcia i jeden wpis, który ma zostać."""
    plik_rejestru = {}
    for polecenie, plik in _wykaz():
        plik_rejestru.setdefault(plik, []).append(polecenie)
    for plik, polecenia in plik_rejestru.items():
        sciezka = tmp_path / "programy" / "katalog" / plik
        sciezka.parent.mkdir(parents=True, exist_ok=True)
        narzedzia = [{"polecenie": "zostaje-" + sciezka.stem, "proba": "true"}]
        narzedzia += [{"polecenie": p, "proba": "false"} for p in polecenia]
        sciezka.write_text(_zapis({"dzial": sciezka.stem, "narzedzia": narzedzia}), encoding="utf-8")
        sciezka.chmod(0o664)
    return tmp_path


def _wgraj(korzen: Path, *opcje: str) -> subprocess.CompletedProcess[str]:
    srodowisko = {
        **os.environ,
        "DANACO_KORZEN": str(korzen),
        "DANACO_BLOKADA": str(korzen / "blokada.lock"),
    }
    return subprocess.run(
        ["bash", str(WGRAJ), *opcje, "--dziennik", str(korzen / "dziennik.tsv")],
        capture_output=True,
        text=True,
        env=srodowisko,
        timeout=60,
        check=False,
    )


def _polecenia(korzen: Path) -> dict[str, set[str]]:
    wynik = {}
    for plik in sorted((korzen / "programy" / "katalog" / "rejestr").glob("*.json")):
        wynik[plik.name] = {w["polecenie"] for w in json.loads(plik.read_text(encoding="utf-8"))["narzedzia"]}
    return wynik


def _bajty(korzen: Path) -> dict[str, bytes]:
    return {p.name: p.read_bytes() for p in (korzen / "programy" / "katalog" / "rejestr").glob("*.json")}


def test_usun_usuwa_wpisy_z_wykazu_i_zostawia_reszte(korzen: Path) -> None:
    wynik = _wgraj(korzen, "--usun")
    assert wynik.returncode == 0, wynik.stderr
    po = _polecenia(korzen)
    for polecenie, plik in _wykaz():
        assert polecenie not in po[Path(plik).name], polecenie
    assert all(any(p.startswith("zostaje-") for p in wpisy) for wpisy in po.values())
    assert wynik.stdout.count("usunięty: ") == len(_wykaz())
    dziennik = (korzen / "dziennik.tsv").read_text(encoding="utf-8").splitlines()
    assert len(dziennik) == len(_wykaz()) + 1


def test_usun_drugi_przebieg_bez_zmian(korzen: Path) -> None:
    assert _wgraj(korzen, "--usun").returncode == 0
    po_pierwszym = _bajty(korzen)
    drugi = _wgraj(korzen, "--usun")
    assert drugi.returncode == 0, drugi.stderr
    assert _bajty(korzen) == po_pierwszym
    assert not list((korzen / "cache").rglob("*.json"))  # ani kopii zapasowej, ani nowej
    assert drugi.stdout.count("bez zmian: ") == len(_wykaz())
    assert "usunięty: " not in drugi.stdout


def test_usun_sucho_niczego_nie_zmienia(korzen: Path) -> None:
    przed = _bajty(korzen)
    wynik = _wgraj(korzen, "--usun", "--sucho")
    assert wynik.returncode == 0, wynik.stderr
    assert _bajty(korzen) == przed
    assert not (korzen / "cache").exists(), "przebieg na sucho nie zakłada kopii ani dziennika"
    assert not (korzen / "dziennik.tsv").exists()
    wiersze = wynik.stdout.splitlines()
    assert wiersze[0] == "polecenie\tplik_rejestru\tstatus"
    assert sorted(w.split("\t")[0] for w in wiersze[1:]) == sorted(p for p, _ in _wykaz())
    assert {w.split("\t")[2] for w in wiersze[1:]} == {"do-usuniecia"}


def test_usun_sucho_po_usunieciu_mowi_bez_zmian(korzen: Path) -> None:
    assert _wgraj(korzen, "--usun").returncode == 0
    wynik = _wgraj(korzen, "--usun", "--sucho")
    assert {w.split("\t")[2] for w in wynik.stdout.splitlines()[1:]} == {"bez-zmian"}


def test_usun_nie_zostawia_kopii_zapasowej_i_zachowuje_prawa(korzen: Path) -> None:
    sciezka = korzen / "programy" / "katalog" / "rejestr" / "kod.json"
    sciezka.chmod(0o660)
    inode = sciezka.stat().st_ino
    assert _wgraj(korzen, "--usun").returncode == 0
    # Kopia istniała tylko do sprawdzenia zapisu; po sukcesie nie ma jej na dysku (ani pustych katalogów).
    assert not list((korzen / "cache" / "wgraj-kopie").rglob("*"))
    assert sciezka.stat().st_ino == inode, "zapis w miejscu (ACL i właściciel zostają)"
    assert stat.S_IMODE(sciezka.stat().st_mode) == 0o660
    dziennik = (korzen / "dziennik.tsv").read_text(encoding="utf-8").splitlines()[1:]
    assert {wiersz.split("\t")[3] for wiersz in dziennik} == {"-"}


@pytest.mark.skipif(os.geteuid() == 0, reason="root pisze do plików bez prawa zapisu")
def test_usun_przy_bledzie_zapisu_zostawia_plik_i_kopie_do_recznego_przywrocenia(korzen: Path) -> None:
    """Gdy nie wychodzi ani zapis, ani przywrócenie, kopia jest jedyną starą wersją i zostaje (ze ścieżką)."""
    sciezka = korzen / "programy" / "katalog" / "rejestr" / "kod.json"
    przed = sciezka.read_bytes()
    sciezka.chmod(0o444)
    wynik = _wgraj(korzen, "--usun")
    assert wynik.returncode == 1
    assert "przywrócenie nieudane" in wynik.stdout
    assert sciezka.read_bytes() == przed
    kopie = list((korzen / "cache" / "wgraj-kopie").rglob("kod.json"))
    assert len(kopie) == 1 and kopie[0].read_bytes() == przed and str(kopie[0]) in wynik.stdout


def test_usun_odmawia_pliku_o_nietypowym_formacie(korzen: Path) -> None:
    sciezka = korzen / "programy" / "katalog" / "rejestr" / "kod.json"
    tekst = json.dumps(json.loads(sciezka.read_text(encoding="utf-8")))  # jedna linia
    sciezka.write_text(tekst, encoding="utf-8")
    wynik = _wgraj(korzen, "--usun")
    assert wynik.returncode == 1
    assert "nietypowy format" in wynik.stdout
    assert sciezka.read_text(encoding="utf-8") == tekst


def test_usun_zglasza_brak_pliku_rejestru(korzen: Path) -> None:
    (korzen / "programy" / "katalog" / "rejestr" / "ai.json").unlink()
    wynik = _wgraj(korzen, "--usun", "--sucho")
    assert wynik.returncode == 1
    assert "brak-pliku-rejestru" in wynik.stdout


def test_pomoc_opisuje_usun() -> None:
    wynik = subprocess.run(["bash", str(WGRAJ), "-h"], capture_output=True, text=True, check=False)
    assert wynik.returncode == 0
    assert "--usun" in wynik.stdout and "USUNIETE.tsv" in wynik.stdout


def test_pakiet_nie_zawiera_juz_usunietych_wpisow() -> None:
    """Rejestr w pakiecie jest po usunięciach – inaczej wgranie pakietu przywróciłoby usunięte programy."""
    for polecenie, plik in _wykaz():
        sciezka = PAKIET / "programy" / "katalog" / plik
        if sciezka.is_file():
            wpisy = json.loads(sciezka.read_text(encoding="utf-8"))["narzedzia"]
            assert polecenie not in {w["polecenie"] for w in wpisy}, f"{polecenie} w {plik}"


def test_skrypty_zmian_poza_plikami_maja_poprawna_skladnie() -> None:
    for nazwa in (
        "zmiany-poza-plikami-w4.sh",
        "zmiany-poza-plikami-r3.sh",
        "zmiany-poza-plikami-r4.sh",
        "zmiany-poza-plikami-r5.sh",
        "wgraj.sh",
    ):
        wynik = subprocess.run(
            ["bash", "-n", str(PAKIET / nazwa)], capture_output=True, text=True, check=False
        )
        assert wynik.returncode == 0, f"{nazwa}: {wynik.stderr}"
    assert "chmod o+rw" not in (PAKIET / "zmiany-poza-plikami-w4.sh").read_text(encoding="utf-8")


@pytest.mark.skipif(not BLOKADA_FLUTTERA.exists(), reason="brak SDK Fluttera na tej maszynie (CI)")
def test_blokada_fluttera_nie_jest_zapisywalna_dla_innych() -> None:
    """Naprawa audytu: lockfile miał o+rw. Zapis dla kont bez grupy dają wpisy ACL, nie prawa „innych”."""
    tryb = stat.S_IMODE(BLOKADA_FLUTTERA.stat().st_mode)
    assert not tryb & stat.S_IWOTH, (
        f"blokada Fluttera zapisywalna dla wszystkich ({tryb:04o}): sudo bash zmiany-poza-plikami-r3.sh"
    )
    assert not tryb & stat.S_IXOTH
    assert BLOKADA_FLUTTERA.stat().st_uid == BLOKADA_FLUTTERA.parent.joinpath("engine.stamp").stat().st_uid
    assert BLOKADA_FLUTTERA.stat().st_gid == BLOKADA_FLUTTERA.parent.joinpath("engine.stamp").stat().st_gid


@pytest.mark.skipif(not GIT_FLUTTERA.is_dir(), reason="brak SDK Fluttera na tej maszynie (CI)")
def test_flutter_moze_sprawdzic_wersje_zdalna() -> None:
    """``flutter --version`` robi ``git fetch --tags`` w kopii SDK: FETCH_HEAD, referencje i katalog
    ``.git`` muszą być zapisywalne dla grupy, a ``config`` nie."""
    cache = BLOKADA_FLUTTERA.parent
    for sciezka in (
        GIT_FLUTTERA,
        GIT_FLUTTERA / "FETCH_HEAD",
        GIT_FLUTTERA / "refs" / "tags",
        GIT_FLUTTERA / "objects",
    ):
        if sciezka.exists():
            tryb = sciezka.stat()
            assert tryb.st_mode & stat.S_IWGRP, (
                f"{sciezka} bez zapisu grupy: sudo bash zmiany-poza-plikami-r4.sh"
            )
            assert tryb.st_gid == cache.stat().st_gid, f"{sciezka}: grupa inna niż bin/cache"
            assert not tryb.st_mode & stat.S_IWOTH
    config = GIT_FLUTTERA / "config"
    assert not config.stat().st_mode & stat.S_IWGRP, f"{config} zapisywalny dla grupy"


def test_wgraj_nie_pisze_przez_dowiazanie_a_przywraca_nakladke_z_prawem_wykonania(tmp_path: Path) -> None:
    """``bin/flutter`` bywa na serwerze dowiązaniem do skryptu SDK: zapis w miejscu nadpisałby SDK.

    ``--przywroc`` zakładał też nowe nakładki ``bin/`` z prawami 0664 – bez prawa wykonania.
    """
    sdk = tmp_path / "programy" / "kod" / "flutter" / "bin" / "flutter"
    sdk.parent.mkdir(parents=True)
    sdk.write_text("#!/bin/sh\necho sdk\n", encoding="utf-8")
    bin_ = tmp_path / "programy" / "bin"
    bin_.mkdir(parents=True)
    (bin_ / "flutter").symlink_to(sdk)

    wynik = _wgraj(tmp_path, "--przywroc")

    assert wynik.returncode == 0, wynik.stderr
    assert sdk.read_text(encoding="utf-8") == "#!/bin/sh\necho sdk\n"
    assert (bin_ / "flutter").is_symlink()
    assert "dowiązanie" in wynik.stdout and str(bin_ / "flutter") in wynik.stdout
    assert stat.S_IMODE((bin_ / "jconsole").stat().st_mode) == 0o775
    rejestr = tmp_path / "programy" / "katalog" / "rejestr" / "grafika.json"
    assert stat.S_IMODE(rejestr.stat().st_mode) == 0o664


def test_nakladka_fluttera_przenosi_home_tylko_z_zamknietego_katalogu(tmp_path: Path) -> None:
    """Zamknięty katalog domowy nie przyjmuje ``~/.dart-tool`` – SDK kończyło się kodem 255."""
    konta = tmp_path / "konta"
    nakladka = (PAKIET / "programy" / "bin" / "flutter").read_text(encoding="utf-8")
    assert "exec /danaco/programy/kod/flutter/bin/flutter" in nakladka
    proba = tmp_path / "flutter"
    proba.write_text(
        nakladka.replace("/danaco/cache/konta", str(konta)).replace(
            "exec /danaco/programy/kod/flutter/bin/flutter", 'echo "$HOME"; exit 0; #'
        ),
        encoding="utf-8",
    )
    zamkniety = tmp_path / "dom-zamkniety"
    zamkniety.mkdir(mode=0o555)
    otwarty = tmp_path / "dom-otwarty"
    otwarty.mkdir()
    try:
        for dom, oczekiwany in ((zamkniety, None), (otwarty, otwarty)):
            wynik = subprocess.run(
                ["sh", str(proba)],
                capture_output=True,
                text=True,
                env={**os.environ, "HOME": str(dom)},
                check=True,
            )
            home = Path(wynik.stdout.strip())
            if oczekiwany is None:
                assert home.parent.parent == konta and home.name == "flutter-dom" and home.is_dir()
            else:
                assert home == oczekiwany and (otwarty / ".dart-tool").is_dir()
    finally:
        zamkniety.chmod(0o755)
    for nazwa in ("flutter", "dart"):
        assert os.access(PAKIET / "programy" / "bin" / nazwa, os.X_OK)


def test_proby_krity_nie_pozwalaja_na_restart_wirtualnego_ekranu() -> None:
    """Krita łączy się z ekranem kilka razy; Xvfb bez ``-noreset`` restartuje się w przerwie (kod 134)."""
    rejestr = PAKIET / "programy" / "katalog" / "rejestr" / "grafika.json"
    wpisy = json.loads(rejestr.read_text(encoding="utf-8"))
    krita = {w["polecenie"]: w for w in wpisy["narzedzia"] if w["polecenie"] in {"krita", "krita-mcp-krita"}}
    assert set(krita) == {"krita", "krita-mcp-krita"}
    for wpis in krita.values():
        assert "-noreset" in wpis["proba"] and "timeout" in wpis["proba"], wpis["polecenie"]
    assert "-noreset" in krita["krita"]["wywolanie"]
    uruchom = PAKIET / "programy" / "grafika" / "krita-mcp" / "program" / "krita-mcp-krita.sh"
    assert "-noreset" in uruchom.read_text(encoding="utf-8")
