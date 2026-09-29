#!/usr/bin/env python3
"""Sumy SHA-256 programów agenta w rejestrze katalogu programów (Z80).

Rejestr (``/danaco/programy/katalog/rejestr/*.json``) mówi, jakie programy agent może wywołać, ale nie
pozwala sprawdzić, że plik pod ścieżką to ten sam program, który zainstalowano: katalog należy do konta
administratora, na którym pracują też sesje zautomatyzowane. Skrypt zapisuje przy wpisie sumę (plik —
sumę treści po rozwinięciu dowiązań; katalog — sumę spisu jego plików) i ją sprawdza. Kontrola doctor
„sumy programów” (``backend/nexus/kontrole/sumy_programow.py``) sprawdza te same sumy w każdej diagnostyce.

  sumy-programow.py wpisz [--polecenie NAZWA …] [--root]   suma (i wersja z --wersja) przy wpisach
  sumy-programow.py sprawdz                                 kod 1, gdy któraś suma się nie zgadza
  sumy-programow.py braki                                   wpisy bez wersji albo sumy (kod 1, gdy są)

Pole ``sha256`` musi dopuszczać schemat rejestru (``katalog/schemat-rejestru.json``) — zmiana schematu
i pierwszy przebieg należą do Operatora katalogu programów. Uruchamia Operator jako root (``--root`` ustawia
root:root i zdejmuje prawo zapisu grupie i innym).
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import sys
from collections.abc import Iterator
from pathlib import Path

REJESTR = Path(os.environ.get("NEXUS_REJESTR_PROGRAMOW", "/danaco/programy/katalog/rejestr"))
BLOK = 1 << 20


def suma_pliku(sciezka: Path) -> str:
    skrot = hashlib.sha256()
    with sciezka.open("rb") as plik:
        while kawalek := plik.read(BLOK):
            skrot.update(kawalek)
    return skrot.hexdigest()


def suma(sciezka: Path) -> str:
    """Suma pliku (po rozwinięciu dowiązań) albo katalogu: spis „typ ścieżka suma|cel” posortowany."""
    if not sciezka.is_dir():
        return suma_pliku(sciezka.resolve(strict=True))
    skrot = hashlib.sha256()
    for korzen, katalogi, pliki in os.walk(sciezka):
        katalogi.sort()
        for nazwa in sorted(pliki):
            pelna = Path(korzen, nazwa)
            wzgledna = pelna.relative_to(sciezka).as_posix()
            if pelna.is_symlink():
                skrot.update(f"L {wzgledna} {os.readlink(pelna)}\n".encode())
            elif pelna.is_file():
                skrot.update(f"F {wzgledna} {suma_pliku(pelna)}\n".encode())
    return skrot.hexdigest()


def wpisy(rejestr: Path) -> Iterator[tuple[Path, dict, dict]]:
    """(plik rejestru, cały dział, wpis programu) dla każdego programu."""
    for plik in sorted(rejestr.glob("*.json")):
        dzial = json.loads(plik.read_text(encoding="utf-8"))
        for wpis in dzial.get("narzedzia", []):
            yield plik, dzial, wpis


def wpisz(rejestr: Path, polecenia: set[str], wersje: dict[str, str], root: bool) -> int:
    zmienione: dict[Path, dict] = {}
    for plik, dzial, wpis in wpisy(rejestr):
        if polecenia and wpis["polecenie"] not in polecenia:
            continue
        sciezka = Path(wpis["sciezka"])
        if not sciezka.exists():
            print(f"POMIJAM {wpis['polecenie']}: brak {sciezka}", file=sys.stderr)
            continue
        wpis["sha256"] = suma(sciezka)
        if wpis["polecenie"] in wersje:
            wpis["wersja"] = wersje[wpis["polecenie"]]
        zmienione[plik] = dzial
        if root:
            cel = sciezka.resolve()
            os.chown(cel, 0, 0, follow_symlinks=False)
            cel.chmod(cel.stat().st_mode & ~0o022)
        print(f"{wpis['polecenie']}: {wpis['sha256'][:16]}…")
    for plik, dzial in zmienione.items():
        tymczasowy = plik.with_suffix(".json.tmp")
        tymczasowy.write_text(json.dumps(dzial, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        tymczasowy.replace(plik)
    return 0


def sprawdz(rejestr: Path) -> int:
    zle, bez_sumy, razem = [], 0, 0
    for _, _, wpis in wpisy(rejestr):
        razem += 1
        oczekiwana = wpis.get("sha256")
        if not oczekiwana:
            bez_sumy += 1
            continue
        try:
            obecna = suma(Path(wpis["sciezka"]))
        except OSError as blad:
            zle.append(f"{wpis['polecenie']}: {blad}")
            continue
        if obecna != oczekiwana:
            zle.append(f"{wpis['polecenie']}: suma inna niż w rejestrze ({wpis['sciezka']})")
    for wiersz in zle:
        print(wiersz)
    print(f"programów: {razem}, z sumą: {razem - bez_sumy}, niezgodnych: {len(zle)}")
    return 1 if zle else 0


def braki(rejestr: Path) -> int:
    brak = [
        f"{wpis['polecenie']}: {', '.join(p for p in ('wersja', 'sha256') if not wpis.get(p))}"
        for _, _, wpis in wpisy(rejestr)
        if not (wpis.get("wersja") and wpis.get("sha256"))
    ]
    for wiersz in brak:
        print(wiersz)
    print(f"wpisów bez wersji albo sumy: {len(brak)}")
    return 1 if brak else 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--rejestr", type=Path, default=REJESTR)
    polecenia = parser.add_subparsers(dest="polecenie", required=True)
    p_wpisz = polecenia.add_parser("wpisz")
    p_wpisz.add_argument("--polecenie", action="append", default=[], dest="programy")
    p_wpisz.add_argument("--wersja", action="append", default=[], metavar="POLECENIE=WERSJA")
    p_wpisz.add_argument("--root", action="store_true", help="root:root i bez zapisu dla grupy i innych")
    polecenia.add_parser("sprawdz")
    polecenia.add_parser("braki")
    args = parser.parse_args(argv)
    if args.polecenie == "wpisz":
        wersje = dict(para.split("=", 1) for para in args.wersja)
        return wpisz(args.rejestr, set(args.programy), wersje, args.root)
    return sprawdz(args.rejestr) if args.polecenie == "sprawdz" else braki(args.rejestr)


if __name__ == "__main__":
    sys.exit(main())
