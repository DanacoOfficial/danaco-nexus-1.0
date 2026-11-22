#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Plan konfiguracji Stalwarta (``konfiguracja.ndjson``): kontrola, lista plików i rendering.

Plan w repozytorium nie zawiera sekretów. Pole, którego Stalwart nie umie czytać z pliku
(hasło konta: ``credentials.*.secret``), ma w planie odwołanie ``{"@plik": "/ścieżka"}``;
``renderuj`` wstawia w to miejsce treść pliku i wypisuje gotowy plan na standardowe wyjście
(zastosuj.sh podaje go wprost do ``stalwart-cli apply --stdin`` — plan z hasłami nie trafia
na dysk). Klucze prywatne (certyfikat, DKIM) Stalwart czyta sam: obiekty ``{"@type": "File"}``.

  plan.py sprawdz  PLAN            budowa planu (bez dostępu do plików i serwera)
  plan.py pliki    PLAN            wymagane pliki: „haslo <ścieżka>” i „plik <ścieżka>”
  plan.py renderuj PLAN [--atrapy] plan dla stalwart-cli; --atrapy: hasła zastąpione atrapą
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path
from typing import Any

OPERACJE = {"upsert", "reconcile", "update", "create", "destroy"}
#: Operacje, których ``value`` to mapa „identyfikator klienta → obiekt”.
Z_IDENTYFIKATORAMI = {"upsert", "reconcile", "create"}
ODWOLANIE = "@plik"


class BladPlanu(Exception):
    """Plan nie nadaje się do zastosowania."""


def wczytaj(sciezka: Path) -> list[dict[str, Any]]:
    """Operacje planu w kolejności pliku; NDJSON bez komentarzy, jak czyta stalwart-cli."""
    operacje = []
    for nr, wiersz in enumerate(sciezka.read_text(encoding="utf-8").splitlines(), 1):
        if not wiersz.strip():
            continue
        try:
            op = json.loads(wiersz)
        except json.JSONDecodeError as blad:
            raise BladPlanu(f"wiersz {nr}: to nie JSON ({blad.msg})") from None
        if not isinstance(op, dict):
            raise BladPlanu(f"wiersz {nr}: operacja musi być obiektem JSON")
        op["__wiersz"] = nr
        operacje.append(op)
    if not operacje:
        raise BladPlanu("plan jest pusty")
    return operacje


def _odwolanie_do_pliku(wartosc: Any) -> str | None:
    if isinstance(wartosc, dict) and set(wartosc) == {ODWOLANIE}:
        sciezka = wartosc[ODWOLANIE]
        if not isinstance(sciezka, str) or not sciezka.startswith("/"):
            raise BladPlanu(
                f"{ODWOLANIE}: wymagana ścieżka bezwzględna, jest {sciezka!r}"
            )
        return sciezka
    return None


def _przejdz(wartosc: Any, droga: str = ""):
    """Wszystkie węzły drzewa wartości jako pary (droga, węzeł)."""
    yield droga, wartosc
    if isinstance(wartosc, dict):
        for klucz, pod in wartosc.items():
            yield from _przejdz(pod, f"{droga}/{klucz}")
    elif isinstance(wartosc, list):
        for i, pod in enumerate(wartosc):
            yield from _przejdz(pod, f"{droga}/{i}")


def sprawdz(operacje: list[dict[str, Any]]) -> list[str]:
    """Błędy budowy planu; pusta lista oznacza plan poprawny."""
    bledy: list[str] = []
    znane: set[str] = set()
    for op in operacje:
        nr = op["__wiersz"]
        rodzaj, obiekt = op.get("@type"), op.get("object")
        if rodzaj not in OPERACJE:
            bledy.append(f"wiersz {nr}: nieznana operacja {rodzaj!r}")
            continue
        if not isinstance(obiekt, str) or not obiekt:
            bledy.append(f"wiersz {nr}: brak pola object")
            continue
        wartosc = op.get("value")
        if rodzaj != "destroy" and not isinstance(wartosc, dict):
            bledy.append(f"wiersz {nr}: {rodzaj} {obiekt} bez value")
            continue
        if rodzaj == "destroy":
            bledy.append(f"wiersz {nr}: destroy nie należy do planu deklaratywnego")
            continue
        for droga, wezel in _przejdz(wartosc):
            try:
                plik = _odwolanie_do_pliku(wezel)
            except BladPlanu as blad:
                bledy.append(f"wiersz {nr}: {obiekt}{droga}: {blad}")
                continue
            if plik is not None and not droga.endswith("/secret"):
                bledy.append(
                    f"wiersz {nr}: {obiekt}{droga}: {ODWOLANIE} tylko w polu secret"
                )
            if droga.endswith("/secret") and plik is None:
                bledy.append(f"wiersz {nr}: {obiekt}{droga}: jawny sekret w planie")
            if (
                isinstance(wezel, str)
                and wezel.startswith("#")
                and wezel[1:] not in znane
            ):
                bledy.append(
                    f"wiersz {nr}: {obiekt}{droga}: odwołanie {wezel} bez wcześniejszej operacji"
                )
        if rodzaj in Z_IDENTYFIKATORAMI:
            klucze_dopasowania = op.get("matchOn") or []
            if rodzaj in {"upsert", "reconcile"} and not klucze_dopasowania:
                bledy.append(f"wiersz {nr}: {rodzaj} {obiekt} bez matchOn")
            for ident, cialo in wartosc.items():
                for pole in (
                    klucze_dopasowania if isinstance(klucze_dopasowania, list) else []
                ):
                    if pole not in cialo:
                        bledy.append(
                            f"wiersz {nr}: {obiekt} {ident}: brak pola dopasowania {pole}"
                        )
                znane.add(ident.removeprefix("#"))
        elif rodzaj == "update" and "id" in op and op["id"] is not None:
            bledy.append(
                f"wiersz {nr}: update {obiekt} z id — plan zmienia tylko obiekty pojedyncze"
            )
    return bledy


def _typ_zgodny(
    wartosc: Any, typ: dict[str, Any], schemat: dict[str, Any], droga: str
) -> list[str]:
    """Wartość wobec typu pola ze schematu Stalwarta (kodowanie: configuration/object-encoding)."""
    rodzaj = typ["type"]
    if _odwolanie_do_pliku(wartosc) is not None:
        return (
            []
            if typ.get("format") in {"secret", "secretText"}
            else [f"{droga}: {ODWOLANIE} w polu bez sekretu"]
        )
    if rodzaj == "object":
        return _obiekt_zgodny(wartosc, typ["objectName"], schemat, droga)
    if rodzaj in {"objectList", "list"}:
        if not isinstance(wartosc, dict) or list(wartosc) != [
            str(i) for i in range(len(wartosc))
        ]:
            return [f'{droga}: lista zapisana jako obiekt z kluczami "0", "1"…']
        bledy: list[str] = []
        for klucz, pod in wartosc.items():
            pod_typ = (
                {"type": "object", "objectName": typ["objectName"]}
                if rodzaj == "objectList"
                else typ["class"]
            )
            bledy += _typ_zgodny(pod, pod_typ, schemat, f"{droga}/{klucz}")
        return bledy
    if rodzaj == "set":
        if not isinstance(wartosc, dict) or any(
            v is not True for v in wartosc.values()
        ):
            return [f"{droga}: zbiór zapisany jako obiekt {{element: true}}"]
        klasa = typ["class"]
        if klasa["type"] == "enum":
            dozwolone = {e["name"] for e in schemat["enums"][klasa["enumName"]]}
            return [
                f"{droga}: {k!r} spoza {klasa['enumName']}"
                for k in wartosc
                if k not in dozwolone
            ]
        return []
    if rodzaj == "map":
        return [] if isinstance(wartosc, dict) else [f"{droga}: oczekiwana mapa"]
    if rodzaj == "enum":
        dozwolone = {e["name"] for e in schemat["enums"][typ["enumName"]]}
        return (
            []
            if wartosc in dozwolone or (wartosc is None and typ.get("nullable"))
            else [f"{droga}: {wartosc!r} spoza {typ['enumName']}"]
        )
    if rodzaj == "objectId":
        if isinstance(wartosc, str) or (wartosc is None and typ.get("nullable")):
            return []
        return [f"{droga}: oczekiwany identyfikator"]
    oczekiwany = {
        "string": str,
        "boolean": bool,
        "number": int,
        "utcDateTime": str,
    }.get(rodzaj)
    if oczekiwany is None or (wartosc is None and typ.get("nullable")):
        return []
    if not isinstance(wartosc, oczekiwany) or (
        oczekiwany is int and isinstance(wartosc, bool)
    ):
        return [f"{droga}: oczekiwany typ {rodzaj}"]
    return []


def _obiekt_zgodny(
    cialo: Any, nazwa: str, schemat: dict[str, Any], droga: str
) -> list[str]:
    if not isinstance(cialo, dict):
        return [f"{droga}: oczekiwany obiekt {nazwa}"]
    opis = schemat["schemas"].get(nazwa) or {"type": "single", "schemaName": nazwa}
    if opis["type"] == "multiple":
        warianty = {w["name"]: w.get("schemaName") for w in opis["variants"]}
        if cialo.get("@type") not in warianty:
            return [
                f"{droga}: @type {cialo.get('@type')!r} spoza wariantów {nazwa}: {sorted(warianty)}"
            ]
        nazwa_pol = warianty[cialo["@type"]]
    else:
        nazwa_pol = opis["schemaName"]
    wlasciwosci = (
        schemat["fields"].get(nazwa_pol, {}).get("properties", {}) if nazwa_pol else {}
    )
    bledy: list[str] = []
    for pole, wartosc in cialo.items():
        if pole == "@type":
            continue
        if pole not in wlasciwosci:
            bledy.append(f"{droga}: pole {pole!r} nie istnieje w {nazwa_pol or nazwa}")
        elif wlasciwosci[pole].get("update") == "serverSet":
            bledy.append(f"{droga}: pole {pole!r} ustawia serwer")
        else:
            bledy += _typ_zgodny(
                wartosc, wlasciwosci[pole]["type"], schemat, f"{droga}/{pole}"
            )
    return bledy


def zgodnosc_ze_schematem(
    operacje: list[dict[str, Any]], schemat: dict[str, Any]
) -> list[str]:
    """Nazwy obiektów, pól, wariantów i wartości wyliczeń wobec schematu serwera (``/api/schema``).

    ``stalwart-cli apply --dry-run`` sprawdza tylko nazwy obiektów, więc literówkę w polu
    wykryłby dopiero serwer — w połowie stosowania planu.
    """
    bledy: list[str] = []
    for op in operacje:
        nazwa = "x:" + op["object"].removeprefix("x:")
        opis = schemat["objects"].get(nazwa)
        miejsce = f"wiersz {op['__wiersz']}: {op['object']}"
        if opis is None:
            bledy.append(f"{miejsce}: obiekt nie istnieje w schemacie")
            continue
        pojedynczy = opis["type"] == "singleton"
        if pojedynczy != (op["@type"] == "update"):
            bledy.append(
                f"{miejsce}: {op['@type']} nie pasuje do rodzaju obiektu ({opis['type']})"
            )
            continue
        ciala = {"": op["value"]} if pojedynczy else op["value"]
        for ident, cialo in ciala.items():
            bledy += _obiekt_zgodny(
                cialo, nazwa, schemat, f"{miejsce} {ident}".rstrip()
            )
    return bledy


def pliki(operacje: list[dict[str, Any]]) -> list[tuple[str, str]]:
    """Pliki, których plan potrzebuje: („haslo”, ścieżka) i („plik”, ścieżka) z obiektów File."""
    wynik: list[tuple[str, str]] = []
    for op in operacje:
        for _, wezel in _przejdz(op.get("value")):
            plik = _odwolanie_do_pliku(wezel)
            if plik is not None:
                wynik.append(("haslo", plik))
            elif isinstance(wezel, dict) and wezel.get("@type") == "File":
                wynik.append(("plik", wezel["filePath"]))
    return list(dict.fromkeys(wynik))


def _wstaw(wartosc: Any, atrapy: bool) -> Any:
    plik = _odwolanie_do_pliku(wartosc)
    if plik is not None:
        if atrapy:
            return "atrapa-" + hashlib.sha256(plik.encode()).hexdigest()[:16]
        try:
            tresc = Path(plik).read_text(encoding="utf-8").rstrip("\r\n")
        except OSError as blad:
            raise BladPlanu(f"{plik}: {blad.strerror}") from None
        if not tresc or "\n" in tresc:
            raise BladPlanu(f"{plik}: hasło musi być jednym niepustym wierszem")
        return tresc
    if isinstance(wartosc, dict):
        return {k: _wstaw(v, atrapy) for k, v in wartosc.items()}
    if isinstance(wartosc, list):
        return [_wstaw(v, atrapy) for v in wartosc]
    return wartosc


def renderuj(operacje: list[dict[str, Any]], atrapy: bool = False) -> str:
    """Plan dla ``stalwart-cli apply`` z hasłami wstawionymi z plików (albo atrapami)."""
    wiersze = []
    for op in operacje:
        czysta = {k: v for k, v in op.items() if k != "__wiersz"}
        wiersze.append(
            json.dumps(
                _wstaw(czysta, atrapy), ensure_ascii=False, separators=(",", ":")
            )
        )
    return "\n".join(wiersze) + "\n"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("polecenie", choices=("sprawdz", "pliki", "renderuj"))
    parser.add_argument("plan", type=Path)
    parser.add_argument(
        "--atrapy", action="store_true", help="renderuj: hasła zastąpione atrapą"
    )
    parser.add_argument(
        "--schemat",
        type=Path,
        help="sprawdz: także zgodność ze schematem serwera (/api/schema)",
    )
    args = parser.parse_args(argv)
    try:
        operacje = wczytaj(args.plan)
        bledy = sprawdz(operacje)
        if args.schemat and not bledy:
            bledy = zgodnosc_ze_schematem(
                operacje, json.loads(args.schemat.read_text(encoding="utf-8"))
            )
        if bledy:
            raise BladPlanu("\n  ".join(["plan ma błędy:", *bledy]))
        if args.polecenie == "pliki":
            for rodzaj, sciezka in pliki(operacje):
                print(rodzaj, sciezka)
        elif args.polecenie == "renderuj":
            sys.stdout.write(renderuj(operacje, atrapy=args.atrapy))
        else:
            print(f"plan poprawny: {len(operacje)} operacji")
    except (BladPlanu, OSError) as blad:
        print(f"plan.py: {blad}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
