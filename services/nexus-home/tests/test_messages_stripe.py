# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_messages_stripe.py
# Responsibility:   Implements test_messages_stripe.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Błędy Stripe w komunikatach dla klienta: bez treści wyjątku, klucza i komunikatów dla programisty."""

from __future__ import annotations

import asyncio

import httpx
import pytest

from nexus_home.payments.client import KOMUNIKAT_BRAK_POLACZENIA, BladStripe, KlientHttpStripe
from nexus_home.payments.configuration import UstawieniaPlatnosci

#: Fragmenty, które nie mogą trafić do klienta w komunikacie o błędzie.
ZAKAZANE_W_KOMUNIKACIE = ("all connection attempts failed", "traceback", "sk_test", "stripe", "api key")


def _czysty(komunikat: str) -> None:
    niski = komunikat.lower()
    for fragment in ZAKAZANE_W_KOMUNIKACIE:
        assert fragment not in niski, f"komunikat dla klienta zawiera „{fragment}”: {komunikat}"


def _blad_stripe(obsluga: httpx.MockTransport) -> BladStripe:
    klient = KlientHttpStripe(UstawieniaPlatnosci(stripe_klucz="sk_test_123"), transport=obsluga)

    async def przebieg() -> None:
        try:
            await klient.pobierz_sesje_checkout("cs_1")
        finally:
            await klient.zamknij()

    with pytest.raises(BladStripe) as blad:
        asyncio.run(przebieg())
    return blad.value


def test_brak_polaczenia_nie_pokazuje_tresci_wyjatku() -> None:
    def rozlaczony(_zadanie: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("All connection attempts failed")

    blad = _blad_stripe(httpx.MockTransport(rozlaczony))

    _czysty(str(blad))
    assert str(blad) == KOMUNIKAT_BRAK_POLACZENIA


def test_komunikat_dla_programisty_nie_trafia_do_klienta() -> None:
    def odpowiedz(_zadanie: httpx.Request) -> httpx.Response:
        return httpx.Response(
            401,
            json={
                "error": {
                    "type": "invalid_request_error",
                    "message": "Invalid API Key provided: sk_test_***123",
                }
            },
        )

    blad = _blad_stripe(httpx.MockTransport(odpowiedz))

    _czysty(str(blad))
    assert blad.status == 400


def test_blad_serwera_dostawcy_to_komunikat_ogolny() -> None:
    def odpowiedz(_zadanie: httpx.Request) -> httpx.Response:
        return httpx.Response(503, json={"error": {"message": "Stripe is down: upstream connect error"}})

    blad = _blad_stripe(httpx.MockTransport(odpowiedz))

    _czysty(str(blad))
    assert blad.status == 502


def test_odmowa_karty_zachowuje_tekst_dla_platnika() -> None:
    def odpowiedz(_zadanie: httpx.Request) -> httpx.Response:
        return httpx.Response(
            402, json={"error": {"type": "card_error", "message": "Twoja karta została odrzucona."}}
        )

    blad = _blad_stripe(httpx.MockTransport(odpowiedz))

    assert str(blad) == "Twoja karta została odrzucona."

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
