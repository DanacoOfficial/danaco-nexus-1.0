# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_check_shellcheck.py
# Responsibility:   Implements test_check_shellcheck.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kontrola lokalna (``tools/run-tests.sh``, krok lint): shellcheck obejmuje wszystkie skrypty powłoki."""

from __future__ import annotations

import fnmatch
import re
import subprocess

import pytest
from product_root import product_root

KORZEN = product_root()
SKRYPT = KORZEN / "tools" / "run-tests.sh"
#: Pliki powłoki spoza zakresu: wrapper generowany przez Gradle.
POZA_ZAKRESEM = {"apps/nexus-android/android/gradlew"}


def _krok_lint() -> str:
    tekst = SKRYPT.read_text(encoding="utf-8")
    poczatek = tekst.index("lint() {")
    return tekst[poczatek : tekst.index("\n}\n", poczatek)]


def test_shellcheck_w_kontroli_obejmuje_wszystkie_skrypty_powloki() -> None:
    krok = _krok_lint()
    assert "shellcheck" in krok
    wzorce = re.findall(r"'([^']+)'", krok.split("git ls-files", 1)[1])
    assert "*.sh" in wzorce
    try:
        sledzone = subprocess.run(
            ["git", "-C", str(KORZEN), "ls-files"],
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
    assert [nazwa for nazwa in bez_rozszerzenia if not any(fnmatch.fnmatch(nazwa, w) for w in wzorce)] == []

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
