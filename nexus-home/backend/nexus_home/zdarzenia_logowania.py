"""Punkt wpięcia dziennika bezpieczeństwa dla zdarzeń logowania i drugiego składnika.

Każde zdarzenie konta związane z uwierzytelnieniem (włączenie i wyłączenie aplikacji uwierzytelniającej,
kody zapasowe, klucze dostępu, nieudany drugi składnik, logowanie drugim składnikiem albo kluczem)
przechodzi przez ``zapisz``. Podpis i nazwy zdarzeń są takie same jak w ``dziennik_bezpieczenstwa`` (strumień sesji), więc
po scaleniu obu gałęzi ciało ``zapisz`` zastępuje wywołanie ``dziennik_bezpieczenstwa.zapisz`` — do tego czasu
zdarzenie trafia do dziennika aplikacji (bez adresu e-mail).
"""

from __future__ import annotations

import logging
import uuid

from fastapi import Request
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_home.api.auth import client_ip

logger = logging.getLogger(__name__)

LOGOWANIE = "logowanie"
MFA_WLACZONE = "mfa_wlaczone"
MFA_WYLACZONE = "mfa_wylaczone"
MFA_NIEUDANE = "mfa_nieudane"
MFA_KOD_ZAPASOWY = "mfa_kod_zapasowy"
MFA_KODY_ZAPASOWE_NOWE = "mfa_kody_zapasowe_nowe"
KLUCZ_DOSTEPU_DODANY = "klucz_dostepu_dodany"
KLUCZ_DOSTEPU_USUNIETY = "klucz_dostepu_usuniety"


def zapisz(
    session: AsyncSession,
    konto_id: uuid.UUID | None,
    zdarzenie: str,
    *,
    request: Request | None = None,
    szczegoly: dict[str, str] | None = None,
) -> None:
    """Zapisuje zdarzenie konta w transakcji ``session``; ``konto_id`` ``None`` — konta nie rozpoznano."""
    logger.info(
        "zdarzenie_bezpieczenstwa zdarzenie=%s konto=%s ip=%s szczegoly=%s",
        zdarzenie,
        konto_id,
        client_ip(request) if request is not None else "-",
        szczegoly or {},
    )
