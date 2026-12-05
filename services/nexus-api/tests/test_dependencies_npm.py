# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_dependencies_npm.py
# Responsibility:   Implements test_dependencies_npm.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zależności npm: wersje z poprawkami podatności, instalacja z blokad i wyjątki osv-scanner."""

from __future__ import annotations

import json
import re
import subprocess
import tomllib
from datetime import date

from product_root import product_root

KORZEN = product_root()


def _sledzone(wzorzec: str) -> list[str]:
    wynik = subprocess.run(
        ["git", "-C", str(KORZEN), "ls-files", "--", wzorzec], capture_output=True, text=True, check=True
    )
    return wynik.stdout.splitlines()


#: Najniższe wersje bez opublikowanych podatności (GHSA-p98j-92pf-mc4p, GHSA-gfhx-hw2g-v5hg).
MINIMALNE = {"dompurify": (3, 4, 16), "serialize-javascript": (7, 1, 2)}


def _wersja(tekst: str) -> tuple[int, ...]:
    return tuple(int(czesc) for czesc in re.findall(r"\d+", tekst)[:3])


def test_blokady_npm_nie_maja_wersji_z_podatnosciami() -> None:
    za_stare = []
    for blokada in _sledzone("*package-lock.json"):
        pakiety = json.loads((KORZEN / blokada).read_text(encoding="utf-8"))["packages"]
        for sciezka, opis in pakiety.items():
            nazwa = sciezka.rpartition("node_modules/")[2]
            if nazwa in MINIMALNE and _wersja(opis["version"]) < MINIMALNE[nazwa]:
                za_stare.append(f"{blokada}: {sciezka} {opis['version']}")
    assert za_stare == []


def test_kontrola_lokalna_instaluje_zaleznosci_z_blokad() -> None:
    skrypt = (KORZEN / "tools" / "run-tests.sh").read_text(encoding="utf-8")
    for polecenie in ("uv sync --frozen", "npm ci", "pnpm install --frozen-lockfile"):
        assert polecenie in skrypt, polecenie


def test_wyjatki_osv_maja_termin_i_powod() -> None:
    for nazwa in _sledzone("*osv-scanner.toml"):
        plik = KORZEN / nazwa
        for wyjatek in tomllib.loads(plik.read_text(encoding="utf-8")).get("IgnoredVulns", []):
            assert wyjatek.get("reason"), f"{plik}: {wyjatek.get('id')}"
            termin = wyjatek.get("ignoreUntil")
            assert isinstance(termin, date), f"{plik}: {wyjatek.get('id')} bez terminu"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
