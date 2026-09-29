"""Dokumenty prawne a kod serwera: kwoty doładowania w projekcie regulaminu 1.4.

Kwoty doładowania rozstrzyga serwer (``KWOTY_DOLADOWANIA_GR``), a regulamin je wymienia — test czyta
projekt regulaminu (``frontend/src/portal/tresc-prawna-projekt.ts``) jako tekst i porównuje listę.
Brzmienia zakazane w nowej wersji sprawdza ``tresc-prawna-projekt.test.ts`` na wyrenderowanym tekście.
"""

from __future__ import annotations

import re
from pathlib import Path

from nexus.platnosci.kredyty import KWOTY_DOLADOWANIA_GR

PORTAL = Path(__file__).resolve().parents[2] / "frontend" / "src" / "portal"
PROJEKT = PORTAL / "tresc-prawna-projekt.ts"


def _kwoty_w_tekscie(zdanie: str) -> list[int]:
    return [int(liczba) for liczba in re.findall(r"\d+", zdanie)]


def test_projekt_regulaminu_wymienia_kwoty_doladowania_z_serwera() -> None:
    zrodlo = PROJEKT.read_text(encoding="utf-8")
    trafienie = re.search(r"jedną z kwot podanych w Aplikacji \(obecnie ([^)]*) zł\)", zrodlo)
    assert trafienie, "Projekt regulaminu nie wymienia kwot doładowania (rozdz. 5 pkt 12)."
    assert _kwoty_w_tekscie(trafienie.group(1)) == [kwota // 100 for kwota in KWOTY_DOLADOWANIA_GR]

