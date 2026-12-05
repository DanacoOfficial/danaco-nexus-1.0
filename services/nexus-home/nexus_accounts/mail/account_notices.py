# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/mail/account_notices.py
# Responsibility:   Implements account_notices.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wiadomości zdarzeń konta zapisywane w kolejce w transakcji zdarzenia.

Odsyłacze niosą token we fragmencie adresu (``#token=…``): fragment nie trafia do dziennika serwera
ani do nagłówka Referer, a strona przekazuje go zapleczu w treści żądania.
"""

from __future__ import annotations

from datetime import timedelta

from fastapi import Request
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_accounts import accounts as konta
from nexus_accounts import mailboxes as skrzynki_kont
from nexus_accounts.api.auth import client_ip
from nexus_accounts.mail import messages as wiadomosci
from nexus_accounts.mail import queue as kolejka
from nexus_home.config import Settings
from nexus_home.db import utcnow
from nexus_home.models.accounts import PortalUser


def _zrodlo(request: Request) -> dict[str, str]:
    """Kiedy, skąd i z jakiego urządzenia — do wiadomości o haśle."""
    return {
        "czas": wiadomosci.data_czas(utcnow()),
        "adres_ip": client_ip(request) or "nieznany",
        "urzadzenie": wiadomosci.urzadzenie(request.headers.get("user-agent", "")),
    }


async def potwierdzenie_adresu(session: AsyncSession, settings: Settings, user: PortalUser) -> None:
    token = await konta.token_potwierdzenia(session, user)
    minuty = int(konta.POTWIERDZENIE_WAZNE.total_seconds() // 60)
    kolejka.zakolejkuj(
        session,
        wiadomosci.KOD_POTWIERDZENIE,
        user.email,
        {
            "email": user.email,
            "imie": wiadomosci.imie(user.name),
            "link": f"{wiadomosci.adres_etapu(settings)}/confirm-address#token={token}",
            "waznosc": wiadomosci.czas_trwania(minuty),
        },
        konto_id=user.id,
        wazna_do=utcnow() + konta.POTWIERDZENIE_WAZNE,
    )


async def odzyskiwanie_hasla(
    session: AsyncSession, settings: Settings, user: PortalUser, request: Request
) -> None:
    minuty = settings.odzyskiwanie_minuty
    token = await konta.token_odzyskiwania(session, user, minuty)
    kolejka.zakolejkuj(
        session,
        wiadomosci.KOD_ODZYSKIWANIE,
        user.email,
        {
            "email": user.email,
            "imie": wiadomosci.imie(user.name),
            "link": f"{wiadomosci.adres_etapu(settings)}/new-password#token={token}",
            "waznosc": wiadomosci.czas_trwania(minuty),
            **_zrodlo(request),
        },
        konto_id=user.id,
        wazna_do=utcnow() + timedelta(minutes=minuty),
    )


def haslo_zmienione(session: AsyncSession, user: PortalUser, request: Request, *, wylogowano: bool) -> None:
    kolejka.zakolejkuj(
        session,
        wiadomosci.KOD_HASLO_ZMIENIONE,
        user.email,
        {
            "email": user.email,
            "imie": wiadomosci.imie(user.name),
            "wylogowano": wylogowano,
            **_zrodlo(request),
        },
        konto_id=user.id,
    )


def zabezpieczenia_zmienione(
    session: AsyncSession, user: PortalUser, request: Request, zdarzenie: str
) -> None:
    """Powiadomienie o zmianie drugiego zabezpieczenia konta (aplikacja uwierzytelniająca, klucz dostępu)."""
    kolejka.zakolejkuj(
        session,
        wiadomosci.KOD_ZABEZPIECZENIA_ZMIENIONE,
        user.email,
        {
            "email": user.email,
            "imie": wiadomosci.imie(user.name),
            "zdarzenie": zdarzenie,
            **_zrodlo(request),
        },
        konto_id=user.id,
    )


def prosba_o_zmiane_adresu(
    session: AsyncSession, settings: Settings, user: PortalUser, nowy_adres: str, token: str, request: Request
) -> None:
    """Odsyłacz potwierdzający na nowy adres i powiadomienie o prośbie na dotychczasowy."""
    minuty = int(konta.ZMIANA_ADRESU_WAZNA.total_seconds() // 60)
    kolejka.zakolejkuj(
        session,
        wiadomosci.KOD_ZMIANA_ADRESU_POTWIERDZ,
        nowy_adres,
        {
            "email": nowy_adres,
            "email_obecny": user.email,
            "imie": wiadomosci.imie(user.name),
            "link": f"{wiadomosci.adres_etapu(settings)}/confirm-change-address#token={token}",
            "waznosc": wiadomosci.czas_trwania(minuty),
        },
        konto_id=user.id,
        wazna_do=utcnow() + konta.ZMIANA_ADRESU_WAZNA,
    )
    kolejka.zakolejkuj(
        session,
        wiadomosci.KOD_ZMIANA_ADRESU_PROSBA,
        user.email,
        {
            "email": user.email,
            "imie": wiadomosci.imie(user.name),
            "nowy_email": nowy_adres,
            **_zrodlo(request),
        },
        konto_id=user.id,
    )


def adres_zmieniony(session: AsyncSession, user: PortalUser, dawny_adres: str) -> None:
    """Powiadomienie na dotychczasowy adres, że konto ma już nowy."""
    kolejka.zakolejkuj(
        session,
        wiadomosci.KOD_ZMIANA_ADRESU_WYKONANA,
        dawny_adres,
        {
            "email": dawny_adres,
            "imie": wiadomosci.imie(user.name),
            "nowy_email": user.email,
            "czas": wiadomosci.data_czas(utcnow()),
        },
        konto_id=user.id,
    )


def wiadomosc_z_formularza(
    session: AsyncSession, settings: Settings, imie: str, email: str, temat: str, tresc: str
) -> None:
    """Wiadomość z formularza kontaktowego do pomocy; odpowiedź idzie na adres nadawcy."""
    kolejka.zakolejkuj(
        session,
        wiadomosci.KOD_FORMULARZ,
        wiadomosci.email_pomocy(settings),
        {
            "czas": wiadomosci.data_czas(utcnow()),
            "email_nadawcy": email,
            "imie_nadawcy": imie,
            "temat": temat,
            "tresc": tresc,
        },
    )


def konto_usuniete(session: AsyncSession, user: PortalUser, settings: Settings) -> None:
    """Wiadomość po usunięciu konta: adres i imię zapamiętane w kolejce, bo konta już nie będzie.

    Wychodzi na adres kontaktowy. Konto bez niego, z adresem w domenie kont, traci skrzynkę razem z kontem,
    więc wiadomość nie ma dokąd wyjść i nie jest kolejkowana.
    """
    if not user.adres_kontaktowy and skrzynki_kont.w_domenie_kont(user.email, settings):
        return
    kolejka.zakolejkuj(
        session,
        wiadomosci.KOD_KONTO_USUNIETE,
        user.adres_kontaktowy or user.email,
        {"email": user.email, "imie": wiadomosci.imie(user.name), "czas": wiadomosci.data_czas(utcnow())},
        konto_id=user.id,
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
