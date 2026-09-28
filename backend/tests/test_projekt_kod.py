"""Ikony i zestaw stron: wyszukiwanie ikon, witryny z Web Kitu, szablony i uwagi o zasobach.

Kontrola kodu, audyt, zrzut i odchudzanie plików strony zniknęły 28 września 2026 razem
z gotowcami — agent robi to programami przez run_program z plikami strony w katalogu roboczym.

Sprawdzamy to, co decyduje o poprawności i bezpieczeństwie: obecność w rejestrze, odrzucanie
ścieżek i adresów spoza przestrzeni użytkownika, komunikat przy braku programu oraz złożenie
polecenia. Kontrole szybkie (typos, svgo, pa11y, ikony) uruchamiamy naprawdę — reszta idzie
przez podstawiony ``ToolContext.run_command``, bo Lighthouse i semgrep liczą kilkanaście sekund.
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from conftest import ToolHarness

from nexus.tools import ikony
from nexus.tools.base import ToolError, ToolResult, registry
from nexus.tworczy.strony import site_store

NARZEDZIA = ("icon_find",)

STRONA = """<!doctype html><html><head><meta charset="utf-8"><title>Próba</title></head>
<body><h1>Kawiarnia</h1><img src="img/logo.svg"><p>Zapraszamy</p></body></html>"""
LOGO = (
    '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">'
    '  <!-- znak firmowy -->\n  <circle cx="50.00000" cy="50.0000" r="40.000" fill="#ff0000"/>\n</svg>'
)


def wywolaj(harness: ToolHarness, nazwa: str, /, **argumenty: object) -> ToolResult:
    narzedzie = registry.get(nazwa)
    return narzedzie.handler(harness.context(), narzedzie.parse(argumenty))


def zaloz_strone(harness: ToolHarness, adres: str = "proba") -> None:
    """Szkic strony w magazynie stron (tak jak zrobiłby to moduł Strony)."""
    store = site_store(harness.settings)
    store.create(adres, "Próba")
    store.write_text(adres, "index.html", STRONA)
    store.write_text(adres, "img/logo.svg", LOGO)


def test_narzedzia_sa_w_rejestrze() -> None:
    assert set(NARZEDZIA) <= set(registry.names())


# --- ikony ----------------------------------------------------------------------------------------

brak_ikon = pytest.mark.skipif(not ikony.IKONY_INDEKS.is_file(), reason="Brak zbioru ikon Iconify")


def test_ikony_odrzucaja_niedozwolona_barwe(harness: ToolHarness) -> None:
    with pytest.raises(ToolError, match="Niedozwolona barwa"):
        wywolaj(harness, "icon_find", zapytanie="envelope", kolor='#fff" onload="x')


def test_zbior_ikon_nie_wychodzi_poza_katalog_zbiorow() -> None:
    """Nazwa zbioru jest sprawdzana, więc nie da się nią wskazać pliku spoza zbioru ikon."""
    with pytest.raises(ToolError, match="Niepoprawna nazwa zbioru"):
        ikony._zbior_ikon("../../../etc/passwd")


@brak_ikon
def test_ikony_znajduja_koperte(harness: ToolHarness) -> None:
    wynik = wywolaj(harness, "icon_find", zapytanie="envelope", limit=3)
    ikony = wynik.data["ikony"]
    assert 1 <= len(ikony) <= 3
    assert all(poz["svg"].startswith("<svg") and poz["svg"].endswith("</svg>") for poz in ikony)
    assert all("envelope" in poz["nazwa"] for poz in ikony)


@brak_ikon
def test_ikony_trafiaja_do_szkicu_strony(harness: ToolHarness) -> None:
    zaloz_strone(harness)
    wynik = wywolaj(harness, "icon_find", zapytanie="envelope", limit=2, do_strony="proba", zestaw="mdi")
    zapisane = wynik.data["zapisane_pliki"]
    assert zapisane and all(sciezka.startswith("img/ikony/") for sciezka in zapisane)
    szkic = site_store(harness.settings).draft_dir("proba")
    assert (szkic / zapisane[0]).is_file()


@brak_ikon
def test_ikony_zglaszaja_brak_trafien(harness: ToolHarness) -> None:
    with pytest.raises(ToolError, match="Nie znalazłem ikony"):
        wywolaj(harness, "icon_find", zapytanie="zzzqqq-nie-ma-takiej")


def test_uzupelnienie_aliasow_typow_podstron(tmp_path: Path) -> None:
    """Presety nazywają część podstron po swojemu; rdzeń zestawu zna tylko swoje nazwy.

    Bez dopisania nazw zastępczych budowa witryny wywalała się na pierwszej takiej
    podstronie — dziewięć presetów na dwanaście w ogóle nie dawało się zbudować.
    """
    from nexus.tools.kit_www import _uzupelnij_aliasy

    plik = tmp_path / "src" / "lib" / "page-types.ts"
    plik.parent.mkdir(parents=True)
    plik.write_text(
        "export const TYPE_ALIASES: Record<string, { type: string }> = {\n"
        '  page: { type: "about" },\n'
        '  "menu": { type: "product-catalog" },\n'
        "};\n",
        encoding="utf-8",
    )

    dolozone = _uzupelnij_aliasy(tmp_path)
    tresc = plik.read_text(encoding="utf-8")

    assert dolozone > 0
    assert "Object.assign(TYPE_ALIASES" in tresc
    # Nazwa już obecna nie jest dopisywana drugi raz.
    assert tresc.count('"menu":') == 1
    assert '"courses-index": { type: "category" }' in tresc

    # Powtórne wywołanie na uzupełnionym pliku nie dokłada już niczego.
    assert _uzupelnij_aliasy(tmp_path) == 0


def test_uzupelnienie_aliasow_bez_pliku_nic_nie_robi(tmp_path: Path) -> None:
    from nexus.tools.kit_www import _uzupelnij_aliasy

    assert _uzupelnij_aliasy(tmp_path) == 0


@pytest.mark.skipif(
    not Path("/danaco/programy/web/kit/presets").is_dir(),
    reason="Danaco Web Kit nie jest zainstalowany na tym serwerze.",
)
def test_kazdy_preset_ma_pokryte_typy_podstron() -> None:
    """Każdy typ podstrony z presetu ma odpowiednik w rdzeniu albo nazwę zastępczą.

    Bez tego budowa witryny wywala się na pierwszej nieznanej podstronie — a sprawdzenie
    tego przez zbudowanie dwunastu witryn trwa minuty. Tu wystarczy odczyt map stron.
    """
    import re as _re

    from nexus.tools.kit_www import ALIASY_TYPOW

    rdzen = Path("/danaco/programy/web/kit/core/src/lib/page-types.ts")
    typy_rdzenia = set(_re.findall(r'^\s*"?([\w-]+)"?:\s*\{\s*label:', rdzen.read_text("utf-8"), _re.M))
    aliasy_rdzenia = set(_re.findall(r'^\s*"?([\w-]+)"?:\s*\{\s*type:', rdzen.read_text("utf-8"), _re.M))
    znane = typy_rdzenia | aliasy_rdzenia | set(ALIASY_TYPOW)
    assert typy_rdzenia, "nie udało się odczytać typów rdzenia zestawu"

    braki: dict[str, set[str]] = {}
    for mapa in sorted(Path("/danaco/programy/web/kit/presets").glob("*/site.yaml")):
        tresc = mapa.read_text("utf-8")
        uzyte = set(_re.findall(r"^\s+(?:item)?[Tt]ype:\s*([\w-]+)\s*$", tresc, _re.M))
        nieznane = uzyte - znane
        if nieznane:
            braki[mapa.parent.name] = nieznane
    assert not braki, f"presety używają typów bez odpowiednika: {braki}"


def test_kolekcja_szablonow_czyta_meta_gdy_brak_zbiorczego_wykazu(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Zbiorczy `kolekcja.json` bywa nieobecny — wtedy liczy się `meta.json` szablonów.

    Bez tego `site_kit_catalog` zgłaszał zero szablonów, choć na dysku leżało ich
    kilkadziesiąt, w tym kilkadziesiąt z gotową, zbudowaną witryną.
    """
    from nexus.tools import kit_www

    szablony = tmp_path / "szablony"
    (szablony / "astro-blog" / "witryna").mkdir(parents=True)
    (szablony / "astro-blog" / "meta.json").write_text(
        json.dumps({"id": "astro-blog", "nazwa": "Astro Blog", "licencja": "MIT", "liczba_stron": 8}),
        encoding="utf-8",
    )
    (szablony / "bez-budowy").mkdir(parents=True)
    (szablony / "bez-budowy" / "meta.json").write_text(
        json.dumps({"id": "bez-budowy", "nazwa": "Bez budowy"}), encoding="utf-8"
    )
    monkeypatch.setattr(kit_www, "KOLEKCJA", tmp_path)
    # Zbiorczy wykaz leży też przy rdzeniu zestawu — odcinamy oba, żeby sprawdzić awaryjne
    # czytanie `meta.json`.
    monkeypatch.setattr(kit_www, "KIT", tmp_path / "kit")

    wynik = kit_www._kolekcja()
    wedlug_id = {pozycja["id"]: pozycja for pozycja in wynik["szablony"]}

    assert set(wedlug_id) == {"astro-blog", "bez-budowy"}
    assert wedlug_id["astro-blog"]["gotowa_witryna"] is True
    assert wedlug_id["bez-budowy"]["gotowa_witryna"] is False


def test_szablon_bez_gotowej_witryny_mowi_co_zrobic(
    harness: ToolHarness, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from nexus.tools import kit_www

    (tmp_path / "szablony" / "pusty").mkdir(parents=True)
    monkeypatch.setattr(kit_www, "KOLEKCJA", tmp_path)
    with pytest.raises(ToolError, match="nie ma gotowej witryny"):
        wywolaj(harness, "site_from_template", site="proba", szablon="pusty")


def test_szablon_odrzuca_identyfikator_ze_sciezka(
    harness: ToolHarness, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Identyfikator idzie do ścieżki na dysku — wyjście z katalogu kolekcji jest odrzucane."""
    from nexus.tools import kit_www

    (tmp_path / "szablony").mkdir(parents=True)
    monkeypatch.setattr(kit_www, "KOLEKCJA", tmp_path)
    with pytest.raises(ToolError, match="Nieprawidłowy identyfikator"):
        wywolaj(harness, "site_from_template", site="proba", szablon="../../etc")


def test_szablon_z_gotowa_witryna_trafia_do_szkicu(
    harness: ToolHarness, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Gotowa witryna idzie prosto do szkicu — bez budowania, z licencją w podsumowaniu."""
    from nexus.tools import kit_www

    witryna = tmp_path / "szablony" / "astro-blog" / "witryna"
    (witryna / "wpis").mkdir(parents=True)
    (witryna / "index.html").write_text("<!doctype html><title>Blog</title>", encoding="utf-8")
    (witryna / "wpis" / "index.html").write_text("<!doctype html><title>Wpis</title>", encoding="utf-8")
    (tmp_path / "szablony" / "astro-blog" / "meta.json").write_text(
        json.dumps({"id": "astro-blog", "nazwa": "Astro Blog", "licencja": "MIT"}), encoding="utf-8"
    )
    monkeypatch.setattr(kit_www, "KOLEKCJA", tmp_path)

    wynik = wywolaj(harness, "site_from_template", site="blog-ani", szablon="astro-blog")

    assert wynik.data["podstrony"] == 2
    assert wynik.data["licencja"] == "MIT"
    assert "MIT" in wynik.summary
    store = site_store(harness.settings)
    assert store.exists("blog-ani")
    assert "Blog" in store.read_text("blog-ani", "index.html")
    assert "Wpis" in store.read_text("blog-ani", "wpis/index.html")


def test_szablon_pomija_pliki_ktorych_szkic_nie_przyjmuje(
    harness: ToolHarness, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Jeden plik spoza wykazu typów nie może wywalić całej witryny.

    Gotowe szablony miewają animacje Rive albo mapy źródeł; szkic strony ich nie przyjmuje.
    Wcześniej cała operacja kończyła się błędem i użytkownik nie dostawał nic.
    """
    from nexus.tools import kit_www

    witryna = tmp_path / "szablony" / "z-animacja" / "witryna"
    witryna.mkdir(parents=True)
    (witryna / "index.html").write_text("<!doctype html><title>Portfolio</title>", encoding="utf-8")
    (witryna / "ruch.riv").write_bytes(b"RIVE")
    monkeypatch.setattr(kit_www, "KOLEKCJA", tmp_path)

    wynik = wywolaj(harness, "site_from_template", site="portfolio", szablon="z-animacja")

    assert wynik.data["pliki"] == 1
    assert wynik.data["pominiete"] == 1
    assert wynik.data["pominiete_pliki"] == ["ruch.riv"]
    assert site_store(harness.settings).exists("portfolio")


def test_szablon_z_samymi_nieobslugiwanymi_plikami_mowi_wprost(
    harness: ToolHarness, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from nexus.tools import kit_www

    witryna = tmp_path / "szablony" / "same-animacje" / "witryna"
    witryna.mkdir(parents=True)
    (witryna / "ruch.riv").write_bytes(b"RIVE")
    monkeypatch.setattr(kit_www, "KOLEKCJA", tmp_path)

    with pytest.raises(ToolError, match="Żaden plik witryny"):
        wywolaj(harness, "site_from_template", site="pusta", szablon="same-animacje")


def test_szablon_wiekszy_niz_strona_mowi_o_tym_przed_kopiowaniem(
    harness: ToolHarness, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Limit plików strony sprawdzamy przed wstawianiem, nie w połowie kopiowania."""
    from nexus.tools import kit_www

    witryna = tmp_path / "szablony" / "ogromny" / "witryna"
    witryna.mkdir(parents=True)
    (witryna / "index.html").write_text("<!doctype html>", encoding="utf-8")
    monkeypatch.setattr(kit_www, "KOLEKCJA", tmp_path)
    monkeypatch.setattr(kit_www, "MAX_FILES", 0)

    with pytest.raises(ToolError, match="a strona mieści"):
        wywolaj(harness, "site_from_template", site="proba", szablon="ogromny")


def test_uwagi_witryny_liczy_zasoby_a_nie_odsylacze(tmp_path: Path) -> None:
    """Uwaga ma dotyczyć wczytywanych zasobów; zwykły odsyłacz w treści nie jest usterką."""
    from nexus.tools.kit_www import _uwagi_witryny

    (tmp_path / "index.html").write_text(
        "<!doctype html><html><head>"
        '<link rel="stylesheet" href="https://cdn.example/styl.css">'
        '<link rel="stylesheet" href="/assets/styl.css">'
        "</head><body>"
        '<a href="https://astro.build">Astro</a>'
        '<a href="/o-nas">O nas</a>'
        '<img src="https://cdn.example/logo.png">'
        '<script src="/js/app.js"></script>'
        "</body></html>",
        encoding="utf-8",
    )

    uwagi = _uwagi_witryny(tmp_path)

    # Dwa zasoby z sieci (arkusz i obraz), nie trzy — odsyłacz w treści się nie liczy.
    # Ścieżek od korzenia domeny nie ma na liście uwag: te są naprawiane przy wstawianiu.
    assert len(uwagi) == 1
    assert "2 odwołań do zasobów z sieci" in uwagi[0]
    # Sama liczba nie mówi, co pobrać — nazwa serwera mówi.
    assert "cdn.example (2)" in uwagi[0]


def test_witryna_bez_zewnetrznych_zasobow_nie_ma_uwag(tmp_path: Path) -> None:
    from nexus.tools.kit_www import _uwagi_witryny

    (tmp_path / "index.html").write_text(
        '<!doctype html><link rel="stylesheet" href="styl.css"><img src="img/logo.png">',
        encoding="utf-8",
    )
    assert _uwagi_witryny(tmp_path) == []


def test_sciezki_od_korzenia_staja_sie_wzgledne(tmp_path: Path) -> None:
    """Strona stoi pod „/s/<adres>/”, więc „/assets/…” musi zamienić się na ścieżkę względną."""
    from nexus.tools.kit_www import _na_wzgledne

    strona = (
        '<link rel="stylesheet" href="/assets/styl.css">'
        '<script src="/js/app.js"></script>'
        '<img srcset="/img/a.png 1x, /img/a@2x.png 2x" src="/img/a.png">'
        '<a href="/o-nas/">O nas</a>'
        '<a href="https://astro.build">Astro</a>'
        '<img src="//cdn.example/logo.png">'
    )

    plytko, ile_plytko = _na_wzgledne(strona, 0, styl=False)
    gleboko, ile_gleboko = _na_wzgledne(strona, 2, styl=False)

    assert ile_plytko == ile_gleboko == 6
    assert 'href="./assets/styl.css"' in plytko
    assert 'srcset="./img/a.png 1x, ./img/a@2x.png 2x"' in plytko
    assert 'href="../../o-nas/"' in gleboko
    assert 'src="../../js/app.js"' in gleboko
    # Cudzy adres i adres z protokołem domyślnym zostają nietknięte.
    assert 'href="https://astro.build"' in gleboko
    assert 'src="//cdn.example/logo.png"' in gleboko


def test_arkusz_stylow_poprawia_tylko_url(tmp_path: Path) -> None:
    """W arkuszu stylów nie ma atrybutów HTML — poprawiamy wyłącznie ``url(…)``."""
    from nexus.tools.kit_www import _na_wzgledne

    arkusz = "a{background:url(/img/tlo.png)}b{background:url('/img/b.png')}c{src:url(../x.woff2)}"

    wynik, ile = _na_wzgledne(arkusz, 1, styl=True)

    assert ile == 2
    assert "url(../img/tlo.png)" in wynik
    assert "url('../img/b.png')" in wynik
    assert "url(../x.woff2)" in wynik


def test_szablon_z_ryzykownymi_sciezkami_wstawia_sie_naprawiony(
    harness: ToolHarness, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Szablon spod korzenia domeny ma po wstawieniu działające style i menu."""
    from nexus.tools import kit_www

    witryna = tmp_path / "szablony" / "landing" / "witryna"
    (witryna / "kontakt").mkdir(parents=True)
    (witryna / "assets").mkdir()
    (witryna / "index.html").write_text(
        '<link rel="stylesheet" href="/assets/styl.css"><a href="/kontakt/">Kontakt</a>',
        encoding="utf-8",
    )
    (witryna / "kontakt" / "index.html").write_text(
        '<link rel="stylesheet" href="/assets/styl.css">', encoding="utf-8"
    )
    (witryna / "assets" / "styl.css").write_text("body{background:url(/assets/tlo.png)}", encoding="utf-8")
    (tmp_path / "szablony" / "landing" / "meta.json").write_text(
        json.dumps({"id": "landing", "nazwa": "Landing", "licencja": "MIT"}), encoding="utf-8"
    )
    monkeypatch.setattr(kit_www, "KOLEKCJA", tmp_path)

    wynik = wywolaj(harness, "site_from_template", site="firma", szablon="landing")

    assert wynik.data["poprawione_sciezki"] == 4
    store = site_store(harness.settings)
    assert 'href="./assets/styl.css"' in store.read_text("firma", "index.html")
    assert 'href="./kontakt/"' in store.read_text("firma", "index.html")
    assert 'href="../assets/styl.css"' in store.read_text("firma", "kontakt/index.html")
    assert "url(../assets/tlo.png)" in store.read_text("firma", "assets/styl.css")


def test_spis_sekcji_podaje_nazwy_a_nie_same_rodziny(
    harness: ToolHarness, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Sto kilkadziesiąt gotowych sekcji było bezimienne — agent nie mógł wskazać żadnej."""
    from nexus.tools import kit_www

    kit = tmp_path / "kit"
    for rodzina, nazwa, opis in (
        ("pricing", "calculator", "Kalkulator ceny z suwakami."),
        ("hero", "split", "Nagłówek z obrazem obok."),
    ):
        katalog = kit / "sections" / rodzina / nazwa
        katalog.mkdir(parents=True)
        (katalog / "Section.astro").write_text("---\n---\n<section />", encoding="utf-8")
        (katalog / "meta.json").write_text(
            json.dumps({"name": nazwa.title(), "description": opis, "tags": ["cennik"]}),
            encoding="utf-8",
        )
    # Katalog bez składnika obiecuje sekcję, której nie ma — nie wolno go podawać.
    (kit / "sections" / "forms" / "booking").mkdir(parents=True)
    monkeypatch.setattr(kit_www, "KIT", kit)
    monkeypatch.setattr(kit_www, "KOLEKCJA", tmp_path / "kolekcja")

    wszystkie = wywolaj(harness, "site_kit_catalog")
    zawezone = wywolaj(harness, "site_kit_catalog", szukaj_sekcji="obrazem")

    assert [s["id"] for s in wszystkie.data["sekcje"]] == ["hero/split", "pricing/calculator"]
    assert [s["id"] for s in zawezone.data["sekcje"]] == ["hero/split"]
    assert "forms" in wszystkie.data["rodzaje_sekcji"], "rodzina zostaje w spisie rodzin"


def test_spis_sekcji_szanuje_limit(
    harness: ToolHarness, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    from nexus.tools import kit_www

    kit = tmp_path / "kit"
    for numer in range(5):
        katalog = kit / "sections" / "hero" / f"wariant-{numer}"
        katalog.mkdir(parents=True)
        (katalog / "Section.astro").write_text("<section />", encoding="utf-8")
    monkeypatch.setattr(kit_www, "KIT", kit)
    monkeypatch.setattr(kit_www, "KOLEKCJA", tmp_path / "kolekcja")

    wynik = wywolaj(harness, "site_kit_catalog", limit_sekcji=2)

    assert len(wynik.data["sekcje"]) == 2
    assert wynik.data["liczba_sekcji"] == 5, "licznik ma mówić, ile jest naprawdę"


def test_odsylacz_do_podstrony_dostaje_kreske(tmp_path: Path) -> None:
    """Bez kreski przeglądarka liczy ścieżki względne od katalogu wyżej i gubi style."""
    from nexus.tools.kit_www import _na_wzgledne

    strona = (
        '<a href="/cennik">Cennik</a>'
        '<a href="/blog/wpis?utm=x">Wpis</a>'
        '<a href="/kontakt#formularz">Kontakt</a>'
        '<a href="/o-nas/">O nas</a>'
        '<link rel="stylesheet" href="/assets/styl.css">'
        '<img src="/img/logo.svg">'
    )

    wynik, ile = _na_wzgledne(strona, 0, styl=False)

    assert ile == 6
    assert 'href="./cennik/"' in wynik
    assert 'href="./blog/wpis/?utm=x"' in wynik
    assert 'href="./kontakt/#formularz"' in wynik
    assert 'href="./o-nas/"' in wynik, "kreska już była — nie dokładamy drugiej"
    # Pliki poznajemy po rozszerzeniu: im kreska by zaszkodziła.
    assert 'href="./assets/styl.css"' in wynik
    assert 'src="./img/logo.svg"' in wynik


def test_kroje_z_google_dostaja_osobna_uwage(tmp_path: Path) -> None:
    """Hotlink do Google Fonts to nie tylko wygląd — to wysyłka adresu IP odwiedzającego."""
    from nexus.tools.kit_www import _uwagi_witryny

    (tmp_path / "index.html").write_text(
        '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter">'
        '<link rel="preconnect" href="https://fonts.gstatic.com">',
        encoding="utf-8",
    )

    uwagi = _uwagi_witryny(tmp_path)

    assert len(uwagi) == 2
    assert "adres IP odwiedzającego" in uwagi[1]
    assert "pyftsubset" in uwagi[1] and "repozytorium krojów serwera" in uwagi[1]


def test_witryna_z_cdn_bez_krojow_ma_jedna_uwage(tmp_path: Path) -> None:
    """Uwaga o krojach należy się tylko wtedy, gdy kroje faktycznie idą z Google."""
    from nexus.tools.kit_www import _uwagi_witryny

    (tmp_path / "index.html").write_text(
        '<script src="https://cdn.jsdelivr.net/npm/alpine.js"></script>', encoding="utf-8"
    )

    assert len(_uwagi_witryny(tmp_path)) == 1


def test_adresy_w_skryptach_sa_zgloszone_a_nie_przepisane(tmp_path: Path) -> None:
    """W JavaScripcie „/login” bywa adresem, kluczem albo tekstem — automat by je pomylił."""
    from nexus.tools.kit_www import _uwagi_witryny

    (tmp_path / "index.html").write_text("<p>bez zasobów z sieci</p>", encoding="utf-8")
    (tmp_path / "panel.js").write_text(
        'if (!zalogowany) location.href = "/login";\nconst api = "/api/dane";\nconst x = "/ab";',
        encoding="utf-8",
    )

    uwagi = _uwagi_witryny(tmp_path)

    assert len(uwagi) == 1
    # „/ab” jest za krótkie, żeby uznać je za ścieżkę — liczymy dwa adresy, nie trzy.
    assert "2 adresów liczonych od korzenia" in uwagi[0]
    assert "site_write_file" in uwagi[0]


def test_cudzy_adres_kanoniczny_jest_zglaszany(tmp_path: Path) -> None:
    """Zostawiony `canonical` autora mówi wyszukiwarce, że strona użytkownika jest kopią."""
    from nexus.tools.kit_www import _uwagi_witryny

    (tmp_path / "index.html").write_text(
        '<link rel="canonical" href="https://dashboard.autor.dev/">'
        '<meta property="og:url" content="https://dashboard.autor.dev/">',
        encoding="utf-8",
    )
    (tmp_path / "cennik.html").write_text(
        '<link rel="canonical" href="https://dashboard.autor.dev/cennik">', encoding="utf-8"
    )

    uwagi = _uwagi_witryny(tmp_path)

    assert len(uwagi) == 1
    assert "dashboard.autor.dev (3)" in uwagi[0]
    assert "canonical" in uwagi[0]


def test_canonical_nie_liczy_sie_jako_zasob_z_sieci(tmp_path: Path) -> None:
    """`rel="canonical"` niczego nie pobiera — liczony jako zasób mieszał dwie różne sprawy."""
    from nexus.tools.kit_www import _uwagi_witryny

    (tmp_path / "index.html").write_text(
        '<link rel="canonical" href="https://autor.dev/">'
        '<link rel="alternate" hreflang="en" href="https://autor.dev/en/">'
        '<link rel="stylesheet" href="https://cdn.example/styl.css">'
        '<link rel="preconnect" href="https://cdn.example">',
        encoding="utf-8",
    )

    uwagi = _uwagi_witryny(tmp_path)

    # Dwie uwagi: zasoby z sieci (arkusz + preconnect) oraz cudzy adres kanoniczny.
    assert len(uwagi) == 2
    assert "2 odwołań do zasobów z sieci" in uwagi[0]
    assert "cdn.example (2)" in uwagi[0]
    assert "autor.dev" in uwagi[1]


def test_wyszukiwanie_szablonow_przeszukuje_cala_kolekcje() -> None:
    """Ponad tysiąc szablonów nie mieści się w jednym wyniku — model szuka po słowach i wybiera sam."""
    from nexus.tools import kit_www

    szablony = [
        {
            "id": "astro-restaurant",
            "nazwa": "Astro Restaurant",
            "opis": "Menu i rezerwacje",
            "gotowa_witryna": False,
        },
        {"id": "bistro", "nazwa": "Bistro", "opis": "Restaurant landing with menu", "gotowa_witryna": True},
        {
            "id": "saas-kit",
            "nazwa": "SaaS Kit",
            "opis": "Landing for startups",
            "stos": ["astro"],
            "gotowa_witryna": True,
        },
    ]
    trafienia = kit_www._szukaj_szablonow(szablony, "restaurant", False, 10)
    # Trafienie w nazwie waży więcej niż w opisie; bez słowa w żadnym polu szablon odpada.
    assert [pozycja["id"] for pozycja in trafienia] == ["astro-restaurant", "bistro"]
    assert [p["id"] for p in kit_www._szukaj_szablonow(szablony, "restaurant", True, 10)] == ["bistro"]
    assert [p["id"] for p in kit_www._szukaj_szablonow(szablony, "astro landing", False, 10)] == ["saas-kit"]
    assert len(kit_www._szukaj_szablonow(szablony, "", False, 2)) == 2


def test_spis_bibliotek_liczy_z_dysku_i_nie_wybiera_za_model(tmp_path: Path) -> None:
    from nexus.biblioteki_serwera import wykaz_bibliotek

    assert wykaz_bibliotek(tmp_path) == ""
    for nazwa in ("a", "b"):
        (tmp_path / "web" / "kolekcja" / "szablony" / nazwa).mkdir(parents=True)
        (tmp_path / "web" / "kolekcja" / "szablony" / nazwa / "meta.json").write_text("{}", encoding="utf-8")
    (tmp_path / "web" / "kolekcja" / "szablony" / "a" / "witryna").mkdir()
    (tmp_path / "grafika").mkdir()
    (tmp_path / "grafika" / "manifest.json").write_text(
        json.dumps({"liczba_pozycji": 3, "suma_plikow": 12345}), encoding="utf-8"
    )
    tekst = wykaz_bibliotek(tmp_path)
    assert "projekty otwarte: 2 (z gotową, zbudowaną witryną: 1" in tekst
    assert "kolekcje: 3, pliki: 12 345" in tekst
    assert "danaco-zasoby szukaj" in tekst
