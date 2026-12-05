# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_markers.py
# Responsibility:   Implements test_markers.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Znaczniki strony wstawiane po stronie serwera.

Robot Facebooka, LinkedIna czy Slacka nie uruchamia JavaScriptu — widzi wyłącznie HTML,
który przyszedł z serwera. Te testy pilnują, że adres publiczny dostaje własny tytuł, opis
i Open Graph, a adres za logowaniem zostaje z „noindex”.
"""

from __future__ import annotations

import asyncio
import json
import re
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from product_root import product_root

from nexus.api import markers as znaczniki
from nexus.api.app import create_app
from nexus.config import Settings
from nexus.db import Database
from nexus.portal import kanaly
from nexus.portal.materials import Material, zapisz

#: Korzeń repozytorium — test sięga po spis stron trzymany po stronie klienta.
KORZEN = product_root()

#: Kanoniczny adres strony produktu: host ``nexus.``, nie adres aplikacji z ``Settings.public_url``.
STRONA = "https://nexus.danaco-nexus.pl"

DOKUMENT = """<!doctype html><html lang="pl"><head>
<meta charset="utf-8">
<title>Danaco Nexus</title>
<meta name="description" content="Stary opis">
<meta property="og:title" content="Stary tytuł">
</head><body><div id="root"></div></body></html>"""


def test_podmienia_tytul_opis_i_open_graph() -> None:
    wynik = znaczniki.zastosuj(DOKUMENT, znaczniki.STALE["/portal/cennik"], "https://danaco-nexus.pl")

    assert "<title>Cennik Danaco Nexus – plany platformy Nexus</title>" in wynik
    assert "Stary opis" not in wynik
    assert "Stary tytuł" not in wynik
    assert 'property="og:url" content="https://danaco-nexus.pl/portal/cennik"' in wynik
    assert 'rel="canonical" href="https://danaco-nexus.pl/portal/cennik"' in wynik
    assert 'property="og:image" content="https://danaco-nexus.pl/og.png"' in wynik
    assert "index, follow" in wynik


def test_dokłada_brakujące_znaczniki_przed_zamknieciem_head() -> None:
    wynik = znaczniki.zastosuj(DOKUMENT, znaczniki.STALE["/start"], "")

    # Dokument nie miał og:url ani kanonicznego — mają dojść, a nie zniknąć.
    assert 'property="og:url"' in wynik
    assert 'rel="canonical"' in wynik
    assert wynik.count("</head>") == 1


def test_start_wskazuje_korzen_jako_kanoniczny() -> None:
    wynik = znaczniki.zastosuj(DOKUMENT, znaczniki.STALE["/start"], "https://danaco-nexus.pl")
    assert 'rel="canonical" href="https://danaco-nexus.pl/"' in wynik
    assert 'property="og:url" content="https://danaco-nexus.pl/"' in wynik


def test_marka_w_tytule_raz() -> None:
    assert znaczniki.z_marka("Pierwsze uruchomienie") == "Pierwsze uruchomienie – Danaco Nexus"
    tytul = "Skany faktur do arkusza: OCR po polsku – Danaco Nexus"
    assert znaczniki.z_marka(tytul) == tytul


def test_opis_zachowuje_twarde_spacje_jak_przegladarka() -> None:
    assert znaczniki.skroc_opis("PDF z\u00a0angielskiego  na\npolski") == "PDF z\u00a0angielskiego na polski"


def test_opis_ucinany_na_granicy_slowa() -> None:
    krotki = "Krótki opis."
    assert znaczniki.skroc_opis(krotki) == krotki
    dlugi = "słowo " * 80
    wynik = znaczniki.skroc_opis(dlugi, 100)
    assert len(wynik) <= 100 and wynik.endswith("słowo…")


def test_pozycja_z_noindex_nie_jest_indeksowana() -> None:
    pozycja = znaczniki.Znaczniki("Szkic", "Opis", "/portal/blog/szkic", indeksuj=False)
    wynik = znaczniki.zastosuj(DOKUMENT, pozycja, "https://danaco-nexus.pl")
    assert "noindex, nofollow" in wynik
    assert "index, follow" not in wynik


def test_cudzyslowy_w_tytule_nie_rozbijaja_dokumentu() -> None:
    pozycja = znaczniki.Znaczniki('Tytuł z "cudzysłowem" i <tagiem>', "Opis & znak", "/portal")
    wynik = znaczniki.zastosuj(DOKUMENT, pozycja, "")
    assert "&quot;cudzysłowem&quot;" in wynik or "&#34;cudzysłowem&#34;" in wynik
    assert "<tagiem>" not in wynik


def test_rozpoznaje_adresy_tresci_portalu() -> None:
    assert znaczniki.sciezka_tresci("/portal/blog/jak-zaczac") == ("blog", "jak-zaczac")
    assert znaczniki.sciezka_tresci("/portal/wiedza/ocr-po-polsku") == ("wiedza", "ocr-po-polsku")
    assert znaczniki.sciezka_tresci("/portal/s/o-nas") == ("strona", "o-nas")
    # Listy, adresy aplikacji i próby wyjścia poza wzorzec nie są pozycjami treści.
    assert znaczniki.sciezka_tresci("/portal/blog") is None
    assert znaczniki.sciezka_tresci("/m/pliki") is None
    assert znaczniki.sciezka_tresci("/portal/blog/../../etc") is None
    assert znaczniki.sciezka_tresci("/portal/blog/WIELKIE") is None


def test_kazda_strona_portalu_z_klienta_jest_znana_serwerowi() -> None:
    """Serwer odsyła 404 na adres spoza swojej listy — lista musi obejmować wszystkie strony.

    Klient trzyma spis stron portalu w typie ``PortalStrona`` (``frontend/src/portal/routes.ts``),
    serwer w ``kanaly.STRONY_STALE`` plus ``ZAMKNIETE_STRONY``. Gdy powstanie nowa strona
    i trafi tylko do klienta, ten test padnie — inaczej padłaby dopiero strona u gościa.
    """
    zrodlo = (KORZEN / "frontend" / "src" / "portal" / "routes.ts").read_text(encoding="utf-8")
    blok = zrodlo.split("export type PortalStrona =", 1)[1].split(";", 1)[0]
    nazwy = set(re.findall(r'"([a-z]+)"', blok))
    # „glowna” to ``/portal``, „strona” to ``/portal/s/<adres>`` (pozycja treści),
    # „nieznana” nie jest adresem — reszta ma postać ``/portal/<nazwa>``.
    for nazwa in sorted(nazwy - {"glowna", "strona", "nieznana"}):
        assert znaczniki.strona_portalu(f"/portal/{nazwa}"), nazwa
    assert not znaczniki.strona_portalu("/portal/takiej-strony-nie-ma")


#: Adresy, których kanoniczny wskazuje inną stronę: ta sama treść pod dwoma adresami.
KANONICZNE_INNE = {"/start": "/"}


def test_wykaz_stalych_adresow_ma_komplet_pol() -> None:
    for adres, pozycja in znaczniki.STALE.items():
        assert adres.startswith("/"), adres
        assert pozycja.sciezka == KANONICZNE_INNE.get(adres, adres), adres
        assert len(pozycja.tytul) > 10, adres
        assert len(pozycja.opis) > 40, adres


#: Liczebniki, którymi znaczniki opisują wielkość wykazu — do dwunastu, bo dalej nikt
#: nie pisze liczby słownie w tytule strony.
LICZEBNIKI = {
    "jeden": 1, "dwa": 2, "trzy": 3, "cztery": 4, "pięć": 5, "sześć": 6,
    "siedem": 7, "osiem": 8, "dziewięć": 9, "dziesięć": 10, "jedenaście": 11, "dwanaście": 12,
}


def _ile_pozycji(sciezka: Path, stala: str) -> int:
    """Liczy pozycje listy w pliku TypeScriptu po nawiasach klamrowych pierwszego poziomu."""
    tekst = sciezka.read_text(encoding="utf-8")
    # Szukamy nawiasu otwierającego listę, a nie pierwszego „[” po nazwie — to drugie
    # trafiało w adnotację typu (`const OFERTA: PozycjaOferty[] = [`) i liczyło zero pozycji.
    poczatek = tekst.index("= [", tekst.index(stala)) + 2
    poziom, ile, wewnatrz = 0, 0, False
    for znak in tekst[poczatek:]:
        if znak == "[" and not wewnatrz:
            wewnatrz = True
            continue
        if znak == "{":
            if poziom == 0:
                ile += 1
            poziom += 1
        elif znak == "}":
            poziom -= 1
        elif znak == "]" and poziom == 0:
            break
    return ile


def test_znaczniki_nie_obiecuja_innej_liczby_niz_jest_na_stronie() -> None:
    """Tytuł z serwera mówi „osiem rodzajów pracy” — na stronie ma ich być osiem.

    Znaczniki serwerowe są osobną kopią opisu strony: komponent może urosnąć o pozycję,
    a tytuł zostanie z poprzednią liczbą. Nic się wtedy nie psuje — po prostu wynik
    wyszukiwarki i podgląd odsyłacza obiecują co innego, niż klient zobaczy po kliknięciu.
    Ta pomyłka zdarzyła się już raz: oferta urosła z pięciu pozycji do ośmiu, a tytuł został.
    """
    strony = {
        "/portal/oferta": (KORZEN / "frontend" / "src" / "portal" / "content.ts", "OFERTA"),
        "/portal/zastosowania": (KORZEN / "frontend" / "src" / "data" / "uses.ts", "ZASTOSOWANIA"),
    }
    for adres, (sciezka, stala) in strony.items():
        ile = _ile_pozycji(sciezka, f"const {stala}")
        assert ile > 0, f"{stala}: nie odczytano pozycji — zmienił się kształt pliku"
        znacznik = znaczniki.STALE[adres]
        for tekst in (znacznik.tytul, znacznik.opis):
            for slowo, liczba in LICZEBNIKI.items():
                if re.search(rf"\b{slowo}\b", tekst, re.I):
                    assert liczba == ile, (
                        f"{adres}: znacznik mówi „{slowo}”, a {stala} ma {ile} pozycji — "
                        f"popraw backend/nexus/api/markers.py"
                    )


# --- jedno źródło tytułów i opisów -----------------------------------------------------

PLIK_JSON = KORZEN / "frontend" / "src" / "data" / "pages-seo.json"


def test_stale_pochodza_z_pliku_json_wspolnego_z_przegladarka() -> None:
    """Serwer i klient czytają jeden plik: tytuł i opis surowy = po wykonaniu skryptów."""
    surowe = json.loads(PLIK_JSON.read_text(encoding="utf-8"))
    assert set(znaczniki.STALE) == set(surowe)
    for adres, wpis in surowe.items():
        stale = znaczniki.STALE[adres]
        assert stale.tytul == wpis["tytul"], adres
        assert stale.opis == wpis["opis"], adres
        assert stale.sciezka == wpis.get("kanoniczny", adres), adres
        assert stale.indeksuj == wpis.get("indeksuj", True), adres
        assert stale.spoleczny_tytul == wpis.get("spoleczny_tytul", ""), adres


def test_plik_json_znaleziony_takze_w_ukladzie_wersji_wydania(tmp_path: Path) -> None:
    """Wersja wydania ma źródła interfejsu w ``zrodla/frontend/src``, a ``frontend/`` tylko z ``dist``.

    Bez drugiego kandydata import modułu kończył się ``FileNotFoundError`` i usługa nie wstawała.
    """
    wersja = tmp_path / "wersja"
    (wersja / "frontend" / "dist").mkdir(parents=True)
    w_zrodlach = wersja / "zrodla" / "frontend" / "src" / "data" / "pages-seo.json"
    w_zrodlach.parent.mkdir(parents=True)
    w_zrodlach.write_text(PLIK_JSON.read_text(encoding="utf-8"), encoding="utf-8")
    kandydaci = (wersja / "frontend" / "src" / "data" / "pages-seo.json", w_zrodlach)
    assert znaczniki.plik_stron_seo(kandydaci) == w_zrodlach
    assert set(znaczniki.wczytaj_strony(w_zrodlach)) == set(znaczniki.STALE)
    with pytest.raises(FileNotFoundError, match="pages-seo.json"):
        znaczniki.plik_stron_seo(kandydaci[:1])


def test_kandydaci_pliku_json_obejmuja_repozytorium_i_wersje_wydania() -> None:
    korzen = product_root()
    assert znaczniki.KANDYDACI_STRON_SEO == (
        korzen / "apps" / "nexus-web" / "src" / "data" / "pages-seo.json",
        korzen / "zrodla" / "apps" / "nexus-web" / "src" / "data" / "pages-seo.json",
    )


def test_plik_json_obejmuje_strone_produktu_i_wszystkie_strony_stale() -> None:
    """Komplet: „/”, „/start” i strony portalu z mapy witryny; dokumenty prawne i kontakt są w Home."""
    z_mapy = {adres for adres, _, _ in kanaly.STRONY_STALE}
    assert len(z_mapy) == 10
    assert set(znaczniki.STALE) == z_mapy | {"/start"}


def test_wpis_korzenia_ma_kanoniczny_i_podglad_spoleczny() -> None:
    dokument = _index_html()
    wynik = znaczniki.zastosuj(dokument, znaczniki.STALE["/"], "https://danaco-nexus.pl")
    assert 'rel="canonical" href="https://danaco-nexus.pl/"' in wynik
    assert 'property="og:url" content="https://danaco-nexus.pl/"' in wynik
    stale = znaczniki.STALE["/"]
    assert f"<title>{stale.tytul}</title>" in wynik
    assert stale.spoleczny_tytul and f'property="og:title" content="{stale.spoleczny_tytul}"' in wynik


def test_strona_produktu_w_index_html_ma_ten_sam_tytul_i_opis_co_wpis_korzenia() -> None:
    """Surowy „/” to ``index.html`` przepuszczony przez wpis — nie może się od niego różnić."""
    dokument = _index_html()
    wpis = znaczniki.STALE["/"]
    assert re.search(r"<title>(.*?)</title>", dokument, re.S).group(1) == wpis.tytul  # type: ignore[union-attr]
    assert re.search(r'<meta\s+name="description"\s+content="([^"]*)"', dokument, re.S).group(1) == wpis.opis  # type: ignore[union-attr]


def _index_html() -> str:
    return (KORZEN / "frontend" / "index.html").read_text(encoding="utf-8")


# --- noindex bez canonical ------------------------------------------------------------


def test_strona_poza_indeksem_nie_ma_adresu_kanonicznego() -> None:
    """``noindex`` razem z ``canonical`` to sprzeczne sygnały — kanoniczny znika, także ten z dokumentu."""
    z_kanonicznym = DOKUMENT.replace("</head>", '<link rel="canonical" href="https://danaco-nexus.pl/"></head>')
    pozycja = znaczniki.Znaczniki("Szkic", "Opis", "/portal/blog/szkic", indeksuj=False)
    wynik = znaczniki.zastosuj(z_kanonicznym, pozycja, "https://danaco-nexus.pl")
    assert 'content="noindex, nofollow"' in wynik
    assert "canonical" not in wynik
    # Podgląd odsyłacza dalej wskazuje ten adres: to og:url, nie sygnał dla indeksu.
    assert 'property="og:url" content="https://danaco-nexus.pl/portal/blog/szkic"' in wynik


def test_bez_indeksu_zdejmuje_kanoniczny_i_ustawia_noindex() -> None:
    z_kanonicznym = (
        '<html><head><meta name="robots" content="index, follow">'
        '<link rel="canonical" href="/x"></head></html>'
    )
    wynik = znaczniki.bez_indeksu(z_kanonicznym)
    assert "noindex, nofollow" in wynik and "canonical" not in wynik


# --- biała lista tras i miękkie 404 -----------------------------------------------------

UUID = "0b5f0c1a-2d3e-4f50-8a6b-7c8d9e0f1a2b"

#: Wiersz: adres, oczekiwany status, adres przekierowania (dla 301). Ta sama tabela trafia do
#: ``route.test.ts`` po stronie aplikacji (``wykonanie/g2/do-g1/w1.md``). Adresy „/m/<id>” i
#: „/c/<uuid>” są zgodne z kontraktem, więc serwer odpowiada 200 — to klient rysuje „Nie znaleziono strony”
#: dla modułu albo rozmowy, których nie ma.
TABELA_ADRESOW: list[tuple[str, int, str | None]] = [
    # trasy aplikacji z białej listy
    ("/", 200, None),
    ("/start", 200, None),
    ("/zaloguj", 200, None),
    ("/czat", 200, None),
    (f"/c/{UUID}", 200, None),
    ("/c/00000000-0000-0000-0000-000000000000", 200, None),
    ("/m/kod", 200, None),
    ("/m/nie-ma-modulu", 200, None),
    ("/share-target", 200, None),
    # portal: strony stałe, zamknięte przed robotami i pozycja treści
    ("/portal", 200, None),
    ("/portal/cennik", 200, None),
    ("/portal/blog", 200, None),
    ("/portal/szukaj", 200, None),
    ("/portal/konto", 200, None),
    ("/portal/panel", 200, None),
    ("/portal/admin", 200, None),
    ("/portal/blog/pierwszy-wpis", 200, None),
    # nie istnieje: nieznany adres, zbyt głęboki, nieznana sekcja, brak pozycji
    ("/nie-ma-takiej-strony", 404, None),
    ("/nie-ma/glebiej/sciezka", 404, None),
    ("/404", 404, None),
    ("/czat/glebiej", 404, None),
    ("/zaloguj/x", 404, None),
    ("/start/x", 404, None),
    ("/m/a/b", 404, None),
    ("/c/nie-uuid", 404, None),
    ("/portal/nie-ma", 404, None),
    ("/portal/grupa", 404, None),
    ("/portal/cennik/nie-ma", 404, None),
    ("/portal/s", 404, None),
    ("/portal/blog/nie-ma-takiego-wpisu", 404, None),
    ("/portal/blog/pierwszy-wpis/nadmiar", 404, None),
    ("/portal/wiedza/nie-ma-takiego-artykulu", 404, None),
    ("/portal/dokumentacja/nie-ma-takiej-strony", 404, None),
    ("/portal/s/nie-ma-takiej-strony", 404, None),
    ("/portal/a/b/c/d", 404, None),
    # wejście bez konta i dokumenty platformy przeniesione do Nexus Home
    ("/wyprobuj", 301, "/api/auth/home/create-account"),
    ("/portal/regulamin", 301, "https://danaco-nexus.pl/terms"),
    ("/portal/prywatnosc", 301, "https://danaco-nexus.pl/privacy"),
    ("/portal/cookies", 301, "https://danaco-nexus.pl/cookies"),
    ("/portal/kontakt", 301, "https://danaco-nexus.pl/contact"),
    # jeden adres na stronę: małe litery, bez ukośnika końcowego, „/index.html” to „/”
    ("/Portal/Cennik", 301, "/portal/cennik"),
    ("/PORTAL", 301, "/portal"),
    ("/portal/blog/Pierwszy-Wpis", 301, "/portal/blog/pierwszy-wpis"),
    ("/portal/", 301, "/portal"),
    ("/portal/cennik/", 301, "/portal/cennik"),
    ("/portal/Blog/pierwszy-wpis/", 301, "/portal/blog/pierwszy-wpis"),
    ("/start/", 301, "/start"),
    ("/Start", 301, "/start"),
    ("/index.html", 301, "/"),
    ("/portal/s/autor", 301, "/portal/s/o-danaco-nexus"),
    ("/portal/s/Autor/", 301, "/portal/s/o-danaco-nexus"),
    ("/Portal/Cennik?utm_source=test", 301, "/portal/cennik?utm_source=test"),
    ("/index.html?source=pwa", 301, "/?source=pwa"),
    ("/portal/cennik/?ref=a&b=c", 301, "/portal/cennik?ref=a&b=c"),
]


@pytest.fixture
def ustawienia(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Settings:
    monkeypatch.delenv("DANACO_NEXUS_1_PORTAL_PUBLIC_URL", raising=False)
    (tmp_path / "static").mkdir()
    (tmp_path / "static" / "index.html").write_text(_index_html(), encoding="utf-8")
    return Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="https://danaco-nexus.pl",
        chmura_public_url="",
        redis_url="",
        voice_warm_up=False,
        voice_stt_model_dir=tmp_path / "brak-modelu",
        voice_tts_dir=tmp_path / "brak-glosow",
        voice_google_key_file=tmp_path / "brak-klucza-google",
        qdrant_url="http://127.0.0.1:1",
    )


def _wczytaj(ustawienia: Settings, materialy: list[Material]) -> None:
    async def zapis() -> None:
        baza = Database(ustawienia.database_url)
        await baza.create_schema()
        await zapisz(baza, materialy, opublikuj=True)
        await baza.close()

    asyncio.run(zapis())


@pytest.fixture
def klient(ustawienia: Settings) -> Iterator[TestClient]:
    _wczytaj(
        ustawienia,
        [Material(rodzaj="blog", slug="pierwszy-wpis", tytul="Pierwszy wpis", tresc_md="Treść.", pozycja=1)],
    )
    with TestClient(create_app(ustawienia), follow_redirects=False) as k:
        yield k


@pytest.mark.parametrize(("adres", "status", "cel"), TABELA_ADRESOW, ids=[w[0] for w in TABELA_ADRESOW])
def test_tabela_adresow_status_i_przekierowanie(
    klient: TestClient, adres: str, status: int, cel: str | None
) -> None:
    odpowiedz = klient.get(adres)
    assert odpowiedz.status_code == status, adres
    if cel is not None:
        assert odpowiedz.headers["location"] == cel
    # HEAD odpowiada tak samo jak GET (sprawdzarki odsyłaczy, roboty).
    assert klient.head(adres).status_code == status


@pytest.mark.parametrize(
    ("adres", "naglowki"),
    [
        ("/index.html?__WB_REVISION__=abc", {}),
        ("/index.html", {"Sec-Fetch-Mode": "cors"}),
        ("/index.html", {"Sec-Fetch-Mode": "same-origin"}),
    ],
)
def test_index_html_dla_service_workera_to_surowa_powloka(
    klient: TestClient, ustawienia: Settings, adres: str, naglowki: dict[str, str]
) -> None:
    odpowiedz = klient.get(adres, headers=naglowki)
    assert odpowiedz.status_code == 200
    assert odpowiedz.text == (ustawienia.static_dir / "index.html").read_text(encoding="utf-8")
    assert odpowiedz.headers["cache-control"] == "no-cache"
    assert odpowiedz.headers["x-robots-tag"] == "noindex"


def test_index_html_przy_nawigacji_nadal_przekierowuje(klient: TestClient) -> None:
    odpowiedz = klient.get("/index.html", headers={"Sec-Fetch-Mode": "navigate"})
    assert odpowiedz.status_code == 301 and odpowiedz.headers["location"] == "/"


def test_biala_lista_tras_aplikacji_ma_dokladnie_siedem_wzorcow() -> None:
    assert znaczniki.TRASY_APLIKACJI == (
        "/", "/start", "/zaloguj", "/czat", "/c/<uuid>", "/m/<id>", "/share-target",
    )


@pytest.mark.parametrize(
    ("sciezka", "oczekiwane"),
    [
        ("/portal", True),
        ("/portal/", True),
        ("/portal/cennik", True),
        ("/portal/szukaj", True),
        ("/portal/s/autor", True),
        ("/portal/blog/jakis-wpis", True),
        ("/portal/nie-ma", False),
        ("/portal/s", False),
        ("/portal/cennik/nie-ma", False),
        ("/portal/nieznana/wpis", False),
        ("/portal/blog/Wielkie", False),
        ("/portal/blog/wpis/nadmiar", False),
        ("/portal/a/b/c/d", False),
        ("/nie-ma", True),  # nie ta postać — o adresie spoza portalu rozstrzyga ``trasa_aplikacji``
    ],
)
def test_strona_portalu_odrzuca_nieznane_sekcje_i_zbyt_dlugie_adresy(sciezka: str, oczekiwane: bool) -> None:
    assert znaczniki.strona_portalu(sciezka) is oczekiwane


@pytest.mark.parametrize(
    ("sciezka", "oczekiwane"),
    [
        ("/", True),
        ("/start", True),
        ("/wyprobuj", False),
        ("/zaloguj", True),
        ("/czat", True),
        ("/czat/", True),
        (f"/c/{UUID}", True),
        ("/m/kod", True),
        ("/m/deep-research", True),
        ("/share-target", True),
        ("/c/za-krotki", False),
        ("/m/Wielkie", False),
        ("/m/-zly", False),
        ("/m/a/b", False),
        ("/chat", False),
        ("/nie-ma", False),
        ("/portal", False),
    ],
)
def test_trasa_aplikacji_zgodna_z_route_ts(sciezka: str, oczekiwane: bool) -> None:
    assert znaczniki.trasa_aplikacji(sciezka) is oczekiwane


def test_adres_znany_laczy_aplikacje_i_portal() -> None:
    assert znaczniki.adres_znany("/portal/cennik")
    assert znaczniki.adres_znany("/czat")
    assert not znaczniki.adres_znany("/portal/nie-ma")
    assert not znaczniki.adres_znany("/nie-ma")


def test_powloka_404_ma_noindex_i_naglowek_robots(klient: TestClient) -> None:
    odpowiedz = klient.get("/nie-ma-takiej-strony")
    assert odpowiedz.status_code == 404
    assert 'name="robots" content="noindex, nofollow"' in odpowiedz.text
    assert "canonical" not in odpowiedz.text
    assert odpowiedz.headers["x-robots-tag"] == "noindex"
    assert '<div id="root">' in odpowiedz.text  # powłoka aplikacji: klient dorysuje „Nie znaleziono strony”


def test_adresy_za_logowaniem_dostaja_naglowek_noindex(klient: TestClient) -> None:
    za_logowaniem = ("/zaloguj", "/czat", f"/c/{UUID}", "/m/kod", "/share-target")
    for adres in (*za_logowaniem, "/portal/szukaj", "/portal/konto", "/portal/panel"):
        assert klient.get(adres).headers.get("x-robots-tag") == "noindex", adres
    for adres in ("/", "/start", "/portal", "/portal/cennik", "/portal/blog/pierwszy-wpis"):
        assert "x-robots-tag" not in klient.get(adres).headers, adres


def test_wyprobuj_odsyla_do_zakladania_konta_w_home(klient: TestClient) -> None:
    odpowiedz = klient.get("/wyprobuj?utm_source=x")
    assert odpowiedz.status_code == 301
    assert odpowiedz.headers["location"] == "/api/auth/home/create-account?utm_source=x"


def test_strona_stala_i_tresc_zachowuja_znaczniki_z_serwera(klient: TestClient) -> None:
    korzen = klient.get("/").text
    assert '<title>Danaco Nexus – osobisty asystent AI w chmurze</title>' in korzen
    assert f'rel="canonical" href="{STRONA}/"' in korzen
    wpis = klient.get("/portal/blog/pierwszy-wpis").text
    assert "<title>Pierwszy wpis – Danaco Nexus</title>" in wpis
    assert f'rel="canonical" href="{STRONA}/portal/blog/pierwszy-wpis"' in wpis


def test_host_aplikacji_ma_noindex_w_meta_i_bez_kanonicznego(klient: TestClient) -> None:
    for adres in ("/portal/cennik", "/", "/zaloguj"):
        odpowiedz = klient.get(adres, headers={"host": "app.danaco-nexus.pl"})
        assert 'name="robots" content="noindex, nofollow"' in odpowiedz.text, adres
        assert "canonical" not in odpowiedz.text, adres
        assert odpowiedz.headers["x-robots-tag"] == "noindex", adres
    # Domena główna zostaje przy indeksowaniu.
    assert "index, follow" in klient.get("/portal/cennik").text


# --- HEAD dla kanałów i data zmiany kanału Atom -------------------------------


@pytest.mark.parametrize("adres", ["/robots.txt", "/sitemap.xml", "/portal/atom.xml", "/portal/rss.xml"])
def test_head_dla_robots_mapy_i_kanalow_daje_200_bez_tresci(klient: TestClient, adres: str) -> None:
    pobranie = klient.get(adres)
    naglowek = klient.head(adres)
    assert naglowek.status_code == pobranie.status_code == 200
    assert naglowek.content == b""
    assert naglowek.headers["content-type"] == pobranie.headers["content-type"]


def _pozycja(**pola: object) -> object:
    domyslne = {
        "title": "Wpis", "slug": "wpis", "kind": "blog", "excerpt": "Zajawka", "author": "",
        "tags": [], "seo": {}, "published_at": None, "updated_at": None,
    }
    return type("Pozycja", (), {**domyslne, **pola})()


def test_atom_updated_to_najnowsza_zmiana_a_nie_najnowsza_publikacja() -> None:
    from datetime import datetime

    pozycje = [
        _pozycja(slug="a", published_at=datetime(2026, 9, 1), updated_at=datetime(2026, 9, 25, 12, 0)),
        _pozycja(slug="b", published_at=datetime(2026, 9, 20), updated_at=datetime(2026, 9, 20)),
    ]
    wynik = kanaly.atom("https://danaco-nexus.pl", pozycje)  # type: ignore[arg-type]
    assert wynik.split("<updated>")[1].startswith("2026-09-25T12:00:00")


def test_dlugi_tytul_z_nexusem_bez_dopisku_marki() -> None:
    # Ta sama reguła co tytulZMarka w frontend/src/portal/seo.ts: robot i przeglądarka widzą jeden tytuł.
    dlugi = "Jak Nexus zamienia stos skanów faktur w arkusz kalkulacyjny"
    assert len(dlugi) > znaczniki.PROG_TYTULU_Z_NEXUS
    assert znaczniki.z_marka(dlugi) == dlugi
    assert znaczniki.z_marka("Nexus w pracy") == "Nexus w pracy – Danaco Nexus"


# --- prerender podawany przez serwer ------------------------------------------------------

ORGANIZACJA = (
    '<script type="application/ld+json">{"@context":"https://schema.org","@graph":'
    '[{"@type":"Organization","@id":"https://danaco-nexus.pl/#organizacja","name":"Danaco"}]}</script>'
)


def _prerender(tresc: str, *, tytul: str = "Tytuł z budowy") -> str:
    """Dokument tak, jak składa go ``frontend/scripts/prerender.ts``: wypełniony ``#root`` i własna głowa."""
    return (
        '<!doctype html><html lang="pl" data-prerender="1"><head><meta charset="utf-8">'
        f"<title>{tytul}</title>"
        '<meta name="description" content="Opis z budowy" />'
        '<link rel="canonical" href="https://przyklad.pl/z-budowy" data-portal-seo="1" />'
        f"{ORGANIZACJA}"
        '<script type="application/ld+json" data-portal-seo="1">{"@type":"WebPage"}</script>'
        f'</head><body><div id="root"><h1>{tresc}</h1><p>Treść z prerenderu.</p></div></body></html>'
    )


def _zapisz_prerender(katalog: Path, adres: str, dokument: str) -> Path:
    plik = katalog.joinpath(*[c for c in adres.split("/") if c]) / "index.html"
    plik.parent.mkdir(parents=True, exist_ok=True)
    plik.write_text(dokument, encoding="utf-8")
    return plik


def _tylko_jeden(dokument: str) -> None:
    assert dokument.count("<title>") == 1
    assert len(re.findall(r'<link\s[^>]*rel="canonical"', dokument)) == 1
    assert len(re.findall(r'<meta\s[^>]*name="description"', dokument)) == 1
    assert dokument.count('"@type":"Organization"') == 1


def test_prerender_podaje_tresc_z_root_i_po_jednym_znaczniku(
    klient: TestClient, ustawienia: Settings
) -> None:
    _zapisz_prerender(ustawienia.static_dir / "prerender", "/portal/cennik", _prerender("Cennik"))

    odpowiedz = klient.get("/portal/cennik")

    assert odpowiedz.status_code == 200
    assert "<h1>Cennik</h1>" in odpowiedz.text and "Treść z prerenderu." in odpowiedz.text
    assert re.search(r"<title>Cennik Danaco Nexus – plany platformy Nexus</title>", odpowiedz.text)
    assert f'rel="canonical" href="{STRONA}/portal/cennik"' in odpowiedz.text
    assert "Tytuł z budowy" not in odpowiedz.text and "z-budowy" not in odpowiedz.text
    _tylko_jeden(odpowiedz.text)
    assert odpowiedz.headers["cache-control"] == "no-cache"
    assert "x-robots-tag" not in odpowiedz.headers


def test_prerender_strony_glownej_i_wpisu_z_bazy(klient: TestClient, ustawienia: Settings) -> None:
    katalog = ustawienia.static_dir / "prerender"
    _zapisz_prerender(katalog, "/", _prerender("Strona produktu"))
    _zapisz_prerender(katalog, "/portal/blog/pierwszy-wpis", _prerender("Pierwszy wpis"))

    glowna = klient.get("/").text
    wpis = klient.get("/portal/blog/pierwszy-wpis").text

    assert "<h1>Strona produktu</h1>" in glowna and "<h1>Pierwszy wpis</h1>" in wpis
    assert re.search(r"<title>Pierwszy wpis – Danaco Nexus</title>", wpis)
    assert f'rel="canonical" href="{STRONA}/portal/blog/pierwszy-wpis"' in wpis
    _tylko_jeden(glowna)
    _tylko_jeden(wpis)


def test_podmiana_znacznikow_jest_idempotentna() -> None:
    raz = znaczniki.zastosuj(_prerender("A"), znaczniki.STALE["/portal/cennik"], "https://danaco-nexus.pl")
    dwa = znaczniki.zastosuj(raz, znaczniki.STALE["/portal/cennik"], "https://danaco-nexus.pl")
    assert raz == dwa


def test_bez_pliku_prerenderu_powloka_jak_dotad(klient: TestClient, ustawienia: Settings) -> None:
    odpowiedz = klient.get("/portal/cennik")
    assert odpowiedz.status_code == 200
    assert '<div id="root"></div>' in odpowiedz.text
    assert re.search(r"<title>Cennik Danaco Nexus – plany platformy Nexus</title>", odpowiedz.text)


@pytest.mark.parametrize("zapytanie", ["widok=chmura", "source=pwa", "share=1", "tekst=abc", "next=%2Fczat"])
def test_parametry_powloki_omijaja_prerender(
    klient: TestClient, ustawienia: Settings, zapytanie: str
) -> None:
    _zapisz_prerender(ustawienia.static_dir / "prerender", "/portal/cennik", _prerender("Cennik"))
    odpowiedz = klient.get(f"/portal/cennik?{zapytanie}")
    assert odpowiedz.status_code == 200
    assert '<div id="root"></div>' in odpowiedz.text
    assert "Treść z prerenderu." not in odpowiedz.text


def test_host_aplikacji_nie_dostaje_prerenderu_i_ma_noindex(
    klient: TestClient, ustawienia: Settings
) -> None:
    _zapisz_prerender(ustawienia.static_dir / "prerender", "/portal/cennik", _prerender("Cennik"))
    odpowiedz = klient.get("/portal/cennik", headers={"host": "app.danaco-nexus.pl"})
    assert '<div id="root"></div>' in odpowiedz.text
    assert odpowiedz.headers["x-robots-tag"] == "noindex"
    assert 'name="robots" content="noindex, nofollow"' in odpowiedz.text


def test_adres_spoza_bialej_listy_ma_404_mimo_pliku_prerenderu(
    klient: TestClient, ustawienia: Settings
) -> None:
    katalog = ustawienia.static_dir / "prerender"
    _zapisz_prerender(katalog, "/nie-ma-takiej-trasy", _prerender("Obca"))
    _zapisz_prerender(katalog, "/portal/blog/nie-ma-takiego-wpisu", _prerender("Wycofany"))
    for adres in ("/nie-ma-takiej-trasy", "/portal/blog/nie-ma-takiego-wpisu"):
        odpowiedz = klient.get(adres)
        assert odpowiedz.status_code == 404, adres
        assert "Treść z prerenderu." not in odpowiedz.text, adres
        assert odpowiedz.headers["x-robots-tag"] == "noindex"


def test_strona_za_logowaniem_z_prerenderem_zostaje_z_noindex(
    klient: TestClient, ustawienia: Settings
) -> None:
    _zapisz_prerender(ustawienia.static_dir / "prerender", "/zaloguj", _prerender("Logowanie"))
    odpowiedz = klient.get("/zaloguj")
    assert "Treść z prerenderu." not in odpowiedz.text
    assert odpowiedz.headers["x-robots-tag"] == "noindex"


def test_sciezka_prerenderu_nie_wychodzi_poza_katalog(tmp_path: Path) -> None:
    katalog = tmp_path / "prerender"
    _zapisz_prerender(katalog, "/portal/cennik", _prerender("Cennik"))
    (tmp_path / "index.html").write_text("poza katalogiem", encoding="utf-8")
    (tmp_path / "portal" / "tajne").mkdir(parents=True)
    (tmp_path / "portal" / "tajne" / "index.html").write_text("tajne", encoding="utf-8")

    oczekiwany = (katalog / "portal" / "cennik" / "index.html").resolve()
    assert znaczniki.sciezka_prerenderu(katalog, "/portal/cennik") == oczekiwany
    assert znaczniki.sciezka_prerenderu(katalog, "/portal/cennik/") is not None
    assert znaczniki.sciezka_prerenderu(katalog, "/portal/nie-ma") is None
    assert znaczniki.sciezka_prerenderu(katalog, "/..") is None
    assert znaczniki.sciezka_prerenderu(katalog, "/../portal/tajne") is None
    assert znaczniki.sciezka_prerenderu(katalog, "/portal/../../portal/tajne") is None


def test_zapytanie_z_kropkami_w_adresie_nie_wyprowadza_z_katalogu(
    klient: TestClient, ustawienia: Settings
) -> None:
    (ustawienia.static_dir / "prerender").mkdir()
    (ustawienia.static_dir / "poza.html").write_text("<html>poza</html>", encoding="utf-8")
    for adres in ("/portal/../poza", "/%2e%2e/prerender/portal/cennik"):
        assert "Treść z prerenderu." not in klient.get(adres).text


def test_prerender_z_katalogu_danych_ma_pierwszenstwo_tylko_dla_biezacej_powloki(
    klient: TestClient, ustawienia: Settings
) -> None:
    from nexus.portal import prerender

    _zapisz_prerender(ustawienia.static_dir / "prerender", "/portal/cennik", _prerender("Z budowy"))
    dane = prerender.katalog_danych(ustawienia)
    _zapisz_prerender(dane, "/portal/cennik", _prerender("Po publikacji"))

    # Bez odcisku powłoki katalog danych jest pomijany (pochodzi z innego wydania).
    assert "<h1>Z budowy</h1>" in klient.get("/portal/cennik").text

    (dane / prerender.PLIK_ODCISKU).write_text(
        prerender.odcisk_powloki(ustawienia.static_dir) or "", encoding="utf-8"
    )
    assert "<h1>Po publikacji</h1>" in klient.get("/portal/cennik").text

    (dane / prerender.PLIK_ODCISKU).write_text("inny-odcisk\n", encoding="utf-8")
    assert "<h1>Z budowy</h1>" in klient.get("/portal/cennik").text

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
