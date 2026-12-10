# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/account_events.py
# Responsibility:   Implements account_events.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Interfejs kont dla planów i płatności: moduły kont wołają zdarzenia, płatności rejestrują obsługę.

Moduły kont nie importują ``platnosci``: usunięcie konta i eksport danych przechodzą przez obsługi
zarejestrowane tu przez pakiet płatności (``nexus_home.payments.account_events``). Bez pakietu
płatności (program kont osobno) lista obsług jest pusta.
"""

from __future__ import annotations

import inspect
import uuid
from collections.abc import Awaitable, Callable
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from nexus_home.db import Database

ObslugaUsuniecia = Callable[[AsyncSession, uuid.UUID], Awaitable[None]]
ObslugaAktywacji = Callable[[AsyncSession], None]
SekcjaEksportu = Callable[[Database, uuid.UUID], Awaitable[Any]]
DostawcaEksportu = Callable[[Database, uuid.UUID], Awaitable[dict[str, Any]]]

_obslugi_usuniecia: list[ObslugaUsuniecia] = []
_obslugi_aktywacji: list[ObslugaAktywacji] = []
_sekcje_eksportu: dict[str, SekcjaEksportu] = {}
_dostawcy_eksportu: list[DostawcaEksportu] = []


def przy_usunieciu_konta(obsluga: ObslugaUsuniecia) -> ObslugaUsuniecia:
    """Rejestruje obsługę wołaną w transakcji usunięcia konta, przed usunięciem wiersza konta."""
    if obsluga not in _obslugi_usuniecia:
        _obslugi_usuniecia.append(obsluga)
    return obsluga


async def konto_usuwane(session: AsyncSession, konto_id: uuid.UUID) -> None:
    for obsluga in list(_obslugi_usuniecia):
        await obsluga(session, konto_id)


def przy_aktywacji_konta(obsluga: ObslugaAktywacji) -> ObslugaAktywacji:
    """Rejestruje obsługę pierwszej aktywacji konta (pierwsze logowanie aplikacji), w tej samej transakcji."""
    if obsluga not in _obslugi_aktywacji:
        _obslugi_aktywacji.append(obsluga)
    return obsluga


def konto_aktywowane(session: AsyncSession) -> None:
    for obsluga in list(_obslugi_aktywacji):
        obsluga(session)


def sekcja_eksportu(nazwa: str) -> Callable[[SekcjaEksportu], SekcjaEksportu]:
    """Rejestruje sekcję eksportu danych konta (RODO art. 20) pod kluczem ``nazwa``."""

    def rejestruj(funkcja: SekcjaEksportu) -> SekcjaEksportu:
        _sekcje_eksportu[nazwa] = funkcja
        return funkcja

    return rejestruj


def export_provider(obsluga: DostawcaEksportu) -> DostawcaEksportu:
    """Rejestruje dostawcę wielu sekcji eksportu naraz (program kont pyta Home o sekcje rozliczeń)."""
    return _dopisz(_dostawcy_eksportu, obsluga)


async def sekcje_eksportu(database: Database, konto_id: uuid.UUID) -> dict[str, Any]:
    sekcje = {nazwa: await funkcja(database, konto_id) for nazwa, funkcja in _sekcje_eksportu.items()}
    for dostawca in list(_dostawcy_eksportu):
        sekcje.update(await dostawca(database, konto_id))
    return sekcje


class BladPlanu(ValueError):
    """Plan wskazany przy rejestracji albo dla konta startowego nie istnieje lub nie pasuje."""


class UsuniecieWstrzymane(RuntimeError):
    """Obsługa przed usunięciem konta (jak zakończenie subskrypcji) nie powiodła się; konto zostaje."""


class UslugaNiedostepna(RuntimeError):
    """Usługa, o którą pyta moduł kont (na przykład organizacje w Nexusie), nie odpowiedziała."""


class UslugaWylaczona(UslugaNiedostepna):
    """Usługa nie jest skonfigurowana na tym etapie; to stan wdrożenia, a nie awaria."""


NIEDOSTEPNE = "Ta część konta jest chwilowo niedostępna. Spróbuj ponownie za chwilę."

PolaProfilu = Callable[[Database, uuid.UUID], Awaitable[dict[str, Any]]]
SekcjaPodsumowania = Callable[[Database, uuid.UUID], Awaitable[list[str]]]
ObslugaRejestracji = Callable[[AsyncSession, str], None]
ObslugaZadania = Callable[[Any, uuid.UUID], Awaitable[None]]
WyborPlanu = Callable[[str, str], Any]
OrganizacjaKonta = Callable[..., Awaitable["dict[str, Any] | None"]]

_pola_profilu: list[PolaProfilu] = []
_sekcje_podsumowania: list[SekcjaPodsumowania] = []
_obslugi_rejestracji: list[ObslugaRejestracji] = []
_przed_usunieciem: list[ObslugaZadania] = []
_po_zmianie_danych: list[ObslugaZadania] = []
_uslugi: dict[str, Any] = {}


def _dopisz(lista: list[Any], obsluga: Any) -> Any:
    if obsluga not in lista:
        lista.append(obsluga)
    return obsluga


def pola_profilu(obsluga: PolaProfilu) -> PolaProfilu:
    """Rejestruje pola dopisywane do profilu konta w panelu (na przykład plan obowiązujący)."""
    return _dopisz(_pola_profilu, obsluga)


async def profil_uzupelnij(database: Database, konto_id: uuid.UUID, dane: dict[str, Any]) -> dict[str, Any]:
    for obsluga in list(_pola_profilu):
        dane.update(await obsluga(database, konto_id))
    return dane


def sekcja_podsumowania(obsluga: SekcjaPodsumowania) -> SekcjaPodsumowania:
    """Rejestruje wiersze podsumowania konta dla administratora (``nexus-home-cli konto pokaz``)."""
    return _dopisz(_sekcje_podsumowania, obsluga)


async def podsumowanie(database: Database, konto_id: uuid.UUID) -> list[str]:
    return [wiersz for obsluga in list(_sekcje_podsumowania) for wiersz in await obsluga(database, konto_id)]


def przy_rejestracji(obsluga: ObslugaRejestracji) -> ObslugaRejestracji:
    """Rejestruje obsługę założenia konta (formularz albo SSO) w transakcji zapisu; drugi argument to kod
    planu wybranego w formularzu (pusty, gdy go nie wybrano)."""
    return _dopisz(_obslugi_rejestracji, obsluga)


def konto_zarejestrowane(session: AsyncSession, plan: str = "") -> None:
    for obsluga in list(_obslugi_rejestracji):
        obsluga(session, plan)


def przed_usunieciem_konta(obsluga: ObslugaZadania) -> ObslugaZadania:
    """Rejestruje obsługę wołaną poza transakcją przed usunięciem konta przez klienta (argumenty: żądanie
    HTTP, konto); ``UsuniecieWstrzymane`` zatrzymuje usunięcie."""
    return _dopisz(_przed_usunieciem, obsluga)


async def konto_przed_usunieciem(zadanie: Any, konto_id: uuid.UUID) -> None:
    for obsluga in list(_przed_usunieciem):
        await obsluga(zadanie, konto_id)


def po_zmianie_danych(obsluga: ObslugaZadania) -> ObslugaZadania:
    """Rejestruje obsługę zmiany danych konta (nazwa, firma, adres) — na przykład synchronizację nabywcy."""
    return _dopisz(_po_zmianie_danych, obsluga)


async def dane_konta_zmienione(zadanie: Any, konto_id: uuid.UUID) -> None:
    for obsluga in list(_po_zmianie_danych):
        await obsluga(zadanie, konto_id)


def ustaw_wybor_planu(funkcja: WyborPlanu) -> WyborPlanu:
    """Rejestruje funkcję ``(kod, okres)`` → plan płatny do zakupu po rejestracji albo ``None``."""
    _uslugi["wybor_planu"] = funkcja
    return funkcja


async def plan_do_zakupu(kod: str, okres: str) -> dict[str, str] | None:
    funkcja = _uslugi.get("wybor_planu")
    if funkcja is None:
        return None
    wynik = funkcja(kod, okres)
    return await wynik if inspect.isawaitable(wynik) else wynik


def ustaw_plany_startowe(
    plany: tuple[str, ...],
    aktualny: Callable[[Database, uuid.UUID], Awaitable[str]],
    nadaj: Callable[[Database, uuid.UUID, str], Awaitable[str]],
) -> None:
    """Rejestruje plany kont startowych: dozwolone kody, odczyt planu konta i jego nadanie (zwraca opis)."""
    _uslugi["plany_startowe"] = (plany, aktualny, nadaj)


def plany_startowe() -> tuple[str, ...]:
    return _uslugi["plany_startowe"][0] if "plany_startowe" in _uslugi else ()


async def plan_startowy(database: Database, konto_id: uuid.UUID) -> str:
    if "plany_startowe" not in _uslugi:
        raise BladPlanu("Plany kont startowych nie są dostępne w tym programie.")
    return await _uslugi["plany_startowe"][1](database, konto_id)


async def nadaj_plan_startowy(database: Database, konto_id: uuid.UUID, plan: str) -> str:
    if "plany_startowe" not in _uslugi:
        raise BladPlanu("Plany kont startowych nie są dostępne w tym programie.")
    return await _uslugi["plany_startowe"][2](database, konto_id, plan)


def ustaw_organizacje_konta(funkcja: OrganizacjaKonta) -> OrganizacjaKonta:
    """Rejestruje odczyt organizacji konta w Nexusie: ``(settings, konto, email, nazwa, transport)`` →
    opis organizacji albo ``None``; ``UslugaNiedostepna`` przy błędzie usługi."""
    _uslugi["organizacja"] = funkcja
    return funkcja


def unregister(obsluga: Any) -> None:
    """Usuwa obsługę ze wszystkich rejestrów (program kont przy odłączeniu od Home)."""
    listy = (
        _obslugi_usuniecia,
        _obslugi_aktywacji,
        _dostawcy_eksportu,
        _pola_profilu,
        _sekcje_podsumowania,
        _obslugi_rejestracji,
        _przed_usunieciem,
        _po_zmianie_danych,
    )
    for lista in listy:
        while obsluga in lista:
            lista.remove(obsluga)
    for rejestr in (_sekcje_eksportu, _uslugi):
        for klucz in [klucz for klucz, wartosc in rejestr.items() if wartosc is obsluga]:
            del rejestr[klucz]


async def organizacja_konta(
    settings: Any, konto_id: uuid.UUID, email: str, nazwa: str, transport: Any = None
) -> dict[str, Any] | None:
    funkcja = _uslugi.get("organizacja")
    if funkcja is None:
        raise UslugaNiedostepna(NIEDOSTEPNE)
    return await funkcja(settings, konto_id, email, nazwa, transport)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
