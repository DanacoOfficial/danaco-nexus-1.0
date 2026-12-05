# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_plan_owner.py
# Responsibility:   Implements test_plan_owner.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Plan właściciela: bez limitów, ale poza cennikiem, Stripe i zakupem."""

from __future__ import annotations

from nexus_home.payments.configuration import UstawieniaPlatnosci
from nexus_home.payments.model import STATUS_AKTYWNA
from nexus_home.payments.permissions import limity_planu
from nexus_home.payments.plans import KATALOG, PLAN_BEZ_LIMITU, do_kupienia, pozycja_katalogu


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

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
