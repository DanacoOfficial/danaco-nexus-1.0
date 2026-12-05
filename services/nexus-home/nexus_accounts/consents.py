# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/consents.py
# Responsibility:   Implements consents.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zapis zgód konta z wersjami dokumentów (``models.zgody.PortalZgoda``).

Brzmienia poniżej są tymi samymi zdaniami, które klient widzi przy polu wyboru na stronie
(``strona/create-account.html``, ``strona/account/plans.html``); wpis przechowuje brzmienie, nie jego skrót,
bo o treści zgody rozstrzyga to, co klient przeczytał.
"""

from __future__ import annotations

import uuid
from datetime import timedelta

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_home import documents as dokumenty
from nexus_home.db import utcnow
from nexus_home.models.consents import PortalZgoda

TRESC_REGULAMIN = "Akceptuję regulamin i politykę prywatności."
#: Brzmienie pola wyboru przy zakładaniu konta (każda ścieżka rejestracji, także z aplikacji Nexus Mail
#: i Nexus One, które odsyłają do Nexus Home). Obejmuje warunki świadczenia usługi z umowami powierzenia
#: przetwarzania danych Google, Stripe i OVH. Klienci biorą brzmienie z ``GET /api/account/state``.
TRESC_REJESTRACJA = (
    "Akceptuję regulamin, politykę prywatności i warunki świadczenia usługi, w tym umowy powierzenia "
    "przetwarzania danych z podmiotami przetwarzającymi: Google, Stripe i OVH."
)
#: Osobny wpis w rejestrze zgód: co dokładnie dotyczy powierzenia (wykaz i zakres jest w regulaminie,
#: rozdział 14, i w polityce prywatności, rozdział 6).
TRESC_POWIERZENIE = (
    "Akceptuję standardowe umowy powierzenia przetwarzania danych osobowych podmiotów przetwarzających: "
    "Google (usługa mowy), Stripe (płatności) i OVH (serwer), "
    "wskazane w regulaminie."
)
TRESC_NATYCHMIASTOWE = (
    "Żądam rozpoczęcia świadczenia usługi przed upływem terminu na odstąpienie od umowy i przyjmuję "
    "do wiadomości, że z chwilą pełnego wykonania usługi tracę prawo odstąpienia."
)
BRAK_ZGODY_REJESTRACJA = (
    "Bez akceptacji warunków świadczenia usługi (regulaminu, polityki prywatności i umów powierzenia "
    "przetwarzania danych) nie założysz konta."
)
BRAK_ZGODY_KASA = (
    "Przed zakupem zaakceptuj regulamin i politykę prywatności oraz zgodę na rozpoczęcie usługi "
    "i zatwierdź kwotę brutto do zapłaty."
)
#: Powtórzenie tej samej zgody w tym czasie (na przykład ponowne kliknięcie „Wybierz”) nie dodaje wpisu.
OKNO_POWTORZENIA = timedelta(hours=1)


def wymagaj_zgody_przy_rejestracji(zgoda: bool) -> None:
    if not zgoda:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, BRAK_ZGODY_REJESTRACJA)


def wymagaj_zgod_przy_zakupie(regulamin: bool, natychmiastowe: bool, kwota_brutto: bool) -> None:
    """Zakup wymaga potwierdzeń: regulaminu, rozpoczęcia usługi i kwoty brutto."""
    if not (regulamin and natychmiastowe and kwota_brutto):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, BRAK_ZGODY_KASA)


async def zapisz(session: AsyncSession, konto: uuid.UUID, rodzaj: str, tresc: str) -> None:
    """Dopisuje zgodę konta z obecnymi wersjami dokumentów, chyba że identyczna jest świeża."""
    wersje = dokumenty.wersje()
    powtorzona = await session.scalar(
        select(PortalZgoda.id).where(
            PortalZgoda.user_id == konto,
            PortalZgoda.rodzaj == rodzaj,
            PortalZgoda.tresc == tresc,
            PortalZgoda.regulamin_wersja == wersje["terms"],
            PortalZgoda.polityka_wersja == wersje["privacy"],
            PortalZgoda.created_at > utcnow() - OKNO_POWTORZENIA,
        )
    )
    if powtorzona is None:
        session.add(
            PortalZgoda(
                user_id=konto,
                rodzaj=rodzaj,
                regulamin_wersja=wersje["terms"],
                polityka_wersja=wersje["privacy"],
                tresc=tresc,
            )
        )


async def zapisz_zgody_rejestracji(session: AsyncSession, konto: uuid.UUID) -> None:
    """Zgody przy zakładaniu konta: warunki świadczenia usługi i umowy powierzenia, z wersjami dokumentów."""
    await zapisz(session, konto, "rejestracja", TRESC_REJESTRACJA)
    await zapisz(session, konto, "powierzenie", TRESC_POWIERZENIE)


def tresc_kwoty_brutto(kwota_brutto_gr: int) -> str:
    """Brzmienie zatwierdzenia kwoty brutto z ekranu potwierdzenia przed kasą."""
    zlote, grosze = divmod(kwota_brutto_gr, 100)
    return f"Zatwierdzam kwotę brutto {zlote},{grosze:02d} zł do zapłaty (cena netto powiększona o VAT)."


async def zapisz_zgody_zakupu(
    session: AsyncSession, konto: uuid.UUID, kwota_brutto_gr: int | None = None
) -> None:
    """Zgoda przed kasą: regulamin i polityka, żądanie natychmiastowego wykonania usługi i kwota brutto."""
    await zapisz(session, konto, "kasa", TRESC_REGULAMIN)
    await zapisz(session, konto, "natychmiastowe-wykonanie", TRESC_NATYCHMIASTOWE)
    if kwota_brutto_gr is not None:
        await zapisz(session, konto, "kwota-brutto", tresc_kwoty_brutto(kwota_brutto_gr))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
