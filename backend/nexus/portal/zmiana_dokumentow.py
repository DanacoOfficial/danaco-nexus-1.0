"""Zapowiedź zmiany regulaminu albo polityki prywatności do wszystkich aktywnych kont klientów.

Regulamin (rozdz. 14) obiecuje wiadomość co najmniej 14 dni przed wejściem zmian w życie.
Wysyłkę uruchamia administrator poleceniem ``nexus.cli zmiana-dokumentow`` — bez ``--wyslij``
polecenie tylko liczy odbiorców. Wiadomości idą przez kolejkę poczty paczkami procesu
roboczego, a klucz jednoznaczności sprawia, że ponowne uruchomienie nikogo nie powiadamia dwa razy.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta
from typing import Any

from sqlalchemy import select

from nexus.api.auth import GOSC_DOMENA
from nexus.db import Database
from nexus.models.portal import PortalUser
from nexus.portal import formaty_poczty as formaty
from nexus.portal import kolejka_poczty

#: Dokument → (mianownik, miejscownik, ścieżka strony).
DOKUMENTY = {
    "regulamin": ("regulamin", "regulaminie", "/portal/regulamin"),
    "prywatnosc": ("polityka prywatności", "polityce prywatności", "/portal/prywatnosc"),
}
WYPRZEDZENIE = timedelta(days=14)
ZMIAN_MAX = 5
DLUGOSC_ZMIANY = 300


class BladZapowiedzi(ValueError):
    """Zapowiedź niezgodna z regulaminem albo z szablonem wiadomości."""


@dataclass(frozen=True)
class Zapowiedz:
    """Co się zmienia, od kiedy i gdzie przeczytać nowe wersje."""

    data_wejscia: date
    dokumenty: dict[str, str]
    zmiany: list[str] = field(default_factory=list)
    odsylacz: str = ""


def sprawdz(zapowiedz: Zapowiedz, dzis: date) -> None:
    """Dokumenty, wersje, lista zmian i co najmniej 14 dni do wejścia w życie."""
    if not zapowiedz.dokumenty:
        raise BladZapowiedzi("Podaj co najmniej jeden dokument: regulamin=WERSJA albo prywatnosc=WERSJA.")
    nieznane = sorted(set(zapowiedz.dokumenty) - set(DOKUMENTY))
    if nieznane:
        raise BladZapowiedzi(f"Nieznane dokumenty: {', '.join(nieznane)}. Dozwolone: regulamin, prywatnosc.")
    if not all(wersja.strip() for wersja in zapowiedz.dokumenty.values()):
        raise BladZapowiedzi("Każdy dokument potrzebuje numeru nowej wersji, np. regulamin=1.3.")
    zmiany = [zmiana.strip() for zmiana in zapowiedz.zmiany if zmiana.strip()]
    if not 1 <= len(zmiany) <= ZMIAN_MAX:
        raise BladZapowiedzi(f"Podaj od 1 do {ZMIAN_MAX} zdań o najważniejszych zmianach (--zmiana).")
    if any(len(zmiana) > DLUGOSC_ZMIANY for zmiana in zmiany):
        raise BladZapowiedzi(f"Zdanie o zmianie może mieć najwyżej {DLUGOSC_ZMIANY} znaków.")
    if zapowiedz.data_wejscia < dzis + WYPRZEDZENIE:
        raise BladZapowiedzi(
            f"Zmiany mogą wejść w życie najwcześniej {dzis + WYPRZEDZENIE:%Y-%m-%d} "
            "(regulamin, rozdz. 14: co najmniej 14 dni od powiadomienia)."
        )


def _wykaz(elementy: list[str]) -> str:
    return elementy[0] if len(elementy) == 1 else f"{', '.join(elementy[:-1])} i {elementy[-1]}"


def zmienne(zapowiedz: Zapowiedz, adres_bazowy: str) -> dict[str, Any]:
    """Zmienne wiadomości ``zmiana-dokumentow`` bez adresu i imienia odbiorcy."""
    kolejnosc = [kod for kod in DOKUMENTY if kod in zapowiedz.dokumenty]
    chwila = datetime.combine(zapowiedz.data_wejscia, time(12), tzinfo=formaty.STREFA)
    pierwszy = DOKUMENTY[kolejnosc[0]][2]
    return {
        "data_krotka": formaty.data_krotka(chwila),
        "data_wejscia": formaty.data(chwila),
        "dokumenty_lista": _wykaz(
            [f"{DOKUMENTY[kod][0]}{formaty.NBSP}{zapowiedz.dokumenty[kod].strip()}" for kod in kolejnosc]
        ),
        "dokumenty_miejscownik": _wykaz([DOKUMENTY[kod][1] for kod in kolejnosc]),
        "link_dokumentu": zapowiedz.odsylacz.strip() or f"{adres_bazowy}{pierwszy}",
        "zmiany": [zmiana.strip() for zmiana in zapowiedz.zmiany if zmiana.strip()],
    }


async def odbiorcy(database: Database) -> list[PortalUser]:
    """Aktywne konta klientów — bez kont próbnych, które nie mają prawdziwego adresu."""
    async with database.session() as session:
        konta = (await session.scalars(select(PortalUser).where(PortalUser.active.is_(True)))).all()
    return [konto for konto in konta if not konto.email.endswith(f"@{GOSC_DOMENA}")]


async def zakolejkuj(database: Database, zapowiedz: Zapowiedz, adres_bazowy: str) -> tuple[int, int]:
    """Dodaje wiadomości do kolejki; zwraca liczbę odbiorców i liczbę nowo dodanych wiadomości."""
    wspolne = zmienne(zapowiedz, adres_bazowy)
    wersje = "+".join(f"{kod}-{wersja.strip()}" for kod, wersja in sorted(zapowiedz.dokumenty.items()))
    konta = await odbiorcy(database)
    dodane = 0
    for konto in konta:
        klucz = f"zmiana-dokumentow:{zapowiedz.data_wejscia.isoformat()}:{wersje}:{konto.id}"
        dane = {"email": konto.email, "imie": formaty.imie(konto.name), **wspolne}
        if await kolejka_poczty.dodaj(database, "zmiana-dokumentow", konto.email, dane, klucz, konto.id):
            dodane += 1
    return len(konta), dodane
