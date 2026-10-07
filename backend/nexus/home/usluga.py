"""Usługa Nexus w aplikacji Nexus One: odmowa 402 i zależność sprawdzająca plan z decyzji Home.

Żądania z tokenem Nexus One przechodzą przez sprawdzenie ``nexus_active`` z ``/api/dostep/ja``;
sesje przeglądarkowe i klucze urządzeń nie są dotykane.
"""

from __future__ import annotations

from fastapi import Request
from fastapi.responses import JSONResponse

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


def zakup_url(request: Request) -> str:
    """Panel konta w Nexus Home etapu, gdzie wybiera się plan (przedsionek ma własny adres Home)."""
    return f"{request.app.state.settings.home_url.rstrip('/')}/konto?z=nexus-one"


def brak_kredytow(request: Request, komunikat: str) -> OdmowaUslugi:
    return OdmowaUslugi(KOD_BRAK_KREDYTOW, komunikat, zakup_url(request))


async def wymagaj_uslugi(request: Request) -> None:
    """Zależność routerów asystenta i chmury: token Nexus One wymaga aktywnego planu płatnego."""
    token = getattr(request.state, "token_oidc", None)
    if token is not None and not token.nexus_active:
        raise OdmowaUslugi(KOD_BRAK_USLUGI, KOMUNIKAT_BRAK_USLUGI, zakup_url(request))
