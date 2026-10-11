"""Wersje dokumentów platformy obowiązujące w chwili zgody klienta.

Źródłem treści i wersji jest ``deploy/dokumenty/tresc.json``; generator dokumentów zapisuje z niego
``dokumenty_wersje.json`` w pakiecie, bo wydanie instaluje pakiet bez katalogu ``deploy``.
"""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

PLIK_WERSJI = Path(__file__).with_name("dokumenty_wersje.json")


@lru_cache
def wersje() -> dict[str, str]:
    """Wersje dokumentów: klucze ``regulamin``, ``prywatnosc`` i ``cookies``."""
    return {str(nazwa): str(wersja) for nazwa, wersja in json.loads(PLIK_WERSJI.read_text("utf-8")).items()}
