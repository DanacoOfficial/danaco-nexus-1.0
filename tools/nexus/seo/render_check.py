#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/seo/render_check.py
# Responsibility:   Implements render_check.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Renderowanie strony jak robot przestrzegający robots.txt (próba 11.1/4 audytu SEO z 28.09.2026).

Żądania do ścieżek zamkniętych w ``robots.txt`` są przerywane, a wszystko poza GET/HEAD blokowane
(żadnych kont próbnych ani formularzy). Wypisuje JSON: meta robots, adres kanoniczny, tytuł, H1,
liczbę słów, obecność kwot, odpowiedź FAQ o cenie i listę przerwanych żądań.

Użycie (środowisko z Playwright, np. ``$DANACO_NEXUS_1_PROGRAMS_DIR/bin/python-przegladarka``):

    render_check.py https://nexus.danaco-nexus.pl [ścieżka ...]
"""

from __future__ import annotations

import json
import re
import sys
import urllib.request
from typing import Any
from urllib.parse import urlsplit

from playwright.sync_api import Browser, Route, sync_playwright
from playwright.sync_api import Request as Zadanie

SCIEZKI = (
    "/",
    "/portal/cennik",
    "/portal/blog/plany-nexusa",
    "/portal/wiedza/skany-na-dane",
    "/portal/dokumentacja/pierwsze-uruchomienie",
    "/portal/blog",
)
# Własna nazwa, nie Googlebot: agregaty dziennika (aggregates_log.py) liczyłyby kontrolę jako
# wizyty robota Google — tak zafałszował je pierwszy pomiar 28.09.2026.
AGENT = "Mozilla/5.0 (compatible; DanacoNexusKontrolaSEO/1.0; +https://nexus.danaco-nexus.pl)"
ODCZYT = """() => {
  const tekst = (document.querySelector('main') || document.body).innerText;
  const faq = [...document.querySelectorAll('script[type="application/ld+json"]')]
    .map((s) => s.textContent).filter((t) => t.includes('FAQPage'));
  const cena = faq.map((t) => (t.match(/Ile kosztuje[^"]*"[^}]*"text":"([^"]*)"/) || [, ''])[1]);
  return {
    robots: document.querySelector('meta[name=robots]')?.content || '',
    canonical: document.querySelector('link[rel=canonical]')?.href || '',
    tytul: document.title,
    h1: document.querySelector('h1')?.innerText || '',
    slowa: tekst.split(/\\s+/).length,
    kwoty: /\\d+\\s?zł/.test(document.body.innerText),
    faq_cena: cena.join(' | '),
  };
}"""


def reguly(robots: str) -> list[tuple[bool, str]]:
    """Reguły grupy ``User-agent: *`` jako pary (czy Allow, wzorzec)."""
    wynik: list[tuple[bool, str]] = []
    grupa = False
    for wiersz in robots.splitlines():
        klucz, _, wartosc = wiersz.partition(":")
        klucz, wartosc = klucz.strip().lower(), wartosc.strip()
        if klucz == "user-agent":
            grupa = wartosc == "*"
        elif grupa and klucz in ("allow", "disallow") and wartosc:
            wynik.append((klucz == "allow", wartosc))
    return wynik


def dozwolony(zasady: list[tuple[bool, str]], sciezka: str) -> bool:
    """Rozstrzygnięcie jak u Google: najdłuższa pasująca reguła, przy remisie Allow."""
    pasujace = []
    for pozwol, regula in zasady:
        wzor = re.escape(regula).replace(r"\*", ".*")
        if wzor.endswith(r"\$"):
            wzor = wzor[:-2] + "$"
        if re.match(wzor, sciezka):
            pasujace.append((len(regula), pozwol))
    return max(pasujace)[1] if pasujace else True


def zbadaj(przegladarka: Browser, baza: str, sciezka: str, zasady: list[tuple[bool, str]]) -> dict[str, Any]:
    host = urlsplit(baza).hostname
    przerwane: set[str] = set()

    def trasa(route: Route, zadanie: Zadanie) -> None:
        adres = urlsplit(zadanie.url)
        pelna = adres.path + (f"?{adres.query}" if adres.query else "")
        if zadanie.method not in ("GET", "HEAD"):
            przerwane.add(f"{zadanie.method} {adres.path}")
            route.abort()
        elif adres.hostname == host and not dozwolony(zasady, pelna):
            przerwane.add(adres.path)
            route.abort()
        else:
            route.continue_()

    strona = przegladarka.new_page(user_agent=AGENT)
    try:
        strona.route("**/*", trasa)
        strona.goto(f"{baza}{sciezka}", wait_until="networkidle", timeout=60000)
        dane = strona.evaluate(ODCZYT)
    finally:
        strona.close()
    return {"sciezka": sciezka, **dane, "przerwane": sorted(przerwane)}


def main() -> int:
    baza = sys.argv[1].rstrip("/")
    sciezki = sys.argv[2:] or list(SCIEZKI)
    with urllib.request.urlopen(f"{baza}/robots.txt", timeout=30) as odpowiedz:
        zasady = reguly(odpowiedz.read().decode("utf-8"))
    with sync_playwright() as p:
        przegladarka = p.chromium.launch(args=["--no-sandbox"])
        try:
            wyniki = [zbadaj(przegladarka, baza, sciezka, zasady) for sciezka in sciezki]
        finally:
            przegladarka.close()
    print(json.dumps(wyniki, ensure_ascii=False, indent=1))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
