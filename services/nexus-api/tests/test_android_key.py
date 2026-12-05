# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_android_key.py
# Responsibility:   Implements test_android_key.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Klucz podpisu APK: bez klucza budowa staje, odcisk porównywany bez ujawniania hasła.

Magazyn kluczy powstaje w katalogu tymczasowym z hasłem testowym — prawdziwy klucz nie jest
potrzebny ani czytany. build-apk.sh w trybie --tylko-klucz niczego nie instaluje ani nie buduje.
"""

from __future__ import annotations

import os
import subprocess
from pathlib import Path

import pytest
from product_root import product_root

KORZEN = product_root()
BUDUJ = KORZEN / "apps" / "nexus-android" / "scripts" / "build-apk.sh"
POROWNAJ = KORZEN / "apps" / "nexus-android" / "scripts" / "compare-fingerprint.sh"
KEYTOOL = Path("/opt/test-programs/code/java/jdk-21/bin/keytool")
HASLO = "haslo-testowe-7Q2"
#: Odcisk certyfikatu opublikowanego APK (apksigner verify --print-certs, 29.09.2026).
OPUBLIKOWANY = "38ad31049d2670c0f85e93378d374a674736c68e14e5c7b37797df9fd990ca0a"


def _uruchom(polecenie: list[str], env: dict[str, str]) -> subprocess.CompletedProcess[str]:
    return subprocess.run(polecenie, capture_output=True, text=True, env=env, timeout=120, check=False)


def test_brak_klucza_konczy_budowe_bez_nowego_klucza(tmp_path: Path) -> None:
    """KLUCZE bez magazynu: kod ≠ 0 zanim cokolwiek się zainstaluje; żaden .jks nie powstaje."""
    klucze = tmp_path / "nie-ma-kluczy"
    env = {**os.environ, "KLUCZE": str(klucze), "DANACO_NEXUS_1_PROJECT": str(tmp_path / "projekt")}
    wynik = _uruchom(["bash", str(BUDUJ), "--tylko-klucz"], env)
    assert wynik.returncode == 1
    assert "Brak klucza podpisu" in wynik.stderr and "--nowy-klucz" in wynik.stderr
    assert not klucze.exists()
    assert not list(tmp_path.rglob("*.jks"))
    # Sama instalacja narzędzi klucza nie wymaga, a istniejącego klucza --nowy-klucz nie nadpisze.
    klucze.mkdir()
    (klucze / "nexus-release.jks").write_bytes(b"atrapa")
    (klucze / "keystore.properties").write_text("storePassword=x\n", encoding="utf-8")
    wynik = _uruchom(["bash", str(BUDUJ), "--tylko-klucz", "--nowy-klucz"], env)
    assert wynik.returncode == 1 and "nie nadpisze" in wynik.stderr
    wynik = _uruchom(["bash", str(BUDUJ), "--tylko-klucz"], env)
    assert wynik.returncode == 0 and "compare-fingerprint.sh" in wynik.stdout


@pytest.mark.skipif(not KEYTOOL.exists(), reason="brak keytool (JDK 21)")
def test_porownanie_odcisku_klucza_bez_ujawniania_hasla(tmp_path: Path) -> None:
    """compare-fingerprint.sh: zgodny → 0, inny odcisk → 1; hasło nigdzie w wyjściu."""
    klucze = tmp_path / "klucze"
    klucze.mkdir()
    haslo = tmp_path / "haslo"
    haslo.write_text(HASLO, encoding="utf-8")
    magazyn = klucze / "nexus-release.jks"
    wynik = subprocess.run(
        [
            str(KEYTOOL), "-genkeypair", "-keystore", str(magazyn), "-storetype", "PKCS12",
            "-alias", "nexus", "-keyalg", "RSA", "-keysize", "2048", "-validity", "2",
            "-dname", "CN=Proba, O=Danaco Group, C=PL",
            "-storepass:file", str(haslo), "-keypass:file", str(haslo),
        ],
        capture_output=True, text=True, timeout=120, check=False,
    )  # fmt: skip
    assert wynik.returncode == 0, wynik.stderr
    wlasciwosci = f"storeFile={magazyn}\nstorePassword={HASLO}\nkeyAlias=nexus\nkeyPassword={HASLO}\n"
    (klucze / "keystore.properties").write_text(wlasciwosci, encoding="utf-8")
    lista = subprocess.run(
        [str(KEYTOOL), "-list", "-v", "-keystore", str(magazyn), "-alias", "nexus",
         "-storepass:file", str(haslo)],
        capture_output=True, text=True, timeout=120, check=False,
    )  # fmt: skip
    odcisk = next(
        wiersz.split("SHA256:", 1)[1].strip().replace(":", "").lower()
        for wiersz in lista.stdout.splitlines()
        if "SHA256:" in wiersz
    )
    plik_odcisku = tmp_path / "odcisk.txt"
    plik_odcisku.write_text(f"# testowy\n{odcisk}\n", encoding="utf-8")
    env = {**os.environ, "DANACO_NEXUS_1_FINGERPRINT_FILE": str(plik_odcisku), "KEYTOOL": str(KEYTOOL)}

    zgodny = _uruchom(["bash", str(POROWNAJ), str(klucze)], env)
    assert zgodny.returncode == 0 and "zgodny" in zgodny.stdout and odcisk in zgodny.stdout
    plik_odcisku.write_text(OPUBLIKOWANY + "\n", encoding="utf-8")
    inny = _uruchom(["bash", str(POROWNAJ), str(klucze)], env)
    assert inny.returncode == 1 and "NIEZGODNY" in inny.stdout
    for wynik in (zgodny, inny):
        assert HASLO not in wynik.stdout + wynik.stderr


def test_odcisk_opublikowanej_aplikacji_w_repozytorium() -> None:
    """Plik odcisku ma jedną wartość SHA-256 (64 znaki hex) — tę z opublikowanego APK."""
    tresc = (KORZEN / "apps" / "nexus-android" / "scripts" / "fingerprint-certificate.txt").read_text(encoding="utf-8")  # noqa: E501
    wartosci = [
        wiersz.strip() for wiersz in tresc.splitlines() if wiersz.strip() and not wiersz.startswith("#")
    ]
    assert wartosci == [OPUBLIKOWANY]
    assert "danaco/projekty" not in BUDUJ.read_text(encoding="utf-8")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
