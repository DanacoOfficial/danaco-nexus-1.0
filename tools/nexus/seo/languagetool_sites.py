#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/seo/languagetool_sites.py
# Responsibility:   Implements languagetool_sites.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kontrola LanguageTool dla tekstów witryny.

    python3 tools/nexus/seo/languagetool_sites.py --katalog frontend/dist/prerender \\
        --adres http://127.0.0.1:8010 --wyjatki tools/nexus/seo/languagetool_exceptions.json [--rownolegle N]

Dla każdego `index.html` z katalogu prerenderu wyciąga tekst widoczny z elementu `#root` (bez
skryptów, danych JSON-LD, stylów i elementów ukrytych), wysyła go do `/v2/check` usługi
LanguageTool (pl-PL, poziom „picky”), odsiewa trafienia według pliku wyjątków i wypisuje resztę
w postaci `adres: reguła: fragment`, a na końcu podsumowanie.

Kod wyjścia: 0 – zero błędów po odsiewie, 1 – zostały błędy, 2 – usługa niedostępna albo błędne
wywołanie (brak katalogu, plików `index.html` lub pliku wyjątków).

Plik wyjątków (JSON), każda pozycja z uzasadnieniem w polu `powod`:

    reguly_pomijane        – reguły z natury fałszywe dla nagłówków i etykiet: {regula, powod}
    reguly_w_etykietach    – reguły pomijane tylko na początku krótkiego akapitu (etykieta, znacznik,
                             komórka tabeli): {regula, maks_slow, powod}
    slowa                  – słowa spoza słownika (nazwy własne, programy, formaty; reguła słownika
                             i „nietypowa kombinacja liter” dla nazw typu CalDAV): {slowo, powod}
    trafienia_poprawne     – para (reguła, fragment) uznana za poprawne użycie, opcjonalnie tylko w
                             kontekście zawierającym podany tekst: {regula, fragment, [kontekst], powod}
    zawsze_bledy_kontekst  – fragmenty kontekstu, które są błędem mimo wpisu powyżej: {kontekst, powod}

Tylko biblioteka standardowa.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path

LIMIT_ZNAKOW = 14000
ELEMENTY_PUSTE = frozenset(
    {
        "area",
        "base",
        "br",
        "col",
        "embed",
        "hr",
        "img",
        "input",
        "link",
        "meta",
        "param",
        "source",
        "track",
        "wbr",
    }
)
ELEMENTY_POMIJANE = frozenset({"script", "style", "noscript", "template", "svg", "head", "title", "iframe"})
ELEMENTY_BLOKOWE = frozenset(
    {
        "address", "article", "aside", "blockquote", "body", "br", "button", "caption", "dd", "details",
        "div", "dl", "dt", "fieldset", "figcaption", "figure", "footer", "form", "h1", "h2", "h3", "h4",
        "h5", "h6", "header", "hr", "label", "li", "main", "nav", "ol", "option", "p", "pre", "section",
        "summary", "table", "td", "th", "tr", "ul",
    }
)  # fmt: skip


GRANICA = "\x00"
"""Znacznik granicy elementu wbudowanego: sąsiednie elementy (przyciski, odsyłacze, etykiety) bez
odstępu w HTML są w przeglądarce osobnymi wyrazami, więc między literami dostają spację."""


REGULY_SLOWNIKOWE = frozenset({"NIETYPOWA_KOMBINACJA_DUZYCH_I_MALYCH_LITER"})
KLASY_BLOKOWE = frozenset({"block", "flex", "grid", "table", "list-item"})
KLASY_KONTENEROW = frozenset({"flex", "inline-flex", "grid", "inline-grid"})


class UsługaNiedostępna(Exception):
    """LanguageTool nie odpowiada albo zwrócił odpowiedź, której nie da się odczytać."""


class WyciągaczTekstu(HTMLParser):
    """Zbiera tekst widoczny z `#root`: akapit to ciąg tekstu między granicami bloków.

    Granicą jest znacznik blokowy, element z klasą `block`/`flex`/`grid` (układ zapisany klasami
    narzędziowymi, np. `<span class="block">`) oraz każde dziecko kontenera `flex`/`grid`, bo
    w przeglądarce staje się osobnym blokiem. Elementy wbudowane sąsiadujące bez odstępu dostają
    spację między literami (`GRANICA`).
    """

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.akapity: list[str] = []
        self._biezacy: list[str] = []
        self._stos: list[tuple[str, bool, bool, bool]] = []  # (znacznik, w_root, kontener, blok)
        self._pomijane = 0
        self._w_root = False

    def _zamknij_akapit(self) -> None:
        surowy = "".join(self._biezacy)
        surowy = re.sub(r"\x00+", GRANICA, surowy)
        surowy = re.sub(r"(?<=\w)\x00(?=\w)", " ", surowy).replace(GRANICA, "")
        tekst = " ".join(surowy.split())
        if tekst:
            self.akapity.append(tekst)
        self._biezacy = []

    def _granica(self, blok: bool) -> None:
        if blok:
            self._zamknij_akapit()
        else:
            self._biezacy.append(GRANICA)

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        slownik = dict(attrs)
        if not self._w_root:
            if slownik.get("id") == "root" and tag not in ELEMENTY_PUSTE:
                self._w_root = True
                self._stos.append((tag, True, False, True))
            return
        klasy = set((slownik.get("class") or "").split())
        rodzic_kontener = bool(self._stos) and self._stos[-1][2]
        blok = tag in ELEMENTY_BLOKOWE or bool(klasy & KLASY_BLOKOWE) or rodzic_kontener
        if tag in ELEMENTY_PUSTE:
            if not self._pomijane:
                self._granica(blok)
            return
        kontener = bool(klasy & KLASY_KONTENEROW)
        if self._pomijane or tag in ELEMENTY_POMIJANE or "hidden" in slownik:
            self._pomijane += 1
        else:
            self._granica(blok)
        self._stos.append((tag, True, kontener, blok))

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if self._w_root and not self._pomijane and tag in ELEMENTY_BLOKOWE:
            self._zamknij_akapit()

    def handle_endtag(self, tag: str) -> None:
        if not self._w_root or tag in ELEMENTY_PUSTE or not self._stos:
            return
        _, _, _, blok = self._stos.pop()
        if self._pomijane:
            self._pomijane -= 1
        else:
            self._granica(blok)
        if not self._stos:
            self._w_root = False
            self._zamknij_akapit()

    def handle_data(self, data: str) -> None:
        if self._w_root and not self._pomijane:
            self._biezacy.append(data)


def tekst_widoczny(html: str) -> str:
    """Tekst widoczny z `#root` – akapity rozdzielone pustym wierszem (granica akapitu dla LanguageTool)."""
    parser = WyciągaczTekstu()
    parser.feed(html)
    parser.close()
    parser._zamknij_akapit()
    return "\n\n".join(parser.akapity)


def adres_strony(katalog: Path, plik: Path) -> str:
    czesci = plik.parent.relative_to(katalog).parts
    return "/" + "/".join(czesci)


def porcje(tekst: str, limit: int = LIMIT_ZNAKOW) -> list[tuple[int, str]]:
    """Dzieli tekst na porcje po akapitach; zwraca (przesunięcie, tekst)."""
    wynik: list[tuple[int, str]] = []
    biezaca: list[str] = []
    start = pozycja = dlugosc = 0
    for akapit in tekst.split("\n"):
        if dlugosc + len(akapit) + 1 > limit and biezaca:
            wynik.append((start, "\n".join(biezaca)))
            start, biezaca, dlugosc = pozycja, [], 0
        biezaca.append(akapit)
        dlugosc += len(akapit) + 1
        pozycja += len(akapit) + 1
    if biezaca:
        wynik.append((start, "\n".join(biezaca)))
    return wynik


def zapytaj(adres: str, tekst: str) -> dict:
    dane = urllib.parse.urlencode({"language": "pl-PL", "level": "picky", "text": tekst}).encode()
    try:
        with urllib.request.urlopen(f"{adres.rstrip('/')}/v2/check", data=dane, timeout=300) as odpowiedz:
            return json.load(odpowiedz)
    except (OSError, ValueError) as blad:
        raise UsługaNiedostępna(f"{adres}: {blad}") from blad


def wczytaj_wyjatki(sciezka: Path) -> dict:
    wyjatki = json.loads(sciezka.read_text(encoding="utf-8"))
    for klucz in (
        "reguly_pomijane",
        "reguly_w_etykietach",
        "slowa",
        "trafienia_poprawne",
        "zawsze_bledy_kontekst",
    ):
        for pozycja in wyjatki.get(klucz, []):
            if not str(pozycja.get("powod", "")).strip():
                raise ValueError(f"{sciezka}: pozycja z „{klucz}” bez uzasadnienia: {pozycja}")
    return {
        "reguly": {p["regula"] for p in wyjatki.get("reguly_pomijane", [])},
        "etykiety": {p["regula"]: int(p["maks_slow"]) for p in wyjatki.get("reguly_w_etykietach", [])},
        "slowa": {p["slowo"].lower() for p in wyjatki.get("slowa", [])},
        "poprawne": [
            (p["regula"], p["fragment"], p.get("kontekst")) for p in wyjatki.get("trafienia_poprawne", [])
        ],
        "bledy_kontekst": [p["kontekst"] for p in wyjatki.get("zawsze_bledy_kontekst", [])],
    }


def czy_wyjatek(trafienie: dict, wyjatki: dict) -> bool:
    regula, fragment, kontekst = trafienie["regula"], trafienie["fragment"], trafienie["kontekst"]
    if regula in wyjatki["reguly"]:
        return True
    if regula in REGULY_SLOWNIKOWE or regula.startswith("MORFOLOGIK"):
        if fragment.lower() in wyjatki["slowa"]:
            return True
    limit = wyjatki["etykiety"].get(regula)
    if (
        limit is not None
        and trafienie.get("poczatek_akapitu")
        and trafienie.get("slow_w_akapicie", 99) <= limit
    ):
        return True
    if any(z in kontekst for z in wyjatki["bledy_kontekst"]):
        return False
    return any(
        r == regula and f == fragment and (k is None or k in kontekst) for r, f, k in wyjatki["poprawne"]
    )


def trafienia_tekstu(adres_uslugi: str, tekst: str, wyjatki: dict) -> list[dict]:
    """Trafienia LanguageTool w tekście po odsiewie wyjątków."""
    wynik: list[dict] = []
    for _, kawalek in porcje(tekst):
        for m in zapytaj(adres_uslugi, kawalek)["matches"]:
            poczatek = kawalek.rfind("\n", 0, m["offset"]) + 1
            koniec = kawalek.find("\n", m["offset"])
            akapit = kawalek[poczatek : koniec if koniec >= 0 else len(kawalek)]
            trafienie = {
                "regula": m["rule"]["id"],
                "fragment": kawalek[m["offset"] : m["offset"] + m["length"]],
                "kontekst": m["context"]["text"].strip(),
                "komunikat": m["message"],
                "poczatek_akapitu": m["offset"] == poczatek,
                "slow_w_akapicie": len(akapit.split()),
            }
            if not czy_wyjatek(trafienie, wyjatki):
                wynik.append(trafienie)
    return wynik


def sprawdz_strone(plik: Path, katalog: Path, adres_uslugi: str, wyjatki: dict) -> list[str]:
    adres = adres_strony(katalog, plik)
    tekst = tekst_widoczny(plik.read_text(encoding="utf-8"))
    return [
        f"{adres}: {t['regula']}: „{t['fragment']}” – {t['komunikat']} [{t['kontekst'][:90]}]"
        for t in trafienia_tekstu(adres_uslugi, tekst, wyjatki)
    ]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--katalog", type=Path, required=True, help="katalog prerenderu z plikami index.html")
    parser.add_argument("--adres", default="http://127.0.0.1:8010", help="adres usługi LanguageTool")
    parser.add_argument("--wyjatki", type=Path, required=True, help="plik JSON z wyjątkami")
    parser.add_argument("--rownolegle", type=int, default=4, help="liczba równoległych zapytań (domyślnie 4)")
    opcje = parser.parse_args(argv)

    if not opcje.katalog.is_dir():
        print(f"brak katalogu {opcje.katalog}", file=sys.stderr)
        return 2
    pliki = sorted(opcje.katalog.rglob("index.html"))
    if not pliki:
        print(f"brak plików index.html w {opcje.katalog}", file=sys.stderr)
        return 2
    try:
        wyjatki = wczytaj_wyjatki(opcje.wyjatki)
    except (OSError, ValueError, KeyError) as blad:
        print(f"plik wyjątków: {blad}", file=sys.stderr)
        return 2

    try:
        with ThreadPoolExecutor(max_workers=max(1, opcje.rownolegle)) as pula:
            wyniki = list(pula.map(lambda p: sprawdz_strone(p, opcje.katalog, opcje.adres, wyjatki), pliki))
    except UsługaNiedostępna as blad:
        print(f"LanguageTool niedostępny: {blad}", file=sys.stderr)
        return 2

    bledy = [linia for wiersze in wyniki for linia in wiersze]
    for linia in bledy:
        print(linia)
    print(f"LanguageTool: {len(pliki)} adresów, błędów po odsiewie: {len(bledy)}")
    return 1 if bledy else 0


if __name__ == "__main__":
    sys.exit(main())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
