# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/cli.py
# Responsibility:   Implements cli.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Polecenia programu kont: ``nexus-accounts-cli konto|schemat|przenies-dane``.

Baza programu kont: ``DANACO_NEXUS_1_ACCOUNTS_DATABASE_URL`` (``nexus_accounts.config``).
``konto pokaz|blokuj|odblokuj|mfa-wylacz`` — czynności administratora na koncie klienta (``admin``);
plan ręczny nadaje ``nexus-home-cli konto plan`` (Nexus Home).
``schemat --stan`` porównuje rewizję bazy z kodem bez zmian,
``--migruj`` doprowadza bazę do rewizji kodu (hak wydania), ``--sql`` wypisuje instrukcje bez łączenia.
``przenies-dane`` kopiuje raz tabele kont z bazy Nexus Home (``DANACO_NEXUS_1_ACCOUNTS_HOME_DATABASE_URL``).
Kody wyjścia: 0 powodzenie, 1 odmowa czynności albo nieaktualny schemat, 2 błąd użycia.
"""

from __future__ import annotations

import argparse
import asyncio
import sys

from nexus_accounts import admin, migrations
from nexus_accounts.config import get_accounts_settings
from nexus_accounts.data_transfer import TransferRefused, transfer_accounts
from nexus_home import migrations as migracje_home
from nexus_home.db import Database

DZIALANIA = ("pokaz", "blokuj", "odblokuj", "mfa-wylacz")


async def _konto(dzialanie: str, email: str, powod: str) -> str:
    database = Database(get_accounts_settings().database_url)
    try:
        await migrations.wymagaj_aktualnego(database)
        if dzialanie == "pokaz":
            return await admin.pokaz(database, email)
        if dzialanie == "blokuj":
            return await admin.blokuj(database, email, powod)
        if dzialanie == "odblokuj":
            return await admin.odblokuj(database, email, powod)
        return await admin.wylacz_drugi_skladnik(database, email, powod)
    finally:
        await database.close()


async def _schemat_stan() -> tuple[str, bool]:
    database = Database(get_accounts_settings().database_url)
    try:
        biezaca = await migrations.rewizja_bazy(database)
    finally:
        await database.close()
    docelowa = migrations.rewizja_docelowa()
    zgodna = migrations.kod_obsluzy_rewizje(biezaca, docelowa)
    opis = f"Rewizja bazy programu kont: {biezaca or 'brak schematu'}; rewizja kodu: {docelowa}."
    return (opis if zgodna else f"{opis} Wykonaj: {migrations.POLECENIE_MIGRACJI}"), zgodna


async def _schemat_migruj() -> str:
    database = Database(get_accounts_settings().database_url)
    try:
        wynik = await migrations.migruj(database)
    finally:
        await database.close()
    if not wynik.zmieniono:
        return f"Schemat bazy programu kont aktualny (rewizja {wynik.po})."
    return f"Schemat bazy programu kont: {wynik.przed or 'brak'} → {wynik.po}."


async def _przenies_dane() -> str:
    settings = get_accounts_settings()
    zrodlo, cel = Database(settings.home_database_url), Database(settings.database_url)
    try:
        await migracje_home.wymagaj_aktualnego(zrodlo)
        await migrations.wymagaj_aktualnego(cel)
        wynik = await transfer_accounts(zrodlo, cel)
    finally:
        await zrodlo.close()
        await cel.close()
    tabele = ", ".join(f"{nazwa} {liczba}" for nazwa, liczba in wynik.items() if liczba)
    return f"Przeniesiono {sum(wynik.values())} wierszy ({tabele or 'brak danych'})."


def _main(argv: list[str] | None) -> int:
    parser = argparse.ArgumentParser(prog="nexus-accounts-cli", description="Administracja programu kont")
    polecenia = parser.add_subparsers(dest="command", required=True)
    konto = polecenia.add_parser(
        "konto",
        help="Konto klienta: pokaz (stan), blokuj i odblokuj (kończą sesje i logowania aplikacji), "
        "mfa-wylacz (zdejmuje drugi składnik klientowi, który stracił telefon i kody zapasowe)",
    )
    konto.add_argument("dzialanie", choices=DZIALANIA)
    konto.add_argument("email", help="Adres e-mail konta")
    konto.add_argument("--powod", default="", help="Powód czynności (zapisany w dzienniku)")
    schemat = polecenia.add_parser("schemat", help="Rewizja schematu bazy programu kont")
    tryb = schemat.add_mutually_exclusive_group(required=True)
    tryb.add_argument("--stan", action="store_true", help="Rewizja bazy i kodu, bez zmian")
    tryb.add_argument("--migruj", action="store_true", help="Migracja do rewizji kodu (hak wydania)")
    tryb.add_argument("--sql", action="store_true", help="SQL migracji od pustej bazy, bez łączenia")
    polecenia.add_parser(
        "przenies-dane", help="Jednorazowa kopia tabel kont z bazy Nexus Home do pustej bazy programu kont"
    )
    argumenty = parser.parse_args(argv)
    if argumenty.command == "schemat":
        if argumenty.sql:
            print(migrations.sql_migracji(get_accounts_settings().database_url), end="")
            return 0
        if argumenty.migruj:
            print(asyncio.run(_schemat_migruj()))
            return 0
        opis, zgodna = asyncio.run(_schemat_stan())
        print(opis)
        return 0 if zgodna else 1
    if argumenty.command == "przenies-dane":
        if not get_accounts_settings().home_database_url:
            print(
                "Brak DANACO_NEXUS_1_ACCOUNTS_HOME_DATABASE_URL (baza Nexus Home, źródło danych).",
                file=sys.stderr,
            )
            return 2
        try:
            print(asyncio.run(_przenies_dane()))
        except TransferRefused as blad:
            print(str(blad), file=sys.stderr)
            return 1
        return 0
    try:
        print(asyncio.run(_konto(argumenty.dzialanie, argumenty.email, argumenty.powod)))
    except admin.BladAdministracji as blad:
        print(str(blad), file=sys.stderr)
        return 1
    return 0


def main(argv: list[str] | None = None) -> int:
    try:
        return _main(argv)
    except migrations.SchematNieaktualny as blad:
        print(str(blad), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
