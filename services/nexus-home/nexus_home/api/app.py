# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/api/app.py
# Responsibility:   Implements app.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Aplikacja FastAPI Nexus Home: punkty konta, plany i płatności oraz dostawca OIDC."""

from __future__ import annotations

import asyncio
import contextlib
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from nexus_accounts import app_events as zdarzenia_aplikacji
from nexus_accounts import backchannel_logout as wylogowanie_zaplecza
from nexus_accounts import sync_deletion as sync_usuwanie
from nexus_accounts.api import account as konto
from nexus_accounts.api import oidc, saml, sso
from nexus_accounts.api import sessions as sesje
from nexus_accounts.api import two_factor as dwuetapowe
from nexus_accounts.mail import queue as kolejka_poczty
from nexus_home import account_directory, account_tables_removal
from nexus_home import behavior_data as zachowanie_danych
from nexus_home.api import access as dostep
from nexus_home.api import administration as administracja
from nexus_home.api import family_company as rodzina_firma
from nexus_home.api import internal
from nexus_home.api import payments as platnosci
from nexus_home.config import Settings, get_settings
from nexus_home.db import Database
from nexus_home.logging_setup import configure_logging, maskuj_tokeny_w_dzienniku_dostepu
from nexus_home.payments import events as zdarzenia
from nexus_home.payments.plans import synchronizuj_plany
from nexus_home.service_auth import client_from_settings

BEZ_PROGRAMU_KONT = (
    "Tabele kont są usunięte z bazy Nexus Home, a etap nie ma DANACO_NEXUS_1_HOME_ACCOUNTS_URL i klucza "
    "wewnętrznego API: ustaw je albo cofnij usunięcie (nexus-home-cli schemat --odtworz-tabele-kont)."
)


def create_app(settings: Settings | None = None, dzienniki: bool = True) -> FastAPI:
    settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI) -> AsyncIterator[None]:
        if dzienniki:
            configure_logging(settings.data_dir / "logs", "api")
        maskuj_tokeny_w_dzienniku_dostepu()
        database = Database(settings.database_url)
        await database.wymagaj_aktualnego_schematu()
        # Katalog planów w bazie (nazwy, opisy, limity, kwoty netto).
        await synchronizuj_plany(database)
        app.state.settings = settings
        app.state.database = database
        klient_kont = client_from_settings(settings.accounts_url, settings.internal_key_file)
        if klient_kont is None and await account_tables_removal.tabele_kont_usuniete(database):
            await database.close()
            raise RuntimeError(BEZ_PROGRAMU_KONT)
        account_directory.connect(klient_kont)
        # Przy osobnym programie kont jego pętle (Sync, poczta kont, wylogowania, zdarzenia) działają tam.
        konta_tutaj = klient_kont is None
        # Wysyłka usunięć kont do serwera Sync Nexus One w każdym procesie uvicorn etapu z adresem Sync;
        # procesy dzielą kolejkę w bazie bez podwójnej wysyłki (sync_usuwanie).
        wysylka = (
            asyncio.create_task(sync_usuwanie.petla(settings, database))
            if settings.sync_url and konta_tutaj
            else None
        )
        # Wiadomości systemowe kont: każdy proces uvicorn wysyła z kolejki w bazie (bez podwójnej wysyłki);
        # proces, który przyjął żądanie, budzi się od razu po zapisie wiadomości.
        app.state.poczta_budzik = asyncio.Event()
        poczta = (
            asyncio.create_task(kolejka_poczty.petla(settings, database, app.state.poczta_budzik))
            if konta_tutaj
            else None
        )
        ponowienia = asyncio.create_task(zdarzenia.petla_ponowien(database))
        # Wylogowanie zaplecza: każdy proces wysyła z kolejki w bazie wpisy klientów z adresem wylogowania.
        wylogowania = (
            asyncio.create_task(wylogowanie_zaplecza.petla(settings, database))
            if settings.oidc_wylogowanie_zaplecza and konta_tutaj
            else None
        )
        # Zdarzenia konta do aplikacji (usunięcie konta, dane ponad plan) i przegląd końca zachowania danych.
        zdarzenia_aplikacji_zadanie = (
            asyncio.create_task(zdarzenia_aplikacji.petla(settings, database)) if konta_tutaj else None
        )
        zachowanie = asyncio.create_task(zachowanie_danych.petla(settings, database))
        yield
        for zadanie in (
            wysylka,
            poczta,
            ponowienia,
            wylogowania,
            zdarzenia_aplikacji_zadanie,
            zachowanie,
        ):
            if zadanie is not None:
                zadanie.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await zadanie
        if klient_kont is not None:
            account_directory.disconnect()
            await klient_kont.close()
        await database.close()

    app = FastAPI(
        title="Danaco Nexus Home",
        lifespan=lifespan,
        docs_url=None,
        redoc_url=None,
        openapi_url=None,
    )
    app.include_router(konto.router)
    app.include_router(dwuetapowe.router)
    app.include_router(rodzina_firma.router)
    app.include_router(sesje.router)
    app.include_router(administracja.router)
    app.include_router(sso.router)
    app.include_router(saml.router)
    app.include_router(dostep.router)
    app.include_router(oidc.router)
    app.include_router(platnosci.router)
    app.include_router(internal.router)
    return app

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
