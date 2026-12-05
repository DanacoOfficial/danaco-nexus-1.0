# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_logs_json.py
# Responsibility:   Implements test_logs_json.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Dzienniki JSON: pola stałe, kontekst zadania, maskowanie adresów i tokenów, ślad w tym samym wierszu."""

from __future__ import annotations

import asyncio
import contextvars
import json
import logging
import uuid
from concurrent.futures import ThreadPoolExecutor
from types import TracebackType
from typing import Any

import pytest
from opentelemetry.sdk.trace import TracerProvider

from nexus import slady
from nexus.logging_setup import (
    POLA_KONTEKSTU,
    FormatJson,
    biezacy_kontekst,
    kontekst_dziennika,
    ustaw_kontekst,
)


def _wpis(
    komunikat: str,
    *argumenty: object,
    poziom: int = logging.INFO,
    exc_info: tuple[type[BaseException], BaseException, TracebackType | None] | None = None,
) -> dict[str, Any]:
    rekord = logging.LogRecord("nexus.proba", poziom, __file__, 1, komunikat, argumenty, exc_info)
    return json.loads(FormatJson("api").format(rekord))


def test_wpis_ma_pola_stale_i_puste_pola_kontekstu() -> None:
    wpis = _wpis("start %s", "usługi")

    assert wpis["komunikat"] == "start usługi"
    assert (wpis["poziom"], wpis["proces"], wpis["modul"]) == ("info", "api", "nexus.proba")
    assert wpis["czas"].endswith("+00:00") and "T" in wpis["czas"]
    assert all(wpis[pole] is None for pole in POLA_KONTEKSTU)


def test_kontekst_zadania_trafia_do_wpisu_i_znika_po_bloku() -> None:
    zadanie, rozmowa = uuid.uuid4(), uuid.uuid4()

    with kontekst_dziennika(run_id=zadanie, conversation_id=rozmowa):
        wewnatrz = _wpis("w zadaniu")
        ustaw_kontekst(request_id="abc12345")
        dopisany = _wpis("po dopisku")
    po = _wpis("po zadaniu")

    assert (wewnatrz["run_id"], wewnatrz["conversation_id"]) == (str(zadanie), str(rozmowa))
    assert dopisany["request_id"] == "abc12345"
    assert all(po[pole] is None for pole in POLA_KONTEKSTU), "dopisek po wejściu w blok też jest cofany"


def test_nieznane_pole_kontekstu_jest_bledem() -> None:
    with pytest.raises(ValueError, match="Nieznane pola"):
        ustaw_kontekst(run_identifier="x")


async def test_zadania_asyncio_dziedzicza_kontekst_a_watki_puli_przez_copy_context() -> None:
    zadanie = uuid.uuid4()

    async def w_zadaniu() -> str | None:
        return _wpis("z zadania asyncio")["run_id"]

    with kontekst_dziennika(run_id=zadanie):
        z_zadania = await asyncio.create_task(w_zadaniu())
        with ThreadPoolExecutor(max_workers=1) as pula:
            bez_kontekstu = pula.submit(lambda: _wpis("z wątku")["run_id"]).result()
            z_kontekstem = pula.submit(
                contextvars.copy_context().run, lambda: _wpis("z wątku")["run_id"]
            ).result()

    assert z_zadania == str(zadanie)
    assert bez_kontekstu is None, "wątek puli nie dziedziczy kontekstu sam"
    assert z_kontekstem == str(zadanie)
    assert dict(biezacy_kontekst()) == {}


def test_adresy_i_tokeny_sa_maskowane_w_komunikacie_i_wyjatku() -> None:
    try:
        raise RuntimeError("odmowa dla jan.kowalski@firma.pl")
    except RuntimeError as blad:
        wyjatek = (type(blad), blad, blad.__traceback__)
    wpis = _wpis(
        "GET /oauth/callback?code=sekretny-kod&state=x dla anna@firma.pl",
        poziom=logging.ERROR,
        exc_info=wyjatek,
    )

    assert "anna@firma.pl" not in wpis["komunikat"] and "a***@firma.pl" in wpis["komunikat"]
    assert "sekretny-kod" not in wpis["komunikat"] and "code=***" in wpis["komunikat"]
    assert "jan.kowalski@firma.pl" not in wpis["wyjatek"] and "j***@firma.pl" in wpis["wyjatek"]


def test_wpis_w_aktywnym_spanie_niesie_identyfikator_sladu() -> None:
    dostawca = TracerProvider()
    narzedzie = dostawca.get_tracer("proba")

    assert "trace_id" not in _wpis("bez śladu")
    with narzedzie.start_as_current_span("proba") as span:
        wpis = _wpis("w śladzie")
        oczekiwany = format(span.get_span_context().trace_id, "032x")
        assert slady.identyfikator_sladu() == oczekiwany

    assert wpis["trace_id"] == oczekiwany

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
