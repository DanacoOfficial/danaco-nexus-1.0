# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_scope_tools_key.py
# Responsibility:   Implements test_scope_tools_key.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Narzędzia agenta są ograniczone do zakresów klucza urządzenia, którym zlecono przebieg."""

from __future__ import annotations

import pytest

from nexus.api import scopes as zakresy
from nexus.api.conversations import _zawez_zakresy
from nexus.tools import registry


@pytest.mark.parametrize(
    ("narzedzie", "zakres"),
    [
        ("pc_powershell", "pulpit"),
        ("mail_send", "poczta"),
        ("calendar_delete", "kalendarz"),
        ("site_publish", "strony"),
        ("cloud_save", "chmura"),
        ("scholar_search", "badania"),
        ("srodowisko", "kod"),
        ("ocr_documents", "czat"),
        ("run_program", "czat"),
    ],
)
def test_narzedzie_ma_zakres_klucza(narzedzie: str, zakres: str) -> None:
    assert zakresy.zakres_narzedzia(narzedzie) == zakres


def test_klucz_rozszerzenia_nie_dostaje_poczty_ani_przekaznika_komputera() -> None:
    zakresy_klucza = zakresy.zapisz(zakresy.zakresy_rodzaju("rozszerzenie"))
    assert zakresy.narzedzie_dozwolone("ocr_documents", zakresy_klucza)
    assert not zakresy.narzedzie_dozwolone("mail_send", zakresy_klucza)
    assert not zakresy.narzedzie_dozwolone("pc_powershell", zakresy_klucza)
    assert not zakresy.narzedzie_dozwolone("site_publish", zakresy_klucza)


def test_bez_klucza_narzedzia_nie_sa_ograniczone() -> None:
    assert zakresy.narzedzie_dozwolone("pc_powershell", "")


def test_kazde_narzedzie_agenta_ma_zakres_z_wykazu() -> None:
    znane = {zakres for zakresy_rodzaju in zakresy.ZAKRESY_RODZAJU.values() for zakres in zakresy_rodzaju}
    znane |= {"pulpit", "kod", "chmura"}
    for nazwa in registry.agent_names():
        assert zakresy.zakres_narzedzia(nazwa) in znane, nazwa


def test_dolaczenie_wiadomosci_zaweza_zakresy_zadania() -> None:
    assert _zawez_zakresy(None, "czat rozszerzenie") == "czat rozszerzenie"
    assert _zawez_zakresy("czat rozszerzenie", None) == "czat rozszerzenie"
    assert _zawez_zakresy("czat pliki poczta", "czat rozszerzenie") == "czat"
    assert _zawez_zakresy("pulpit", "poczta") == "-"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
