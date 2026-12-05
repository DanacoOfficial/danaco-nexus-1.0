# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/login_events.py
# Responsibility:   Implements login_events.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zdarzenia logowania i drugiego składnika zapisywane w dzienniku bezpieczeństwa konta.

Nazwy zdarzeń pochodzą z ``dziennik_bezpieczenstwa``. Zdarzenie bez rozpoznanego konta (np. nieudane
logowanie kluczem nieznanego użytkownika) nie ma czyjego dziennika uzupełnić, więc trafia tylko do dziennika
aplikacji (bez adresu e-mail).
"""

from __future__ import annotations

import logging
import uuid
from typing import Any

from fastapi import Request
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_accounts import security_log as dziennik_bezpieczenstwa
from nexus_accounts.api.auth import client_ip

logger = logging.getLogger(__name__)

LOGOWANIE = dziennik_bezpieczenstwa.LOGOWANIE
MFA_WLACZONE = dziennik_bezpieczenstwa.MFA_WLACZONE
MFA_WYLACZONE = dziennik_bezpieczenstwa.MFA_WYLACZONE
MFA_NIEUDANE = dziennik_bezpieczenstwa.MFA_NIEUDANE
MFA_KOD_ZAPASOWY = dziennik_bezpieczenstwa.MFA_KOD_ZAPASOWY
MFA_KODY_ZAPASOWE_NOWE = dziennik_bezpieczenstwa.MFA_KODY_ZAPASOWE_NOWE
KLUCZ_DOSTEPU_DODANY = dziennik_bezpieczenstwa.KLUCZ_DOSTEPU_DODANY
KLUCZ_DOSTEPU_USUNIETY = dziennik_bezpieczenstwa.KLUCZ_DOSTEPU_USUNIETY


def zapisz(
    session: AsyncSession,
    konto_id: uuid.UUID | None,
    zdarzenie: str,
    *,
    request: Request | None = None,
    szczegoly: dict[str, Any] | None = None,
) -> None:
    """Dopisuje zdarzenie do dziennika konta w transakcji ``session``.

    Bez konta zdarzenie trafia tylko do dziennika aplikacji.
    """
    if konto_id is None:
        logger.info(
            "zdarzenie_bezpieczenstwa zdarzenie=%s konto=- ip=%s",
            zdarzenie,
            client_ip(request) if request is not None else "-",
        )
        return
    dziennik_bezpieczenstwa.zapisz(session, konto_id, zdarzenie, request=request, szczegoly=szczegoly)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
