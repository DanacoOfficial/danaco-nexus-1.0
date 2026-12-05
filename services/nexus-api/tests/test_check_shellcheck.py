# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Kontrola wydań (haki ``tools/nexus/release-checks/aplikacja.sh``): shellcheck obejmuje wszystkie skrypty
powłoki.
"""

from __future__ import annotations

import re
import subprocess

import pytest
from product_root import product_root

KORZEN = product_root()
HAKI = KORZEN / "tools" / "nexus" / "release-checks" / "aplikacja.sh"
#: Pliki powłoki spoza zakresu: wrapper generowany przez Gradle.
#: Katalogi produktu Nexus w repozytorium (dawny katalog nexus/).
KATALOGI_PRODUKTU = (
    "services/nexus-api",
    "apps/nexus-web",
    "apps/nexus-desktop",
    "apps/nexus-extension",
    "apps/nexus-android",
    "deploy/nexus",
    "tools/nexus",
)
POZA_ZAKRESEM = {"apps/nexus-android/android/gradlew"}


def _krok_shellcheck() -> str:
    tekst = HAKI.read_text(encoding="utf-8")
    poczatek = tekst.index('powiedz "--- shellcheck ---"')
    return tekst[poczatek : tekst.index('powiedz "--- ', poczatek + 1)]


def test_shellcheck_w_kontroli_obejmuje_wszystkie_skrypty_powloki() -> None:
    krok = _krok_shellcheck()
    assert "git ls-files -z '*.sh'" in krok
    try:
        sledzone = subprocess.run(
            ["git", "-C", str(KORZEN), "ls-files", "--", *KATALOGI_PRODUKTU],
            capture_output=True,
            text=True,
            check=True,
        ).stdout.splitlines()
    except (OSError, subprocess.CalledProcessError):
        pytest.skip("drzewo poza gitem")
    bez_rozszerzenia = []
    for nazwa in sledzone:
        plik = KORZEN / nazwa
        if "." in plik.name or nazwa in POZA_ZAKRESEM or not plik.is_file():
            continue
        with plik.open("rb") as uchwyt:
            if re.match(rb"#!.*\b(bash|sh)\b", uchwyt.readline()):
                bez_rozszerzenia.append(nazwa)
    assert [nazwa for nazwa in bez_rozszerzenia if nazwa not in krok] == []
