"""Usługa Nexus w aplikacji Nexus One: odmowa 402 i zależność sprawdzająca plan.

Żądania z tokenem OIDC (Bearer) przechodzą tu przez sprawdzenie aktywnego planu płatnego;
sesje przeglądarkowe i klucze urządzeń nie są dotykane.
"""

from __future__ import annotations

from fastapi import Request
from fastapi.responses import JSONResponse

from nexus.oidc.roszczenia import plan_i_aktywnosc
from nexus.oidc.tokeny import wystawca

KOD_BRAK_USLUGI = "wymagana_usluga_nexus"
KOD_BRAK_KREDYTOW = "brak_kredytow"
KOMUNIKAT_BRAK_USLUGI = "Ta funkcja wymaga aktywnego planu Nexus. Wybierz plan na stronie Nexusa."


class OdmowaUslugi(Exception):
    """Odmowa 402 dla tokenu OIDC: brak aktywnego planu albo wyczerpane kredyty."""

    def __init__(self, kod: str, komunikat: str, zakup_url: str) -> None:
        super().__init__(komunikat)
        self.kod, self.komunikat, self.zakup_url = kod, komunikat, zakup_url

    def odpowiedz(self) -> JSONResponse:
        return JSONResponse(
            {"kod": self.kod, "zakup_url": self.zakup_url, "komunikat": self.komunikat},
            status_code=402,
            headers={"Cache-Control": "no-store"},
        )


def zakup_url(request: Request) -> str:
    """Adres zakupu planu na domenie wystawcy etapu (przedsionek ma własny)."""
    return f"{wystawca(request.app.state.settings)}/portal/cennik?z=nexus-one"


def brak_kredytow(request: Request, komunikat: str) -> OdmowaUslugi:
    return OdmowaUslugi(KOD_BRAK_KREDYTOW, komunikat, zakup_url(request))


async def wymagaj_uslugi(request: Request) -> None:
    """Zależność routerów asystenta i chmury: token OIDC wymaga aktywnego planu płatnego."""
    if getattr(request.state, "token_oidc", None) is None:
        return
    usluga = await plan_i_aktywnosc(request.app.state.database, request.state.token_oidc.owner_id)
    if not usluga.aktywna:
        raise OdmowaUslugi(KOD_BRAK_USLUGI, KOMUNIKAT_BRAK_USLUGI, zakup_url(request))
