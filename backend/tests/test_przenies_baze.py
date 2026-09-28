"""`deploy/serwer/przenies-baze.sh`: kopia klastra i zmiana nazwy roli przez rolę przejściową.

Próby idą na klastrze zakładanym w katalogu tymczasowym (initdb `--username=danaco-serwis`, jak
`deploy/instalacja.sh`), z celem lokalnym (`--host ''`) i bez systemd. Konto usług to konto,
które uruchamia testy — peer wpuszcza tylko je, więc nowa rola nosi jego nazwę (na ns341156:
danaco-nexus). Tymczasowa instancja słucha wyłącznie na gnieździe w swoim katalogu tymczasowym.
Instancje uruchamiane przez sam test mają gniazdo w krótkim katalogu w /tmp (fikstura
`gniazdo`): ścieżka gniazda uniksowego ma najwyżej 107 bajtów, a `tmp_path` pod TMPDIR
w worktree bywa dłuższy — PostgreSQL wtedy nie startuje („socket path is too long”).
"""

from __future__ import annotations

import getpass
import os
import shutil
import subprocess
import tempfile
from collections.abc import Iterator
from pathlib import Path

import pytest

PG_BIN = Path("/danaco/programy/postgresql-18/usr/lib/postgresql/18/bin")
PG_LIB = Path("/danaco/programy/postgresql-18/usr/lib/x86_64-linux-gnu")
SKRYPT = Path(__file__).resolve().parents[2] / "deploy" / "serwer" / "przenies-baze.sh"
KONTO = getpass.getuser()

pytestmark = pytest.mark.skipif(
    not (PG_BIN / "initdb").is_file() or shutil.which("rsync") is None or os.geteuid() == 0,
    reason="brak PostgreSQL 18 z /danaco/programy albo rsync; test nie działa jako root",
)


def srodowisko() -> dict[str, str]:
    return {**os.environ, "LD_LIBRARY_PATH": str(PG_LIB), "LC_ALL": "C"}


@pytest.fixture
def gniazdo() -> Iterator[Path]:
    """Krótki katalog gniazda dla instancji uruchamianych przez test (limit 107 bajtów ścieżki)."""
    katalog = Path(tempfile.mkdtemp(prefix="nexus-pg-", dir="/tmp"))
    try:
        yield katalog
    finally:
        shutil.rmtree(katalog, ignore_errors=True)


@pytest.fixture
def uklad(tmp_path: Path) -> dict[str, Path]:
    """Stary klaster (zatrzymany czysto) i przygotowany katalog nowego serwera z docelowym pg_hba."""
    zrodlo = tmp_path / "stary" / "postgres"
    subprocess.run(
        [
            str(PG_BIN / "initdb"),
            "-D",
            str(zrodlo),
            "--encoding=UTF8",
            "--locale=C.UTF-8",
            "--auth-local=peer",
            "--auth-host=reject",
            "--username=danaco-serwis",
        ],
        env=srodowisko(),
        capture_output=True,
        check=True,
    )
    hba = tmp_path / "nowy" / "konfiguracja" / "pg_hba.conf"
    hba.parent.mkdir(parents=True)
    hba.write_text(f"local all {KONTO} peer\nlocal replication {KONTO} peer\n", encoding="utf-8")
    (tmp_path / "nowy" / "dane").mkdir()
    return {"zrodlo": zrodlo, "cel": tmp_path / "nowy" / "dane" / "postgres", "hba": hba, "tmp": tmp_path}


def uruchom(
    uklad: dict[str, Path], *opcje: str, programy_celu: bool = True
) -> subprocess.CompletedProcess[str]:
    """Cel lokalny: programy PostgreSQL celu te same co źródła (na ns341156 leżą w /danaco/uslugi)."""
    celu = ["--pg-bin-celu", str(PG_BIN), "--pg-lib-celu", str(PG_LIB)] if programy_celu else []
    return subprocess.run(
        [
            "bash",
            str(SKRYPT),
            "--host",
            "",
            "--zrodlo",
            str(uklad["zrodlo"]),
            "--uslugi-zrodla",
            "",
            "--cel",
            str(uklad["cel"]),
            "--pg-hba",
            str(uklad["hba"]),
            "--gniazda",
            str(uklad["tmp"] / "run"),
            "--konto",
            KONTO,
            "--usluga-celu",
            "",
            "--uslugi-celu",
            "",
            "--dziennik",
            str(uklad["tmp"] / "dziennik.log"),
            *celu,
            *opcje,
        ],
        capture_output=True,
        text=True,
        timeout=300,
        check=False,
    )


def katalogi_tymczasowe() -> set[str]:
    return {p.name for p in Path("/tmp").glob("przenosiny-bazy.*")}


def role_klastra(klaster: Path, tmp_path: Path, gniazdo: Path) -> list[str]:
    """Role klastra odczytane na chwilę uruchomioną instancją (docelowy pg_hba z konta testów)."""
    kontrola = tmp_path / "kontrola"
    kontrola.mkdir()
    hba = kontrola / "pg_hba.conf"
    hba.write_text(f"local all {KONTO} peer\n", encoding="utf-8")
    opcje = f"-c listen_addresses= -c unix_socket_directories={gniazdo} -c hba_file={hba}"
    ctl = [str(PG_BIN / "pg_ctl"), "-D", str(klaster), "-w", "-l", str(kontrola / "log")]
    subprocess.run([*ctl, "-o", opcje, "start"], env=srodowisko(), capture_output=True, check=True)
    try:
        wynik = subprocess.run(
            [str(PG_BIN / "psql"), "-X", "-q", "-t", "-A", "-h", str(gniazdo), "-d", "postgres", "-U", KONTO]
            + ["-c", "SELECT rolname || ':' || rolsuper FROM pg_roles WHERE rolname !~ '^pg_' ORDER BY 1"],
            env=srodowisko(),
            capture_output=True,
            text=True,
            check=True,
        )
    finally:
        subprocess.run([*ctl, "-m", "fast", "stop"], env=srodowisko(), capture_output=True, check=False)
    return wynik.stdout.split()


def test_sprawdz_pokazuje_wszystkie_kroki_i_niczego_nie_zmienia(uklad: dict[str, Path]) -> None:
    wynik = uruchom(uklad, "--sprawdz", "--usun-nexus-audyt")

    assert wynik.returncode == 0, wynik.stdout[-3000:] + wynik.stderr[-500:]
    for krok in (
        "stan: shut down",
        "rsync -aH --no-D --no-acls --no-xattrs --delete",
        f"przenosiny {KONTO} danaco-serwis",
        "local all danaco-serwis,przenosiny peer map=przenosiny",
        'CREATE ROLE "przenosiny" SUPERUSER LOGIN',
        f'ALTER ROLE "danaco-serwis" RENAME TO "{KONTO}"',
        'DROP ROLE "przenosiny"',
        "DROP DATABASE nexus_audyt",
        "pułapka EXIT",
    ):
        assert krok in wynik.stdout, krok
    assert not uklad["cel"].exists()


def test_programy_celu_z_uslug_nexusa_a_zrodla_ze_starego_ukladu(uklad: dict[str, Path]) -> None:
    """Na ns341156 nie ma /danaco/programy/postgresql-18 — strona celu bierze PostgreSQL z /danaco/uslugi."""
    wynik = uruchom(uklad, "--sprawdz", programy_celu=False)

    assert "stan: shut down" in wynik.stdout, wynik.stdout[-2000:] + wynik.stderr[-500:]
    cel = "/danaco/uslugi/postgresql/usr/lib/postgresql/18/bin"
    assert f"PostgreSQL: źródło {PG_BIN}, cel {cel}" in wynik.stdout
    if not Path("/danaco/uslugi/postgresql").exists():
        assert wynik.returncode == 1
        assert "BRAK: /danaco/uslugi/postgresql/usr/lib/postgresql/18/bin/postgres" in wynik.stdout
        assert f"BRAK: {PG_BIN}" not in wynik.stdout
    assert not uklad["cel"].exists()


def test_przenosi_klaster_i_zmienia_nazwe_roli_bez_wpisow_tymczasowych(
    uklad: dict[str, Path], gniazdo: Path
) -> None:
    hba_przed = uklad["hba"].read_text(encoding="utf-8")
    przed = katalogi_tymczasowe()

    wynik = uruchom(uklad)

    assert wynik.returncode == 0, wynik.stdout[-4000:] + wynik.stderr[-1000:]
    cel = uklad["cel"]
    assert (cel / "PG_VERSION").read_text(encoding="utf-8").strip() == "18"
    assert not (cel / "postmaster.pid").exists()
    assert oct(cel.stat().st_mode & 0o777) == "0o700"
    assert uklad["hba"].read_text(encoding="utf-8") == hba_przed
    assert "przenosiny" not in (cel / "pg_ident.conf").read_text(encoding="utf-8")
    assert katalogi_tymczasowe() == przed
    assert "etap=gotowe" in Path(f"{cel}.przenosiny").read_text(encoding="utf-8")
    assert role_klastra(cel, uklad["tmp"], gniazdo) == [f"{KONTO}:true"]

    powtorka = uruchom(uklad)
    assert powtorka.returncode == 0, powtorka.stdout[-3000:]
    assert "Kopia pominięta" in powtorka.stdout
    assert "Zmiana nazwy roli pominięta" in powtorka.stdout


def test_blad_w_trakcie_zmiany_roli_sprzata_instancje_i_katalog_tymczasowy(
    uklad: dict[str, Path], gniazdo: Path
) -> None:
    """Obie role naraz (stara i nowa) zatrzymują zmianę już na uruchomionej instancji."""
    konflikt = uklad["tmp"] / "konflikt"
    konflikt.mkdir()
    hba = konflikt / "pg_hba.conf"
    hba.write_text("local all danaco-serwis peer map=m\n", encoding="utf-8")
    ident = konflikt / "pg_ident.conf"
    ident.write_text(f"m {KONTO} danaco-serwis\n", encoding="utf-8")
    ctl = [str(PG_BIN / "pg_ctl"), "-D", str(uklad["zrodlo"]), "-w", "-l", str(konflikt / "log")]
    opcje = (
        f"-c listen_addresses= -c unix_socket_directories={gniazdo} -c hba_file={hba} -c ident_file={ident}"
    )
    subprocess.run([*ctl, "-o", opcje, "start"], env=srodowisko(), capture_output=True, check=True)
    subprocess.run(
        [str(PG_BIN / "psql"), "-X", "-h", str(gniazdo), "-d", "postgres", "-U", "danaco-serwis"]
        + ["-c", f'CREATE ROLE "{KONTO}" LOGIN'],
        env=srodowisko(),
        capture_output=True,
        check=True,
    )
    subprocess.run([*ctl, "-m", "fast", "stop"], env=srodowisko(), capture_output=True, check=True)
    hba_przed = uklad["hba"].read_text(encoding="utf-8")
    przed = katalogi_tymczasowe()

    wynik = uruchom(uklad)

    assert wynik.returncode == 1
    assert "istnieją obie role" in wynik.stdout + wynik.stderr
    cel = uklad["cel"]
    assert not (cel / "postmaster.pid").exists()
    assert katalogi_tymczasowe() == przed
    assert uklad["hba"].read_text(encoding="utf-8") == hba_przed
    assert "przenosiny" not in (cel / "pg_ident.conf").read_text(encoding="utf-8")
    assert "przenosiny:true" not in role_klastra(cel, uklad["tmp"], gniazdo)


def test_klaster_zrodla_w_trakcie_pracy_zatrzymuje_przed_kopia(uklad: dict[str, Path]) -> None:
    (uklad["zrodlo"] / "postmaster.pid").write_text("12345\n", encoding="utf-8")

    wynik = uruchom(uklad)

    assert wynik.returncode == 1
    assert "postmaster.pid istnieje" in wynik.stdout
    assert not uklad["cel"].exists()
