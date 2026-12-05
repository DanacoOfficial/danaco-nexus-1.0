# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/events-sse/generate.py
# Responsibility:   Implements generate.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Generuje typy zdarzeń strumienia zadania (SSE) z ``events-sse.json`` dla serwera, WWW i Androida.

    python3 narzedzia/events-sse/generate.py            # zapisuje trzy pliki
    python3 narzedzia/events-sse/generate.py --sprawdz  # kod 1, gdy któryś plik różni się od schematu

Wygenerowane pliki nie są edytowane ręcznie: zmiana zdarzenia to zmiana schematu i ponowne uruchomienie
generatora; ``--sprawdz`` wpina się w kontrolę, więc rozjazd serwera i klientów nie przejdzie niezauważony.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

KATALOG = Path(__file__).resolve().parent
KORZEN = KATALOG.parents[2]
SCHEMAT = KATALOG / "events-sse.json"
CEL_PYTHON = KORZEN / "services/nexus-api/nexus/events_sse.py"
CEL_TYPESCRIPT = KORZEN / "apps/nexus-web/src/events-sse.ts"
CEL_KOTLIN = KORZEN / "apps/nexus-android/android/app/src/main/java/pl/danaco/nexus/api/EventsSse.kt"
NAGLOWEK = "Wygenerowano przez tools/nexus/events-sse/generate.py ze events-sse.json; nie edytować ręcznie."

TYPY_PYTHON = {
    "string": "str",
    "integer": "int",
    "number": "float",
    "boolean": "bool",
    "object": "dict[str, Any]",
    "array": "list[Any]",
}
TYPY_TYPESCRIPT = {
    "string": "string",
    "integer": "number",
    "number": "number",
    "boolean": "boolean",
    "object": "Record<string, unknown>",
    "array": "unknown[]",
}


def nazwa_klasy(typ: str) -> str:
    return "Dane" + "".join(czesc.capitalize() for czesc in typ.replace(".", "_").split("_"))


def wczytaj() -> dict:
    schemat = json.loads(SCHEMAT.read_text(encoding="utf-8"))
    typy = [zdarzenie["typ"] for zdarzenie in schemat["zdarzenia"]]
    if len(set(typy)) != len(typy):
        raise SystemExit("Schemat zdarzeń zawiera powtórzony typ.")
    nieznane = [typ for typ in schemat["kluczowe"] if typ not in typy]
    if nieznane:
        raise SystemExit(f"Zdarzenia kluczowe spoza schematu: {nieznane}")
    return schemat


def koncowe(schemat: dict) -> list[str]:
    return [zdarzenie["typ"] for zdarzenie in schemat["zdarzenia"] if zdarzenie.get("koncowe")]


def python(schemat: dict) -> str:
    wiersze = [
        '"""Typy zdarzeń strumienia zadania (SSE).',
        "",
        f"{NAGLOWEK}",
        '"""',
        "",
        "from __future__ import annotations",
        "",
        "from typing import Any, Final, Literal, NotRequired, TypedDict",
        "",
        "TYPY_ZDARZEN: Final = (",
        *[f'    "{zdarzenie["typ"]}",' for zdarzenie in schemat["zdarzenia"]],
        ")",
        "ZDARZENIA_KONCOWE: Final = frozenset(",
        "    {",
        *[f'        "{typ}",' for typ in koncowe(schemat)],
        "    }",
        ")",
        "#: Zdarzenia, które zostają po okresie przechowywania pełnej treści (nexus.process_cleanup).",
        "ZDARZENIA_KLUCZOWE: Final = (",
        *[f'    "{typ}",' for typ in schemat["kluczowe"]],
        ")",
        "",
    ]
    for zdarzenie in schemat["zdarzenia"]:
        wiersze += ["", "", f"class {nazwa_klasy(zdarzenie['typ'])}(TypedDict):"]
        wiersze += [f'    """{zdarzenie["opis"]}"""', ""]
        if not zdarzenie["pola"]:
            wiersze.append("    pass")
        for nazwa, pole in zdarzenie["pola"].items():
            typ = TYPY_PYTHON[pole["typ"]]
            if "wartosci" in pole:
                typ = "Literal[" + ", ".join(f'"{wartosc}"' for wartosc in pole["wartosci"]) + "]"
            wiersze.append(f"    {nazwa}: NotRequired[{typ}]" if pole.get("opcjonalne") else f"    {nazwa}: {typ}")
    wiersze += [
        "",
        "",
        "def sprawdz_typ_zdarzenia(typ: str) -> None:",
        '    """Zgłasza ``ValueError`` dla typu spoza schematu: klienci nie znają innych zdarzeń."""',
        "    if typ not in TYPY_ZDARZEN:",
        '        raise ValueError(f"Zdarzenie {typ!r} nie występuje w schemacie zdarzeń SSE.")',
        "",
    ]
    return "\n".join(wiersze)


def typescript(schemat: dict) -> str:
    wiersze = [f"// {NAGLOWEK}", ""]
    wiersze.append("export const EVENT_TYPES = [")
    wiersze += [f'  "{zdarzenie["typ"]}",' for zdarzenie in schemat["zdarzenia"]]
    wiersze += ["] as const;", "", "export type EventType = (typeof EVENT_TYPES)[number];", ""]
    wiersze.append("export const FINAL_EVENTS: ReadonlySet<string> = new Set([")
    wiersze += [f'  "{typ}",' for typ in koncowe(schemat)]
    wiersze += ["]);", ""]
    for zdarzenie in schemat["zdarzenia"]:
        wiersze.append(f"/** {zdarzenie['opis']} */")
        wiersze.append(f"export interface {nazwa_klasy(zdarzenie['typ'])} {{")
        for nazwa, pole in zdarzenie["pola"].items():
            typ = TYPY_TYPESCRIPT[pole["typ"]]
            if "wartosci" in pole:
                typ = " | ".join(f'"{wartosc}"' for wartosc in pole["wartosci"])
            znak = "?" if pole.get("opcjonalne") else ""
            wiersze.append(f"  {nazwa}{znak}: {typ};")
        wiersze += ["}", ""]
    wiersze.append("export interface EventData {")
    wiersze += [f'  "{zdarzenie["typ"]}": {nazwa_klasy(zdarzenie["typ"])};' for zdarzenie in schemat["zdarzenia"]]
    wiersze += ["}", ""]
    return "\n".join(wiersze)


def kotlin(schemat: dict) -> str:
    typy = ",\n".join(f'        "{zdarzenie["typ"]}"' for zdarzenie in schemat["zdarzenia"])
    koncowe_typy = ",\n".join(f'        "{typ}"' for typ in koncowe(schemat))
    return (
        f"// {NAGLOWEK}\n"
        "package pl.danaco.nexus.api\n\n"
        "/** Typy zdarzeń strumienia zadania (SSE). */\n"
        "object ZdarzeniaSse {\n"
        f"    val TYPY: Set<String> = setOf(\n{typy},\n    )\n\n"
        f"    val KONCOWE: Set<String> = setOf(\n{koncowe_typy},\n    )\n"
        "}\n"
    )


def pliki(schemat: dict) -> dict[Path, str]:
    return {CEL_PYTHON: python(schemat), CEL_TYPESCRIPT: typescript(schemat), CEL_KOTLIN: kotlin(schemat)}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--sprawdz", action="store_true", help="Nie zapisuje; kod 1, gdy pliki różnią się od schematu")
    argumenty = parser.parse_args()
    rozjazd = []
    for sciezka, tresc in pliki(wczytaj()).items():
        istniejaca = sciezka.read_text(encoding="utf-8") if sciezka.is_file() else None
        if argumenty.sprawdz:
            if istniejaca != tresc:
                rozjazd.append(sciezka.relative_to(KORZEN).as_posix())
        elif istniejaca != tresc:
            sciezka.write_text(tresc, encoding="utf-8")
            print(f"Zapisano {sciezka.relative_to(KORZEN)}")
    if rozjazd:
        print("Pliki niezgodne ze schematem zdarzeń SSE: " + ", ".join(rozjazd), file=sys.stderr)
        print("Uruchom: python3 narzedzia/events-sse/generate.py", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
