"""Polecenia administracyjne pomiaru lejka: ``nexus-cli lejek <działanie>``.

  widoki                      zakłada albo odświeża widoki zestawień (idempotentne)
  oznacz-testowe --email A    oznacza konto jako testowe (wykluczone z zestawień)
  odznacz-testowe --email A   zdejmuje znacznik (przydział „konto-testowe” w księdze zostaje)
  testowe-wstecz              oznacza znane konta testowe: z księgi i z adresów wewnętrznych

Polecenia zmieniają bazę etapu, więc uruchamia je operator (``deploy/nexus-cli.sh``).
"""

from __future__ import annotations

import argparse
import asyncio
from typing import Any

from sqlalchemy import select

from nexus.config import get_settings
from nexus.db import Database
from nexus.lejek import konta_testowe, widoki


def dodaj_parser(polecenia: Any) -> None:
    """Dopina ``lejek`` do parsera ``nexus.cli``."""
    lejek = polecenia.add_parser("lejek", help="Pomiar lejka: widoki zestawień i konta testowe")
    dzialania = lejek.add_subparsers(dest="dzialanie", required=True)
    dzialania.add_parser("widoki", help="Załóż albo odśwież widoki zestawień lejka")
    for nazwa, opis in (
        ("oznacz-testowe", "Oznacz konto jako testowe"),
        ("odznacz-testowe", "Zdejmij znacznik konta testowego"),
    ):
        dzialanie = dzialania.add_parser(nazwa, help=opis)
        dzialanie.add_argument("--email", required=True)
    dzialania.add_parser(
        "testowe-wstecz", help="Oznacz konta z przydziałem „konto-testowe” i adresów wewnętrznych"
    )


async def _konto_po_adresie(database: Database, email: str) -> Any:
    from nexus.models.portal import PortalUser

    async with database.session() as session:
        konto = await session.scalar(select(PortalUser.id).where(PortalUser.email == email.strip().lower()))
    if konto is None:
        raise ValueError(f"Nie ma konta {email.strip()}.")
    return konto


async def _wykonaj(argumenty: argparse.Namespace) -> str:
    database = Database(get_settings().database_url)
    try:
        await database.create_schema()
        if argumenty.dzialanie == "widoki":
            nazwy = await widoki.utworz_widoki(database)
            return f"Widoki lejka gotowe: {', '.join(nazwy)}."
        if argumenty.dzialanie == "testowe-wstecz":
            wynik = await konta_testowe.oznacz_wstecz(database)
            return (
                f"Oznaczono konta testowe: z przydziałem „konto-testowe” {wynik['z_ksiegi']}, "
                f"z adresów wewnętrznych {wynik['adresy_wewnetrzne']}."
            )
        konto = await _konto_po_adresie(database, argumenty.email)
        if argumenty.dzialanie == "oznacz-testowe":
            nowe = await konta_testowe.oznacz(database, konto, konta_testowe.POWOD_RECZNIE)
            return "Konto oznaczone jako testowe." if nowe else "Konto było już oznaczone jako testowe."
        zdjete = await konta_testowe.odznacz(database, konto)
        return (
            "Znacznik zdjęty." if zdjete else "Konto nie miało znacznika (albo ma przydział „konto-testowe”)."
        )
    finally:
        await database.close()


def wykonaj(argumenty: argparse.Namespace) -> tuple[int, str]:
    """Wykonuje działanie; zwraca kod wyjścia i komunikat."""
    try:
        return 0, asyncio.run(_wykonaj(argumenty))
    except ValueError as blad:
        return 1, str(blad)
