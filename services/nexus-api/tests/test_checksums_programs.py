# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_checksums_programs.py
# Responsibility:   Implements test_checksums_programs.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Sumy programów agenta w rejestrze katalogu: kontrola doctor."""

from __future__ import annotations

import json
from pathlib import Path

from nexus.checks import CIEZKA, odkryj
from nexus.checks import checksums_programs as sumy_programow
from nexus.config import Settings


def _katalog(tmp_path: Path) -> tuple[Path, Path, Path]:
    """Rejestr z dwoma programami: plik wykonywalny i katalog (jak SDK)."""
    program = tmp_path / "bin" / "narzedzie"
    program.parent.mkdir()
    program.write_text("#!/bin/sh\necho 1\n", encoding="utf-8")
    program.chmod(0o755)
    sdk = tmp_path / "sdk"
    (sdk / "lib").mkdir(parents=True)
    (sdk / "lib" / "a.so").write_bytes(b"\x7fELF")
    rejestr = tmp_path / "rejestr"
    rejestr.mkdir()
    wpis = {"polecenie": "narzedzie", "sciezka": str(program), "proba": "narzedzie", "kategoria": "kod",
            "do_czego": "próba", "kiedy_uzywac": "próba"}
    sdk_wpis = {**wpis, "polecenie": "sdk", "sciezka": str(sdk)}
    dzial = {"dzial": "kod", "narzedzia": [wpis, sdk_wpis]}
    (rejestr / "code.json").write_text(json.dumps(dzial), encoding="utf-8")
    return rejestr, program, sdk


def _zapisz_sumy(rejestr: Path) -> None:
    """Dopisuje sumę SHA-256 do każdego wpisu rejestru: plik ma sumę zawartości, katalog — wartość próbną."""
    plik = rejestr / "code.json"
    dzial = json.loads(plik.read_text(encoding="utf-8"))
    for wpis in dzial["narzedzia"]:
        sciezka = Path(wpis["sciezka"])
        wpis["sha256"] = "0" * 64 if sciezka.is_dir() else sumy_programow.suma_pliku(sciezka)
    plik.write_text(json.dumps(dzial), encoding="utf-8")


def _server_layout(rejestr: Path) -> Path:
    """Kopia rejestru z fixture w układzie plików serwera (``catalog/registry``: ``tools``, ``command``,
    ``path``, ``category``) — tak czyta go Nexus."""
    kopia = rejestr.parent / "registry"
    kopia.mkdir(exist_ok=True)
    pola = {"polecenie": "command", "sciezka": "path", "kategoria": "category"}
    for plik in rejestr.glob("*.json"):
        dane = json.loads(plik.read_text(encoding="utf-8"))
        wpisy = [
            {pola.get(klucz, klucz): wartosc for klucz, wartosc in wpis.items()} for wpis in dane["narzedzia"]
        ]
        tresc = json.dumps({"category": dane["dzial"], "tools": wpisy})
        (kopia / plik.name).write_text(tresc, encoding="utf-8")
    return kopia


def test_kontrola_doctor_wykrywa_zmiane_pliku(tmp_path: Path) -> None:
    rejestr, program, _ = _katalog(tmp_path)
    przed = sumy_programow.sprawdz(Settings(), rejestr=_server_layout(rejestr))
    assert przed.ok and przed.ostrzezenie and "z sumą 0 z 2" in przed.detail

    _zapisz_sumy(rejestr)
    zgodne = sumy_programow.sprawdz(Settings(), rejestr=_server_layout(rejestr))
    assert zgodne.ok and not zgodne.ostrzezenie and "katalogi: 1" in zgodne.detail

    program.write_text("#!/bin/sh\necho podmieniony\n", encoding="utf-8")
    po = sumy_programow.sprawdz(Settings(), rejestr=_server_layout(rejestr))
    assert not po.ok and "narzedzie" in po.detail


def test_w_rejestrze_kontroli_jako_ciezka() -> None:
    """Liczy sumy ponad tysiąca plików — nie w kontroli cyklicznej co kilka minut."""
    kontrole, bledy = odkryj()
    assert not bledy
    [pozycja] = [k for k in kontrole if k.zrodlo == "nexus.checks.checksums_programs"]
    assert pozycja.rodzaj == CIEZKA

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
