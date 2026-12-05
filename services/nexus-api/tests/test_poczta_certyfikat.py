# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Kopia i kontrola certyfikatu poczty (``deploy/poczta/danaco-mail-cert``).

Skrypt działa na serwerze jako root, ale ścieżki, konto i adres kontroli nadpisują zmienne
środowiska — testy uruchamiają go na atrapie magazynu Caddy i na ``openssl s_server`` w roli portu
poczty. Kopii (``install -o``) testy nie robią: wybór źródła widać w ``--dry-run``.
"""

from __future__ import annotations

import os
import re
import shutil
import socket
import subprocess
import time
from collections.abc import Callable, Iterator
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest
from product_root import product_root

SKRYPT = product_root() / "deploy/poczta/danaco-mail-cert"
NAZWA = "mail.test"
LE = "acme-v02.api.letsencrypt.org-directory"
ZEROSSL = "acme.zerossl.com-v2-dv90"

pytestmark = pytest.mark.skipif(shutil.which("openssl") is None, reason="brak openssl")


def _openssl_z_not_before() -> bool:
    """Czy ``openssl req`` przyjmuje ``-not_before`` (OpenSSL ≥ 3.4; runner Ubuntu 24.04 ma 3.0)."""
    if shutil.which("openssl") is None:
        return False
    pomoc = subprocess.run(["openssl", "req", "-help"], capture_output=True, text=True, check=False)
    return "-not_before" in pomoc.stdout + pomoc.stderr


def _para(katalog: Path, dni: int, wystawiony_dni_temu: int | None = None) -> Path:
    """Certyfikat i klucz jak w magazynie certmagic: <katalog>/<nazwa>.crt i .key.

    ``wystawiony_dni_temu`` ustawia notBefore wprost (OpenSSL ≥ 3.4); ``dni`` liczy się wtedy od teraz.
    """
    katalog.mkdir(parents=True, exist_ok=True)
    daty = ["-days", str(dni)]
    if wystawiony_dni_temu is not None:
        teraz = datetime.now(UTC)
        daty = [
            "-not_before", (teraz - timedelta(days=wystawiony_dni_temu)).strftime("%Y%m%d%H%M%SZ"),
            "-not_after", (teraz + timedelta(days=dni)).strftime("%Y%m%d%H%M%SZ"),
        ]
    subprocess.run(
        [
            "openssl", "req", "-x509", "-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:P-256", "-nodes",
            "-subj", f"/CN={NAZWA}", *daty,
            "-keyout", str(katalog / f"{NAZWA}.key"), "-out", str(katalog / f"{NAZWA}.crt"),
        ],
        check=True,
        capture_output=True,
    )
    return katalog


def _uruchom(tmp_path: Path, *argumenty: str, **zmienne: str) -> subprocess.CompletedProcess[str]:
    srodowisko = {
        **os.environ,
        "POCZTA_CERT_NAZWA": NAZWA,
        "POCZTA_CERT_MAGAZYN": str(tmp_path / "caddy"),
        "POCZTA_SEKRETY": str(tmp_path / "poczta"),
        "POCZTA_USLUGA": "",
        "POCZTA_CERT_ADRES": "127.0.0.1",
        "POCZTA_CERT_PROBY": "1",
        **zmienne,
    }
    return subprocess.run(
        ["bash", str(SKRYPT), *argumenty],
        capture_output=True,
        text=True,
        env=srodowisko,
        timeout=120,
        check=False,
    )


PortTls = Callable[[Path], int]


@pytest.fixture
def port_tls() -> Iterator[PortTls]:
    """Uruchamia ``openssl s_server`` z podaną parą na wolnym porcie 127.0.0.1; zwraca numer portu.

    ``-www`` odpowiada sam i nie czyta wejścia — bez tego koniec stdin kończy serwer po pierwszym kliencie.
    """
    procesy: list[subprocess.Popen[bytes]] = []

    def uruchom(para: Path) -> int:
        with socket.socket() as gniazdo:
            gniazdo.bind(("127.0.0.1", 0))
            port = gniazdo.getsockname()[1]
        procesy.append(
            subprocess.Popen(
                [
                    "openssl", "s_server", "-quiet", "-www", "-accept", f"127.0.0.1:{port}",
                    "-cert", str(para / f"{NAZWA}.crt"), "-key", str(para / f"{NAZWA}.key"),
                ],
                stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
        )
        for _ in range(50):
            try:
                socket.create_connection(("127.0.0.1", port), timeout=0.2).close()
                return port
            except OSError:
                time.sleep(0.1)
        raise AssertionError("openssl s_server nie wstał")

    yield uruchom
    for proces in procesy:
        proces.terminate()
        proces.wait(timeout=10)


@pytest.mark.tools
@pytest.mark.skipif(not _openssl_z_not_before(), reason="openssl bez opcji -not_before (wymaga ≥ 3.4)")
def test_zrodlo_to_para_wystawiona_najpozniej_niezaleznie_od_wystawcy(tmp_path: Path) -> None:
    """Gdy Let's Encrypt zawiedzie, certmagic zapisuje certyfikat ZeroSSL w innym katalogu wystawcy."""
    _para(tmp_path / "caddy" / LE / NAZWA, 30, wystawiony_dni_temu=60)
    _para(tmp_path / "caddy" / ZEROSSL / NAZWA, 89, wystawiony_dni_temu=1)
    wynik = _uruchom(tmp_path, "--dry-run")
    assert wynik.returncode == 0, wynik.stderr
    assert f"{ZEROSSL}/{NAZWA}/{NAZWA}.crt" in wynik.stdout

    # Następne odnowienie znów u Let's Encrypt — nowszy, choć krótszy (np. certyfikaty 45-dniowe).
    _para(tmp_path / "caddy" / LE / NAZWA, 45, wystawiony_dni_temu=0)
    wynik = _uruchom(tmp_path, "--dry-run")
    assert f"{LE}/{NAZWA}/{NAZWA}.crt" in wynik.stdout


def test_wskazane_zrodlo_ma_pierwszenstwo(tmp_path: Path) -> None:
    le = _para(tmp_path / "caddy" / LE / NAZWA, 30)
    _para(tmp_path / "caddy" / ZEROSSL / NAZWA, 90)
    wynik = _uruchom(tmp_path, "--dry-run", POCZTA_CERT_ZRODLO=str(le))
    assert f"{LE}/{NAZWA}/{NAZWA}.crt" in wynik.stdout


def test_brak_certyfikatu_to_blad(tmp_path: Path) -> None:
    (tmp_path / "caddy" / LE).mkdir(parents=True)
    wynik = _uruchom(tmp_path, "--dry-run")
    assert wynik.returncode == 1 and "brak certyfikatu" in wynik.stderr


def test_kontrola_zgodny_certyfikat_na_porcie(tmp_path: Path, port_tls: PortTls) -> None:
    para = _para(tmp_path / "caddy" / LE / NAZWA, 90)
    port = port_tls(para)
    wynik = _uruchom(tmp_path, "--check", POCZTA_CERT_PORTY=str(port))
    assert wynik.returncode == 0, wynik.stderr
    assert f"porty {port} podają certyfikat" in wynik.stdout
    # Ta sama sekunda co wystawienie daje 90, następna — 89 (dzielenie całkowite).
    assert re.search(r"ważny jeszcze (89|90) dni", wynik.stdout), wynik.stdout


def test_kontrola_inny_certyfikat_na_porcie_to_blad(tmp_path: Path, port_tls: PortTls) -> None:
    """Stalwart został przy starym certyfikacie, choć Caddy ma już nowy."""
    _para(tmp_path / "caddy" / LE / NAZWA, 90)
    stary = _para(tmp_path / "stary", 90)
    port = port_tls(stary)
    wynik = _uruchom(tmp_path, "--check", POCZTA_CERT_PORTY=str(port))
    assert wynik.returncode == 1 and f"{port} (inny certyfikat)" in wynik.stderr


def test_kontrola_bliski_termin_to_blad(tmp_path: Path, port_tls: PortTls) -> None:
    """Caddy nie odnowił certyfikatu: 21 dni przed końcem ważności kontrola alarmuje."""
    para = _para(tmp_path / "caddy" / LE / NAZWA, 10)
    port = port_tls(para)
    wynik = _uruchom(tmp_path, "--check", POCZTA_CERT_PORTY=str(port))
    assert wynik.returncode == 1, wynik.stderr
    assert re.search(r"wygasa za (9|10) dni \(próg 21\)", wynik.stderr), wynik.stderr


def test_kontrola_port_bez_tls_to_blad(tmp_path: Path) -> None:
    _para(tmp_path / "caddy" / LE / NAZWA, 90)
    with socket.socket() as gniazdo:
        gniazdo.bind(("127.0.0.1", 0))
        wolny = gniazdo.getsockname()[1]
    wynik = _uruchom(tmp_path, "--check", POCZTA_CERT_PORTY=str(wolny))
    assert wynik.returncode == 1 and f"{wolny} (brak odpowiedzi TLS)" in wynik.stderr


def test_jednostki_certyfikatu_poczty() -> None:
    """Kontrola po każdej kopii, zapasowy timer dobowy i powiadomienie o błędzie."""
    katalog = SKRYPT.parent
    usluga = (katalog / "danaco-mail-cert.service").read_text(encoding="utf-8").splitlines()
    assert usluga.index("ExecStart=/usr/local/sbin/danaco-mail-cert") < usluga.index(
        "ExecStart=/usr/local/sbin/danaco-mail-cert --check"
    )
    assert "OnFailure=danaco-notify@%n.service" in usluga
    sciezki = [w for w in (katalog / "danaco-mail-cert.path").read_text(encoding="utf-8").splitlines()
               if w.startswith("PathModified=")]
    assert [s.split("/")[5] for s in sciezki] == [LE, ZEROSSL]
    zegar = (katalog / "danaco-mail-cert.timer").read_text(encoding="utf-8").splitlines()
    assert {"Persistent=true", "Unit=danaco-mail-cert.service", "WantedBy=timers.target"} <= set(zegar)
