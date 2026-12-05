# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_events_sse.py
# Responsibility:   Implements test_events_sse.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Schemat zdarzeń SSE jako jedno źródło: pliki są aktualne, a serwer wysyła tylko typy ze schematu."""

from __future__ import annotations

import json
import re
import subprocess
import sys

import pytest
from product_root import product_root

from nexus.api import runs
from nexus.events_sse import (
    TYPY_ZDARZEN,
    ZDARZENIA_KLUCZOWE,
    ZDARZENIA_KONCOWE,
    sprawdz_typ_zdarzenia,
)

KORZEN = product_root()
GENERATOR = KORZEN / "narzedzia" / "events-sse" / "generate.py"
SCHEMAT = KORZEN / "narzedzia" / "events-sse" / "events-sse.json"
KOD = KORZEN / "backend" / "nexus"


def test_wygenerowane_pliki_odpowiadaja_schematowi() -> None:
    wynik = subprocess.run(
        [sys.executable, "-I", str(GENERATOR), "--sprawdz"], capture_output=True, text=True, check=False
    )
    assert wynik.returncode == 0, wynik.stderr


def test_typy_w_pliku_pythona_to_typy_schematu() -> None:
    schemat = json.loads(SCHEMAT.read_text(encoding="utf-8"))
    assert list(TYPY_ZDARZEN) == [zdarzenie["typ"] for zdarzenie in schemat["zdarzenia"]]
    assert ZDARZENIA_KONCOWE == {z["typ"] for z in schemat["zdarzenia"] if z.get("koncowe")}
    assert list(ZDARZENIA_KLUCZOWE) == schemat["kluczowe"]


def test_strumien_konczy_sie_na_zdarzeniach_koncowych_ze_schematu() -> None:
    assert runs.FINAL_EVENTS == ZDARZENIA_KONCOWE == {"run.completed", "run.failed", "run.cancelled"}


def test_typ_spoza_schematu_jest_odrzucany() -> None:
    sprawdz_typ_zdarzenia("tool.finished")
    with pytest.raises(ValueError, match="schemacie"):
        sprawdz_typ_zdarzenia("run.restarted")


WZORCE_EMISJI = (
    re.compile(r"\.emit\(\s*(?:state\.run_id|run_id),\s*\"([a-z.]+)\""),
    re.compile(r"\.emit\(\s*\"([a-z.]+)\""),
    re.compile(r"zglos\(\s*\"([a-z.]+)\""),
    re.compile(r"_Buffer\(\"([a-z.]+)\"\)"),
)


def test_kod_serwera_wysyla_wylacznie_zdarzenia_ze_schematu() -> None:
    znalezione: set[str] = set()
    for plik in (KOD / "agent" / "runner.py", KOD / "mcp_server.py", KOD / "tools" / "selection.py"):
        tresc = plik.read_text(encoding="utf-8")
        for wzorzec in WZORCE_EMISJI:
            znalezione.update(wzorzec.findall(tresc))
    assert {"run.started", "tool.finished", "text.delta", "zaznaczenie", "dopisek.odebrany"} <= znalezione
    assert znalezione <= set(TYPY_ZDARZEN), znalezione - set(TYPY_ZDARZEN)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
