# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/app.py
# Responsibility:   Implements app.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Aplikacja FastAPI programu kont: konto, sesje, drugi składnik, dostawca OIDC, SSO i SAML.

Punkt wejścia ``uvicorn --factory nexus_accounts.app:create_app``. Bez tras planów, płatności, ``/api/access``
i rodzin; bez pętli Stripe i przeglądu zachowania danych (to Nexus Home). Pętle kont: poczta systemowa,
usunięcia w Sync, wylogowanie zaplecza, zdarzenia konta do aplikacji — współdzielą kolejki w bazie
z procesami Nexus Home bez podwójnej wysyłki.
"""

from __future__ import annotations

import asyncio
import contextlib
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from nexus_accounts import app_events as zdarzenia_aplikacji
from nexus_accounts import backchannel_logout as wylogowanie_zaplecza
from nexus_accounts import home_link, migrations
from nexus_accounts import sync_deletion as sync_usuwanie
from nexus_accounts.api import account, internal, oidc, saml, sessions, sso
from nexus_accounts.api import two_factor as dwuetapowe
from nexus_accounts.config import get_accounts_settings
from nexus_accounts.mail import queue as kolejka_poczty
from nexus_home.config import Settings
from nexus_home.db import Database
from nexus_home.logging_setup import configure_logging, maskuj_tokeny_w_dzienniku_dostepu
from nexus_home.service_auth import client_from_settings

ROUTERY = (
    account.router,
    dwuetapowe.router,
    sessions.router,
    sso.router,
    saml.router,
    oidc.router,
    internal.router,
)


def create_app(settings: Settings | None = None, dzienniki: bool = True) -> FastAPI:
    settings = settings or get_accounts_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        if dzienniki:
            configure_logging(settings.data_dir / "logs", "accounts")
        maskuj_tokeny_w_dzienniku_dostepu()
        database = Database(settings.database_url)
        await migrations.wymagaj_aktualnego(database)
        app.state.settings = settings
        app.state.database = database
        klient_home = client_from_settings(settings.home_url, settings.internal_key_file)
        if klient_home is not None:
            home_link.connect(klient_home)
        app.state.poczta_budzik = asyncio.Event()
        zadania = [
            asyncio.create_task(kolejka_poczty.petla(settings, database, app.state.poczta_budzik)),
            asyncio.create_task(zdarzenia_aplikacji.petla(settings, database)),
        ]
        if settings.sync_url:
            zadania.append(asyncio.create_task(sync_usuwanie.petla(settings, database)))
        if settings.oidc_wylogowanie_zaplecza:
            zadania.append(asyncio.create_task(wylogowanie_zaplecza.petla(settings, database)))
        yield
        for zadanie in zadania:
            zadanie.cancel()
            with contextlib.suppress(asyncio.CancelledError):
                await zadanie
        if klient_home is not None:
            home_link.disconnect()
            await klient_home.close()
        await database.close()

    app = FastAPI(
        title="Danaco Nexus Accounts",
        lifespan=lifespan,
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
    )
    for router in ROUTERY:
        app.include_router(router)
    return app

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
