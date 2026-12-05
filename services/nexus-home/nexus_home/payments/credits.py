# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/payments/credits.py
# Responsibility:   Implements credits.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kredyty konta: przydział z planu, obciążenie za pracę w aplikacjach i historia zmian.

Kredyt jest jednostką pracy, nie pieniądzem. Konto dostaje przydział z planu (przy zakupie
i przy każdym odnowieniu) albo z doładowania kwotą, a aplikacja pomniejsza saldo o koszt
zakończonej pracy, który sama liczy według swojego cennika. Saldo bliskie zeru zatrzymuje
kolejne zlecenia, zanim zaczną się liczyć — inaczej użytkownik dowiadywałby się o braku
środków w połowie pracy.

Każda zmiana salda ma wpis w księdze (``RuchKredytow``): kiedy, ile, za co i z jakim saldem
po operacji. Bez księgi nie da się odpowiedzieć na pytanie „za co zeszły mi kredyty”, a to
pierwsze pytanie, jakie zadaje płacący użytkownik.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from sqlalchemy import BigInteger, Index, Integer, String, Uuid, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Mapped, mapped_column

from nexus_home.db import Base, Database, JsonType, UtcDateTime, utcnow

# Poniżej tej wartości nie przyjmujemy nowego zlecenia.
PROG_ZLECENIA = 1
#: Udział zużycia, od którego dostęp „dobiega końca” (pasek w aplikacji, wiadomość e-mail).
PROG_OSTRZEZENIA = 0.85
#: Powody wpisów, które otwierają okres rozliczeniowy: przydział z planu przy zakupie i przy odnowieniu.
POWODY_PRZYDZIALU_PLANU = ("plan", "odnowienie")


class SaldoKredytow(Base):
    """Bieżące saldo kredytów konta."""

    __tablename__ = "platnosci_kredyty"

    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    saldo: Mapped[int] = mapped_column(BigInteger, default=0)
    przydzielone: Mapped[int] = mapped_column(BigInteger, default=0)
    zuzyte: Mapped[int] = mapped_column(BigInteger, default=0)
    updated_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow)


class RuchKredytow(Base):
    """Wpis księgi kredytów: przydział, zużycie albo korekta."""

    __tablename__ = "platnosci_kredyty_ruchy"
    # Jeden przydział na obiekt Stripe (fakturę, sesję zakupu): ponowione zdarzenie webhooka
    # i drugie zdarzenie o tej samej fakturze nie dopisują kredytów drugi raz. Częściowy,
    # bo praca agenta i przydziały spoza Stripe klucza nie mają.
    __table_args__ = (
        Index(
            "ix_platnosci_kredyty_ruchy_klucz_stripe",
            "klucz_stripe",
            unique=True,
            postgresql_where=text("klucz_stripe IS NOT NULL"),
            sqlite_where=text("klucz_stripe IS NOT NULL"),
        ),
        Index(
            "ix_platnosci_kredyty_ruchy_klucz_aplikacji",
            "klucz_aplikacji",
            unique=True,
            postgresql_where=text("klucz_aplikacji IS NOT NULL"),
            sqlite_where=text("klucz_aplikacji IS NOT NULL"),
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    owner_id: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    # Dodatnia zmiana to przydział, ujemna to zużycie.
    zmiana: Mapped[int] = mapped_column(Integer)
    saldo_po: Mapped[int] = mapped_column(BigInteger)
    powod: Mapped[str] = mapped_column(String(40))
    opis: Mapped[str] = mapped_column(String(200), default="")
    run_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, nullable=True, index=True)
    szczegoly: Mapped[dict[str, Any]] = mapped_column(JsonType, default=dict)
    created_at: Mapped[datetime] = mapped_column(UtcDateTime(), default=utcnow, index=True)
    #: Obiekt Stripe, z którego pochodzi przydział (``in_…`` faktura, ``cs_…`` sesja zakupu).
    klucz_stripe: Mapped[str | None] = mapped_column(String(80), nullable=True)
    #: Obciążenie zgłoszone przez aplikację (``<aplikacja>:<klucz>``): ponowione zgłoszenie nic nie zmienia.
    klucz_aplikacji: Mapped[str | None] = mapped_column(String(160), nullable=True)


#: Kolumna doszła po wdrożeniu tabeli — ``create_all`` jej nie dopisze (``Database.create_schema``).
COLUMNS: list[tuple[str, str, str, str]] = [
    ("platnosci_kredyty_ruchy", "klucz_aplikacji", "VARCHAR(160)", "VARCHAR(160)"),
]


KOMUNIKAT_WYCZERPANY = (
    "Środki na tym koncie się wyczerpały. Dokup dostęp albo przejdź na wyższy plan, a zadania ruszą od razu."
)
KOMUNIKAT_ZA_MALO = (
    "Środki na koncie nie wystarczą na to zadanie. Dokup dostęp albo przejdź na wyższy plan "
    "i uruchom je ponownie."
)


class BrakKredytow(Exception):
    """Konto nie ma środków na kolejne zlecenie: wyczerpane albo za małe na jego koszt.

    Komunikat nie mówi o kredytach: jednostka rozliczeniowa jest nasza, nie użytkownika.
    Ma on wiedzieć, że praca stanęła i jak ją wznowić — liczba, której nigdzie nie widział,
    niczego by tu nie wyjaśniła. ``koszt`` podaje się, gdy saldo jest dodatnie, ale mniejsze
    od kosztu zadania — wtedy konto się nie wyczerpało i komunikat nie może tak twierdzić.
    """

    def __init__(self, saldo: int, koszt: int | None = None) -> None:
        za_malo = koszt is not None and saldo >= PROG_ZLECENIA
        super().__init__(KOMUNIKAT_ZA_MALO if za_malo else KOMUNIKAT_WYCZERPANY)
        self.saldo = saldo
        # 402 Payment Required: dalsza praca wymaga doładowania.
        self.status = 402


@dataclass(frozen=True)
class StanKredytow:
    """Saldo konta w postaci przekazywanej do interfejsu."""

    saldo: int
    przydzielone: int
    zuzyte: int

    def mapa(self) -> dict[str, int]:
        return {"saldo": self.saldo, "przydzielone": self.przydzielone, "zuzyte": self.zuzyte}


async def stan(database: Database, owner: uuid.UUID) -> StanKredytow:
    """Saldo konta; konto bez wpisu ma saldo zerowe."""
    async with database.session() as session:
        rekord = await session.get(SaldoKredytow, owner)
        if rekord is None:
            return StanKredytow(0, 0, 0)
        return StanKredytow(int(rekord.saldo), int(rekord.przydzielone), int(rekord.zuzyte))


async def _stan_okresu_w_sesji(
    session: AsyncSession, owner: uuid.UUID, rekord: SaldoKredytow | None
) -> StanKredytow:
    """Stan bieżącego okresu: zużycie od ostatniego przydziału planu względem salda po tym przydziale.

    Doładowania po przydziale powiększają podstawę, bo to dostęp dokupiony w tym samym okresie.
    Konto bez przydziału z planu (tylko doładowania i korekty) ma stan od początku księgi.
    Wołać w transakcji, w której saldo jest zablokowane, żeby odczyt zgadzał się z zapisem.
    """
    saldo = int(rekord.saldo) if rekord is not None else 0
    przydzial = await session.scalar(
        select(RuchKredytow)
        .where(
            RuchKredytow.owner_id == owner,
            RuchKredytow.zmiana > 0,
            RuchKredytow.powod.in_(POWODY_PRZYDZIALU_PLANU),
        )
        .order_by(RuchKredytow.created_at.desc())
        .limit(1)
    )
    if przydzial is None:
        if rekord is None:
            return StanKredytow(0, 0, 0)
        return StanKredytow(saldo, int(rekord.przydzielone), int(rekord.zuzyte))
    pozniejsze = (
        await session.scalars(
            select(RuchKredytow.zmiana).where(
                RuchKredytow.owner_id == owner,
                RuchKredytow.created_at >= przydzial.created_at,
                RuchKredytow.id != przydzial.id,
            )
        )
    ).all()
    doladowane = sum(int(zmiana) for zmiana in pozniejsze if int(zmiana) > 0)
    zuzyte = sum(-int(zmiana) for zmiana in pozniejsze if int(zmiana) < 0)
    return StanKredytow(saldo, int(przydzial.saldo_po) + doladowane, zuzyte)


async def stan_okresu(database: Database, owner: uuid.UUID) -> StanKredytow:
    """Stan bieżącego okresu rozliczeniowego konta (zobacz ``_stan_okresu_w_sesji``)."""
    async with database.session() as session:
        rekord = await session.get(SaldoKredytow, owner)
        return await _stan_okresu_w_sesji(session, owner, rekord)


async def _juz_zaksiegowane(database: Database, klucz_stripe: str) -> bool:
    async with database.session() as session:
        return (
            await session.scalar(select(RuchKredytow.id).where(RuchKredytow.klucz_stripe == klucz_stripe))
        ) is not None


async def _zapisz(
    database: Database,
    owner: uuid.UUID,
    zmiana: int,
    powod: str,
    opis: str = "",
    run_id: uuid.UUID | None = None,
    szczegoly: dict[str, Any] | None = None,
    klucz_stripe: str | None = None,
) -> int:
    """Zmienia saldo i dopisuje wpis do księgi; zwraca saldo po operacji.

    ``klucz_stripe`` czyni zapis idempotentnym: przydział z tego samego obiektu Stripe
    (ponowione zdarzenie, dwa zdarzenia o jednej fakturze) jest już zaksięgowany, więc
    saldo zostaje bez zmian. Wyścig dwóch zapisów rozstrzyga indeks unikalny.
    """
    if not klucz_stripe:
        return await _zapisz_ruch(database, owner, zmiana, powod, opis, run_id, szczegoly, None)
    try:
        return await _zapisz_ruch(database, owner, zmiana, powod, opis, run_id, szczegoly, klucz_stripe)
    except IntegrityError:
        # Drugi zapis tego samego obiektu przegrał wyścig — albo naruszenie dotyczyło czegoś
        # innego (np. równoległe założenie salda konta), i wtedy błąd musi wyjść.
        if await _juz_zaksiegowane(database, klucz_stripe):
            return (await stan(database, owner)).saldo
        raise


async def _zapisz_ruch(
    database: Database,
    owner: uuid.UUID,
    zmiana: int,
    powod: str,
    opis: str,
    run_id: uuid.UUID | None,
    szczegoly: dict[str, Any] | None,
    klucz_stripe: str | None,
) -> int:
    async with database.session() as session:
        rekord = await session.get(SaldoKredytow, owner, with_for_update=True)
        if (
            klucz_stripe is not None
            and (
                await session.scalar(select(RuchKredytow.id).where(RuchKredytow.klucz_stripe == klucz_stripe))
            )
            is not None
        ):
            return int(rekord.saldo) if rekord is not None else 0
        if rekord is None:
            rekord = SaldoKredytow(owner_id=owner, saldo=0, przydzielone=0, zuzyte=0)
            session.add(rekord)
            await session.flush()
        # Saldo nie schodzi poniżej zera: przebieg, który przekroczył przydział, kosztuje
        # tyle, ile zostało. Dług na koncie byłby dla użytkownika niezrozumiały.
        faktyczna = zmiana if zmiana >= 0 else -min(-zmiana, int(rekord.saldo))
        rekord.saldo = int(rekord.saldo) + faktyczna
        if faktyczna >= 0:
            rekord.przydzielone = int(rekord.przydzielone) + faktyczna
        else:
            rekord.zuzyte = int(rekord.zuzyte) - faktyczna
        rekord.updated_at = utcnow()
        session.add(
            RuchKredytow(
                owner_id=owner,
                zmiana=faktyczna,
                saldo_po=int(rekord.saldo),
                powod=powod,
                opis=opis[:200],
                run_id=run_id,
                szczegoly=szczegoly or {},
                klucz_stripe=klucz_stripe,
            )
        )
        return int(rekord.saldo)


async def przydziel(
    database: Database,
    owner: uuid.UUID,
    ile: int,
    powod: str,
    opis: str = "",
    klucz_stripe: str | None = None,
    szczegoly: dict[str, Any] | None = None,
) -> int:
    """Dopisuje kredyty do konta (zakup, odnowienie planu, konto testowe, korekta).

    ``klucz_stripe`` — obiekt Stripe przydziału (faktura, sesja zakupu): drugi przydział
    z tego samego obiektu nic nie zmienia.
    """
    if ile <= 0:
        return (await stan(database, owner)).saldo
    return await _zapisz(database, owner, ile, powod, opis, szczegoly=szczegoly, klucz_stripe=klucz_stripe)


async def obciaz(
    database: Database,
    owner: uuid.UUID,
    ile: int,
    opis: str,
    run_id: uuid.UUID | None = None,
    szczegoly: dict[str, Any] | None = None,
) -> int:
    """Pomniejsza saldo o koszt zakończonej pracy policzony przez aplikację.

    ``run_id`` — identyfikator zadania w aplikacji, ``szczegoly`` — dane rozliczenia, które aplikacja
    chce mieć w księdze (np. zużycie modelu); ``opis`` — wpis w historii konta.
    """
    if ile <= 0:
        return (await stan(database, owner)).saldo
    return await _zapisz(database, owner, -ile, "przebieg", opis, run_id, szczegoly)


@dataclass(frozen=True)  # quality-check: no-mutation — zamrożenie nie zmienia działania
class Obciazenie:
    """Wynik obciążenia zgłoszonego przez aplikację: saldo po nim i czy to powtórzenie.

    ``przed`` i ``po`` to stan bieżącego okresu rozliczeniowego odczytany w tej samej transakcji
    z zablokowanym saldem, więc dwa równoległe obciążenia nie widzą tego samego „przed”.
    """

    saldo: int
    zaksiegowane: int
    powtorzone: bool
    przed: StanKredytow
    po: StanKredytow


async def obciaz_raz(
    database: Database,
    owner: uuid.UUID,
    ile: int,
    opis: str,
    klucz: str,
    run_id: uuid.UUID | None = None,
    szczegoly: dict[str, Any] | None = None,
) -> Obciazenie:
    """Obciążenie z kluczem aplikacji: ponowione zgłoszenie (zerwane połączenie) nie liczy się drugi raz.

    Blokada wiersza salda szereguje obciążenia jednego konta, więc sprawdzenie klucza i zapis są
    jedną operacją także tam, gdzie indeks unikalny jeszcze nie powstał (tabela sprzed kolumny).
    """
    async with database.session() as session:
        rekord = await session.get(SaldoKredytow, owner, with_for_update=True)  # quality-check: no-mutation
        zapisany = await session.scalar(select(RuchKredytow).where(RuchKredytow.klucz_aplikacji == klucz))
        if zapisany is not None:
            saldo = int(rekord.saldo) if rekord is not None else 0
            bez_zmian = StanKredytow(saldo, 0, 0)
            return Obciazenie(saldo, -int(zapisany.zmiana), True, bez_zmian, bez_zmian)
        if rekord is None:
            rekord = SaldoKredytow(owner_id=owner, saldo=0, przydzielone=0, zuzyte=0)
            session.add(rekord)
            await session.flush()
        przed = await _stan_okresu_w_sesji(session, owner, rekord)
        faktyczna = min(ile, int(rekord.saldo))
        rekord.saldo = int(rekord.saldo) - faktyczna
        rekord.zuzyte = int(rekord.zuzyte) + faktyczna
        rekord.updated_at = utcnow()
        session.add(
            RuchKredytow(
                owner_id=owner,
                zmiana=-faktyczna,
                saldo_po=int(rekord.saldo),
                powod="przebieg",
                opis=opis[:200],
                run_id=run_id,
                szczegoly=szczegoly or {},
                klucz_aplikacji=klucz,
            )
        )
        po = StanKredytow(int(rekord.saldo), przed.przydzielone, przed.zuzyte + faktyczna)
        return Obciazenie(int(rekord.saldo), faktyczna, False, przed, po)


async def przydziel_z_planu(
    database: Database,
    owner: uuid.UUID,
    plan_kod: str,
    powod: str = "plan",
    klucz_stripe: str | None = None,
) -> int:
    """Dopisuje kredyty wynikające z planu (uruchomienie subskrypcji, odnowienie okresu)."""
    from nexus_home.payments.plans import pozycja_katalogu

    pozycja = pozycja_katalogu(plan_kod)
    if pozycja is None:
        return (await stan(database, owner)).saldo
    opis = f"Plan {pozycja.nazwa}"
    if pozycja.kredyty_okresowo <= 0 and klucz_stripe:
        # Wpis zerowy: faktura planu bez asystenta jest rozliczona, więc alarm przydziału jej nie zgłasza.
        return await _zapisz(database, owner, 0, powod, opis, klucz_stripe=klucz_stripe)
    return await przydziel(database, owner, pozycja.kredyty_okresowo, powod, opis, klucz_stripe)


async def przydzielone_w_okresie(database: Database, owner: uuid.UUID, okres_rozliczenia: str) -> int:
    """Suma przydziałów planu zapisanych z danym kluczem okresu rozliczenia (subskrypcja i koniec okresu)."""
    async with database.session() as session:
        wpisy = (
            await session.scalars(
                select(RuchKredytow).where(
                    RuchKredytow.owner_id == owner, RuchKredytow.klucz_stripe.is_not(None)
                )
            )
        ).all()
    return sum(
        int(wpis.zmiana)
        for wpis in wpisy
        if int(wpis.zmiana) > 0 and (wpis.szczegoly or {}).get("okres_rozliczenia") == okres_rozliczenia
    )


async def przydziel_okres_planu(
    database: Database,
    owner: uuid.UUID,
    plan_nazwa: str,
    ile: int,
    klucz_stripe: str,
    okres_rozliczenia: str | None,
) -> int:
    """Przydział z opłaconej faktury planu; wpis (także zerowy) zamyka fakturę dla alarmu przydziału."""
    szczegoly = {"okres_rozliczenia": okres_rozliczenia} if okres_rozliczenia else None
    opis = f"Plan {plan_nazwa}"
    if ile <= 0:
        return await _zapisz(
            database, owner, 0, "odnowienie", opis, szczegoly=szczegoly, klucz_stripe=klucz_stripe
        )
    return await przydziel(database, owner, ile, "odnowienie", opis, klucz_stripe, szczegoly)


async def sprawdz_przed_zleceniem(database: Database, owner: uuid.UUID) -> None:
    """Zatrzymuje zlecenie, gdy konto nie ma już kredytów."""
    saldo = (await stan(database, owner)).saldo
    if saldo < PROG_ZLECENIA:
        raise BrakKredytow(saldo)


async def historia(database: Database, owner: uuid.UUID, limit: int | None = 50) -> list[dict[str, Any]]:
    """Ostatnie zmiany salda (``limit`` do 200; ``None`` — cała księga, dla eksportu danych konta)."""
    zapytanie = (
        select(RuchKredytow).where(RuchKredytow.owner_id == owner).order_by(RuchKredytow.created_at.desc())
    )
    if limit is not None:
        zapytanie = zapytanie.limit(min(limit, 200))
    async with database.session() as session:
        wiersze = (await session.scalars(zapytanie)).all()
    return [
        {
            "id": str(wiersz.id),
            "zmiana": int(wiersz.zmiana),
            "saldo_po": int(wiersz.saldo_po),
            "powod": wiersz.powod,
            "opis": wiersz.opis,
            "run_id": str(wiersz.run_id) if wiersz.run_id else None,
            "kiedy": wiersz.created_at.isoformat(),
        }
        for wiersz in wiersze
    ]


# --- Doładowanie dostępu kwotą, a nie pakietem ---------------------------------------
#
# Użytkownik nie kupuje „kredytów” i nie widzi ich liczby: wybiera kwotę z cennika, za jaką
# chce przedłużyć pracę w aplikacjach Nexus. Kredyt zostaje jednostką wewnętrzną — tak samo jak koszt
# maszyny nie jest pozycją na paragonie w kawiarni. Przelicznik trzymamy po naszej
# stronie, żeby dało się go zmienić bez tłumaczenia się użytkownikowi z liczb, których
# nigdy nie widział.

#: Kwoty doładowania w groszach według cennika: tylko te pięć, bez kwoty wpisywanej ręcznie.
KWOTY_DOLADOWANIA_GR: tuple[int, ...] = (2_000, 5_000, 10_000, 15_000, 20_000)

#: Przelicznik doładowania: tyle kredytów za złotówkę, jednakowo dla każdej kwoty.
KREDYTY_ZA_ZLOTOWKE = 30

#: Najniższa i najwyższa kwota z cennika oraz kwoty wyboru pokazywane w interfejsie.
MINIMUM_DOLADOWANIA_GR = KWOTY_DOLADOWANIA_GR[0]
MAKSIMUM_DOLADOWANIA_GR = KWOTY_DOLADOWANIA_GR[-1]
KWOTY_SZYBKIE_GR: tuple[int, ...] = KWOTY_DOLADOWANIA_GR


def kwota_netto_z_brutto(kwota_brutto_gr: int, stawka_vat: int) -> int:
    """Kwota netto z cennika doładowań, której brutto (ze stawką VAT) równa się wpłacie; 0, gdy żadna."""
    from nexus_home.payments.plans import brutto

    for kwota_gr in KWOTY_DOLADOWANIA_GR:
        if brutto(kwota_gr, stawka_vat) == kwota_brutto_gr:
            return kwota_gr
    return 0


def kredyty_za_kwote(kwota_gr: int) -> int:
    """Ile kredytów dopisujemy za wpłatę w groszach: tylko kwoty z cennika, 30 kredytów za złotówkę."""
    if kwota_gr not in KWOTY_DOLADOWANIA_GR:
        return 0
    return kwota_gr * KREDYTY_ZA_ZLOTOWKE // 100


def udzial_zuzycia(stan_konta: StanKredytow) -> float:
    """Jaka część przydziału została zużyta — liczba od 0 do 1, bez wartości bezwzględnych.

    Interfejs pokazuje z tego pasek. Gdy konto nie dostało jeszcze żadnego przydziału,
    nie ma czego dzielić i pasek stoi na zerze zamiast na „pełnym zużyciu”.
    """
    if stan_konta.przydzielone <= 0:
        return 0.0
    return min(1.0, stan_konta.zuzyte / stan_konta.przydzielone)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
