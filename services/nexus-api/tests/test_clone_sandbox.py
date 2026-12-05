# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_clone_sandbox.py
# Responsibility:   Implements test_clone_sandbox.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Klon repozytorium modułu Kod idzie przez piaskownicę: czyste środowisko, sieć przez proxy."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from session_help import zaloguj_administratora
from test_api import HEADERS, client, przygotuj_baze, settings  # noqa: F401

from nexus.api.modules import code as kod
from nexus.config import Settings

#: Atrapa ``bwrap``: zapisuje argumenty i środowisko, a zamiast klonu zakłada ``.git`` w katalogu
#: roboczym — sieć i prawdziwy git nie są potrzebne.
ATRAPA_BWRAP = """#!/usr/bin/env python3
import json, os, pathlib, sys
pathlib.Path(__file__).with_name("wywolanie.json").write_text(
    json.dumps({"argumenty": sys.argv[1:], "srodowisko": dict(os.environ), "katalog": os.getcwd()})
)
pathlib.Path(".git").mkdir()
pathlib.Path("README.md").write_text("# sklonowane\\n")
"""


def test_klon_repozytorium_w_piaskownicy(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    zapis = tmp_path / "wywolanie.json"
    atrapa = tmp_path / "bwrap"
    atrapa.write_text(ATRAPA_BWRAP, encoding="utf-8")
    atrapa.chmod(0o755)
    monkeypatch.setattr(kod, "piaskownica_wlaczona", lambda _ustawienia: True)
    monkeypatch.setattr(kod, "siec_hosta", lambda _ustawienia: False)
    monkeypatch.setattr(kod, "znajdz_bwrap", lambda: str(atrapa))
    # Zmienne procesu API, których klon nie może zobaczyć: adres bazy i ścieżki sekretów.
    monkeypatch.setenv("DANACO_NEXUS_1_PAYMENTS_STRIPE_KEY", "sk_test_tajny")
    przygotuj_baze(settings)
    zaloguj_administratora(client)

    odpowiedz = client.post(
        "/api/kod/projekty", json={"repo_url": "https://example.com/zespol/biblioteka.git"}, headers=HEADERS
    )

    assert odpowiedz.status_code == 201, odpowiedz.text
    assert odpowiedz.json()["name"] == "biblioteka" and odpowiedz.json()["git"] is True
    wywolanie = json.loads(zapis.read_text(encoding="utf-8"))
    argumenty = wywolanie["argumenty"]
    # Polecenie idzie przez bwrap (z limitami zasobów): git clone do bieżącego katalogu projektu.
    git = argumenty[argumenty.index("git") :]
    assert "clone" in git and git[-2:] == ["https://example.com/zespol/biblioteka.git", "."]
    assert Path(wywolanie["katalog"]).name == "biblioteka"
    # Środowisko: bez zmiennych NEXUS_* i sekretów, z proxy sieci dla gita.
    srodowisko = wywolanie["srodowisko"]
    assert not [nazwa for nazwa in srodowisko if nazwa.startswith("NEXUS_")]
    assert "sk_test_tajny" not in json.dumps(wywolanie)
    assert srodowisko["GIT_TERMINAL_PROMPT"] == "0"
    assert "HTTPS_PROXY" in argumenty and "http://127.0.0.1:3128" in argumenty

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
