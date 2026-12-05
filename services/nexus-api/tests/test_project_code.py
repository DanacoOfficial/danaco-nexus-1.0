# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_project_code.py
# Responsibility:   Implements test_project_code.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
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

from nexus.creative.pages import site_store
from nexus.tools import icons as ikony
from nexus.tools.base import ToolError, ToolResult, registry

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
    from nexus.libraries_server import wykaz_bibliotek

    assert wykaz_bibliotek(tmp_path) == ""
    # Zasoby w /opt/test-programs/assets (backend/nexus/paths_programs.py).
    kolekcja = tmp_path / "assets" / "web" / "kolekcja" / "szablony"
    for nazwa in ("a", "b"):
        (kolekcja / nazwa).mkdir(parents=True)
        (kolekcja / nazwa / "meta.json").write_text("{}", encoding="utf-8")
    (kolekcja / "a" / "witryna").mkdir()
    (tmp_path / "assets" / "grafika").mkdir()
    (tmp_path / "assets" / "grafika" / "manifest.json").write_text(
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

import uuid  # noqa: E402

from fastapi.testclient import TestClient  # noqa: E402
from session_help import zaloguj as zaloguj_przestrzen  # noqa: E402
from test_api import HEADERS, client, przygotuj_baze, settings  # noqa: E402, F401
from test_editing_files_code import (  # noqa: E402, F401
    PROJEKT,
    dodaj_przebieg,
    drugi_klient,
    sha,
    z_projektem,
    zaloguj,
)

from nexus.api.modules.pages import SITE_CSP  # noqa: E402
from nexus.config import Settings  # noqa: E402


def test_podglad_podaje_plik_z_csp_sandbox(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    (katalog / "index.html").write_text(
        '<link rel="stylesheet" href="css/style.css"><h1>Cześć</h1>', encoding="utf-8"
    )
    (katalog / "css").mkdir()
    (katalog / "css/style.css").write_text("h1{color:red}", encoding="utf-8")
    strona = client.get(f"/api/kod/projects/{PROJEKT}/preview/index.html")
    assert strona.status_code == 200
    assert strona.headers["content-security-policy"] == SITE_CSP
    assert strona.headers["content-security-policy"].startswith("sandbox")
    assert strona.headers["content-type"].startswith("text/html")
    # ścieżka względna z dokumentu działa: ten sam katalog podglądu
    style = client.get(f"/api/kod/projects/{PROJEKT}/preview/css/style.css")
    assert style.status_code == 200 and style.text == "h1{color:red}"
    assert style.headers["content-type"].startswith("text/css")
    # katalog i katalog główny podają index.html
    assert "Cześć" in client.get(f"/api/kod/projects/{PROJEKT}/preview/").text


def test_podglad_z_narzedziami_inspekcji(client: TestClient, settings: Settings) -> None:  # noqa: F811
    from nexus.api.modules.pages import NARZEDZIA_PODGLADU

    katalog = z_projektem(client, settings)
    (katalog / "index.html").write_text("<html><body><h1>Cześć</h1></body></html>", encoding="utf-8")
    (katalog / "sub").mkdir()
    (katalog / "sub/index.html").write_text("<p>sub</p>", encoding="utf-8")
    zwykla = client.get(f"/api/kod/projects/{PROJEKT}/preview/index.html")
    assert NARZEDZIA_PODGLADU not in zwykla.text
    z_narzedziami = client.get(f"/api/kod/projects/{PROJEKT}/preview/index.html", params={"narzedzia": 1})
    assert z_narzedziami.status_code == 200 and NARZEDZIA_PODGLADU in z_narzedziami.text
    assert z_narzedziami.headers["content-security-policy"] == SITE_CSP
    assert z_narzedziami.headers["cache-control"] == "no-store"
    # przekierowanie katalogu zachowuje parametr narzędzi
    odp = client.get(
        f"/api/kod/projects/{PROJEKT}/preview/sub", params={"narzedzia": 1}, follow_redirects=False
    )
    assert odp.status_code == 308 and odp.headers["location"].endswith("/sub/?narzedzia=1")
    # adres z podpisem (ramka bez ciasteczek) wstrzykuje tak samo
    adres = client.get(f"/api/kod/projects/{PROJEKT}/preview-address").json()["adres"]
    client.cookies.clear()
    przez_token = client.get(adres + "index.html", params={"narzedzia": 1})
    assert przez_token.status_code == 200 and NARZEDZIA_PODGLADU in przez_token.text


def test_podglad_katalogu_bez_kreski_przekierowuje(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    (katalog / "sub").mkdir()
    (katalog / "sub/index.html").write_text("<p>sub</p>", encoding="utf-8")
    odp = client.get(f"/api/kod/projects/{PROJEKT}/preview/sub", follow_redirects=False)
    assert odp.status_code == 308
    assert odp.headers["location"].endswith("/preview/sub/")


def test_podglad_cudzy_projekt_i_sciezki_poza_projektem(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    (katalog / "index.html").write_text("<p>x</p>", encoding="utf-8")
    (katalog.parent / "tajne.txt").write_text("nie", encoding="utf-8")
    for sciezka in ("../tajne.txt", "%2e%2e/tajne.txt", "/etc/passwd", ".git/config", ".git/HEAD"):
        odp = client.get(f"/api/kod/projects/{PROJEKT}/preview/{sciezka}")
        assert odp.status_code in (404,), f"{sciezka}: {odp.status_code}"
        assert "nie" != odp.text
    (katalog / "dowiazanie.txt").symlink_to(katalog.parent / "tajne.txt")
    assert client.get(f"/api/kod/projects/{PROJEKT}/preview/dowiazanie.txt").status_code == 404
    obcy = drugi_klient(client)
    zaloguj_przestrzen(obcy, uuid.uuid4())
    assert obcy.get(f"/api/kod/projects/{PROJEKT}/preview/index.html").status_code == 404
    assert drugi_klient(client).get(f"/api/kod/projects/{PROJEKT}/preview/index.html").status_code == 401


def test_podglad_z_podpisanym_adresem_bez_ciasteczka(client: TestClient, settings: Settings) -> None:  # noqa: F811
    """Ramka z ``sandbox`` nie niesie ciasteczek, więc ma adres z podpisem – względne pliki też."""
    katalog = z_projektem(client, settings)
    (katalog / "index.html").write_text("<p>ramka</p>", encoding="utf-8")
    (katalog / "a.js").write_text("1", encoding="utf-8")
    adres = client.get(f"/api/kod/projects/{PROJEKT}/preview-address").json()["adres"]
    bez_sesji = drugi_klient(client)
    strona = bez_sesji.get(adres + "index.html")
    assert strona.status_code == 200 and strona.headers["content-security-policy"] == SITE_CSP
    assert bez_sesji.get(adres + "a.js").status_code == 200
    assert bez_sesji.get(adres + ".git/config").status_code == 404
    zly = adres.replace("/preview/", "/preview/x", 1)
    assert bez_sesji.get(zly + "index.html").status_code == 403
    # podpis dotyczy jednego projektu
    inny = adres.replace(f"/{PROJEKT}/", "/inny/")
    assert bez_sesji.get(inny + "index.html").status_code == 403


# --- Kod: operacje na plikach i wyszukiwanie (8.4) ------------------------------------------------

import subprocess  # noqa: E402


def _git(katalog, *argumenty: str) -> None:  # noqa: ANN001
    subprocess.run(["git", "-C", str(katalog), *argumenty], check=True, capture_output=True)


def test_tworzenie_pliku_i_katalogu(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    baza = f"/api/kod/projects/{PROJEKT}/files"
    plik = client.post(baza, json={"sciezka": "src/nowy.py"}, headers=HEADERS)
    assert plik.status_code == 201, plik.text
    assert plik.json() == {"sciezka": "src/nowy.py", "katalog": False}
    assert (katalog / "src/nowy.py").read_bytes() == b""
    dir_ = client.post(baza, json={"sciezka": "a/b/c", "katalog": True}, headers=HEADERS)
    assert dir_.status_code == 201 and (katalog / "a/b/c").is_dir()
    assert client.post(baza, json={"sciezka": "src/nowy.py"}, headers=HEADERS).status_code == 409
    assert client.post(baza, json={"sciezka": "a/b/c", "katalog": True}, headers=HEADERS).status_code == 409


def test_operacje_na_plikach_omijaja_git_i_katalog_poza_projektem(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    katalog = z_projektem(client, settings)
    baza = f"/api/kod/projects/{PROJEKT}/files"
    for sciezka in (".git/hooks/x", ".git", "s/.git/config", ".nexus-sesje/a"):
        assert client.post(baza, json={"sciezka": sciezka}, headers=HEADERS).status_code == 403, sciezka
        assert client.delete(baza, params={"sciezka": sciezka}, headers=HEADERS).status_code == 403, sciezka
        assert client.patch(baza, json={"z": "README.md", "na": sciezka}, headers=HEADERS).status_code == 403
        assert client.patch(baza, json={"z": sciezka, "na": "x"}, headers=HEADERS).status_code == 403
    for sciezka in ("../x", "/etc/x", "a/../../x"):
        assert client.post(baza, json={"sciezka": sciezka}, headers=HEADERS).status_code == 400, sciezka
        assert client.delete(baza, params={"sciezka": sciezka}, headers=HEADERS).status_code == 400, sciezka
        assert client.patch(baza, json={"z": "README.md", "na": sciezka}, headers=HEADERS).status_code == 400
    assert client.delete(baza, params={"sciezka": "."}, headers=HEADERS).status_code == 400
    assert (katalog / ".git").is_dir() and (katalog / "README.md").is_file()
    assert not (katalog.parent / "x").exists()


def test_zmiana_nazwy_i_przeniesienie(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    baza = f"/api/kod/projects/{PROJEKT}/files"
    (katalog / "a.txt").write_text("a", encoding="utf-8")
    (katalog / "b.txt").write_text("b", encoding="utf-8")
    (katalog / "dir").mkdir()
    (katalog / "dir/x.txt").write_text("x", encoding="utf-8")
    ok = client.patch(baza, json={"z": "a.txt", "na": "dir/a2.txt"}, headers=HEADERS)
    assert ok.status_code == 200, ok.text
    assert ok.json() == {"z": "a.txt", "na": "dir/a2.txt"}
    assert (katalog / "dir/a2.txt").read_text(encoding="utf-8") == "a" and not (katalog / "a.txt").exists()
    assert client.patch(baza, json={"z": "b.txt", "na": "README.md"}, headers=HEADERS).status_code == 409
    assert client.patch(baza, json={"z": "brak", "na": "cos"}, headers=HEADERS).status_code == 404
    assert client.patch(baza, json={"z": "dir", "na": "dir/wewnatrz"}, headers=HEADERS).status_code == 400
    przeniesiony = client.patch(baza, json={"z": "dir", "na": "nowy-dir"}, headers=HEADERS)
    assert przeniesiony.status_code == 200 and (katalog / "nowy-dir/x.txt").is_file()


def test_usuwanie_pliku_katalogu_i_dowiazania(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    baza = f"/api/kod/projects/{PROJEKT}/files"
    (katalog / "d/e").mkdir(parents=True)
    (katalog / "d/e/f.txt").write_text("f", encoding="utf-8")
    (katalog / "a.txt").write_text("a", encoding="utf-8")
    assert client.delete(baza, params={"sciezka": "a.txt"}, headers=HEADERS).status_code == 200
    assert not (katalog / "a.txt").exists()
    assert client.delete(baza, params={"sciezka": "d"}, headers=HEADERS).status_code == 200
    assert not (katalog / "d").exists()
    assert client.delete(baza, params={"sciezka": "d"}, headers=HEADERS).status_code == 404
    # dowiązanie na plik poza projektem: znika samo dowiązanie, cel zostaje
    cel = katalog.parent / "poza.txt"
    cel.write_text("zostaje", encoding="utf-8")
    (katalog / "link").symlink_to(cel)
    assert client.delete(baza, params={"sciezka": "link"}, headers=HEADERS).status_code == 200
    assert not (katalog / "link").is_symlink() and cel.read_text(encoding="utf-8") == "zostaje"


def test_wgrywanie_plikow(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    (katalog / "media").mkdir()
    adres = f"/api/kod/projects/{PROJEKT}/files/upload"
    odp = client.post(
        adres,
        params={"katalog": "media"},
        files=[
            ("pliki", ("../../ucieczka.png", b"PNG1", "image/png")),
            ("pliki", ("b.txt", b"bb", "text/plain")),
        ],
        headers=HEADERS,
    )
    assert odp.status_code == 201, odp.text
    assert {w["sciezka"] for w in odp.json()} == {"media/ucieczka.png", "media/b.txt"}
    assert (katalog / "media/ucieczka.png").read_bytes() == b"PNG1"
    assert not (katalog.parent / "ucieczka.png").exists()
    # drugi raz ta sama nazwa – 409, nic nie jest nadpisane
    powtorka = client.post(
        adres,
        params={"katalog": "media"},
        files=[("pliki", ("b.txt", b"nowy", "text/plain"))],
        headers=HEADERS,
    )
    assert powtorka.status_code == 409
    assert (katalog / "media/b.txt").read_bytes() == b"bb"
    za_duzy = client.post(
        adres,
        files=[("pliki", ("duzy.bin", b"x" * (5 * 1024 * 1024 + 1), "application/octet-stream"))],
        headers=HEADERS,
    )
    assert za_duzy.status_code == 413 and not (katalog / "duzy.bin").exists()
    for zly in (".git", "../poza", "nie-ma"):
        odp = client.post(
            adres, params={"katalog": zly}, files=[("pliki", ("c.txt", b"c", "text/plain"))], headers=HEADERS
        )
        assert odp.status_code in (400, 403, 404), zly
    assert not (katalog / ".git/c.txt").exists()
    assert client.post(adres, files=[("pliki", ("", b"c", "text/plain"))], headers=HEADERS).status_code in (
        400,
        422,
    )
    # nazwa zastrzeżona w podkatalogu (plik „.git” przekierowałby git w tym katalogu)
    zastrzezona = client.post(
        adres,
        params={"katalog": "media"},
        files=[("pliki", (".git", b"gitdir: /", "text/plain"))],
        headers=HEADERS,
    )
    assert zastrzezona.status_code == 403 and not (katalog / "media/.git").exists()


def test_wyszukiwanie_w_plikach(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    (katalog / "a.py").write_text("x = 1\nszukane (1+1) [a]\n", encoding="utf-8")
    (katalog / "obraz.bin").write_bytes(b"\x00szukane\x00")
    _git(katalog, "add", "a.py")
    (katalog / "nieśledzony.txt").write_text("tu też szukane\n", encoding="utf-8")
    odp = client.get(f"/api/kod/projects/{PROJEKT}/search", params={"q": "szukane (1+1)"})
    assert odp.status_code == 200, odp.text
    assert odp.json() == [{"sciezka": "a.py", "wiersz": 2, "tekst": "szukane (1+1) [a]"}]
    wszystkie = client.get(f"/api/kod/projects/{PROJEKT}/search", params={"q": "szukane"}).json()
    assert {w["sciezka"] for w in wszystkie} == {"a.py", "nieśledzony.txt"}, (
        "binarny plik nie jest przeszukiwany"
    )
    assert client.get(f"/api/kod/projects/{PROJEKT}/search", params={"q": "-e nic"}).json() == []
    assert client.get(f"/api/kod/projects/{PROJEKT}/search", params={"q": ""}).status_code == 422


def test_wyszukiwanie_ma_limit_wynikow(client: TestClient, settings: Settings) -> None:  # noqa: F811
    from nexus.api.modules.code import SZUKAJ_LIMIT_WYNIKOW

    katalog = z_projektem(client, settings)
    (katalog / "duzo.txt").write_text("trafienie\n" * (SZUKAJ_LIMIT_WYNIKOW + 30), encoding="utf-8")
    # limit na plik (50) i łączny – oddajemy nie więcej niż limit
    (katalog / "duzo2.txt").write_text("trafienie\n" * 200, encoding="utf-8")
    (katalog / "duzo3.txt").write_text("trafienie\n" * 200, encoding="utf-8")
    (katalog / "duzo4.txt").write_text("trafienie\n" * 200, encoding="utf-8")
    (katalog / "duzo5.txt").write_text("trafienie\n" * 200, encoding="utf-8")
    wynik = client.get(f"/api/kod/projects/{PROJEKT}/search", params={"q": "trafienie"}).json()
    assert len(wynik) == SZUKAJ_LIMIT_WYNIKOW


def test_operacje_na_plikach_wylacznie_dla_wlasciciela(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    (katalog / "a.txt").write_text("a", encoding="utf-8")
    obcy = drugi_klient(client)
    zaloguj_przestrzen(obcy, uuid.uuid4())
    baza = f"/api/kod/projects/{PROJEKT}"
    assert obcy.post(f"{baza}/pliki", json={"sciezka": "x"}, headers=HEADERS).status_code == 404
    assert obcy.patch(f"{baza}/pliki", json={"z": "a.txt", "na": "b.txt"}, headers=HEADERS).status_code == 404
    assert obcy.delete(f"{baza}/pliki", params={"sciezka": "a.txt"}, headers=HEADERS).status_code == 404
    assert obcy.get(f"{baza}/szukaj", params={"q": "a"}).status_code == 404
    assert (
        obcy.post(
            f"{baza}/pliki/wgraj", files=[("pliki", ("c.txt", b"c", "text/plain"))], headers=HEADERS
        ).status_code
        == 404
    )
    assert (katalog / "a.txt").is_file() and not (katalog / "x").exists()


def test_operacje_na_plikach_czekaja_na_przebieg_agenta(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    (katalog / "a.txt").write_text("a", encoding="utf-8")
    dodaj_przebieg(settings, PROJEKT, "Sesja robocza")
    baza = f"/api/kod/projects/{PROJEKT}/files"
    assert client.post(baza, json={"sciezka": "x"}, headers=HEADERS).status_code == 409
    assert client.patch(baza, json={"z": "a.txt", "na": "b.txt"}, headers=HEADERS).status_code == 409
    assert client.delete(baza, params={"sciezka": "a.txt"}, headers=HEADERS).status_code == 409
    assert (katalog / "a.txt").is_file()


# --- Kod: nazwy projektów w przestrzeni konta -----------------------------------------


def _drugie_konto(klient: TestClient) -> TestClient:
    obcy = drugi_klient(klient)
    zaloguj_przestrzen(obcy, uuid.uuid4())
    return obcy


def test_dwa_konta_moga_miec_projekt_o_tej_samej_nazwie(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog_a = z_projektem(client, settings, "sklep-demo")
    obcy = _drugie_konto(client)
    drugi = obcy.post("/api/kod/projects", json={"name": "sklep-demo"}, headers=HEADERS)
    assert drugi.status_code == 201, drugi.text
    assert drugi.json()["name"] == "sklep-demo"
    # izolacja drzew: różne katalogi, każde konto widzi swój plik
    (katalog_a / "tylko-a.txt").write_text("a", encoding="utf-8")
    assert client.get("/api/kod/projects/sklep-demo/tree").status_code == 200
    nazwy_a = {w["name"] for w in client.get("/api/kod/projects/sklep-demo/tree").json()["entries"]}
    nazwy_b = {w["name"] for w in obcy.get("/api/kod/projects/sklep-demo/tree").json()["entries"]}
    assert "tylko-a.txt" in nazwy_a and "tylko-a.txt" not in nazwy_b
    assert (
        obcy.put(
            "/api/kod/projects/sklep-demo/file",
            params={"sciezka": "tylko-b.txt"},
            json={"tresc": "b"},
            headers=HEADERS,
        ).status_code
        == 200
    )
    assert "tylko-b.txt" not in {
        w["name"] for w in client.get("/api/kod/projects/sklep-demo/tree").json()["entries"]
    }
    assert (katalog_a / "tylko-b.txt").exists() is False
    # listy projektów: każde konto ma jeden
    assert [p["name"] for p in client.get("/api/kod/projects").json()] == ["sklep-demo"]
    assert [p["name"] for p in obcy.get("/api/kod/projects").json()] == ["sklep-demo"]
    # własna nazwa dalej jest zajęta
    assert obcy.post("/api/kod/projects", json={"name": "sklep-demo"}, headers=HEADERS).status_code == 409
    assert client.post("/api/kod/projects", json={"name": "sklep-demo"}, headers=HEADERS).status_code == 409


def test_usuniecie_projektu_jednego_konta_nie_dotyka_drugiego(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog_a = z_projektem(client, settings, "wspolna")
    obcy = _drugie_konto(client)
    assert obcy.post("/api/kod/projects", json={"name": "wspolna"}, headers=HEADERS).status_code == 201
    assert obcy.delete("/api/kod/projects/wspolna", headers=HEADERS).status_code == 200
    assert katalog_a.is_dir() and client.get("/api/kod/projects/wspolna/tree").status_code == 200
    assert obcy.get("/api/kod/projects/wspolna/tree").status_code == 404
    # po usunięciu konto może założyć nazwę ponownie
    assert obcy.post("/api/kod/projects", json={"name": "wspolna"}, headers=HEADERS).status_code == 201
    # a gdy usunie właściciel katalogu głównego, projekt drugiego konta zostaje
    assert client.delete("/api/kod/projects/wspolna", headers=HEADERS).status_code == 200
    assert obcy.get("/api/kod/projects/wspolna/tree").status_code == 200
    assert obcy.post("/api/kod/projects", json={"name": "wspolna"}, headers=HEADERS).status_code == 409


def test_projekt_sprzed_przestrzeni_kont_zostaje_na_miejscu(client: TestClient, settings: Settings) -> None:  # noqa: F811
    """Migracja bez przenoszenia: katalogi i wykaz z poprzedniego układu działają bez zmian."""
    przygotuj_baze(settings)
    zaloguj(client)
    stary = settings.kod_dir / "stary"
    stary.mkdir(parents=True)
    _git(stary, "init", "-q", "-b", "main")
    (stary / "dane.txt").write_text("nie zginie", encoding="utf-8")
    assert [p["name"] for p in client.get("/api/kod/projects").json()] == ["stary"]
    obcy = _drugie_konto(client)
    assert obcy.get("/api/kod/projects").json() == []
    assert obcy.post("/api/kod/projects", json={"name": "stary"}, headers=HEADERS).status_code == 201
    assert (stary / "dane.txt").read_text(encoding="utf-8") == "nie zginie"
    assert (
        client.get("/api/kod/projects/stary/file", params={"sciezka": "dane.txt"}).json()["text"]
        == "nie zginie"
    )
    assert "dane.txt" not in {w["name"] for w in obcy.get("/api/kod/projects/stary/tree").json()["entries"]}


def test_przestrzenie_kont_na_poziomie_funkcji(settings: Settings, tmp_path) -> None:  # noqa: ANN001, F811
    import uuid

    from nexus.agent import spaces as p

    a, b = uuid.uuid4(), uuid.uuid4()
    pa = p.zarezerwuj_projekt(settings, "x", a)
    pb = p.zarezerwuj_projekt(settings, "x", b)
    assert pa != pb and pa.is_dir() and pb.is_dir()
    assert p.projekt_konta(settings, "x", a) == pa and p.projekt_konta(settings, "x", b) == pb
    assert p.projekty_konta(settings, a) == [pa] and p.projekty_konta(settings, b) == [pb]
    assert p.existing_project(settings, "x", uuid.uuid4()) is None
    assert p.klucz_projektu(settings, pa) != p.klucz_projektu(settings, pb)
    # płaski projekt nazwany jak klucz cudzego projektu nie dzieli z nim katalogu terminala
    podszyty = p.zarezerwuj_projekt(settings, f"{b}-x", a)
    assert p.klucz_projektu(settings, podszyty) != p.klucz_projektu(settings, pb)
    import pytest as _pytest

    with _pytest.raises(p.WorkspaceError):
        p.zarezerwuj_projekt(settings, "x", a)
    with _pytest.raises(p.WorkspaceError):
        p.zarezerwuj_projekt(settings, "../x", a)


def test_usuniecie_konta_kasuje_tylko_jego_projekty(settings: Settings) -> None:  # noqa: F811
    import uuid

    from nexus.agent import spaces as p
    from nexus.deletion_accounts import _usun_projekty

    a, b = uuid.uuid4(), uuid.uuid4()
    pa = p.zarezerwuj_projekt(settings, "x", a)
    pb = p.zarezerwuj_projekt(settings, "x", b)
    _usun_projekty(settings, b)
    assert pa.is_dir() and not pb.exists()
    assert p.projekt_konta(settings, "x", a) == pa
    _usun_projekty(settings, a)
    assert not pa.exists()
    assert p.zarezerwuj_projekt(settings, "x", b).is_dir()


# --- Kod: dwie sesje w jednym projekcie ---------------------------------------

import uuid as _uuid  # noqa: E402

from nexus.agent.runner import AgentRunner, BladZlecenia  # noqa: E402


def _sesja(klient: TestClient, tryb: str, tytul: str = "Sesja", nazwa: str = PROJEKT):  # noqa: ANN202
    return klient.post(
        f"/api/kod/projects/{nazwa}/conversations", json={"title": tytul, "tryb": tryb}, headers=HEADERS
    )


def _opcje(ustawienia: Settings, meta: dict) -> object:  # noqa: F811
    """``AgentRunner._options`` bez uruchamiania silnika: liczy się tylko ustawienie katalogu."""
    from nexus.db import ADMIN_OWNER

    runner = object.__new__(AgentRunner)
    runner._settings = ustawienia  # type: ignore[attr-defined]
    return runner._options("code", meta, False, ADMIN_OWNER)  # type: ignore[attr-defined]


def _rozmowa_meta(klient: TestClient, ustawienia: Settings, identyfikator: str) -> dict:  # noqa: F811
    import asyncio

    from nexus.db import Conversation, Database

    async def run() -> dict:
        baza = Database(ustawienia.database_url)
        async with baza.session() as sesja:
            rozmowa = await sesja.get(Conversation, _uuid.UUID(identyfikator))
            meta = dict(rozmowa.meta)
        await baza.close()
        return meta

    return asyncio.run(run())


def test_sesja_wspolna_nie_zaklada_drzewa(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    odp = _sesja(client, "wspolne")
    assert odp.status_code == 201, odp.text
    assert odp.json()["tryb"] == "wspolne" and odp.json()["drzewo"] == "" and odp.json()["galaz"] == "main"
    assert not (katalog / ".nexus-sesje").exists()


def test_sesja_z_drzewem_zaklada_worktree_i_galaz(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    odp = _sesja(client, "drzewo")
    assert odp.status_code == 201, odp.text
    dane = odp.json()
    assert dane["tryb"] == "drzewo"
    assert dane["galaz"].startswith("nexus/sesja-") and dane["drzewo"].startswith(".nexus-sesje/")
    drzewo = katalog / dane["drzewo"]
    assert (drzewo / "README.md").is_file() and (drzewo / ".git").is_file()
    galezie = subprocess.run(
        ["git", "-C", str(katalog), "branch", "--list", dane["galaz"]], capture_output=True, text=True
    ).stdout
    assert dane["galaz"] in galezie
    # .nexus-sesje nie jest widoczne w drzewie, zmianach, ZIP-ie, wyszukiwaniu ani podglądzie
    nazwy = {w["name"] for w in client.get(f"/api/kod/projects/{PROJEKT}/tree").json()["entries"]}
    assert ".nexus-sesje" not in nazwy
    assert client.get(f"/api/kod/projects/{PROJEKT}/git/status").json()["changes"] == []
    assert client.get(f"/api/kod/projects/{PROJEKT}/search", params={"q": PROJEKT}).json() == [
        {"sciezka": "README.md", "wiersz": 1, "tekst": f"# {PROJEKT}"}
    ]
    assert client.get(f"/api/kod/projects/{PROJEKT}/preview/{dane['drzewo']}/README.md").status_code == 404
    import io
    import zipfile

    for parametry in ({}, {"git": "1"}):
        zawartosc = client.get(f"/api/kod/projects/{PROJEKT}/zip", params=parametry).content
        assert not [n for n in zipfile.ZipFile(io.BytesIO(zawartosc)).namelist() if ".nexus-sesje" in n]
    assert (
        client.put(
            f"/api/kod/projects/{PROJEKT}/file",
            params={"sciezka": f"{dane['drzewo']}/x.txt"},
            json={"tresc": "x"},
            headers=HEADERS,
        ).status_code
        == 403
    )
    # sesja pojawia się na liście z gałęzią
    lista = client.get(f"/api/kod/projects/{PROJEKT}/conversations").json()
    assert lista[0]["galaz"] == dane["galaz"] and lista[0]["tryb"] == "drzewo"


def test_dwa_przebiegi_nie_dziela_katalogu(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    a = _sesja(client, "drzewo", "A").json()
    b = _sesja(client, "drzewo", "B").json()
    wspolna = _sesja(client, "wspolne", "C").json()
    ka = _opcje(settings, _rozmowa_meta(client, settings, a["id"])).workspace
    kb = _opcje(settings, _rozmowa_meta(client, settings, b["id"])).workspace
    kc = _opcje(settings, _rozmowa_meta(client, settings, wspolna["id"])).workspace
    assert len({ka, kb, kc}) == 3
    assert ka == (katalog / a["drzewo"]).resolve() and kb == (katalog / b["drzewo"]).resolve()
    assert kc == katalog
    # zapis jednej sesji nie zmienia plików drugiej ani wspólnego katalogu
    (ka / "z-a.txt").write_text("a", encoding="utf-8")
    assert not (kb / "z-a.txt").exists() and not (katalog / "z-a.txt").exists()
    # w piaskownicy drzewo dostaje zapis do .git projektu (obiekty i gałęzie)
    assert (
        _opcje(settings, _rozmowa_meta(client, settings, a["id"])).git_projektu == katalog.resolve() / ".git"
    )
    assert _opcje(settings, _rozmowa_meta(client, settings, wspolna["id"])).git_projektu is None


def test_metadane_drzewa_nie_wskazuja_poza(client: TestClient, settings: Settings) -> None:  # noqa: F811
    z_projektem(client, settings)
    for zla in ("../../etc", "/etc", ".nexus-sesje/../../x", "inny/katalog"):
        with __import__("pytest").raises(BladZlecenia):
            _opcje(settings, {"mode": "code", "workspace": PROJEKT, "drzewo": zla})
    with __import__("pytest").raises(BladZlecenia, match="nie istnieje"):
        _opcje(settings, {"mode": "code", "workspace": PROJEKT, "drzewo": f".nexus-sesje/{_uuid.uuid4()}"})


def test_scalenie_bez_konfliktu(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    sesja = _sesja(client, "drzewo", "Nowa funkcja").json()
    drzewo = katalog / sesja["drzewo"]
    (drzewo / "funkcja.py").write_text(
        "print(1)\n", encoding="utf-8"
    )  # niezatwierdzone – scalenie je obejmie
    odp = client.post(f"/api/kod/projects/{PROJEKT}/conversations/{sesja['id']}/merge", headers=HEADERS)
    assert odp.status_code == 200, odp.text
    assert odp.json()["scalono"] is True and odp.json()["konflikty"] == []
    assert (katalog / "funkcja.py").read_text(encoding="utf-8") == "print(1)\n"
    log = subprocess.run(
        ["git", "-C", str(katalog), "log", "--merges", "--format=%s"], capture_output=True, text=True
    ).stdout
    assert "Scalenie sesji „Nowa funkcja”" in log
    # kolejne scalenie bez zmian też się udaje
    assert (
        client.post(f"/api/kod/projects/{PROJEKT}/conversations/{sesja['id']}/merge", headers=HEADERS).json()[
            "scalono"
        ]
        is True
    )


def test_scalenie_z_konfliktem_przerywa_i_podaje_pliki(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    (katalog / "wspolny.txt").write_text("linia\n", encoding="utf-8")
    _git(katalog, "add", "wspolny.txt")
    _git(katalog, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "wspólny")
    sesja = _sesja(client, "drzewo", "Konflikt").json()
    drzewo = katalog / sesja["drzewo"]
    (drzewo / "wspolny.txt").write_text("wersja sesji\n", encoding="utf-8")
    (katalog / "wspolny.txt").write_text("wersja projektu\n", encoding="utf-8")
    _git(katalog, "add", "wspolny.txt")
    _git(katalog, "-c", "user.name=t", "-c", "user.email=t@t", "commit", "-q", "-m", "projekt")
    odp = client.post(f"/api/kod/projects/{PROJEKT}/conversations/{sesja['id']}/merge", headers=HEADERS)
    assert odp.status_code == 200, odp.text
    assert odp.json()["scalono"] is False and odp.json()["konflikty"] == ["wspolny.txt"]
    # projekt bez śladów po scalaniu
    assert (katalog / "wspolny.txt").read_text(encoding="utf-8") == "wersja projektu\n"
    assert client.get(f"/api/kod/projects/{PROJEKT}/git/status").json()["changes"] == []
    assert not (katalog / ".git" / "MERGE_HEAD").exists()


def test_scal_dla_sesji_wspolnej_i_cudzej(client: TestClient, settings: Settings) -> None:  # noqa: F811
    z_projektem(client, settings)
    wspolna = _sesja(client, "wspolne").json()
    assert (
        client.post(
            f"/api/kod/projects/{PROJEKT}/conversations/{wspolna['id']}/merge", headers=HEADERS
        ).status_code
        == 400
    )
    assert (
        client.post(
            f"/api/kod/projects/{PROJEKT}/conversations/{_uuid.uuid4()}/merge", headers=HEADERS
        ).status_code
        == 404
    )
    drzewo = _sesja(client, "drzewo").json()
    obcy = _drugie_konto(client)
    assert obcy.post("/api/kod/projects", json={"name": PROJEKT}, headers=HEADERS).status_code == 201
    assert (
        obcy.post(
            f"/api/kod/projects/{PROJEKT}/conversations/{drzewo['id']}/merge", headers=HEADERS
        ).status_code
        == 404
    )


def test_scal_czeka_na_koniec_przebiegu_sesji(client: TestClient, settings: Settings) -> None:  # noqa: F811
    z_projektem(client, settings)
    sesja = _sesja(client, "drzewo", "Pracuje").json()
    _przebieg_dla(settings, sesja["id"])
    odp = client.post(f"/api/kod/projects/{PROJEKT}/conversations/{sesja['id']}/merge", headers=HEADERS)
    assert odp.status_code == 409


def _przebieg_dla(ustawienia: Settings, identyfikator: str) -> None:  # noqa: F811
    import asyncio

    from nexus.db import Database, Run

    async def run() -> None:
        baza = Database(ustawienia.database_url)
        async with baza.session() as sesja:
            sesja.add(Run(conversation_id=_uuid.UUID(identyfikator), status="running"))
        await baza.close()

    asyncio.run(run())


def test_blokada_w_trybie_wspolnym_daje_409_i_tryb_przegladu(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    pierwsza = _sesja(client, "wspolne", "Pierwsza").json()
    druga = _sesja(client, "wspolne", "Druga").json()
    osobna = _sesja(client, "drzewo", "Osobna").json()
    (katalog / "a.txt").write_text("x", encoding="utf-8")
    _przebieg_dla(settings, pierwsza["id"])
    # druga sesja we wspólnym drzewie nie może zlecić pracy
    odp = client.post(
        f"/api/conversations/{druga['id']}/messages", json={"text": "zmień coś"}, headers=HEADERS
    )
    assert odp.status_code == 409, odp.text
    assert "W projekcie pracuje sesja „Pierwsza”" in odp.json()["detail"]
    # sesja z osobnym drzewem nie jest blokowana (poza limitem zadań planu, który nie dotyczy tego testu)
    osobna_odp = client.post(
        f"/api/conversations/{osobna['id']}/messages", json={"text": "zmień coś"}, headers=HEADERS
    )
    assert "W projekcie pracuje sesja" not in (osobna_odp.text if osobna_odp.status_code == 409 else "")
    # zapis z okna do wspólnego katalogu też czeka
    zapis = client.put(
        f"/api/kod/projects/{PROJEKT}/file",
        params={"sciezka": "a.txt"},
        json={"tresc": "y"},
        headers={**HEADERS, "If-Match": sha("x")},
    )
    assert zapis.status_code == 409
    # przebieg sesji z osobnym drzewem nie blokuje wspólnego katalogu
    assert (katalog / "a.txt").read_text(encoding="utf-8") == "x"


def test_osobne_drzewo_nie_blokuje_wspolnego(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    osobna = _sesja(client, "drzewo", "Osobna").json()
    (katalog / "a.txt").write_text("x", encoding="utf-8")
    _przebieg_dla(settings, osobna["id"])
    zapis = client.put(
        f"/api/kod/projects/{PROJEKT}/file",
        params={"sciezka": "a.txt"},
        json={"tresc": "y"},
        headers={**HEADERS, "If-Match": sha("x")},
    )
    assert zapis.status_code == 200, zapis.text


def test_usuniecie_sesji_usuwa_drzewo_i_galaz(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    sesja = _sesja(client, "drzewo", "Do usunięcia").json()
    drzewo = katalog / sesja["drzewo"]
    assert drzewo.is_dir()
    assert client.delete(f"/api/conversations/{sesja['id']}", headers=HEADERS).status_code == 200
    assert not drzewo.exists()
    galezie = subprocess.run(
        ["git", "-C", str(katalog), "branch", "--list", "nexus/*"], capture_output=True, text=True
    ).stdout
    assert galezie.strip() == ""
    assert (
        subprocess.run(
            ["git", "-C", str(katalog), "worktree", "list"], capture_output=True, text=True
        ).stdout.count("\n")
        == 1
    )


def test_drzewo_wymaga_repozytorium_z_commitem(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    (katalog / ".git" / "HEAD").write_text("ref: refs/heads/nieistniejaca\n", encoding="utf-8")
    odp = _sesja(client, "drzewo")
    assert odp.status_code == 422
    assert str(katalog) not in odp.text
    assert _sesja(client, "nie-tryb").status_code == 422


def test_tworzenie_drzew_rownolegle(client: TestClient, settings: Settings) -> None:  # noqa: F811
    from concurrent.futures import ThreadPoolExecutor

    z_projektem(client, settings)
    with ThreadPoolExecutor(4) as pula:
        wyniki = list(pula.map(lambda i: _sesja(client, "drzewo", f"S{i}").status_code, range(4)))
    assert wyniki == [201] * 4
    assert len({s["drzewo"] for s in client.get(f"/api/kod/projects/{PROJEKT}/conversations").json()}) == 4


# --- pobieranie plików i archiwum ZIP (przeglądarka plików Kodu) ----------------------------------


def test_pobranie_pliku_i_archiwum_zip_omijaja_git_dowiazania_i_katalog_poza_projektem(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    import io
    import zipfile

    katalog = z_projektem(client, settings)
    (katalog / "src").mkdir()
    (katalog / "src/app.py").write_text("print('Zażółć')\n", encoding="utf-8")
    (katalog / ".nexus-sesje").mkdir()
    (katalog / ".nexus-sesje/wewnetrzny.txt").write_text("sesja", encoding="utf-8")
    poza = katalog.parent / "poza.txt"
    poza.write_text("tajne", encoding="utf-8")
    (katalog / "link.txt").symlink_to(poza)
    baza = f"/api/kod/projects/{PROJEKT}"

    plik = client.get(f"{baza}/download", params={"sciezka": "src/app.py"})
    assert plik.status_code == 200 and plik.content == "print('Zażółć')\n".encode()
    assert "app.py" in plik.headers["content-disposition"]
    assert client.get(f"{baza}/download", params={"sciezka": "src"}).status_code == 404
    assert client.get(f"{baza}/download", params={"sciezka": "brak.txt"}).status_code == 404
    for sciezka in ("../poza.txt", "/etc/passwd", "a/../../poza.txt", "link.txt"):
        assert client.get(f"{baza}/download", params={"sciezka": sciezka}).status_code in (400, 404), sciezka

    archiwum = client.get(f"{baza}/zip")
    assert archiwum.status_code == 200 and archiwum.headers["content-type"] == "application/zip"
    nazwy = zipfile.ZipFile(io.BytesIO(archiwum.content)).namelist()
    assert f"{PROJEKT}/src/app.py" in nazwy
    zabronione = ("/.git/", ".nexus-sesje", "link.txt")
    assert not any(fragment in nazwa for nazwa in nazwy for fragment in zabronione)

    z_historia = client.get(f"{baza}/zip", params={"git": 1})
    nazwy_z_git = zipfile.ZipFile(io.BytesIO(z_historia.content)).namelist()
    assert any("/.git/" in nazwa for nazwa in nazwy_z_git)
    assert not any(".nexus-sesje" in nazwa for nazwa in nazwy_z_git)


# --- Kod: granica piaskownicy wokół repozytorium projektu (audyt 2026-10-03) -------------------

import os  # noqa: E402

from nexus.agent import sessions_code as sesje_kodu  # noqa: E402


def test_drzewo_odrzuca_git_projektu_bedacy_dowiazaniem(client: TestClient, settings: Settings) -> None:  # noqa: F811
    """``.git`` podmieniony z terminala dowiązaniem nie trafia do piaskownicy jako katalog do zapisu."""
    katalog = z_projektem(client, settings)
    sesja = _sesja(client, "drzewo").json()
    meta = _rozmowa_meta(client, settings, sesja["id"])
    obcy = settings.data_dir / "obcy-katalog"
    obcy.mkdir(parents=True)
    (katalog / ".git").rename(katalog / ".git-projektu")
    (katalog / ".git").symlink_to(obcy, target_is_directory=True)
    with pytest.raises(BladZlecenia, match="uszkodzone"):
        _opcje(settings, meta)


def test_katalog_sesji_otwierany_bez_dowiazan(tmp_path: Path) -> None:
    projekt = tmp_path / "projekt"
    obcy = tmp_path / "obcy"
    (obcy / "sesja").mkdir(parents=True)
    projekt.mkdir()
    (projekt / sesje_kodu.KATALOG_SESJI).symlink_to(obcy, target_is_directory=True)
    with pytest.raises(sesje_kodu.SesjaError):
        sesje_kodu.otworz_katalog(projekt, f"{sesje_kodu.KATALOG_SESJI}/sesja")


def _repozytorium(projekt: Path) -> None:
    def g(*argumenty: str) -> None:
        subprocess.run(
            ["git", "-c", "user.name=t", "-c", "user.email=t@example.com", "-C", str(projekt), *argumenty],
            check=True,
            capture_output=True,
            env={"PATH": os.environ["PATH"], "GIT_CONFIG_GLOBAL": "/dev/null", "GIT_CONFIG_NOSYSTEM": "1"},
        )

    projekt.mkdir()
    g("init", "-q", "-b", "main")
    (projekt / "README.md").write_text("pierwsza\n", encoding="utf-8")
    g("add", "README.md")
    g("commit", "-q", "-m", "start")
    (projekt / "README.md").write_text("druga\n", encoding="utf-8")


@pytest.mark.parametrize("w_piaskownicy", [True, False], ids=["piaskownica", "bez-piaskownicy"])
def test_git_serwera_nie_uruchamia_programu_z_konfiguracji_projektu(
    tmp_path: Path,
    settings: Settings,  # noqa: F811
    w_piaskownicy: bool,
) -> None:
    """Program wskazany w ``.git/config`` (zewnętrzny diff) nie działa z prawami usługi Nexusa."""
    import asyncio

    from fastapi import HTTPException

    from nexus.agent import sandbox as piaskownica
    from nexus.api.modules.code import run_git

    if w_piaskownicy and not piaskownica.dostepna():
        pytest.skip("bwrap niedostępny")
    ustawienia = settings.model_copy(update={"agent_piaskownica": w_piaskownicy})
    projekt = tmp_path / "projekt"
    _repozytorium(projekt)
    znacznik = tmp_path / "znacznik"
    program = tmp_path / "program.sh"
    program.write_text(f"#!/bin/sh\necho uruchomiono > {znacznik}\n", encoding="utf-8")
    program.chmod(0o755)
    subprocess.run(["git", "-C", str(projekt), "config", "diff.external", str(program)], check=True)
    if w_piaskownicy:
        asyncio.run(run_git(ustawienia, projekt, "diff", "HEAD", check=False))
    else:
        with pytest.raises(HTTPException, match="diff.external"):
            asyncio.run(run_git(ustawienia, projekt, "diff", "HEAD", check=False))
    assert not znacznik.exists()


def test_wykluczenie_sesji_nie_pisze_przez_dowiazanie(tmp_path: Path) -> None:
    projekt = tmp_path / "projekt"
    (projekt / ".git").mkdir(parents=True)
    obcy = tmp_path / "obcy"
    obcy.mkdir()
    (projekt / ".git" / "info").symlink_to(obcy, target_is_directory=True)
    with pytest.raises(sesje_kodu.SesjaError):
        sesje_kodu._wyklucz_katalog_sesji(projekt)
    assert not (obcy / "exclude").exists()


def test_galaz_projektu_nie_czyta_pliku_spoza_repozytorium(tmp_path: Path) -> None:
    from nexus.api.modules.code import _branch

    projekt = tmp_path / "projekt"
    (projekt / ".git").mkdir(parents=True)
    poza = tmp_path / "poza.txt"
    poza.write_text("tajna-wartosc-uslugi\n", encoding="utf-8")
    (projekt / ".git" / "HEAD").symlink_to(poza)
    assert _branch(projekt) == ""


# --- Kod: klonowanie repozytoriów — SSRF, brak piaskownicy, podgląd z tokenem ------------------

from nexus.agent.spaces import WorkspaceError  # noqa: E402
from nexus.api.modules import code as kod_api  # noqa: E402
from nexus.api.modules.code import validate_clone_url  # noqa: E402
from nexus.research import web as research_web  # noqa: E402


def _atrapa_dns(mapa: dict[str, list[str]]):  # noqa: ANN202
    """Resolver z ustalonymi odpowiedziami; nieznana nazwa to błąd rozwiązywania."""

    def resolve(host: str, port: int) -> list[str]:
        if host not in mapa:
            raise research_web.FetchError(f"Nie można odnaleźć serwera {host}.")
        return mapa[host]

    return resolve


@pytest.mark.parametrize("host", ["127.1", "0x7f.1", "0x7f.0.0.1", "2130706433", "017700000001", "10.1"])
def test_adres_klonu_odrzuca_nietypowe_zapisy_liczbowe(host: str) -> None:
    # Odmowa już przy samej składni, bez rozwiązywania nazwy (resolver nie jest potrzebny).
    with pytest.raises(WorkspaceError, match="lokalny"):
        validate_clone_url(f"https://{host}/r.git")


def test_adres_klonu_odrzuca_nazwe_rozwiazywana_na_adres_lokalny() -> None:
    dns = _atrapa_dns({"localtest.example": ["127.0.0.1"], "mieszany.example": ["8.8.8.8", "10.0.0.7"]})
    for host in ("localtest.example", "mieszany.example"):
        with pytest.raises(WorkspaceError, match="lokalny"):
            validate_clone_url(f"https://{host}/r.git", dns)


def test_adres_klonu_zglasza_nierozwiazywalna_nazwe() -> None:
    with pytest.raises(WorkspaceError, match="Nie można rozwiązać adresu repozytorium."):
        validate_clone_url("https://brak.example/r.git", _atrapa_dns({}))


def test_adres_klonu_przepuszcza_nazwe_publiczna() -> None:
    dns = _atrapa_dns({"git.example": ["8.8.8.8"]})
    assert validate_clone_url("https://git.example/r.git", dns) == "https://git.example/r.git"
    assert validate_clone_url("https://8.8.8.8/r.git") == "https://8.8.8.8/r.git"


def test_klon_bez_piaskownicy_odmowa_dla_konta_klienta(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    z_projektem(client, settings)
    monkeypatch.setattr(kod_api, "piaskownica_wlaczona", lambda _ustawienia: False)
    obcy = _drugie_konto(client)
    odp = obcy.post(
        "/api/kod/projects", json={"repo_url": "https://example.com/zespol/r.git"}, headers=HEADERS
    )
    assert odp.status_code == 503, odp.text
    assert "brak piaskownicy" in odp.json()["detail"]
    # Odmowa przed założeniem katalogu: konto nie ma żadnego projektu.
    assert obcy.get("/api/kod/projects").json() == []


def test_klon_bez_piaskownicy_wlasciciel_sprawdza_dns_i_wylacza_przekierowania(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    z_projektem(client, settings)
    monkeypatch.setattr(kod_api, "piaskownica_wlaczona", lambda _ustawienia: False)
    monkeypatch.setattr(
        research_web,
        "system_resolve",
        _atrapa_dns({"wewnetrzny.example": ["127.0.0.1"], "git.example": ["8.8.8.8"]}),
    )
    odp = client.post(
        "/api/kod/projects", json={"repo_url": "https://wewnetrzny.example/r.git"}, headers=HEADERS
    )
    assert odp.status_code == 422 and "lokalny" in odp.json()["detail"]
    argumenty: list[str] = []

    async def atrapa_git(_ustawienia, _katalog, *args, **_kwargs):  # noqa: ANN001, ANN202
        argumenty.extend(args)
        return 0, b"", ""

    monkeypatch.setattr(kod_api, "run_git", atrapa_git)
    odp = client.post("/api/kod/projects", json={"repo_url": "https://git.example/r.git"}, headers=HEADERS)
    assert odp.status_code == 201, odp.text
    assert "http.followRedirects=false" in argumenty and "clone" in argumenty


def test_podglad_z_tokenem_nie_podaje_plikow_env(client: TestClient, settings: Settings) -> None:  # noqa: F811
    katalog = z_projektem(client, settings)
    (katalog / "index.html").write_text("<p>ramka</p>", encoding="utf-8")
    (katalog / ".env").write_text("SEKRET=1", encoding="utf-8")
    (katalog / ".env.local").write_text("SEKRET=2", encoding="utf-8")
    (katalog / "sub").mkdir()
    (katalog / "sub/.ENV").write_text("SEKRET=3", encoding="utf-8")
    odpowiedz = client.get(f"/api/kod/projects/{PROJEKT}/preview-address").json()
    assert odpowiedz["wygasa_za_s"] == kod_api.PODGLAD_WAZNOSC_S == 3600
    adres = odpowiedz["adres"]
    bez_sesji = drugi_klient(client)
    assert bez_sesji.get(adres + "index.html").status_code == 200
    for sciezka in (".env", ".env.local", "sub/.ENV"):
        assert bez_sesji.get(adres + sciezka).status_code == 404, sciezka

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
