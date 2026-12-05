# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/mail/document_changes.py
# Responsibility:   Implements document_changes.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Informacja o zmianie regulaminu albo polityki prywatności do wszystkich aktywnych kont.

Nowa wersja dokumentu obowiązuje od publikacji (regulamin, rozdz. 14); wiadomość jest wyłącznie
informacyjna i nie warunkuje wejścia zmiany w życie, więc nie ma wymaganego wyprzedzenia. Wysyłkę
uruchamia administrator poleceniem ``nexus-home-cli zmiana-dokumentow``; bez ``--wyslij`` polecenie tylko
liczy odbiorców. Konto, które ma już w kolejce tę samą informację, nie dostaje jej drugi raz.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from typing import Any

from sqlalchemy import select

from nexus_accounts.account_migration import DOMENA_GOSCI
from nexus_accounts.mail import messages as wiadomosci
from nexus_accounts.mail import queue as kolejka
from nexus_home.config import Settings
from nexus_home.db import Database
from nexus_home.models.accounts import PortalUser
from nexus_home.models.mail import WiadomoscPoczty

KOD = "zmiana-dokumentow"
#: Dokument → (mianownik, miejscownik, ścieżka na stronie dokumentów).
DOKUMENTY = {
    "regulamin": ("regulamin", "regulaminie", "/terms"),
    "prywatnosc": ("polityka prywatności", "polityce prywatności", "/privacy"),
}
#: Jak długo wiadomość informacyjna czeka w kolejce na wysyłkę, zanim traci sens.
WAZNOSC_INFORMACJI = timedelta(days=30)
ZMIAN_MAX = 5
DLUGOSC_ZMIANY = 300


class BladZapowiedzi(ValueError):
    """Informacja niezgodna z szablonem wiadomości."""


@dataclass(frozen=True)
class Zapowiedz:
    #: Dzień, od którego nowa wersja obowiązuje (dzień publikacji albo wcześniejszy).
    data_wejscia: date
    dokumenty: dict[str, str]
    zmiany: list[str] = field(default_factory=list)
    odsylacz: str = ""


def dzis() -> date:
    return datetime.now(wiadomosci.STREFA).date()


def sprawdz(zapowiedz: Zapowiedz, dzien: date) -> None:
    """Dokumenty, wersje, lista zmian i dzień obowiązywania nie późniejszy niż dziś."""
    if not zapowiedz.dokumenty:
        raise BladZapowiedzi("Podaj co najmniej jeden dokument: regulamin=WERSJA albo prywatnosc=WERSJA.")
    nieznane = sorted(set(zapowiedz.dokumenty) - set(DOKUMENTY))
    if nieznane:
        raise BladZapowiedzi(f"Nieznane dokumenty: {', '.join(nieznane)}. Dozwolone: regulamin, prywatnosc.")
    if not all(wersja.strip() for wersja in zapowiedz.dokumenty.values()):
        raise BladZapowiedzi("Każdy dokument potrzebuje numeru nowej wersji, np. regulamin=1.4.")
    zmiany = [zmiana.strip() for zmiana in zapowiedz.zmiany if zmiana.strip()]
    if not 1 <= len(zmiany) <= ZMIAN_MAX:
        raise BladZapowiedzi(f"Podaj od 1 do {ZMIAN_MAX} zdań o najważniejszych zmianach (--zmiana).")
    if any(len(zmiana) > DLUGOSC_ZMIANY for zmiana in zmiany):
        raise BladZapowiedzi(f"Zdanie o zmianie może mieć najwyżej {DLUGOSC_ZMIANY} znaków.")
    if zapowiedz.data_wejscia > dzien:
        raise BladZapowiedzi(
            f"Nowa wersja obowiązuje od publikacji, więc data obowiązywania nie może być późniejsza niż "
            f"{dzien:%Y-%m-%d}."
        )


def _wykaz(elementy: list[str]) -> str:
    return elementy[0] if len(elementy) == 1 else f"{', '.join(elementy[:-1])} i {elementy[-1]}"


def zmienne(zapowiedz: Zapowiedz, settings: Settings) -> dict[str, Any]:
    """Zmienne wiadomości bez adresu i imienia odbiorcy."""
    kolejnosc = [kod for kod in DOKUMENTY if kod in zapowiedz.dokumenty]
    dzien = zapowiedz.data_wejscia
    miesiac = wiadomosci.MIESIACE[dzien.month - 1]
    pierwszy = DOKUMENTY[kolejnosc[0]][2]
    return {
        "data_krotka": f"{dzien.day}{wiadomosci.NBSP}{miesiac}",
        "data_wejscia": f"{dzien.day}{wiadomosci.NBSP}{miesiac} {dzien.year}",
        "dokumenty_lista": _wykaz(
            [f"{DOKUMENTY[kod][0]}{wiadomosci.NBSP}{zapowiedz.dokumenty[kod].strip()}" for kod in kolejnosc]
        ),
        "dokumenty_miejscownik": _wykaz([DOKUMENTY[kod][1] for kod in kolejnosc]),
        "link_dokumentu": zapowiedz.odsylacz.strip() or f"{settings.poczta_adres_dokumentow}{pierwszy}",
        "zmiany": [zmiana.strip() for zmiana in zapowiedz.zmiany if zmiana.strip()],
    }


async def odbiorcy(database: Database) -> list[PortalUser]:
    """Aktywne konta klientów, bez dawnych kont próbnych bez prawdziwego adresu."""
    async with database.session() as session:
        konta = (await session.scalars(select(PortalUser).where(PortalUser.active.is_(True)))).all()
    return [konto for konto in konta if not konto.email.endswith(f"@{DOMENA_GOSCI}")]


async def zakolejkuj(database: Database, zapowiedz: Zapowiedz, settings: Settings) -> tuple[int, int]:
    """Dodaje wiadomości do kolejki; zwraca liczbę odbiorców i liczbę nowo dodanych wiadomości."""
    wspolne = zmienne(zapowiedz, settings)
    konta = await odbiorcy(database)
    wazna_do = datetime.now(wiadomosci.STREFA) + WAZNOSC_INFORMACJI
    async with database.session() as session:
        wczesniejsze = (
            await session.scalars(select(WiadomoscPoczty).where(WiadomoscPoczty.kod == KOD))
        ).all()
        juz_maja = {
            rekord.konto_id
            for rekord in wczesniejsze
            if rekord.zmienne.get("data_wejscia") == wspolne["data_wejscia"]
            and rekord.zmienne.get("dokumenty_lista") == wspolne["dokumenty_lista"]
        }
        nowe = [konto for konto in konta if konto.id not in juz_maja]
        for konto in nowe:
            dane = {"email": konto.email, "imie": wiadomosci.imie(konto.name), **wspolne}
            kolejka.zakolejkuj(session, KOD, konto.email, dane, konto_id=konto.id, wazna_do=wazna_do)
    return len(konta), len(nowe)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
