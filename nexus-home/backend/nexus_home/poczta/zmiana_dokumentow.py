"""Zapowiedź zmiany regulaminu albo polityki prywatności do wszystkich aktywnych kont.

Regulamin (rozdz. 14) obiecuje wiadomość co najmniej 14 dni przed wejściem zmian w życie. Wysyłkę
uruchamia administrator poleceniem ``nexus-home-cli zmiana-dokumentow``; bez ``--wyslij`` polecenie tylko
liczy odbiorców. Konto, które ma już w kolejce tę samą zapowiedź, nie dostaje jej drugi raz.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta
from typing import Any

from sqlalchemy import select

from nexus_home.config import Settings
from nexus_home.db import Database
from nexus_home.models.konta import PortalUser
from nexus_home.models.poczta import WiadomoscPoczty
from nexus_home.poczta import kolejka, wiadomosci
from nexus_home.przeniesienie_planow import DOMENA_GOSCI

KOD = "zmiana-dokumentow"
#: Dokument → (mianownik, miejscownik, ścieżka na stronie dokumentów).
DOKUMENTY = {
    "regulamin": ("regulamin", "regulaminie", "/regulamin"),
    "prywatnosc": ("polityka prywatności", "polityce prywatności", "/prywatnosc"),
}
WYPRZEDZENIE = timedelta(days=14)
ZMIAN_MAX = 5
DLUGOSC_ZMIANY = 300


class BladZapowiedzi(ValueError):
    """Zapowiedź niezgodna z regulaminem albo z szablonem wiadomości."""


@dataclass(frozen=True)
class Zapowiedz:
    data_wejscia: date
    dokumenty: dict[str, str]
    zmiany: list[str] = field(default_factory=list)
    odsylacz: str = ""


def dzis() -> date:
    return datetime.now(wiadomosci.STREFA).date()


def sprawdz(zapowiedz: Zapowiedz, dzien: date) -> None:
    """Dokumenty, wersje, lista zmian i co najmniej 14 dni do wejścia w życie."""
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
    if zapowiedz.data_wejscia < dzien + WYPRZEDZENIE:
        raise BladZapowiedzi(
            f"Zmiany mogą wejść w życie najwcześniej {dzien + WYPRZEDZENIE:%Y-%m-%d} "
            "(regulamin, rozdz. 14: co najmniej 14 dni od powiadomienia)."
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
    wazna_do = datetime.combine(zapowiedz.data_wejscia, time(0), tzinfo=wiadomosci.STREFA)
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
