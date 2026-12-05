# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/oidc/clients.py
# Responsibility:   Implements clients.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Klienci publiczni dostawcy OIDC i zakresy.

Wykaz jest w kodzie, a nie w bazie: to aplikacje pierwszej strony. Adresy powrotu Nexus One
wynikają z wystawcy etapu (produkcja, przedsionek); witryna Nexusa liczy je od adresu aplikacji
etapu (``DANACO_NEXUS_1_HOME_ADDRESSES_APP``); Nexus Mail działa pod własnymi adresami, więc jego adresy
powrotu i wylogowania podaje konfiguracja etapu (``DANACO_NEXUS_1_HOME_OIDC_ADDRESSES_CLIENTS``).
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

#: Aplikacje Nexus, o których dostęp konta można zapytać Home (``/api/access``).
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
    #: Ścieżka powrotu względem wystawcy (albo adresu ``aplikacja``); ``None`` — adresy powrotu
    #: i wylogowania z konfiguracji etapu.
    sciezka_powrotu: str | None = None
    #: Aplikacja z ``DANACO_NEXUS_1_HOME_ADDRESSES_APP``, od której adresu liczą się ścieżki klienta.
    aplikacja: str = ""
    #: Dodatkowa ścieżka powrotu po wylogowaniu (obok ścieżki powrotu).
    sciezka_po_wylogowaniu: str = ""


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
        Klient("nexus-web", "Nexus", "/api/auth/home/return", aplikacja="nexus", sciezka_po_wylogowaniu="/"),
        Klient("nexus-mail-web", "Nexus Mail"),
        Klient("nexus-mail-account-center", "Nexus Mail: skrzynki"),
        Klient("nexus-mail-admin", "Nexus Mail: administracja"),
        Klient("nexus-mail-desktop", "Nexus Mail na komputer"),
        Klient("nexus-mail-mobile", "Nexus Mail na telefon"),
    )
}


def adresy_klienta(
    klient: Klient,
    wystawca: str,
    skonfigurowane: dict[str, AdresyKlienta],
    adresy_aplikacji: dict[str, str] | None = None,
) -> AdresyKlienta:
    """Adresy klienta etapu; klient bez adresu aplikacji albo wpisu w konfiguracji nie ma żadnych."""
    if klient.sciezka_powrotu is not None:
        baza = (adresy_aplikacji or {}).get(klient.aplikacja, "") if klient.aplikacja else wystawca
        if not baza:
            return AdresyKlienta((), ())
        powrot = baza + klient.sciezka_powrotu
        if klient.sciezka_po_wylogowaniu:
            return AdresyKlienta((powrot,), (powrot, baza + klient.sciezka_po_wylogowaniu))
        return AdresyKlienta((powrot,), (powrot,))
    return skonfigurowane.get(klient.client_id, AdresyKlienta((), ()))


def odbiorcy(zakresy: set[str] | frozenset[str]) -> list[str]:
    """Odbiorcy access tokenu wynikający z zakresów (bez zasobowych — API Nexusa)."""
    wynik = [aud for aud, przyjmowane in ZASOBY.items() if przyjmowane & zakresy]
    return wynik or [AUD_API]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
