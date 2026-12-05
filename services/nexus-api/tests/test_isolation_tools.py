# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_isolation_tools.py
# Responsibility:   Implements test_isolation_tools.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Izolacja narzędzi agenta domyślnie włączona: ustawienie, odmowa bez bwrap,
kontrola.

Testy nie uruchamiają bwrap: ``agent.piaskownica.dostepna`` jest podstawiane.
"""

from __future__ import annotations

from pathlib import Path

import pytest
from conftest import ToolHarness

from nexus.agent import sandbox as piaskownica
from nexus.checks import isolation_tools as izolacja_narzedzi
from nexus.config import Settings
from nexus.tools.base import ToolError


def test_izolacja_jest_domyslnie_wlaczona() -> None:
    assert Settings.model_fields["narzedzia_izolacja"].default == "wlaczona"


def test_bez_bwrap_narzedzie_odmawia_zamiast_cicho_wylaczyc_izolacje(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    kontekst = ToolHarness(tmp_path).context()
    kontekst.settings.narzedzia_izolacja = "wlaczona"
    monkeypatch.setattr(piaskownica, "dostepna", lambda: False)

    with pytest.raises(ToolError) as blad:
        kontekst._ogranicz("/usr/bin/true", [], 10, None, None)

    komunikat = str(blad.value)
    assert "nie zostało uruchomione" in komunikat and "bwrap" in komunikat and "nexus-cli doctor" in komunikat


def test_kontrola_bez_bwrap_przy_wlaczonej_izolacji_to_blad(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(piaskownica, "dostepna", lambda: False)
    wynik = izolacja_narzedzi.sprawdz(Settings(narzedzia_izolacja="wlaczona"))
    assert not wynik.ok and "odmawiają pracy" in wynik.detail


def test_kontrola_z_dzialajacym_bwrap_jest_czysta(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(piaskownica, "dostepna", lambda: True)
    monkeypatch.setattr(piaskownica, "znajdz_bwrap", lambda: "/usr/bin/bwrap")
    wynik = izolacja_narzedzi.sprawdz(Settings(narzedzia_izolacja="wlaczona"))
    assert wynik.ok and not wynik.ostrzezenie and "/usr/bin/bwrap" in wynik.detail


def test_wylaczona_izolacja_to_ostrzezenie_bez_uruchamiania_bwrap(monkeypatch: pytest.MonkeyPatch) -> None:
    def nie_wolac() -> bool:
        raise AssertionError("bwrap nie powinien być uruchamiany przy wyłączonej izolacji")

    monkeypatch.setattr(piaskownica, "dostepna", nie_wolac)
    wynik = izolacja_narzedzi.sprawdz(Settings(narzedzia_izolacja="wylaczona"))
    assert wynik.ok and wynik.ostrzezenie

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
