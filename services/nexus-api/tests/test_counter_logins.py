# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_counter_logins.py
# Responsibility:   Implements test_counter_logins.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Licznik nieudanych prób logowania nie zostawia w pamięci wpisów, które niczego nie blokują."""

from __future__ import annotations

from nexus.api.auth import LoginThrottle


def test_licznik_nie_zaklada_wpisu_przy_sprawdzeniu_i_zapomina_wygasle() -> None:
    teraz = [1000.0]
    licznik = LoginThrottle(3, window_seconds=60, zegar=lambda: teraz[0])

    assert licznik.blocked("203.0.113.1") is False
    assert len(licznik) == 0, "samo sprawdzenie adresu nie może zostawiać wpisu w pamięci"

    for _ in range(3):
        licznik.failure("203.0.113.2")
    assert licznik.blocked("203.0.113.2") is True
    assert len(licznik) == 1

    teraz[0] += 61
    licznik.failure("203.0.113.3")
    assert licznik.blocked("203.0.113.2") is False
    assert len(licznik) == 1, "wpis adresu, którego próby wygasły, ma zniknąć przy przeglądzie"

    licznik.success("203.0.113.3")
    assert len(licznik) == 0


def test_licznik_pamieta_najwyzej_tyle_prob_ile_wynosi_limit() -> None:
    licznik = LoginThrottle(2, window_seconds=60, zegar=lambda: 1000.0)
    for _ in range(50):
        licznik.failure("203.0.113.4")

    assert licznik.blocked("203.0.113.4") is True
    assert len(licznik._failures["203.0.113.4"]) == 2

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
