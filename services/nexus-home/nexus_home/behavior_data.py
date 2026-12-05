# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/behavior_data.py
# Responsibility:   Implements behavior_data.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Brak opłaty: 30 dni zachowania danych, potem usunięcie danych ponad plan bezpłatny (ADR-0013).

Gdy płatny plan kończy się z powodu braku opłaty (subskrypcja ``anulowana``: Stripe wyczerpał ponowienia
płatności albo okres rezygnacji minął), konto przechodzi na plan bezpłatny, a Home liczy
``zachowanie_danych_dni`` (domyślnie 30) od chwili, w której to zauważył (``Subskrypcja.wygasla_at``).
Do końca tego okresu użytkownik może opłacić plan: webhook Stripe przywraca status ``aktywna``, a kolejny
przegląd zeruje odliczanie. Po okresie Home zgłasza Nexusowi, Sync i Mail zdarzenie
``dane_ponad_plan_do_usuniecia`` (``account_directory.zglos_aplikacjom``) i oznacza subskrypcję
(``dane_usuniete_at``).
Konto nie jest usuwane, skrzynka i poczta zostają (plan bezpłatny obejmuje pocztę bez limitów), a aplikacje
usuwają dane funkcji płatnych: chmurę ponad przydział planu bezpłatnego, historię asystenta i dane
wymagające planu.

Przegląd (``przejrzyj``) jest idempotentny; uruchamia go pętla usługi co ``ODSTEP_PRZEGLADU_S`` oraz
``nexus-home-cli zachowanie-danych wykonaj``.
"""

from __future__ import annotations

import asyncio
import logging
import uuid
from datetime import datetime, timedelta

from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError

from nexus_home import account_directory
from nexus_home import plans_manual as plany_reczne
from nexus_home.config import Settings
from nexus_home.db import Database, utcnow
from nexus_home.payments.model import STATUS_ANULOWANA, STATUS_BRAK, STATUSY_UPRAWNIAJACE, Subskrypcja
from nexus_home.payments.permissions import limity_planu
from nexus_home.payments.plans import PLAN_DOMYSLNY, PLANY_RECZNE

logger = logging.getLogger(__name__)

ODSTEP_PRZEGLADU_S = 3600.0
#: Pierwszy przegląd po starcie usługi nie rusza bazy, zanim usługa przyjmie ruch.
POCZATKOWA_ZWLOKA_S = 60.0


def koniec_zachowania(subskrypcja: Subskrypcja, settings: Settings) -> datetime | None:
    """Dzień, do którego dane są zachowane, albo ``None``, gdy odliczanie nie trwa."""
    if subskrypcja.wygasla_at is None or subskrypcja.dane_usuniete_at is not None:
        return None
    return subskrypcja.wygasla_at + timedelta(days=settings.zachowanie_danych_dni)


async def przejrzyj(settings: Settings, database: Database, teraz: datetime | None = None) -> dict[str, int]:
    """Jeden przegląd subskrypcji; zwraca liczby: rozpoczęte odliczania, zgłoszone usunięcia, przywrócone."""
    teraz = teraz or utcnow()
    wynik = {"rozpoczete": 0, "zgloszone": 0, "przywrocone": 0}
    async with database.session() as session:
        wiersze = list(
            (
                await session.scalars(
                    select(Subskrypcja).where(
                        or_(
                            Subskrypcja.status == STATUS_ANULOWANA,
                            Subskrypcja.wygasla_at.is_not(None),
                            Subskrypcja.dane_usuniete_at.is_not(None),
                        )
                    )
                )
            ).all()
        )
        for rekord in wiersze:
            if rekord.status in STATUSY_UPRAWNIAJACE:
                # Plan znów opłacony: odliczanie i oznaczenie usunięcia zerujemy, by kolejne wygaśnięcie
                # dostało pełny okres zachowania i własne zdarzenie.
                rekord.wygasla_at = None
                rekord.dane_usuniete_at = None
                wynik["przywrocone"] += 1
                continue
            # Plany ręczne (bez_limitu, pro_goscinny) nie wygasają z powodu braku opłaty.
            if (
                rekord.status != STATUS_ANULOWANA
                or rekord.plan_kod in ("", PLAN_DOMYSLNY)
                or rekord.plan_kod in PLANY_RECZNE
            ):
                continue
            try:
                konto = uuid.UUID(rekord.uzytkownik)
            except ValueError:
                continue
            if await account_directory.konto(session, konto) is None:
                continue
            if rekord.wygasla_at is None:
                rekord.wygasla_at = teraz
                wynik["rozpoczete"] += 1
                continue
            if rekord.dane_usuniete_at is not None or teraz < rekord.wygasla_at + timedelta(
                days=settings.zachowanie_danych_dni
            ):
                continue
            try:
                # Punkt zapisu: przegląd działa w każdym procesie usługi, więc ten sam wpis może powstać
                # równolegle; unikalny klucz zdarzenia wygrywa jeden proces, drugi pomija konto.
                async with session.begin_nested():
                    await account_directory.zglos_aplikacjom(
                        session,
                        account_directory.TYP_DANE_PONAD_PLAN,
                        konto,
                        {
                            "plan_docelowy": PLAN_DOMYSLNY,
                            "limity": limity_planu(PLAN_DOMYSLNY, STATUS_BRAK).mapa(),
                        },
                        okres=rekord.wygasla_at.date().isoformat(),
                    )
            except IntegrityError:
                continue
            rekord.dane_usuniete_at = teraz
            wynik["zgloszone"] += 1
    return wynik


async def stan(database: Database, settings: Settings, teraz: datetime | None = None) -> dict[str, int]:
    """Liczby kont: w okresie zachowania, po terminie bez zgłoszenia (zaległe) i z zgłoszonym usunięciem."""
    teraz = teraz or utcnow()
    liczby = {"zachowane": 0, "zalegle": 0, "zgloszone": 0}
    async with database.session() as session:
        for rekord in (
            await session.scalars(select(Subskrypcja).where(Subskrypcja.wygasla_at.is_not(None)))
        ).all():
            if rekord.dane_usuniete_at is not None:
                liczby["zgloszone"] += 1
            elif teraz >= rekord.wygasla_at + timedelta(days=settings.zachowanie_danych_dni, hours=2):
                liczby["zalegle"] += 1
            else:
                liczby["zachowane"] += 1
    return liczby


async def petla(settings: Settings, database: Database) -> None:
    """Proces roboczy usługi: co ``ODSTEP_PRZEGLADU_S`` przegląda subskrypcje, aż do anulowania."""
    await asyncio.sleep(POCZATKOWA_ZWLOKA_S)
    while True:
        try:
            wynik = await przejrzyj(settings, database)
        except Exception:  # noqa: BLE001 - błąd bazy nie może zatrzymać procesu roboczego usługi
            logger.exception("Błąd przeglądu zachowania danych")
        else:
            if any(wynik.values()):
                logger.info("Zachowanie danych: %s", wynik)
        try:
            # Plany nadawane ręcznie nie mają faktur: przydział miesiąca dopisuje ta sama pętla godzinna.
            await plany_reczne.odnow_przydzialy(database)
        except Exception:  # noqa: BLE001 - jak wyżej
            logger.exception("Błąd odnowienia przydziałów planów ręcznych")
        await asyncio.sleep(ODSTEP_PRZEGLADU_S)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
