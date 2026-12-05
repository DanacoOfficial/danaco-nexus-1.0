# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/likeness.py
# Responsibility:   Implements likeness.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wizerunek: zgoda na programy przetwarzające twarze (art. 9 ust. 2 lit. a RODO).

Programy serwera rozpoznające, poprawiające, podmieniające i animujące twarze (``danaco-twarze``,
``python-twarze``, ``python-awatar-*``) przetwarzają dane biometryczne. Agent uruchamia je dopiero wtedy, gdy
konto ma aktualną zgodę w rejestrze zgód (``models.zgody``): okno zgody pojawia się przy pierwszej próbie,
zgodę zapisuje ``POST /api/likeness/consent`` (kto, kiedy, wersja treści), a wycofanie w ustawieniach
(``DELETE /api/likeness/consent``) blokuje te programy i usuwa dane biometryczne konta: pliki wynikowe, które
program twarzy zostawił w przestrzeni konta (wycięte twarze, wzorce, wyniki podmiany i animacji). Zgoda znika
z kontem razem z resztą danych (``nexus.deletion_accounts``).
"""

from __future__ import annotations

import asyncio
import logging
import re
import uuid
from dataclasses import dataclass
from typing import Any

from sqlalchemy import delete, select, update

from nexus import audit as audyt
from nexus.config import Settings
from nexus.db import Database, StoredFile, utcnow
from nexus.host_paths import host_dir
from nexus.models.consents import Zgoda
from nexus.storage import create_storage

logger = logging.getLogger(__name__)

RODZAJ = "wizerunek"
#: Wersja treści okna zgody; zmiana treści podnosi wersję i wymaga nowej zgody.
WERSJA_TRESCI = "2026-10-12"
#: Początek komunikatu odmowy: interfejs rozpoznaje po nim krok, przy którym ma pokazać okno zgody.
ZNACZNIK_ODMOWY = "Brak zgody na przetwarzanie wizerunku"
#: Klucz w metadanych pliku wynikowego programu twarzy (``StoredFile.meta``).
POLE_META = "wizerunek"

TYTUL = "Zgoda na przetwarzanie wizerunku"
TRESC = (
    "Programy do twarzy (poprawa i wycinanie twarzy, podmiana, animacja portretu, synchronizacja ust) "
    "przetwarzają wizerunek osób ze zdjęć i nagrań, a w części z nich także liczbowe cechy twarzy, które są "
    "danymi biometrycznymi (art. 9 RODO). Przetwarzamy je wyłącznie za Twoją wyraźną zgodą (art. 9 ust. 2 "
    "lit. a RODO), w celu wykonania zadania, które zlecasz. Wizerunek innej osoby wgrywaj, gdy masz jej "
    "zgodę albo inną podstawę prawną — odpowiadasz za nią jako administrator tych danych. Zgodę możesz "
    "wycofać w każdej chwili w Ustawieniach: programy do twarzy przestają działać, a pliki z wynikami ich "
    "pracy (w tym wycięte twarze i wzorce) są usuwane z Twojego konta; wycofanie nie wpływa na zgodność z "
    "prawem przetwarzania sprzed wycofania."
)

#: Programy twarzy: nazwa, środowisko Pythona albo katalog programu w poleceniu, argumentach i skryptach.
_WZOR_TWARZY = re.compile(
    r"(?:^|[\s/;&|('\"=])(?:danaco-twarze|python-twarze|python-awatar-[\w-]+|awatar-[\w-]+)(?![\w.-])"
    r"|/srodowiska/(?:twarze|awatar-)"
    r"|" + re.escape(str(host_dir("DANACO_NEXUS_1_PROGRAMS_DIR"))) + r"/(?:images/twarze/|video/awatary/)"
    r"|python \((?:twarze|awatar-)"
)


def dotyczy_twarzy(*teksty: str) -> bool:
    """Czy polecenie, argumenty albo skrypty wołają program przetwarzający twarze."""
    return any(_WZOR_TWARZY.search(tekst) for tekst in teksty if tekst)


@dataclass(frozen=True)
class StanZgody:
    udzielona: bool
    wersja_aktualna: str
    wersja_zgody: str | None
    udzielona_at: str | None
    wycofana_at: str | None


async def _ostatnia(database: Database, owner: uuid.UUID) -> Zgoda | None:
    async with database.session() as session:
        return (
            await session.scalars(
                select(Zgoda)
                .where(Zgoda.owner_id == owner, Zgoda.rodzaj == RODZAJ)
                .order_by(Zgoda.udzielona_at.desc(), Zgoda.id)
                .limit(1)
            )
        ).first()


def _aktualna(zgoda: Zgoda | None) -> bool:
    return zgoda is not None and zgoda.wycofana_at is None and zgoda.wersja_tresci == WERSJA_TRESCI


async def zgoda_aktualna(database: Database, owner: uuid.UUID) -> bool:
    """Czy konto ma niewycofaną zgodę na aktualną wersję treści."""
    return _aktualna(await _ostatnia(database, owner))


async def stan(database: Database, owner: uuid.UUID) -> StanZgody:
    zgoda = await _ostatnia(database, owner)
    return StanZgody(
        udzielona=_aktualna(zgoda),
        wersja_aktualna=WERSJA_TRESCI,
        wersja_zgody=zgoda.wersja_tresci if zgoda else None,
        udzielona_at=zgoda.udzielona_at.isoformat() if zgoda else None,
        wycofana_at=zgoda.wycofana_at.isoformat() if zgoda and zgoda.wycofana_at else None,
    )


async def udziel(database: Database, owner: uuid.UUID, wersja: str, zrodlo: str = "sesja") -> None:
    """Zapisuje zgodę na aktualną wersję treści; zgoda na inną wersję jest odrzucana."""
    if wersja != WERSJA_TRESCI:
        raise ValueError("Treść zgody się zmieniła — odśwież okno i potwierdź ponownie.")
    if await zgoda_aktualna(database, owner):
        return
    async with database.session() as session:
        session.add(Zgoda(owner_id=owner, rodzaj=RODZAJ, wersja_tresci=wersja, zrodlo=zrodlo))
        session.add(
            audyt.wpis(
                dzialanie=audyt.ZGODA_WIZERUNEK_UDZIELONA,
                podmiot_rodzaj="sesja" if zrodlo == "sesja" else "urzadzenie",
                owner_id=owner,
                przedmiot=RODZAJ,
                szczegoly={"wersja_tresci": wersja},
            )
        )


async def usun_dane_biometryczne(settings: Settings, database: Database, owner: uuid.UUID) -> int:
    """Usuwa pliki konta zostawione przez programy twarzy (dane biometryczne, wzorce); zwraca ich liczbę."""
    async with database.session() as session:
        wszystkie = (
            await session.scalars(
                select(StoredFile).where(StoredFile.owner_id == owner, StoredFile.origin == "result")
            )
        ).all()
        rekordy = [plik for plik in wszystkie if (plik.meta or {}).get(POLE_META)]
        if rekordy:
            await session.execute(delete(StoredFile).where(StoredFile.id.in_([r.id for r in rekordy])))
    magazyn = create_storage(settings)
    for rekord in rekordy:
        try:
            await asyncio.to_thread(magazyn.delete, rekord)
        except OSError as blad:
            logger.warning("Plik %s konta %s został na dysku: %s", rekord.id, owner, blad)
        if rekord.indexed:
            from nexus.knowledge import baza_wiedzy

            try:
                await asyncio.to_thread(baza_wiedzy(settings).delete, rekord.id)
            except Exception as blad:  # noqa: BLE001 - indeks nie może zatrzymać wycofania zgody
                logger.warning("Fragmenty pliku %s zostały w indeksie: %s", rekord.id, blad)
    return len(rekordy)


async def wycofaj(settings: Settings, database: Database, owner: uuid.UUID, zrodlo: str = "sesja") -> int:
    """Wycofuje zgodę i usuwa dane biometryczne konta; zwraca liczbę usuniętych plików."""
    async with database.session() as session:
        await session.execute(
            update(Zgoda)
            .where(Zgoda.owner_id == owner, Zgoda.rodzaj == RODZAJ, Zgoda.wycofana_at.is_(None))
            .values(wycofana_at=utcnow())
        )
    usuniete = await usun_dane_biometryczne(settings, database, owner)
    async with database.session() as session:
        session.add(
            audyt.wpis(
                dzialanie=audyt.ZGODA_WIZERUNEK_WYCOFANA,
                podmiot_rodzaj="sesja" if zrodlo == "sesja" else "urzadzenie",
                owner_id=owner,
                przedmiot=RODZAJ,
                szczegoly={"usuniete_pliki": usuniete},
            )
        )
    return usuniete


def odmowa() -> str:
    """Komunikat odmowy dla agenta; jego początek rozpoznaje interfejs i pokazuje okno zgody."""
    return (
        f"{ZNACZNIK_ODMOWY} (art. 9 ust. 2 lit. a RODO): użytkownik nie wyraził jeszcze zgody na programy do "
        "twarzy. W rozmowie pojawiło się okno zgody. Powiedz użytkownikowi, że po wyrażeniu zgody może "
        "poprosić o to samo zadanie ponownie; do tego czasu nie uruchamiaj programów do twarzy i nie obchodź "
        "tego innymi programami."
    )


def dane_okna() -> dict[str, Any]:
    return {"tytul": TYTUL, "tresc": TRESC, "wersja": WERSJA_TRESCI}

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
