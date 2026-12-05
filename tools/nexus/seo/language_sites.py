#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tools/nexus/seo/language_sites.py
# Responsibility:   Implements language_sites.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kontrola języka i typografii tekstów witryny.

Sprawdza teksty dla klienta strony produktu i portalu. Dwa tryby:

    python3 tools/nexus/seo/language_sites.py zrodla
        Kontrola źródeł (bez sieci): formy „sam/sama/sami/…”, pauza „—” zamiast półpauzy „–”,
        kropka na końcu nagłówka (h1–h4 w TSX, nagłówki Markdown, pola `tytul`/`naglowek`),
        tytuł poradnika bez cudzysłowu, „funkcjonalności”, „Login” w tekście, odmiana „Danaco Nexus”.
        Zakres: frontend/src/landing, frontend/src/portal, frontend/src/data, services/nexus-api/content/portal,
        frontend/index.html (bez plików testowych i komentarzy).

    python3 tools/nexus/seo/language_sites.py lt PLIK.txt [PLIK.txt …] [--adres http://127.0.0.1:8010]
        LanguageTool (pl-PL, poziom „picky”) na tekście wyrenderowanych stron i materiałów
        (np. z md2txt.py i innerText), po odsianiu według `language_sites_exceptions.json`:
        reguły z natury fałszywe dla nagłówków i etykiet, słowa własne i trafienia uznane
        w audycie 29.09.2026 za poprawne użycie. Pozostałe trafienia są błędami.

    python3 tools/nexus/seo/language_sites.py wszystko PLIK.txt …
        Oba tryby po kolei; kod wyjścia niezerowy, gdy cokolwiek zostaje.

Kod wyjścia: 0 – brak uwag, 1 – są uwagi, 2 – błąd wywołania (np. LanguageTool niedostępny).
Kontrola wydania sprawdza wyrenderowane strony osobnym skryptem `languagetool_sites.py` (katalog
prerenderu, wyjątki z uzasadnieniem w `languagetool_exceptions.json`); wpięcie do build.sh – poza tym plikiem.

Odbudowa listy wyjątków z zestawienia audytu:
    python3 tools/nexus/seo/language_sites.py wyjatki-z-audytu ZESTAWIENIE.json

Zamiana pauzy na półpauzę:
    python3 tools/nexus/seo/language_sites.py zamien-kreski              # tylko liczby zamian na plik
    python3 tools/nexus/seo/language_sites.py zamien-kreski --zastosuj   # zapisuje zmiany
    python3 tools/nexus/seo/language_sites.py zamien-kreski PLIK …       # tylko podane pliki
Zakres jak w `zrodla`, bez komentarzy, bloków kodu i testów; po zamianie materiałów `services/nexus-api/content/portal`
trzeba je wczytać ponownie (`python -m nexus.cli materialy-portalu … --opublikuj`).
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
WYJATKI = Path(__file__).with_name("language_sites_exceptions.json")

ZAKRES_ZRODEL = (
    "frontend/src/landing",
    "frontend/src/portal",
    "frontend/src/data",
    "services/nexus-api/content/portal",
    "frontend/index.html",
)
ROZSZERZENIA = {".ts", ".tsx", ".md", ".html", ".json"}

# „sam” w odmianach osobowych („zatwierdzasz sam”, „sama otwiera”, „samo okno”); granice słów chronią
# „samochód”, „useSamaAktualizacja” itp. Wskazujące „ten sam”, „ta sama”, „to samo”, „te same” to inne
# słowo (identyczność, nie „osobiście”) i domyślnie nie są uwagą; `--doslownie` liczy je jak dosłowny grep
# `\bsam(a|o|i|ego|emu|ym)?\b` z zadania.
FORMY_SAM = re.compile(r"(?<![\w-])[Ss]am(?:a|o|i|e|ego|emu|ym|ej|ą|ych|ymi)?(?![\w-])")
PRZED_SAM_IDENTYCZNOSC = re.compile(
    r"(?:\b(?:ten|ta|to|te|tę|tej|tego|tym|tą|tych|ci|taki|takie|takim|jeden|jedno|jednym|jak|tak)\s+)$",
    re.IGNORECASE,
)
PAUZA = "—"
NAGLOWEK_TSX = re.compile(r"<h[1-4]\b[^>]*>([^<{]*?)\.\s*</h[1-4]>")
NAGLOWEK_MD = re.compile(r"^#{1,6}\s+.*\.\s*$")
POLE_NAGLOWKA = re.compile(
    r"""\b(?:tytul|naglowek|title|heading)\b\s*[:=]\s*\{?\s*(["'`])(?P<t>[^"'`]*?)\.\1"""
)
FUNKCJONALNOSCI = re.compile(r"[Ff]unkcjonalno(?:ść|ści|ścią|ściach|ściami|sci)\b")
LOGIN = re.compile(r"(?<![\w.\"'/-])Login(?![\w(:=\"'])")
# „Danaco Nexus” po przyimku bez końcówki przypadka: „z Danaco Nexus”, „w Danaco Nexus”.
# Tytuł poradnika wpisany bez cudzysłowu i w brzmieniu zdania: „poradnik co Nexus robi sam”.
TYTUL_PORADNIKA = re.compile(
    r"\bporadnik(?:i|a|iem|owi|ów)?\s+(?:co|jak|które|kiedy|dlaczego|czy|gdzie|ile|kto|kiedy)\s",
    re.IGNORECASE,
)
ODMIANA_NAZWY = re.compile(
    r"\b(?:z|ze|w|we|do|od|dla|na|o|przez|pod|po|bez|za|u|przy|nad|dzięki)[ \u00a0]+Danaco[ \u00a0]Nexus"
    r"(?![\wąćęłńóśźż])"
)


def pliki_zrodel() -> list[Path]:
    wynik: list[Path] = []
    for wpis in ZAKRES_ZRODEL:
        sciezka = REPO / wpis
        kandydaci = [sciezka] if sciezka.is_file() else sorted(sciezka.rglob("*"))
        for plik in kandydaci:
            if not plik.is_file() or plik.suffix not in ROZSZERZENIA:
                continue
            czesci = plik.relative_to(REPO).parts
            if czesci[:2] == ("dokumentacja", "portal") and not czesci[2].startswith("tresci-"):
                continue  # README i szkice w services/nexus-api/content/portal nie trafiają do klienta
            if "__tests__" in czesci or ".test." in plik.name or plik.name.endswith(".test.ts"):
                continue
            wynik.append(plik)
    return wynik


KOMENTARZ_LINIOWY = re.compile(r"(?<![:\"'])//\s.*$")
KOMENTARZ_HTML = re.compile(r"<!--.*?-->")
KOMENTARZ_JSX = re.compile(r"\{/\*.*?\*/\}")


def _kawalki_ts(wiersz: str) -> list[tuple[str, bool]]:
    """Wiersz kodu TS/TSX bez komentarzy JSX `{/* … */}` i końcowego `// …`."""
    kawalki: list[tuple[str, bool]] = []
    poczatek = 0
    for m in KOMENTARZ_JSX.finditer(wiersz):
        kawalki += [(wiersz[poczatek : m.start()], True), (m.group(0), False)]
        poczatek = m.end()
    reszta = wiersz[poczatek:]
    m = KOMENTARZ_LINIOWY.search(reszta)
    if m:
        return [*kawalki, (reszta[: m.start()], True), (reszta[m.start() :], False)]
    return [*kawalki, (reszta, True)]


def segmenty_linii(plik: Path) -> list[list[tuple[str, bool]]]:
    """Dzieli każdy wiersz pliku na kawałki (tekst, czy_dla_klienta).

    Poza tekstem dla klienta zostają komentarze TS/TSX (`//`, `/* … */`), komentarze HTML i bloki
    kodu Markdown. Złączone kawałki dają dokładnie oryginalny wiersz.
    """
    wynik: list[list[tuple[str, bool]]] = []
    w_bloku_kodu = w_komentarzu = False
    for wiersz in plik.read_text(encoding="utf-8").splitlines(keepends=True):
        if plik.suffix == ".md":
            if wiersz.lstrip().startswith("```"):
                w_bloku_kodu = not w_bloku_kodu
                wynik.append([(wiersz, False)])
            else:
                wynik.append([(wiersz, not w_bloku_kodu)])
        elif plik.suffix in {".ts", ".tsx"}:
            if w_komentarzu:
                w_komentarzu = "*/" not in wiersz
                wynik.append([(wiersz, False)])
            elif wiersz.strip().startswith("//") or (
                wiersz.strip().startswith("*") and not wiersz.strip().startswith("**")
            ):
                # Ciąg komentarza `/** … */` zaczyna się od pojedynczej `*`; `**` to pogrubienie
                # Markdown w treści dla klienta (np. akapity treści prawnej) i jest sprawdzane.
                wynik.append([(wiersz, False)])
            elif wiersz.strip().startswith("/*") or (wiersz.strip().startswith("{/*") and "*/" not in wiersz):
                w_komentarzu = "*/" not in wiersz
                wynik.append([(wiersz, False)])
            else:
                wynik.append(_kawalki_ts(wiersz))
        elif plik.suffix == ".html":
            if w_komentarzu:
                w_komentarzu = "-->" not in wiersz
                wynik.append([(wiersz, False)])
                continue
            kawalki: list[tuple[str, bool]] = []
            poczatek = 0
            for m in KOMENTARZ_HTML.finditer(wiersz):
                kawalki += [(wiersz[poczatek : m.start()], True), (m.group(0), False)]
                poczatek = m.end()
            reszta = wiersz[poczatek:]
            otwarcie = reszta.find("<!--")
            if otwarcie >= 0:
                kawalki += [(reszta[:otwarcie], True), (reszta[otwarcie:], False)]
                w_komentarzu = True
            else:
                kawalki.append((reszta, True))
            wynik.append(kawalki)
        else:
            wynik.append([(wiersz, True)])
    return wynik


def zamien_kreski(zastosuj: bool = False, tylko: list[Path] | None = None) -> dict[str, int]:
    """Zamienia „—” na „–” w tekście dla klienta; zwraca liczbę zamian na plik.

    `tylko` zawęża zakres do podanych plików (ścieżki względem repozytorium albo bezwzględne).
    """
    wynik: dict[str, int] = {}
    dozwolone = {(p if p.is_absolute() else REPO / p).resolve() for p in tylko or []}
    for plik in pliki_zrodel():
        if dozwolone and plik.resolve() not in dozwolone:
            continue
        zamian = 0
        nowe: list[str] = []
        for kawalki in segmenty_linii(plik):
            for tekst, dla_klienta in kawalki:
                if dla_klienta:
                    zamian += tekst.count(PAUZA)
                    tekst = tekst.replace(PAUZA, "\u2013")
                nowe.append(tekst)
        if zamian:
            wynik[str(plik.relative_to(REPO))] = zamian
            if zastosuj:
                plik.write_text("".join(nowe), encoding="utf-8")
    return wynik


def forma_sam(linia: str, doslownie: bool) -> list[re.Match[str]]:
    trafienia = []
    for t in FORMY_SAM.finditer(linia):
        if not doslownie and PRZED_SAM_IDENTYCZNOSC.search(linia[: t.start()]):
            continue
        trafienia.append(t)
    return trafienia


def kontrola_zrodel(doslownie: bool = False) -> list[str]:
    uwagi: list[str] = []
    for plik in pliki_zrodel():
        wzgledna = plik.relative_to(REPO)
        for numer, kawalki in enumerate(segmenty_linii(plik), 1):
            linia = "".join(t for t, dla_klienta in kawalki if dla_klienta)
            if not linia.strip():
                continue
            miejsce = f"{wzgledna}:{numer}"
            for trafienie in forma_sam(linia, doslownie):
                fragment = linia[max(0, trafienie.start() - 25) : trafienie.end() + 25].strip()
                uwagi.append(f"forma „sam”: {miejsce}: …{fragment}…")
            if PAUZA in linia:
                uwagi.append(f"pauza „—” zamiast „–”: {miejsce}: {linia.strip()[:100]}")
            if (
                NAGLOWEK_TSX.search(linia)
                or (plik.suffix == ".md" and NAGLOWEK_MD.match(linia))
                or POLE_NAGLOWKA.search(linia)
            ):
                uwagi.append(f"kropka na końcu nagłówka: {miejsce}: {linia.strip()[:100]}")
            if FUNKCJONALNOSCI.search(linia):
                uwagi.append(f"„funkcjonalności” → „funkcje”: {miejsce}: {linia.strip()[:100]}")
            if LOGIN.search(linia):
                uwagi.append(f"„Login” → „Nazwa użytkownika”: {miejsce}: {linia.strip()[:100]}")
            if TYTUL_PORADNIKA.search(linia):
                uwagi.append(f"tytuł poradnika bez cudzysłowu: {miejsce}: {linia.strip()[:100]}")
            if ODMIANA_NAZWY.search(linia):
                uwagi.append(f"odmiana „Danaco Nexus”: {miejsce}: {linia.strip()[:100]}")
    return uwagi


# --- LanguageTool -----------------------------------------------------------------------------


def porcje(tekst: str, limit: int = 14000) -> list[tuple[int, str]]:
    wynik: list[tuple[int, str]] = []
    biezaca: list[str] = []
    start = pozycja = dlugosc = 0
    for akapit in tekst.split("\n"):
        if dlugosc + len(akapit) + 1 > limit and biezaca:
            wynik.append((start, "\n".join(biezaca)))
            start, biezaca, dlugosc = pozycja, [], 0
        biezaca.append(akapit)
        dlugosc += len(akapit) + 1
        pozycja += len(akapit) + 1
    if biezaca:
        wynik.append((start, "\n".join(biezaca)))
    return wynik


def zapytaj(adres: str, tekst: str) -> dict:
    dane = urllib.parse.urlencode({"language": "pl-PL", "level": "picky", "text": tekst}).encode()
    with urllib.request.urlopen(f"{adres}/v2/check", data=dane, timeout=300) as odpowiedz:
        return json.load(odpowiedz)


def wczytaj_wyjatki() -> dict:
    return json.loads(WYJATKI.read_text(encoding="utf-8"))


def czy_wyjatek(trafienie: dict, wyjatki: dict) -> bool:
    regula, fragment, kontekst = trafienie["regula"], trafienie["fragment"], trafienie["kontekst"]
    if regula in wyjatki["reguly_pomijane"]:
        return True
    if regula.startswith("MORFOLOGIK") and fragment.lower() in {s.lower() for s in wyjatki["slowa"]}:
        return True
    return any(
        w["regula"] == regula and w["fragment"] == fragment for w in wyjatki["trafienia_poprawne"]
    ) and not any(z in kontekst for z in wyjatki["zawsze_bledy_kontekst"])


def kontrola_lt(pliki: list[Path], adres: str) -> list[str]:
    wyjatki = wczytaj_wyjatki()
    uwagi: list[str] = []
    for plik in pliki:
        tekst = plik.read_text(encoding="utf-8")
        for start, kawalek in porcje(tekst):
            for m in zapytaj(adres, kawalek)["matches"]:
                trafienie = {
                    "regula": m["rule"]["id"],
                    "fragment": kawalek[m["offset"] : m["offset"] + m["length"]],
                    "kontekst": m["context"]["text"],
                }
                if czy_wyjatek(trafienie, wyjatki):
                    continue
                linia = tekst.count("\n", 0, start + m["offset"]) + 1
                uwagi.append(
                    f"LanguageTool {trafienie['regula']}: {plik.name}:{linia}: „{trafienie['fragment']}” — "
                    f"{m['message']} [{trafienie['kontekst'].strip()[:90]}]"
                )
    return uwagi


def wyjatki_z_audytu(zestawienie: Path) -> None:
    """Buduje `language_sites_exceptions.json` z zestawienia unikalnych trafień audytu (po odsianiu ręcznym)."""
    dane = json.loads(zestawienie.read_text(encoding="utf-8"))
    bledy_kontekst = [
        "poradnik co Nexus robi sam",
        "poradnik które wejście",
        "Mówię – możesz przerwać",
        "dzwiek",
        "Każda z nich jest tylko dodatkiem",
        "to opłata za plan",
        "W Danaco Nexus to między innymi",
    ]
    reguly_pomijane = ["BRAK_KROPKI", "KROPKA_W_CUDZYSLOWIE", "ZDANIA_ZLOZONE"]
    slowa = sorted(
        {
            t["fragment"]
            for t in dane
            if t["regula"].startswith("MORFOLOGIK") and t["fragment"].lower() != "dzwiek"
        }
    )
    poprawne = []
    widziane = set()
    for t in dane:
        klucz = (t["regula"], t["fragment"])
        if t["regula"] in reguly_pomijane or t["regula"].startswith("MORFOLOGIK") or klucz in widziane:
            continue
        if any(b in t["kontekst"] for b in bledy_kontekst):
            continue
        widziane.add(klucz)
        poprawne.append({"regula": t["regula"], "fragment": t["fragment"]})
    WYJATKI.write_text(
        json.dumps(
            {
                "opis": "Odsiew LanguageTool dla tekstów witryny: reguły z natury fałszywe dla nagłówków "
                "i etykiet, "
                "słowa własne oraz trafienia uznane w audycie 29.09.2026 za poprawne użycie. "
                "`zawsze_bledy_kontekst` – fragmenty kontekstu, które są błędami, mimo że reguła "
                "i fragment są na liście.",
                "reguly_pomijane": reguly_pomijane,
                "slowa": slowa,
                "trafienia_poprawne": poprawne,
                "zawsze_bledy_kontekst": bledy_kontekst,
            },
            ensure_ascii=False,
            indent=1,
        )
        + "\n",
        encoding="utf-8",
    )
    print(
        f"{WYJATKI}: {len(slowa)} słów, {len(poprawne)} trafień poprawnych, "
        f"{len(reguly_pomijane)} reguł pomijanych"
    )


def main() -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("tryb", choices=["zrodla", "lt", "wszystko", "wyjatki-z-audytu", "zamien-kreski"])
    parser.add_argument("pliki", nargs="*", type=Path)
    parser.add_argument("--adres", default="http://127.0.0.1:8010")
    parser.add_argument("--zastosuj", action="store_true", help="zamien-kreski: zapisz zmiany w plikach")
    parser.add_argument(
        "--doslownie", action="store_true", help="formy „sam” jak dosłowny grep (także „ten sam”, „to samo”)"
    )
    opcje = parser.parse_args()
    if opcje.tryb == "wyjatki-z-audytu":
        if len(opcje.pliki) != 1:
            parser.error("podaj plik zestawienia trafień audytu")
        wyjatki_z_audytu(opcje.pliki[0])
        return 0
    if opcje.tryb == "zamien-kreski":
        wynik = zamien_kreski(opcje.zastosuj, opcje.pliki)
        for sciezka, ile in sorted(wynik.items()):
            print(f"{ile:4d}  {sciezka}")
        print(
            f"razem {sum(wynik.values())} zamian w {len(wynik)} plikach "
            f"({'zapisano' if opcje.zastosuj else 'próba'})"
        )
        return 0
    uwagi: list[str] = []
    if opcje.tryb in {"zrodla", "wszystko"}:
        uwagi += kontrola_zrodel(opcje.doslownie)
    if opcje.tryb in {"lt", "wszystko"}:
        if not opcje.pliki:
            parser.error("tryb lt wymaga plików tekstowych")
        try:
            uwagi += kontrola_lt(opcje.pliki, opcje.adres)
        except OSError as blad:
            print(f"LanguageTool niedostępny ({opcje.adres}): {blad}", file=sys.stderr)
            return 2
    for uwaga in uwagi:
        print(uwaga)
    print(f"uwag: {len(uwagi)}")
    return 1 if uwagi else 0


if __name__ == "__main__":
    sys.exit(main())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
