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
    # Zasoby w /danaco/programy/zasoby (backend/nexus/sciezki_programow.py).
    kolekcja = tmp_path / "zasoby" / "web" / "kolekcja" / "szablony"
    for nazwa in ("a", "b"):
        (kolekcja / nazwa).mkdir(parents=True)
        (kolekcja / nazwa / "meta.json").write_text("{}", encoding="utf-8")
    (kolekcja / "a" / "witryna").mkdir()
    (tmp_path / "zasoby" / "grafika").mkdir()
    (tmp_path / "zasoby" / "grafika" / "manifest.json").write_text(
        json.dumps({"liczba_pozycji": 3, "suma_plikow": 12345}), encoding="utf-8"
    )
    tekst = wykaz_bibliotek(tmp_path)
    assert "projekty otwarte: 2 (z gotową, zbudowaną witryną: 1" in tekst
    assert "kolekcje: 3, pliki: 12 345" in tekst
    assert "danaco-zasoby szukaj" in tekst


# --- Kod: podgląd plików projektu w ramce (SITE_CSP) ----------------------------------------------
#
# Poniżej testy serwera Kodu (podgląd, operacje na plikach, przestrzeń nazw projektów, sesje).
# Nazwa pliku pochodzi z planu naprawy – historycznie leżą tu też testy zestawu stron.

from fastapi.testclient import TestClient  # noqa: E402
from test_api import HEADERS, client, set_password, settings  # noqa: E402, F401
from test_edycja_plikow import PROJEKT, dodaj_przebieg, sha, z_projektem, zaloguj  # noqa: E402, F401

from nexus.api.modules.strony import SITE_CSP  # noqa: E402
from nexus.config import Settings  # noqa: E402


def test_podglad_podaje_plik_z_csp_sandbox(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    (katalog / "index.html").write_text('<link rel="stylesheet" href="css/style.css"><h1>Cześć</h1>', encoding="utf-8")
    (katalog / "css").mkdir()
    (katalog / "css/style.css").write_text("h1{color:red}", encoding="utf-8")
    strona = client.get(f"/api/kod/projekty/{PROJEKT}/podglad/index.html")
    assert strona.status_code == 200
    assert strona.headers["content-security-policy"] == SITE_CSP
    assert strona.headers["content-security-policy"].startswith("sandbox")
    assert strona.headers["content-type"].startswith("text/html")
    # ścieżka względna z dokumentu działa: ten sam katalog podglądu
    style = client.get(f"/api/kod/projekty/{PROJEKT}/podglad/css/style.css")
    assert style.status_code == 200 and style.text == "h1{color:red}"
    assert style.headers["content-type"].startswith("text/css")
    # katalog i katalog główny podają index.html
    assert "Cześć" in client.get(f"/api/kod/projekty/{PROJEKT}/podglad/").text


def test_podglad_katalogu_bez_kreski_przekierowuje(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    (katalog / "sub").mkdir()
    (katalog / "sub/index.html").write_text("<p>sub</p>", encoding="utf-8")
    odp = client.get(f"/api/kod/projekty/{PROJEKT}/podglad/sub", follow_redirects=False)
    assert odp.status_code == 308
    assert odp.headers["location"].endswith("/podglad/sub/")


def test_podglad_cudzy_projekt_i_sciezki_poza_projektem(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    (katalog / "index.html").write_text("<p>x</p>", encoding="utf-8")
    (katalog.parent / "tajne.txt").write_text("nie", encoding="utf-8")
    for sciezka in ("../tajne.txt", "%2e%2e/tajne.txt", "/etc/passwd", ".git/config", ".git/HEAD"):
        odp = client.get(f"/api/kod/projekty/{PROJEKT}/podglad/{sciezka}")
        assert odp.status_code in (404,), f"{sciezka}: {odp.status_code}"
        assert "nie" != odp.text
    (katalog / "dowiazanie.txt").symlink_to(katalog.parent / "tajne.txt")
    assert client.get(f"/api/kod/projekty/{PROJEKT}/podglad/dowiazanie.txt").status_code == 404
    obcy = TestClient(client.app)
    assert obcy.post("/api/auth/gosc", headers=HEADERS).status_code == 200
    assert obcy.get(f"/api/kod/projekty/{PROJEKT}/podglad/index.html").status_code == 404
    assert TestClient(client.app).get(f"/api/kod/projekty/{PROJEKT}/podglad/index.html").status_code == 401


def test_podglad_z_podpisanym_adresem_bez_ciasteczka(client: TestClient, settings: Settings) -> None:  # noqa: F811
    """Ramka z ``sandbox`` nie niesie ciasteczek, więc ma adres z podpisem – względne pliki też."""
    katalog = z_projektem(client, settings)
    (katalog / "index.html").write_text("<p>ramka</p>", encoding="utf-8")
    (katalog / "a.js").write_text("1", encoding="utf-8")
    adres = client.get(f"/api/kod/projekty/{PROJEKT}/podglad-adres").json()["adres"]
    bez_sesji = TestClient(client.app)
    strona = bez_sesji.get(adres + "index.html")
    assert strona.status_code == 200 and strona.headers["content-security-policy"] == SITE_CSP
    assert bez_sesji.get(adres + "a.js").status_code == 200
    assert bez_sesji.get(adres + ".git/config").status_code == 404
    zly = adres.replace("/podglad/", "/podglad/x", 1)
    assert bez_sesji.get(zly + "index.html").status_code == 403
    # podpis dotyczy jednego projektu
    inny = adres.replace(f"/{PROJEKT}/", "/inny/")
    assert bez_sesji.get(inny + "index.html").status_code == 403
