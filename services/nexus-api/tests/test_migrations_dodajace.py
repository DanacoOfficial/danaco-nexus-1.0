# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_migrations_dodajace.py
# Responsibility:   Implements test_migrations_dodajace.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Rewizje po początkowej są wyłącznie dodające — starsza wersja musi działać na nowszym schemacie.

Migrację wykonuje krok wdrożenia przed przełączeniem wersji, a ``rollback.sh`` wymienia tylko kod:
wersja, do której się wraca, nie zna dopisanej kolumny i wstawia wiersze bez niej. Dlatego rewizja
nie usuwa ani nie zmienia istniejących tabel, kolumn i indeksów, a kolumna dopisana jako ``NOT NULL``
ma ``server_default``. Test czyta same pliki rewizji, bez bazy.
"""

from __future__ import annotations

import ast
from pathlib import Path

import pytest

from nexus import migrations as migracje

WERSJE = Path(migracje.__file__).resolve().parent / "wersje"
#: Rewizja początkowa zakłada schemat od zera; jej wycofanie usuwa tabele tylko na bazach próbnych.
POCZATKOWA = "0001"
ZABRONIONE = frozenset(
    {"drop_column", "drop_table", "drop_index", "drop_constraint", "alter_column", "rename_table"}
)
#: Zakaz `execute` został zawężony do poleceń niszczących, bo rewizje `0005` (audyt: `UPDATE` terminów
#: kluczy, wyzwalacz `CREATE TRIGGER`) i `0006` (flaga trybu ostrzegawczego: `UPDATE` istniejących
#: kluczy) muszą wykonać dane SQL. Reguła „tylko dodaje” dotyczy utraty danych i zgodności wstecznej:
#: dodanie flagi albo terminu nie usuwa niczego, a starsza wersja kodu ignoruje nowe kolumny. `DROP`,
#: `ALTER`, `DELETE`, `TRUNCATE` i `RENAME` nadal są zabronione. Polecenia SQL (`execute`) niszczące
#: albo zmieniające istniejące obiekty; `UPDATE` nowych kolumn, `INSERT` i `CREATE` są dozwolone.
ZABRONIONE_SLOWA_SQL = frozenset({"DROP", "ALTER", "DELETE", "TRUNCATE", "RENAME"})
#: ``0013`` usuwa kolumnę dawnego ``create_all`` nieznaną wydaniom od ``nr-10`` (decyzja D6, opis w rewizji).
WYJATKI = {"0013_home_accounts_drop_trial_flag.py": frozenset({"drop_column"})}


def _rewizje() -> list[Path]:
    return sorted(plik for plik in WERSJE.glob("[0-9]*.py") if not plik.name.startswith(f"{POCZATKOWA}_"))


def _upgrade(plik: Path) -> ast.FunctionDef:
    drzewo = ast.parse(plik.read_text(encoding="utf-8"))
    return next(
        wezel for wezel in drzewo.body if isinstance(wezel, ast.FunctionDef) and wezel.name == "upgrade"
    )


def _wywolania(funkcja: ast.FunctionDef) -> list[ast.Call]:
    return [wezel for wezel in ast.walk(funkcja) if isinstance(wezel, ast.Call)]


def _nazwa(wywolanie: ast.Call) -> str:
    return wywolanie.func.attr if isinstance(wywolanie.func, ast.Attribute) else ""


@pytest.mark.parametrize("plik", _rewizje() or [None], ids=lambda plik: plik.name if plik else "brak")
def test_rewizja_tylko_dodaje(plik: Path | None) -> None:
    if plik is None:
        pytest.skip("nie ma rewizji po początkowej")
    wywolania = _wywolania(_upgrade(plik))
    dozwolone = WYJATKI.get(plik.name, frozenset())
    zabronione = sorted({_nazwa(wywolanie) for wywolanie in wywolania} & ZABRONIONE - dozwolone)
    assert not zabronione, (
        f"{plik.name}: rewizja niedodająca ({', '.join(zabronione)}) łamie cofnięcie wydania"
    )


@pytest.mark.parametrize("plik", _rewizje() or [None], ids=lambda plik: plik.name if plik else "brak")
def test_polecenia_sql_rewizji_nie_niszcza(plik: Path | None) -> None:
    if plik is None:
        pytest.skip("nie ma rewizji po początkowej")
    for wywolanie in _wywolania(_upgrade(plik)):
        if _nazwa(wywolanie) != "execute":
            continue
        for wezel in ast.walk(wywolanie.args[0]) if wywolanie.args else []:
            if isinstance(wezel, ast.Constant) and isinstance(wezel.value, str) and wezel.value.strip():
                pierwsze = wezel.value.split(None, 1)[0].upper()
                assert pierwsze not in ZABRONIONE_SLOWA_SQL, (
                    f"{plik.name}: polecenie SQL „{pierwsze} …” łamie cofnięcie wydania"
                )


@pytest.mark.parametrize("plik", _rewizje() or [None], ids=lambda plik: plik.name if plik else "brak")
def test_kolumna_not_null_ma_wartosc_domyslna(plik: Path | None) -> None:
    if plik is None:
        pytest.skip("nie ma rewizji po początkowej")
    for wywolanie in _wywolania(_upgrade(plik)):
        if _nazwa(wywolanie) != "add_column":
            continue
        kolumna = wywolanie.args[1]
        assert isinstance(kolumna, ast.Call), f"{plik.name}: add_column bez sa.Column w drugim argumencie"
        argumenty = {slowo.arg: slowo.value for slowo in kolumna.keywords}
        wymagana = (
            isinstance(argumenty.get("nullable"), ast.Constant) and argumenty["nullable"].value is False
        )
        assert not wymagana or "server_default" in argumenty, (
            f"{plik.name}: kolumna NOT NULL bez server_default zatrzyma wersję, do której wydanie cofnięto"
        )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
