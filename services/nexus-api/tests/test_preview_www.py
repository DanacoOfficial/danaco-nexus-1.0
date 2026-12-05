# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_preview_www.py
# Responsibility:   Implements test_preview_www.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
# ruff: noqa: F811
"""Testy trybu podglądu stron z narzędziami inspekcji."""

from __future__ import annotations

from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from test_api import HEADERS, login, przygotuj_baze
from test_creative import settings  # noqa: F401  (fixture)

from nexus.api.app import create_app
from nexus.api.modules import pages as strony_api
from nexus.config import Settings
from nexus.creative.pages import SiteStore

SKRYPT = '<script src="/preview/tools.js"></script>'


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    przygotuj_baze(settings)
    with TestClient(create_app(settings)) as test_client:
        login(test_client)
        yield test_client


def _strona(client: TestClient, settings: Settings, html: str) -> tuple[str, str]:
    created = client.post("/api/strony", json={"title": "Pracownia"}, headers=HEADERS).json()
    adres = created["address"]
    SiteStore(settings.data_dir / "strony").write_text(adres, "index.html", html)
    return adres, client.get(f"/api/strony/{adres}").json()["preview_url"]


def test_skrypt_tylko_z_parametrem(client: TestClient, settings: Settings) -> None:
    _, podglad = _strona(
        client, settings, "<!doctype html><html><head><title>x</title></head><body></body></html>"
    )
    anonim = TestClient(client.app)
    zwykly = anonim.get(podglad)
    assert SKRYPT not in zwykly.text
    z_narzedziami = anonim.get(podglad + "?narzedzia=1")
    assert z_narzedziami.status_code == 200
    assert "<head>" + SKRYPT in z_narzedziami.text
    assert z_narzedziami.text.count(SKRYPT) == 1
    assert "no-store" in z_narzedziami.headers["cache-control"]
    assert anonim.get(podglad + "?narzedzia=0").text.count(SKRYPT) == 0


def test_naglowki_bez_zmian_w_trybie_podgladu(client: TestClient, settings: Settings) -> None:
    _, podglad = _strona(client, settings, "<h1>Szkic</h1>")
    anonim = TestClient(client.app)
    zwykly = anonim.get(podglad)
    z_narzedziami = anonim.get(podglad + "?narzedzia=1")
    assert z_narzedziami.headers["content-security-policy"] == strony_api.SITE_CSP
    assert zwykly.headers["content-security-policy"] == strony_api.SITE_CSP
    assert "allow-same-origin" not in z_narzedziami.headers["content-security-policy"]
    assert z_narzedziami.headers["x-frame-options"] == "SAMEORIGIN"
    assert z_narzedziami.text.startswith(SKRYPT)  # dokument bez <head>: skrypt na początku


def test_pliki_inne_niz_html_bez_wstrzykniecia(client: TestClient, settings: Settings) -> None:
    adres, podglad = _strona(client, settings, "<h1>x</h1>")
    SiteStore(settings.data_dir / "strony").write_text(adres, "app.js", "console.log(1)")
    odpowiedz = TestClient(client.app).get(podglad + "app.js?narzedzia=1")
    assert odpowiedz.text == "console.log(1)"


def test_opublikowana_strona_ignoruje_parametr(client: TestClient, settings: Settings) -> None:
    adres, _ = _strona(client, settings, "<html><head></head><body>Publiczna</body></html>")
    client.post(f"/api/strony/{adres}/publikuj", headers=HEADERS)
    publiczna = TestClient(client.app).get(f"/s/{adres}/?narzedzia=1")
    assert publiczna.status_code == 200
    assert SKRYPT not in publiczna.text
    assert publiczna.headers["content-security-policy"] == strony_api.SITE_CSP


def test_wstrzykiwanie_po_znaczniku_head_z_atrybutami() -> None:
    assert strony_api._z_narzedziami('<HEAD lang="pl"><meta>') == f'<HEAD lang="pl">{SKRYPT}<meta>'
    assert strony_api._z_narzedziami("<html><body>") == f"<html>{SKRYPT}<body>"


def test_wlasne_skrypty_dostaja_crossorigin_by_zachowac_numery_wierszy() -> None:
    wynik = strony_api._z_narzedziami(
        '<head><script src="app.js"></script><script src="/js/a.js" defer></script>'
        '<script src="https://cdn.example/x.js"></script><script src="//cdn.example/y.js"></script>'
        '<script src="z.js" crossorigin="use-credentials"></script><script>var a = 1;</script>'
    )
    assert '<script src="app.js" crossorigin="anonymous">' in wynik
    assert '<script src="/js/a.js" defer crossorigin="anonymous">' in wynik
    assert '<script src="https://cdn.example/x.js"></script>' in wynik
    assert '<script src="//cdn.example/y.js"></script>' in wynik
    assert '<script src="z.js" crossorigin="use-credentials"></script>' in wynik
    assert "<script>var a = 1;</script>" in wynik
    assert '<script data-src="a.js" src="https://cdn.example/b.js"></script>' in strony_api._z_narzedziami(
        '<script data-src="a.js" src="https://cdn.example/b.js"></script>'
    )


def test_skrypt_narzedzi_podgladu_bez_pamieci_podrecznej(settings: Settings) -> None:
    """Skrypt inspekcji nie ma skrótu w nazwie, więc przeglądarka musi go sprawdzać przy każdym użyciu."""
    katalog = settings.static_dir / "preview"
    katalog.mkdir(parents=True)
    (settings.static_dir / "index.html").write_text("<!doctype html><title>Nexus</title>", encoding="utf-8")
    (katalog / "tools.js").write_text("void 0;", encoding="utf-8")
    with TestClient(create_app(settings)) as client:
        odpowiedz = client.get("/preview/tools.js")
    assert odpowiedz.status_code == 200
    assert odpowiedz.headers["cache-control"] == "no-cache"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
