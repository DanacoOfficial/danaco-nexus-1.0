# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/observability.py
# Responsibility:   Implements observability.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Obserwowalność żądań API: identyfikator żądania w dzienniku, metryki HTTP i span żądania.

Identyfikator żądania przychodzi od serwera Caddy w ``X-Request-ID`` (jeśli ma bezpieczną postać), a bez
niego powstaje tutaj; wraca w odpowiedzi i trafia do każdego wpisu dziennika żądania. Kontekst
``run_id`` i ``conversation_id`` dopisuje zależność ``kontekst_ze_sciezki`` po dopasowaniu trasy.
"""

from __future__ import annotations

import re
import time
import uuid

from starlette.datastructures import MutableHeaders
from starlette.requests import HTTPConnection
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from nexus import metrics as metryki
from nexus import slady
from nexus.logging_setup import cofnij_kontekst, ustaw_kontekst

NAGLOWEK = "X-Request-ID"
BEZPIECZNY_IDENTYFIKATOR = re.compile(r"[A-Za-z0-9._-]{8,64}")
#: Sondy i punkty techniczne nie dostają spanów ani wpisów w metrykach tras.
POMIJANE_SCIEZKI = frozenset({"/api/health", "/api/ready"})


def _trasa(scope: Scope) -> str:
    """Wzorzec dopasowanej trasy (``/api/runs/{run_id}``); adres surowy rozsadziłby liczbę etykiet metryk."""
    return str(getattr(scope.get("route"), "path", "nieznana"))


class Obserwowalnosc:
    """Middleware ASGI (bez ``BaseHTTPMiddleware``, który buforowałby strumienie SSE)."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        nadany = MutableHeaders(scope=scope).get(NAGLOWEK, "")
        identyfikator = nadany if BEZPIECZNY_IDENTYFIKATOR.fullmatch(nadany) else uuid.uuid4().hex
        token = ustaw_kontekst(request_id=identyfikator)
        kod = 500

        async def wyslij(wiadomosc: Message) -> None:
            nonlocal kod
            if wiadomosc["type"] == "http.response.start":
                kod = int(wiadomosc["status"])
                MutableHeaders(scope=wiadomosc)[NAGLOWEK] = identyfikator
            await send(wiadomosc)

        poczatek = time.monotonic()
        try:
            if scope["path"].startswith("/api/") and scope["path"] not in POMIJANE_SCIEZKI:
                with slady.span(
                    scope["method"],
                    atrybuty={"http.request.method": scope["method"], "nexus.request_id": identyfikator},
                ) as span:
                    await self.app(scope, receive, wyslij)
                    span.update_name(f"{scope['method']} {_trasa(scope)}")
                    span.set_attribute("http.response.status_code", kod)
            else:
                await self.app(scope, receive, wyslij)
        finally:
            if scope["path"] not in POMIJANE_SCIEZKI:
                trasa = _trasa(scope)
                metryki.ZADANIA_HTTP.labels(metoda=scope["method"], trasa=trasa, kod=str(kod)).inc()
                metryki.CZAS_HTTP.labels(metoda=scope["method"], trasa=trasa).observe(
                    time.monotonic() - poczatek
                )
            cofnij_kontekst(token)


async def kontekst_ze_sciezki(polaczenie: HTTPConnection) -> None:
    """Zależność aplikacji: ``run_id`` i ``conversation_id`` z trasy trafiają do dziennika."""
    parametry = polaczenie.path_params
    ustaw_kontekst(run_id=parametry.get("run_id"), conversation_id=parametry.get("conversation_id"))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
