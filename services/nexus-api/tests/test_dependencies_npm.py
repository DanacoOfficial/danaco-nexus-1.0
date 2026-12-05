# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Zależności npm: wersje z poprawkami podatności i skan osv-scanner wszystkich blokad."""

from __future__ import annotations

import json
import re
import tomllib
from datetime import date

from product_root import product_root

KORZEN = product_root()
#: Najniższe wersje bez opublikowanych podatności (GHSA-p98j-92pf-mc4p, GHSA-gfhx-hw2g-v5hg).
MINIMALNE = {"dompurify": (3, 4, 16), "serialize-javascript": (7, 1, 2)}


def _wersja(tekst: str) -> tuple[int, ...]:
    return tuple(int(czesc) for czesc in re.findall(r"\d+", tekst)[:3])


def test_blokady_npm_nie_maja_wersji_z_podatnosciami() -> None:
    za_stare = []
    for blokada in sorted(KORZEN.glob("*/package-lock.json")):
        pakiety = json.loads(blokada.read_text(encoding="utf-8"))["packages"]
        for sciezka, opis in pakiety.items():
            nazwa = sciezka.rpartition("node_modules/")[2]
            if nazwa in MINIMALNE and _wersja(opis["version"]) < MINIMALNE[nazwa]:
                za_stare.append(f"{blokada.relative_to(KORZEN)}: {sciezka} {opis['version']}")
    assert za_stare == []


def test_skan_podatnosci_obejmuje_wszystkie_blokady() -> None:
    haki = (KORZEN / "tools" / "nexus" / "release-checks" / "aplikacja.sh").read_text(encoding="utf-8")
    blokady = [str(p.relative_to(KORZEN)) for p in sorted(KORZEN.glob("*/package-lock.json"))]
    for blokada in ["backend/uv.lock", *blokady]:
        assert blokada in haki, f"aplikacja.sh: {blokada}"


def test_wyjatki_osv_maja_termin_i_powod() -> None:
    for plik in KORZEN.glob("*/osv-scanner.toml"):
        for wyjatek in tomllib.loads(plik.read_text(encoding="utf-8")).get("IgnoredVulns", []):
            assert wyjatek.get("reason"), f"{plik}: {wyjatek.get('id')}"
            termin = wyjatek.get("ignoreUntil")
            assert isinstance(termin, date), f"{plik}: {wyjatek.get('id')} bez terminu"
