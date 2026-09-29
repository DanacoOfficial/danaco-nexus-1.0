"""Polecenia administracyjne pomiaru lejka: ``nexus-cli lejek <działanie>``.

  widoki                      zakłada albo odświeża widoki zestawień (idempotentne)
  oznacz-testowe --email A    oznacza konto jako testowe (wykluczone z zestawień)
  odznacz-testowe --email A   zdejmuje znacznik (przydział „konto-testowe” w księdze zostaje)
  testowe-wstecz              oznacza znane konta testowe: z księgi i z adresów wewnętrznych
  marza [--tygodnie N]        raport marży planów (S36) z widoku pulpitu, tylko PostgreSQL
  marza --ustaw NAZWA=WARTOŚĆ parametry raportu (kurs, VAT, prowizja Stripe, koszt silnika); --usun NAZWA
  marza --wyslij              raport e-mailem do NEXUS_LEJEK_RAPORT_MARZY_DO (pocztą aplikacji)

Polecenia zmieniają bazę etapu, więc uruchamia je operator (``deploy/nexus-cli.sh``).
"""

from __future__ import annotations

import argparse
import asyncio
from decimal import Decimal
from typing import Any

from sqlalchemy import select

from nexus.config import get_settings
from nexus.db import Database
from nexus.lejek import konta_testowe, marza, widoki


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
    raport = dzialania.add_parser("marza", help="Raport marży planów: zestawienie, parametry, wysyłka")
    raport.add_argument("--tygodnie", type=int, default=marza.TYGODNIE, help="Ile tygodni (z bieżącym)")
    raport.add_argument(
        "--ustaw", action="append", default=[], metavar="NAZWA=WARTOŚĆ", help="Ustaw parametr raportu"
    )
    raport.add_argument("--usun", action="append", default=[], metavar="NAZWA", help="Usuń parametr")
    raport.add_argument("--wyslij", action="store_true", help="Wyślij raport do właściciela")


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
        if argumenty.dzialanie == "marza":
            return await _marza(database, argumenty)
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


async def _marza(database: Database, argumenty: argparse.Namespace) -> str:
    """Parametry albo raport marży planów; ``--wyslij`` — pocztą aplikacji do właściciela."""
    zmiany: dict[str, Decimal | None] = {}
    for wpis in argumenty.ustaw:
        nazwa, znak, wartosc = wpis.partition("=")
        if not znak:
            raise ValueError(f"--ustaw {wpis}: podaj NAZWA=WARTOŚĆ.")
        zmiany[nazwa.strip()] = marza.wartosc_parametru(nazwa.strip(), wartosc)
    for nazwa in argumenty.usun:
        if nazwa not in marza.PARAMETRY:
            raise ValueError(f"Nie ma parametru {nazwa}. Parametry: {', '.join(marza.PARAMETRY)}.")
        zmiany[nazwa] = None
    if zmiany:
        await marza.ustaw_parametry(database, zmiany)
    wartosci = await marza.parametry(database)
    if zmiany:
        return "Parametry raportu marży:\n" + "\n".join(
            f"  {nazwa} = {'brak' if wartosc is None else wartosc} — {marza.PARAMETRY[nazwa].opis}"
            for nazwa, wartosc in wartosci.items()
        )
    wiersze = await marza.zestawienie(database, argumenty.tygodnie)
    wiadomosc = marza.raport(wiersze, wartosci, argumenty.tygodnie)
    if not argumenty.wyslij:
        return wiadomosc.tekst

    from nexus.lejek.ustawienia import UstawieniaLejka
    from nexus.logging_setup import maskuj_adres
    from nexus.portal import poczta_portalu
    from nexus.portal.ustawienia import portal_settings

    odbiorca = UstawieniaLejka().raport_marzy_do.strip()
    if not odbiorca:
        raise ValueError("Raport niewysłany: ustaw NEXUS_LEJEK_RAPORT_MARZY_DO (adres właściciela).")
    settings = get_settings()
    nadawca = poczta_portalu.nadawca(settings, portal_settings(settings))
    if isinstance(nadawca, poczta_portalu.NadawcaDoDziennika):
        raise ValueError(
            "Raport niewysłany: poczta aplikacji nie jest skonfigurowana "
            "(NEXUS_PORTAL_MAIL_NADAWCA=smtp i konto wysyłki)."
        )
    try:
        await asyncio.to_thread(nadawca.wyslij, odbiorca, wiadomosc)
    except poczta_portalu.BladWysylki as blad:
        raise ValueError(f"Raport niewysłany: {blad}") from blad
    return f"Raport marży wysłany do {maskuj_adres(odbiorca)}.\n\n{wiadomosc.tekst}"


def wykonaj(argumenty: argparse.Namespace) -> tuple[int, str]:
    """Wykonuje działanie; zwraca kod wyjścia i komunikat."""
    try:
        return 0, asyncio.run(_wykonaj(argumenty))
    except ValueError as blad:
        return 1, str(blad)
