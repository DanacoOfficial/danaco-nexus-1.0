# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_limit_tasks_message.py
# Responsibility:   Implements test_limit_tasks_message.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Komunikat odmowy przy pełnym limicie zadań naraz.

Komunikat mówi, ile zadań trwa, gdzie je zobaczyć, i odsyła do wyższego planu tylko wtedy,
gdy wyższy plan daje więcej zadań naraz: w katalogu Nexus Home Professional i Ultra AI mają ten sam limit.
"""

from __future__ import annotations

from fastapi.testclient import TestClient
from home_mock import PLANY, AtrapaHome
from session_help import zaloguj
from test_api import HEADERS, client, przygotuj_baze, settings  # noqa: F401

from nexus.api.conversations import komunikat_limitu_zadan
from nexus.payments.permissions import Limity, jest_plan_z_wiekszym_limitem_zadan


def _limity(plan: str, nazwa: str, zadania: int, probny: bool = False) -> Limity:
    return Limity(
        plan=plan,
        nazwa_planu=nazwa,
        status="aktywna",
        zadania_rownolegle=zadania,
        plik_mb=2048,
        automatyzacje=0,
        konta=1,
        probny=probny,
    )


def test_komunikat_podaje_liczbe_zadan_w_toku_i_panel() -> None:
    limity = _limity("premium", "Personal Premium", 4)

    tekst = komunikat_limitu_zadan(4, limity, w_grupie=False, wyzszy_plan=True)

    assert "Plan Personal Premium pozwala na 4 zadania naraz" in tekst
    assert "w toku jest już 4" in tekst
    assert "panelu „Zadania w toku”" in tekst
    assert tekst.endswith("(lista jest w panelu „Zadania w toku”), albo przejdź na wyższy plan.")


def test_wyzszy_plan_tylko_gdy_daje_wiecej_zadan_naraz() -> None:
    assert jest_plan_z_wiekszym_limitem_zadan(_limity("premium", "Personal Premium", 4)) is True
    assert jest_plan_z_wiekszym_limitem_zadan(_limity("professional", "Professional", 8)) is False
    assert jest_plan_z_wiekszym_limitem_zadan(_limity("ultra", "Ultra AI", 8)) is False
    assert jest_plan_z_wiekszym_limitem_zadan(_limity("bez_limitu", "Właściciel", 1000)) is False
    # Okres próbny (także planu Pro) ma węższy zakres — pełny plan daje więcej.
    assert jest_plan_z_wiekszym_limitem_zadan(_limity("professional", "Professional", 4, probny=True)) is True


def test_komunikat_bez_wyzszego_planu_nie_odsyla_do_niego() -> None:
    limity = _limity("ultra", "Ultra AI", 8)

    tekst = komunikat_limitu_zadan(8, limity, w_grupie=True, wyzszy_plan=False)

    assert "wyższy plan" not in tekst
    assert "8 zadań naraz w całej grupie" in tekst
    assert tekst.endswith("„Zadania w toku”.")


def test_api_odmawia_z_komunikatem_o_liczbie_zadan(
    client: TestClient,  # noqa: F811
    settings,  # noqa: ANN001, F811
    home: AtrapaHome,
) -> None:
    przygotuj_baze(settings)
    zaloguj(client, home.plan(None, "premium", "aktywna").sub)
    limit = PLANY["premium"][1]["zadania_rownolegle"]
    for numer in range(limit):
        rozmowa = client.post("/api/conversations", json={}, headers=HEADERS).json()
        wyslana = client.post(
            f"/api/conversations/{rozmowa['id']}/messages", json={"text": f"Zadanie {numer}"}, headers=HEADERS
        )
        assert wyslana.status_code == 202, wyslana.text

    rozmowa = client.post("/api/conversations", json={}, headers=HEADERS).json()
    odmowa = client.post(
        f"/api/conversations/{rozmowa['id']}/messages", json={"text": "Jeszcze jedno"}, headers=HEADERS
    )

    assert odmowa.status_code == 409
    szczegol = odmowa.json()["detail"]
    assert f"w toku jest już {limit}" in szczegol
    assert "Zadania w toku" in szczegol
    assert szczegol.endswith("albo przejdź na wyższy plan.")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
