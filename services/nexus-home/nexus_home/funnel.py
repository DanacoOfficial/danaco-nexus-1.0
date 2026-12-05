# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/funnel.py
# Responsibility:   Implements funnel.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Lejek konta: zapis zdarzeń i zestawienie dla administracji Home.

Zdarzenia (``models.lejek.ZdarzenieLejka``) powstają w tych samych transakcjach, w których zmienia się
stan konta, więc nie ma zdarzenia bez zmiany ani zmiany bez zdarzenia:

* ``rejestracja`` — założenie konta (formularz Home, w tym przejście z aplikacji Nexus Mail i Nexus One,
  oraz rejestracja kontem zewnętrznym); konta startowe zakłada administrator i nie są rejestracjami;
* ``aktywacja`` — pierwsze zalogowanie konta do aplikacji platformy (pierwsza wymiana kodu OIDC);
* ``zakup`` — konto bez płatnego planu przechodzi na płatny;
* ``zmiana_planu`` — przejście z jednego płatnego planu na inny;
* ``rezygnacja`` i ``wycofanie_rezygnacji`` — złożenie rezygnacji (plan trwa do końca okresu) i jej cofnięcie;
* ``koniec_planu`` — płatny plan się skończył (po rezygnacji albo z braku opłaty), konto wraca do bezpłatnego.

Zestawienie (``zestawienie``) liczy je w okresach (dzień, tydzień, miesiąc kalendarzowy w UTC) i dokłada stan
bieżący z tabel kont i subskrypcji. Zdarzeń sprzed uruchomienia tej tabeli nie ma — pole ``dane_od`` mówi,
od kiedy zestawienie jest pełne.
"""

from __future__ import annotations

from collections import Counter
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_home import account_directory
from nexus_home.db import Database, utcnow
from nexus_home.models.funnel import ZdarzenieLejka
from nexus_home.payments.model import STATUSY_UPRAWNIAJACE, Subskrypcja
from nexus_home.payments.plans import PLAN_DOMYSLNY, pozycja_katalogu

REJESTRACJA = "rejestracja"
AKTYWACJA = "aktywacja"
ZAKUP = "zakup"
ZMIANA_PLANU = "zmiana_planu"
REZYGNACJA = "rezygnacja"
WYCOFANIE_REZYGNACJI = "wycofanie_rezygnacji"
KONIEC_PLANU = "koniec_planu"
RODZAJE = (REJESTRACJA, AKTYWACJA, ZAKUP, ZMIANA_PLANU, REZYGNACJA, WYCOFANIE_REZYGNACJI, KONIEC_PLANU)

#: Okres zestawienia → (domyślna liczba okresów, największa liczba okresów).
OKRESY_ZESTAWIENIA: dict[str, tuple[int, int]] = {"dzien": (14, 90), "tydzien": (12, 52), "miesiac": (12, 36)}
NAZWY_OKRESOW = {"dzien": "dzień", "tydzien": "tydzień", "miesiac": "miesiąc"}


class BladZestawienia(ValueError):
    """Nieznany okres albo liczba okresów poza zakresem."""


def zapisz(session: AsyncSession, rodzaj: str, plan_z: str = "", plan_do: str = "", okres: str = "") -> None:
    """Dopisuje zdarzenie lejka do bieżącej transakcji."""
    session.add(ZdarzenieLejka(rodzaj=rodzaj, plan_z=plan_z, plan_do=plan_do, okres=okres))


def plan_platny(plan_kod: str, status: str) -> str:
    """Kod płatnego planu, z którego konto korzysta (plan z cennika i stan uprawniający), albo pusty napis."""
    pozycja = pozycja_katalogu(plan_kod)
    if status not in STATUSY_UPRAWNIAJACE or pozycja is None or pozycja.bezplatny or pozycja.wewnetrzny:
        return ""
    return pozycja.kod


@dataclass(frozen=True)
class StanSubskrypcji:
    """Część stanu subskrypcji, z której wynikają zdarzenia lejka."""

    plan: str
    okres: str
    rezygnacja: bool


def stan_subskrypcji(rekord: Subskrypcja) -> StanSubskrypcji:
    plan = plan_platny(rekord.plan_kod, rekord.status)
    return StanSubskrypcji(plan, rekord.okres if plan else "", bool(plan) and bool(rekord.anuluj_na_koniec))


def zapisz_zmiane_subskrypcji(session: AsyncSession, przed: StanSubskrypcji, po: StanSubskrypcji) -> None:
    """Zdarzenia z różnicy stanu subskrypcji; stan bez różnicy (ponowione zdarzenie) nic nie zapisuje."""
    if przed.plan != po.plan:
        if not przed.plan:
            zapisz(session, ZAKUP, PLAN_DOMYSLNY, po.plan, po.okres)
        elif not po.plan:
            zapisz(session, KONIEC_PLANU, przed.plan, PLAN_DOMYSLNY, przed.okres)
        else:
            zapisz(session, ZMIANA_PLANU, przed.plan, po.plan, po.okres)
    elif po.plan and po.rezygnacja != przed.rezygnacja:
        zapisz(session, REZYGNACJA if po.rezygnacja else WYCOFANIE_REZYGNACJI, po.plan, "", po.okres)


def _poczatek_okresu(czas: datetime, okres: str) -> date:
    dzien = czas.astimezone(UTC).date()
    if okres == "dzien":
        return dzien
    if okres == "tydzien":
        return dzien - timedelta(days=dzien.weekday())
    return dzien.replace(day=1)


def _poprzedni(poczatek: date, okres: str) -> date:
    if okres == "dzien":
        return poczatek - timedelta(days=1)
    if okres == "tydzien":
        return poczatek - timedelta(days=7)
    return (poczatek - timedelta(days=1)).replace(day=1)


def _nazwa_planu(kod: str) -> str:
    pozycja = pozycja_katalogu(kod)
    return pozycja.nazwa if pozycja is not None else kod


def _puste_liczniki() -> dict[str, int]:
    return {rodzaj: 0 for rodzaj in RODZAJE}


async def zestawienie(
    database: Database, okres: str = "tydzien", liczba: int | None = None, teraz: datetime | None = None
) -> dict[str, Any]:
    """Zestawienie lejka: szeregi okresów, sumy, zakupy według planu, przejścia i stan bieżący."""
    if okres not in OKRESY_ZESTAWIENIA:
        raise BladZestawienia("Nieznany okres zestawienia. Wybierz dzień, tydzień albo miesiąc.")
    domyslna, najwieksza = OKRESY_ZESTAWIENIA[okres]
    liczba = domyslna if liczba is None else liczba
    if not 1 <= liczba <= najwieksza:
        raise BladZestawienia(f"Liczba okresów musi mieścić się między 1 a {najwieksza}.")
    teraz = teraz or utcnow()
    poczatki = [_poczatek_okresu(teraz, okres)]
    while len(poczatki) < liczba:
        poczatki.append(_poprzedni(poczatki[-1], okres))
    poczatki.reverse()
    od = datetime(poczatki[0].year, poczatki[0].month, poczatki[0].day, tzinfo=UTC)
    async with database.session() as session:
        zdarzenia = (
            await session.execute(
                select(
                    ZdarzenieLejka.czas,
                    ZdarzenieLejka.rodzaj,
                    ZdarzenieLejka.plan_z,
                    ZdarzenieLejka.plan_do,
                    ZdarzenieLejka.okres,
                ).where(ZdarzenieLejka.czas >= od)
            )
        ).all()
        dane_od = await session.scalar(select(func.min(ZdarzenieLejka.czas)))
        konta = await account_directory.liczba_kont(session)
        aktywowane = await account_directory.liczba_kont(session, tylko_aktywowane=True)
        subskrypcje = (
            await session.execute(
                select(Subskrypcja.plan_kod, Subskrypcja.status, Subskrypcja.anuluj_na_koniec).where(
                    Subskrypcja.status.in_(STATUSY_UPRAWNIAJACE)
                )
            )
        ).all()

    szeregi = {poczatek: _puste_liczniki() for poczatek in poczatki}
    razem = _puste_liczniki()
    zakupy: Counter[tuple[str, str]] = Counter()
    przejscia: Counter[tuple[str, str, str]] = Counter()
    for czas, rodzaj, plan_z, plan_do, okres_rozliczenia in zdarzenia:
        poczatek = _poczatek_okresu(czas, okres)
        if poczatek not in szeregi or rodzaj not in razem:
            continue
        szeregi[poczatek][rodzaj] += 1
        razem[rodzaj] += 1
        if rodzaj == ZAKUP:
            zakupy[(plan_do, okres_rozliczenia)] += 1
        if rodzaj in (ZAKUP, ZMIANA_PLANU, KONIEC_PLANU):
            przejscia[(rodzaj, plan_z, plan_do)] += 1

    platne: Counter[str] = Counter()
    z_rezygnacja: Counter[str] = Counter()
    for plan_kod, status, rezygnacja in subskrypcje:
        plan = plan_platny(plan_kod, status)
        if plan:
            platne[plan] += 1
            if rezygnacja:
                z_rezygnacja[plan] += 1

    return {
        "okres": okres,
        "liczba": liczba,
        "od": poczatki[0].isoformat(),
        "do": teraz.isoformat(),
        "dane_od": dane_od.isoformat() if dane_od is not None else None,
        "szeregi": [{"od": poczatek.isoformat(), **szeregi[poczatek]} for poczatek in poczatki],
        "razem": razem,
        "zakupy_wg_planu": [
            {"plan": plan, "plan_nazwa": _nazwa_planu(plan), "okres": okres_rozliczenia, "liczba": ile}
            for (plan, okres_rozliczenia), ile in sorted(
                zakupy.items(), key=lambda pozycja: (-pozycja[1], pozycja[0])
            )
        ],
        "przejscia": [
            {
                "rodzaj": rodzaj,
                "z": plan_z,
                "z_nazwa": _nazwa_planu(plan_z),
                "do": plan_do,
                "do_nazwa": _nazwa_planu(plan_do),
                "liczba": ile,
            }
            for (rodzaj, plan_z, plan_do), ile in sorted(
                przejscia.items(), key=lambda pozycja: (-pozycja[1], pozycja[0])
            )
        ],
        "stan": {
            "konta": konta,
            "aktywowane": aktywowane,
            "platne_razem": sum(platne.values()),
            "z_rezygnacja_razem": sum(z_rezygnacja.values()),
            "platne_wg_planu": [
                {
                    "plan": plan,
                    "plan_nazwa": _nazwa_planu(plan),
                    "liczba": ile,
                    "z_rezygnacja": z_rezygnacja[plan],
                }
                for plan, ile in sorted(platne.items())
            ],
        },
    }


ETYKIETY_RODZAJOW = {
    REJESTRACJA: "Rejestracje",
    AKTYWACJA: "Aktywacje",
    ZAKUP: "Zakupy planów",
    ZMIANA_PLANU: "Zmiany planu",
    REZYGNACJA: "Rezygnacje",
    WYCOFANIE_REZYGNACJI: "Cofnięte rezygnacje",
    KONIEC_PLANU: "Końce planu",
}


def opis_tekstowy(wynik: dict[str, Any]) -> list[str]:
    """Zestawienie jako wiersze tekstu (``nexus-home-cli lejek``): liczby, bez danych kont."""
    wiersze = [
        f"Lejek konta: {wynik['liczba']} × {NAZWY_OKRESOW[wynik['okres']]} od {wynik['od']} (UTC).",
        "Zdarzenia zapisywane od "
        + (
            wynik["dane_od"][:10]
            if wynik["dane_od"]
            else "chwili pierwszego zdarzenia (jeszcze żadnego nie ma)"
        )
        + ".",
    ]
    naglowek = ["okres", *(ETYKIETY_RODZAJOW[rodzaj] for rodzaj in RODZAJE)]
    wiersze.append("  " + " | ".join(naglowek))
    for szereg in wynik["szeregi"]:
        wiersze.append("  " + " | ".join([szereg["od"], *(str(szereg[rodzaj]) for rodzaj in RODZAJE)]))
    wiersze.append("  " + " | ".join(["razem", *(str(wynik["razem"][rodzaj]) for rodzaj in RODZAJE)]))
    if wynik["zakupy_wg_planu"]:
        wiersze.append("Zakupy według planu:")
        wiersze += [
            f"  {pozycja['plan_nazwa']} ({pozycja['okres'] or 'okres nieznany'}): {pozycja['liczba']}"
            for pozycja in wynik["zakupy_wg_planu"]
        ]
    if wynik["przejscia"]:
        wiersze.append("Przejścia między planami:")
        wiersze += [
            f"  {ETYKIETY_RODZAJOW[pozycja['rodzaj']]}: {pozycja['z_nazwa']} → {pozycja['do_nazwa']}: "
            f"{pozycja['liczba']}"
            for pozycja in wynik["przejscia"]
        ]
    stan = wynik["stan"]
    wiersze.append(
        f"Stan bieżący: konta {stan['konta']}, aktywowane {stan['aktywowane']}, "
        f"płatne plany {stan['platne_razem']}, z rezygnacją {stan['z_rezygnacja_razem']}."
    )
    wiersze += [
        f"  {pozycja['plan_nazwa']}: {pozycja['liczba']} (z rezygnacją {pozycja['z_rezygnacja']})"
        for pozycja in stan["platne_wg_planu"]
    ]
    return wiersze

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
