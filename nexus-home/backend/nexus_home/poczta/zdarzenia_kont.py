"""Wiadomości zdarzeń konta zapisywane w kolejce w transakcji zdarzenia.

Odsyłacze niosą token we fragmencie adresu (``#token=…``): fragment nie trafia do dziennika serwera
ani do nagłówka Referer, a strona przekazuje go zapleczu w treści żądania.
"""

from __future__ import annotations

from datetime import timedelta

from fastapi import Request
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_home import konta
from nexus_home.api.auth import client_ip
from nexus_home.config import Settings
from nexus_home.db import utcnow
from nexus_home.models.konta import PortalUser
from nexus_home.poczta import kolejka, wiadomosci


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
            "link": f"{wiadomosci.adres_etapu(settings)}/potwierdz-adres#token={token}",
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
            "link": f"{wiadomosci.adres_etapu(settings)}/nowe-haslo#token={token}",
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


def konto_usuniete(session: AsyncSession, user: PortalUser) -> None:
    """Wiadomość po usunięciu konta: adres i imię zapamiętane w kolejce, bo konta już nie będzie."""
    kolejka.zakolejkuj(
        session,
        wiadomosci.KOD_KONTO_USUNIETE,
        user.email,
        {"email": user.email, "imie": wiadomosci.imie(user.name), "czas": wiadomosci.data_czas(utcnow())},
        konto_id=user.id,
    )
