# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_payments_race.py
# Responsibility:   Implements test_payments_race.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wyścig zapisu subskrypcji (V15): równoległy webhook i powrót z kasy albo dwa webhooki naraz.

Odczyt wiersza subskrypcji w jednej sesji i zapis odłączonej kopii przez ``merge`` w drugiej
przywraca pola, które między odczytem a zapisem zmienił równoległy zapis — w próbie weryfikatora
7 z 300 przebiegów zginął stan planu.

Testy wymuszają tę kolejność bez losowania: zapis A zatrzymuje się po pierwszym odczycie wiersza
subskrypcji w obsłudze zdarzenia i czeka, aż zapis B się zakończy (najdłużej ``CZEKANIE_S``).
Bez blokady wiersza B zdąży zapisać swoje, a A zapisuje potem stan sprzed B. Na PostgreSQL
(``DANACO_NEXUS_1_HOME_TEST_POSTGRES_URL``, własna baza tymczasowa) A trzyma blokadę wiersza
(``SELECT … FOR UPDATE``), więc B czeka na A.
SQLite nie ma blokady wiersza: tam biegną scenariusze, które chroni sam zapis tylko zmienionych pól;
kolejność zdarzeń pod blokadą sprawdza wyłącznie wariant PostgreSQL.

Pomiar bez wstrzymania (liczba przebiegów, w których zginął stan) uruchamia
``DANACO_NEXUS_1_HOME_TEST_RACE_RUNS`` (np. 300) razem z ``DANACO_NEXUS_1_HOME_TEST_POSTGRES_URL``.
"""

from __future__ import annotations

import asyncio
import os
import random
import secrets
import uuid
from collections.abc import AsyncIterator, Awaitable, Callable
from contextvars import ContextVar
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

import pytest
from sqlalchemy import delete, func, select
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import AsyncSession
from test_move_accounts import _wykonaj_bez_transakcji
from test_payments import (  # noqa: F401
    ADRES_TESTOWY,
    KLIENT_STRIPE,
    KONTO_TESTOWE,
    SUBSKRYPCJA_STRIPE,
    AtrapaStripe,
    srodowisko,
    subskrypcja_stripe,
    zdarzenie,
)

from nexus_home.db import Database
from nexus_home.models.accounts import PortalUser
from nexus_home.payments import events as zdarzenia
from nexus_home.payments import services as uslugi
from nexus_home.payments.configuration import ustawienia_platnosci
from nexus_home.payments.model import Subskrypcja
from nexus_home.payments.plans import PLAN_DOMYSLNY

POSTGRES_URL = os.environ.get("DANACO_NEXUS_1_HOME_TEST_POSTGRES_URL", "")
PRZEBIEGI = int(os.environ.get("DANACO_NEXUS_1_HOME_TEST_RACE_RUNS", "0") or 0)
#: Jak długo zapis A czeka po odczycie na koniec zapisu B (bez blokady B kończy w ułamku sekundy).
#: Z blokadą wiersza B nie skończy przed A, więc na PostgreSQL A czeka tyle w każdym scenariuszu z blokadą.
CZEKANIE_S = 2.0

#: Kto wykonuje bieżące zadanie (``A`` albo ``B``) i czy trwa obsługa zdarzenia (``OBSLUGA[typ]``).
ROLA: ContextVar[str] = ContextVar("rola", default="")
W_OBSLUDZE: ContextVar[bool] = ContextVar("w_obsludze", default=False)

T_KASA = 1_771_200_200
T_SUBSKRYPCJA = 1_771_200_300
OKRES_OD = 1_771_200_000
OKRES_DO = 1_773_878_400


def _czas(sekundy: int) -> datetime:
    return datetime.fromtimestamp(sekundy, UTC)


#: Opłacona sesja kasy planu Professional — tak, jak zakłada ją ``rozpocznij_zakup``.
SESJA_KASY: dict[str, Any] = {
    "id": "cs_test_1",
    "object": "checkout.session",
    "mode": "subscription",
    "payment_status": "paid",
    "customer": KLIENT_STRIPE,
    "subscription": SUBSKRYPCJA_STRIPE,
    "client_reference_id": KONTO_TESTOWE,
    "metadata": {"uzytkownik": KONTO_TESTOWE, "plan": "professional", "okres": "miesiac"},
}
#: Wiersz przed zakupem: ``zapewnij_klienta`` założył klienta Stripe, plan jeszcze bezpłatny.
PRZED_ZAKUPEM: dict[str, Any] = {
    "plan_kod": PLAN_DOMYSLNY,
    "status": "brak",
    "stripe_customer_id": KLIENT_STRIPE,
}
#: Stan po zakupie planu Professional (subskrypcja ``subskrypcja_stripe()``).
PO_ZAKUPIE: dict[str, Any] = {
    "status": "aktywna",
    "plan_kod": "professional",
    "okres": "miesiac",
    "stripe_customer_id": KLIENT_STRIPE,
    "stripe_subscription_id": SUBSKRYPCJA_STRIPE,
    "okres_od": _czas(OKRES_OD),
    "okres_do": _czas(OKRES_DO),
}
#: Opłacony plan Professional, ostatnio zastosowane zdarzenie subskrypcji z chwili 50.
AKTYWNA: dict[str, Any] = {**PO_ZAKUPIE, "zdarzenie_at": _czas(50)}

Zapis = Callable[[Database, str], Awaitable[Any]]


def _webhook(typ: str, obiekt: dict[str, Any], kiedy: int) -> Zapis:
    """Zdarzenie Stripe przyjęte tak jak przez webhook (dziennik, idempotencja, obsługa)."""

    async def zapis(database: Database, znacznik: str) -> Any:
        tresc = {**zdarzenie(typ, obiekt, f"evt_v15_{typ}_{znacznik}"), "created": kiedy}
        return await zdarzenia.przyjmij_zdarzenie(database, ustawienia_platnosci(), tresc)

    return zapis


async def _powrot(database: Database, znacznik: str) -> Any:
    """Powrót z kasy (``/api/account/payments/return``): stan subskrypcji wprost ze Stripe."""
    return await uslugi.zsynchronizuj_po_powrocie(
        database, AtrapaStripe(), ustawienia_platnosci(), KONTO_TESTOWE, "cs_test_1"
    )


@dataclass(frozen=True)
class Scenariusz:
    """Dwa równoległe zapisy tej samej subskrypcji i stan, który ma po nich zostać.

    A zapisuje mniej pól (albo starszy stan) niż B — tylko w tej kolejności zapis odłączonej kopii
    gubił zmianę B.
    """

    nazwa: str
    #: Wiersz przed zapisami; ``None`` — konto nie ma jeszcze wiersza subskrypcji.
    poczatek: dict[str, Any] | None
    zapis_a: Zapis
    zapis_b: Zapis
    oczekiwany: dict[str, Any]
    #: Kolejność zdarzeń rozstrzyga porównanie pod blokadą wiersza — SQLite blokady nie ma.
    tylko_postgres: bool
    #: Na PostgreSQL A trzyma blokadę wiersza, więc B kończy dopiero po A.
    b_czeka_na_a: bool


SCENARIUSZE = (
    # Przypadek z próby weryfikatora: kasa zapisywała status „brak” i pusty okres na stan z powrotu.
    Scenariusz(
        "kasa-i-powrot",
        PRZED_ZAKUPEM,
        _webhook("checkout.session.completed", SESJA_KASY, T_KASA),
        _powrot,
        PO_ZAKUPIE,
        tylko_postgres=False,
        b_czeka_na_a=True,
    ),
    Scenariusz(
        "kasa-i-subskrypcja",
        PRZED_ZAKUPEM,
        _webhook("checkout.session.completed", SESJA_KASY, T_KASA),
        _webhook("customer.subscription.created", subskrypcja_stripe("active"), T_SUBSKRYPCJA),
        {**PO_ZAKUPIE, "zdarzenie_at": _czas(T_SUBSKRYPCJA)},
        tylko_postgres=False,
        b_czeka_na_a=True,
    ),
    # Starsze zdarzenie sprawdzało kolejność na odczycie sprzed nowszego i nadpisywało jego stan.
    Scenariusz(
        "starsza-i-nowsza-zmiana",
        AKTYWNA,
        _webhook("customer.subscription.updated", subskrypcja_stripe("active"), 100),
        _webhook("customer.subscription.updated", subskrypcja_stripe("past_due"), 200),
        {**AKTYWNA, "status": "zalegla", "zdarzenie_at": _czas(200)},
        tylko_postgres=True,
        b_czeka_na_a=True,
    ),
    # Zakończona subskrypcja wracała do planu Pro — klient zachowywał plan po rezygnacji.
    Scenariusz(
        "zmiana-i-zakonczenie",
        AKTYWNA,
        _webhook("customer.subscription.updated", subskrypcja_stripe("active", anuluj=True), 100),
        _webhook("customer.subscription.deleted", subskrypcja_stripe("canceled"), 200),
        {"status": "anulowana", "plan_kod": PLAN_DOMYSLNY, "okres": "", "zdarzenie_at": _czas(200)},
        tylko_postgres=True,
        b_czeka_na_a=True,
    ),
    # Konto bez wiersza: oba zapisy zakładają go naraz, drugi nie może skończyć się błędem.
    Scenariusz(
        "konto-bez-wiersza",
        None,
        _webhook("checkout.session.completed", SESJA_KASY, T_KASA),
        _powrot,
        PO_ZAKUPIE,
        tylko_postgres=False,
        b_czeka_na_a=False,
    ),
)
NAZWY = [scenariusz.nazwa for scenariusz in SCENARIUSZE]


def _czyta_subskrypcje(cel: Any) -> bool:
    """Czy zapytanie (albo ``session.get``) czyta wiersz ``platnosci_subskrypcje``."""
    if cel is Subskrypcja:
        return True
    opisy = getattr(cel, "column_descriptions", None)
    return isinstance(opisy, list) and any(opis.get("entity") is Subskrypcja for opis in opisy)


def _w_obsludze(obsluga: Callable[..., Awaitable[Any]]) -> Callable[..., Awaitable[Any]]:
    async def owinieta(*argumenty: Any) -> Any:
        znacznik = W_OBSLUDZE.set(True)
        try:
            return await obsluga(*argumenty)
        finally:
            W_OBSLUDZE.reset(znacznik)

    return owinieta


class Wstrzymanie:
    """Zatrzymuje zapis A po pierwszym odczycie wiersza subskrypcji w obsłudze zdarzenia.

    Odczyty przed obsługą (stan „przed” do wiadomości, rozpoznanie konta) nie zatrzymują — biegną
    przed odczytem obsługi i w starym, i w nowym kodzie.
    """

    def __init__(self) -> None:
        self.a_przeczytal = asyncio.Event()
        self.b_skonczyl = asyncio.Event()
        #: B nie skończył, póki A czekał — czekał na blokadę wiersza trzymaną przez A.
        self.b_czekal_na_a = False

    def podlacz(self, monkeypatch: pytest.MonkeyPatch) -> None:
        for nazwa in ("scalar", "scalars", "execute", "get"):
            monkeypatch.setattr(AsyncSession, nazwa, self._owin(getattr(AsyncSession, nazwa)))
        for typ, obsluga in list(zdarzenia.OBSLUGA.items()):
            monkeypatch.setitem(zdarzenia.OBSLUGA, typ, _w_obsludze(obsluga))

    def _owin(self, metoda: Callable[..., Awaitable[Any]]) -> Callable[..., Awaitable[Any]]:
        wstrzymanie = self

        async def owinieta(session: AsyncSession, cel: Any, *argumenty: Any, **nazwane: Any) -> Any:
            wynik = await metoda(session, cel, *argumenty, **nazwane)
            if (
                ROLA.get() == "A"
                and W_OBSLUDZE.get()
                and not wstrzymanie.a_przeczytal.is_set()
                and _czyta_subskrypcje(cel)
            ):
                wstrzymanie.a_przeczytal.set()
                try:
                    await asyncio.wait_for(wstrzymanie.b_skonczyl.wait(), CZEKANIE_S)
                except TimeoutError:
                    wstrzymanie.b_czekal_na_a = True
            return wynik

        return owinieta


@pytest.fixture(params=["sqlite", "postgres"])
async def baza(request: pytest.FixtureRequest, tmp_path: Path) -> AsyncIterator[tuple[str, Database]]:
    """Baza z tabelami Nexus Home i kontem ``KONTO_TESTOWE``: SQLite w katalogu testu albo tymczasowa
    baza na serwerze ``DANACO_NEXUS_1_HOME_TEST_POSTGRES_URL``."""
    rodzaj = str(request.param)
    tymczasowa = ""
    if rodzaj == "postgres":
        if not POSTGRES_URL:
            pytest.skip("Brak DANACO_NEXUS_1_HOME_TEST_POSTGRES_URL")
        tymczasowa = f"wyscig_{secrets.token_hex(4)}"
        await _wykonaj_bez_transakcji(POSTGRES_URL, f"CREATE DATABASE {tymczasowa}")
        database = Database(
            make_url(POSTGRES_URL).set(database=tymczasowa).render_as_string(hide_password=False)
        )
    else:
        database = Database(f"sqlite+aiosqlite:///{(tmp_path / 'wyscig.db').as_posix()}")
    await database.create_schema()
    async with database.session() as session:
        session.add(PortalUser(id=uuid.UUID(KONTO_TESTOWE), email=ADRES_TESTOWY, password_hash="-"))
    try:
        yield rodzaj, database
    finally:
        await database.close()
        if tymczasowa:
            await _wykonaj_bez_transakcji(POSTGRES_URL, f"DROP DATABASE IF EXISTS {tymczasowa} WITH (FORCE)")


async def _ustaw_poczatek(database: Database, poczatek: dict[str, Any] | None) -> None:
    async with database.session() as session:
        await session.execute(delete(Subskrypcja).where(Subskrypcja.uzytkownik == KONTO_TESTOWE))
    if poczatek is not None:
        async with database.session() as session:
            session.add(Subskrypcja(uzytkownik=KONTO_TESTOWE, **poczatek))


async def _roznice(database: Database, oczekiwany: dict[str, Any]) -> dict[str, tuple[Any, Any]]:
    """Pola wiersza konta różne od oczekiwanych: {pole: (jest, powinno być)}."""
    async with database.session() as session:
        wiersze = int(
            await session.scalar(
                select(func.count()).select_from(Subskrypcja).where(Subskrypcja.uzytkownik == KONTO_TESTOWE)
            )
            or 0
        )
        rekord = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == KONTO_TESTOWE))
    if wiersze != 1 or rekord is None:
        return {"wiersze": (wiersze, 1)}
    return {
        pole: (getattr(rekord, pole), wartosc)
        for pole, wartosc in oczekiwany.items()
        if getattr(rekord, pole) != wartosc
    }


@pytest.mark.parametrize("scenariusz", SCENARIUSZE, ids=NAZWY)
async def test_rownolegle_zapisy_subskrypcji_nie_gubia_stanu(  # quality-check: vacuous-test-ok — część na PG
    baza: tuple[str, Database], scenariusz: Scenariusz, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A czyta wiersz i czeka, aż B skończy; stan po obu zapisach to stan z obu, nie tylko z A."""
    rodzaj, database = baza
    if scenariusz.tylko_postgres and rodzaj != "postgres":
        pytest.skip("Kolejność zdarzeń rozstrzyga porównanie pod blokadą wiersza — SQLite jej nie ma")
    await _ustaw_poczatek(database, scenariusz.poczatek)
    wstrzymanie = Wstrzymanie()
    wstrzymanie.podlacz(monkeypatch)

    async def zapis_a() -> Any:
        ROLA.set("A")
        return await scenariusz.zapis_a(database, "a")

    async def zapis_b() -> Any:
        ROLA.set("B")
        await asyncio.wait_for(wstrzymanie.a_przeczytal.wait(), 10)
        try:
            return await scenariusz.zapis_b(database, "b")
        finally:
            wstrzymanie.b_skonczyl.set()

    wyniki = await asyncio.gather(zapis_a(), zapis_b(), return_exceptions=True)
    bledy = [repr(wynik) for wynik in wyniki if isinstance(wynik, BaseException)]
    assert not bledy, f"zapis zakończony błędem: {bledy}"
    assert await _roznice(database, scenariusz.oczekiwany) == {}
    if rodzaj == "postgres" and scenariusz.b_czeka_na_a:
        assert wstrzymanie.b_czekal_na_a, "B zapisał, zanim A skończył — wiersz nie był zablokowany"


@pytest.mark.skipif(
    not PRZEBIEGI,
    reason="Pomiar wyścigu: ustaw DANACO_NEXUS_1_HOME_TEST_RACE_RUNS i DANACO_NEXUS_1_HOME_TEST_POSTGRES_URL",
)
@pytest.mark.parametrize("scenariusz", SCENARIUSZE, ids=NAZWY)
async def test_pomiar_wyscigu_bez_wstrzymania(  # quality-check: vacuous-test-ok — pomiar ręczny, tylko PG
    baza: tuple[str, Database], scenariusz: Scenariusz
) -> None:
    """Oba zapisy naraz, z losowym przesunięciem startu do 4 ms; liczy przebiegi, w których zginął stan."""
    rodzaj, database = baza
    if rodzaj != "postgres":
        pytest.skip("Pomiar wyścigu biegnie na PostgreSQL")
    losowanie = random.Random(15)

    async def z_opoznieniem(zapis: Zapis, znacznik: str, opoznienie: float) -> Any:
        await asyncio.sleep(opoznienie)
        return await zapis(database, znacznik)

    bledy = zgubione = 0
    for numer in range(PRZEBIEGI):
        await _ustaw_poczatek(database, scenariusz.poczatek)
        wyniki = await asyncio.gather(
            z_opoznieniem(scenariusz.zapis_a, f"a{numer}", losowanie.uniform(0, 0.004)),
            z_opoznieniem(scenariusz.zapis_b, f"b{numer}", losowanie.uniform(0, 0.004)),
            return_exceptions=True,
        )
        if any(isinstance(wynik, BaseException) for wynik in wyniki):
            bledy += 1
        elif await _roznice(database, scenariusz.oczekiwany):
            zgubione += 1
    print(f"V15 pomiar {scenariusz.nazwa}: zgubiony stan {zgubione}, błędy {bledy} na {PRZEBIEGI} przebiegów")
    assert (zgubione, bledy) == (0, 0), (
        f"{scenariusz.nazwa}: zgubiony stan w {zgubione}, błąd w {bledy} z {PRZEBIEGI} przebiegów"
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
