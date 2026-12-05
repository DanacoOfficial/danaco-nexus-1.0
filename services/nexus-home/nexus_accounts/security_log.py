# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/security_log.py
# Responsibility:   Implements security_log.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Dziennik bezpieczeństwa konta: zapis zdarzeń i odczyt dla panelu.

``zapisz`` dodaje wpis do sesji bazy wywołującego, więc trafia do tej samej transakcji co zdarzenie
(wycofanie zdarzenia wycofuje wpis). Dla zdarzeń, które kończą się odmową i wycofaniem transakcji
(nieudane logowanie), wywołujący zapisuje wpis w osobnym bloku ``database.session()`` przed zgłoszeniem błędu.
Wpis nie niesie haseł, tokenów ani adresów odsyłaczy; ``szczegoly`` to krótkie fakty (np. nowy adres).
"""

from __future__ import annotations

import uuid
from datetime import timedelta
from typing import Any

from fastapi import Request
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_accounts.api.auth import client_ip
from nexus_accounts.mail.messages import urzadzenie as nazwa_urzadzenia
from nexus_home.db import Database, utcnow
from nexus_home.models.log_security import WpisDziennikaBezpieczenstwa

#: Wpisy starsze niż ten czas sprząta ``usun_stare``.
PRZECHOWYWANIE = timedelta(days=180)
#: Ile wpisów zwraca panel i eksport.
LIMIT_PANELU = 100

KONTO_ZALOZONE = "konto_zalozone"
LOGOWANIE = "logowanie"
LOGOWANIE_NIEUDANE = "logowanie_nieudane"
WYLOGOWANIE = "wylogowanie"
HASLO_ZMIENIONE = "haslo_zmienione"
HASLO_ODZYSKANE = "haslo_odzyskane"
ADRES_PROSBA = "adres_prosba"
ADRES_ZMIENIONY = "adres_zmieniony"
SESJA_ZAKONCZONA = "sesja_zakonczona"
SESJE_ZAKONCZONE = "sesje_zakonczone"
APLIKACJA_WYLOGOWANA = "aplikacja_wylogowana"
SSO_POLACZONE = "sso_polaczone"
SSO_ODLACZONE = "sso_odlaczone"
SSO_LOGOWANIE = "sso_logowanie"
KONTO_ZABLOKOWANE = "konto_zablokowane"
KONTO_ODBLOKOWANE = "konto_odblokowane"
# Zdarzenia drugiego składnika i kluczy dostępu zapisuje logowanie (strumień MFA); nazwy są tu,
# żeby panel miał jeden wspólny słownik opisów.
MFA_WLACZONE = "mfa_wlaczone"
MFA_WYLACZONE = "mfa_wylaczone"
MFA_NIEUDANE = "mfa_nieudane"
MFA_KOD_ZAPASOWY = "mfa_kod_zapasowy"
MFA_KODY_ZAPASOWE_NOWE = "mfa_kody_zapasowe_nowe"
KLUCZ_DOSTEPU_DODANY = "klucz_dostepu_dodany"
KLUCZ_DOSTEPU_USUNIETY = "klucz_dostepu_usuniety"

#: Opisy zdarzeń pokazywane w panelu.
OPISY: dict[str, str] = {
    KONTO_ZALOZONE: "Konto zostało założone",
    LOGOWANIE: "Zalogowanie",
    LOGOWANIE_NIEUDANE: "Nieudana próba logowania",
    WYLOGOWANIE: "Wylogowanie",
    HASLO_ZMIENIONE: "Zmiana hasła",
    HASLO_ODZYSKANE: "Ustawienie nowego hasła z odsyłacza",
    ADRES_PROSBA: "Prośba o zmianę adresu e-mail",
    ADRES_ZMIENIONY: "Zmiana adresu e-mail",
    SESJA_ZAKONCZONA: "Zakończenie sesji na liście urządzeń",
    SESJE_ZAKONCZONE: "Zakończenie pozostałych sesji",
    APLIKACJA_WYLOGOWANA: "Wylogowanie aplikacji",
    SSO_POLACZONE: "Połączenie konta zewnętrznego",
    SSO_ODLACZONE: "Odłączenie konta zewnętrznego",
    SSO_LOGOWANIE: "Zalogowanie kontem zewnętrznym",
    KONTO_ZABLOKOWANE: "Konto zostało zablokowane",
    KONTO_ODBLOKOWANE: "Konto zostało odblokowane",
    MFA_WLACZONE: "Włączenie drugiego składnika",
    MFA_WYLACZONE: "Wyłączenie drugiego składnika",
    MFA_NIEUDANE: "Nieudana weryfikacja drugiego składnika",
    MFA_KOD_ZAPASOWY: "Użycie kodu zapasowego",
    MFA_KODY_ZAPASOWE_NOWE: "Nowe kody zapasowe",
    KLUCZ_DOSTEPU_DODANY: "Dodanie klucza dostępu",
    KLUCZ_DOSTEPU_USUNIETY: "Usunięcie klucza dostępu",
}


def zapisz(
    session: AsyncSession,
    konto_id: uuid.UUID,
    zdarzenie: str,
    *,
    request: Request | None = None,
    szczegoly: dict[str, Any] | None = None,
) -> None:
    """Dodaje wpis dziennika do transakcji ``session``; z ``request`` zapisuje adres IP i przeglądarkę."""
    session.add(
        WpisDziennikaBezpieczenstwa(
            konto_id=konto_id,
            zdarzenie=zdarzenie[:40],
            adres_ip=(client_ip(request) or "")[:64] if request is not None else "",
            urzadzenie=nazwa_urzadzenia(request.headers.get("user-agent", ""))[:120]
            if request is not None
            else "",
            szczegoly=szczegoly or {},
        )
    )


async def zapisz_osobno(
    database: Database,
    konto_id: uuid.UUID,
    zdarzenie: str,
    *,
    request: Request | None = None,
    szczegoly: dict[str, Any] | None = None,
) -> None:
    """Zapis we własnej transakcji — dla zdarzeń kończących się odmową, która wycofuje transakcję żądania."""
    async with database.session() as session:
        zapisz(session, konto_id, zdarzenie, request=request, szczegoly=szczegoly)


async def ostatnie(
    database: Database, konto_id: uuid.UUID, limit: int = LIMIT_PANELU
) -> list[WpisDziennikaBezpieczenstwa]:
    """Najnowsze wpisy konta, od najnowszego."""
    async with database.session() as session:
        return list(
            (
                await session.scalars(
                    select(WpisDziennikaBezpieczenstwa)
                    .where(WpisDziennikaBezpieczenstwa.konto_id == konto_id)
                    .order_by(WpisDziennikaBezpieczenstwa.created_at.desc())
                    .limit(limit)
                )
            ).all()
        )


def opis_wpisu(wpis: WpisDziennikaBezpieczenstwa) -> dict[str, Any]:
    return {
        "id": str(wpis.id),
        "zdarzenie": wpis.zdarzenie,
        "opis": OPISY.get(wpis.zdarzenie, "Zdarzenie na koncie"),
        "czas": wpis.created_at.isoformat(),
        "adres_ip": wpis.adres_ip,
        "urzadzenie": wpis.urzadzenie,
        "szczegoly": wpis.szczegoly,
    }


async def usun_konto(session: AsyncSession, konto_id: uuid.UUID) -> None:
    await session.execute(
        delete(WpisDziennikaBezpieczenstwa).where(WpisDziennikaBezpieczenstwa.konto_id == konto_id)
    )


async def usun_stare(session: AsyncSession) -> None:
    await session.execute(
        delete(WpisDziennikaBezpieczenstwa).where(
            WpisDziennikaBezpieczenstwa.created_at < utcnow() - PRZECHOWYWANIE
        )
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
