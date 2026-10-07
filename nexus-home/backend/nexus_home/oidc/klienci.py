"""Klienci publiczni dostawcy OIDC i zakresy.

Wykaz jest w kodzie, a nie w bazie: to dwie aplikacje pierwszej strony, a ich adresy
przekierowań wynikają z wystawcy etapu (produkcja, przedsionek).
"""

from __future__ import annotations

from dataclasses import dataclass

ZAKRESY = (
    "openid",
    "email",
    "profile",
    "offline_access",
    "nexus.sync",
    "nexus.assistant",
    "nexus.cloud",
    "nexus.browser_policy",
    "nexus.calendar",
)

#: Aplikacje Nexus, o których dostęp konta można zapytać Home (``/api/dostep``).
APLIKACJE = ("nexus", "nexus-one", "nexus-mail")

#: Odbiorcy access tokenu (``aud``) i zakresy, które każdy z nich przyjmuje.
AUD_API = "nexus-api"
AUD_SYNC = "nexus-one-sync"
ZASOBY: dict[str, frozenset[str]] = {
    AUD_API: frozenset({"nexus.assistant", "nexus.cloud", "nexus.browser_policy", "nexus.calendar"}),
    AUD_SYNC: frozenset({"nexus.sync"}),
}


@dataclass(frozen=True)
class Klient:
    client_id: str
    nazwa: str
    sciezka_powrotu: str

    def redirect_uri(self, wystawca: str) -> str:
        return wystawca + self.sciezka_powrotu


KLIENCI: dict[str, Klient] = {
    klient.client_id: klient
    for klient in (
        Klient("nexus-one-desktop", "Nexus One", "/oauth/nexus-one/callback"),
        Klient("nexus-one-android", "Nexus One na Androida", "/oauth/nexus-one/android"),
    )
}


def odbiorcy(zakresy: set[str] | frozenset[str]) -> list[str]:
    """Odbiorcy access tokenu wynikający z zakresów (bez zasobowych — API Nexusa)."""
    wynik = [aud for aud, przyjmowane in ZASOBY.items() if przyjmowane & zakresy]
    return wynik or [AUD_API]
