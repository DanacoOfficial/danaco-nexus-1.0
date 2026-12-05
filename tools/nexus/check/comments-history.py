#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/check/comments-history.py
# Responsibility:   Implements comments-history.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Komentarze z narracją historii i datami w kodzie klientów — zapadka w kontroli wydań.

    python3 narzedzia/check/comments-history.py [--zapisz-prog] [katalog ...]

Komentarz ma mówić, dlaczego kod jest taki, jaki jest — nie opowiadać, jak było wcześniej
i kiedy się zmieniło. Taka narracja („Wcześniej… 28.09.2026”, „sprzed wersji z września 2026”)
starzeje się z dnia na dzień, a historia i tak jest w gicie.

Skrypt przegląda komentarze (// i /* */) w plikach TS, TSX, JS, MJS, CJS, JSX, Kotlin i Java
i liczy wiersze komentarzy z datą (dd.mm.rrrr, rrrr-mm-dd, „miesiąc rrrr”) albo słowem
narracyjnym z listy. Kod 1, gdy trafień jest więcej niż próg zapisany w repozytorium
(narzedzia/check/comments-history.threshold) — nowych przybywać nie może; gdy mniej, przypomina
o obniżeniu progu (--zapisz-prog zapisuje bieżącą liczbę). Docelowo próg = 0.
Domyślne katalogi: frontend/src, desktop/src, extension/src, android/android/app/src.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

KORZEN = Path(__file__).resolve().parents[3]
PLIK_PROGU = Path(__file__).with_suffix(".threshold")
DOMYSLNE = ("apps/nexus-web/src", "apps/nexus-desktop/src", "apps/nexus-extension/src", "apps/nexus-android/android/app/src")
ROZSZERZENIA = {".ts", ".tsx", ".js", ".mjs", ".cjs", ".jsx", ".kt", ".java"}
POMIJANE_KATALOGI = {"node_modules", "dist", "build", ".gradle", "generated"}

#: Nazwy miesięcy w mianowniku, dopełniaczu i miejscowniku („wrzesień”, „września”, „we wrześniu”).
MIESIACE = (
    r"(?:stycz(?:eń|nia|niu)|lut(?:y|ego|ym)|mar(?:zec|ca|cu)|kwie(?:cień|tnia|tniu)|maj(?:a|u)?"
    r"|czerw(?:iec|ca|cu)|lip(?:iec|ca|cu)|sierp(?:ień|nia|niu)|wrze(?:sień|śnia|śniu)"
    r"|październik(?:a|u)?|listopad(?:a|zie)?|grud(?:zień|nia|niu))"
)
#: Daty: dd.mm.rrrr, rrrr-mm-dd, „miesiąc rrrr”. Przykład formatu („np. 20 września 2026”, data
#: w cudzysłowie „…”) nie jest narracją — zob. przyklad_formatu().
DATY = (
    re.compile(r"\b\d{1,2}\.\d{1,2}\.(?:19|20)\d{2}\b"),
    re.compile(r"\b(?:19|20)\d{2}-\d{2}-\d{2}\b"),
    re.compile(rf"\b{MIESIACE}\s+(?:19|20)\d{{2}}\b", re.IGNORECASE),
)
SLOWA = re.compile(
    r"\b(?:wcześniej|dotąd|dotychczas|do tej pory|kiedyś|dawniej|poprzednio|przed poprawką|po poprawce)\b",
    re.IGNORECASE,
)


def przyklad_formatu(tresc: str, poczatek: int) -> bool:
    """Data podana jako przykład formatu: po „np.” albo w cudzysłowie „…”."""
    przed = tresc[:poczatek]
    return "np." in przed[-12:] or przed.count("„") > przed.count("”")


def narracja(tresc: str) -> bool:
    if SLOWA.search(tresc):
        return True
    return any(
        not przyklad_formatu(tresc, dopasowanie.start())
        for wzorzec in DATY
        for dopasowanie in wzorzec.finditer(tresc)
    )


def komentarze(tekst: str) -> list[tuple[int, str]]:
    """Wiersze komentarzy (numer wiersza, treść) — z pominięciem napisów i szablonów w cudzysłowach."""
    wynik: list[tuple[int, str]] = []
    i, wiersz, n = 0, 1, len(tekst)
    while i < n:
        znak = tekst[i]
        if znak == "\n":
            wiersz += 1
            i += 1
        elif znak in "\"'`":
            i += 1
            while i < n and tekst[i] != znak:
                if tekst[i] == "\\":
                    i += 1
                elif tekst[i] == "\n":
                    wiersz += 1
                    if znak != "`":
                        break
                i += 1
            i += 1
        elif tekst.startswith("//", i):
            koniec = tekst.find("\n", i)
            koniec = n if koniec < 0 else koniec
            wynik.append((wiersz, tekst[i + 2 : koniec]))
            i = koniec
        elif tekst.startswith("/*", i):
            koniec = tekst.find("*/", i + 2)
            koniec = n if koniec < 0 else koniec
            for przesuniecie, tresc in enumerate(tekst[i + 2 : koniec].split("\n")):
                wynik.append((wiersz + przesuniecie, tresc))
            wiersz += tekst.count("\n", i, koniec)
            i = koniec + 2
        else:
            i += 1
    return wynik


def trafienia(katalogi: list[Path]) -> list[str]:
    znalezione: list[str] = []
    for katalog in katalogi:
        if not katalog.is_dir():
            continue
        for plik in sorted(katalog.rglob("*")):
            if plik.suffix not in ROZSZERZENIA or not plik.is_file():
                continue
            if POMIJANE_KATALOGI & set(plik.relative_to(katalog).parts):
                continue
            try:
                tekst = plik.read_text(encoding="utf-8")
            except (OSError, UnicodeDecodeError):
                continue
            for numer, tresc in komentarze(tekst):
                if narracja(tresc):
                    try:
                        nazwa = plik.relative_to(KORZEN)
                    except ValueError:
                        nazwa = plik
                    znalezione.append(f"{nazwa}:{numer}: {tresc.strip()[:120]}")
    return znalezione


def main(argumenty: list[str]) -> int:
    zapisz = "--zapisz-prog" in argumenty
    sciezki = [argument for argument in argumenty if argument != "--zapisz-prog"]
    katalogi = [Path(sciezka) if Path(sciezka).is_absolute() else KORZEN / sciezka for sciezka in sciezki or DOMYSLNE]
    lista = trafienia(katalogi)
    if zapisz:
        PLIK_PROGU.write_text(f"{len(lista)}\n", encoding="utf-8")
        print(f"próg zapisany: {len(lista)} ({PLIK_PROGU.relative_to(KORZEN)})")
        return 0
    prog = int(PLIK_PROGU.read_text(encoding="utf-8").strip()) if PLIK_PROGU.is_file() else 0
    for pozycja in lista:
        print(pozycja)
    print(f"komentarze z narracją historii albo datą: {len(lista)} (próg: {prog})")
    if len(lista) > prog:
        print(
            f"Przybyło {len(lista) - prog} — komentarz ma mówić dlaczego, nie kiedy i jak było wcześniej "
            "(historia jest w gicie).",
            file=sys.stderr,
        )
        return 1
    if len(lista) < prog:
        print(f"Ubyło {prog - len(lista)} — obniż próg: {Path(__file__).name} --zapisz-prog")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
