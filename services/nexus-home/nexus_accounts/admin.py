# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/admin.py
# Responsibility:   Implements admin.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Czynności administratora na kontach klientów: ``nexus-home-cli konto pokaz|blokuj|odblokuj``.

Blokada kończy sesje przeglądarki i logowania aplikacji (refresh tokeny), a odrzucenie dostępu reszta
systemu dostaje od razu: ``konta.konto_sesji``, ``/api/dostep/*`` i ``/oauth/*`` pytają o ``active``.
Każda czynność zostawia wpis w ``administracja_czynnosci``. Plan nadawany ręcznie (``konto plan``) jest
w ``plany_reczne``; plan, Stripe i kredyty w podsumowaniu konta dopisują płatności (``account_events``).
"""

from __future__ import annotations

import uuid
from typing import Any

from sqlalchemy import delete, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_accounts import security_log as dziennik_bezpieczenstwa
from nexus_accounts.mail import messages as wiadomosci
from nexus_accounts.mail import queue as kolejka
from nexus_accounts.oidc.service import uniewaznij_konto, urzadzenia_konta
from nexus_accounts.two_factor import services as dwuetapowe
from nexus_home import account_events
from nexus_home.admin_actions import BladAdministracji, wykonawca, zapisz_czynnosc
from nexus_home.db import Database, utcnow
from nexus_home.models.accounts import PortalPasswordReset, PortalSession, PortalUser
from nexus_home.models.administration import CzynnoscAdministratora
from nexus_home.models.oidc import OidcUrzadzenie

__all__ = ["BladAdministracji", "blokuj", "odblokuj", "pokaz", "wykonawca", "wylacz_drugi_skladnik"]

CZYNNOSC_BLOKADA = "blokada"
CZYNNOSC_ODBLOKOWANIE = "odblokowanie"
CZYNNOSC_DRUGI_SKLADNIK = "drugi_skladnik_wylaczony"
OSTATNIE_CZYNNOSCI = 5


async def _konto(session: AsyncSession, email: str) -> PortalUser:
    konto = await session.scalar(select(PortalUser).where(PortalUser.email == email.strip().lower()))
    if konto is None:
        raise BladAdministracji(f"Nie ma konta o adresie {email.strip().lower()}.")
    return konto


def _wpis(session: AsyncSession, konto: uuid.UUID, czynnosc: str, szczegoly: dict[str, Any]) -> None:
    zapisz_czynnosc(session, konto, czynnosc, szczegoly)


def _powiadom(session: AsyncSession, konto: PortalUser, kod: str) -> None:
    """Wiadomość do właściciela konta o blokadzie albo odblokowaniu; powodu czynności w niej nie ma.

    Wychodzi zawsze, bez przełącznika; ``DANACO_NEXUS_1_HOME_MAIL_MESSAGES_ADDITIONAL`` dotyczy tylko
    wiadomości
    „plan wznowiony” i „nowe logowanie” (domyślnie włączone).
    """
    kolejka.zakolejkuj(
        session,
        kod,
        konto.email,
        {"email": konto.email, "imie": wiadomosci.imie(konto.name), "czas": wiadomosci.data_czas(utcnow())},
        konto_id=konto.id,
    )


async def blokuj(database: Database, email: str, powod: str) -> str:
    """Blokuje konto i kończy jego sesje oraz logowania aplikacji."""
    async with database.session() as session:
        konto = await _konto(session, email)
        if not konto.active:
            raise BladAdministracji("Konto jest już zablokowane.")
        konto.active = False
        konto.updated_at = utcnow()
        sesje = (
            await session.execute(delete(PortalSession).where(PortalSession.user_id == konto.id))
        ).rowcount
        await session.execute(delete(PortalPasswordReset).where(PortalPasswordReset.user_id == konto.id))
        rodziny = await uniewaznij_konto(session, konto.id, "blokada")
        _wpis(
            session, konto.id, CZYNNOSC_BLOKADA, {"powod": powod, "sesje": sesje, "rodziny_tokenow": rodziny}
        )
        dziennik_bezpieczenstwa.zapisz(session, konto.id, dziennik_bezpieczenstwa.KONTO_ZABLOKOWANE)
        _powiadom(session, konto, wiadomosci.KOD_KONTO_ZABLOKOWANE)
    return f"Konto zablokowane. Zakończone sesje przeglądarki: {sesje}, logowania aplikacji: {rodziny}."


async def odblokuj(database: Database, email: str, powod: str) -> str:
    async with database.session() as session:
        konto = await _konto(session, email)
        if konto.active:
            raise BladAdministracji("Konto nie jest zablokowane.")
        konto.active = True
        konto.updated_at = utcnow()
        _wpis(session, konto.id, CZYNNOSC_ODBLOKOWANIE, {"powod": powod})
        dziennik_bezpieczenstwa.zapisz(session, konto.id, dziennik_bezpieczenstwa.KONTO_ODBLOKOWANE)
        _powiadom(session, konto, wiadomosci.KOD_KONTO_ODBLOKOWANE)
    return "Konto odblokowane. Klient zaloguje się jak zwykle."


async def wylacz_drugi_skladnik(database: Database, email: str, powod: str) -> str:
    """Zdejmuje drugi składnik konta (aplikację uwierzytelniającą, kody zapasowe, klucze dostępu) klientowi,
    który stracił telefon i kody. Kończy też jego sesje i logowania aplikacji, bo ktoś mógł je przejąć."""
    async with database.session() as session:
        konto = await _konto(session, email)
        stan = await dwuetapowe.stan(session, konto.id)
        if not stan["totp_wlaczone"] and not stan["kluczy_dostepu"]:
            raise BladAdministracji("Konto nie ma drugiego składnika.")
        await dwuetapowe.usun_dane_konta(session, konto.id)
        sesje = (
            await session.execute(delete(PortalSession).where(PortalSession.user_id == konto.id))
        ).rowcount
        rodziny = await uniewaznij_konto(session, konto.id, "drugi_skladnik")
        _wpis(
            session,
            konto.id,
            CZYNNOSC_DRUGI_SKLADNIK,
            {"powod": powod, "klucze_dostepu": stan["kluczy_dostepu"], "totp": stan["totp_wlaczone"]},
        )
        dziennik_bezpieczenstwa.zapisz(
            session,
            konto.id,
            dziennik_bezpieczenstwa.MFA_WYLACZONE,
            szczegoly={"przez": "administrator"},
        )
    return (
        "Drugi składnik wyłączony. Zakończone sesje przeglądarki: "
        f"{sesje}, logowania aplikacji: {rodziny}. Klient zaloguje się hasłem i włączy go od nowa."
    )


async def pokaz(database: Database, email: str) -> str:
    """Stan konta dla administratora: dane, urządzenia, ostatnie czynności i wiersze rozliczeń (plan, Stripe,
    kredyty) z ``account_events.podsumowanie``."""
    async with database.session() as session:
        konto = await _konto(session, email)
        czynnosci = (
            await session.scalars(
                select(CzynnoscAdministratora)
                .where(CzynnoscAdministratora.konto_id == konto.id)
                .order_by(CzynnoscAdministratora.created_at.desc())
                .limit(OSTATNIE_CZYNNOSCI)
            )
        ).all()
        sesje = int(
            await session.scalar(
                select(func.count()).select_from(PortalSession).where(PortalSession.user_id == konto.id)
            )
            or 0
        )
        wszystkie_urzadzenia = int(
            await session.scalar(
                select(func.count()).select_from(OidcUrzadzenie).where(OidcUrzadzenie.owner_id == konto.id)
            )
            or 0
        )
        drugi = await dwuetapowe.stan(session, konto.id)
    zalogowane = len(await urzadzenia_konta(database, konto.id))
    rozliczenia = await account_events.podsumowanie(database, konto.id)
    tak_nie = {True: "tak", False: "nie"}
    logowanie = f"{konto.last_login_at:%Y-%m-%d %H:%M}" if konto.last_login_at else "brak"
    wiersze = [
        f"Konto: {konto.id}",
        f"Adres: {konto.email} ({'potwierdzony' if konto.email_confirmed_at else 'niepotwierdzony'})",
        f"Nazwa: {konto.name or '-'}; firma: {konto.company or '-'}; NIP: {konto.nip or '-'}",
        f"Aktywne: {tak_nie[konto.active]}",
        f"Drugi składnik: aplikacja {tak_nie[bool(drugi['totp_wlaczone'])]}, "
        f"klucze dostępu {drugi['kluczy_dostepu']}",
        f"Założone: {konto.created_at:%Y-%m-%d %H:%M}; ostatnie logowanie: {logowanie}",
        *rozliczenia,
        f"Sesje przeglądarki: {sesje}; aplikacje zalogowane: {zalogowane} "
        f"(wszystkich wpisów: {wszystkie_urzadzenia})",
    ]
    wiersze += [
        f"Czynność: {c.created_at:%Y-%m-%d %H:%M} {c.czynnosc} ({c.wykonawca}) {c.szczegoly}"
        for c in czynnosci
    ]
    return "\n".join(wiersze)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
