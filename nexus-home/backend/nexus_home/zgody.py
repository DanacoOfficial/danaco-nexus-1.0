"""Zapis zgód konta z wersjami dokumentów (``models.zgody.PortalZgoda``).

Brzmienia poniżej są tymi samymi zdaniami, które klient widzi przy polu wyboru na stronie
(``strona/zaloz-konto.html``, ``strona/konto/plany.html``); wpis przechowuje brzmienie, nie jego skrót,
bo o treści zgody rozstrzyga to, co klient przeczytał.
"""

from __future__ import annotations

import uuid
from datetime import timedelta

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_home import dokumenty
from nexus_home.db import utcnow
from nexus_home.models.zgody import PortalZgoda

TRESC_REGULAMIN = "Akceptuję regulamin i politykę prywatności."
TRESC_NATYCHMIASTOWE = (
    "Żądam rozpoczęcia świadczenia usługi przed upływem terminu na odstąpienie od umowy i przyjmuję "
    "do wiadomości, że z chwilą pełnego wykonania usługi tracę prawo odstąpienia."
)
BRAK_ZGODY_REJESTRACJA = "Bez akceptacji regulaminu i polityki prywatności nie założysz konta."
BRAK_ZGODY_KASA = (
    "Przed zakupem zaakceptuj regulamin i politykę prywatności oraz zgodę na rozpoczęcie usługi."
)
#: Powtórzenie tej samej zgody w tym czasie (np. ponowne kliknięcie „Wybierz”) nie dodaje wpisu.
OKNO_POWTORZENIA = timedelta(hours=1)


def wymagaj_zgody_przy_rejestracji(zgoda: bool) -> None:
    if not zgoda:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, BRAK_ZGODY_REJESTRACJA)


def wymagaj_zgod_przy_zakupie(regulamin: bool, natychmiastowe: bool) -> None:
    if not (regulamin and natychmiastowe):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, BRAK_ZGODY_KASA)


async def zapisz(session: AsyncSession, konto: uuid.UUID, rodzaj: str, tresc: str) -> None:
    """Dopisuje zgodę konta z obecnymi wersjami dokumentów, chyba że identyczna jest świeża."""
    wersje = dokumenty.wersje()
    powtorzona = await session.scalar(
        select(PortalZgoda.id).where(
            PortalZgoda.user_id == konto,
            PortalZgoda.rodzaj == rodzaj,
            PortalZgoda.tresc == tresc,
            PortalZgoda.regulamin_wersja == wersje["regulamin"],
            PortalZgoda.polityka_wersja == wersje["prywatnosc"],
            PortalZgoda.created_at > utcnow() - OKNO_POWTORZENIA,
        )
    )
    if powtorzona is None:
        session.add(
            PortalZgoda(
                user_id=konto,
                rodzaj=rodzaj,
                regulamin_wersja=wersje["regulamin"],
                polityka_wersja=wersje["prywatnosc"],
                tresc=tresc,
            )
        )


async def zapisz_zgody_zakupu(session: AsyncSession, konto: uuid.UUID) -> None:
    """Zgoda przed kasą: regulamin i polityka oraz żądanie natychmiastowego wykonania usługi."""
    await zapisz(session, konto, "kasa", TRESC_REGULAMIN)
    await zapisz(session, konto, "natychmiastowe-wykonanie", TRESC_NATYCHMIASTOWE)
