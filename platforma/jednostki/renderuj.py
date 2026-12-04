#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Renderuje jednostki systemd Danaco Nexus z szablonów i pliku wartości serwera.

Szablony leżą w platforma/jednostki/szablony/<jednostka>.szablon, pliki nadpisań (drop-in) w
platforma/jednostki/szablony/<jednostka>.d/<plik>.conf.szablon, wartości serwera
w platforma/kontrole/wartosci-<serwer>.env. Gotowe jednostki trafiają do repozytorium konfiguracji serwera
(danaco-server-config/systemd/nexus/danaco-nexus), skąd na serwer kopiuje je danaco-config-deploy;
repozytorium Nexusa nie trzyma wyrenderowanych jednostek.

Składnia szablonu:
  @NAZWA@    wartość z pliku; pusta to błąd, bo systemd czyta `User=` czy `ReadWritePaths=`
             bez wartości jako wyzerowanie ustawienia,
  @?NAZWA@   na początku wiersza: wiersz zostaje tylko wtedy, gdy NAZWA ma wartość.
Plik wartości: wiersze NAZWA=wartość bez spacji i cudzysłowów (czyta go też powłoka), # komentarz.

Użycie:
  platforma/jednostki/renderuj.py --wartosci platforma/kontrole/wartosci-ns341156.env --do <katalog>
  platforma/jednostki/renderuj.py --wartosci <plik> --do <katalog> --sprawdz
  --sprawdz       niczego nie zapisuje, porównuje z plikami w katalogu (kod 1 przy różnicy),
  --bez-naglowka  bez komentarza o pochodzeniu pliku.
"""

from __future__ import annotations

import argparse
import difflib
import os
import re
import sys
from collections.abc import Mapping
from pathlib import Path

KATALOG = Path(__file__).resolve().parent
SZABLONY = KATALOG / "szablony"
ROZSZERZENIE = ".szablon"
# Pierwszy wiersz każdego pliku repozytorium konfiguracji serwera wskazuje jego źródło
# (konwencja danaco-config).
KATALOG_KONFIGURACJI = "danaco-server-config/systemd/nexus/danaco-nexus"

ZMIENNA = r"[A-Z][A-Z0-9_]*"
ZNACZNIK = re.compile(rf"@(\??)({ZMIENNA})@")
WARUNEK = re.compile(rf"@\?({ZMIENNA})@")
POZOSTALOSC = re.compile(r"@\??[A-Za-z_][A-Za-z0-9_]*@")
WPIS = re.compile(rf"({ZMIENNA})=(.*)")
WARTOSC = re.compile(r"[A-Za-z0-9_./:+,=-]*")
# Wiersz warunkowy wyłącza pusta wartość; „nie” włączyłoby go wbrew intencji.
FALSZ = frozenset({"nie", "no", "false", "off", "0"})


class BladSzablonu(ValueError):
    """Szablon albo plik wartości nie dają poprawnej jednostki."""


def wczytaj_wartosci(sciezka: Path) -> dict[str, str]:
    wartosci: dict[str, str] = {}
    for numer, wiersz in enumerate(sciezka.read_text(encoding="utf-8").splitlines(), start=1):
        wiersz = wiersz.strip()
        if not wiersz or wiersz.startswith("#"):
            continue
        miejsce = f"{sciezka.name}:{numer}"
        dopasowanie = WPIS.fullmatch(wiersz)
        if not dopasowanie:
            raise BladSzablonu(f"{miejsce}: oczekiwano NAZWA=wartość (nazwa wielkimi literami)")
        nazwa, wartosc = dopasowanie.groups()
        if not WARTOSC.fullmatch(wartosc):
            raise BladSzablonu(
                f"{miejsce}: wartość {nazwa} ma znak spoza [A-Za-z0-9_./:+,=-] — spacja, cudzysłów "
                "czy $ znaczą co innego dla powłoki, systemd i renderera"
            )
        if nazwa in wartosci:
            raise BladSzablonu(f"{miejsce}: {nazwa} podana drugi raz")
        wartosci[nazwa] = wartosc
    return wartosci


def _wartosc(wartosci: Mapping[str, str], zmienna: str, miejsce: str) -> str:
    if zmienna not in wartosci:
        raise BladSzablonu(f"{miejsce}: brak {zmienna} w pliku wartości")
    return wartosci[zmienna]


def _podstaw(wiersz: str, wartosci: Mapping[str, str], miejsce: str) -> str:
    def zamien(dopasowanie: re.Match[str]) -> str:
        warunkowa, zmienna = dopasowanie.groups()
        if warunkowa:
            raise BladSzablonu(f"{miejsce}: @?{zmienna}@ działa tylko na początku wiersza")
        wartosc = _wartosc(wartosci, zmienna, miejsce)
        if not wartosc:
            raise BladSzablonu(f"{miejsce}: {zmienna} jest pusta, a wpis bez wartości zeruje ustawienie")
        return wartosc

    return ZNACZNIK.sub(zamien, wiersz)


def renderuj(szablon: str, wartosci: Mapping[str, str], nazwa: str = "szablon") -> str:
    wynik = []
    for numer, wiersz in enumerate(szablon.splitlines(keepends=True), start=1):
        miejsce = f"{nazwa}:{numer}"
        warunek = WARUNEK.match(wiersz)
        if warunek:
            flaga = _wartosc(wartosci, warunek.group(1), miejsce)
            if flaga.lower() in FALSZ:
                raise BladSzablonu(
                    f"{miejsce}: {warunek.group(1)}={flaga} włącza wiersz; wyłącza go pusta wartość"
                )
            if not flaga:
                continue
            wiersz = wiersz[warunek.end() :]
        wynik.append(_podstaw(wiersz, wartosci, miejsce))
    tekst = "".join(wynik)
    pozostalosc = POZOSTALOSC.search(tekst)
    if pozostalosc:
        raise BladSzablonu(f"{nazwa}: nierozpoznany symbol {pozostalosc.group(0)}")
    return tekst


def naglowek(szablon: str, plik_wartosci: str) -> str:
    nazwa = szablon.removesuffix(ROZSZERZENIE)
    return (
        f"# Wygenerowane z danaco-config: {KATALOG_KONFIGURACJI}/{nazwa} — "
        "wdraża danaco-config-deploy (kopia); "
        "nie edytować na serwerze, zmiana w repozytorium.\n"
        f"# Wygenerowano z szablonu platforma/jednostki/szablony/{szablon} i wartości {plik_wartosci}\n"
        "# (platforma/jednostki/renderuj.py). Nie edytuj tutaj — zmień szablon i wyrenderuj ponownie.\n"
    )


def renderuj_katalog(
    szablony: Path, wartosci: Mapping[str, str], plik_wartosci: str | None
) -> dict[str, str]:
    """Zwraca {nazwa jednostki: treść}; bez nagłówka, gdy ``plik_wartosci`` to None."""
    pliki = sorted(szablony.glob(f"*{ROZSZERZENIE}")) + sorted(szablony.glob(f"*.d/*{ROZSZERZENIE}"))
    if not pliki:
        raise BladSzablonu(f"brak szablonów *{ROZSZERZENIE} w {szablony}")
    jednostki = {}
    for plik in pliki:
        nazwa = plik.relative_to(szablony).as_posix()
        tekst = renderuj(plik.read_bytes().decode("utf-8"), wartosci, nazwa)
        if plik_wartosci is not None:
            tekst = naglowek(nazwa, plik_wartosci) + tekst
        jednostki[nazwa.removesuffix(ROZSZERZENIE)] = tekst
    return jednostki


def zapisz(cel: Path, jednostki: Mapping[str, str]) -> None:
    for nazwa, tekst in jednostki.items():
        docelowy = cel / nazwa
        docelowy.parent.mkdir(parents=True, exist_ok=True)
        tymczasowy = docelowy.parent / f".{docelowy.name}.tmp"
        tymczasowy.write_bytes(tekst.encode("utf-8"))
        tymczasowy.chmod(0o644)
        os.replace(tymczasowy, docelowy)
        print(f"ZAPISANO {cel / nazwa}")


def porownaj(cel: Path, jednostki: Mapping[str, str]) -> int:
    """Wypisuje stan każdej jednostki względem katalogu ``cel``; zwraca liczbę różnic."""
    roznice = 0
    for nazwa, tekst in jednostki.items():
        plik = cel / nazwa
        if not plik.is_file():
            print(f"BRAK     {nazwa}")
            roznice += 1
            continue
        obecny = plik.read_bytes().decode("utf-8")
        if obecny == tekst:
            print(f"OK       {nazwa}")
            continue
        print(f"RÓŻNICA  {nazwa}")
        sys.stdout.writelines(
            difflib.unified_diff(
                obecny.splitlines(keepends=True),
                tekst.splitlines(keepends=True),
                str(plik),
                f"szablon {nazwa}",
            )
        )
        roznice += 1
    return roznice


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Jednostki systemd Danaco Nexus z szablonów.")
    parser.add_argument("--wartosci", type=Path, required=True, help="plik NAZWA=wartość serwera")
    parser.add_argument("--do", dest="cel", type=Path, required=True, help="katalog na gotowe jednostki")
    parser.add_argument("--szablony", type=Path, default=SZABLONY, help="katalog szablonów *.szablon")
    parser.add_argument("--sprawdz", action="store_true", help="tylko porównanie z katalogiem --do")
    parser.add_argument("--bez-naglowka", action="store_true", help="bez komentarza o pochodzeniu pliku")
    args = parser.parse_args(argv)
    try:
        if not args.sprawdz and args.cel.resolve() == KATALOG:
            raise BladSzablonu(f"{KATALOG} to katalog szablonów i renderera — renderuj do innego katalogu")
        wartosci = wczytaj_wartosci(args.wartosci)
        jednostki = renderuj_katalog(
            args.szablony, wartosci, None if args.bez_naglowka else args.wartosci.name
        )
        if args.sprawdz:
            return 1 if porownaj(args.cel, jednostki) else 0
        zapisz(args.cel, jednostki)
    except (BladSzablonu, OSError) as blad:
        print(f"Błąd: {blad}", file=sys.stderr)
        return 2
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
