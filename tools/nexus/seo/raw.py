#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/seo/raw.py
# Responsibility:   Implements raw.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kontrola surowego HTML-u witryny: co widzi robot, który nie uruchamia JavaScriptu.

Bierze listę adresów z ``<baza>/sitemap.xml`` (bez liczby na sztywno), pobiera każdy adres
zwykłym GET (bez JavaScriptu, bez ciasteczek, bez przekierowań) i sprawdza:

* kod 200,
* dokładnie jeden nagłówek ``<h1>`` poza ``<noscript>``,
* co najmniej 100 słów treści (bez skryptów, stylów i ``<noscript>``),
* co najmniej 10 odnośników ``<a href>``,
* JSON-LD strony (poprawny JSON i węzeł strony poza wydawcą, witryną i aplikacją),
* dokładnie jeden ``<title>``, jeden adres kanoniczny i jeden węzeł ``Organization``.

Wynik to tabela i suma ``N/M``. Kod wyjścia: 0 – wszystkie adresy przechodzą, 1 – któryś
zawodzi, 2 – mapa witryny niedostępna. Skrypt wysyła wyłącznie żądania GET.

    python3 tools/nexus/seo/raw.py http://127.0.0.1:8930
    python3 tools/nexus/seo/raw.py https://nexus.danaco-nexus.pl --basic-auth-plik $DANACO_NEXUS_1_SECRETS_DIR/caddy/admin-staging-basic-auth

Plik ``--basic-auth-plik`` ma jedną linię ``login:hasło``; skrypt nie wypisuje z niego niczego.
"""

from __future__ import annotations

import argparse
import base64
import json
import re
import sys
import urllib.error
import urllib.request
from dataclasses import dataclass, field
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

MIN_SLOW = 100
MIN_ODNOSNIKOW = 10
LIMIT_CZASU_S = 30
AGENT = "Mozilla/5.0 (kontrola surowego HTML Danaco Nexus; tylko odczyt)"
#: Węzły definiowane raz, w powłoce ``index.html``; węzeł strony to każdy inny.
TYPY_POWLOKI = frozenset({"Organization", "WebSite", "WebApplication"})


class Strona(HTMLParser):
    """Zbiera z dokumentu to, co ocenia kontrola: nagłówki, tekst, odnośniki, znaczniki głowy i JSON-LD."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.tytuly = 0
        self.kanoniczne = 0
        self.opisy = 0
        self.h1: list[str] = []
        self.odnosniki = 0
        self.jsonld: list[str] = []
        self._teksty: list[str] = []
        self._pomin = 0
        self._noscript = 0
        self._h1_poza_noscript = 0
        self._w_h1 = 0
        self._w_jsonld = False
        self._bufor_jsonld = ""
        self._bufor_h1 = ""
        self._w_body = False

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        a = {klucz.lower(): (wartosc or "") for klucz, wartosc in attrs}
        if tag == "body":
            self._w_body = True
        elif tag == "title":
            self.tytuly += 1
        elif tag == "meta" and a.get("name", "").lower() == "description":
            self.opisy += 1
        elif tag == "link" and "canonical" in a.get("rel", "").lower().split():
            self.kanoniczne += 1
        elif tag == "script":
            self._pomin += 1
            if a.get("type", "").lower() == "application/ld+json":
                self._w_jsonld = True
                self._bufor_jsonld = ""
        elif tag == "style":
            self._pomin += 1
        elif tag == "noscript":
            self._noscript += 1
        elif tag == "h1":
            self._w_h1 += 1
            self._bufor_h1 = ""
            if not self._noscript:
                self._h1_poza_noscript += 1
        elif tag == "a" and a.get("href") and self._w_body and not self._noscript:
            self.odnosniki += 1

    def handle_endtag(self, tag: str) -> None:
        if tag == "script":
            self._pomin = max(0, self._pomin - 1)
            if self._w_jsonld:
                self.jsonld.append(self._bufor_jsonld)
                self._w_jsonld = False
        elif tag == "style":
            self._pomin = max(0, self._pomin - 1)
        elif tag == "noscript":
            self._noscript = max(0, self._noscript - 1)
        elif tag == "h1" and self._w_h1:
            self._w_h1 -= 1
            if not self._noscript:
                self.h1.append(" ".join(self._bufor_h1.split()))

    def handle_data(self, dane: str) -> None:
        if self._w_jsonld:
            self._bufor_jsonld += dane
            return
        if self._pomin or self._noscript or not self._w_body:
            return
        if self._w_h1:
            self._bufor_h1 += dane
        self._teksty.append(dane)

    @property
    def liczba_h1(self) -> int:
        return len(self.h1)

    @property
    def slowa(self) -> int:
        return len([slowo for slowo in " ".join(self._teksty).split() if re.search(r"\w", slowo)])


def typy_jsonld(bloki: list[str]) -> tuple[list[str], int]:
    """Typy wszystkich węzłów JSON-LD (także w ``@graph`` i zagnieżdżone) i liczba bloków z błędem JSON."""
    typy: list[str] = []
    bledne = 0

    def zbierz(wezel: object) -> None:
        if isinstance(wezel, dict):
            typ = wezel.get("@type")
            if isinstance(typ, str):
                typy.append(typ)
            elif isinstance(typ, list):
                typy.extend(t for t in typ if isinstance(t, str))
            for wartosc in wezel.values():
                zbierz(wartosc)
        elif isinstance(wezel, list):
            for element in wezel:
                zbierz(element)

    for blok in bloki:
        try:
            zbierz(json.loads(blok))
        except ValueError:
            bledne += 1
    return typy, bledne


@dataclass
class Wynik:
    """Wynik kontroli jednego adresu."""

    sciezka: str
    status: int = 0
    h1: int = 0
    slowa: int = 0
    odnosniki: int = 0
    jsonld_strony: bool = False
    tytuly: int = 0
    kanoniczne: int = 0
    organizacje: int = 0
    uwagi: list[str] = field(default_factory=list)

    @property
    def przechodzi(self) -> bool:
        return not self.uwagi


def ocen(
    sciezka: str, status: int, html: str, *, min_slow: int = MIN_SLOW, min_odnosnikow: int = MIN_ODNOSNIKOW
) -> Wynik:
    """Ocenia surowy HTML jednego adresu według kryteriów z opisu modułu."""
    wynik = Wynik(sciezka=sciezka, status=status)
    if status != 200:
        wynik.uwagi.append(f"status {status}")
        return wynik
    strona = Strona()
    try:
        strona.feed(html)
        strona.close()
    except Exception as blad:  # noqa: BLE001 - błąd parsera to wynik strony, nie awaria kontroli
        wynik.uwagi.append(f"HTML nie do odczytania: {blad}")
        return wynik
    typy, bledne = typy_jsonld(strona.jsonld)
    wynik.h1 = strona.liczba_h1
    wynik.slowa = strona.slowa
    wynik.odnosniki = strona.odnosniki
    wynik.tytuly = strona.tytuly
    wynik.kanoniczne = strona.kanoniczne
    wynik.organizacje = typy.count("Organization")
    wynik.jsonld_strony = bledne == 0 and any(typ not in TYPY_POWLOKI for typ in typy)
    if wynik.h1 != 1:
        wynik.uwagi.append(f"h1: {wynik.h1}")
    if wynik.slowa < min_slow:
        wynik.uwagi.append(f"słowa: {wynik.slowa} < {min_slow}")
    if wynik.odnosniki < min_odnosnikow:
        wynik.uwagi.append(f"odnośniki: {wynik.odnosniki} < {min_odnosnikow}")
    if bledne:
        wynik.uwagi.append(f"JSON-LD: {bledne} bloków z błędem")
    elif not wynik.jsonld_strony:
        wynik.uwagi.append("JSON-LD strony: brak")
    if wynik.tytuly != 1:
        wynik.uwagi.append(f"title: {wynik.tytuly}")
    if wynik.kanoniczne != 1:
        wynik.uwagi.append(f"canonical: {wynik.kanoniczne}")
    if wynik.organizacje != 1:
        wynik.uwagi.append(f"Organization: {wynik.organizacje}")
    return wynik


def sciezki_z_mapy(xml: str) -> list[str]:
    """Ścieżki z ``<loc>`` mapy witryny: bez hosta, bez powtórzeń, w kolejności mapy."""
    wynik: list[str] = []
    for adres in re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", xml):
        adres = adres.replace("&amp;", "&")
        czesci = urlsplit(adres)
        sciezka = czesci.path or "/"
        if czesci.query:
            sciezka += "?" + czesci.query
        if len(sciezka) > 1:
            sciezka = sciezka.rstrip("/")
        if sciezka not in wynik:
            wynik.append(sciezka)
    return wynik


class _BezPrzekierowan(urllib.request.HTTPRedirectHandler):
    """Przekierowanie to wynik strony (status 301), nie powód do pójścia dalej."""

    def redirect_request(self, *argumenty, **nazwane):  # type: ignore[no-untyped-def]
        return None


def naglowek_basic(plik: Path) -> str:
    """Wartość nagłówka ``Authorization`` z pliku ``login:hasło`` (nic nie jest wypisywane)."""
    dane = plik.read_text(encoding="utf-8").strip()
    if ":" not in dane:
        raise ValueError(f"{plik}: oczekiwano jednej linii „login:hasło”")
    return "Basic " + base64.b64encode(dane.encode("utf-8")).decode("ascii")


def pobierz(url: str, autoryzacja: str | None = None) -> tuple[int, str]:
    """Zwykły GET: kod odpowiedzi i treść (przy błędzie HTTP – kod i treść błędu)."""
    zadanie = urllib.request.Request(
        url, method="GET", headers={"User-Agent": AGENT, "Accept": "text/html,*/*"}
    )
    if autoryzacja:
        zadanie.add_header("Authorization", autoryzacja)
    otwieracz = urllib.request.build_opener(_BezPrzekierowan)
    try:
        with otwieracz.open(zadanie, timeout=LIMIT_CZASU_S) as odpowiedz:
            return odpowiedz.status, odpowiedz.read().decode("utf-8", "replace")
    except urllib.error.HTTPError as blad:
        return blad.code, blad.read().decode("utf-8", "replace")


def tabela(wyniki: list[Wynik]) -> str:
    """Tabela tekstowa: jeden wiersz na adres, uwagi tylko przy błędzie."""
    szerokosc = max((len(w.sciezka) for w in wyniki), default=10)
    naglowek = f"{'adres':<{szerokosc}}  kod  h1  słowa  a   LD  tyt  can  org  wynik"
    wiersze = [naglowek, "-" * len(naglowek)]
    for w in wyniki:
        ld = "tak" if w.jsonld_strony else "nie"
        wiersze.append(
            f"{w.sciezka:<{szerokosc}}  {w.status:<3}  {w.h1:<2}  {w.slowa:<5}  {w.odnosniki:<3} {ld:<3} "
            f"{w.tytuly:<3}  {w.kanoniczne:<3}  {w.organizacje:<3}  "
            + ("OK" if w.przechodzi else "BŁĄD: " + "; ".join(w.uwagi))
        )
    return "\n".join(wiersze)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument(
        "baza", help="adres instancji, np. http://127.0.0.1:8930 albo https://nexus.danaco-nexus.pl"
    )
    parser.add_argument("--basic-auth-plik", type=Path, help="plik z jedną linią login:hasło (Basic Auth)")
    parser.add_argument("--min-slow", type=int, default=MIN_SLOW)
    parser.add_argument("--min-odnosnikow", type=int, default=MIN_ODNOSNIKOW)
    argumenty = parser.parse_args(argv)

    baza = argumenty.baza.rstrip("/")
    try:
        autoryzacja = naglowek_basic(argumenty.basic_auth_plik) if argumenty.basic_auth_plik else None
        status, mapa = pobierz(f"{baza}/sitemap.xml", autoryzacja)
    except (OSError, ValueError) as blad:
        print(f"Mapa witryny niedostępna: {type(blad).__name__}", file=sys.stderr)
        return 2
    if status != 200:
        print(f"Mapa witryny niedostępna: HTTP {status}", file=sys.stderr)
        return 2
    sciezki = sciezki_z_mapy(mapa)
    if not sciezki:
        print("Mapa witryny nie zawiera adresów.", file=sys.stderr)
        return 2

    wyniki: list[Wynik] = []
    for sciezka in sciezki:
        try:
            kod, html = pobierz(baza + sciezka, autoryzacja)
        except OSError as blad:
            wynik = Wynik(sciezka=sciezka, uwagi=[f"brak odpowiedzi: {type(blad).__name__}"])
        else:
            wynik = ocen(
                sciezka, kod, html, min_slow=argumenty.min_slow, min_odnosnikow=argumenty.min_odnosnikow
            )
        wyniki.append(wynik)
    print(tabela(wyniki))
    dobre = sum(1 for w in wyniki if w.przechodzi)
    print(f"\nWynik: {dobre}/{len(wyniki)}")
    return 0 if dobre == len(wyniki) else 1


if __name__ == "__main__":
    raise SystemExit(main())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
