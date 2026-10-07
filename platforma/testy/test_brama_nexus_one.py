"""Brama (pliki platforma/caddy/danaco-nexus-*.caddy) kieruje ruch Nexus One tylko do działających usług.

Pierwszy tor Nexus One nie ma serwera produkcji. Import bramy na jego porty 8960/8961 wystawiał
w internecie dowolną usługę, która zajęła wolny port pętli zwrotnej (03.10.2026: diagnostykę serwera).
"""

from __future__ import annotations

import re
from pathlib import Path

PLATFORMA = Path(__file__).resolve().parents[1]
CADDY = PLATFORMA / "caddy"
BRAMA_API = CADDY / "danaco-nexus-aplikacja.caddy"
#: Porty pierwszego toru Nexus One na produkcji (Sync, aktualizacje) — bez usług, które by na nich działały.
PORTY_WYCOFANE = frozenset({"8960", "8961"})


def _bez_komentarzy(tekst: str) -> str:
    return "\n".join(wiersz for wiersz in tekst.splitlines() if not wiersz.lstrip().startswith("#"))


def test_brama_nie_kieruje_ruchu_na_porty_pierwszego_toru_produkcji() -> None:
    tekst = "\n".join(
        _bez_komentarzy(plik.read_text(encoding="utf-8")) for plik in sorted(CADDY.glob("*.caddy"))
    )
    porty = set(re.findall(r"127\.0\.0\.1:(\d+)", tekst))
    assert not porty & PORTY_WYCOFANE, sorted(porty & PORTY_WYCOFANE)


def test_sciezki_pierwszego_toru_na_api_koncza_sie_404() -> None:
    tekst = _bez_komentarzy(BRAMA_API.read_text(encoding="utf-8"))
    blok_api = tekst.split("\napi.danaco-nexus.pl {", 1)[1].split("\n}\n", 1)[0]
    assert re.search(r"handle /nexus-one/\* \{\s*respond 404\s*\}", blok_api)
