# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/data_export.py
# Responsibility:   Implements data_export.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Eksport danych konta w formacie JSON (RODO art. 20): to, co o koncie przechowuje Nexus Home.

Eksport obejmuje profil, zgody z wersjami dokumentów, subskrypcję i faktury, aplikacje zalogowane kontem,
sesje przeglądarki, stan drugiego składnika (bez sekretów i kodów), połączenia z kontami zewnętrznymi,
dziennik bezpieczeństwa oraz księgę kredytów. Nie zawiera skrótu hasła ani tokenów. Dane, które prowadzą
same aplikacje (rozmowy i pliki Nexusa, dane synchronizacji Nexus One, skrzynki Nexus Mail), eksportuje
aplikacja, w której powstały.
"""

from __future__ import annotations

from datetime import datetime
from typing import Any

from sqlalchemy import select

from nexus_accounts import accounts as konta
from nexus_accounts import security_log as dziennik_bezpieczenstwa
from nexus_accounts import sso
from nexus_accounts.two_factor import services as dwuetapowe
from nexus_home import account_events
from nexus_home.db import Database, utcnow
from nexus_home.models.accounts import PortalSession, PortalUser
from nexus_home.models.consents import PortalZgoda
from nexus_home.models.oidc import OidcUrzadzenie

#: Ile ostatnich wpisów dziennika bezpieczeństwa trafia do eksportu.
WPISOW_DZIENNIKA = 1000
UWAGA_O_APLIKACJACH = (
    "Dane prowadzone przez aplikacje Nexus, Nexus One i Nexus Mail pobierzesz w tych aplikacjach."
)


def _czas(wartosc: datetime | None) -> str | None:
    return wartosc.isoformat() if wartosc else None


async def zbierz(database: Database, user: PortalUser) -> dict[str, Any]:
    """Wszystkie dane konta przechowywane w Nexus Home jako słownik gotowy do zapisu w JSON."""
    async with database.session() as session:
        zgody = (
            await session.scalars(
                select(PortalZgoda).where(PortalZgoda.user_id == user.id).order_by(PortalZgoda.created_at)
            )
        ).all()
        urzadzenia = (
            await session.scalars(
                select(OidcUrzadzenie)
                .where(OidcUrzadzenie.owner_id == user.id)
                .order_by(OidcUrzadzenie.utworzone_at)
            )
        ).all()
        sesje = (
            await session.scalars(
                select(PortalSession)
                .where(PortalSession.user_id == user.id)
                .order_by(PortalSession.created_at)
            )
        ).all()
        drugi_skladnik = await dwuetapowe.stan(session, user.id)
        klucze_dostepu = await dwuetapowe.klucze_dostepu(session, user.id)
    dziennik = await dziennik_bezpieczenstwa.ostatnie(database, user.id, WPISOW_DZIENNIKA)
    async with database.session() as session:
        polaczenia = await sso.powiazania_konta(session, user.id)
    return {
        "wygenerowano": utcnow().isoformat(),
        "uwaga": UWAGA_O_APLIKACJACH,
        "konto": konta.profil(user),
        "zgody": [
            {
                "rodzaj": zgoda.rodzaj,
                "regulamin_wersja": zgoda.regulamin_wersja,
                "polityka_wersja": zgoda.polityka_wersja,
                "tresc": zgoda.tresc,
                "kiedy": zgoda.created_at.isoformat(),
            }
            for zgoda in zgody
        ],
        "aplikacje_zalogowane": [
            {
                "nazwa": urzadzenie.nazwa,
                "aplikacja": urzadzenie.klient,
                "zalogowano": urzadzenie.utworzone_at.isoformat(),
                "ostatnio_uzyta": urzadzenie.ostatnio_at.isoformat(),
                "wylogowana": _czas(urzadzenie.cofniete_at),
            }
            for urzadzenie in urzadzenia
        ],
        "sesje_przegladarki": [
            {
                "zalozona": sesja.created_at.isoformat(),
                "ostatnia_aktywnosc": sesja.last_seen_at.isoformat(),
                "wygasa": sesja.expires_at.isoformat(),
                "adres_ip": sesja.ip_address,
                "przegladarka": sesja.user_agent,
            }
            for sesja in sesje
        ],
        "drugi_skladnik": {
            "aplikacja_uwierzytelniajaca": drugi_skladnik["totp_wlaczone"],
            "kodow_zapasowych_pozostalo": drugi_skladnik["kodow_zapasowych"],
            "klucze_dostepu": [
                {
                    "nazwa": klucz.nazwa,
                    "synchronizowany": klucz.synchronizowany,
                    "dodany": klucz.created_at.isoformat(),
                    "ostatnio_uzyty": _czas(klucz.ostatnio_at),
                }
                for klucz in klucze_dostepu
            ],
        },
        "polaczenia_zewnetrzne": [
            {
                "dostawca": polaczenie.dostawca,
                "adres_dostawcy": polaczenie.email,
                "polaczono": polaczenie.utworzone_at.isoformat(),
                "ostatnie_logowanie": _czas(polaczenie.ostatnie_logowanie_at),
            }
            for polaczenie in polaczenia
        ],
        "dziennik_bezpieczenstwa": [dziennik_bezpieczenstwa.opis_wpisu(wpis) for wpis in dziennik],
        **await account_events.sekcje_eksportu(database, user.id),
    }

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
