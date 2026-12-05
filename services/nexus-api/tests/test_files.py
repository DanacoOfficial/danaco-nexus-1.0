# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_files.py
# Responsibility:   Implements test_files.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Przestrzeń plików konta: katalogi użytkownika, filtrowanie, wyszukiwanie, porządkowanie.

Jedna przestrzeń zamiast osobnych światów „chmura” i „baza wiedzy”: pliki wgrane przez
użytkownika i wytworzone przez agenta leżą obok siebie, a układ wyznacza sam użytkownik.
"""

from __future__ import annotations

import io
import uuid

from fastapi.testclient import TestClient
from test_api import HEADERS, client, przygotuj_baze, settings  # noqa: F401
from test_isolation_accounts import zaloguj, zaloz_konto  # noqa: F401

from nexus.config import Settings


def przygotuj(klient: TestClient, ustawienia: Settings, email: str = "pliki@example.com") -> None:
    przygotuj_baze(ustawienia)
    zaloz_konto(ustawienia, email)
    zaloguj(klient, email)


def wyslij(klient: TestClient, nazwa: str, tresc: bytes, mime: str) -> str:
    odpowiedz = klient.post(
        "/api/files", files={"file": (nazwa, io.BytesIO(tresc), mime)}, headers=HEADERS
    )
    assert odpowiedz.status_code == 201, odpowiedz.text
    return odpowiedz.json()["id"]


def test_katalogi_uzytkownika(client: TestClient, settings: Settings) -> None:  # noqa: F811
    """Użytkownik zakłada własne katalogi i projekty, nazywa je i przypina."""
    przygotuj(client, settings)
    assert client.get("/api/storage/directories").json() == []

    utworzony = client.post(
        "/api/storage/directories",
        json={"nazwa": "  Faktury   2026 ", "rodzaj": "projekt", "kolor": "iris"},
        headers=HEADERS,
    )
    assert utworzony.status_code == 201, utworzony.text
    katalog = utworzony.json()
    assert katalog["nazwa"] == "Faktury 2026", "nadmiarowe spacje mają zniknąć"
    assert katalog["rodzaj"] == "projekt" and katalog["plikow"] == 0

    zmiana = client.patch(
        f"/api/storage/directories/{katalog['id']}",
        json={"nazwa": "Faktury", "przypiety": True},
        headers=HEADERS,
    )
    assert zmiana.status_code == 200, zmiana.text
    assert zmiana.json()["nazwa"] == "Faktury" and zmiana.json()["przypiety"] is True

    odrzucony = client.post(
        "/api/storage/directories", json={"nazwa": "Coś", "rodzaj": "bzdura"}, headers=HEADERS
    )
    assert odrzucony.status_code == 422

    podkatalog = client.post(
        "/api/storage/directories", json={"nazwa": "Kwartał", "parent_id": katalog["id"]}, headers=HEADERS
    ).json()
    wnuk = client.post(
        "/api/storage/directories", json={"nazwa": "Styczeń", "parent_id": podkatalog["id"]}, headers=HEADERS
    ).json()
    petla = client.patch(
        f"/api/storage/directories/{katalog['id']}", json={"parent_id": wnuk["id"]}, headers=HEADERS
    )
    assert petla.status_code == 422 and "podkatalogu" in petla.json()["detail"]
    przeniesiony = client.patch(
        f"/api/storage/directories/{wnuk['id']}", json={"parent_id": katalog["id"]}, headers=HEADERS
    )
    assert przeniesiony.status_code == 200 and przeniesiony.json()["parent_id"] == katalog["id"]


def test_filtrowanie_i_wyszukiwanie(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings, "filtr@example.com")
    wyslij(client, "umowa-najmu.pdf", b"%PDF-1.4", "application/pdf")
    wyslij(client, "wakacje.jpg", b"\xff\xd8\xff", "image/jpeg")
    wyslij(client, "spotkanie.mp3", b"ID3", "audio/mpeg")

    wszystkie = client.get("/api/storage").json()
    assert len(wszystkie["pliki"]) == 3
    assert wszystkie["przestrzen"]["limit"] > 0 and wszystkie["przestrzen"]["opis_limitu"]

    zdjecia = client.get("/api/storage", params={"rodzaj": "zdjecia"}).json()["pliki"]
    assert [plik["name"] for plik in zdjecia] == ["wakacje.jpg"]

    nagrania = client.get("/api/storage", params={"rodzaj": "nagrania"}).json()["pliki"]
    assert [plik["name"] for plik in nagrania] == ["spotkanie.mp3"]

    znalezione = client.get("/api/storage", params={"q": "najmu"}).json()["pliki"]
    assert [plik["name"] for plik in znalezione] == ["umowa-najmu.pdf"]

    # `%` i `_` są w LIKE znakami wieloznacznymi. Bez zasłonięcia ich szukanie „%”
    # oddawało **wszystkie** pliki, a podkreślenie zastępowało dowolny znak.
    assert client.get("/api/storage", params={"q": "%"}).json()["pliki"] == []
    assert client.get("/api/storage", params={"q": "umowa_najmu"}).json()["pliki"] == []


def test_porzadkowanie_plikow(client: TestClient, settings: Settings) -> None:  # noqa: F811
    """Plik trafia do katalogu, wraca z niego, a własny tytuł nie rusza nazwy z dysku."""
    przygotuj(client, settings, "porzadek@example.com")
    plik = wyslij(client, "scan_0012.pdf", b"%PDF", "application/pdf")
    katalog = client.post("/api/storage/directories", json={"nazwa": "Umowy"}, headers=HEADERS).json()

    przypisanie = client.post(
        "/api/storage/assign", json={"pliki": [plik], "katalog_id": katalog["id"]}, headers=HEADERS
    )
    assert przypisanie.status_code == 200 and przypisanie.json()["przeniesione"] == 1
    w_katalogu = client.get("/api/storage", params={"katalog_id": katalog["id"]}).json()["pliki"]
    assert [pozycja["id"] for pozycja in w_katalogu] == [plik]
    assert client.get("/api/storage", params={"bez_katalogu": True}).json()["pliki"] == []

    nazwany = client.patch(f"/api/storage/{plik}", json={"tytul": "Umowa najmu 2026"}, headers=HEADERS)
    assert nazwany.status_code == 200
    assert nazwany.json()["tytul"] == "Umowa najmu 2026"
    assert nazwany.json()["name"] == "scan_0012.pdf", "nazwa na dysku zostaje bez zmian"
    # Szukanie działa po własnym tytule, nie tylko po nazwie pliku.
    assert len(client.get("/api/storage", params={"q": "Umowa najmu"}).json()["pliki"]) == 1


def test_usuniecie_katalogu_nie_kasuje_plikow(client: TestClient, settings: Settings) -> None:  # noqa: F811
    """Katalog jest etykietą — jego usunięcie nie może zabrać treści bez wyraźnej zgody."""
    przygotuj(client, settings, "katalog@example.com")
    plik = wyslij(client, "notatka.txt", b"tresc", "text/plain")
    katalog = client.post("/api/storage/directories", json={"nazwa": "Tymczasowy"}, headers=HEADERS).json()
    client.post("/api/storage/assign", json={"pliki": [plik], "katalog_id": katalog["id"]}, headers=HEADERS)

    usuniecie = client.delete(f"/api/storage/directories/{katalog['id']}", headers=HEADERS)
    assert usuniecie.status_code == 200 and usuniecie.json()["usuniete_pliki"] == 0
    zostale = client.get("/api/storage").json()["pliki"]
    assert [pozycja["id"] for pozycja in zostale] == [plik]
    assert zostale[0]["katalog_id"] is None


def test_usuniecie_katalogu_z_plikami_na_zadanie(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings, "zplikami@example.com")
    plik = wyslij(client, "stare.txt", b"tresc", "text/plain")
    katalog = client.post("/api/storage/directories", json={"nazwa": "Do kosza"}, headers=HEADERS).json()
    client.post("/api/storage/assign", json={"pliki": [plik], "katalog_id": katalog["id"]}, headers=HEADERS)

    usuniecie = client.delete(
        f"/api/storage/directories/{katalog['id']}", params={"z_plikami": True}, headers=HEADERS
    )
    assert usuniecie.status_code == 200 and usuniecie.json()["usuniete_pliki"] == 1
    assert client.get("/api/storage").json()["pliki"] == []


def test_przestrzen_plikow_nie_przecieka_miedzy_kontami(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    przygotuj(client, settings, "pierwszy-plik@example.com")
    plik = wyslij(client, "prywatne.txt", b"tresc", "text/plain")
    katalog = client.post("/api/storage/directories", json={"nazwa": "Moje"}, headers=HEADERS).json()

    zaloz_konto(settings, "drugi-plik@example.com")
    client.post("/api/auth/logout", headers=HEADERS)
    zaloguj(client, "drugi-plik@example.com")

    assert client.get("/api/storage").json()["pliki"] == []
    assert client.get("/api/storage/directories").json() == []
    assert client.get("/api/storage", params={"katalog_id": katalog["id"]}).status_code == 404
    assert (
        client.patch(f"/api/storage/{plik}", json={"tytul": "Przejęte"}, headers=HEADERS).status_code == 404
    )
    assert client.delete(f"/api/storage/{plik}", headers=HEADERS).status_code == 404


def test_opis_pojedynczego_pliku(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj(client, settings, "opis-pliku@example.com")
    plik = wyslij(client, "umowa.txt", b"tresc", "text/plain")
    odpowiedz = client.get(f"/api/storage/{plik}")
    assert odpowiedz.status_code == 200, odpowiedz.text
    lista = client.get("/api/storage").json()["pliki"]
    assert odpowiedz.json() == lista[0], "kształt jak pozycja listy"
    assert client.get(f"/api/storage/{uuid.uuid4()}").status_code == 404
    # Trasa /katalogi nie zostaje przesłonięta trasą z identyfikatorem pliku.
    assert client.get("/api/storage/directories").status_code == 200


def test_opis_pliku_obcego_i_nieistniejacego_ta_sama_odpowiedz(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    przygotuj(client, settings, "opis-pierwszy@example.com")
    plik = wyslij(client, "prywatne.txt", b"tresc", "text/plain")
    zaloz_konto(settings, "opis-drugi@example.com")
    client.post("/api/auth/logout", headers=HEADERS)
    zaloguj(client, "opis-drugi@example.com")
    obcy = client.get(f"/api/storage/{plik}")
    brak = client.get(f"/api/storage/{uuid.uuid4()}")
    assert obcy.status_code == brak.status_code == 404
    assert obcy.json() == brak.json()


def test_plik_spoza_wynikow_listy_jest_dostepny_wprost(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    przygotuj(client, settings, "opis-stary@example.com")
    najstarszy = wyslij(client, "stary.txt", b"a", "text/plain")
    wyslij(client, "nowszy.txt", b"b", "text/plain")
    wyslij(client, "najnowszy.txt", b"c", "text/plain")
    okno = client.get("/api/storage", params={"limit": 1}).json()["pliki"]
    assert [p["id"] for p in okno] != [najstarszy], "najstarszy plik nie mieści się w oknie listy"
    assert client.get(f"/api/storage/{najstarszy}").json()["name"] == "stary.txt"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
