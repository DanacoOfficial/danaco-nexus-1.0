# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/payments/alarm_allocation.py
# Responsibility:   Implements alarm_allocation.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Alarm: pieniądze wpłynęły, a przydziału w księdze kredytów nie ma.

Opłacona faktura subskrypcji daje przydział okresu („odnowienie”), opłacona sesja doładowania —
przydział „zakup”. Gdy zdarzenie Stripe się nie przetworzyło (błąd, restart, zdarzenie z ceną
Nexusa bez konta Nexus Home), klient zapłacił i nie ma dostępu, a nikt o tym nie wie. Sprawdzenie idzie po
dzienniku zdarzeń (``platnosci_zdarzenia`` — ładunek Stripe) i księdze (``klucz_stripe`` = obiekt
Stripe przydziału): płatność starsza niż ``PROG`` bez wpisu w księdze to przypadek alarmu.

Nie liczy się faktura na 0 zł (pełny rabat — nie ma pieniędzy) ani obce zdarzenia wspólnego konta
Stripe. Faktura planu bez asystenta ma w księdze wpis zerowy, więc też nie alarmuje. Sprawdzenie
uruchamia ``nexus-home-cli platnosci kontrola``: przypadek alarmu albo zdarzenia dziennika wymagające
uwagi kończą je kodem 1, który monitorowanie serwera zamienia na wiadomość.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import select

from nexus_home.db import Database, utcnow
from nexus_home.payments import credits as kredyty
from nexus_home.payments.model import ZdarzenieStripe

#: Po tylu minutach od zapłaty brak przydziału jest alarmem (przetworzenie trwa sekundy,
#: a ponawianie zdarzeń — kilka minut).
PROG = timedelta(minutes=60)
#: Jak daleko wstecz sprawdzamy płatności (starsze wymagają wyjaśnienia ręcznego).
OKNO = timedelta(days=14)
#: Zdarzenia sesji zakupu, z których doładowanie dostaje kredyty (płatność od razu i odroczona).
ZDARZENIA_SESJI = ("checkout.session.completed", "checkout.session.async_payment_succeeded")


@dataclass(frozen=True, slots=True)
class PlatnoscBezPrzydzialu:
    """Płatność bez przydziału: obiekt Stripe (bez danych osobowych), rodzaj i od kiedy czeka."""

    obiekt: str
    rodzaj: str
    zdarzenie: str
    minut: int


def _czas(wartosc: Any) -> datetime | None:
    if isinstance(wartosc, bool) or not isinstance(wartosc, int | float):
        return None
    return datetime.fromtimestamp(int(wartosc), UTC)


def _kwota_faktury(obiekt: dict[str, Any]) -> int:
    """Kwota faktury w groszach — największa z zapłaconej, łącznej i należnej."""
    pola = (obiekt.get(pole) for pole in ("amount_paid", "total", "amount_due"))
    return max((int(wartosc) for wartosc in pola if isinstance(wartosc, int | float)), default=0)


def _platnosc(
    typ: str, obiekt: dict[str, Any], otrzymane: datetime, stawka_vat: int
) -> tuple[str, datetime] | None:
    """Rodzaj płatności wymagającej przydziału i chwila zapłaty; ``None`` — zdarzenie bez pieniędzy."""
    from nexus_home.payments.events import _subskrypcja_faktury

    if typ == "invoice.paid":
        if str(obiekt.get("status") or "") != "paid" or not _subskrypcja_faktury(obiekt):
            return None
        if _kwota_faktury(obiekt) <= 0:
            return None
        zaplacona = _czas((obiekt.get("status_transitions") or {}).get("paid_at")) or otrzymane
        return "faktura subskrypcji", zaplacona
    if typ in ZDARZENIA_SESJI:
        metadane = obiekt.get("metadata") or {}
        if str(metadane.get("doladowanie") or "") != "1":
            return None
        if str(obiekt.get("payment_status") or "") not in ("paid", "no_payment_required"):
            return None
        # Jak przy dopisywaniu doładowania: Stripe pobiera brutto, kredyty liczy się od kwoty netto
        # z cennika, której ta wpłata odpowiada (ceny netto + VAT, ADR-0016).
        kwota = obiekt.get("amount_total") or obiekt.get("amount_subtotal") or metadane.get("kwota_brutto_gr")
        kwota_gr = kredyty.kwota_netto_z_brutto(int(str(kwota or "0") or 0), stawka_vat)
        if kredyty.kredyty_za_kwote(kwota_gr) <= 0:
            return None
        return "doładowanie", _czas(obiekt.get("created")) or otrzymane
    return None


async def platnosci_bez_przydzialu(
    database: Database, teraz: datetime | None = None, stawka_vat: int | None = None
) -> list[PlatnoscBezPrzydzialu]:
    """Płatności z ostatnich ``OKNO`` starsze niż ``PROG`` bez przydziału w księdze kredytów."""
    from nexus_home.payments.configuration import ustawienia_platnosci
    from nexus_home.payments.events import POMINIETE_OBCE, STAN_POMINIETE

    teraz = teraz or utcnow()
    stawka = ustawienia_platnosci().stawka_vat if stawka_vat is None else stawka_vat
    async with database.session() as session:
        wpisy = (
            await session.execute(
                select(ZdarzenieStripe.id, ZdarzenieStripe.typ, ZdarzenieStripe.status, ZdarzenieStripe.blad,
                       ZdarzenieStripe.ladunek, ZdarzenieStripe.otrzymane_at)
                .where(
                    ZdarzenieStripe.typ.in_(("invoice.paid", *ZDARZENIA_SESJI)),
                    ZdarzenieStripe.otrzymane_at >= teraz - OKNO,
                )
            )
        ).all()  # fmt: skip
    kandydaci: dict[str, PlatnoscBezPrzydzialu] = {}
    for identyfikator, typ, status, blad, ladunek, otrzymane in wpisy:
        # Obce zdarzenie wspólnego konta Stripe (inny produkt) nie jest płatnością Nexusa.
        if status == STAN_POMINIETE and blad == POMINIETE_OBCE:
            continue
        obiekt = dict(((ladunek or {}).get("data") or {}).get("object") or {})
        platnosc = _platnosc(typ, obiekt, otrzymane, stawka)
        klucz = str(obiekt.get("id") or "")
        if platnosc is None or not klucz or teraz - platnosc[1] < PROG:
            continue
        minut = int((teraz - platnosc[1]).total_seconds() // 60)
        kandydaci.setdefault(klucz, PlatnoscBezPrzydzialu(klucz, platnosc[0], identyfikator, minut))
    if not kandydaci:
        return []
    async with database.session() as session:
        zaksiegowane = set(
            (
                await session.scalars(
                    select(kredyty.RuchKredytow.klucz_stripe).where(
                        kredyty.RuchKredytow.klucz_stripe.in_(list(kandydaci))
                    )
                )
            ).all()
        )
    braki = [brak for klucz, brak in kandydaci.items() if klucz not in zaksiegowane]
    return sorted(braki, key=lambda brak: -brak.minut)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
