# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_tools_limits.py
# Responsibility:   Implements test_tools_limits.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Limity zasobów i izolacja plikowa programów uruchamianych przez narzędzia (kryterium 6.5).

Testy sprawdzają złożone polecenie (``prlimit``, ``bwrap``), nie uruchamiają programów.
"""

from __future__ import annotations

from pathlib import Path

import pytest
from conftest import ToolHarness

from nexus.agent import sandbox as piaskownica
from nexus.tools.base import ToolContext, ToolError, _sciezka_z_argumentu


@pytest.fixture
def kontekst(tmp_path: Path) -> ToolContext:
    return ToolHarness(tmp_path).context()


def test_limity_prlimit_obejmuja_czas_procesora_plik_i_deskryptory(kontekst: ToolContext) -> None:
    polecenie, _ = kontekst._ogranicz("/usr/bin/true", ["--x"], 100, None, None)
    assert polecenie[0] == piaskownica.PRLIMIT
    assert "--core=0:0" in polecenie
    assert f"--cpu={100 * kontekst.settings.narzedzia_cpu_mnoznik}" in polecenie
    assert f"--fsize={kontekst.settings.narzedzia_limit_pliku_mb * 1024 * 1024}" in polecenie
    assert f"--nofile={kontekst.settings.narzedzia_limit_plikow}" in polecenie
    assert not any(czesc.startswith("--as=") for czesc in polecenie), "pamięć wirtualna domyślnie bez limitu"
    assert polecenie[-2:] == ["/usr/bin/true", "--x"]
    assert polecenie[polecenie.index("--") + 1] == "/usr/bin/true"


def test_limit_pamieci_dodaje_przestrzen_adresowa(kontekst: ToolContext) -> None:
    kontekst.settings.narzedzia_limit_pamieci_mb = 2048
    polecenie, _ = kontekst._ogranicz("/usr/bin/true", [], 10, None, None)
    assert f"--as={2048 * 1024 * 1024}" in polecenie


def test_brak_programu_zostaje_dla_popen(kontekst: ToolContext) -> None:
    polecenie, _ = kontekst._ogranicz("nie-ma-takiego-programu", ["a"], 10, None, None)
    assert polecenie == ["nie-ma-takiego-programu", "a"]


def test_izolacja_wlaczona_zamyka_program_w_bwrap(
    kontekst: ToolContext, monkeypatch: pytest.MonkeyPatch
) -> None:
    plik = kontekst.work_dir.parent / "wejscie-obce.png"
    plik.write_bytes(b"x")
    kontekst.settings.narzedzia_izolacja = "wlaczona"
    monkeypatch.setattr(piaskownica, "dostepna", lambda: True)
    monkeypatch.setattr(piaskownica, "znajdz_bwrap", lambda: "/usr/bin/bwrap")
    polecenie, srodowisko = kontekst._ogranicz("/usr/bin/true", [str(plik), f"--in={plik}"], 10, None, None)
    assert polecenie[0] == "/usr/bin/bwrap"
    assert "--unshare-all" in polecenie and "--share-net" not in polecenie
    assert srodowisko == piaskownica.srodowisko_bwrap()
    montowania = [
        (polecenie[i + 1], polecenie[i + 2]) for i, czesc in enumerate(polecenie) if czesc == "--ro-bind"
    ]
    assert (str(plik.resolve()), str(plik)) in montowania
    assert any(
        czesc == "--bind" and polecenie[i + 1] == str(kontekst.work_dir.resolve())
        for i, czesc in enumerate(polecenie)
    )


def test_izolacja_bez_bwrap_konczy_sie_bledem(kontekst: ToolContext, monkeypatch: pytest.MonkeyPatch) -> None:
    kontekst.settings.narzedzia_izolacja = "wlaczona"
    monkeypatch.setattr(piaskownica, "dostepna", lambda: False)
    with pytest.raises(ToolError, match="bwrap"):
        kontekst._ogranicz("/usr/bin/true", [], 10, None, None)


def test_polecenie_juz_w_bwrap_nie_jest_owijane_drugi_raz(kontekst: ToolContext) -> None:
    kontekst.settings.narzedzia_izolacja = "wlaczona"
    polecenie, _ = kontekst._ogranicz(
        "/usr/bin/bwrap", ["--unshare-all", "--", "/usr/bin/true"], 10, None, None
    )
    assert polecenie.count("/usr/bin/bwrap") == 1


def test_sciezka_z_argumentu_rozpoznaje_opcje_z_znakiem_rownosci(tmp_path: Path) -> None:
    plik = tmp_path / "a.txt"
    plik.write_text("a", encoding="utf-8")
    assert _sciezka_z_argumentu(str(plik)) == plik
    assert _sciezka_z_argumentu(f"--input={plik}") == plik
    assert _sciezka_z_argumentu("względna/ścieżka") is None
    assert _sciezka_z_argumentu(str(tmp_path / "brak")) is None

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
