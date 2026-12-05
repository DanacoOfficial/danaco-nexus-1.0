# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/home/service.py
# Responsibility:   Implements service.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Usługa Nexus w aplikacji Nexus One: odmowa 402 i zależność sprawdzająca plan z decyzji Home.

Żądania z tokenem Nexus One przechodzą przez sprawdzenie ``nexus_active`` z ``/api/access/me``;
sesje przeglądarkowe i klucze urządzeń nie są dotykane.
"""

from __future__ import annotations

from fastapi import Request
from fastapi.responses import JSONResponse

ZRODLO_NEXUS_ONE = "nexus-one"
ZRODLO_NEXUS_MAIL = "nexus-mail"
KOD_BRAK_USLUGI = "wymagana_usluga_nexus"
KOD_BRAK_KREDYTOW = "brak_kredytow"
KOMUNIKAT_BRAK_USLUGI = "Ta funkcja wymaga aktywnego planu Nexus. Wybierz plan w Nexus Home."


class OdmowaUslugi(Exception):
    """Odmowa 402 dla tokenu Nexus One: brak aktywnego planu albo wyczerpane kredyty."""

    def __init__(self, kod: str, komunikat: str, zakup_url: str) -> None:
        super().__init__(komunikat)
        self.kod, self.komunikat, self.zakup_url = kod, komunikat, zakup_url

    def odpowiedz(self) -> JSONResponse:
        return JSONResponse(
            {"kod": self.kod, "zakup_url": self.zakup_url, "komunikat": self.komunikat},
            status_code=402,
            headers={"Cache-Control": "no-store"},
        )


def zrodlo_klienta(klient: str) -> str:
    """Źródło rozmowy i odsyłacza zakupu z klienta tokenu Home (``client_id``/``azp``).

    Klienty ``nexus-mail-*`` to Nexus Mail, każdy inny (``nexus-one-*``) to Nexus One.
    """
    return ZRODLO_NEXUS_MAIL if klient.startswith("nexus-mail") else ZRODLO_NEXUS_ONE


def zakup_url(request: Request) -> str:
    """Panel konta w Nexus Home etapu, gdzie wybiera się plan (przedsionek ma własny adres Home).

    Parametr ``z`` wskazuje aplikację, z której klient przyszedł (klient tokenu).
    """
    token = getattr(request.state, "token_oidc", None)
    zrodlo = zrodlo_klienta(token.klient) if token is not None else ZRODLO_NEXUS_ONE
    return f"{request.app.state.settings.home_url.rstrip('/')}/account?z={zrodlo}"


def brak_kredytow(request: Request, komunikat: str) -> OdmowaUslugi:
    return OdmowaUslugi(KOD_BRAK_KREDYTOW, komunikat, zakup_url(request))


async def wymagaj_uslugi(request: Request) -> None:
    """Zależność routerów asystenta i chmury: token Nexus One wymaga aktywnego planu płatnego."""
    token = getattr(request.state, "token_oidc", None)
    if token is not None and not token.nexus_active:
        raise OdmowaUslugi(KOD_BRAK_USLUGI, KOMUNIKAT_BRAK_USLUGI, zakup_url(request))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
