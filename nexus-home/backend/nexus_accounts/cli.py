# Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
"""Polecenia programu kont: ``nexus-accounts-cli konto|schemat``.

``konto pokaz|blokuj|odblokuj|mfa-wylacz`` — czynności administratora na koncie klienta (``admin``);
plan ręczny nadaje ``nexus-home-cli konto plan`` (Nexus Home). ``schemat --stan`` porównuje rewizję bazy
z kodem bez zmian; migrację wykonuje hak wydania (do porcji 4e wspólna baza ``nexus_home``).
Kody wyjścia: 0 powodzenie, 1 odmowa czynności albo nieaktualny schemat, 2 błąd użycia.
"""

from __future__ import annotations

import argparse
import asyncio
import sys

from nexus_accounts import admin
from nexus_home import migrations
from nexus_home.config import get_settings
from nexus_home.db import Database

DZIALANIA = ("pokaz", "blokuj", "odblokuj", "mfa-wylacz")


async def _konto(dzialanie: str, email: str, powod: str) -> str:
    database = Database(get_settings().database_url)
    try:
        await database.wymagaj_aktualnego_schematu()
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
    database = Database(get_settings().database_url)
    try:
        biezaca = await migrations.rewizja_bazy(database)
    finally:
        await database.close()
    docelowa = migrations.rewizja_docelowa()
    zgodna = migrations.kod_obsluzy_rewizje(biezaca, docelowa)
    opis = f"Rewizja bazy: {biezaca or 'brak schematu'}; rewizja kodu: {docelowa}."
    return (opis if zgodna else f"{opis} Wykonaj: {migrations.POLECENIE_MIGRACJI}"), zgodna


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
    schemat = polecenia.add_parser("schemat", help="Rewizja schematu bazy kont")
    schemat.add_argument("--stan", action="store_true", required=True, help="Rewizja bazy i kodu, bez zmian")
    argumenty = parser.parse_args(argv)
    if argumenty.command == "schemat":
        opis, zgodna = asyncio.run(_schemat_stan())
        print(opis)
        return 0 if zgodna else 1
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
