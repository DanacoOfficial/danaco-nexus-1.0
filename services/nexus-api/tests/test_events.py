# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_events.py
# Responsibility:   Implements test_events.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Szyna powiadomień zadań: powrót do Redisa po jego przerwie."""

from __future__ import annotations

from typing import Any

import pytest

from nexus import events


class PubSub:
    def __init__(self, klient: Klient) -> None:
        self.klient = klient
        self.zamkniete = False

    async def subscribe(self, name: str) -> None:
        if self.klient.awarie:
            self.klient.awarie -= 1
            raise ConnectionError("redis niedostępny")
        self.klient.subskrypcje.append(name)

    async def get_message(self, **_kwargs: Any) -> None:
        if self.klient.zerwij:
            self.klient.zerwij = False
            raise ConnectionError("zerwane połączenie")

    async def unsubscribe(self) -> None:
        return None

    async def aclose(self) -> None:
        self.zamkniete = True


class Klient:
    def __init__(self, awarie: int) -> None:
        self.awarie = awarie
        self.zerwij = False
        self.subskrypcje: list[str] = []
        self.pubsuby: list[PubSub] = []

    def pubsub(self) -> PubSub:
        nowa = PubSub(self)
        self.pubsuby.append(nowa)
        return nowa


async def test_strumien_wraca_do_redisa_po_przerwie(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(events, "FALLBACK_POLL_SECONDS", 0)
    monkeypatch.setattr(events, "RETRY_AFTER_ERROR_SECONDS", 0)
    bus = events.EventBus("redis://atrapa")
    klient = Klient(awarie=1)
    monkeypatch.setattr(bus, "_client", klient)
    async with bus.listener("kanal") as wait:
        # Pierwsza subskrypcja się nie udała: jej obiekt jest zamknięty, a następne czekanie łączy od nowa.
        assert klient.subskrypcje == [] and klient.pubsuby[0].zamkniete
        await wait(0)
        assert klient.subskrypcje == ["kanal"]
        klient.zerwij = True
        await wait(0)
        assert klient.pubsuby[1].zamkniete
        await wait(0)
        assert klient.subskrypcje == ["kanal", "kanal"]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
