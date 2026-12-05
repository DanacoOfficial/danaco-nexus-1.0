# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Skrypty wdrożenia programu kont (P1 krok 5): polecenie etapu i haki wydania ``nexus-accounts``."""

from __future__ import annotations

import subprocess
from pathlib import Path

from product_root import product_root

DEPLOY = product_root() / "deploy"


def _uruchom(*argumenty: str, **srodowisko: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["bash", str(DEPLOY / "nexus-accounts-cli.sh"), *argumenty],
        capture_output=True,
        text=True,
        env={"PATH": "/usr/bin:/bin", **srodowisko},
        check=False,
    )


def test_polecenie_etapu_odmawia_bez_etapu_i_bez_wersji(tmp_path: Path) -> None:
    assert _uruchom().returncode == 2
    assert _uruchom("staging").returncode == 2
    wynik = _uruchom("staging", "schemat", "--stan", NEXUS_HOME_PROJEKT_DIR=str(tmp_path))
    assert wynik.returncode == 1 and "Nie ma polecenia nexus-accounts-cli" in wynik.stderr


def test_haki_programu_kont_nadpisuja_migracje_i_dym() -> None:
    skrypt = (
        f'. "{DEPLOY / "wydania/nexus-accounts.sh"}"; '
        "declare -f migruj_schemat_aplikacji dym_aplikacji "
        "kontrole_etapu_aplikacji przed_przelaczeniem_aplikacji"
    )
    wynik = subprocess.run(["bash", "-c", skrypt], capture_output=True, text=True, check=False)
    assert wynik.returncode == 0, wynik.stderr
    assert "deploy/nexus-accounts-cli.sh" in wynik.stdout and "nexus-accounts.env" in wynik.stdout
    assert "127.0.0.1:8922" in wynik.stdout and "127.0.0.1:8923" in wynik.stdout
    assert "nexus-home-cli" not in wynik.stdout.split("dym_aplikacji ()")[1]
