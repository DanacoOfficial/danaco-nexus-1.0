# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""``domeny/enforcement-check.sh`` na atrapach ``dig`` i ``curl``: bez sieci, bez zmian w DNS (PL-027)."""

from __future__ import annotations

import os
import subprocess
from pathlib import Path

import pytest

SKRYPT = Path(__file__).resolve().parents[1] / "domeny" / "enforcement-check.sh"
DOMENY = ("danaco-nexus.pl", "nexus.mail.pl")


def _atrapy(katalog: Path, *, caa: int, dmarc: str, tryb: str) -> dict[str, str]:
    """``dig`` odpowiada stanem z parametrów, ``curl`` podaje plik polityki MTA-STS w wybranym trybie."""
    bin_ = katalog / "bin"
    bin_.mkdir()
    (bin_ / "dig").write_text(
        "#!/usr/bin/env bash\n"
        "# wywołanie skryptu: dig +short +time=3 +tries=2 TYP NAZWA @resolver\n"
        'typ="$4"; nazwa="$5"\n'
        f'if [ "$typ" = CAA ]; then for i in $(seq 1 {caa}); do echo "0 issue x"; done; exit 0; fi\n'
        'case "$nazwa" in\n'
        f"  _dmarc.*) echo '\"v=DMARC1; p={dmarc}; rua=mailto:dmarc@x.pl; adkim=s; aspf=s\"' ;;\n"
        "  _mta-sts.*) echo '\"v=STSv1; id=20261101000000\"' ;;\n"
        "esac\n",
        encoding="utf-8",
    )
    (bin_ / "curl").write_text(
        f"#!/usr/bin/env bash\nprintf 'version: STSv1\\r\\nmode: {tryb}\\r\\nmx: mail.example.test\\r\\n'\n",
        encoding="utf-8",
    )
    for plik in bin_.iterdir():
        plik.chmod(0o755)
    return {**os.environ, "PATH": f"{bin_}:{os.environ['PATH']}"}


def _uruchom(env: dict[str, str], *argumenty: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["bash", str(SKRYPT), *argumenty], capture_output=True, text=True, env=env, timeout=60, check=False
    )


def test_sam_raport_konczy_sie_kodem_0_takze_przy_stanie_poczatkowym(tmp_path: Path) -> None:
    wynik = _uruchom(_atrapy(tmp_path, caa=0, dmarc="none", tryb="testing"))
    assert wynik.returncode == 0, wynik.stdout
    for domena in DOMENY:
        assert f"== {domena}" in wynik.stdout
    assert "p=none" in wynik.stdout and "tryb=testing" in wynik.stdout


@pytest.mark.parametrize(
    ("etap", "caa", "dmarc", "tryb", "kod"),
    [
        ("z58a", 4, "none", "testing", 0),
        ("z58a", 0, "none", "testing", 1),  # bez CAA nie ma etapu z58a
        ("z58b", 4, "quarantine", "enforce", 0),
        ("z58b", 4, "none", "enforce", 1),  # DMARC jeszcze nie podniesiony
        ("z58b", 4, "quarantine", "testing", 1),  # plik polityki jeszcze w trybie testing
        ("z58c", 4, "reject", "enforce", 0),
        ("z58c", 4, "quarantine", "enforce", 1),
    ],
)
def test_bramka_etapu_porownuje_caa_dmarc_i_tryb_mta_sts(
    tmp_path: Path, etap: str, caa: int, dmarc: str, tryb: str, kod: int
) -> None:
    wynik = _uruchom(_atrapy(tmp_path, caa=caa, dmarc=dmarc, tryb=tryb), "--oczekuj", etap)
    assert wynik.returncode == kod, wynik.stdout
    assert ("NIEZGODNE" in wynik.stdout) is (kod == 1)


def test_nieznany_etap_to_blad_wywolania(tmp_path: Path) -> None:
    assert (
        _uruchom(_atrapy(tmp_path, caa=0, dmarc="none", tryb="testing"), "--oczekuj", "z99").returncode == 2
    )
