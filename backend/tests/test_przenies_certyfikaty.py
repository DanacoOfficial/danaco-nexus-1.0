"""`deploy/serwer/przenies-certyfikaty.sh`: na serwer Nexusa idą wyłącznie certyfikaty jego nazw.

Magazyn Caddy starego serwera trzyma też konto ACME wspólne z produktami kancelaryjnymi (`acme/`)
i certyfikaty ich domen. Klucz tego konta daje władzę nad ich certyfikatami, więc nie może trafić
na serwer Nexusa. Próby idą na atrapie magazynu w katalogu tymczasowym (`--cel lokalnie`): bez
ssh, sudo i przeładowania Caddy, z kluczami wygenerowanymi na potrzeby testu.
"""

from __future__ import annotations

import grp
import os
import pwd
import re
import shutil
import subprocess
from pathlib import Path

import pytest

pytestmark = pytest.mark.skipif(
    shutil.which("openssl") is None or shutil.which("rsync") is None, reason="brak openssl albo rsync"
)

SKRYPT = Path(__file__).resolve().parents[2] / "deploy" / "serwer" / "przenies-certyfikaty.sh"
WYSTAWCA = "acme-v02.api.letsencrypt.org-directory"
NAZWY = (
    "danaco-nexus.pl",
    "www.danaco-nexus.pl",
    "api.danaco-nexus.pl",
    "test.danaco-nexus.pl",
    "cloud.danaco-nexus.pl",
)
OBCE = ("danaco-lex.pl", "www.e-kancelaria.app")
DO_KOPII = re.compile(r"^\s+cd\+{9} (\S+)/$", re.MULTILINE)


def certyfikat(katalog: Path, nazwa: str, dni: int = 81) -> None:
    """Certyfikat, klucz i metadane jednej nazwy — w układzie magazynu Caddy."""
    katalog.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            "openssl",
            "req",
            "-x509",
            "-newkey",
            "ec",
            "-pkeyopt",
            "ec_paramgen_curve:prime256v1",
            "-nodes",
            "-keyout",
            str(katalog / f"{nazwa}.key"),
            "-out",
            str(katalog / f"{nazwa}.crt"),
            "-days",
            str(dni),
            "-subj",
            f"/CN={nazwa}",
            "-addext",
            f"subjectAltName=DNS:{nazwa}",
        ],
        check=True,
        capture_output=True,
    )
    (katalog / f"{nazwa}.json").write_text(f'{{"sans": ["{nazwa}"]}}\n', encoding="utf-8")


def data_waznosci(plik: Path) -> str:
    wynik = subprocess.run(
        ["openssl", "x509", "-noout", "-enddate", "-in", str(plik)],
        capture_output=True,
        text=True,
        check=True,
    )
    return wynik.stdout.strip()


@pytest.fixture
def magazyny(tmp_path: Path) -> tuple[Path, Path]:
    """Źródło jak na starym serwerze (z kontem ACME i obcymi nazwami) oraz pusty magazyn celu."""
    zrodlo, cel = tmp_path / "zrodlo", tmp_path / "cel"
    for nazwa in NAZWY + OBCE:
        certyfikat(zrodlo / "certificates" / WYSTAWCA / nazwa, nazwa)
    certyfikat(zrodlo / "certificates" / "acme.zerossl.com-v2-dv90" / "e-kancelaria.app", "e-kancelaria.app")
    konto = zrodlo / "acme" / WYSTAWCA / "users" / "wlasciciel@example.com"
    konto.mkdir(parents=True)
    (konto / "wlasciciel.key").write_text("ATRAPA KLUCZA KONTA ACME\n", encoding="utf-8")
    (zrodlo / "locks").mkdir()
    (zrodlo / "instance.uuid").write_text("atrapa\n", encoding="utf-8")
    cel.mkdir()
    return zrodlo, cel


def uruchom(zrodlo: Path, cel: Path, *opcje: str) -> subprocess.CompletedProcess[str]:
    wlasciciel = f"{pwd.getpwuid(os.getuid()).pw_name}:{grp.getgrgid(os.getgid()).gr_name}"
    return subprocess.run(
        [
            "bash",
            str(SKRYPT),
            "--cel",
            "lokalnie",
            "--zrodlo",
            str(zrodlo),
            "--cel-magazyn",
            str(cel),
            "--wlasciciel",
            wlasciciel,
            "--przeladuj",
            "nie",
            "--dziennik",
            str(cel.parent / "dziennik.log"),
            *opcje,
        ],
        capture_output=True,
        text=True,
        timeout=120,
        check=False,
    )


def test_sprawdz_pokazuje_tylko_piec_katalogow_i_niczego_nie_zmienia(magazyny: tuple[Path, Path]) -> None:
    zrodlo, cel = magazyny

    wynik = uruchom(zrodlo, cel, "--sprawdz")

    assert wynik.returncode == 0, wynik.stdout[-2000:] + wynik.stderr[-500:]
    assert sorted(DO_KOPII.findall(wynik.stdout)) == sorted(NAZWY)
    assert "acme/ — konto ACME wspólne" in wynik.stdout
    assert "acme.zerossl.com-v2-dv90/ — inny wystawca" in wynik.stdout
    assert list(cel.iterdir()) == []


def test_kopiuje_tylko_certyfikaty_nexusa_z_prawami_700_600(magazyny: tuple[Path, Path]) -> None:
    zrodlo, cel = magazyny

    wynik = uruchom(zrodlo, cel)

    assert wynik.returncode == 0, wynik.stdout[-2000:] + wynik.stderr[-500:]
    assert [p.name for p in cel.iterdir()] == ["certificates"]
    assert [p.name for p in (cel / "certificates").iterdir()] == [WYSTAWCA]
    katalog = cel / "certificates" / WYSTAWCA
    assert sorted(p.name for p in katalog.iterdir()) == sorted(NAZWY)
    for nazwa in NAZWY:
        assert (katalog / nazwa).stat().st_mode & 0o7777 == 0o700
        pliki = sorted((katalog / nazwa).iterdir())
        assert [p.name for p in pliki] == [f"{nazwa}.crt", f"{nazwa}.json", f"{nazwa}.key"]
        assert all(p.stat().st_mode & 0o7777 == 0o600 for p in pliki)
        zrodlowy = zrodlo / "certificates" / WYSTAWCA / nazwa / f"{nazwa}.crt"
        assert data_waznosci(katalog / nazwa / f"{nazwa}.crt") == data_waznosci(zrodlowy)
    assert not any(p.name == "acme" for p in cel.rglob("*"))


def test_powtorka_dosyla_certyfikat_odnowiony_przez_stary_caddy(magazyny: tuple[Path, Path]) -> None:
    zrodlo, cel = magazyny
    assert uruchom(zrodlo, cel).returncode == 0
    certyfikat(zrodlo / "certificates" / WYSTAWCA / "test.danaco-nexus.pl", "test.danaco-nexus.pl", dni=90)

    wynik = uruchom(zrodlo, cel)

    assert wynik.returncode == 0, wynik.stdout[-2000:] + wynik.stderr[-500:]
    zmienione = re.findall(r"^\s+>f\S+ (\S+)$", wynik.stdout, re.MULTILINE)
    assert {Path(p).parts[0] for p in zmienione} == {"test.danaco-nexus.pl"}
    nazwa = "test.danaco-nexus.pl"
    assert data_waznosci(cel / "certificates" / WYSTAWCA / nazwa / f"{nazwa}.crt") == data_waznosci(
        zrodlo / "certificates" / WYSTAWCA / nazwa / f"{nazwa}.crt"
    )


def test_nowszego_certyfikatu_na_celu_nie_nadpisuje_bez_wymus(magazyny: tuple[Path, Path]) -> None:
    zrodlo, cel = magazyny
    assert uruchom(zrodlo, cel).returncode == 0
    nazwa = "www.danaco-nexus.pl"
    na_celu = cel / "certificates" / WYSTAWCA / nazwa
    certyfikat(na_celu, nazwa, dni=200)
    for plik in na_celu.iterdir():
        plik.chmod(0o600)
    nowszy = data_waznosci(na_celu / f"{nazwa}.crt")

    assert uruchom(zrodlo, cel, "--sprawdz").returncode == 1
    wynik = uruchom(zrodlo, cel)
    assert wynik.returncode == 1
    assert "--wymus" in wynik.stdout
    assert data_waznosci(na_celu / f"{nazwa}.crt") == nowszy

    wymuszony = uruchom(zrodlo, cel, "--wymus")
    assert wymuszony.returncode == 0, wymuszony.stdout[-2000:] + wymuszony.stderr[-500:]
    assert data_waznosci(na_celu / f"{nazwa}.crt") == data_waznosci(
        zrodlo / "certificates" / WYSTAWCA / nazwa / f"{nazwa}.crt"
    )


def test_klucz_niepasujacy_do_certyfikatu_zatrzymuje_przed_przeladowaniem(
    magazyny: tuple[Path, Path],
) -> None:
    """Kopia złapana w trakcie odnawiania (nowy certyfikat, stary klucz) nie może przejść kontroli."""
    zrodlo, cel = magazyny
    katalog = zrodlo / "certificates" / WYSTAWCA
    shutil.copyfile(
        katalog / "api.danaco-nexus.pl" / "api.danaco-nexus.pl.key",
        katalog / "cloud.danaco-nexus.pl" / "cloud.danaco-nexus.pl.key",
    )

    wynik = uruchom(zrodlo, cel)

    assert wynik.returncode == 1
    assert "klucz nie pasuje do certyfikatu" in wynik.stdout
    assert "Caddy nie przeładowany" in wynik.stdout + wynik.stderr


def test_zrodlo_niekompletne_niczego_nie_zmienia(magazyny: tuple[Path, Path]) -> None:
    zrodlo, cel = magazyny
    (zrodlo / "certificates" / WYSTAWCA / "danaco-nexus.pl" / "danaco-nexus.pl.json").unlink()

    wynik = uruchom(zrodlo, cel)

    assert wynik.returncode == 1
    assert list(cel.iterdir()) == []


@pytest.mark.parametrize("brakujaca", ["--zrodlo", "--cel-magazyn"])
def test_tryb_lokalny_wymaga_jawnych_sciezek(tmp_path: Path, brakujaca: str) -> None:
    """Bez tej blokady próba skopiowałaby prawdziwe klucze z magazynu serwera w domyślne miejsce."""
    opcje = {"--zrodlo": str(tmp_path / "zrodlo"), "--cel-magazyn": str(tmp_path / "cel")}
    del opcje[brakujaca]
    wywolanie = ["bash", str(SKRYPT), "--sprawdz", "--cel", "lokalnie", "--dziennik", str(tmp_path / "d.log")]
    for opcja, wartosc in opcje.items():
        wywolanie += [opcja, wartosc]

    wynik = subprocess.run(wywolanie, capture_output=True, text=True, timeout=60, check=False)

    assert wynik.returncode == 2
    assert "wymaga jawnych --zrodlo i --cel-magazyn" in wynik.stderr
