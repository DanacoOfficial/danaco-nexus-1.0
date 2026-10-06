"""Polecenia administracyjne Nexus Home: ``schemat``, ``oidc-klucze`` i ``przenies-konta``.

Wyjście podaje wyłącznie identyfikatory kluczy (``kid``) i liczby wierszy — nigdy treści kluczy
ani danych kont.
"""

from __future__ import annotations

import argparse
import asyncio
import os
import sys
from pathlib import Path

from nexus_home.config import get_settings
from nexus_home.db import Database
from nexus_home.oidc.klucze import magazyn
from nexus_home.przeniesienie_kont import BladPrzeniesienia, opis_wyniku, przenies_konta

ZMIENNA_ZRODLA = "NEXUS_HOME_ZRODLO_DATABASE_URL"


def _klucze_oidc(dzialanie: str, zrodlo: Path | None) -> str:
    klucze = magazyn(get_settings().oidc_klucze_dir)
    if dzialanie == "przenies":
        if zrodlo is None or not zrodlo.is_dir():
            raise SystemExit("oidc-klucze przenies: wskaż katalog kluczy Nexusa (--z KATALOG).")
        przyjete = klucze.przyjmij(zrodlo)
        aktywny = klucze.aktywny().kid
        return f"Przeniesione klucze: {', '.join(przyjete) or 'brak nowych'}.\nAktywny: {aktywny}"
    if dzialanie == "rotuj":
        return f"Nowy aktywny klucz: {klucze.rotuj()}. Poprzednie zostają w JWKS przez dobę."
    if dzialanie == "sprzataj":
        usuniete = klucze.sprzataj()
        return f"Usunięte klucze: {', '.join(usuniete)}." if usuniete else "Nie ma kluczy do usunięcia."
    aktywny = klucze.aktywny().kid
    opublikowane = ", ".join(klucz.kid for klucz in klucze.opublikowane())
    return f"Katalog: {klucze.katalog}\nAktywny: {aktywny}\nW JWKS: {opublikowane}"


async def _schemat() -> str:
    database = Database(get_settings().database_url)
    try:
        await database.create_schema()
    finally:
        await database.close()
    return "Schemat bazy Nexus Home jest aktualny."


async def _przenies_konta(adres_zrodla: str, proba: bool) -> str:
    zrodlo, cel = Database(adres_zrodla), Database(get_settings().database_url)
    try:
        return opis_wyniku(await przenies_konta(zrodlo, cel, proba), proba)
    finally:
        await zrodlo.close()
        await cel.close()


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="nexus-home-cli", description="Administracja Nexus Home")
    polecenia = parser.add_subparsers(dest="command", required=True)
    polecenia.add_parser("schemat", help="Utwórz brakujące tabele i kolumny")
    klucze = polecenia.add_parser(
        "oidc-klucze",
        help="Klucze podpisu OIDC: pokaz (zakłada pierwszy), rotuj, sprzataj, przenies (z katalogu Nexusa)",
    )
    klucze.add_argument("dzialanie", choices=("pokaz", "rotuj", "sprzataj", "przenies"))
    klucze.add_argument("--z", dest="zrodlo", type=Path, help="Katalog kluczy Nexusa (dla przenies)")
    konta = polecenia.add_parser(
        "przenies-konta", help=f"Przenieś konta z bazy Nexusa (adres w --z albo {ZMIENNA_ZRODLA})"
    )
    konta.add_argument("--z", dest="zrodlo", default="", help="Adres SQLAlchemy bazy Nexusa")
    konta.add_argument("--proba", action="store_true", help="Policz i wycofaj zapis")
    argumenty = parser.parse_args(argv)

    if argumenty.command == "schemat":
        print(asyncio.run(_schemat()))
    elif argumenty.command == "oidc-klucze":
        print(_klucze_oidc(argumenty.dzialanie, argumenty.zrodlo))
    else:
        adres = argumenty.zrodlo or os.environ.get(ZMIENNA_ZRODLA, "")
        if not adres:
            print(f"przenies-konta: podaj adres bazy Nexusa (--z albo {ZMIENNA_ZRODLA}).", file=sys.stderr)
            return 2
        try:
            print(asyncio.run(_przenies_konta(adres, argumenty.proba)))
        except BladPrzeniesienia as blad:
            print(f"Przeniesienie przerwane, nic nie zapisano: {blad}", file=sys.stderr)
            return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
