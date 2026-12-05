# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_editing_files.py
# Responsibility:   Implements test_editing_files.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Edycja plików rozmów: odczyt i zapis treści z kontrolą If-Match."""

from __future__ import annotations

import hashlib
import io
import re
import uuid

import httpx
import pytest
from fastapi.testclient import TestClient
from office_help import api, biuro_settings  # noqa: F401
from PIL import Image
from test_api import HEADERS, client, settings  # noqa: F401
from test_files import przygotuj, wyslij
from test_isolation_accounts import zaloguj, zaloz_konto, zapelnij_przestrzen  # noqa: F401
from test_office_cloud import FakeNextcloud, konto

from nexus.config import Settings
from nexus.storage import guess_mime


def sha(tresc: bytes) -> str:
    return hashlib.sha256(tresc).hexdigest()


def png(szerokosc: int, wysokosc: int) -> bytes:
    bufor = io.BytesIO()
    Image.new("RGB", (szerokosc, wysokosc), (200, 30, 30)).save(bufor, format="PNG")
    return bufor.getvalue()


def zapisz(klient: TestClient, plik: str, tresc: bytes, etag: str | None, **naglowki: str):  # type: ignore[no-untyped-def]
    naglowek = dict(HEADERS, **naglowki)
    if etag is not None:
        naglowek["If-Match"] = f'"{etag}"'
    return klient.put(f"/api/files/{plik}/content", content=tresc, headers=naglowek)


def test_odczyt_tresci_ma_etag_i_no_store(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings)
    tresc = "Zażółć gęślą jaźń".encode()
    plik = wyslij(client, "notatka.txt", tresc, "text/plain")
    odpowiedz = client.get(f"/api/files/{plik}/content")
    assert odpowiedz.status_code == 200
    assert odpowiedz.content == tresc
    assert odpowiedz.headers["etag"] == f'"{sha(tresc)}"'
    assert odpowiedz.headers["cache-control"] == "no-store"
    pobranie = client.get(f"/api/files/{plik}/download")
    assert pobranie.headers["etag"] == f'"{sha(tresc)}"'


def test_zapis_z_poprawnym_if_match_nadpisuje_i_zmienia_sha(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings)
    stara = b"stara tresc"
    plik = wyslij(client, "notatka.txt", stara, "text/plain")
    nowa = "Nowa treść – po edycji".encode()
    odpowiedz = zapisz(client, plik, nowa, sha(stara))
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert odpowiedz.json() == {"sha256": sha(nowa), "rozmiar": len(nowa)}
    assert odpowiedz.headers["etag"] == f'"{sha(nowa)}"'
    assert client.get(f"/api/files/{plik}/content").content == nowa
    zawartosc = client.get(f"/api/files/{plik}/download").content
    assert zawartosc == nowa
    # Nadpisanie, nie nowa wersja: nadal jeden plik o tym samym identyfikatorze.
    lista = client.get("/api/storage").json()
    assert sum(1 for p in lista["pliki"] if p["id"] == plik) == 1
    assert next(p for p in lista["pliki"] if p["id"] == plik)["size"] == len(nowa)


def test_nieaktualny_znacznik_daje_412_z_wersja_serwera(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings)
    stara = b"wersja 1"
    plik = wyslij(client, "notatka.txt", stara, "text/plain")
    assert zapisz(client, plik, b"wersja 2", sha(stara)).status_code == 200
    konflikt = zapisz(client, plik, b"moja wersja", sha(stara))
    assert konflikt.status_code == 412
    assert konflikt.json() == {"wersja_serwera": "wersja 2", "sha256": sha(b"wersja 2")}
    assert client.get(f"/api/files/{plik}/content").content == b"wersja 2", "konflikt nie zmienia pliku"


def zapisz_json(klient: TestClient, plik: str, tresc: object, etag: str | None):  # type: ignore[no-untyped-def]
    naglowek = dict(HEADERS)
    if etag is not None:
        naglowek["If-Match"] = f'"{etag}"'
    return klient.put(f"/api/files/{plik}/content", json={"tresc": tresc}, headers=naglowek)


def test_zapis_json_zapisuje_tresc_a_etag_liczy_z_tresci(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings)
    stara = b"stara"
    plik = wyslij(client, "notatka.txt", stara, "text/plain")
    nowa = "Zażółć gęślą jaźń \"cudzysłów\"\n\tdruga linia"
    odpowiedz = zapisz_json(client, plik, nowa, sha(stara))
    assert odpowiedz.status_code == 200, odpowiedz.text
    bajty = nowa.encode("utf-8")
    assert odpowiedz.json() == {"sha256": sha(bajty), "rozmiar": len(bajty)}
    assert odpowiedz.headers["etag"] == f'"{sha(bajty)}"'
    assert client.get(f"/api/files/{plik}/content").content == bajty, "zapisana jest treść, nie koperta JSON"


def test_zapis_json_428_bez_if_match_i_412_dla_starego(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings)
    stara = b"wersja 1"
    plik = wyslij(client, "notatka.txt", stara, "text/plain")
    assert zapisz_json(client, plik, "zmiana", None).status_code == 428
    assert zapisz_json(client, plik, "wersja 2", sha(stara)).status_code == 200
    konflikt = zapisz_json(client, plik, "moja", sha(stara))
    assert konflikt.status_code == 412
    assert konflikt.json() == {"wersja_serwera": "wersja 2", "sha256": sha(b"wersja 2")}


def test_zapis_json_zle_ciało_daje_422(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings)
    plik = wyslij(client, "notatka.txt", b"abc", "text/plain")
    naglowki = dict(HEADERS, **{"If-Match": f'"{sha(b"abc")}"', "Content-Type": "application/json"})
    for ciało in (b"to nie jest json", b'{"inne": "pole"}', b'{"tresc": 5}', b"[]"):
        assert client.put(f"/api/files/{plik}/content", content=ciało, headers=naglowki).status_code == 422
    assert client.get(f"/api/files/{plik}/content").content == b"abc"


def test_zapis_json_limit_5_mb_liczony_na_tresci_utf8(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings)
    stara = b"a"
    plik = wyslij(client, "duzy.txt", stara, "text/plain")
    # 2,7 mln znaków „ą” to 5,4 MB w UTF-8, choć liczba znaków jest poniżej limitu.
    odpowiedz = zapisz_json(client, plik, "ą" * 2_700_000, sha(stara))
    assert odpowiedz.status_code == 413
    assert "5 MB" in odpowiedz.json()["detail"]
    assert zapisz_json(client, plik, "x" * (5 * 1024 * 1024), sha(stara)).status_code == 200


def test_zapis_json_obrazu_odrzucony_surowe_bajty_dzialaja(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings)
    obraz = png(8, 6)
    plik = wyslij(client, "obraz.png", obraz, "image/png")
    assert zapisz_json(client, plik, "tekst", sha(obraz)).status_code == 415
    nowy = png(4, 4)
    odpowiedz = zapisz(client, plik, nowy, sha(obraz), **{"Content-Type": "image/png"})
    assert odpowiedz.status_code == 200
    assert odpowiedz.json()["sha256"] == sha(nowy)


def test_konflikt_pliku_binarnego_nie_zwraca_tresci(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings)
    obraz = png(8, 6)
    plik = wyslij(client, "obraz.png", obraz, "image/png")
    konflikt = zapisz(client, plik, png(4, 4), "0" * 64)
    assert konflikt.status_code == 412
    assert konflikt.json() == {"wersja_serwera": None, "sha256": sha(obraz)}


def test_brak_if_match_daje_428(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings)
    plik = wyslij(client, "notatka.txt", b"abc", "text/plain")
    odpowiedz = zapisz(client, plik, b"zmiana", None)
    assert odpowiedz.status_code == 428
    assert "If-Match" in odpowiedz.json()["detail"]
    assert client.get(f"/api/files/{plik}/content").content == b"abc"


def test_cudzy_plik_daje_404(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings, "wlasciciel@example.com")
    plik = wyslij(client, "notatka.txt", b"tajne", "text/plain")
    client.cookies.clear()
    zaloz_konto(settings, "obcy@example.com")
    zaloguj(client, "obcy@example.com")
    assert client.get(f"/api/files/{plik}/content").status_code == 404
    assert zapisz(client, plik, b"podmiana", sha(b"tajne")).status_code == 404
    assert client.get(f"/api/files/{uuid.uuid4()}/content").status_code == 404


def test_zapis_ponad_przestrzen_planu_jest_odrzucony(client: TestClient, settings: Settings) -> None:  # noqa: F811
    from home_mock import LIMITY_BEZ_PLANU

    przygotuj(client, settings)
    przydzial = LIMITY_BEZ_PLANU["przestrzen_mb"] * 1024 * 1024
    stara = b"x" * 10
    plik = wyslij(client, "notatka.txt", stara, "text/plain")
    wypelniacz = wyslij(client, "archiwum.txt", b"a", "text/plain")
    # Po zajęciu przestrzeni przez drugi plik do dyspozycji zostaje 100 B ponad obecny rozmiar
    # edytowanego pliku, czyli zapis może mieć najwyżej 110 B.
    zapelnij_przestrzen(settings, uuid.UUID(wypelniacz), przydzial - 10 - 100)
    odmowa = zapisz(client, plik, b"y" * 111, sha(stara))
    assert odmowa.status_code == 413
    assert "nie mieści się w przestrzeni konta" in odmowa.json()["detail"]
    assert client.get(f"/api/files/{plik}/content").content == stara
    # Zapis równy wolnemu miejscu (stary rozmiar pliku odliczony) przechodzi.
    assert zapisz(client, plik, b"z" * 110, sha(stara)).status_code == 200


def test_limit_5_mb_dla_tekstu(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings)
    stara = b"a"
    plik = wyslij(client, "duzy.txt", stara, "text/plain")
    odpowiedz = zapisz(client, plik, b"x" * (5 * 1024 * 1024 + 1), sha(stara))
    assert odpowiedz.status_code == 413
    assert "5 MB" in odpowiedz.json()["detail"]
    assert zapisz(client, plik, b"x" * (5 * 1024 * 1024), sha(stara)).status_code == 200


def test_obraz_png_zapisany_bajtowo_i_miniatura_odswiezona(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings)
    stary = png(40, 30)
    plik = wyslij(client, "obraz.png", stary, "image/png")
    assert client.get(f"/api/files/{plik}/thumbnail").status_code == 200
    nowy = png(20, 20)
    odpowiedz = zapisz(client, plik, nowy, sha(stary), **{"Content-Type": "image/png"})
    assert odpowiedz.status_code == 200, odpowiedz.text
    odczyt = client.get(f"/api/files/{plik}/content").content
    assert odczyt == nowy, "bajty muszą wrócić bez zmian"
    assert Image.open(io.BytesIO(odczyt)).size == (20, 20)
    miniatura = client.get(f"/api/files/{plik}/thumbnail")
    assert Image.open(io.BytesIO(miniatura.content)).size == (20, 20), "miniatura liczona od nowa"


def test_obraz_png_nie_przyjmuje_tresci_jpeg(client: TestClient, settings: Settings) -> None:  # noqa: F811
    """Typ treści nie może rozjechać się z rozszerzeniem nazwy i ścieżki pliku na dysku."""
    przygotuj(client, settings)
    stary = png(8, 8)
    plik = wyslij(client, "obraz.png", stary, "image/png")
    bufor = io.BytesIO()
    Image.new("RGB", (8, 8), (30, 30, 200)).save(bufor, format="JPEG")

    odpowiedz = zapisz(client, plik, bufor.getvalue(), sha(stary))

    assert odpowiedz.status_code == 415
    assert "PNG" in odpowiedz.json()["detail"]
    assert client.get(f"/api/files/{plik}/content").content == stary


def test_po_nadpisaniu_przegladarka_nie_trzyma_starej_wersji(client: TestClient, settings: Settings) -> None:  # noqa: F811
    """Pobranie i miniatura są rewalidowane znacznikiem (304), więc po zapisie widać nową treść."""
    przygotuj(client, settings)
    stary = png(40, 30)
    plik = wyslij(client, "obraz.png", stary, "image/png")
    for adres in (f"/api/files/{plik}/download?inline=1", f"/api/files/{plik}/thumbnail"):
        pierwsze = client.get(adres)
        assert pierwsze.status_code == 200
        assert pierwsze.headers["cache-control"] == "private, no-cache"
        znacznik = pierwsze.headers["etag"]
        powtorka = client.get(adres, headers={"If-None-Match": znacznik})
        assert powtorka.status_code == 304
        assert powtorka.content == b""
    stary_znacznik = client.get(f"/api/files/{plik}/download?inline=1").headers["etag"]
    stara_miniatura = client.get(f"/api/files/{plik}/thumbnail").headers["etag"]
    assert zapisz(client, plik, png(20, 20), sha(stary)).status_code == 200
    po_zapisie = client.get(f"/api/files/{plik}/download?inline=1", headers={"If-None-Match": stary_znacznik})
    assert po_zapisie.status_code == 200
    assert Image.open(io.BytesIO(po_zapisie.content)).size == (20, 20)
    miniatura = client.get(f"/api/files/{plik}/thumbnail", headers={"If-None-Match": stara_miniatura})
    assert miniatura.status_code == 200
    assert miniatura.content


def test_obraz_z_trescia_niebedaca_obrazem_jest_odrzucony(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings)
    stary = png(8, 8)
    plik = wyslij(client, "obraz.png", stary, "image/png")
    assert zapisz(client, plik, b"<html>to nie obraz</html>", sha(stary)).status_code == 415
    assert client.get(f"/api/files/{plik}/content").content == stary


def test_nieudane_zatwierdzenie_zapisu_nie_zmienia_tresci_na_dysku(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch  # noqa: F811
) -> None:
    """Zerwane połączenie z bazą przy zapisie nie może zostawić nowej treści pod starym znacznikiem."""
    from sqlalchemy.ext.asyncio import AsyncSession

    from nexus.db import StoredFile

    przygotuj(client, settings)
    stara = b"stara tresc"
    plik = wyslij(client, "notatka.txt", stara, "text/plain")
    zatwierdz = AsyncSession.commit

    async def zerwane_polaczenie(sesja: AsyncSession) -> None:
        if any(isinstance(obiekt, StoredFile) for obiekt in sesja.dirty):
            raise ConnectionError("zerwane połączenie z bazą")
        await zatwierdz(sesja)

    monkeypatch.setattr(AsyncSession, "commit", zerwane_polaczenie)
    with pytest.raises(ConnectionError):
        zapisz(client, plik, b"nowa tresc", sha(stara))
    monkeypatch.undo()

    odczyt = client.get(f"/api/files/{plik}/content")
    assert odczyt.content == stara
    assert odczyt.headers["etag"] == f'"{sha(stara)}"'


def test_nieudana_podmiana_pliku_przywraca_rekord(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch  # noqa: F811
) -> None:
    """Gdy podmiana pliku na dysku się nie uda, rekord wraca do poprzedniego znacznika i rozmiaru."""
    from nexus.api import files

    przygotuj(client, settings)
    stara = b"stara tresc"
    plik = wyslij(client, "notatka.txt", stara, "text/plain")

    def pelny_dysk(*_argumenty: object) -> None:
        raise OSError("brak miejsca na dysku")

    monkeypatch.setattr(files.os, "replace", pelny_dysk)
    with pytest.raises(OSError):
        zapisz(client, plik, b"nowa, dluzsza tresc", sha(stara))
    monkeypatch.undo()

    odczyt = client.get(f"/api/files/{plik}/content")
    assert odczyt.content == stara
    assert odczyt.headers["etag"] == f'"{sha(stara)}"'
    assert zapisz(client, plik, b"kolejna tresc", sha(stara)).status_code == 200


def test_pdf_nie_podlega_edycji(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings)
    pdf = b"%PDF-1.4\n%%EOF\n"
    plik = wyslij(client, "umowa.pdf", pdf, "application/pdf")
    assert zapisz(client, plik, b"nowe", sha(pdf)).status_code == 415


def test_zapis_nie_zostawia_plikow_tymczasowych(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings)
    stara = b"a"
    plik = wyslij(client, "notatka.txt", stara, "text/plain")
    przed = {p for p in settings.files_dir.rglob("*") if p.is_file()}
    assert zapisz(client, plik, b"b", sha(stara)).status_code == 200
    assert zapisz(client, plik, b"c", sha(stara)).status_code == 412
    assert {p for p in settings.files_dir.rglob("*") if p.is_file()} == przed


# --- Chmura: If-Match przekazany do WebDAV -------------------------------------------------


class NextcloudZEtagami(FakeNextcloud):
    """Atrapa Nextcloud z ETag liczonym z treści i obsługą If-Match przy PUT."""

    def __init__(self) -> None:
        super().__init__()
        self.if_match: list[str | None] = []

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
        odpowiedz = None
        sciezka = self._path(request.url.raw_path.decode("ascii").split("?")[0])
        if request.method == "PUT" and sciezka in self.files and "/remote.php/dav/files/" in str(request.url):
            self.if_match.append(request.headers.get("if-match"))
            warunek = request.headers.get("if-match")
            if warunek and warunek.strip('"') != self.etag(sciezka):
                return httpx.Response(412)
        odpowiedz = super().handle(request)
        if request.method == "GET" and odpowiedz.status_code == 200 and sciezka in self.files:
            odpowiedz.headers["etag"] = f'"{self.etag(sciezka)}"'
        return odpowiedz


@pytest.fixture
def chmura(api: TestClient) -> NextcloudZEtagami:  # noqa: F811
    atrapa = NextcloudZEtagami()
    api.app.state.cloud_transport = atrapa.transport()
    return atrapa


def test_chmura_pobranie_przekazuje_etag(api: TestClient, chmura: NextcloudZEtagami) -> None:  # noqa: F811
    chmura.folders.add(konto("/Dok"))
    chmura.files[konto("/Dok/a.txt")] = "Zażółć".encode()
    odpowiedz = api.get("/api/cloud/download", params={"path": "/Dok/a.txt"})
    assert odpowiedz.status_code == 200
    assert odpowiedz.headers["etag"] == f'"{chmura.etag(konto("/Dok/a.txt"))}"'


def test_chmura_zapis_przekazuje_if_match(api: TestClient, chmura: NextcloudZEtagami) -> None:  # noqa: F811
    chmura.folders.add(konto("/Dok"))
    plik = konto("/Dok/a.txt")
    chmura.files[plik] = b"stara"
    etag = api.get("/api/cloud/download", params={"path": "/Dok/a.txt"}).headers["etag"]
    zapis = api.put(
        "/api/cloud/file", params={"path": "/Dok/a.txt"}, content=b"nowa",
        headers={**HEADERS, "If-Match": etag},
    )
    assert zapis.status_code == 200, zapis.text
    assert chmura.if_match[-1] == etag, "If-Match musi dojść do WebDAV bez zmian"
    assert chmura.files[plik] == b"nowa"
    assert zapis.headers["etag"] == f'"{chmura.etag(plik)}"' != etag


def test_chmura_412_z_webdav_jest_tlumaczone_na_json(api: TestClient, chmura: NextcloudZEtagami) -> None:  # noqa: F811
    chmura.folders.add(konto("/Dok"))
    plik = konto("/Dok/a.txt")
    chmura.files[plik] = b"wersja 1"
    stary = api.get("/api/cloud/download", params={"path": "/Dok/a.txt"}).headers["etag"]
    chmura.files[plik] = "wersja 2 – zmiana w tle".encode()
    konflikt = api.put(
        "/api/cloud/file", params={"path": "/Dok/a.txt"}, content=b"moja",
        headers={**HEADERS, "If-Match": stary},
    )
    assert konflikt.status_code == 412
    assert konflikt.json() == {
        "wersja_serwera": "wersja 2 – zmiana w tle",
        "sha256": None,
        "etag": f'"{chmura.etag(plik)}"',
    }
    assert chmura.files[plik] == "wersja 2 – zmiana w tle".encode(), "konflikt nie nadpisuje pliku"


def test_chmura_konflikt_pliku_binarnego_bez_tresci(api: TestClient, chmura: NextcloudZEtagami) -> None:  # noqa: F811
    chmura.folders.add(konto("/Dok"))
    plik = konto("/Dok/zdjecie.png")
    chmura.files[plik] = b"\x89PNG"
    konflikt = api.put(
        "/api/cloud/file",
        params={"path": "/Dok/zdjecie.png"},
        content=b"x",
        headers={**HEADERS, "If-Match": '"nieaktualny"'},
    )
    assert konflikt.status_code == 412
    assert konflikt.json()["wersja_serwera"] is None, "obraz nie wraca jako tekst"
    assert konflikt.json()["sha256"] is None and konflikt.json()["etag"]


def test_chmura_zapis_bez_if_match_dziala_jak_dotad(api: TestClient, chmura: NextcloudZEtagami) -> None:  # noqa: F811
    chmura.folders.add(konto("/Dok"))
    zapis = api.put("/api/cloud/file", params={"path": "/Dok/nowy.txt"}, content=b"abc", headers=HEADERS)
    assert zapis.status_code == 200
    assert chmura.files[konto("/Dok/nowy.txt")] == b"abc"


# --- 8.4 (serwer): ZIP, przeniesienie i usunięcie zbiorcze ------------------------------


def zawartosc_zip(tresc: bytes) -> dict[str, bytes]:
    import zipfile

    with zipfile.ZipFile(io.BytesIO(tresc)) as archiwum:
        return {nazwa: archiwum.read(nazwa) for nazwa in archiwum.namelist()}


def test_zip_zawiera_wskazane_pliki_bez_kolizji_nazw(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings)
    a = wyslij(client, "raport.txt", b"pierwszy", "text/plain")
    b = wyslij(client, "raport.txt", b"drugi", "text/plain")
    wyslij(client, "inny.txt", b"nie zaznaczony", "text/plain")
    odpowiedz = client.post("/api/storage/zip", json={"ids": [a, b, a]}, headers=HEADERS)
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert odpowiedz.headers["content-type"] == "application/zip"
    assert "attachment" in odpowiedz.headers["content-disposition"]
    assert zawartosc_zip(odpowiedz.content) == {"raport.txt": b"pierwszy", "raport (2).txt": b"drugi"}


def test_zip_pomija_cudze_pliki_a_bez_zadnego_daje_404(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings, "moje@example.com")
    moj = wyslij(client, "moj.txt", b"moje", "text/plain")
    client.cookies.clear()
    zaloz_konto(settings, "cudze@example.com")
    zaloguj(client, "cudze@example.com")
    cudzy = wyslij(client, "cudzy.txt", b"cudze", "text/plain")
    client.cookies.clear()
    zaloguj(client, "moje@example.com")
    odpowiedz = client.post("/api/storage/zip", json={"ids": [moj, cudzy]}, headers=HEADERS)
    assert zawartosc_zip(odpowiedz.content) == {"moj.txt": b"moje"}
    assert client.post("/api/storage/zip", json={"ids": [cudzy]}, headers=HEADERS).status_code == 404
    nieznany = {"ids": [str(uuid.uuid4())]}
    assert client.post("/api/storage/zip", json=nieznany, headers=HEADERS).status_code == 404
    assert client.post("/api/storage/zip", json={"ids": []}, headers=HEADERS).status_code == 422


def test_zip_ma_limit_rozmiaru_i_nie_zostawia_plikow_tymczasowych(
    client: TestClient, settings: Settings, monkeypatch: pytest.MonkeyPatch  # noqa: F811
) -> None:
    przygotuj(client, settings)
    a = wyslij(client, "a.txt", b"x" * 100, "text/plain")
    monkeypatch.setattr("nexus.api.modules.files.ZIP_MAX_BAJTOW", 50)
    assert client.post("/api/storage/zip", json={"ids": [a]}, headers=HEADERS).status_code == 413
    monkeypatch.setattr("nexus.api.modules.files.ZIP_MAX_BAJTOW", 1000)
    assert client.post("/api/storage/zip", json={"ids": [a]}, headers=HEADERS).status_code == 200
    assert list((settings.cache_dir / "zip").glob("*.zip")) == [], "archiwum tymczasowe jest sprzątane"


def test_przeniesienie_i_usuniecie_zbiorcze(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings)
    katalog = client.post("/api/storage/directories", json={"nazwa": "Projekt"}, headers=HEADERS).json()["id"]
    pliki = [wyslij(client, f"p{n}.txt", b"x", "text/plain") for n in range(3)]
    przeniesione = client.post(
        "/api/storage/assign", json={"pliki": pliki[:2], "katalog_id": katalog}, headers=HEADERS
    )
    assert przeniesione.json() == {"ok": True, "przeniesione": 2}, "istniejący punkt przyjmuje listę"
    usuniete = client.post(
        "/api/storage/delete", json={"ids": [*pliki[:2], str(uuid.uuid4())]}, headers=HEADERS
    )
    assert usuniete.json() == {"ok": True, "usuniete": 2}
    zostale = [p["id"] for p in client.get("/api/storage").json()["pliki"]]
    assert zostale == [pliki[2]]
    assert client.get(f"/api/files/{pliki[0]}/content").status_code == 404


def test_usuniecie_zbiorcze_nie_rusza_cudzych_plikow(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings, "a@example.com")
    cudzy = wyslij(client, "a.txt", b"a", "text/plain")
    client.cookies.clear()
    zaloz_konto(settings, "b@example.com")
    zaloguj(client, "b@example.com")
    assert client.post("/api/storage/delete", json={"ids": [cudzy]}, headers=HEADERS).json()["usuniete"] == 0
    client.cookies.clear()
    zaloguj(client, "a@example.com")
    assert client.get(f"/api/files/{cudzy}/content").status_code == 200


def test_chmura_zip_z_plikami_i_folderem(api: TestClient, chmura: NextcloudZEtagami) -> None:  # noqa: F811
    for folder in ("/Dok", "/Dok/Pod", "/Inne"):
        chmura.folders.add(konto(folder))
    chmura.files[konto("/Dok/a.txt")] = b"aaa"
    chmura.files[konto("/Dok/Pod/b.txt")] = "bbb żółć".encode()
    chmura.files[konto("/Inne/a.txt")] = b"inne"
    odpowiedz = api.post(
        "/api/cloud/zip", json={"paths": ["/Dok", "/Inne/a.txt", "/Dok/a.txt"]}, headers=HEADERS
    )
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert odpowiedz.headers["content-type"] == "application/zip"
    zawartosc = zawartosc_zip(odpowiedz.content)
    assert zawartosc["Dok/a.txt"] == b"aaa"
    assert zawartosc["Dok/Pod/b.txt"] == "bbb żółć".encode()
    assert zawartosc["a.txt"] == b"inne"
    assert zawartosc["a (2).txt"] == b"aaa"
    assert "Dok/Pod/" in zawartosc


def test_chmura_zip_ma_limit_pozycji(
    api: TestClient, chmura: NextcloudZEtagami, monkeypatch: pytest.MonkeyPatch  # noqa: F811
) -> None:
    chmura.folders.add(konto("/Dok"))
    for n in range(3):
        chmura.files[konto(f"/Dok/{n}.txt")] = b"x"
    monkeypatch.setattr("nexus.api.modules.cloud.ZIP_MAX_POZYCJI", 2)
    assert api.post("/api/cloud/zip", json={"paths": ["/Dok"]}, headers=HEADERS).status_code == 413
    assert api.post("/api/cloud/zip", json={"paths": ["/Brak/x.txt"]}, headers=HEADERS).status_code == 404

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
