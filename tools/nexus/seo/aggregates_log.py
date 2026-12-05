#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/seo/aggregates_log.py
# Responsibility:   Implements aggregates_log.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Dzienne agregaty dziennika dostępu Caddy dla pomiaru SEO — bez adresów IP w wynikach.

Pomiar SEO wymaga trzech liczb, których nie da Search Console: które adresy kończą się 404,
które roboty (wyszukiwarki i asystenci AI) odwiedzają serwis i skąd przychodzą wejścia
z wyszukiwarek. Skrypt czyta dziennik dostępu Caddy w formacie JSON (``log { format json }``)
i zapisuje po jednym pliku JSON na dzień (UTC).

Prywatność: adres IP służy wyłącznie do opcjonalnego potwierdzenia robota odwrotnym DNS
(``--dns``) i nie trafia do wyników ani do dziennika skryptu. Zapytania (``?…``) są
odcinane od ścieżek, bo potrafią nieść tokeny i adresy e-mail.

Użycie (dziennik czyta konto ``caddy`` albo root):

    aggregates_log.py --dziennik $DANACO_NEXUS_1_LOGS_DIR/nexus-home/production/caddy/danaco-nexus.access.log \\
        --wyniki <katalog wyników> [--dns]

Wynik ``<wyniki>/<RRRR-MM-DD>.json`` jest nadpisywany przy każdym przebiegu, więc skrypt
można uruchamiać co godzinę; dzienniki obrócone (``*.log-*``) podaje się kolejnymi
``--dziennik``.
"""

from __future__ import annotations

import argparse
import gzip
import json
import socket
import sys
from collections import Counter, defaultdict
from collections.abc import Iterable, Iterator
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

#: Roboty według fragmentu nagłówka User-Agent (kolejność ma znaczenie: pierwszy trafiony wygrywa).
ROBOTY: tuple[tuple[str, str], ...] = (
    ("Googlebot", "Googlebot"),
    ("Google-InspectionTool", "Google-InspectionTool"),
    ("GoogleOther", "GoogleOther"),
    ("Google-Extended", "Google-Extended"),
    ("bingbot", "bingbot"),
    ("BingPreview", "bingbot"),
    ("DuckDuckBot", "DuckDuckBot"),
    ("YandexBot", "YandexBot"),
    ("Applebot", "Applebot"),
    ("OAI-SearchBot", "OAI-SearchBot"),
    ("ChatGPT-User", "ChatGPT-User"),
    ("GPTBot", "GPTBot"),
    ("Claude-SearchBot", "Claude-SearchBot"),
    ("Claude-User", "Claude-User"),
    ("ClaudeBot", "ClaudeBot"),
    ("PerplexityBot", "PerplexityBot"),
    ("Perplexity-User", "Perplexity-User"),
    ("CCBot", "CCBot"),
    ("facebookexternalhit", "facebookexternalhit"),
    ("LinkedInBot", "LinkedInBot"),
    ("Slackbot", "Slackbot"),
    ("AhrefsBot", "AhrefsBot"),
    ("SemrushBot", "SemrushBot"),
)
#: Domeny odwrotnego DNS, które potwierdzają robota (dokumentacja Google i Microsoft).
DNS_ROBOTOW = {
    "Googlebot": (".googlebot.com", ".google.com", ".googleusercontent.com"),
    "Google-InspectionTool": (".googlebot.com", ".google.com"),
    "GoogleOther": (".googlebot.com", ".google.com"),
    "bingbot": (".search.msn.com",),
}
#: Źródła wejść według domeny w nagłówku Referer.
ZRODLA: tuple[tuple[str, str], ...] = (
    ("google.", "Google"),
    ("bing.com", "Bing"),
    ("duckduckgo.com", "DuckDuckGo"),
    ("yandex.", "Yandex"),
    ("ecosia.org", "Ecosia"),
    ("chatgpt.com", "ChatGPT"),
    ("openai.com", "ChatGPT"),
    ("perplexity.ai", "Perplexity"),
    ("claude.ai", "Claude"),
    ("gemini.google.com", "Gemini"),
    ("copilot.microsoft.com", "Copilot"),
)
#: Ścieżki, które nie są stronami (zasoby, API) — wejścia liczymy tylko na strony.
NIE_STRONY = ("/api/", "/assets/", "/marka/", "/icons/", "/media/", "/sw.js", "/manifest.webmanifest")
NAJWIECEJ = 200


def robot(user_agent: str) -> str:
    """Nazwa robota z nagłówka User-Agent albo pusty napis dla przeglądarki."""
    for fragment, nazwa in ROBOTY:
        if fragment.lower() in user_agent.lower():
            return nazwa
    return ""


def zrodlo(referer: str, host_serwisu: str) -> str:
    """Wyszukiwarka albo asystent AI z nagłówka Referer; pusty napis dla innych źródeł."""
    if not referer:
        return ""
    host = (urlsplit(referer).hostname or "").lower()
    if not host or host == host_serwisu or host.endswith("." + host_serwisu):
        return ""
    # „gemini.google.com” przed ogólnym „google.” — dłuższe dopasowanie wygrywa.
    for fragment, nazwa in sorted(ZRODLA, key=lambda para: -len(para[0])):
        if fragment in host:
            return nazwa
    return ""


def sciezka(uri: str) -> str:
    """Ścieżka bez zapytania i fragmentu (zapytanie bywa nośnikiem tokenów)."""
    return urlsplit(uri).path or "/"


def strona(sciezka_zadania: str) -> bool:
    if sciezka_zadania.startswith(NIE_STRONY):
        return False
    ostatni = sciezka_zadania.rsplit("/", 1)[-1]
    return "." not in ostatni or ostatni.endswith(".html")


def _naglowek(naglowki: dict[str, Any], nazwa: str) -> str:
    for klucz, wartosc in naglowki.items():
        if klucz.lower() == nazwa.lower():
            return str(wartosc[0] if isinstance(wartosc, list) and wartosc else wartosc or "")
    return ""


def wpisy(pliki: Iterable[Path]) -> Iterator[dict[str, Any]]:
    """Wpisy dostępu z plików dziennika (także skompresowanych .gz); wiersze bez JSON pomija."""
    for plik in pliki:
        otworz = gzip.open if plik.suffix == ".gz" else open
        with otworz(plik, "rt", encoding="utf-8", errors="replace") as dziennik:
            for wiersz in dziennik:
                try:
                    wpis = json.loads(wiersz)
                except json.JSONDecodeError:
                    continue
                if isinstance(wpis, dict) and isinstance(wpis.get("request"), dict):
                    yield wpis


class Potwierdzenia:
    """Odwrotny i zwrotny DNS robota z pamięcią podręczną; adres nie wychodzi poza obiekt."""

    def __init__(self, wlaczone: bool) -> None:
        self.wlaczone = wlaczone
        self._pamiec: dict[tuple[str, str], bool] = {}

    def __call__(self, nazwa: str, adres: str) -> bool | None:
        domeny = DNS_ROBOTOW.get(nazwa)
        if not self.wlaczone or not domeny or not adres:
            return None
        klucz = (nazwa, adres)
        if klucz not in self._pamiec:
            try:
                host = socket.gethostbyaddr(adres)[0].lower()
                zgodny = host.endswith(domeny) and adres in socket.gethostbyname_ex(host)[2]
            except OSError:
                zgodny = False
            self._pamiec[klucz] = zgodny
        return self._pamiec[klucz]


def agreguj(
    zrodlowe: Iterable[dict[str, Any]], host_serwisu: str, potwierdz: Potwierdzenia | None = None
) -> dict[str, dict[str, Any]]:
    """Agregaty dzienne: ``{dzień: {...}}``. Żaden wynik nie zawiera adresu IP."""
    potwierdz = potwierdz or Potwierdzenia(False)
    dni: dict[str, dict[str, Any]] = defaultdict(
        lambda: {
            "zadania": 0,
            "statusy": Counter(),
            "404": Counter(),
            "roboty": defaultdict(Counter),
            "wejscia": Counter(),
            "strony_wejscia": Counter(),
        }
    )
    for wpis in zrodlowe:
        zadanie = wpis["request"]
        host = str(zadanie.get("host") or "").split(":")[0].lower()
        if host_serwisu and host not in (host_serwisu, f"www.{host_serwisu}"):
            continue
        chwila = wpis.get("ts")
        if not isinstance(chwila, int | float):
            continue
        dzien = datetime.fromtimestamp(chwila, UTC).date().isoformat()
        stan = int(wpis.get("status") or 0)
        adres = sciezka(str(zadanie.get("uri") or "/"))
        naglowki = zadanie.get("headers") if isinstance(zadanie.get("headers"), dict) else {}
        agent = _naglowek(naglowki, "User-Agent")
        d = dni[dzien]
        d["zadania"] += 1
        d["statusy"][str(stan)] += 1
        if stan == 404:
            d["404"][adres] += 1
        nazwa = robot(agent)
        if nazwa:
            licznik = d["roboty"][nazwa]
            licznik["zadania"] += 1
            if stan == 404:
                licznik["404"] += 1
            if adres.startswith("/api/"):
                licznik["api"] += 1
            wynik = potwierdz(nazwa, str(zadanie.get("client_ip") or zadanie.get("remote_ip") or ""))
            if wynik is not None:
                licznik["potwierdzone" if wynik else "niepotwierdzone"] += 1
            continue
        skad = zrodlo(_naglowek(naglowki, "Referer"), host_serwisu)
        if skad and strona(adres) and zadanie.get("method") in ("GET", "HEAD"):
            d["wejscia"][skad] += 1
            d["strony_wejscia"][adres] += 1
    return {
        dzien: {
            "dzien": dzien,
            "zadania": d["zadania"],
            "statusy": dict(sorted(d["statusy"].items())),
            "404_wg_sciezki": dict(d["404"].most_common(NAJWIECEJ)),
            "roboty": {nazwa: dict(licznik) for nazwa, licznik in sorted(d["roboty"].items())},
            "wejscia_z_wyszukiwarek_i_ai": dict(d["wejscia"].most_common()),
            "strony_wejscia_z_wyszukiwarek": dict(d["strony_wejscia"].most_common(NAJWIECEJ)),
        }
        for dzien, d in sorted(dni.items())
    }


def main(argumenty: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--dziennik", action="append", required=True, type=Path)
    parser.add_argument("--wyniki", required=True, type=Path)
    parser.add_argument("--host", default="nexus.danaco-nexus.pl", help="host strony produktu i portalu (inne pomijane)")
    parser.add_argument("--dns", action="store_true", help="potwierdzaj Googlebota i bingbota odwrotnym DNS")
    opcje = parser.parse_args(argumenty)
    dostepne = [plik for plik in opcje.dziennik if plik.is_file()]
    if not dostepne:
        print("brak czytelnego dziennika", file=sys.stderr)
        return 1
    wyniki = agreguj(wpisy(dostepne), opcje.host.lower(), Potwierdzenia(opcje.dns))
    opcje.wyniki.mkdir(parents=True, exist_ok=True)
    for dzien, dane in wyniki.items():
        cel = opcje.wyniki / f"{dzien}.json"
        tymczasowy = cel.with_suffix(".json.nowy")
        tymczasowy.write_text(json.dumps(dane, ensure_ascii=False, indent=1), encoding="utf-8")
        tymczasowy.replace(cel)
    print(f"dni: {len(wyniki)}, katalog: {opcje.wyniki}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
