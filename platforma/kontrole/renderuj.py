#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Renderuje szablon konfiguracji serwera: symbole {{NAZWA}} zastępuje wartościami serwera.

Szablon ma przyrostek ``.szablon`` (np. ``deploy/postgres/pg_hba.conf.szablon``); szablon katalogu
ma go w nazwie katalogu i plików (``deploy/chmura/php.szablon/nextcloud.ini.szablon`` →
``chmura/php/nextcloud.ini``), bo PHP wczytuje z katalogu ustawień każdy plik ``*.ini``. Gotowe
pliki zapisuje deploy/instalacja.sh w ``konfiguracja/`` produkcji — repozytorium ich nie trzyma.

Symbol to ``{{NAZWA}}`` z wielkich liter, cyfr i podkreślnika. Wartości serwera leżą
w ``platforma/kontrole/wartosci-<serwer>.env`` — tym samym pliku, z którego powstają jednostki systemd —
w wierszach ``NAZWA=wartość`` (wartość do końca wiersza, bez cudzysłowów; ``#`` zaczyna komentarz).
Kolejny plik ``-w`` nadpisuje wcześniejszy.

PostgreSQL, Valkey i Qdrant nie rozwijają zmiennych w swoich plikach, więc niepełny wynik nie
może powstać: symbol bez wartości albo ``{{`` bez poprawnego symbolu kończy pracę kodem 2
bez zapisu. Właściciela wyniku wyznacza konto, które uruchamia renderer.

Użycie:
  renderuj.py -w WARTOSCI SZABLON                       wynik na standardowe wyjście
  renderuj.py -w WARTOSCI SZABLON -o WYNIK [--tryb 640] zapis atomowy
  renderuj.py -w WARTOSCI SZABLON -o WYNIK --sprawdz    kod 0 = zgodny, 1 = różnica (z diffem)
"""

from __future__ import annotations

import argparse
import difflib
import os
import re
import sys
import tempfile
from pathlib import Path

NAZWA = re.compile(r"[A-Z][A-Z0-9_]*")
SYMBOL = re.compile(r"\{\{(" + NAZWA.pattern + r")\}\}")


class BladSzablonu(ValueError):
    """Szablon albo plik wartości, z którego nie powstanie pełny plik konfiguracji."""


def czytaj(sciezka: Path) -> str:
    """Treść pliku bez zmiany końców wierszy — wynik ma być zgodny co do bajtu."""
    with open(sciezka, encoding="utf-8", newline="") as plik:
        return plik.read()


def wczytaj_wartosci(sciezka: Path) -> dict[str, str]:
    wartosci: dict[str, str] = {}
    for numer, wiersz in enumerate(czytaj(sciezka).splitlines(), start=1):
        if not wiersz.strip() or wiersz.lstrip().startswith("#"):
            continue
        nazwa, znak, wartosc = wiersz.partition("=")
        if not znak or not NAZWA.fullmatch(nazwa):
            raise BladSzablonu(f"{sciezka}:{numer}: oczekiwano NAZWA=wartość")
        if nazwa in wartosci:
            raise BladSzablonu(f"{sciezka}:{numer}: {nazwa} podane drugi raz")
        wartosci[nazwa] = wartosc.rstrip()
    return wartosci


def renderuj(tekst: str, wartosci: dict[str, str]) -> str:
    brakujace: set[str] = set()
    for poczatek in re.finditer(r"\{\{", tekst):
        symbol = SYMBOL.match(tekst, poczatek.start())
        if symbol is None:
            wiersz = tekst.count("\n", 0, poczatek.start()) + 1
            raise BladSzablonu(f"wiersz {wiersz}: „{{{{” bez poprawnego symbolu {{{{NAZWA}}}}")
        if symbol.group(1) not in wartosci:
            brakujace.add(symbol.group(1))
    if brakujace:
        raise BladSzablonu("brak wartości: " + ", ".join(sorted(brakujace)))
    return SYMBOL.sub(lambda symbol: wartosci[symbol.group(1)], tekst)


def zapisz(cel: Path, tekst: str, tryb: int | None) -> None:
    """Zapis przez plik tymczasowy w katalogu celu: usługa nie przeczyta połowy pliku."""
    if tryb is None:
        tryb = cel.stat().st_mode & 0o7777 if cel.exists() else 0o644
    deskryptor, tymczasowy = tempfile.mkstemp(dir=cel.parent, prefix=f".{cel.name}.")
    try:
        with os.fdopen(deskryptor, "w", encoding="utf-8", newline="") as plik:
            plik.write(tekst)
        os.chmod(tymczasowy, tryb)
        os.replace(tymczasowy, cel)
    except BaseException:
        Path(tymczasowy).unlink(missing_ok=True)
        raise


def main(argumenty: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Renderuje szablon konfiguracji serwera ({{NAZWA}}).")
    parser.add_argument("szablon", type=Path)
    parser.add_argument("-w", "--wartosci", type=Path, action="append", required=True, help="NAZWA=wartość")
    parser.add_argument("-o", "--wynik", type=Path, help="plik wynikowy (bez tego: standardowe wyjście)")
    parser.add_argument("--tryb", type=lambda tekst: int(tekst, 8), help="prawa wyniku ósemkowo, np. 640")
    parser.add_argument("--sprawdz", action="store_true", help="tylko porównaj z plikiem wynikowym")
    opcje = parser.parse_args(argumenty)
    if opcje.sprawdz and opcje.wynik is None:
        parser.error("--sprawdz wymaga -o WYNIK")

    try:
        wartosci: dict[str, str] = {}
        for plik in opcje.wartosci:
            wartosci.update(wczytaj_wartosci(plik))
        tekst = renderuj(czytaj(opcje.szablon), wartosci)
        if opcje.sprawdz:
            obecny = czytaj(opcje.wynik) if opcje.wynik.exists() else None
            if obecny == tekst:
                return 0
            if obecny is None:
                print(f"{opcje.wynik}: brak pliku")
            else:
                sys.stdout.writelines(
                    difflib.unified_diff(
                        obecny.splitlines(keepends=True),
                        tekst.splitlines(keepends=True),
                        fromfile=str(opcje.wynik),
                        tofile=str(opcje.szablon),
                    )
                )
            return 1
        if opcje.wynik is None:
            sys.stdout.buffer.write(tekst.encode("utf-8"))
        else:
            zapisz(opcje.wynik, tekst, opcje.tryb)
    except (BladSzablonu, OSError) as blad:
        print(f"renderuj: {opcje.szablon}: {blad}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    sys.exit(main())
