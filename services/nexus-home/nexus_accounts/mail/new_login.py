# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/mail/new_login.py
# Responsibility:   Implements new_login.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wiadomość „nowe logowanie”: logowanie z przeglądarki i sieci, których konto nie używało od 90 dni.

Działa domyślnie; wyłącza ją ``DANACO_NEXUS_1_HOME_MAIL_MESSAGES_ADDITIONAL=false``. Pierwsze
logowanie konta (brak znanych urządzeń) niczego nie wysyła, tylko zapisuje odcisk. Wywołuje je
``konta.zaloz_sesje`` w transakcji logowania.
"""

from __future__ import annotations

import hashlib
from datetime import timedelta

from fastapi import Request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_accounts.api.auth import client_ip, grupa_adresu
from nexus_accounts.mail import messages as wiadomosci
from nexus_accounts.mail import queue as kolejka
from nexus_home.config import Settings
from nexus_home.db import utcnow
from nexus_home.models.accounts import PortalUser
from nexus_home.models.known_devices import ZnaneUrzadzenie

PAMIEC = timedelta(days=90)


def odcisk(request: Request) -> str:
    urzadzenie = wiadomosci.urzadzenie(request.headers.get("user-agent", ""))
    siec = grupa_adresu(client_ip(request))
    return hashlib.sha256(f"{urzadzenie}|{siec}".encode()).hexdigest()


async def odnotuj(session: AsyncSession, settings: Settings, user: PortalUser, request: Request) -> None:
    if not settings.poczta_wiadomosci_dodatkowe:
        return
    teraz = utcnow()
    znak = odcisk(request)
    znane = (await session.scalars(select(ZnaneUrzadzenie).where(ZnaneUrzadzenie.user_id == user.id))).all()
    obecne = next((wpis for wpis in znane if wpis.odcisk == znak), None)
    if obecne is not None:
        swieze = teraz - obecne.ostatnie_at <= PAMIEC
        obecne.ostatnie_at = teraz
        if swieze:
            return
    else:
        try:
            # Punkt zapisu: dwa równoległe logowania z tego samego urządzenia nie mogą przerwać logowania.
            async with session.begin_nested():
                session.add(
                    ZnaneUrzadzenie(user_id=user.id, odcisk=znak, pierwsze_at=teraz, ostatnie_at=teraz)
                )
        except IntegrityError:
            return
        if not znane:
            return
    kolejka.zakolejkuj(
        session,
        wiadomosci.KOD_NOWE_LOGOWANIE,
        user.email,
        {
            "email": user.email,
            "imie": wiadomosci.imie(user.name),
            "czas": wiadomosci.data_czas(teraz),
            "adres_ip": client_ip(request) or "nieznany",
            "urzadzenie": wiadomosci.urzadzenie(request.headers.get("user-agent", "")),
        },
        konto_id=user.id,
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
