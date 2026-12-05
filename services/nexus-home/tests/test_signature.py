# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_signature.py
# Responsibility:   Implements test_signature.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Podpis webhooka Stripe: kilka podpisów v1, okno czasu i nagłówki zniekształcone."""

from __future__ import annotations

import hashlib
import hmac

import pytest

from nexus_home.payments.signature import BladPodpisu, zweryfikuj_podpis

SEKRET = "whsec_testowy"
LADUNEK = b'{"id": "evt_1"}'
TERAZ = 1_800_000_000


def podpis(znacznik: int, sekret: str = SEKRET) -> str:
    return hmac.new(sekret.encode(), f"{znacznik}.".encode() + LADUNEK, hashlib.sha256).hexdigest()


def test_przyjmuje_poprawny_podpis_wsrod_kilku() -> None:
    naglowek = f"t={TERAZ},v1={podpis(TERAZ, 'whsec_stary')},v1={podpis(TERAZ)}"
    zweryfikuj_podpis(LADUNEK, naglowek, SEKRET, teraz=TERAZ)


@pytest.mark.parametrize("przesuniecie", [-301, 301])
def test_odrzuca_znacznik_poza_oknem(przesuniecie: int) -> None:
    znacznik = TERAZ + przesuniecie
    with pytest.raises(BladPodpisu):
        zweryfikuj_podpis(LADUNEK, f"t={znacznik},v1={podpis(znacznik)}", SEKRET, teraz=TERAZ)


@pytest.mark.parametrize(
    "naglowek",
    [
        "t=²,v1=abc",
        f"t={TERAZ},v1=zażółć",
        f"t={TERAZ}",
        "v1=abc",
        "bez-struktury",
    ],
)
def test_znieksztalcony_naglowek_daje_blad_podpisu(naglowek: str) -> None:
    with pytest.raises(BladPodpisu):
        zweryfikuj_podpis(LADUNEK, naglowek, SEKRET, teraz=TERAZ)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
