"""Wiadomości aktywacyjne: pierwszy krok w powitaniu, przypomnienia bez zadania, bilans okresu próbnego.

Wszystko działa wyłącznie przy ``NEXUS_PORTAL_POCZTA_AKTYWACYJNA=1`` (domyślnie wyłączone — treści
czekają na akceptację właściciela). Przy wyłączonym przełączniku wiadomości wyglądają jak dotąd:
``potwierdzenie-adresu`` i ``okres-probny-konczy-sie`` dostają puste zmienne, a pętla przypomnień
kończy się od razu.

* **Pierwszy krok** — powitanie (``potwierdzenie-adresu`` przy rejestracji) ma odsyłacz do aplikacji
  z wpisanym przykładowym poleceniem (``/czat?tekst=…``: nowa rozmowa z poleceniem w polu wiadomości;
  niezalogowany widzi logowanie i wraca pod ten sam adres). Przykład z gotowymi plikami (S34) go zastąpi.
* **Przypomnienia** — ``pierwsze-zadanie`` 24 i 72 godziny po rejestracji, gdy konto nie ma żadnego
  zadania. Idą przez kolejkę poczty z kluczem jednoznaczności, więc konto dostaje każde najwyżej raz.
  Okno rejestracji jest ograniczone z obu stron: włączenie przełącznika nie wypuści przypomnień do
  kont założonych tygodnie temu. Pętla jest „tylko dla produkcji” (``nexus.worker``): przedsionek
  dzieli bazę z produkcją, a wiadomość z nowym kodem podjęta przez proces w starszej wersji skończyłaby
  się błędem szablonu.
* **Bilans próby** — ``okres-probny-konczy-sie`` mówi, ile zadań Nexus wykonał w okresie próbnym,
  a przy zerze daje odsyłacz do przykładu.

„Zadanie” to przebieg agenta w rozmowie konta albo wpis „przebieg” w księdze kredytów konta (ten
sam znacznik co zdarzenie lejka ``pierwsze_zadanie``). Obie drogi są potrzebne: praca członka grupy
schodzi z konta założyciela, a szybka akcja rozszerzenia nie ma rozmowy.
"""

from __future__ import annotations

import logging
import uuid
from datetime import datetime, timedelta
from typing import Any
from urllib.parse import urlencode

from sqlalchemy import func, select

from nexus.config import Settings, get_settings
from nexus.db import Conversation, Database, Run, utcnow
from nexus.models.portal import PortalUser
from nexus.portal import formaty_poczty as formaty
from nexus.portal import kolejka_poczty
from nexus.portal.ustawienia import PortalSettings, portal_settings

# ``nexus.api.auth`` i pakiet płatności importowane w funkcjach: moduł ładuje API (portal) i proces
# roboczy, a import pakietu płatności na poziomie modułu dał już raz cykl (tests/test_importy.py).

logger = logging.getLogger("nexus.portal.poczta")

#: Polecenie przykładu: bez własnego pliku, krótka i tania praca, wynik w pliku (Word). Treść dla klienta —
#: do akceptacji właściciela; ten sam tekst stoi w przykładzie zmiennej ``tools/poczta/tresci.py``.
PRZYKLADOWE_POLECENIE = (
    "Napisz pismo do wspólnoty mieszkaniowej z prośbą o naprawę domofonu. "
    "Przygotuj je w Wordzie, z miejscem na moje dane i podpis."
)
#: Przypomnienia o pierwszym zadaniu: po jakim czasie od rejestracji i znacznik w kluczu kolejki.
PRZYPOMNIENIA: tuple[tuple[timedelta, str], ...] = (
    (timedelta(hours=24), "24h"),
    (timedelta(hours=72), "72h"),
)
#: Jak długo po terminie przypomnienie jeszcze wychodzi (proces roboczy stał, przełącznik włączono później).
OKNO = timedelta(hours=24)
#: Co ile sekund pętla procesu roboczego szuka kont do przypomnienia.
CO_SEKUND = 3600.0
KOD_PRZYPOMNIENIA = "pierwsze-zadanie"
#: Status przebiegu zakończonego powodzeniem (``nexus.agent.runner``).
ZADANIE_WYKONANE = "done"


def wlaczona(portal: PortalSettings | None = None) -> bool:
    """Czy wiadomości aktywacyjne są włączone (``NEXUS_PORTAL_POCZTA_AKTYWACYJNA``)."""
    return (portal or portal_settings(get_settings())).poczta_aktywacyjna


def odsylacz_przykladu(portal: PortalSettings) -> str:
    """Aplikacja z przykładowym poleceniem w polu nowej wiadomości (``frontend/src/share.ts``)."""
    return f"{portal.base_url}/czat?{urlencode({'tekst': PRZYKLADOWE_POLECENIE})}"


def pierwszy_krok(portal: PortalSettings) -> str:
    """Zmienna ``link_przykladu`` powitania: odsyłacz albo pusty napis (blok znika z wiadomości)."""
    return odsylacz_przykladu(portal) if portal.poczta_aktywacyjna else ""


async def ma_zadanie(database: Database, konto: uuid.UUID) -> bool:
    """Czy konto zleciło już jakiekolwiek zadanie (przebieg w swojej rozmowie albo wpis „przebieg”)."""
    from nexus.platnosci.kredyty import RuchKredytow

    async with database.session() as session:
        przebieg = await session.scalar(
            select(Run.id)
            .join(Conversation, Conversation.id == Run.conversation_id)
            .where(Conversation.owner_id == konto)
            .limit(1)
        )
        if przebieg is not None:
            return True
        wpis = await session.scalar(
            select(RuchKredytow.id)
            .where(RuchKredytow.owner_id == konto, RuchKredytow.powod == "przebieg")
            .limit(1)
        )
    return wpis is not None


async def zadania_wykonane(database: Database, konto: uuid.UUID, od: datetime | None) -> int:
    """Ile zadań konta zakończyło się powodzeniem od chwili ``od`` (bez niej — od początku)."""
    warunki = [Conversation.owner_id == konto, Run.status == ZADANIE_WYKONANE]
    if od is not None:
        warunki.append(Run.created_at >= od)
    async with database.session() as session:
        liczba = await session.scalar(
            select(func.count(Run.id))
            .join(Conversation, Conversation.id == Run.conversation_id)
            .where(*warunki)
        )
    return int(liczba or 0)


async def bilans_proby(database: Database, konto: uuid.UUID, od: datetime | None) -> dict[str, str]:
    """Zmienne ``zadania_opis`` i ``link_przykladu`` przypomnienia o końcu okresu próbnego.

    Przy wyłączonym przełączniku obie są puste — wiadomość wygląda jak dotąd. Po włączeniu: liczba
    zadań z odmianą („3 zadania”) albo, gdy zadań nie było, odsyłacz do przykładu.
    """
    portal = portal_settings(get_settings())
    if not portal.poczta_aktywacyjna:
        return {"zadania_opis": "", "link_przykladu": ""}
    liczba = await zadania_wykonane(database, konto, od)
    if liczba:
        return {
            "zadania_opis": formaty.liczebnik(liczba, "zadanie", "zadania", "zadań"),
            "link_przykladu": "",
        }
    return {"zadania_opis": "", "link_przykladu": odsylacz_przykladu(portal)}


async def _konta_do_przypomnienia(database: Database, od: datetime, do: datetime) -> list[PortalUser]:
    """Konta klientów zarejestrowane w oknie, aktywne, z potwierdzonym adresem (bez kont próbnych)."""
    from nexus.api.auth import GOSC_DOMENA

    async with database.session() as session:
        return list(
            (
                await session.scalars(
                    select(PortalUser).where(
                        PortalUser.created_at > od,
                        PortalUser.created_at <= do,
                        PortalUser.active.is_(True),
                        PortalUser.email_confirmed_at.is_not(None),
                        PortalUser.email.not_like(f"%@{GOSC_DOMENA}"),
                    )
                )
            ).all()
        )


async def przypomnienia_o_pierwszym_zadaniu(
    settings: Settings, database: Database, teraz: datetime | None = None
) -> dict[str, int]:
    """Krok pętli: przypomnienia 24 h i 72 h po rejestracji dla kont bez zadania.

    Zwraca liczbę wiadomości dodanych do kolejki według terminu; przy wyłączonym przełączniku — nic.
    """
    portal = portal_settings(settings)
    if not portal.poczta_aktywacyjna:
        return {}
    teraz = teraz or utcnow()
    wynik: dict[str, int] = {}
    ostatni = PRZYPOMNIENIA[-1][1]
    for po, znacznik in PRZYPOMNIENIA:
        for konto in await _konta_do_przypomnienia(database, teraz - po - OKNO, teraz - po):
            klucz = f"{KOD_PRZYPOMNIENIA}:{konto.id}:{znacznik}"
            if await kolejka_poczty.jest(database, klucz) or await ma_zadanie(database, konto.id):
                continue
            zmienne: dict[str, Any] = {
                "email": konto.email,
                "imie": formaty.imie(konto.name),
                "link_przykladu": odsylacz_przykladu(portal),
                "ostatnie": znacznik == ostatni,
            }
            if await kolejka_poczty.zakolejkuj(
                database, KOD_PRZYPOMNIENIA, konto.email, zmienne, klucz, konto.id
            ):
                wynik[znacznik] = wynik.get(znacznik, 0) + 1
    if wynik:
        logger.info("Przypomnienia o pierwszym zadaniu w kolejce: %s", wynik)
    return wynik
