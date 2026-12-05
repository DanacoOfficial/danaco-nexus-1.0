# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/home_link.py
# Responsibility:   Implements home_link.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Obsługi zdarzeń konta wołające Nexus Home przez wewnętrzne API (program kont jako osobny proces).

W jednym procesie obsługi ``nexus_home.account_events`` rejestrują płatności. Program kont uruchomiony
osobno (``home_url`` i klucz wewnętrznego API) rejestruje tu odpowiedniki, które wołają
``/internal/home/…`` (``nexus_home.api.internal``). Zdarzenia lejka (rejestracja, aktywacja) idą w tle;
pozostałe czekają na odpowiedź Home.
"""

from __future__ import annotations

import asyncio
import logging
import uuid
from collections.abc import Iterator
from contextlib import contextmanager
from contextvars import ContextVar
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from nexus_home import account_events
from nexus_home.db import Database
from nexus_home.service_auth import InternalClient, ServiceError

PREFIX = "/internal/home"
log = logging.getLogger(__name__)

_client: InternalClient | None = None
_without_home: ContextVar[bool] = ContextVar("without_home", default=False)
_background: set[asyncio.Task[None]] = set()


@contextmanager
def without_home_callback(enabled: bool = True) -> Iterator[None]:
    """Usunięcie konta zlecone przez Home: bez zdarzenia „konto usunięte” z powrotem do Home."""
    token = _without_home.set(enabled)
    try:
        yield
    finally:
        _without_home.reset(token)


def _require_client() -> InternalClient:
    if _client is None:
        raise account_events.UslugaNiedostepna(account_events.NIEDOSTEPNE)
    return _client


def _detail(response: Any, default: str) -> str:
    try:
        return str(response.json().get("detail") or default)
    except ValueError:
        return default


async def before_delete(zadanie: Any, konto_id: uuid.UUID) -> None:
    try:
        response = await _require_client().request("POST", f"{PREFIX}/accounts/{konto_id}/before-deletion")
    except ServiceError as error:
        raise account_events.UsuniecieWstrzymane(str(error)) from error
    if not response.is_success:
        raise account_events.UsuniecieWstrzymane(_detail(response, f"HTTP {response.status_code}"))


async def on_delete(session: AsyncSession, konto_id: uuid.UUID) -> None:
    """W transakcji usunięcia konta: błąd Home cofa usunięcie (konto nie znika bez rozliczeń)."""
    if _without_home.get():
        return
    await _require_client().call("POST", f"{PREFIX}/accounts/{konto_id}/deleted")


async def profile_fields(database: Database, konto_id: uuid.UUID) -> dict[str, Any]:
    try:
        return dict(await _require_client().call("GET", f"{PREFIX}/accounts/{konto_id}/profile"))
    except ServiceError as error:
        log.warning("Profil konta bez pól Home: %s", error)
        return {}


async def summary(database: Database, konto_id: uuid.UUID) -> list[str]:
    try:
        wynik = await _require_client().call("GET", f"{PREFIX}/accounts/{konto_id}/summary")
    except ServiceError as error:
        return [f"Rozliczenia: Nexus Home nie odpowiada ({error})."]
    return [str(wiersz) for wiersz in wynik["wiersze"]]


async def export_sections(database: Database, konto_id: uuid.UUID) -> dict[str, Any]:
    try:
        return dict(await _require_client().call("GET", f"{PREFIX}/accounts/{konto_id}/export"))
    except ServiceError as error:
        raise account_events.UslugaNiedostepna(account_events.NIEDOSTEPNE) from error


def _in_background(sciezka: str, dane: dict[str, Any]) -> None:
    async def wyslij() -> None:
        try:
            await _require_client().call("POST", f"{PREFIX}{sciezka}", json=dane)
        except (ServiceError, account_events.UslugaNiedostepna) as error:
            log.warning("Zdarzenie lejka Home nie dotarło (%s): %s", sciezka, error)

    zadanie = asyncio.get_running_loop().create_task(wyslij())
    _background.add(zadanie)
    zadanie.add_done_callback(_background.discard)


def on_register(session: AsyncSession, plan: str) -> None:
    _in_background("/rejestracja", {"plan": plan})


def on_activate(session: AsyncSession) -> None:
    _in_background("/aktywacja", {})


async def plan_choice(kod: str, okres: str) -> dict[str, str] | None:
    try:
        response = await _require_client().request(
            "GET", f"{PREFIX}/plan-do-purchase", params={"kod": kod, "okres": okres}
        )
    except ServiceError as error:
        raise account_events.BladPlanu(account_events.NIEDOSTEPNE) from error
    if response.status_code == 422:
        raise account_events.BladPlanu(_detail(response, "Wybrany plan nie istnieje."))
    if not response.is_success:
        raise account_events.BladPlanu(account_events.NIEDOSTEPNE)
    return response.json()["plan"]


async def after_data_change(zadanie: Any, konto_id: uuid.UUID) -> None:
    try:
        await _require_client().call("POST", f"{PREFIX}/accounts/{konto_id}/data-changed")
    except ServiceError as error:
        log.warning("Synchronizacja nabywcy w Home nie powiodła się: %s", error)


async def organization(
    settings: Any, konto_id: uuid.UUID, email: str, nazwa: str, transport: Any = None
) -> dict[str, Any] | None:
    try:
        response = await _require_client().request(
            "GET", f"{PREFIX}/accounts/{konto_id}/organization", params={"email": email, "nazwa": nazwa}
        )
    except ServiceError as error:
        raise account_events.UslugaNiedostepna(account_events.NIEDOSTEPNE) from error
    if response.status_code == 404:
        return None
    if not response.is_success:
        raise account_events.UslugaNiedostepna(account_events.NIEDOSTEPNE)
    return dict(response.json())


HANDLERS: tuple[Any, ...] = (
    before_delete,
    on_delete,
    profile_fields,
    summary,
    export_sections,
    on_register,
    on_activate,
    plan_choice,
    after_data_change,
    organization,
)


def connect(client: InternalClient) -> None:
    """Rejestruje obsługi wołające Home; wywołuje je ``create_app`` programu kont przy ``home_url``."""
    global _client
    _client = client
    account_events.przed_usunieciem_konta(before_delete)
    account_events.przy_usunieciu_konta(on_delete)
    account_events.pola_profilu(profile_fields)
    account_events.sekcja_podsumowania(summary)
    account_events.export_provider(export_sections)
    account_events.przy_rejestracji(on_register)
    account_events.przy_aktywacji_konta(on_activate)
    account_events.ustaw_wybor_planu(plan_choice)
    account_events.po_zmianie_danych(after_data_change)
    account_events.ustaw_organizacje_konta(organization)


def disconnect() -> None:
    global _client
    for obsluga in HANDLERS:
        account_events.unregister(obsluga)
    _client = None

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
