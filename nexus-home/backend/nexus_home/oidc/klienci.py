"""Klienci publiczni dostawcy OIDC i zakresy.

Wykaz jest w kodzie, a nie w bazie: to aplikacje pierwszej strony. Adresy powrotu Nexus One
wynikają z wystawcy etapu (produkcja, przedsionek); Nexus Mail działa pod własnymi adresami,
więc jego adresy powrotu i wylogowania podaje konfiguracja etapu
(``NEXUS_HOME_OIDC_ADRESY_KLIENTOW``).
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
    "nexus.mail",
)

#: Aplikacje Nexus, o których dostęp konta można zapytać Home (``/api/dostep``).
APLIKACJE = ("nexus", "nexus-one", "nexus-mail")

#: Odbiorcy access tokenu (``aud``) i zakresy, które każdy z nich przyjmuje.
AUD_API = "nexus-api"
AUD_SYNC = "nexus-one-sync"
AUD_POCZTA = "nexus-mail"
ZASOBY: dict[str, frozenset[str]] = {
    AUD_API: frozenset({"nexus.assistant", "nexus.cloud", "nexus.browser_policy", "nexus.calendar"}),
    AUD_SYNC: frozenset({"nexus.sync"}),
    AUD_POCZTA: frozenset({"nexus.mail"}),
}


@dataclass(frozen=True)
class Klient:
    client_id: str
    nazwa: str
    #: Ścieżka powrotu względem wystawcy; ``None`` — adresy powrotu i wylogowania z konfiguracji etapu.
    sciezka_powrotu: str | None = None


@dataclass(frozen=True)
class AdresyKlienta:
    """Dozwolone ``redirect_uri`` i ``post_logout_redirect_uri`` klienta (porównanie dokładne)."""

    powrot: tuple[str, ...]
    wylogowanie: tuple[str, ...] = ()


KLIENCI: dict[str, Klient] = {
    klient.client_id: klient
    for klient in (
        Klient("nexus-one-desktop", "Nexus One", "/oauth/nexus-one/callback"),
        Klient("nexus-one-android", "Nexus One na Androida", "/oauth/nexus-one/android"),
        Klient("nexus-mail-web", "Nexus Mail"),
        Klient("nexus-mail-account-center", "Nexus Mail: skrzynki"),
        Klient("nexus-mail-admin", "Nexus Mail: administracja"),
        Klient("nexus-mail-mobile", "Nexus Mail na telefon"),
    )
}


def adresy_klienta(klient: Klient, wystawca: str, skonfigurowane: dict[str, AdresyKlienta]) -> AdresyKlienta:
    """Adresy klienta etapu; klient z adresami z konfiguracji, którego w niej brak, nie ma żadnych."""
    if klient.sciezka_powrotu is not None:
        powrot = wystawca + klient.sciezka_powrotu
        return AdresyKlienta((powrot,), (powrot,))
    return skonfigurowane.get(klient.client_id, AdresyKlienta((), ()))


def odbiorcy(zakresy: set[str] | frozenset[str]) -> list[str]:
    """Odbiorcy access tokenu wynikający z zakresów (bez zasobowych — API Nexusa)."""
    wynik = [aud for aud, przyjmowane in ZASOBY.items() if przyjmowane & zakresy]
    return wynik or [AUD_API]
