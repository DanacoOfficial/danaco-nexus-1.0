# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Plan właściciela: bez limitów, ale poza cennikiem, Stripe i zakupem."""

from __future__ import annotations

from nexus_home.platnosci.konfiguracja import UstawieniaPlatnosci
from nexus_home.platnosci.model import STATUS_AKTYWNA
from nexus_home.platnosci.plany import KATALOG, PLAN_BEZ_LIMITU, do_kupienia, pozycja_katalogu
from nexus_home.platnosci.uprawnienia import limity_planu


def test_plan_wlasciciela_rozpoznawany_przy_limitach() -> None:
    assert pozycja_katalogu("bez_limitu") is PLAN_BEZ_LIMITU
    limity = limity_planu("bez_limitu", STATUS_AKTYWNA)
    assert limity.zadania_rownolegle >= 1_000
    assert limity.przestrzen_mb >= 10_000_000


def test_plan_wlasciciela_nie_jest_w_cenniku_ani_do_kupienia() -> None:
    assert PLAN_BEZ_LIMITU not in KATALOG, "cennik i plany w bazie powstają z KATALOG"
    ustawienia = UstawieniaPlatnosci()
    for okres in ("miesiac", "rok"):
        assert do_kupienia(PLAN_BEZ_LIMITU, okres, ustawienia) is False
