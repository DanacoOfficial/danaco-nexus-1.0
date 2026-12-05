# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/markers.py
# Responsibility:   Implements markers.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Znaczniki strony wstawiane po stronie serwera (podgląd odsyłacza, roboty).

Aplikacja i portal są jednostronicowe: przeglądarka podmienia tytuł, opis i Open Graph
w locie (``frontend/src/seo.ts``). Robot Facebooka, LinkedIna, Slacka czy WhatsAppa nie
uruchamia JavaScriptu — widzi wyłącznie to, co przyszło w HTML-u. Bez tego modułu każdy
odsyłacz do bloga, artykułu bazy wiedzy czy cennika pokazywał ten sam tytuł i opis
z ``index.html``.

Moduł podmienia znaczniki w serwowanym ``index.html`` dla adresów publicznych: stałych
(strona produktu, cennik, kontakt) i treści portalu (wpis bloga, artykuł, dokumentacja),
dla których dane biorą się z bazy. Ekrany za logowaniem zostają z „noindex”.
"""

from __future__ import annotations

import html
import json
import re
from dataclasses import dataclass
from pathlib import Path

#: Znaczniki podmieniane w dokumencie. Kolejność bez znaczenia — każdy ma własne wyrażenie.
TYTUL = re.compile(r"<title>.*?</title>", re.I | re.S)
META_NAZWA = "name"
META_WLASCIWOSC = "property"


@dataclass(frozen=True, slots=True)
class Znaczniki:
    """Komplet znaczników jednej strony."""

    tytul: str
    opis: str
    sciezka: str
    obraz: str = "/og.png"
    indeksuj: bool = True
    #: Tytuł i opis podglądu społecznościowego, gdy różnią się od tytułu i opisu strony.
    spoleczny_tytul: str = ""
    spoleczny_opis: str = ""


#: Plik ze wspólnym źródłem tytułów i opisów stron stałych. Czyta go także przeglądarka
#: (``apps/nexus-web/src/seo.ts``, ``apps/nexus-web/src/portal/seo.ts``), więc robot bez JavaScriptu
#: i klient widzą ten sam tytuł i opis. W repozytorium plik leży w ``apps/nexus-web/src/data``, a w wersji
#: wydania źródła interfejsu są w ``zrodla/apps/nexus-web/src``;
#: ``apps/nexus-web/`` wersji ma tylko ``dist``.
from nexus.repo_layout import CODE_ROOT as _KORZEN  # noqa: E402

_WZGLEDNA_STRON_SEO = Path("apps", "nexus-web", "src", "data", "pages-seo.json")
KANDYDACI_STRON_SEO = (_KORZEN / _WZGLEDNA_STRON_SEO, _KORZEN / "zrodla" / _WZGLEDNA_STRON_SEO)


def plik_stron_seo(kandydaci: tuple[Path, ...] = KANDYDACI_STRON_SEO) -> Path:
    """Pierwszy istniejący plik z listy; brak wszystkich to błąd uruchomienia z pełną listą ścieżek."""
    for kandydat in kandydaci:
        if kandydat.is_file():
            return kandydat
    raise FileNotFoundError(
        "Brak pliku znaczników stron stałych (pages-seo.json); sprawdzone: "
        + ", ".join(str(kandydat) for kandydat in kandydaci)
    )


PLIK_STRON_SEO = plik_stron_seo()


def wczytaj_strony(plik: Path = PLIK_STRON_SEO) -> dict[str, Znaczniki]:
    """Znaczniki stron stałych z pliku JSON: ścieżka → tytuł, opis, podgląd, kanoniczny."""
    surowe = json.loads(plik.read_text(encoding="utf-8"))
    return {
        adres: Znaczniki(
            tytul=pozycja["tytul"],
            opis=pozycja["opis"],
            sciezka=pozycja.get("kanoniczny", adres),
            obraz=pozycja.get("obraz", "/og.png"),
            indeksuj=pozycja.get("indeksuj", True),
            spoleczny_tytul=pozycja.get("spoleczny_tytul", ""),
            spoleczny_opis=pozycja.get("spoleczny_opis", ""),
        )
        for adres, pozycja in surowe.items()
    }


#: Adresy publiczne o stałej treści: strona produktu (``/``, ``/start``) i strony portalu.
#: ``/start`` to ta sama strona produktu co korzeń — kanoniczny i og:url wskazują „/”.
#: Zgodność z tym, co ustawia przeglądarka, pilnuje jedno źródło (plik JSON) i ``test_znaczniki``.
STALE: dict[str, Znaczniki] = wczytaj_strony()

#: Strony portalu, które naprawdę istnieją. Indeksowane biorą się z mapy witryny
#: (``nexus.portal.kanaly.STRONY_STALE`` — jedno źródło dla mapy i dla tej kontroli),
#: a do nich dochodzą cztery zamknięte przed robotami: wyszukiwarka, konto, panel klienta
#: i panel administratora. Adres spoza tego zbioru nie jest stroną portalu, więc serwer
#: odpowiada 404 zamiast powłoki z kodem 200 („miękkie 404”).
#:
#: Nowa strona portalu musi trafić do ``STRONY_STALE`` — inaczej nie ma jej ani w mapie
#: witryny, ani we własnych znacznikach, a teraz także odpowie 404.
ZAMKNIETE_STRONY = frozenset({"/portal/szukaj", "/portal/konto", "/portal/panel", "/portal/admin"})


def _czlony(sciezka: str) -> list[str]:
    return [czesc for czesc in sciezka.strip("/").split("/") if czesc]


def strona_portalu(sciezka: str) -> bool:
    """Czy adres pod ``/portal`` może być stroną portalu (zgodnie z ``frontend/src/portal/routes.ts``).

    Prawda dla ``/portal``, strony stałej (``/portal/<nazwa>`` z mapy witryny albo jednej
    z czterech zamkniętych) i adresu pozycji treści (``/portal/<sekcja>/<adres>``, gdzie sekcja
    to ``blog``, ``wiedza``, ``dokumentacja`` albo ``s``). Fałsz dla nieznanej sekcji z dalszymi
    członami, dla czterech i więcej członów oraz dla samego ``/portal/s`` — klient pokazuje
    tam „nie znaleziono”, więc serwer ma odpowiedzieć 404, a nie 200 z powłoką. To, czy sama
    pozycja istnieje, rozstrzyga baza. Adres spoza portalu: prawda — nie nam o nim rozstrzygać
    (robi to ``trasa_aplikacji``).
    """
    from nexus.portal.kanaly import STRONY_STALE

    czesci = _czlony(sciezka)
    if not czesci or czesci[0] != "portal":
        return True
    adres = "/" + "/".join(czesci)
    if len(czesci) == 1:
        return True
    if len(czesci) == 2:
        return adres in ZAMKNIETE_STRONY or any(adres == stala for stala, _, _ in STRONY_STALE)
    if len(czesci) == 3:
        return sciezka_tresci(adres) is not None
    return False


#: Trasy aplikacji poza portalem — jedyne adresy z powłoką aplikacji i kodem 200. Każdy inny
#: adres (spoza portalu i spoza plików) dostaje 404 z powłoką i ``noindex``: klient rysuje wtedy
#: „Nie znaleziono strony”, a wyszukiwarka nie trzyma „miękkiego 404”. Ta sama lista trafia do
#: ``frontend/src/shell/route.ts`` (``wykonanie/g2/do-g1/w1.md``). ``<uuid>`` to 36 znaków
#: ``[0-9a-f-]``, ``<id>`` to ``[a-z0-9][a-z0-9-]{0,39}`` — jak w ``route.ts``.
TRASY_APLIKACJI = (
    "/",
    "/start",
    "/zaloguj",
    "/czat",
    "/c/<uuid>",
    "/m/<id>",
    "/share-target",
)
_TYPY_CZLONOW = {
    "<uuid>": r"[0-9a-f-]{36}",
    "<id>": r"[a-z0-9][a-z0-9-]{0,39}",
}


def _wzorzec_trasy(trasa: str) -> re.Pattern[str]:
    wzorzec = re.escape(trasa)
    for znak, wyrazenie in _TYPY_CZLONOW.items():
        wzorzec = wzorzec.replace(re.escape(znak), wyrazenie)
    return re.compile(wzorzec)


_WZORCE_TRAS = tuple(_wzorzec_trasy(trasa) for trasa in TRASY_APLIKACJI)


def trasa_aplikacji(sciezka: str) -> bool:
    """Czy ścieżka jest jedną z tras aplikacji z ``TRASY_APLIKACJI`` (ukośnik końcowy pomijany)."""
    adres = "/" + "/".join(_czlony(sciezka))
    return any(wzorzec.fullmatch(adres) for wzorzec in _WZORCE_TRAS)


def adres_znany(sciezka: str) -> bool:
    """Czy serwer ma odpowiedzieć powłoką z kodem 200 (trasa aplikacji albo strona portalu)."""
    czesci = _czlony(sciezka)
    if czesci and czesci[0] == "portal":
        return strona_portalu(sciezka)
    return trasa_aplikacji(sciezka)


def indeksowalna_trasa(sciezka: str) -> bool:
    """Czy adres nie ma dostać ``noindex``: strony stałe z jawnym pozwoleniem i pozycje treści.

    Trasy aplikacji za logowaniem (``/zaloguj``, ``/czat``, ``/c/…``, ``/m/…``, ``/share-target``)
    i zamknięte strony portalu nie trafiają do indeksu.
    """
    adres = "/" + "/".join(_czlony(sciezka))
    stala = STALE.get(adres)
    if stala is not None:
        return stala.indeksuj
    return sciezka_tresci(adres) is not None


#: Sekcje portalu z pozycjami treści: ``/portal/<sekcja>/<adres>`` → rodzaj treści w bazie.
SEKCJE_TRESCI: dict[str, str] = {
    "blog": "blog",
    "wiedza": "wiedza",
    "dokumentacja": "dokumentacja",
    "s": "strona",
}


def sciezka_tresci(sciezka: str) -> tuple[str, str] | None:
    """Rodzaj i adres pozycji treści portalu albo ``None``, gdy to nie ten adres."""
    czesci = [czesc for czesc in sciezka.strip("/").split("/") if czesc]
    if len(czesci) != 3 or czesci[0] != "portal":
        return None
    rodzaj = SEKCJE_TRESCI.get(czesci[1])
    if rodzaj is None or not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,119}", czesci[2]):
        return None
    return rodzaj, czesci[2]


#: Parametry adresu, przy których robot i gość dostają powłokę aplikacji zamiast prerenderu:
#: widok wskazany w adresie, udostępnienie, tekst z udostępnienia i adres powrotu.
PARAMETRY_POWLOKI = frozenset({"widok", "source", "share", "tekst", "next"})


def sciezka_prerenderu(katalog: Path, sciezka: str) -> Path | None:
    """Plik prerenderu adresu w ``katalog`` (``/`` → ``index.html``, ``/a/b`` → ``a/b/index.html``).

    Ta sama reguła co ``sciezkaPliku`` w ``frontend/scripts/prerender-lib.ts``. Zwraca ``None``,
    gdy pliku nie ma albo ścieżka wychodziłaby poza ``katalog`` (człony ``..``, dowiązania).
    """
    czlony = _czlony(sciezka)
    plik = (katalog.joinpath(*czlony) / "index.html").resolve()
    if not plik.is_relative_to(katalog.resolve()) or not plik.is_file():
        return None
    return plik


MARKA = "Danaco Nexus"


PROG_TYTULU_Z_NEXUS = 50
"""Tytuł z „Nexus” dłuższy niż ten próg nie dostaje marki (jak ``tytulZMarka`` w portal/seo.ts)."""


def z_marka(tytul: str) -> str:
    """Tytuł strony z marką po półpauzie — chyba że redakcja wpisała ją już w tytule SEO.

    Ta sama reguła działa w przeglądarce (``frontend/src/portal/seo.ts``), więc robot bez
    skryptów i przeglądarka widzą ten sam tytuł, bez podwójnego „– Danaco Nexus”.
    """
    tytul = tytul.strip()
    # Długi tytuł z nazwą produktu już ją niesie; dopisek przekroczyłby 60 znaków.
    if MARKA in tytul or ("Nexus" in tytul and len(tytul) > PROG_TYTULU_Z_NEXUS):
        return tytul
    return f"{tytul} – {MARKA}"


def skroc_opis(tekst: str, limit: int = 300) -> str:
    """Opis przycięty na granicy słowa z wielokropkiem (zamiast w połowie wyrazu)."""
    # Tylko zwykłe białe znaki: twarda spacja (po „w”, „z”, „i”) ma zostać, bo przeglądarka
    # ustawia opis z tą samą zajawką i robot bez skryptów ma widzieć dokładnie to samo.
    tekst = re.sub(r"[ \t\r\n]+", " ", tekst).strip()
    if len(tekst) <= limit:
        return tekst
    ucinek = tekst[: limit - 1]
    spacja = ucinek.rfind(" ")
    if spacja > limit // 2:
        ucinek = ucinek[:spacja]
    return ucinek.rstrip(" ,;:—–-") + "…"


def _meta(dokument: str, rodzaj: str, nazwa: str, wartosc: str) -> str:
    """Podmienia zawartość znacznika meta albo dokłada go przed ``</head>``."""
    wzorzec = re.compile(
        rf"""<meta\s+[^>]*{rodzaj}\s*=\s*["']{re.escape(nazwa)}["'][^>]*>""", re.I
    )
    nowy = f'<meta {rodzaj}="{nazwa}" content="{html.escape(wartosc, quote=True)}">'
    if wzorzec.search(dokument):
        return wzorzec.sub(lambda _: nowy, dokument, count=1)
    return dokument.replace("</head>", f"  {nowy}\n</head>", 1)


KANONICZNY = re.compile(r"""<link\s+[^>]*rel\s*=\s*["']canonical["'][^>]*>\s*""", re.I)


def bez_indeksu(dokument: str) -> str:
    """Dokument z ``noindex, nofollow`` i bez adresu kanonicznego (sprzeczny sygnał przy noindex)."""
    return KANONICZNY.sub("", _meta(dokument, META_NAZWA, "robots", "noindex, nofollow"))


def zastosuj(dokument: str, znaczniki: Znaczniki, adres_bazowy: str) -> str:
    """Zwraca ``index.html`` albo plik prerenderu z podmienionymi znacznikami strony.

    Znaczniki zastępują istniejące (tytuł, opis, kanoniczny, Open Graph): dokument po
    prerenderze ma już własne, więc po podmianie zostaje po jednym z każdego, a ponowne
    zastosowanie daje ten sam wynik.

    Strona wyłączona z indeksu (``indeksuj=False``) nie dostaje adresu kanonicznego —
    ``noindex`` razem z ``canonical`` to sprzeczne sygnały, a ten z ``index.html`` zostałby
    inaczej pod adresem, którego nikt nie ma indeksować.
    """
    baza = adres_bazowy.rstrip("/")
    pelny = f"{baza}{znaczniki.sciezka}" if baza else znaczniki.sciezka
    obraz = f"{baza}{znaczniki.obraz}" if baza else znaczniki.obraz
    tytul_spoleczny = znaczniki.spoleczny_tytul or znaczniki.tytul
    opis_spoleczny = znaczniki.spoleczny_opis or znaczniki.opis
    wynik = TYTUL.sub(lambda _: f"<title>{html.escape(znaczniki.tytul)}</title>", dokument, count=1)
    wynik = _meta(wynik, META_NAZWA, "description", znaczniki.opis)
    wynik = _meta(
        wynik,
        META_NAZWA,
        "robots",
        "index, follow, max-image-preview:large" if znaczniki.indeksuj else "noindex, nofollow",
    )
    wynik = _meta(wynik, META_WLASCIWOSC, "og:title", tytul_spoleczny)
    wynik = _meta(wynik, META_WLASCIWOSC, "og:description", opis_spoleczny)
    wynik = _meta(wynik, META_WLASCIWOSC, "og:url", pelny)
    wynik = _meta(wynik, META_WLASCIWOSC, "og:image", obraz)
    wynik = _meta(wynik, META_NAZWA, "twitter:title", tytul_spoleczny)
    wynik = _meta(wynik, META_NAZWA, "twitter:description", opis_spoleczny)
    wynik = _meta(wynik, META_NAZWA, "twitter:image", obraz)
    if not znaczniki.indeksuj:
        return KANONICZNY.sub("", wynik)
    nowy_kanoniczny = f'<link rel="canonical" href="{html.escape(pelny, quote=True)}">'
    if KANONICZNY.search(wynik):
        return KANONICZNY.sub(lambda _: nowy_kanoniczny, wynik, count=1)
    return wynik.replace("</head>", f"  {nowy_kanoniczny}\n</head>", 1)


__all__ = [
    "SEKCJE_TRESCI",
    "STALE",
    "TRASY_APLIKACJI",
    "Znaczniki",
    "adres_znany",
    "bez_indeksu",
    "PARAMETRY_POWLOKI",
    "indeksowalna_trasa",
    "sciezka_prerenderu",
    "sciezka_tresci",
    "skroc_opis",
    "strona_portalu",
    "trasa_aplikacji",
    "wczytaj_strony",
    "z_marka",
    "zastosuj",
]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
