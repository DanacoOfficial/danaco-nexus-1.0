# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/payments/sync_buyers.py
# Responsibility:   Implements sync_buyers.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Synchronizacja danych konta z klientem Stripe po zmianie profilu albo adresu e-mail.

Zakup uzupełnia klientowi tylko brakujące dane (``uslugi.uzupelnij_klienta``). Zmiana profilu lub
adresu e-mail po zakupie musi dotrzeć do Stripe od razu, bo kolejne faktury powstają z danych klienta.
Błąd Stripe nie cofa zmiany w koncie: dziennik zapisuje ostrzeżenie, a zmiana dojdzie przy następnym zapisie.
"""

from __future__ import annotations

import logging
import uuid
from collections.abc import Mapping
from typing import Any

from sqlalchemy import select

from nexus_home.db import Database
from nexus_home.payments.client import BladStripe, KlientHttpStripe, KlientStripe
from nexus_home.payments.configuration import ustawienia_platnosci
from nexus_home.payments.model import Subskrypcja
from nexus_home.payments.services import dane_nabywcy

logger = logging.getLogger(__name__)

POLA_ADRESU = ("line1", "postal_code", "city", "country")


def _adres_rozni_sie(docelowy: Mapping[str, str], obecny: Mapping[str, Any] | None) -> bool:
    return bool(docelowy) and any((obecny or {}).get(pole) != docelowy.get(pole) for pole in POLA_ADRESU)


async def _uzgodnij_nip(klient: KlientStripe, identyfikator: str, nip: str) -> None:
    """Zostawia klientowi tylko bieżący polski NIP: dodaje brakujący, usuwa poprzednie."""
    docelowy = f"PL{nip}" if nip else ""
    polskie = [
        wpis
        for wpis in await klient.lista_nip(identyfikator)
        if wpis.get("type") == "eu_vat" and str(wpis.get("value") or "").upper().startswith("PL")
    ]
    if docelowy and docelowy not in {str(wpis["value"]).upper() for wpis in polskie}:
        await klient.dodaj_nip(identyfikator, nip)
    for wpis in polskie:
        if str(wpis["value"]).upper() != docelowy:
            await klient.usun_nip(identyfikator, str(wpis["id"]))


async def synchronizuj(database: Database, klient: KlientStripe, uzytkownik: str) -> None:
    """Ustawia klientowi Stripe adres e-mail, adres rozliczeniowy i NIP zgodne z kontem.

    Konto bez klienta Stripe (bez zakupu) nie ma czego synchronizować.
    """
    async with database.session() as session:
        rekord = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == uzytkownik))
    if rekord is None or not rekord.stripe_customer_id:
        return
    nabywca = await dane_nabywcy(database, uzytkownik)
    if nabywca is None:
        return
    identyfikator = rekord.stripe_customer_id
    obecny = await klient.pobierz_klienta(identyfikator)
    if obecny.get("deleted"):
        return
    nowy_email = nabywca.email if nabywca.email != str(obecny.get("email") or "") else ""
    nowy_adres = nabywca.adres if _adres_rozni_sie(nabywca.adres, obecny.get("address")) else {}
    if nowy_email or nowy_adres:
        await klient.aktualizuj_klienta(identyfikator, nowy_email, "", nowy_adres or None)
    await _uzgodnij_nip(klient, identyfikator, nabywca.nip)


async def po_zmianie_danych(database: Database, konto: uuid.UUID, klient: KlientStripe | None = None) -> None:
    """Synchronizuje klienta Stripe konta; ``klient`` podstawia atrapę, inaczej działa klient HTTP.

    Bez skonfigurowanej sprzedaży nic nie robi. Błędy Stripe trafiają do dziennika.
    """
    ustawienia = ustawienia_platnosci()
    if klient is None and not ustawienia.skonfigurowane:
        return
    wlasny: KlientStripe | None = None
    try:
        wlasny = klient or KlientHttpStripe(ustawienia)
        await synchronizuj(database, wlasny, str(konto))
    except BladStripe:
        logger.warning("Nie zsynchronizowano danych konta %s z klientem Stripe.", konto, exc_info=True)
    finally:
        if klient is None and wlasny is not None:
            await wlasny.zamknij()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
