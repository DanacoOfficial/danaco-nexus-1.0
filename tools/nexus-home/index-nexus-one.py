#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus-home/index-nexus-one.py
# Responsibility:   Implements index-nexus-one.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kopiuje wykaz pobrań Nexus One (``wydania.json`` z repozytorium wydań) do ``apps/nexus-home-web/download/nexus-one.json``.

Wykaz zapisują skrypty publikacji Nexus One (``catalog-releases.py strona``): ``{"wersje": [{"wersja", "data",
"kanal", "zmiany", "pliki": [{"system", "architektura", "rodzaj", "nazwa", "adres", "sha256", "rozmiar"}]}]}``.
Strona produktu czyta z ``pliki[]`` rodzaje ``metainstalator`` i ``instalator`` (Windows x64), ``apk`` (Android;
adres, rozmiar i sumę SHA-256) oraz ``sklep`` (Google Play; sam adres ``https``, bez pliku). Skrypt sprawdza te
założenia przed zapisem, więc błędny wykaz nie trafia na stronę; innych rodzajów nie przenosi.

  tools/nexus-home/index-nexus-one.py ŚCIEŻKA/wydania.json [--sprawdz]

Bez ``--sprawdz`` zapisuje plik strony (zmianę trzeba zatwierdzić i wydać Nexus Home: strona działa z niezmiennej
wersji). ``--sprawdz`` kończy kodem 1, gdy plik strony różni się od wygenerowanego. Skrypt nie wywołuje sieci.
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

CEL = Path(__file__).resolve().parents[2] / "apps" / "nexus-home-web" / "download" / "nexus-one.json"
RODZAJE = ("metainstalator", "instalator", "apk", "sklep")
RODZAJE_Z_PLIKIEM = ("metainstalator", "instalator", "apk")
SUMA = re.compile(r"[0-9a-f]{64}")
DATA = re.compile(r"\d{4}-\d{2}-\d{2}")


def sprawdz_plik(wersja: str, plik: dict) -> dict:
    rodzaj = plik.get("rodzaj")
    adres = plik.get("adres")
    if not isinstance(adres, str) or not adres.startswith("https://"):
        raise ValueError(
            f"wersja {wersja}, {rodzaj}: adres musi zaczynać się od https://"
        )
    wynik = {
        k: plik[k] for k in ("system", "architektura", "rodzaj", "adres") if k in plik
    }
    if rodzaj in RODZAJE_Z_PLIKIEM:
        if not isinstance(plik.get("sha256"), str) or not SUMA.fullmatch(
            plik["sha256"]
        ):
            raise ValueError(
                f"wersja {wersja}, {rodzaj}: brak sumy SHA-256 (64 cyfry szesnastkowe)"
            )
        if not isinstance(plik.get("rozmiar"), int) or plik["rozmiar"] <= 0:
            raise ValueError(f"wersja {wersja}, {rodzaj}: brak rozmiaru pliku")
        wynik.update(
            nazwa=str(plik.get("nazwa", "")),
            sha256=plik["sha256"],
            rozmiar=plik["rozmiar"],
        )
    return wynik


def przygotuj(zrodlo: dict) -> dict:
    wersje = zrodlo.get("wersje")
    if not isinstance(wersje, list):
        raise TypeError("wykaz nie ma listy „wersje”")
    wynik = []
    for wersja in wersje:
        numer = str(wersja.get("wersja", ""))
        if not numer or not DATA.fullmatch(str(wersja.get("data", ""))):
            raise ValueError(f"wersja {numer or '?'}: brak numeru albo daty RRRR-MM-DD")
        pliki = [
            sprawdz_plik(numer, p)
            for p in wersja.get("pliki", [])
            if p.get("rodzaj") in RODZAJE
        ]
        wynik.append(
            {
                "wersja": numer,
                "data": wersja["data"],
                "kanal": wersja.get("kanal", "stable"),
                "zmiany": [str(z) for z in wersja.get("zmiany", [])],
                "pliki": pliki,
            }
        )
    return {"wersje": wynik}


def main(argumenty: list[str]) -> int:
    sprawdz = "--sprawdz" in argumenty
    sciezki = [a for a in argumenty if not a.startswith("--")]
    if len(sciezki) != 1:
        print(__doc__, file=sys.stderr)
        return 2
    try:
        wynik = przygotuj(json.loads(Path(sciezki[0]).read_text(encoding="utf-8")))
    except (OSError, ValueError, TypeError, AttributeError) as blad:
        print(f"Wykaz odrzucony, nic nie zapisano: {blad}", file=sys.stderr)
        return 1
    tresc = json.dumps(wynik, indent=2, ensure_ascii=False) + "\n"
    if sprawdz:
        zgodny = CEL.is_file() and CEL.read_text(encoding="utf-8") == tresc
        print(
            "Wykaz strony zgodny z wydania.json."
            if zgodny
            else "Wykaz strony różni się od wydania.json."
        )
        return 0 if zgodny else 1
    CEL.write_text(tresc, encoding="utf-8")
    liczba_plikow = sum(len(w["pliki"]) for w in wynik["wersje"])
    print(f"Zapisano {CEL}: wersji {len(wynik['wersje'])}, plików {liczba_plikow}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
