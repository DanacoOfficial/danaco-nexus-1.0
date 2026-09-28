"""Zmiany schematu bazy są wyłącznie dodające — starsza wersja musi działać na nowszym schemacie.

`Database.create_schema` przy starcie API, procesu roboczego i CLI dopisuje do istniejących
tabel kolumny z `nexus.db.COLUMNS` i `nexus.models.extra_columns()` (`ALTER TABLE … ADD COLUMN`).
`cofnij.sh` wymienia tylko wersję programu, a schemat zostaje taki, jak zostawiło go nowsze
wydanie. Wersja, do której się wraca, nie zna dopisanej kolumny i wstawia wiersze bez niej,
więc kolumna musi mieć `DEFAULT` albo dopuszczać NULL. `NOT NULL` bez `DEFAULT` na tabeli
z wierszami zatrzymuje już start nowej wersji, a na pustej tabeli (przedsionek, świeża
instalacja) przechodzi i psuje dopiero wersję, do której się cofnięto. Test czyta same listy
kolumn, bez bazy.
"""

from __future__ import annotations

import re
import sys

import pytest

from nexus.db import COLUMNS
from nexus.models import extra_columns

#: Literał SQL w apostrofach (`''` wewnątrz to apostrof). Jego treść nie jest składnią:
#: `DEFAULT 'NOT NULL'` nie czyni kolumny obowiązkową.
LITERAL = re.compile(r"'(?:[^']|'')*'")
NOT_NULL = re.compile(r"\bNOT\s+NULL\b", re.IGNORECASE)
#: `DEFAULT NULL` przy `NOT NULL` nie daje wartości — starsza wersja i tak dostanie błąd.
DEFAULT = re.compile(r"\bDEFAULT\s+(?!NULL\b)\S", re.IGNORECASE)


def wymaga_wartosci(definicja: str) -> bool:
    """Czy kolumna o tej definicji odrzuci wiersz, który jej nie podaje (`NOT NULL` bez `DEFAULT`)."""
    skladnia = LITERAL.sub("''", definicja)
    return bool(NOT_NULL.search(skladnia)) and not DEFAULT.search(skladnia)


def zrodlo(wpis: tuple[str, str, str, str]) -> str:
    """Lista `COLUMNS`, która zgłasza wpis — tam trzeba go poprawić."""
    moduly = dict(sys.modules)
    for nazwa in sorted(moduly):
        if nazwa != "nexus.db" and not nazwa.startswith("nexus.models."):
            continue
        if wpis in getattr(moduly[nazwa], "COLUMNS", ()):
            return f"{nazwa}.COLUMNS"
    return "COLUMNS"


def naruszenia(kolumny: list[tuple[str, str, str, str]]) -> list[str]:
    """Wpisy, których starsza wersja nie przeżyje: `NOT NULL` bez `DEFAULT` w którymś dialekcie."""
    bledy = []
    for wpis in kolumny:
        tabela, kolumna, postgres, sqlite = wpis
        dialekty = [
            f"{nazwa}: {definicja!r}"
            for nazwa, definicja in (("PostgreSQL", postgres), ("SQLite", sqlite))
            if wymaga_wartosci(definicja)
        ]
        if dialekty:
            bledy.append(f"  - {tabela}.{kolumna} w {zrodlo(wpis)} — {', '.join(dialekty)}")
    return bledy


def test_dopisywane_kolumny_maja_default_albo_dopuszczaja_null() -> None:
    bledy = naruszenia(COLUMNS + extra_columns())

    assert bledy == [], "\n".join(
        [
            "Kolumny dopisywane do istniejących tabel muszą mieć DEFAULT albo dopuszczać NULL:",
            *bledy,
            "Popraw wpis w obu definicjach (PostgreSQL i SQLite): dopisz DEFAULT z wartością dla "
            "istniejących wierszy albo usuń NOT NULL. cofnij.sh nie cofa schematu — wersja, do której "
            "się wraca, nie zna tej kolumny i wstawia wiersze bez niej (deploy/wydania/README.md, "
            "„Cofnięcie”).",
        ]
    )


@pytest.mark.parametrize(
    ("definicja", "wymaga"),
    [
        ("VARCHAR(64)", False),
        ("TEXT NOT NULL DEFAULT ''", False),
        ("JSONB NOT NULL DEFAULT '{}'::jsonb", False),
        ("integer not null default 0", False),
        ("TEXT DEFAULT 'NOT NULL'", False),
        ("TEXT NOT NULL", True),
        ("UUID NOT\n    NULL", True),
        ("TEXT NOT NULL DEFAULT NULL", True),
        ("TEXT NOT NULL CHECK (rodzaj <> 'DEFAULT 1')", True),
    ],
)
def test_rozpoznaje_not_null_bez_default(definicja: str, wymaga: bool) -> None:
    """Zepsute wyrażenie przepuszczałoby każdą kolumnę, a bramka świeciłaby na zielono."""
    assert wymaga_wartosci(definicja) is wymaga
