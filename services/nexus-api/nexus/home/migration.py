# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/home/migration.py
# Responsibility:   Implements migration.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Koniec własnych kont w bazie Nexusa: tabele kont, dostawcy OIDC, płatności i grup po przejściu na Home.

Dane pracy (rozmowy, pliki, ustawienia) zostają: ich ``owner_id`` to identyfikator konta, który
``nexus-home-cli przenies-konta`` zachował jako ``sub`` w Home, więc nie wymagają przepisania.
Tabele usuwa dopiero ``nexus-cli tabele-kont --usun`` — po wydaniu tej wersji na produkcję i przedsionek
(dzielą bazę) i po sprawdzeniu, że każde konto (poza próbnymi) jest w Home.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass

from sqlalchemy import inspect, text

from nexus.config import Settings
from nexus.db import Database
from nexus.home import client as klient

#: Kolejność usuwania: najpierw tabele z kluczami obcymi do kolejnych.
TABELE = (
    "portal_sessions",
    "portal_password_resets",
    "portal_email_confirmations",
    "portal_zgody",
    "portal_users",
    "oidc_refresh",
    "oidc_rodziny",
    "oidc_urzadzenia",
    "oidc_kody",
    "platnosci_kredyty_ruchy",
    "platnosci_kredyty",
    "platnosci_zdarzenia",
    "platnosci_kupony",
    "platnosci_faktury",
    "platnosci_subskrypcje",
    "platnosci_plany",
    "grupy_zaproszenia",
    "grupy_czlonkowie",
    "grupy",
    "logowania_urzadzenia",
    "nexus_one_usuniecia_sync",
    "lejek_konta_testowe",
    "lejek_parametry_marzy",
)
DOMENA_GOSCI = "goscie.danaco-nexus.local"


@dataclass(frozen=True)
class StanTabel:
    wiersze: dict[str, int]
    nieprzeniesione: list[uuid.UUID]
    sprawdzone: int


async def _istniejace(database: Database) -> list[str]:
    async with database.engine.connect() as polaczenie:
        nazwy = set(await polaczenie.run_sync(lambda synchroniczne: inspect(synchroniczne).get_table_names()))
    return [tabela for tabela in TABELE if tabela in nazwy]


async def stan(settings: Settings, database: Database) -> StanTabel:
    """Liczba wierszy pozostałych tabel i konta portalu (poza próbnymi), których Home nie zna."""
    istniejace = await _istniejace(database)
    wiersze: dict[str, int] = {}
    konta: list[uuid.UUID] = []
    async with database.session() as session:
        for tabela in istniejace:
            # Nazwa tabeli pochodzi z zamkniętego wykazu ``TABELE``, nie z danych użytkownika.
            wiersze[tabela] = int(
                (await session.execute(text(f"SELECT count(*) FROM {tabela}"))).scalar_one()  # nosec B608
            )
        if "portal_users" in istniejace:
            surowe = (
                await session.execute(
                    text("SELECT id FROM portal_users WHERE email NOT LIKE :goscie"),
                    {"goscie": f"%@{DOMENA_GOSCI}"},
                )
            ).scalars()
            konta = [
                wartosc if isinstance(wartosc, uuid.UUID) else uuid.UUID(str(wartosc)) for wartosc in surowe
            ]
    nieprzeniesione = []
    for konto in konta:
        dane = await klient.dostep_konta(settings, konto)
        if dane.get("powod") == "konto_nieznane":
            nieprzeniesione.append(konto)
    return StanTabel(wiersze, nieprzeniesione, len(konta))


async def usun(database: Database) -> list[str]:
    """Usuwa istniejące tabele z ``TABELE``; zwraca ich nazwy (operacja nieodwracalna)."""
    istniejace = await _istniejace(database)
    async with database.engine.begin() as polaczenie:
        kaskada = " CASCADE" if polaczenie.dialect.name == "postgresql" else ""
        for tabela in istniejace:
            await polaczenie.execute(text(f"DROP TABLE IF EXISTS {tabela}{kaskada}"))
    return istniejace

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
