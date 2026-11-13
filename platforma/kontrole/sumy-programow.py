#!/usr/bin/env python3
"""Sumy SHA-256 programów agenta w rejestrze katalogu programów (zadanie „sumy SHA-256 programów w rejestrze i kontrola sumy programów”).

Rejestr (``/danaco-nexus/danaco-programs/katalog/rejestr/*.json``) mówi, jakie programy agent może
wywołać, ale nie
pozwala sprawdzić, że plik pod ścieżką to ten sam program, który zainstalowano: katalog należy do konta
administratora, na którym pracują też sesje zautomatyzowane. Skrypt zapisuje przy wpisie sumę (plik —
sumę treści po rozwinięciu dowiązań; katalog — sumę spisu jego plików) i ją sprawdza. Kontrola doctor
„sumy programów” (``backend/nexus/kontrole/sumy_programow.py``) sprawdza te same sumy w każdej diagnostyce.

  sumy-programow.py wpisz [--polecenie NAZWA …] [--root]   suma (i wersja z --wersja) przy wpisach
  sumy-programow.py sprawdz                                 kod 1, gdy któraś suma się nie zgadza
  sumy-programow.py braki                                   wpisy bez wersji albo sumy (kod 1, gdy są)
  sumy-programow.py cofnij --dziennik PLIK                  właściciel i tryb sprzed ``wpisz --root``

Pole ``sha256`` musi dopuszczać schemat rejestru (``katalog/schemat-rejestru.json``) — zmiana schematu
i pierwszy przebieg należą do Operatora katalogu programów. Uruchamia Operator jako root (``--root`` ustawia
root:root i zdejmuje prawo zapisu grupie i innym).

``--root`` dotyka wyłącznie plików pod ``KORZENIE_UTWARDZANE`` (katalog programów i usług). Rejestr wskazuje
też programy pakietów systemowych (``/usr/bin/…``): ``chown`` zdjąłby z nich setuid, setgid i zdolności
plikowe (np. ``/usr/bin/mount``), a plikami rządzi menedżer pakietów. Pliki z setuid, setgid albo
zdolnościami są pomijane także w katalogu programów. Każdą zmianę przed wykonaniem zapisuje dziennik
(``--dziennik``, domyślnie ``katalog/utwardzenie/``), a ``cofnij`` przywraca z niego właściciela i tryb.
Plik rejestru zachowuje właściciela
i tryb (kopia sprzed zmiany obok dziennika), więc konto administratora dalej dopisuje wpisy.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import shutil
import stat
import sys
import time
from collections.abc import Iterator
from pathlib import Path
from typing import TextIO

REJESTR = Path(os.environ.get("NEXUS_REJESTR_PROGRAMOW", "/danaco-nexus/danaco-programs/katalog/rejestr"))
BLOK = 1 << 20
#: Jedyne miejsca, w których ``--root`` zmienia właściciela i tryb.
KORZENIE_UTWARDZANE = (Path("/danaco-nexus/danaco-programs"), Path("/danaco-nexus/danaco-services"))
#: Pamięć podręczna Pythona powstaje w katalogach programów sama — nie jest zmianą programu.
POMIJANE_KATALOGI = frozenset({"__pycache__"})
POMIJANE_ROZSZERZENIA = (".pyc",)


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
        katalogi[:] = sorted(nazwa for nazwa in katalogi if nazwa not in POMIJANE_KATALOGI)
        for nazwa in sorted(pliki):
            if nazwa.endswith(POMIJANE_ROZSZERZENIA):
                continue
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


def _ma_zdolnosci(cel: Path) -> bool:
    """Czy plik ma zdolności plikowe (``security.capability``) — ``chown`` by je zdjął."""
    try:
        return bool(os.getxattr(cel, "security.capability", follow_symlinks=False))
    except OSError:  # brak atrybutu albo system plików bez atrybutów rozszerzonych
        return False


def utwardz(cel: Path, dziennik: TextIO) -> str:
    """root:root i bez zapisu dla grupy i innych; zwraca, co zrobiono albo dlaczego pominięto."""
    if not any(cel.is_relative_to(korzen) for korzen in KORZENIE_UTWARDZANE):
        return "pominięty: poza katalogiem programów i usług"
    przed = cel.lstat()
    if przed.st_mode & (stat.S_ISUID | stat.S_ISGID):
        return "pominięty: setuid albo setgid"
    if _ma_zdolnosci(cel):
        return "pominięty: zdolności plikowe"
    tryb = stat.S_IMODE(przed.st_mode)
    wlasciciel = (przed.st_uid, przed.st_gid) != (0, 0)
    zapis = bool(tryb & 0o022)
    if not (wlasciciel or zapis):
        return "bez zmian"
    # Najpierw dziennik — przerwany przebieg też da się cofnąć.
    dziennik.write(
        json.dumps({"sciezka": str(cel), "uid": przed.st_uid, "gid": przed.st_gid, "tryb": oct(tryb)}) + "\n"
    )
    dziennik.flush()
    if wlasciciel:
        os.chown(cel, 0, 0, follow_symlinks=False)
    if zapis:
        cel.chmod(tryb & ~0o022)
    return "utwardzony"


def _jak_oryginal(sciezka: Path, przed: os.stat_result) -> None:
    """Właściciel i tryb jak w oryginale: przebieg jako root nie odbiera administratorowi zapisu rejestru."""
    sciezka.chmod(stat.S_IMODE(przed.st_mode))
    teraz = sciezka.stat()
    if os.geteuid() == 0 and (teraz.st_uid, teraz.st_gid) != (przed.st_uid, przed.st_gid):
        os.chown(sciezka, przed.st_uid, przed.st_gid)


def wpisz(
    rejestr: Path, polecenia: set[str], wersje: dict[str, str], root: bool, dziennik: Path | None = None
) -> int:
    zmienione: dict[Path, dict] = {}
    katalog_dziennika = dziennik.parent if dziennik else rejestr.parent / "utwardzenie"
    plik_dziennika = dziennik or katalog_dziennika / f"sumy-{time.strftime('%Y%m%dT%H%M%S')}.jsonl"
    katalog_dziennika.mkdir(parents=True, exist_ok=True)
    with plik_dziennika.open("a", encoding="utf-8") as zapis_dziennika:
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
            stan = f" ({utwardz(sciezka.resolve(), zapis_dziennika)})" if root else ""
            print(f"{wpis['polecenie']}: {wpis['sha256'][:16]}…{stan}")
    for plik, dzial in zmienione.items():
        przed = plik.stat()
        kopia = katalog_dziennika / f"{plik.name}.przed-{time.strftime('%Y%m%dT%H%M%S')}"
        shutil.copy2(plik, kopia)
        tymczasowy = plik.with_suffix(".json.tmp")
        tymczasowy.write_text(json.dumps(dzial, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        _jak_oryginal(tymczasowy, przed)
        tymczasowy.replace(plik)
    if root:
        print(f"dziennik zmian właściciela i trybu: {plik_dziennika} (cofnięcie: cofnij --dziennik …)")
    return 0


def cofnij(dziennik: Path) -> int:
    """Przywraca właściciela i tryb z dziennika ``wpisz --root`` (od ostatniego wpisu)."""
    bledy = 0
    for wiersz in reversed(dziennik.read_text(encoding="utf-8").splitlines()):
        if not wiersz.strip():
            continue
        zapis = json.loads(wiersz)
        cel = Path(zapis["sciezka"])
        try:
            os.chown(cel, zapis["uid"], zapis["gid"], follow_symlinks=False)
            cel.chmod(int(zapis["tryb"], 8))
        except OSError as blad:
            bledy += 1
            print(f"{cel}: {blad}", file=sys.stderr)
    return 1 if bledy else 0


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
    p_wpisz.add_argument("--dziennik", type=Path, help="plik dziennika zmian (domyślnie katalog/utwardzenie)")
    polecenia.add_parser("sprawdz")
    polecenia.add_parser("braki")
    p_cofnij = polecenia.add_parser("cofnij")
    p_cofnij.add_argument("--dziennik", type=Path, required=True)
    args = parser.parse_args(argv)
    if args.polecenie == "wpisz":
        wersje = dict(para.split("=", 1) for para in args.wersja)
        return wpisz(args.rejestr, set(args.programy), wersje, args.root, args.dziennik)
    if args.polecenie == "cofnij":
        return cofnij(args.dziennik)
    return sprawdz(args.rejestr) if args.polecenie == "sprawdz" else braki(args.rejestr)


if __name__ == "__main__":
    sys.exit(main())
