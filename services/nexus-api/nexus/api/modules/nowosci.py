# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/nowosci.py
# Responsibility:   Implements nowosci.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Co nowego w Nexusie — wykaz zmian wydania pisany dla klienta.

Produkt zmienia się po kilkanaście razy dziennie, a użytkownik nie miał gdzie tego
zobaczyć: jedyną informacją o nowym wydaniu było to, że coś wygląda inaczej. Ten moduł
czyta `NOWOSCI.md` wydania (osobny plik w korzeniu repozytorium, kopiowany do artefaktu
obok `frontend/`) i oddaje pozycje najnowszej sekcji w postaci, którą da się pokazać
w oknie. Dziennika zmian `CHANGELOG.md` nie czyta nigdy: to dokument dla zespołu, pełen
ścieżek, nazw serwerów i numerów zadań, którego klient nie ma po co widzieć.

Plik `NOWOSCI.md` redaguje właściciel albo redaktor, językiem klienta. Pusty plik albo jego
brak oznacza brak wykazu: sekcja w Ustawieniach jest wtedy ukryta, a kropka nowości
przy „Więcej” nieaktywna. Jako zabezpieczenie pozycje z wewnętrznymi śladami (ścieżki,
nazwy serwerów, numery zadań) są pomijane, zanim trafią do odpowiedzi.

Nie ma tu żadnych danych użytkownika, ale wykaz i tak jest za sesją: to, co dokładnie
zmieniło się w środku produktu, nie musi być publiczne.
"""

from __future__ import annotations

import re
from datetime import datetime
from pathlib import Path
from typing import Any

from fastapi import APIRouter, Depends, Request

from nexus.api.auth import require_session

router = APIRouter(prefix="/api/nowosci", tags=["nowosci"], dependencies=[Depends(require_session)])

#: Ile pozycji oddajemy. Plik bywa długi, a okno ma pokazać, co się zmieniło teraz.
LIMIT = 12
#: Ile znaków treści pokazujemy. Wpisy bywają długie; w oknie ma zostać zdanie,
#: po którym wiadomo, czego dotyczy zmiana.
DLUGOSC_TRESCI = 220
#: Nagłówek sekcji pliku: „## [Nieopublikowane]” albo „## [1.2.0] - 2026-09-21”.
SEKCJA = re.compile(r"^##\s+\[([^\]]+)\](?:\s*[-–]\s*(\S+))?\s*$")
#: Pozycja: „- **Tytuł.** treść…”, ciąg dalszy we wciętych wierszach.
POZYCJA = re.compile(r"^-\s+\*\*(.+?)\*\*\s*(.*)$")
#: Nagłówek rodzaju zmian w sekcji („### Dodano”, „### Zmieniono”).
RODZAJ = re.compile(r"^###\s+(.+?)\s*$")
#: Ślady wewnętrzne, których nie ma w tekście dla klienta: ścieżki plików i katalogów,
#: nazwy serwerów Danaco, numery zadań i kart oraz nazwy wewnętrznych plików.
SLADY_WEWNETRZNE = re.compile(
    r"(?:\b(?:frontend|backend|deploy|dokumentacja|docs|tests|nexus|audyt)/|(?<![\w.])/(?:danaco|etc|var|usr|home)\b"
    r"|\bdanaco-(?:nexus|server|system|web|data)\b|\bZ\d{2,3}\b|\b(?:karta|karty|zadanie|zadania)\s+\d+(?:\.\d+)?\b"
    r"|\b(?:CHANGELOG|PLAN-NAPRAWY|AUDYT)\b|\.(?:py|tsx?|sh|toml|env)\b)",
    re.IGNORECASE,
)


def _plik_nowosci(request: Request) -> Path:
    """Ścieżka pliku nowości dla klienta: obok katalogu z gotowym interfejsem."""
    statyczne = Path(request.app.state.settings.static_dir).resolve()
    # <wydanie>/apps/nexus-web/dist -> <wydanie>/docs/release-notes/nexus.md
    return statyczne.parent.parent.parent / "docs" / "release-notes" / "nexus.md"


def _oczysc(tekst: str) -> str:
    """Zapis Markdown na zwykły tekst — okno pokazuje zdania, nie składnię.

    Czyścimy dopiero złożony akapit, nie pojedyncze wiersze: wyróżnienia w dzienniku
    potrafią przechodzić przez złamanie wiersza i para gwiazdek rozjeżdża się na dwa
    wiersze, więc czyszczone osobno zostawiałyby gwiazdki w oknie.
    """
    tekst = re.sub(r"`([^`]+)`", r"\1", tekst)
    tekst = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", tekst)
    tekst = tekst.replace("**", "")
    # Pochylenie (`*słowo*`) też jest składnią, nie treścią. Zdejmujemy je po wyróżnieniu,
    # żeby nie rozbić pary gwiazdek na dwie osobne.
    tekst = re.sub(r"\*([^*\n]+)\*", r"\1", tekst)
    return re.sub(r"\s+", " ", tekst).strip()


def _skroc(tekst: str, limit: int = DLUGOSC_TRESCI) -> str:
    """Pierwsze zdania mieszczące się w limicie; reszta zostaje poza oknem."""
    tekst = tekst.strip()
    if len(tekst) <= limit:
        return tekst
    uciete = tekst[:limit]
    kropka = max(uciete.rfind(". "), uciete.rfind("; "))
    if kropka > limit // 2:
        return uciete[: kropka + 1]
    spacja = uciete.rfind(" ")
    return (uciete[:spacja] if spacja > 0 else uciete).rstrip(" ,;–—") + "…"


def czytaj_nowosci(tresc: str, limit: int = LIMIT) -> dict[str, Any]:
    """Pozycje najnowszej sekcji pliku nowości."""
    wiersze = tresc.splitlines()
    wersja = ""
    data = ""
    rodzaj = ""
    pozycje: list[dict[str, str]] = []
    biezaca: dict[str, str] | None = None
    w_sekcji = False
    for wiersz in wiersze:
        naglowek = SEKCJA.match(wiersz)
        if naglowek:
            if w_sekcji:
                break  # druga sekcja — mamy już najnowszą
            wersja, data = naglowek.group(1), naglowek.group(2) or ""
            w_sekcji = True
            continue
        if not w_sekcji:
            continue
        podtytul = RODZAJ.match(wiersz)
        if podtytul:
            rodzaj = podtytul.group(1)
            continue
        pozycja = POZYCJA.match(wiersz)
        if pozycja:
            if biezaca:
                pozycje.append(biezaca)
            biezaca = {"tytul": pozycja.group(1), "tresc": pozycja.group(2), "rodzaj": rodzaj}
            continue
        if biezaca is not None and wiersz.startswith("  ") and wiersz.strip():
            biezaca["tresc"] = f"{biezaca['tresc']} {wiersz.strip()}"
    if biezaca:
        pozycje.append(biezaca)
    pozycje = [
        {
            "tytul": _oczysc(p["tytul"]).rstrip(".:•— "),
            "tresc": _skroc(_oczysc(p["tresc"])),
            "rodzaj": p["rodzaj"],
        }
        for p in pozycje
    ]
    pozycje = [p for p in pozycje if not SLADY_WEWNETRZNE.search(f"{p['tytul']} {p['tresc']}")]
    return {"wersja": wersja, "data": data, "pozycje": pozycje[:limit], "wszystkich": len(pozycje)}


@router.get("")
async def nowosci(request: Request) -> dict[str, Any]:
    """Co przyniosło bieżące wydanie."""
    plik = _plik_nowosci(request)
    try:
        tresc = plik.read_text(encoding="utf-8")
    except OSError:
        return {"wersja": "", "data": "", "pozycje": [], "wszystkich": 0, "wydanie": ""}
    dane = czytaj_nowosci(tresc)
    znacznik = plik.parent / "WYDANIE-DATA"
    try:
        surowa = znacznik.read_text(encoding="utf-8").strip()
        dane["wydanie"] = datetime.fromisoformat(surowa).date().isoformat()
    except (OSError, ValueError):
        dane["wydanie"] = ""
    return dane

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
