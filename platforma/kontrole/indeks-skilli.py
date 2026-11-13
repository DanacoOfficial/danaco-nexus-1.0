#!/usr/bin/env python3
"""Buduje ``indeks.json`` katalogu skilli programów serwera: polecenie rejestru → id skilla.

Skill to pełna instrukcja jednego programu dla agenta Nexusa (``<id>/SKILL.md``, obok
``references/`` i ``scripts/``) w ``/danaco-nexus/danaco-programs/katalog/skille``. Treść skilla agent dociąga
razem z opisem programu narzędziem ``program_instrukcja`` — dlatego Nexus musi wiedzieć, które
polecenia rejestru obejmuje który skill. Wie to ``lista.tsv`` autorów skilli (``id``, ``dzial``,
``katalog`` w nowym układzie, ``polecenia`` oddzielone spacją); ten skrypt zamienia ją w ``indeks.json``:

* ``skille``: id → dziedzina (pierwszy człon katalogu; ``uslugi`` z listy → ``serwery``), katalog,
  opis z ``description`` skilla i polecenia;
* ``polecenia``: polecenie (``programy_serwera.klucz_polecenia``) → id.

Wiersz listy bez katalogu skilla to zwykle program scalony z innym skillem (npm i npx w ``node``).
Skąd to wiadomo, mówią uwagi autorów w ``stan-*.tsv`` (``id``, znaki, znaki razem, przepisy,
uwagi): „scalony z node” w wierszu scalonego programu albo „obejmuje też npm i npx” w wierszu
skilla. Opisów skilli generator nie przeszukuje — wzmianka o innym programie w opisie (np. ComfyUI
w c2patool) nie znaczy, że skill go obejmuje. Katalog skilla bez wiersza listy obejmuje polecenie
o swojej nazwie. Czego nie da się przypisać, trafia na wyjście błędów — nic nie znika po cichu.

Użycie:
  indeks-skilli.py [--skille KATALOG] [--lista PLIK] [--stan WZORZEC] [--rejestr KATALOG] [--wynik PLIK]
                                                    zapis KATALOG/indeks.json (albo PLIK)
  indeks-skilli.py ... --sprawdz     kod 0 = zapisany indeks aktualny, 1 = różnica (bez zapisu)

Skrypt uruchamia się z drzewa repozytorium (``python3 platforma/kontrole/indeks-skilli.py``): postać
nazwy polecenia bierze z ``backend/nexus/programy_serwera.py``, tak samo jak Nexus
czytający indeks — skopiowany osobno na serwer nie zadziała.

Domyślnie ``--skille /danaco-nexus/danaco-programs/katalog/skille``, ``--lista KATALOG/lista.tsv``
i ``--stan 'KATALOG/stan-*.tsv'``;
``--rejestr`` (katalog ``rejestr/*.json``, domyślnie ``/danaco-nexus/danaco-programs/katalog/rejestr``) podaje
nazwy wielowyrazowe (``polecenia_wiersza``); podany wprost dodaje też ostrzeżenia o poleceniach
spoza rejestru.
"""

from __future__ import annotations

import argparse
import csv
import glob
import json
import os
import re
import stat
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "nexus" / "backend"))

from nexus.programy_serwera import NAZWA_SKILLA, klucz_polecenia  # noqa: E402

SKILLE = Path("/danaco-nexus/danaco-programs/katalog/skille")
#: Katalogi dziedzin układu ``/danaco-nexus/danaco-programs``, po których pole ``dziedzina`` skilla
#: poznaje się z jego katalogu (``uslugi`` z listy to ``serwery``).
DZIEDZINY_KATALOGOW = frozenset(
    {
        "obraz",
        "grafika",
        "wideo",
        "dzwiek",
        "3d",
        "dokumenty",
        "web",
        "kod",
        "bezpieczenstwo",
        "serwery",
        "danaco",
    }
)
#: Rejestr programów — źródło nazw wielowyrazowych („mix credo”), gdy nie podano ``--rejestr``.
REJESTR = Path("/danaco-nexus/danaco-programs/katalog/rejestr")
#: Najwięcej słów jednej nazwy polecenia sklejanej według rejestru.
MAX_SLOW_NAZWY = 4
WERSJA = 1
#: Lista skilli powstała przed rozdziałem usług (zadanie „programy agenta bez usług Nexusa z
#: /danaco/uslugi”): kopie usług do pracy agenta, które lista zapisuje jako ``uslugi/…``,
#: leżą w nowym układzie w ``serwery/``, a ``/danaco-nexus/danaco-services``
#: to już infrastruktura samego Nexusa, poza programami agenta.
STARE_KATALOGI = {"uslugi": "serwery"}
MAX_OPISU = 300
#: Rozszerzony atrybut z listą ACL pliku (POSIX).
ACL_XATTR = "system.posix_acl_access"


def frontmatter(tekst: str) -> dict[str, str]:
    """Pola ``name`` i ``description`` z nagłówka YAML skilla (także opis w kilku wierszach)."""
    wiersze = tekst.splitlines()
    if not wiersze or wiersze[0].strip() != "---":
        return {}
    pola: dict[str, str] = {}
    klucz = ""
    for wiersz in wiersze[1:]:
        if wiersz.strip() == "---":
            break
        pole = re.match(r"^([A-Za-z_][\w-]*):\s*(.*)$", wiersz)
        if pole:
            klucz, wartosc = pole.group(1), pole.group(2).strip()
            pola[klucz] = "" if wartosc in (">", "|", ">-", "|-") else wartosc.strip("\"'")
        elif klucz and wiersz.startswith((" ", "\t")):
            pola[klucz] = f"{pola[klucz]} {wiersz.strip()}".strip()
    return pola


def dziedzina_katalogu(katalog: str) -> str:
    pierwszy = katalog.strip("/").split("/", 1)[0]
    pierwszy = STARE_KATALOGI.get(pierwszy, pierwszy)
    return pierwszy if pierwszy in DZIEDZINY_KATALOGOW else ""


def wczytaj_liste(plik: Path) -> list[dict[str, str]]:
    with plik.open(encoding="utf-8", newline="") as zrodlo:
        return [
            {klucz: (wartosc or "").strip() for klucz, wartosc in wiersz.items()}
            for wiersz in csv.DictReader(zrodlo, delimiter="\t")
            if (wiersz.get("id") or "").strip()
        ]


def polecenia_rejestru(rejestr: Path) -> set[str]:
    klucze: set[str] = set()
    for plik in sorted(rejestr.glob("*.json")):
        try:
            dane = json.loads(plik.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        for wpis in dane.get("narzedzia", []) if isinstance(dane, dict) else []:
            if wpis.get("polecenie"):
                klucze.add(klucz_polecenia(wpis["polecenie"]))
    return klucze


def polecenia_wiersza(tekst: str, znane: set[str] | frozenset[str] = frozenset()) -> list[str]:
    """Polecenia z kolumny ``polecenia`` listy — nazwy z odstępem zostają w całości.

    Kolumna rozdziela polecenia spacją, ale rejestr ma też nazwy z odstępem: z dopiskiem
    w nawiasie („platnosci-pl (npm)”, „comfyui (wezly P2)”) i wielowyrazowe („mix credo”).
    Dopisek w nawiasie dokleja się do poprzedniego słowa zawsze; kolejne słowa skleja się,
    gdy razem dają polecenie z rejestru (``znane``, w postaci ``klucz_polecenia``) — najdłuższe
    dopasowanie wygrywa.
    """
    slowa: list[str] = []
    otwarte = 0
    for slowo in tekst.split():
        if slowa and (otwarte or slowo.startswith("(")):
            slowa[-1] += f" {slowo}"
        else:
            slowa.append(slowo)
        otwarte = max(0, otwarte + slowo.count("(") - slowo.count(")"))
    wynik: list[str] = []
    i = 0
    while i < len(slowa):
        dlugosc = next(
            (
                n
                for n in range(min(MAX_SLOW_NAZWY, len(slowa) - i), 1, -1)
                if klucz_polecenia(" ".join(slowa[i : i + n])) in znane
            ),
            1,
        )
        wynik.append(" ".join(slowa[i : i + dlugosc]))
        i += dlugosc
    return wynik


def wczytaj_uwagi(pliki: list[Path]) -> dict[str, str]:
    """Uwagi autorów skilli z ``stan-*.tsv``: id → uwagi (piąta kolumna)."""
    uwagi: dict[str, str] = {}
    for plik in pliki:
        with plik.open(encoding="utf-8", errors="replace") as zrodlo:
            for pola in csv.reader(zrodlo, delimiter="\t"):
                if len(pola) >= 5 and pola[0].strip():
                    uwagi[pola[0].strip()] = " ".join(f"{uwagi.get(pola[0].strip(), '')} {pola[4]}".split())
    return uwagi


def scalony_z(uwaga: str) -> str:
    """Id skilla, z którym autor scalił program („scalony z node, patrz node/SKILL.md”)."""
    trafienie = re.search(r"scalon\w* z ([\w.+-]+)", uwaga, re.IGNORECASE)
    return trafienie.group(1).rstrip(".,") if trafienie else ""


def obejmuje(uwaga: str) -> list[str]:
    """Polecenia, które skill obejmuje według autora („obejmuje też npm i npx (…)”)."""
    trafienie = re.search(r"(?:obejmuje|pokrywa)\s+(?:też|tez)\s+([^;(]+)", uwaga, re.IGNORECASE)
    if not trafienie:
        return []
    return [
        slowo
        for slowo in re.split(r"\s+i\s+|[,/\s]+", trafienie.group(1))
        if re.fullmatch(r"[\w.+-]{2,}", slowo)
    ]


def wspomniany(polecenie: str, id_: str, tresc: str, w_wierszu: int) -> bool:
    """Czy skill obejmuje polecenie z listy o innej nazwie niż sam skill.

    Lista bywa pomylona (rvm w wierszu ffmpeg-9, style-dictionary w mermaid), więc polecenie
    musi występować w treści skilla — pod swoją nazwą albo bez przedrostka środowiska
    („python-rembg” w skillu rembg). Wiersze z pakietem poleceń (PostgreSQL, JDK) zostają bez
    kontroli: skill opisuje pakiet, a nie wylicza każdego programu pomocniczego.
    """
    if w_wierszu > 3:
        return True
    nazwa = re.sub(r"\s*-?\(.*\)$", "", polecenie).lower()
    bez_przedrostka = nazwa.removeprefix("python-")
    kandydaci = {nazwa, bez_przedrostka, bez_przedrostka.rsplit("-", 1)[-1]}
    return any(klucz_polecenia(k) == klucz_polecenia(id_) or k in tresc.lower() for k in kandydaci if k)


def zbuduj(
    skille: Path,
    lista: list[dict[str, str]],
    uwagi: dict[str, str] | None = None,
    znane: set[str] | frozenset[str] = frozenset(),
) -> tuple[dict[str, object], list[str]]:
    """Indeks i lista ostrzeżeń (pozycje bez skilla); ``znane`` — polecenia rejestru."""
    uwagi = uwagi or {}
    ostrzezenia: list[str] = []
    tresci = {
        sciezka.name: (sciezka / "SKILL.md").read_text(encoding="utf-8", errors="replace")
        for sciezka in sorted(skille.iterdir())
        if NAZWA_SKILLA.match(sciezka.name) and (sciezka / "SKILL.md").is_file()
    }
    katalogi = {id_: frontmatter(tresc) for id_, tresc in tresci.items()}
    wiersze = {wiersz["id"]: wiersz for wiersz in lista}
    opisy: dict[str, dict[str, object]] = {}
    for id_, pola in katalogi.items():
        katalog = wiersze.get(id_, {}).get("katalog", "")
        opisy[id_] = {
            "dziedzina": dziedzina_katalogu(katalog),
            "katalog": katalog,
            "opis": " ".join(pola.get("description", "").split())[:MAX_OPISU],
            "polecenia": [],
        }
    polecenia: dict[str, str] = {}

    def przypisz(polecenie: str, id_: str) -> None:
        klucz = klucz_polecenia(polecenie)
        if klucz and klucz not in polecenia:
            polecenia[klucz] = id_
            opisy[id_]["polecenia"].append(polecenie)  # type: ignore[union-attr]

    for id_ in katalogi:
        w_wierszu = polecenia_wiersza(wiersze.get(id_, {}).get("polecenia") or id_, znane)
        for polecenie in w_wierszu:
            if not wspomniany(polecenie, id_, tresci[id_], len(w_wierszu)):
                ostrzezenia.append(
                    f"{id_}: polecenie {polecenie} z listy, ale skill o nim nie mówi — pominięte"
                )
                continue
            przypisz(polecenie, id_)
    for id_ in katalogi:
        for polecenie in obejmuje(uwagi.get(id_, "")):
            przypisz(polecenie, id_)
    for wiersz in lista:
        id_ = wiersz["id"]
        if id_ in katalogi:
            continue
        cel = scalony_z(uwagi.get(id_, ""))
        for polecenie in polecenia_wiersza(wiersz.get("polecenia") or id_, znane):
            if klucz_polecenia(polecenie) in polecenia:
                continue
            if cel in katalogi:
                przypisz(polecenie, cel)
            elif (skille / id_).is_dir():
                ostrzezenia.append(f"{id_}: skill w przygotowaniu (katalog bez SKILL.md)")
            else:
                ostrzezenia.append(f"{id_}: polecenie {polecenie} bez skilla")
    indeks = {"wersja": WERSJA, "skille": opisy, "polecenia": dict(sorted(polecenia.items()))}
    return indeks, ostrzezenia


def zapisz_atomowo(plik: Path, tresc: str) -> None:
    """Zapis przez plik tymczasowy i ``os.replace``; istniejący plik zachowuje prawa, ACL i właściciela.

    Katalog skilli ma ACL-e dla kont pracujących na serwerze (``programy-zapis``); zapis z domyślnymi
    prawami 0644 odebrałby im zapis do ``indeks.json`` po każdym przebudowaniu.
    """
    fd, tymczasowy = tempfile.mkstemp(dir=plik.parent, prefix=f".{plik.name}.")
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as cel:
            cel.write(tresc)
        try:
            stan = plik.stat()
        except FileNotFoundError:
            os.chmod(tymczasowy, 0o644)
        else:
            os.chmod(tymczasowy, stat.S_IMODE(stan.st_mode))
            try:
                os.setxattr(tymczasowy, ACL_XATTR, os.getxattr(plik, ACL_XATTR))
            except OSError:
                pass  # system plików bez ACL albo plik bez wpisów ACL
            try:
                os.chown(tymczasowy, stan.st_uid, stan.st_gid)
            except PermissionError:
                pass  # zapis bez uprawnień root: właściciel zostaje po tym, kto uruchomił skrypt
        os.replace(tymczasowy, plik)
    except BaseException:
        Path(tymczasowy).unlink(missing_ok=True)
        raise


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--skille", type=Path, default=SKILLE)
    parser.add_argument("--lista", type=Path)
    parser.add_argument("--stan", help="wzorzec plików uwag autorów (domyślnie KATALOG/stan-*.tsv)")
    parser.add_argument("--rejestr", type=Path)
    parser.add_argument("--wynik", type=Path, help="plik indeksu (domyślnie KATALOG/indeks.json)")
    parser.add_argument("--sprawdz", action="store_true")
    args = parser.parse_args(argv)
    if not args.skille.is_dir():
        print(f"nie ma katalogu skilli {args.skille}", file=sys.stderr)
        return 2
    plik_listy = args.lista or args.skille / "lista.tsv"
    lista = wczytaj_liste(plik_listy) if plik_listy.is_file() else []
    if not lista:
        print(
            f"bez listy skilli ({plik_listy}) — każdy skill obejmuje polecenie o swojej nazwie",
            file=sys.stderr,
        )
    if args.stan:
        pliki_uwag = sorted(Path(sciezka) for sciezka in glob.glob(args.stan))
    else:
        pliki_uwag = sorted(args.skille.glob("stan-*.tsv"))
    rejestr = args.rejestr or REJESTR
    znane = polecenia_rejestru(rejestr) if rejestr.is_dir() else set()
    indeks, ostrzezenia = zbuduj(args.skille, lista, wczytaj_uwagi(pliki_uwag), znane)
    if args.rejestr:
        mapa: dict[str, str] = indeks["polecenia"]  # type: ignore[assignment]
        ostrzezenia += [
            f"{id_}: polecenia {klucz} nie ma w rejestrze"
            for klucz, id_ in mapa.items()
            if klucz not in znane
        ]
    for ostrzezenie in ostrzezenia:
        print(f"uwaga: {ostrzezenie}", file=sys.stderr)
    tresc = json.dumps(indeks, ensure_ascii=False, indent=1) + "\n"
    cel = args.wynik or args.skille / "indeks.json"
    if args.sprawdz:
        aktualny = cel.read_text(encoding="utf-8") if cel.is_file() else ""
        if aktualny != tresc:
            print(f"{cel}: indeks nieaktualny", file=sys.stderr)
            return 1
        return 0
    zapisz_atomowo(cel, tresc)
    skille = indeks["skille"]
    print(f"{cel}: {len(skille)} skilli, {len(indeks['polecenia'])} poleceń")  # type: ignore[arg-type]
    return 0


if __name__ == "__main__":
    sys.exit(main())
