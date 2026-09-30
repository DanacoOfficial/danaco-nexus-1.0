#!/usr/bin/env python3
"""danaco-zasoby — jedno wyszukiwanie we wszystkich bibliotekach zasobow serwera.

    danaco-zasoby szukaj ikony 3d
    danaco-zasoby szukaj wykres --rodzaj biblioteka --limit 10
    danaco-zasoby szukaj portfolio astro --rodzaj szablon --json
    danaco-zasoby statystyki

Zrodla: polka bibliotek npm (web-biblioteki), szablony stron i biblioteki blokow (kolekcja; bloki
pojedynczo: danaco-web-katalog), ikony (Iconify i zestawy spoza Iconify), kroje spoza Google Fonts
(Google Fonts: danaco-kroj szukaj), ilustracje i grafika, zasoby 3D, animacje Lottie, zasoby ruchu i dzwieku.
Szablony oznaczone jako archiwalne sa ukryte; pokazuje je --wszystkie.
"""
import argparse
import json
import sys
import unicodedata
from pathlib import Path

P = Path("/danaco/programy")
# Zasoby leza w P / "zasoby" od przeprowadzki (W4, 28.09.2026) - stare sciezki P / "web/..." itd.
# prowadzily do nieistniejacych plikow, a bledy odczytu byly cicho pomijane.
ICONIFY = P / "zasoby/web/ikony/iconify/node_modules/@iconify/json"
KOLEKCJA = P / "zasoby/web/kit/catalog/kolekcja.json"

# (rodzaj, manifest, klucz listy, katalog bazowy dla wzglednych sciezek)
MANIFESTY = [
    ("biblioteka", "zasoby/web-biblioteki/manifest.json", "pozycje", "zasoby/web-biblioteki"),
    ("ikony", "zasoby/web/ikony/manifest.json", "pozycje", "zasoby/web/ikony"),
    ("kroj", "zasoby/kroje/manifest.json", "pozycje", "zasoby/kroje"),
    ("grafika", "zasoby/grafika/manifest.json", "pozycje", "zasoby/grafika"),
    ("3d", "zasoby/3d/manifest.json", "pozycje", "zasoby/3d"),
    ("animacja", "zasoby/web/lottie/indeks.json", "animacje", "zasoby/web/lottie"),
    ("ruch", "zasoby/motion/manifest.json", "pozycje", "zasoby/motion"),
    ("dzwiek", "zasoby/media/manifest.json", "pozycje", "zasoby/media"),
]


def zloz(tekst):
    t = unicodedata.normalize("NFKD", str(tekst or "").lower().replace("ł", "l"))
    return "".join(z for z in t if not unicodedata.combining(z))


def sciezka(baza, wartosc):
    if not wartosc:
        return str(P / baza)
    s = Path(str(wartosc))
    return str(s if s.is_absolute() else P / baza / s)


def licencja_tekst(x):
    lic = x.get("licencja") or x.get("license")
    if isinstance(lic, dict):
        return lic.get("title") or lic.get("spdx") or ""
    return str(lic or "")


def wczytaj(wszystkie):
    pozycje = []
    for rodzaj, plik, klucz, baza in MANIFESTY:
        try:
            dane = json.loads((P / plik).read_text(encoding="utf-8"))
        except (OSError, ValueError):
            continue
        for x in dane.get(klucz, []):
            pozycje.append({
                "rodzaj": rodzaj, "id": x.get("id"), "nazwa": x.get("nazwa") or x.get("id"),
                "kategoria": x.get("kategoria") or x.get("zbior") or x.get("rodzaj") or "",
                "opis": x.get("opis") or x.get("zastosowanie") or "", "licencja": licencja_tekst(x),
                "sciezka": sciezka(baza, x.get("sciezka") or x.get("katalog")),
                "zrodlo": x.get("zrodlo") or x.get("strona") or "",
            })
    try:
        kolekcje = json.loads((ICONIFY / "collections.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        kolekcje = {}
    for prefiks, c in kolekcje.items():
        autor = (c.get("author") or {}).get("name", "")
        pozycje.append({
            "rodzaj": "ikony", "id": f"iconify:{prefiks}", "nazwa": c.get("name", prefiks),
            "kategoria": c.get("category", ""), "opis": f"{c.get('total', '?')} ikon (Iconify), autor {autor}; danaco-ikona",
            "licencja": licencja_tekst(c), "sciezka": str(ICONIFY / "json" / f"{prefiks}.json"), "zrodlo": "",
        })
    try:
        kol = json.loads(KOLEKCJA.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        kol = {}
    for t in kol.get("templates", []):
        if t.get("tier") == "archiwalny" and not wszystkie:
            continue
        pozycje.append({
            "rodzaj": "szablon", "id": t.get("id"), "nazwa": t.get("nazwa"),
            "kategoria": ", ".join(t.get("stos") or []) + " | " + ", ".join(t.get("charakter") or []),
            "opis": t.get("opis") or "", "licencja": t.get("licencja") or "",
            "sciezka": str(P / "zasoby/web/kolekcja" / t.get("path", "")), "zrodlo": t.get("zrodlo") or "",
            "tier": t.get("tier"),
        })
    for b in kol.get("libraries", []):
        pozycje.append({
            "rodzaj": "bloki", "id": b.get("id"), "nazwa": b.get("nazwa") or b.get("id"),
            "kategoria": "biblioteka blokow", "opis": (b.get("opis") or "") + "; bloki: danaco-web-katalog --biblioteka " + str(b.get("id")),
            "licencja": licencja_tekst(b), "sciezka": str(P / "zasoby/web/kolekcja/bloki" / str(b.get("id"))),
            "zrodlo": b.get("zrodlo") or "",
        })
    return pozycje


def ocen(slowa, x):
    pola = ((zloz(x["nazwa"]), 3), (zloz(x["id"]), 2), (zloz(x["kategoria"]), 2), (zloz(x["opis"]), 1))
    wynik = 0
    for s in slowa:
        trafienie = max((w for tekst, w in pola if s in tekst), default=0)
        if not trafienie:
            return 0          # kazde slowo zapytania musi gdzies wystapic
        wynik += trafienie
    return wynik + (0.5 if x.get("tier") == "nowoczesny" else 0)


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("polecenie", choices=["szukaj", "statystyki"])
    p.add_argument("fraza", nargs="*")
    p.add_argument("--rodzaj", help="biblioteka | szablon | bloki | ikony | kroj | grafika | 3d | animacja | ruch | dzwiek")
    p.add_argument("--limit", type=int, default=20, help="liczba wynikow (0 = wszystkie)")
    p.add_argument("--wszystkie", action="store_true", help="pokazuje takze szablony archiwalne")
    p.add_argument("--json", action="store_true")
    a = p.parse_args()

    pozycje = wczytaj(a.wszystkie)
    if a.rodzaj:
        pozycje = [x for x in pozycje if x["rodzaj"] == a.rodzaj]
    if a.polecenie == "statystyki":
        liczby = {}
        for x in pozycje:
            liczby[x["rodzaj"]] = liczby.get(x["rodzaj"], 0) + 1
        if a.json:
            print(json.dumps({"razem": len(pozycje), "rodzaje": liczby}, ensure_ascii=False, indent=1))
        else:
            for r, n in sorted(liczby.items(), key=lambda kv: -kv[1]):
                print(f"{r:12s} {n}")
            print(f"{'razem':12s} {len(pozycje)}")
        return
    if not a.fraza:
        sys.exit("podaj fraze: danaco-zasoby szukaj <slowa>")
    slowa = [zloz(s) for s in a.fraza]
    wyniki = sorted(((ocen(slowa, x), x) for x in pozycje), key=lambda sx: -sx[0])
    wyniki = [x for s, x in wyniki if s > 0]
    pokaz = wyniki if a.limit == 0 else wyniki[: a.limit]
    if a.json:
        print(json.dumps({"liczba": len(wyniki), "wyniki": pokaz}, ensure_ascii=False, indent=1))
        return
    for x in pokaz:
        lic = f" [{x['licencja']}]" if x["licencja"] else ""
        print(f"{x['rodzaj']:10s} {x['id']} — {x['nazwa']}{lic}")
        if x["opis"]:
            print(f"           {str(x['opis'])[:150]}")
        print(f"           {x['sciezka']}")
    if len(wyniki) > len(pokaz):
        print(f"… i {len(wyniki) - len(pokaz)} wiecej (--limit 0 pokazuje wszystko)")
    if not wyniki:
        print("Brak wynikow.")


if __name__ == "__main__":
    main()
