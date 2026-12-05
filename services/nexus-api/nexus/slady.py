# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/slady.py
# Responsibility:   Implements slady.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Ślady OpenTelemetry: jeden ślad na przebieg, od żądania w API przez proces roboczy po serwer MCP.

Identyfikatorem śladu przebiegu jest jego ``run_id`` (UUID ma 128 bitów, tyle co ``trace_id``),
więc każdy proces łączy się ze śladem bez przekazywania czegokolwiek przez bazę: ślad
``<run_id bez myślników>`` zawiera spany API (kolejkowanie), procesu roboczego (przebieg, tury,
narzędzia) i serwera MCP (wywołanie narzędzia). Rodzica serwera MCP przenosi zmienna
``TRACEPARENT``. Eksport OTLP/HTTP włącza ``DANACO_NEXUS_1_TRACES_OTLP_ADDRESS``; bez niego spany powstają
(identyfikator śladu trafia do dziennika), ale nigdzie nie wychodzą — kolektora nie stawia ten kod.
"""

from __future__ import annotations

import atexit
import logging
import os
import uuid
from collections.abc import Iterator, Mapping
from contextlib import contextmanager
from typing import Any

from opentelemetry import propagate, trace
from opentelemetry.context import Context
from opentelemetry.sdk.resources import Resource
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor
from opentelemetry.sdk.trace.sampling import ParentBased, TraceIdRatioBased
from opentelemetry.trace import NonRecordingSpan, Span, SpanContext, Status, StatusCode, TraceFlags

from nexus import __version__
from nexus.config import Settings

logger = logging.getLogger(__name__)

ZMIENNA_RODZICA = "TRACEPARENT"
NAZWA_ZAKRESU = "nexus"
_dostawca: TracerProvider | None = None


def skonfiguruj(settings: Settings, usluga: str) -> None:
    """Dostawca śladów procesu ``usluga`` (``api``, ``worker``…); powtórne wywołanie nic nie zmienia."""
    global _dostawca
    if _dostawca is not None or not settings.slady_wlaczone:
        return
    zasob = Resource.create({"service.name": f"nexus-{usluga}", "service.version": __version__})
    dostawca = TracerProvider(resource=zasob, sampler=ParentBased(TraceIdRatioBased(settings.slady_probka)))
    if settings.slady_otlp_adres:
        from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter

        eksporter = OTLPSpanExporter(endpoint=f"{settings.slady_otlp_adres.rstrip('/')}/v1/traces", timeout=5)
        dostawca.add_span_processor(BatchSpanProcessor(eksporter))
    trace.set_tracer_provider(dostawca)
    _dostawca = dostawca
    atexit.register(zamknij)


def zamknij() -> None:
    """Wypycha zebrane spany do eksportera; serwer MCP żyje krótko, więc wywołuje to przed wyjściem."""
    if _dostawca is not None:
        _dostawca.shutdown()


def identyfikator_sladu() -> str | None:
    kontekst = trace.get_current_span().get_span_context()
    return format(kontekst.trace_id, "032x") if kontekst.is_valid else None


def kontekst_przebiegu(run_id: uuid.UUID) -> Context:
    """Kontekst nadrzędny śladu przebiegu: ``trace_id`` z ``run_id``, rodzic zdalny o stałym ``span_id``."""
    identyfikator_spanu = (run_id.int & 0xFFFFFFFFFFFFFFFF) or 1
    zdalny = SpanContext(
        trace_id=run_id.int,
        span_id=identyfikator_spanu,
        is_remote=True,
        trace_flags=TraceFlags(TraceFlags.SAMPLED),
    )
    return trace.set_span_in_context(NonRecordingSpan(zdalny))


def kontekst_z_otoczenia(run_id: uuid.UUID, otoczenie: Mapping[str, str] | None = None) -> Context:
    """Rodzic z ``TRACEPARENT`` procesu; bez niego (albo z cudzym śladem) — kontekst przebiegu."""
    zmienne = otoczenie if otoczenie is not None else os.environ
    naglowek = zmienne.get(ZMIENNA_RODZICA, "")
    if naglowek:
        kontekst = propagate.extract({"traceparent": naglowek})
        zdalny = trace.get_current_span(kontekst).get_span_context()
        if zdalny.is_valid and zdalny.trace_id == run_id.int:
            return kontekst
    return kontekst_przebiegu(run_id)


def zmienne_rodzica() -> dict[str, str]:
    """``TRACEPARENT`` bieżącego spanu do środowiska procesu potomnego; pusty słownik bez aktywnego spanu."""
    nosnik: dict[str, str] = {}
    propagate.inject(nosnik)
    return {ZMIENNA_RODZICA: nosnik["traceparent"]} if "traceparent" in nosnik else {}


@contextmanager
def span(
    nazwa: str,
    *,
    rodzic: Context | None = None,
    atrybuty: Mapping[str, Any] | None = None,
) -> Iterator[Span]:
    """Span bieżący na czas bloku; wyjątek ustawia status błędu i leci dalej."""
    tracer = trace.get_tracer(NAZWA_ZAKRESU, __version__)
    with tracer.start_as_current_span(
        nazwa,
        context=rodzic,
        attributes=dict(atrybuty or {}),
        record_exception=True,
        set_status_on_exception=True,
    ) as aktywny:
        yield aktywny


def biezacy_span() -> Span:
    return trace.get_current_span()


def oznacz_blad(aktywny: Span, opis: str) -> None:
    """Status błędu spanu bez wyjątku (przebieg zakończony ze statusem ``failed``)."""
    aktywny.set_status(Status(StatusCode.ERROR, opis))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
