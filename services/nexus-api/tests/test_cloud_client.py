# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_cloud_client.py
# Responsibility:   Implements test_cloud_client.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Chmura: zapis pliku z kontrolą wersji tak, jak wysyła go wspólny podgląd plików.

Adapter `chmura` podglądu zapisuje `PUT /api/cloud/file?path=` surowymi bajtami
(`application/octet-stream`) z `If-Match` równym skrótem SHA-256 wczytanej treści. Edytor
obrazów wysyła ETag z nagłówka pobrania. Serwer przyjmuje oba znaczniki.
"""

from __future__ import annotations

import hashlib
import re
from collections.abc import Callable

import httpx
import pytest
from fastapi.testclient import TestClient
from office_help import api, biuro_settings  # noqa: F401
from test_api import HEADERS
from test_office_cloud import FakeNextcloud, konto

from nexus.storage import guess_mime

OCTET = {**HEADERS, "Content-Type": "application/octet-stream"}


def sha(tresc: bytes) -> str:
    return hashlib.sha256(tresc).hexdigest()


class Webdav(FakeNextcloud):
    """Atrapa Nextcloud z ETagiem liczonym z treści i sprawdzaniem If-Match przy PUT."""

    def __init__(self) -> None:
        super().__init__()
        self.if_match: list[str | None] = []
        self.przed_put: Callable[[], None] | None = None

    def etag(self, path: str) -> str:
        return hashlib.md5(self.files.get(path, b""), usedforsecurity=False).hexdigest()[:12]

    def _entry(self, path: str) -> str:
        wpis = super()._entry(path)
        if path in self.files:
            wpis = wpis.replace("text/plain", guess_mime(path))
            nowy = f'<d:getetag>"{self.etag(path)}"</d:getetag>'
            wpis = re.sub(r"<d:getetag>[^<]*</d:getetag>", nowy, wpis)
        return wpis

    def handle(self, request: httpx.Request) -> httpx.Response:
        sciezka = self._path(request.url.raw_path.decode("ascii").split("?")[0])
        if request.method == "PUT" and sciezka in self.files and "/remote.php/dav/files/" in str(request.url):
            if self.przed_put:
                self.przed_put()
            warunek = request.headers.get("if-match")
            self.if_match.append(warunek)
            if warunek and warunek.strip('"') != self.etag(sciezka):
                return httpx.Response(412)
        odpowiedz = super().handle(request)
        if request.method == "GET" and odpowiedz.status_code == 200 and sciezka in self.files:
            odpowiedz.headers["etag"] = f'"{self.etag(sciezka)}"'
        return odpowiedz


@pytest.fixture
def chmura(api: TestClient) -> Webdav:  # noqa: F811
    atrapa = Webdav()
    atrapa.folders.add(konto("/Dok"))
    api.app.state.cloud_transport = atrapa.transport()
    return atrapa


def zapisz(api: TestClient, tresc: bytes, **naglowki: str) -> httpx.Response:  # noqa: F811
    naglowek = {**OCTET, **naglowki}
    return api.put("/api/cloud/file", params={"path": "/Dok/a.txt"}, content=tresc, headers=naglowek)


def test_zapis_ze_skrotem_wczytanej_tresci_nadpisuje_plik(api: TestClient, chmura: Webdav) -> None:  # noqa: F811
    plik = konto("/Dok/a.txt")
    chmura.files[plik] = "Zażółć gęślą jaźń".encode()
    nowa = "Nowa treść – po edycji".encode()
    odpowiedz = zapisz(api, nowa, **{"If-Match": sha(chmura.files[plik])})
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert chmura.files[plik] == nowa
    assert odpowiedz.headers["etag"] == f'"{chmura.etag(plik)}"'
    assert len(chmura.if_match[-1].strip('"')) < 64, "do WebDAV idzie ETag, nie skrót"


def test_skrot_w_cudzyslowie_i_wielkimi_literami_jest_przyjmowany(api: TestClient, chmura: Webdav) -> None:  # noqa: F811
    plik = konto("/Dok/a.txt")
    chmura.files[plik] = b"stara"
    odpowiedz = zapisz(api, b"nowa", **{"If-Match": f'"{sha(b"stara").upper()}"'})
    assert odpowiedz.status_code == 200
    assert chmura.files[plik] == b"nowa"


def test_nieaktualny_skrot_daje_412_z_wersja_serwera(api: TestClient, chmura: Webdav) -> None:  # noqa: F811
    plik = konto("/Dok/a.txt")
    chmura.files[plik] = b"wersja 1"
    stary = sha(chmura.files[plik])
    chmura.files[plik] = "wersja 2 – zmiana w tle".encode()
    konflikt = zapisz(api, b"moja", **{"If-Match": stary})
    assert konflikt.status_code == 412
    dane = konflikt.json()
    assert dane["wersja_serwera"] == "wersja 2 – zmiana w tle"
    assert dane["sha256"] == sha("wersja 2 – zmiana w tle".encode())
    assert dane["etag"] == f'"{chmura.etag(plik)}"'
    assert chmura.files[plik] == "wersja 2 – zmiana w tle".encode()
    assert chmura.if_match == [], "przy niezgodnym skrócie serwer nie próbuje zapisu"


def test_zmiana_miedzy_porownaniem_a_zapisem_tez_daje_412(api: TestClient, chmura: Webdav) -> None:  # noqa: F811
    plik = konto("/Dok/a.txt")
    chmura.files[plik] = b"wersja 1"
    chmura.przed_put = lambda: chmura.files.__setitem__(plik, b"ktos zdazyl")
    konflikt = zapisz(api, b"moja", **{"If-Match": sha(b"wersja 1")})
    assert konflikt.status_code == 412
    assert konflikt.json()["wersja_serwera"] == "ktos zdazyl"
    assert chmura.files[plik] == b"ktos zdazyl"


def test_konflikt_obrazu_niesie_skrot_bez_tresci(api: TestClient, chmura: Webdav) -> None:  # noqa: F811
    plik = konto("/Dok/zdjecie.png")
    chmura.files[plik] = b"\x89PNG-nowy"
    konflikt = api.put(
        "/api/cloud/file", params={"path": "/Dok/zdjecie.png"}, content=b"x",
        headers={**OCTET, "If-Match": sha(b"\x89PNG-stary")},
    )
    assert konflikt.status_code == 412
    assert konflikt.json()["wersja_serwera"] is None
    assert konflikt.json()["sha256"] == sha(b"\x89PNG-nowy")


def test_etag_z_pobrania_dziala_jak_dotad_dla_edytora_obrazow(api: TestClient, chmura: Webdav) -> None:  # noqa: F811
    plik = konto("/Dok/zdjecie.png")
    chmura.files[plik] = b"\x89PNG-1"
    etag = api.get("/api/cloud/download", params={"path": "/Dok/zdjecie.png"}).headers["etag"]
    zapis = api.put(
        "/api/cloud/file", params={"path": "/Dok/zdjecie.png"}, content=b"\x89PNG-2",
        headers={**OCTET, "If-Match": etag},
    )
    assert zapis.status_code == 200
    assert chmura.files[plik] == b"\x89PNG-2"
    stary = api.put(
        "/api/cloud/file", params={"path": "/Dok/zdjecie.png"}, content=b"\x89PNG-3",
        headers={**OCTET, "If-Match": etag},
    )
    assert stary.status_code == 412
    assert stary.json()["etag"] == f'"{chmura.etag(plik)}"'
    assert chmura.files[plik] == b"\x89PNG-2"


def test_bez_if_match_nadpisuje_bez_sprawdzania(api: TestClient, chmura: Webdav) -> None:  # noqa: F811
    plik = konto("/Dok/a.txt")
    chmura.files[plik] = b"stara"
    odpowiedz = zapisz(api, b"nowa")
    assert odpowiedz.status_code == 200
    assert chmura.files[plik] == b"nowa"
    assert chmura.if_match[-1] is None
    nowy = api.put("/api/cloud/file", params={"path": "/Dok/nowy.txt"}, content=b"abc", headers=OCTET)
    assert nowy.status_code == 200 and chmura.files[konto("/Dok/nowy.txt")] == b"abc"


def test_zapis_do_nieistniejacego_pliku_ze_skrotem_daje_404(api: TestClient, chmura: Webdav) -> None:  # noqa: F811
    odpowiedz = zapisz(api, b"x", **{"If-Match": sha(b"cokolwiek")})
    assert odpowiedz.status_code == 404

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
