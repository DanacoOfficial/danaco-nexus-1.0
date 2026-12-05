# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_slady.py
# Responsibility:   Implements test_slady.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Ślady OpenTelemetry: identyfikator śladu przebiegu to jego ``run_id``, rodzic przechodzi do serwera MCP."""

from __future__ import annotations

import uuid

import pytest
from opentelemetry import trace
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter

from nexus import slady


def _dostawca() -> tuple[TracerProvider, InMemorySpanExporter]:
    eksporter = InMemorySpanExporter()
    dostawca = TracerProvider()
    dostawca.add_span_processor(SimpleSpanProcessor(eksporter))
    return dostawca, eksporter


def test_kontekst_przebiegu_ma_trace_id_rowny_run_id() -> None:
    run_id = uuid.uuid4()

    kontekst = slady.kontekst_przebiegu(run_id)
    zdalny = trace.get_current_span(kontekst).get_span_context()

    assert format(zdalny.trace_id, "032x") == run_id.hex
    assert zdalny.is_remote and zdalny.is_valid


def test_span_przebiegu_dziedziczy_ślad_run_id(monkeypatch: pytest.MonkeyPatch) -> None:
    run_id = uuid.uuid4()
    dostawca, eksporter = _dostawca()
    monkeypatch.setattr(trace, "get_tracer", lambda nazwa, wersja=None: dostawca.get_tracer(nazwa, wersja))

    with slady.span("przebieg", rodzic=slady.kontekst_przebiegu(run_id)):
        with slady.span("narzedzie"):
            assert slady.identyfikator_sladu() == run_id.hex

    wewnetrzny, zewnetrzny = eksporter.get_finished_spans()
    assert {format(span.context.trace_id, "032x") for span in (wewnetrzny, zewnetrzny)} == {run_id.hex}
    assert wewnetrzny.parent is not None and wewnetrzny.parent.span_id == zewnetrzny.context.span_id
    assert zewnetrzny.parent is not None and zewnetrzny.parent.is_remote


def test_traceparent_procesu_potomnego_trzyma_ten_sam_slad(monkeypatch: pytest.MonkeyPatch) -> None:
    run_id = uuid.uuid4()
    dostawca, _ = _dostawca()
    monkeypatch.setattr(trace, "get_tracer", lambda nazwa, wersja=None: dostawca.get_tracer(nazwa, wersja))

    assert slady.zmienne_rodzica() == {}, "bez aktywnego spanu nie ma czego przekazać"
    with slady.span("przebieg", rodzic=slady.kontekst_przebiegu(run_id)):
        zmienne = slady.zmienne_rodzica()

    assert run_id.hex in zmienne[slady.ZMIENNA_RODZICA]
    kontekst = slady.kontekst_z_otoczenia(run_id, zmienne)
    assert format(trace.get_current_span(kontekst).get_span_context().trace_id, "032x") == run_id.hex


def test_cudzy_traceparent_jest_odrzucany_na_rzecz_sladu_przebiegu() -> None:
    run_id = uuid.uuid4()
    cudzy = {slady.ZMIENNA_RODZICA: "00-" + "a" * 32 + "-" + "b" * 16 + "-01"}

    kontekst = slady.kontekst_z_otoczenia(run_id, cudzy)

    assert format(trace.get_current_span(kontekst).get_span_context().trace_id, "032x") == run_id.hex

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
