#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/seo/indexnow.py
# Responsibility:   Implements indexnow.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zgłasza adresy z mapy witryny przez IndexNow (Bing, Yandex, Seznam) — bez konta w Bing Webmaster Tools.

Strona produktu i portal mają adres kanoniczny https://nexus.danaco-nexus.pl; klucz leży pod /<klucz>.txt
(plik ``frontend/public/<klucz>.txt``, podawany przez aplikację). Uruchamiać po publikacji albo zmianie
treści portalu:

    tools/nexus/seo/indexnow.py                    # wszystkie adresy z https://nexus.danaco-nexus.pl/sitemap.xml
    tools/nexus/seo/indexnow.py /portal/blog/x ... # tylko wskazane ścieżki
"""

from __future__ import annotations

import json
import re
import sys
import urllib.request

HOST = "nexus.danaco-nexus.pl"
KLUCZ = "36c2901183302bd2084a3bc50df7f324"
CELE = ("https://api.indexnow.org/indexnow", "https://www.bing.com/indexnow")


def adresy_z_mapy() -> list[str]:
    with urllib.request.urlopen(f"https://{HOST}/sitemap.xml", timeout=30) as odpowiedz:
        return re.findall(r"<loc>([^<]+)</loc>", odpowiedz.read().decode("utf-8"))


def main() -> int:
    adresy = [f"https://{HOST}{s}" for s in sys.argv[1:]] or adresy_z_mapy()
    dane = json.dumps(
        {"host": HOST, "key": KLUCZ, "keyLocation": f"https://{HOST}/{KLUCZ}.txt", "urlList": adresy}
    ).encode()
    kod = 0
    for cel in CELE:
        zadanie = urllib.request.Request(cel, dane, {"Content-Type": "application/json; charset=utf-8"})
        try:
            with urllib.request.urlopen(zadanie, timeout=30) as odpowiedz:
                print(f"{cel}: {odpowiedz.status}, adresów {len(adresy)}")
        except urllib.error.HTTPError as blad:
            print(f"{cel}: {blad.code} {blad.read()[:200]!r}")
            kod = 1
    return kod


if __name__ == "__main__":
    raise SystemExit(main())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
