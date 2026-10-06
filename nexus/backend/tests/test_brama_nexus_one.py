"""Brama (deploy/caddy/danaco-nexus.caddy) kieruje ruch Nexus One tylko do działających usług.

Pierwszy tor Nexus One nie ma serwera produkcji. Import bramy na jego porty 8960/8961 wystawiał
w internecie dowolną usługę, która zajęła wolny port pętli zwrotnej (03.10.2026: diagnostykę serwera).
"""

from __future__ import annotations

import re
from pathlib import Path

KORZEN = Path(__file__).resolve().parents[2]
BRAMA = KORZEN / "deploy" / "caddy" / "danaco-nexus.caddy"
#: Porty pierwszego toru Nexus One na produkcji (Sync, aktualizacje) — bez usług, które by na nich działały.
PORTY_WYCOFANE = frozenset({"8960", "8961"})


def _bez_komentarzy(tekst: str) -> str:
    return "\n".join(wiersz for wiersz in tekst.splitlines() if not wiersz.lstrip().startswith("#"))


def test_brama_nie_kieruje_ruchu_na_porty_pierwszego_toru_produkcji() -> None:
    porty = set(re.findall(r"127\.0\.0\.1:(\d+)", _bez_komentarzy(BRAMA.read_text(encoding="utf-8"))))
    assert not porty & PORTY_WYCOFANE, sorted(porty & PORTY_WYCOFANE)


def test_sciezki_pierwszego_toru_na_api_koncza_sie_404() -> None:
    tekst = _bez_komentarzy(BRAMA.read_text(encoding="utf-8"))
    blok_api = tekst.split("\napi.danaco-nexus.pl {", 1)[1].split("\n}\n", 1)[0]
    assert re.search(r"handle /nexus-one/\* \{\s*respond 404\s*\}", blok_api)
