"""Generator stron dokumentów platformy z jednego pliku danych `tresc.json`.

Zapisuje `strona/regulamin.html`, `prywatnosc.html`, `cookies.html` i `kontakt.html`. Strony są statyczne
(CSP serwera to `default-src 'self'`), więc treść trafia do HTML już przy generowaniu, a nie skryptem
w przeglądarce. Treść Markdown to podzbiór: akapity, listy, tabele, `kod`, **pogrubienie**, adresy.

Użycie: `python3 deploy/dokumenty/generuj.py` zapisuje strony, `--sprawdz` kończy kodem 1, gdy strony
w `strona/` różnią się od wygenerowanych.
"""

from __future__ import annotations

import html
import json
import re
import sys
from pathlib import Path

KATALOG = Path(__file__).resolve().parent
STRONA = KATALOG.parents[1] / "strona"
DANE = KATALOG / "tresc.json"

ADRES_STRONY = "https://danaco-nexus.pl"
KOLEJNOSC = ("regulamin", "prywatnosc", "cookies")
ETYKIETY_ODSYLACZY = {
    "regulamin": "Regulamin",
    "prywatnosc": "Polityka prywatności",
    "cookies": "Pliki cookie",
    "kontakt": "Kontakt",
}

ODSYLACZ = re.compile(r"https?://[^\s<>|)]+?(?=[.,;:]?(?:\s|$|<|\)))|[\w.+-]+@[\w-]+(?:\.[\w-]+)+")
POGRUBIENIE = re.compile(r"\*\*(.+?)\*\*")
KOD = re.compile(r"`([^`]+)`")


def wczytaj() -> dict:
    return json.loads(DANE.read_text(encoding="utf-8"))


def wstaw_odsylacze(tekst: str) -> str:
    def zamien(dopasowanie: re.Match[str]) -> str:
        cel = dopasowanie.group(0)
        adres = cel if cel.startswith("http") else f"mailto:{cel}"
        return f'<a href="{adres}">{cel}</a>'

    return ODSYLACZ.sub(zamien, tekst)


def wiersz_tekstu(tekst: str) -> str:
    """Znaczniki w obrębie wiersza; kod chroniony przed dalszą obróbką."""
    kod: list[str] = []

    def schowaj(dopasowanie: re.Match[str]) -> str:
        kod.append(f"<code>{html.escape(dopasowanie.group(1), quote=False)}</code>")
        return f"\x00{len(kod) - 1}\x00"

    tekst = KOD.sub(schowaj, tekst)
    tekst = html.escape(tekst, quote=False)
    tekst = POGRUBIENIE.sub(r"<strong>\1</strong>", tekst)
    tekst = wstaw_odsylacze(tekst)
    return re.sub("\x00(\\d+)\x00", lambda m: kod[int(m.group(1))], tekst)


def tabela(linie: list[str], etykieta: str) -> str:
    def komorki(linia: str) -> list[str]:
        return [komorka.strip() for komorka in linia.strip().strip("|").split("|")]

    naglowek = komorki(linie[0])
    wiersze = [komorki(linia) for linia in linie[2:]]
    glowa = "".join(f'<th scope="col">{wiersz_tekstu(k)}</th>' for k in naglowek)
    cialo = "".join(
        "<tr>" + "".join(f"<td>{wiersz_tekstu(k)}</td>" for k in wiersz) + "</tr>" for wiersz in wiersze
    )
    return f'<div class="tabela-przewijana" tabindex="0" role="region" aria-label="{html.escape(etykieta, quote=True)}"><table><thead><tr>{glowa}</tr></thead><tbody>{cialo}</tbody></table></div>'


def blok(tekst: str, etykieta: str) -> str:
    linie = tekst.split("\n")
    if linie[0].startswith("|"):
        return tabela(linie, etykieta)
    if linie[0].startswith("- "):
        return "<ul>" + "".join(f"<li>{wiersz_tekstu(l[2:])}</li>" for l in linie) + "</ul>"
    if re.match(r"\d+\. ", linie[0]):
        return (
            "<ol>" + "".join(f"<li>{wiersz_tekstu(re.sub(r'^\d+\. ', '', l))}</li>" for l in linie) + "</ol>"
        )
    if len(linie) != 1:
        raise ValueError(f"akapit z łamaniem wiersza: {tekst[:60]!r}")
    return f"<p>{wiersz_tekstu(tekst)}</p>"


def markdown(tekst: str, etykieta: str) -> str:
    return "\n".join(blok(b, etykieta) for b in tekst.split("\n\n"))


def naglowek_strony(tytul: str, opis: str, adres: str, robots: str = "index") -> str:
    return f"""<!DOCTYPE html>
<html lang="pl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(tytul)} — Danaco Nexus</title>
<meta name="description" content="{html.escape(opis, quote=True)}">
<meta name="robots" content="{robots}">
<link rel="canonical" href="{ADRES_STRONY}{adres}">
<link rel="icon" type="image/svg+xml" href="zasoby/favicon-32.svg">
<link rel="apple-touch-icon" href="zasoby/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:locale" content="pl_PL">
<meta property="og:site_name" content="Danaco Nexus">
<meta property="og:title" content="{html.escape(tytul, quote=True)} — Danaco Nexus">
<meta property="og:description" content="{html.escape(opis, quote=True)}">
<meta property="og:url" content="{ADRES_STRONY}{adres}">
<meta name="color-scheme" content="light">
<link rel="stylesheet" href="css/strona.css">
<link rel="stylesheet" href="css/dokumenty.css">
</head>
<body>
<a class="pomin" href="#tresc">Przejdź do treści</a>

<header class="naglowek">
  <div class="kontener naglowek__wnetrze">
    <a class="naglowek__logo" href="/" aria-label="Danaco Nexus — strona główna"><img src="zasoby/logo-horizontal-on-light.svg" alt="Danaco Nexus" width="152" height="24"></a>
    <div class="naglowek__akcje naglowek__akcje--prawo">
      <a class="przycisk przycisk--drugi przycisk--maly" href="zaloguj">Zaloguj się</a>
      <a class="przycisk przycisk--glowny przycisk--maly" href="zaloz-konto">Załóż konto</a>
    </div>
  </div>
</header>
"""


def stopka(dane: dict) -> str:
    poczta = dane["administrator"]["poczta"]
    return f"""
<footer class="stopka">
  <div class="kontener">
    <div class="stopka__siatka">
      <div class="stopka__marka">
        <img src="zasoby/logo-horizontal-on-dark.svg" alt="Danaco Nexus" width="152" height="24">
        <p>Rodzina produktów AI od Danaco. Jedno konto, prywatna przestrzeń, serwery w Polsce.</p>
      </div>
      <nav aria-labelledby="st-dokumenty"><h2 id="st-dokumenty">Dokumenty</h2><ul>
        <li><a href="regulamin">Regulamin</a></li>
        <li><a href="prywatnosc">Polityka prywatności</a></li>
        <li><a href="cookies">Pliki cookie</a></li>
      </ul></nav>
      <nav aria-labelledby="st-konto"><h2 id="st-konto">Konto</h2><ul>
        <li><a href="zaloz-konto">Załóż konto</a></li>
        <li><a href="zaloguj">Zaloguj się</a></li>
        <li><a href="/#plany">Plany</a></li>
      </ul></nav>
      <nav aria-labelledby="st-kontakt"><h2 id="st-kontakt">Kontakt</h2><ul>
        <li><a href="kontakt">Dane kontaktowe</a></li>
        <li><a href="mailto:{poczta}">{poczta}</a></li>
        <li><a href="https://danaco-group.pl">Danaco Group</a></li>
      </ul></nav>
    </div>
    <div class="stopka__dol">
      <p>© 2026 {html.escape(dane["administrator"]["nazwa"])} — producent i operator usług Danaco Nexus.</p>
    </div>
  </div>
</footer>
</body>
</html>
"""


def strona_dokumentu(klucz: str, dane: dict) -> str:
    dok = dane["dokumenty"][klucz]
    spis = "".join(f'<li><a href="#{s["id"]}">{html.escape(s["tytul"])}</a></li>' for s in dok["sekcje"])
    rozdzialy = "".join(
        f'<section aria-labelledby="{s["id"]}" class="rozdzial"><h2 id="{s["id"]}">{html.escape(s["tytul"])}</h2>'
        f"{markdown(s['tresc'], s['tytul'])}</section>\n"
        for s in dok["sekcje"]
    )
    powiazane = "".join(
        f'<li><a href="{k}">{ETYKIETY_ODSYLACZY[k]}</a></li>' for k in (*KOLEJNOSC, "kontakt") if k != klucz
    )
    return (
        naglowek_strony(dok["tytul"], dok["opis"], dok["adres"])
        + f"""
<main id="tresc" class="dokument">
  <div class="kontener">
    <p class="nadtytul">Dokumenty</p>
    <h1>{html.escape(dok["tytul"])}</h1>
    <p class="dokument__opis">{html.escape(dok["opis"])}</p>
    <p class="dokument__wersja">Wersja {dok["wersja"]} · obowiązuje od {html.escape(dok["obowiazuje_od"])}</p>
    <div class="dokument__uklad">
      <nav class="spis" aria-labelledby="spis-tytul">
        <h2 id="spis-tytul">Spis treści</h2>
        <ol>{spis}</ol>
      </nav>
      <div class="dokument__tresc">
{rozdzialy}      </div>
    </div>
    <nav class="powiazane" aria-labelledby="powiazane-tytul">
      <h2 id="powiazane-tytul">Powiązane dokumenty</h2>
      <ul>{powiazane}</ul>
    </nav>
  </div>
</main>
"""
        + stopka(dane)
    )


def strona_kontaktu(dane: dict) -> str:
    kontakt = dane["kontakt"]
    adm = dane["administrator"]
    karty = "".join(
        f'<li class="karta-odsylacz"><a href="{k["adres"]}">{html.escape(k["tytul"])}</a><p>{html.escape(k["opis"])}</p></li>'
        for k in kontakt["zanim_napiszesz"]
    )
    return (
        naglowek_strony(kontakt["tytul"], kontakt["opis"], kontakt["adres"])
        + f"""
<main id="tresc" class="dokument">
  <div class="kontener">
    <p class="nadtytul">Kontakt</p>
    <h1>{html.escape(kontakt["naglowek"])}</h1>
    <p class="dokument__opis">{html.escape(kontakt["opis"])}</p>
    <div class="kontakt__uklad">
      <section class="kontakt__karta" aria-labelledby="kontakt-poczta">
        <h2 id="kontakt-poczta">Napisz wprost</h2>
        <p class="kontakt__adres"><a href="mailto:{adm["poczta"]}">{adm["poczta"]}</a></p>
        <p class="dokument__wersja">Trzy rzeczy skracają drogę do odpowiedzi: co ma powstać, na jakich plikach pracujesz i ile osób będzie korzystać.</p>
      </section>
      <section class="kontakt__karta" aria-labelledby="kontakt-firma">
        <h2 id="kontakt-firma">Dane firmy</h2>
        <address><strong>{html.escape(adm["nazwa"])}</strong><br>{html.escape(adm["daneRejestrowe"])}</address>
      </section>
    </div>
    <section class="rozdzial" aria-labelledby="zanim-tytul">
      <h2 id="zanim-tytul">Zanim napiszesz</h2>
      <p>Najczęstsze sprawy załatwisz od ręki – bez czekania na odpowiedź.</p>
      <ul class="karty-odsylaczy">{karty}</ul>
    </section>
    <nav class="powiazane" aria-labelledby="powiazane-tytul">
      <h2 id="powiazane-tytul">Dokumenty</h2>
      <ul>{"".join(f'<li><a href="{k}">{ETYKIETY_ODSYLACZY[k]}</a></li>' for k in KOLEJNOSC)}</ul>
    </nav>
  </div>
</main>
"""
        + stopka(dane)
    )


def wygeneruj() -> dict[str, str]:
    dane = wczytaj()
    strony = {f"{k}.html": strona_dokumentu(k, dane) for k in KOLEJNOSC}
    strony["kontakt.html"] = strona_kontaktu(dane)
    return strony


def main(argumenty: list[str]) -> int:
    strony = wygeneruj()
    if "--sprawdz" in argumenty:
        nieaktualne = [n for n, tresc in strony.items() if (STRONA / n).read_text(encoding="utf-8") != tresc]
        for nazwa in nieaktualne:
            print(
                f"strona/{nazwa} różni się od tresc.json; uruchom deploy/dokumenty/generuj.py",
                file=sys.stderr,
            )
        return 1 if nieaktualne else 0
    for nazwa, tresc in strony.items():
        (STRONA / nazwa).write_text(tresc, encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
