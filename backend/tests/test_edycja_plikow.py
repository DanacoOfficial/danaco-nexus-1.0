"""Edycja plików rozmów: odczyt i zapis treści z kontrolą If-Match (plan 8.2, decyzja 2.3)."""

from __future__ import annotations

import hashlib
import io
import uuid

from fastapi.testclient import TestClient
from PIL import Image
from test_api import HEADERS, client, settings  # noqa: F401
from test_izolacja_kont import KLIENT_HASLO, zaloguj, zaloz_konto, zapelnij_przestrzen  # noqa: F401
from test_pliki import przygotuj, wyslij

from nexus.config import Settings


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
    return klient.put(f"/api/files/{plik}/tresc", content=tresc, headers=naglowek)


def test_odczyt_tresci_ma_etag_i_no_store(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings)
    tresc = "Zażółć gęślą jaźń".encode()
    plik = wyslij(client, "notatka.txt", tresc, "text/plain")
    odpowiedz = client.get(f"/api/files/{plik}/tresc")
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
    assert client.get(f"/api/files/{plik}/tresc").content == nowa
    zawartosc = client.get(f"/api/files/{plik}/download").content
    assert zawartosc == nowa
    # Nadpisanie, nie nowa wersja: nadal jeden plik o tym samym identyfikatorze.
    lista = client.get("/api/pliki").json()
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
    assert client.get(f"/api/files/{plik}/tresc").content == b"wersja 2", "konflikt nie zmienia pliku"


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
    assert client.get(f"/api/files/{plik}/tresc").content == b"abc"


def test_cudzy_plik_daje_404(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings, "wlasciciel@example.com")
    plik = wyslij(client, "notatka.txt", b"tajne", "text/plain")
    client.cookies.clear()
    zaloz_konto(settings, "obcy@example.com")
    zaloguj(client, "obcy@example.com", KLIENT_HASLO)
    assert client.get(f"/api/files/{plik}/tresc").status_code == 404
    assert zapisz(client, plik, b"podmiana", sha(b"tajne")).status_code == 404
    assert client.get(f"/api/files/{uuid.uuid4()}/tresc").status_code == 404


def test_zapis_ponad_przestrzen_planu_jest_odrzucony(client: TestClient, settings: Settings) -> None:  # noqa: F811
    from nexus.platnosci.uprawnienia import PLAN_DOMYSLNY, limity_planu

    przygotuj(client, settings)
    przydzial = limity_planu(PLAN_DOMYSLNY, "brak").przestrzen_mb * 1024 * 1024
    stara = b"x" * 10
    plik = wyslij(client, "notatka.txt", stara, "text/plain")
    wypelniacz = wyslij(client, "archiwum.txt", b"a", "text/plain")
    # Po zajęciu przestrzeni przez drugi plik do dyspozycji zostaje 100 B ponad obecny rozmiar
    # edytowanego pliku, czyli zapis może mieć najwyżej 110 B.
    zapelnij_przestrzen(settings, uuid.UUID(wypelniacz), przydzial - 10 - 100)
    odmowa = zapisz(client, plik, b"y" * 111, sha(stara))
    assert odmowa.status_code == 413
    assert "nie mieści się w przestrzeni konta" in odmowa.json()["detail"]
    assert client.get(f"/api/files/{plik}/tresc").content == stara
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
    odczyt = client.get(f"/api/files/{plik}/tresc").content
    assert odczyt == nowy, "bajty muszą wrócić bez zmian"
    assert Image.open(io.BytesIO(odczyt)).size == (20, 20)
    miniatura = client.get(f"/api/files/{plik}/thumbnail")
    assert Image.open(io.BytesIO(miniatura.content)).size == (20, 20), "miniatura liczona od nowa"


def test_obraz_z_trescia_niebedaca_obrazem_jest_odrzucony(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings)
    stary = png(8, 8)
    plik = wyslij(client, "obraz.png", stary, "image/png")
    assert zapisz(client, plik, b"<html>to nie obraz</html>", sha(stary)).status_code == 415
    assert client.get(f"/api/files/{plik}/tresc").content == stary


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
