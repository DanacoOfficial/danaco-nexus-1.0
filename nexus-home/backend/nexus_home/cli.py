"""Polecenia Nexus Home: ``schemat``, ``oidc-klucze``, ``klucz-aplikacji``, ``przenies-konta``, ``platnosci``.

Wyjście podaje identyfikatory kluczy (``kid``), identyfikatory obiektów Stripe i liczby wierszy — nigdy
treści kluczy OIDC ani danych kont. Wyjątek: ``klucz-aplikacji`` drukuje nowy klucz aplikacji jeden raz.
"""

from __future__ import annotations

import argparse
import asyncio
import os
import secrets
import sys
from pathlib import Path

from nexus_home.config import get_settings
from nexus_home.db import Database
from nexus_home.dostep import PREFIKS_KLUCZA, skrot_klucza
from nexus_home.oidc.klienci import APLIKACJE
from nexus_home.oidc.klucze import magazyn
from nexus_home.platnosci.alarm_przydzialu import platnosci_bez_przydzialu
from nexus_home.platnosci.zdarzenia import ponow_zdarzenia, stan_dziennika
from nexus_home.przeniesienie_kont import BladPrzeniesienia, opis_wyniku, przenies_konta

ZMIENNA_ZRODLA = "NEXUS_HOME_ZRODLO_DATABASE_URL"
#: Tyle płatności bez przydziału wypisuje kontrola; resztę podaje liczbą.
POKAZ_PRZYPADKOW = 5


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


def _klucz_aplikacji(aplikacja: str) -> str:
    klucz = PREFIKS_KLUCZA + secrets.token_urlsafe(32)
    return (
        f"Klucz aplikacji (dla jej serwera, nie zostanie pokazany ponownie):\n{klucz}\n"
        f'Wpis w NEXUS_HOME_KLUCZE_APLIKACJI:\n"{aplikacja}": "{skrot_klucza(klucz)}"'
    )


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


async def _platnosci(dzialanie: str) -> tuple[str, int]:
    """``ponow`` przetwarza zdarzenia Stripe z błędem i osierocone; ``kontrola`` zgłasza kodem 1
    zdarzenia wymagające uwagi i płatności bez przydziału kredytów starsze niż godzina."""
    database = Database(get_settings().database_url)
    try:
        await database.create_schema()
        if dzialanie == "ponow":
            wynik = await ponow_zdarzenia(database)
            return f"Ponowione zdarzenia Stripe: {wynik['przetworzone']}, z błędem: {wynik['bledy']}.", 0
        dziennik = await stan_dziennika(database)
        braki = await platnosci_bez_przydzialu(database)
    finally:
        await database.close()
    wiersze = [
        f"Zdarzenia Stripe: z błędem {dziennik['blad']}, porzucone {dziennik['porzucone']}, "
        f"osierocone {dziennik['osierocone']}.",
        f"Płatności bez przydziału kredytów: {len(braki)}.",
    ]
    wiersze += [
        f"  {brak.rodzaj} {brak.obiekt} (zdarzenie {brak.zdarzenie}, {brak.minut} min)"
        for brak in braki[:POKAZ_PRZYPADKOW]
    ]
    if len(braki) > POKAZ_PRZYPADKOW:
        wiersze.append(f"  i {len(braki) - POKAZ_PRZYPADKOW} innych — sprawdź platnosci_zdarzenia.")
    return "\n".join(wiersze), 1 if braki or any(dziennik.values()) else 0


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
    klucz = polecenia.add_parser(
        "klucz-aplikacji",
        help="Wygeneruj klucz serwera aplikacji do pytania o dostęp kont; skrót idzie do konfiguracji",
    )
    klucz.add_argument("aplikacja", choices=APLIKACJE)
    konta = polecenia.add_parser(
        "przenies-konta", help=f"Przenieś konta z bazy Nexusa (adres w --z albo {ZMIENNA_ZRODLA})"
    )
    konta.add_argument("--z", dest="zrodlo", default="", help="Adres SQLAlchemy bazy Nexusa")
    konta.add_argument("--proba", action="store_true", help="Policz i wycofaj zapis")
    platnosci = polecenia.add_parser(
        "platnosci",
        help="Zdarzenia Stripe: ponow (z błędem i osierocone), kontrola (kod 1, gdy coś wymaga uwagi)",
    )
    platnosci.add_argument("dzialanie", choices=("ponow", "kontrola"))
    argumenty = parser.parse_args(argv)

    if argumenty.command == "schemat":
        print(asyncio.run(_schemat()))
    elif argumenty.command == "klucz-aplikacji":
        print(_klucz_aplikacji(argumenty.aplikacja))
    elif argumenty.command == "oidc-klucze":
        print(_klucze_oidc(argumenty.dzialanie, argumenty.zrodlo))
    elif argumenty.command == "platnosci":
        opis, kod = asyncio.run(_platnosci(argumenty.dzialanie))
        print(opis)
        return kod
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
