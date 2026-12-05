# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_signature_desktop.py
# Responsibility:   Implements test_signature_desktop.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Podpis Authenticode Nexus Desktop (desktop/podpisz.sh) na certyfikacie próbnym.

Certyfikat testowy (samopodpisany, tylko do prób) i mały plik PE z kompilatora MinGW powstają
w katalogu tymczasowym — prawdziwy certyfikat nie jest potrzebny ani czytany. Bez znacznika
czasu (DANACO_NEXUS_1_SIGNATURE_TSA pusty): test nie łączy się z siecią.
"""

from __future__ import annotations

import os
import shutil
import struct
import subprocess
from pathlib import Path

import pytest
from product_root import product_root

KORZEN = product_root()
PODPISZ = KORZEN / "desktop" / "sign.sh"
MINGW = shutil.which("x86_64-w64-mingw32-gcc")
NARZEDZIA = ("osslsigncode", "openssl")

pytestmark = pytest.mark.skipif(
    MINGW is None or any(shutil.which(nazwa) is None for nazwa in NARZEDZIA),
    reason="brak osslsigncode, openssl albo MinGW",
)


def _katalog_zabezpieczen(plik: Path) -> int:
    dane = plik.read_bytes()[:4096]
    pe = struct.unpack_from("<I", dane, 0x3C)[0]
    opcjonalny = pe + 24
    magia = struct.unpack_from("<H", dane, opcjonalny)[0]
    katalogi = opcjonalny + (96 if magia == 0x10B else 112)
    return struct.unpack_from("<II", dane, katalogi + 4 * 8)[1]


def _uruchom(polecenie: list[str], **kwargs: object) -> subprocess.CompletedProcess[str]:
    return subprocess.run(polecenie, capture_output=True, text=True, timeout=120, check=False, **kwargs)  # type: ignore[call-overload]


@pytest.fixture
def certyfikat(tmp_path: Path) -> dict[str, str]:
    """Samopodpisany certyfikat do podpisu kodu, PKCS#12 z hasłem w pliku 600."""
    klucz, pem, pfx, haslo = (tmp_path / nazwa for nazwa in ("klucz.pem", "cert.pem", "cert.pfx", "haslo"))
    haslo.write_text("proba-podpisu\n", encoding="utf-8")
    haslo.chmod(0o600)
    wynik = _uruchom(
        [
            "openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2",
            "-subj", "/CN=Proba podpisu Danaco", "-addext", "extendedKeyUsage=codeSigning",
            "-keyout", str(klucz), "-out", str(pem),
        ]
    )  # fmt: skip
    assert wynik.returncode == 0, wynik.stderr
    wynik = _uruchom(
        ["openssl", "pkcs12", "-export", "-inkey", str(klucz), "-in", str(pem), "-out", str(pfx),
         "-passout", f"file:{haslo}"]
    )  # fmt: skip
    assert wynik.returncode == 0, wynik.stderr
    return {
        "DANACO_NEXUS_1_SIGNATURE_PFX": str(pfx),
        "DANACO_NEXUS_1_SIGNATURE_PASSWORD_FILE": str(haslo),
        "DANACO_NEXUS_1_SIGNATURE_CA": str(pem),
    }


@pytest.fixture
def plik_pe(tmp_path: Path) -> Path:
    zrodlo = tmp_path / "proba.c"
    zrodlo.write_text("int main(void) { return 0; }\n", encoding="utf-8")
    exe = tmp_path / "Nexus Desktop.exe"
    wynik = _uruchom([str(MINGW), "-o", str(exe), str(zrodlo)])
    assert wynik.returncode == 0, wynik.stderr
    return exe


def test_podpis_pliku_pe_i_weryfikacja(certyfikat: dict[str, str], plik_pe: Path) -> None:
    """Po podpisie osslsigncode verify przechodzi, a katalog zabezpieczeń PE nie jest pusty."""
    assert _katalog_zabezpieczen(plik_pe) == 0
    env = {**os.environ, **certyfikat, "DANACO_NEXUS_1_SIGNATURE_TSA": ""}
    wynik = _uruchom(["bash", str(PODPISZ), str(plik_pe)], env=env)
    assert wynik.returncode == 0, wynik.stderr
    assert _katalog_zabezpieczen(plik_pe) > 0
    assert f"podpisany: {plik_pe}" in wynik.stdout
    ca = certyfikat["DANACO_NEXUS_1_SIGNATURE_CA"]
    weryfikacja = _uruchom(["osslsigncode", "verify", "-CAfile", ca, "-in", str(plik_pe)])
    assert weryfikacja.returncode == 0 and "Signature verification: ok" in weryfikacja.stdout
    # Hasło nigdzie w wyjściu.
    assert "proba-podpisu" not in wynik.stdout + wynik.stderr


def test_bez_certyfikatu_albo_z_jawnym_haslem_odmowa(certyfikat: dict[str, str], plik_pe: Path) -> None:
    """Brak certyfikatu i plik hasła czytelny dla innych kończą się odmową, plik zostaje bez podpisu."""
    bez = {k: v for k, v in os.environ.items() if not k.startswith("DANACO_NEXUS_1_SIGNATURE")}
    wynik = _uruchom(["bash", str(PODPISZ), str(plik_pe)], env={**bez, "DANACO_NEXUS_1_SIGNATURE_TSA": ""})
    assert wynik.returncode == 1 and "DANACO_NEXUS_1_SIGNATURE_PFX" in wynik.stderr
    Path(certyfikat["DANACO_NEXUS_1_SIGNATURE_PASSWORD_FILE"]).chmod(0o644)
    wynik = _uruchom(
        ["bash", str(PODPISZ), str(plik_pe)], env={**bez, **certyfikat, "DANACO_NEXUS_1_SIGNATURE_TSA": ""}
    )
    assert wynik.returncode == 1 and "musi mieć 600" in wynik.stderr
    assert _katalog_zabezpieczen(plik_pe) == 0


def test_budowa_instalatora_bez_certyfikatu_buduje_bez_podpisu(tmp_path: Path) -> None:
    """desktop/buduj.sh bez certyfikatu nie odmawia: ostrzega i buduje instalator bez podpisu."""
    skrypt = (KORZEN / "desktop" / "build.sh").read_text(encoding="utf-8")
    brak_certyfikatu = skrypt.split('[ -z "${DANACO_NEXUS_1_SIGNATURE_PFX:-}" ]; then', 1)[1].split(
        "\nfi", 1
    )[0]
    assert "budowa instalatora bez podpisu" in brak_certyfikatu and "PODPIS=0" in brak_certyfikatu
    assert "exit" not in brak_certyfikatu
    # Hak podpisu też przepuszcza plik bez certyfikatu zamiast przerywać budowę.
    hak = (KORZEN / "desktop" / "signature-hook.js").read_text(encoding="utf-8")
    assert "throw" not in hak.split("function decyzja", 1)[1].split("}", 1)[0]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
