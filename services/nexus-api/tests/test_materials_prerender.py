# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_materials_prerender.py
# Responsibility:   Implements test_materials_prerender.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Prerender po publikacji materiału (``nexus.portal.prerender``) i kontrola ``tools/nexus/seo/raw.py``.

Skryptu Node nie uruchamiamy: polecenie zastępuje atrapa w Pythonie, która zapisuje pliki tak jak
``frontend/scripts/prerender.ts`` i wypisuje to samo podsumowanie.
"""

from __future__ import annotations

import asyncio
import importlib.util
import json
import sys
import textwrap
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from product_root import product_root
from session_help import zaloguj_administratora

from nexus import cli
from nexus.api.app import create_app
from nexus.config import Settings
from nexus.db import Database
from nexus.portal import prerender

HASLO = "bardzo-tajne-haslo-2026"
HEADERS = {"X-Nexus-Request": "1"}
KORZEN = product_root()

ATRAPA = textwrap.dedent(
    """
    import sys
    from pathlib import Path

    wyjscie = Path(sys.argv[1])
    adresy = sys.argv[2:] or ["/", "/portal/cennik"]
    for adres in adresy:
        plik = wyjscie / adres.strip("/") / "index.html"
        plik.parent.mkdir(parents=True, exist_ok=True)
        plik.write_text("<html>atrapa " + adres + "</html>", encoding="utf-8")
    print(f"prerender: zapisano {len(adresy)}, błędów 0, adresów {len(adresy)}")
    """
)


@pytest.fixture
def ustawienia(tmp_path: Path) -> Settings:
    (tmp_path / "static").mkdir()
    (tmp_path / "static" / "index.html").write_text("<html><body>powłoka</body></html>", encoding="utf-8")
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
        qdrant_url="http://127.0.0.1:1",
    )


@pytest.fixture
def atrapa(tmp_path: Path) -> Path:
    plik = tmp_path / "atrapa.py"
    plik.write_text(ATRAPA, encoding="utf-8")
    return plik


def _polecenie(atrapa: Path, ustawienia: Settings, *adresy: str) -> list[str]:
    return [sys.executable, str(atrapa), str(prerender.katalog_danych(ustawienia)), *adresy]


# --- uruchomienie ----------------------------------------------------------------------------------


def test_uruchom_zapisuje_pliki_w_katalogu_danych_z_odciskiem_powloki(
    ustawienia: Settings, atrapa: Path
) -> None:
    wynik = asyncio.run(
        prerender.uruchom(
            ustawienia,
            "http://127.0.0.1:1",
            ["/portal/blog/x"],
            polecenie=_polecenie(atrapa, ustawienia, "/portal/blog/x"),
        )
    )

    assert wynik.ok and not wynik.pominiety and wynik.zapisane == 1
    katalog = prerender.katalog_danych(ustawienia)
    assert (katalog / "portal" / "blog" / "x" / "index.html").read_text(
        encoding="utf-8"
    ) == "<html>atrapa /portal/blog/x</html>"
    assert prerender.katalogi_prerenderu(ustawienia, ustawienia.static_dir)[0] == katalog


def test_zmiana_powloki_czysci_pliki_poprzedniego_wydania(ustawienia: Settings, atrapa: Path) -> None:
    polecenie = _polecenie(atrapa, ustawienia, "/portal/blog/x")
    asyncio.run(prerender.uruchom(ustawienia, "http://x", polecenie=polecenie))
    katalog = prerender.katalog_danych(ustawienia)
    (katalog / "portal" / "stary").mkdir(parents=True)
    (katalog / "portal" / "stary" / "index.html").write_text("stary", encoding="utf-8")

    # To samo wydanie: plik z poprzedniego uruchomienia zostaje.
    asyncio.run(prerender.uruchom(ustawienia, "http://x", polecenie=polecenie))
    assert (katalog / "portal" / "stary" / "index.html").exists()

    # Nowa powłoka (inne skróty skryptów): katalog danych przestaje obowiązywać i jest czyszczony.
    (ustawienia.static_dir / "index.html").write_text("<html>nowa</html>", encoding="utf-8")
    assert prerender.katalogi_prerenderu(ustawienia, ustawienia.static_dir) == [
        ustawienia.static_dir / "prerender"
    ]
    asyncio.run(prerender.uruchom(ustawienia, "http://x", polecenie=polecenie))
    assert not (katalog / "portal" / "stary").exists()
    assert (katalog / "portal" / "blog" / "x" / "index.html").exists()


def test_bledny_skrypt_nie_rzuca_wyjatku(ustawienia: Settings, tmp_path: Path) -> None:
    zly = tmp_path / "zly.py"
    zly.write_text(
        "import sys\nprint('prerender: zapisano 1, błędów 2, adresów 3')\nsys.exit(1)\n", encoding="utf-8"
    )
    wynik = asyncio.run(prerender.uruchom(ustawienia, "http://x", polecenie=[sys.executable, str(zly)]))
    assert not wynik.ok and not wynik.pominiety
    assert wynik.zapisane == 1 and "błędów 2" in wynik.komunikat


def test_przekroczenie_limitu_przerywa_skrypt(ustawienia: Settings, tmp_path: Path) -> None:
    wolny = tmp_path / "wolny.py"
    wolny.write_text("import time\ntime.sleep(30)\n", encoding="utf-8")
    wynik = asyncio.run(
        prerender.uruchom(ustawienia, "http://x", polecenie=[sys.executable, str(wolny)], limit_s=0.5)
    )
    assert not wynik.ok and "przerwany" in wynik.komunikat


def test_brak_srodowiska_to_ostrzezenie_bez_bledu(
    ustawienia: Settings, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture, tmp_path: Path
) -> None:
    monkeypatch.setattr(prerender, "_KORZEN_KODU", tmp_path / "brak")
    with caplog.at_level("WARNING"):
        wynik = asyncio.run(prerender.uruchom(ustawienia, "http://x"))
    assert wynik.pominiety and not wynik.ok
    assert "brak środowiska prerenderu" in wynik.komunikat
    assert "Prerender pominięty" in caplog.text


def test_srodowisko_wynika_z_static_dir_a_nie_z_polozenia_modulu(
    ustawienia: Settings, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    """Polecenie administracyjne działa z ``site-packages`` wydania: ``__file__`` nie wskazuje wydania."""
    monkeypatch.setattr(prerender, "_KORZEN_KODU", tmp_path / "site-packages" / "daleko")
    wydanie = tmp_path / "wydanie"
    frontend = wydanie / "zrodla" / "apps" / "nexus-web"
    (frontend / "scripts").mkdir(parents=True)
    (frontend / "scripts" / "prerender.ts").write_text("", encoding="utf-8")
    (frontend / "dist-ssr").mkdir()
    (frontend / "dist-ssr" / "entry-server.js").write_text("", encoding="utf-8")
    (frontend / "node_modules" / "jsdom").mkdir(parents=True)
    (wydanie / "apps" / "nexus-web" / "dist").mkdir(parents=True)

    kandydaci = prerender.katalogi_frontendu(wydanie / "apps" / "nexus-web" / "dist")

    assert kandydaci[0] == frontend
    assert prerender._frontend(kandydaci) == frontend
    assert prerender._frontend(prerender.katalogi_frontendu(ustawienia.static_dir)) is None


def test_brak_node_to_ostrzezenie(ustawienia: Settings, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(prerender, "_node", lambda: None)
    wynik = asyncio.run(prerender.uruchom(ustawienia, "http://x"))
    assert wynik.pominiety and "brak Node" in wynik.komunikat


def test_polecenie_ma_dist_ssr_baze_wyjscie_i_powtarzane_sciezki() -> None:
    wiersz = prerender.polecenie_prerenderu(
        Path("/n/node"), Path("/f"), Path("/s"), Path("/d/prerender"), "http://127.0.0.1:8930", ["/a", "/b"]
    )
    assert wiersz[:2] == ["/n/node", "/f/scripts/prerender.ts"]
    assert wiersz[wiersz.index("--dist") + 1] == "/s"
    assert wiersz[wiersz.index("--ssr") + 1] == "/f/dist-ssr"
    assert wiersz[wiersz.index("--wyjscie") + 1] == "/d/prerender"
    assert [wiersz[i + 1] for i, w in enumerate(wiersz) if w == "--sciezka"] == ["/a", "/b"]


def test_adres_tresci_i_baza_instancji(monkeypatch: pytest.MonkeyPatch) -> None:
    assert prerender.adres_tresci("blog", "x") == "/portal/blog/x"
    assert prerender.adres_tresci("strona", "regulamin") == "/portal/s/regulamin"
    monkeypatch.delenv(prerender.ZMIENNA_BAZY, raising=False)
    assert prerender.baza_instancji(("127.0.0.1", 8930)) == "http://127.0.0.1:8930"
    assert prerender.baza_instancji(("testserver", 80)) is None
    assert prerender.baza_instancji(None) is None
    monkeypatch.setenv(prerender.ZMIENNA_BAZY, "http://127.0.0.1:19310/")
    assert prerender.baza_instancji(("testserver", 80)) == "http://127.0.0.1:19310"
    assert prerender.baza_dla_polecenia() == "http://127.0.0.1:19310"


# --- publikacja z panelu ---------------------------------------------------------------------------


@pytest.fixture
def klient(ustawienia: Settings, monkeypatch: pytest.MonkeyPatch) -> Iterator[TestClient]:
    monkeypatch.setenv("DANACO_NEXUS_1_PORTAL_PUBLIC_URL", "https://danaco-nexus.pl")

    async def ustaw() -> None:
        baza = Database(ustawienia.database_url)
        await baza.create_schema()
        await baza.close()

    asyncio.run(ustaw())
    with TestClient(create_app(ustawienia)) as k:
        zaloguj_administratora(k)
        yield k


@pytest.fixture
def zaplanowane(monkeypatch: pytest.MonkeyPatch) -> list[list[str]]:
    wywolania: list[list[str]] = []

    def udawaj(_ustawienia: Settings, baza: str | None, sciezki: Any) -> None:
        wywolania.append([baza or "", *sciezki])

    monkeypatch.setenv(prerender.ZMIENNA_BAZY, "http://127.0.0.1:8930")
    monkeypatch.setattr(prerender, "zaplanuj", udawaj)
    return wywolania


def _utworz(klient: TestClient, **pola: Any) -> dict[str, Any]:
    dane = {"kind": "blog", "title": "Wpis o pompach", "body": "Treść wpisu."} | pola
    odpowiedz = klient.post("/api/portal/admin/contents", json=dane, headers=HEADERS)
    assert odpowiedz.status_code == 201, odpowiedz.text
    return odpowiedz.json()


def test_publikacja_z_panelu_uruchamia_prerender_adresu(
    klient: TestClient, zaplanowane: list[list[str]]
) -> None:
    wpis = _utworz(klient)
    assert zaplanowane == []  # szkic nie ma czego prerenderować

    odpowiedz = klient.post(
        f"/api/portal/admin/contents/{wpis['id']}/publication",
        json={"status": "opublikowany"},
        headers=HEADERS,
    )

    assert odpowiedz.status_code == 200
    assert zaplanowane == [
        ["http://127.0.0.1:8930", f"/portal/blog/{wpis['slug']}", "/portal", "/portal/blog"]
    ]


def test_wycofanie_i_usuniecie_odswiezaja_tylko_listy(
    klient: TestClient, zaplanowane: list[list[str]]
) -> None:
    wpis = _utworz(klient, status="opublikowany")
    zaplanowane.clear()
    klient.post(
        f"/api/portal/admin/contents/{wpis['id']}/publication", json={"status": "szkic"}, headers=HEADERS
    )
    assert zaplanowane == [["http://127.0.0.1:8930", "/portal", "/portal/blog"]]

    zaplanowane.clear()
    klient.patch(f"/api/portal/admin/contents/{wpis['id']}", json={"body": "Szkic."}, headers=HEADERS)
    assert klient.delete(f"/api/portal/admin/contents/{wpis['id']}", headers=HEADERS).status_code == 200
    assert zaplanowane == []  # zmiana i usunięcie szkicu nie dotykają stron publicznych

    opublikowany = _utworz(klient, kind="wiedza", status="opublikowany")
    zaplanowane.clear()
    assert (
        klient.delete(f"/api/portal/admin/contents/{opublikowany['id']}", headers=HEADERS).status_code == 200
    )
    assert zaplanowane == [["http://127.0.0.1:8930", "/portal/wiedza"]]


def test_utworzenie_i_zmiana_opublikowanej_pozycji_odswiezaja_prerender(
    klient: TestClient, zaplanowane: list[list[str]]
) -> None:
    wpis = _utworz(klient, kind="wiedza", status="opublikowany")
    assert zaplanowane == [["http://127.0.0.1:8930", f"/portal/wiedza/{wpis['slug']}", "/portal/wiedza"]]
    zaplanowane.clear()
    odpowiedz = klient.patch(
        f"/api/portal/admin/contents/{wpis['id']}", json={"body": "Nowa treść."}, headers=HEADERS
    )
    assert odpowiedz.status_code == 200
    assert zaplanowane == [["http://127.0.0.1:8930", f"/portal/wiedza/{wpis['slug']}", "/portal/wiedza"]]


def test_publikacja_bez_adresu_instancji_nie_psuje_odpowiedzi(
    klient: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv(prerender.ZMIENNA_BAZY, raising=False)
    wpis = _utworz(klient)
    odpowiedz = klient.post(
        f"/api/portal/admin/contents/{wpis['id']}/publication",
        json={"status": "opublikowany"},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 200 and odpowiedz.json()["status"] == "opublikowany"


def test_zaplanuj_uruchamia_zadanie_w_tle(
    ustawienia: Settings, atrapa: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    wywolania: list[tuple[str, tuple[str, ...]]] = []

    async def udawaj(_u: Settings, baza: str, sciezki: Any = (), **_: Any) -> prerender.WynikPrerenderu:
        wywolania.append((baza, tuple(sciezki)))
        return prerender.WynikPrerenderu(ok=True, pominiety=False, komunikat="gotowe")

    monkeypatch.setattr(prerender, "uruchom", udawaj)

    async def przebieg() -> None:
        zadanie = prerender.zaplanuj(ustawienia, "http://127.0.0.1:1", ["/portal/blog/a"])
        assert zadanie is not None
        await zadanie
        assert prerender.zaplanuj(ustawienia, None, ["/portal/blog/a"]) is None
        assert prerender.zaplanuj(ustawienia, "http://127.0.0.1:1", []) is None

    asyncio.run(przebieg())
    assert wywolania == [("http://127.0.0.1:1", ("/portal/blog/a",))]


# --- polecenie materialy-portalu --opublikuj ------------------------------------------------------


def _material(katalog: Path) -> None:
    katalog.mkdir()
    (katalog / "01-pierwszy.md").write_text("# Pierwszy\n\nTreść materiału.\n", encoding="utf-8")


def test_polecenie_opublikuj_odswieza_prerender(
    ustawienia: Settings, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    for nazwa, wartosc in (
        ("DANACO_NEXUS_1_DATA_DIR", ustawienia.data_dir),
        ("DANACO_NEXUS_1_STATIC_DIR", ustawienia.static_dir),
    ):
        monkeypatch.setenv(nazwa, str(wartosc))
    monkeypatch.setenv("DANACO_NEXUS_1_DATABASE_URL", ustawienia.database_url)
    wywolania: list[str] = []

    async def udawaj(_u: Settings, baza: str, sciezki: Any = (), **_: Any) -> prerender.WynikPrerenderu:
        wywolania.append(baza)
        return prerender.WynikPrerenderu(
            ok=True, pominiety=False, komunikat="prerender: zapisano 2, błędów 0, adresów 2", zapisane=2
        )

    monkeypatch.setattr(prerender, "uruchom", udawaj)
    monkeypatch.delenv(prerender.ZMIENNA_BAZY, raising=False)
    _material(tmp_path / "m")

    assert (
        cli.main(
            ["materialy-portalu", "--katalog", str(tmp_path / "m"), "--rodzaj", "dokumentacja", "--opublikuj"]
        )
        == 0
    )
    assert wywolania == [prerender.BAZA_DOMYSLNA]
    assert "Prerender odświeżony" in capsys.readouterr().out

    # Szkice i --bez-prerenderu nie uruchamiają skryptu.
    cli.main(["materialy-portalu", "--katalog", str(tmp_path / "m"), "--rodzaj", "dokumentacja"])
    cli.main(
        [
            "materialy-portalu",
            "--katalog",
            str(tmp_path / "m"),
            "--rodzaj",
            "dokumentacja",
            "--opublikuj",
            "--bez-prerenderu",
        ]
    )
    assert len(wywolania) == 1


def test_polecenie_opublikuj_przy_bledzie_prerenderu_konczy_sie_kodem_0_z_ostrzezeniem(
    ustawienia: Settings, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    for nazwa, wartosc in (
        ("DANACO_NEXUS_1_DATA_DIR", ustawienia.data_dir),
        ("DANACO_NEXUS_1_STATIC_DIR", ustawienia.static_dir),
    ):
        monkeypatch.setenv(nazwa, str(wartosc))
    monkeypatch.setenv("DANACO_NEXUS_1_DATABASE_URL", ustawienia.database_url)
    monkeypatch.setattr(prerender, "_node", lambda: None)
    _material(tmp_path / "m")

    assert (
        cli.main(
            ["materialy-portalu", "--katalog", str(tmp_path / "m"), "--rodzaj", "dokumentacja", "--opublikuj"]
        )
        == 0
    )
    assert "OSTRZEŻENIE: prerender nie odświeżony" in capsys.readouterr().err


# --- kontrola surowego HTML (tools/nexus/seo/raw.py) -------------------------------------------------


def _surowy() -> Any:
    spec = importlib.util.spec_from_file_location("surowy_seo", KORZEN / "tools" / "nexus" / "seo" / "raw.py")
    assert spec and spec.loader
    modul = importlib.util.module_from_spec(spec)
    sys.modules["surowy_seo"] = modul
    spec.loader.exec_module(modul)
    return modul


ORG = {"@type": "Organization", "@id": "https://danaco-nexus.pl/#organizacja"}


def _strona(
    *,
    h1: int = 1,
    slowa: int = 120,
    linki: int = 12,
    ld: list[Any] | None = None,
    tytuly: int = 1,
    canon: int = 1,
) -> str:
    ld = (
        ld
        if ld is not None
        else [{"@context": "https://schema.org", "@graph": [ORG, {"@type": "WebSite"}]}, {"@type": "WebPage"}]
    )
    glowa = "<title>Tytuł</title>" * tytuly + '<link rel="canonical" href="https://x.pl/a">' * canon
    glowa += "".join(f'<script type="application/ld+json">{json.dumps(blok)}</script>' for blok in ld)
    glowa += "<script>window.x = 'jedno dwa trzy'</script><style>.a { color: red }</style>"
    tresc = "<h1>Nagłówek</h1>" * h1 + "<p>" + " ".join(["słowo"] * slowa) + "</p>"
    tresc += "".join(f'<a href="/a{i}">odnośnik</a>' for i in range(linki))
    brak_js = '<noscript><h1>Brak JS</h1><a href="/x">x</a></noscript>'
    return f"<!doctype html><html><head>{glowa}</head><body>{brak_js}{tresc}</body></html>"


def test_ocena_poprawnej_strony() -> None:
    wynik = _surowy().ocen("/a", 200, _strona())
    assert wynik.przechodzi, wynik.uwagi
    assert (wynik.h1, wynik.tytuly, wynik.kanoniczne, wynik.organizacje) == (1, 1, 1, 1)
    # Skrypt i styl nie liczą się do słów, <noscript> do słów, nagłówków ani odnośników.
    assert wynik.slowa == 133 and wynik.odnosniki == 12


@pytest.mark.parametrize(
    ("pola", "fragment"),
    [
        ({"h1": 2}, "h1: 2"),
        ({"h1": 0}, "h1: 0"),
        ({"slowa": 50}, "słowa"),
        ({"linki": 3}, "odnośniki"),
        ({"tytuly": 2}, "title: 2"),
        ({"canon": 0}, "canonical: 0"),
        ({"canon": 2}, "canonical: 2"),
        ({"ld": []}, "JSON-LD strony: brak"),
        ({"ld": [{"@graph": [ORG, {"@type": "WebSite"}]}]}, "JSON-LD strony: brak"),
        ({"ld": [{"@graph": [ORG]}, {"@type": "WebPage"}, {"@graph": [ORG]}]}, "Organization: 2"),
        ({"ld": [{"@type": "WebPage"}]}, "Organization: 0"),
    ],
)
def test_ocena_wykrywa_niezgodnosci(pola: dict[str, Any], fragment: str) -> None:
    wynik = _surowy().ocen("/a", 200, _strona(**pola))
    assert not wynik.przechodzi
    assert any(fragment in uwaga for uwaga in wynik.uwagi), wynik.uwagi


def test_ocena_bledny_json_ld_i_status_inny_niz_200() -> None:
    surowy = _surowy()
    html = _strona().replace("</head>", '<script type="application/ld+json">{nie json</script></head>')
    assert any("JSON-LD" in u for u in surowy.ocen("/a", 200, html).uwagi)
    assert surowy.ocen("/a", 404, "").uwagi == ["status 404"]


def test_sciezki_z_mapy_bez_hosta_i_powtorzen() -> None:
    xml = (
        "<urlset><url><loc>https://danaco-nexus.pl/</loc></url>"
        "<url><loc>https://danaco-nexus.pl/portal/cennik</loc></url>"
        "<url><loc>https://danaco-nexus.pl/portal/cennik/</loc></url>"
        "<url><loc>https://danaco-nexus.pl/portal/blog/a?b=1&amp;c=2</loc></url></urlset>"
    )
    assert _surowy().sciezki_z_mapy(xml) == ["/", "/portal/cennik", "/portal/blog/a?b=1&c=2"]


def test_naglowek_basic_z_pliku_i_blad_formatu(tmp_path: Path) -> None:
    surowy = _surowy()
    plik = tmp_path / "haslo"
    plik.write_text("uzytkownik:tajne\n", encoding="utf-8")
    assert surowy.naglowek_basic(plik) == "Basic dXp5dGtvd25pazp0YWpuZQ=="
    plik.write_text("bez-dwukropka\n", encoding="utf-8")
    with pytest.raises(ValueError, match="login:hasło") as blad:
        surowy.naglowek_basic(plik)
    assert "bez-dwukropka" not in str(blad.value)


def test_tabela_i_wynik_calosci(capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch) -> None:
    surowy = _surowy()
    mapa = "<urlset><url><loc>http://x/</loc></url><url><loc>http://x/zly</loc></url></urlset>"

    def pobierz(url: str, _auth: str | None = None) -> tuple[int, str]:
        if url.endswith("/sitemap.xml"):
            return 200, mapa
        return (200, _strona()) if url.endswith("/") and not url.endswith("zly") else (200, _strona(h1=3))

    monkeypatch.setattr(surowy, "pobierz", pobierz)
    assert surowy.main(["http://x"]) == 1
    wyjscie = capsys.readouterr().out
    assert "Wynik: 1/2" in wyjscie and "h1: 3" in wyjscie

    monkeypatch.setattr(
        surowy,
        "pobierz",
        lambda url, _a=None: (200, mapa) if url.endswith("sitemap.xml") else (200, _strona()),
    )
    assert surowy.main(["http://x"]) == 0
    assert "Wynik: 2/2" in capsys.readouterr().out


def test_niedostepna_mapa_to_kod_2(monkeypatch: pytest.MonkeyPatch) -> None:
    surowy = _surowy()
    monkeypatch.setattr(surowy, "pobierz", lambda *_a, **_k: (503, ""))
    assert surowy.main(["http://x"]) == 2

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
