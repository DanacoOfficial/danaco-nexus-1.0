# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_isolation_accounts.py
# Responsibility:   Implements test_isolation_accounts.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Izolacja kont: rozmowy, pliki i przebiegi widzi wyłącznie ich właściciel.

Aplikacja przyjmuje logowanie administratora instalacji i kont klientów z Nexus Home.
Każde konto ma własną przestrzeń — bez tego każdy, komu przekazano dostęp do testów,
czytałby cudzą historię rozmów i cudze pliki.
"""

from __future__ import annotations

import asyncio
import io
import uuid
from pathlib import Path

import home_mock as home_atrapa
import pytest
import session_help as sesja_pomoc
from fastapi.testclient import TestClient
from home_mock import LIMITY_BEZ_PLANU
from sqlalchemy import update
from test_api import HEADERS, client, przygotuj_baze, settings  # noqa: F401
from test_research import FakeKnowledge

from nexus.api.app import create_app
from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Database, StoredFile
from nexus.home import accounts as konta
from nexus.payments.permissions import opis_przestrzeni


def konto(email: str) -> uuid.UUID:
    """Identyfikator konta Home (``sub``) klienta o danym adresie — stały dla testu."""
    return uuid.uuid5(uuid.NAMESPACE_URL, f"konto-home:{email}")


def zaloz_konto(ustawienia: Settings, email: str, *, z_asystentem: bool = False) -> uuid.UUID:  # noqa: F811
    """Konto klienta w Nexus Home, które Nexus już widział (pamięć kont).

    Domyślnie bez opłaconego planu; ``z_asystentem`` daje plan z usługą ``agent`` (rozmowy i zlecenia).
    """
    assert home_atrapa.biezaca is not None
    if z_asystentem:
        home_atrapa.biezaca.konto(
            konto(email), email=email, name="Tester", plan="premium", uslugi=["agent"], krotnosc_agenta=1
        )
    else:
        home_atrapa.biezaca.bez_planu(konto(email), email=email, name="Tester")

    async def run() -> None:
        database = Database(ustawienia.database_url)
        await database.create_schema()
        dane = {"email": email, "name": "Tester", "dostep": True}
        if z_asystentem:
            dane |= {"plan": "premium", "nexus_uslugi": ["agent"], "nexus_krotnosc_agenta": 1}
        await konta.zapisz(database, konto(email), dane)
        await database.close()

    asyncio.run(run())
    return konto(email)


def zapelnij_przestrzen(ustawienia: Settings, plik: uuid.UUID, rozmiar: int) -> None:
    """Podnosi zapisany rozmiar pliku do rozmiaru całej przestrzeni planu.

    Zajęte miejsce liczone jest z kolumny ``files.size``, więc konto da się „zapełnić”
    bez zapisywania na dysku stu megabajtów w każdym przebiegu testów.
    """

    async def run() -> None:
        database = Database(ustawienia.database_url)
        async with database.session() as session:
            await session.execute(update(StoredFile).where(StoredFile.id == plik).values(size=rozmiar))
        await database.close()

    asyncio.run(run())


def zaloguj(klient: TestClient, login: str) -> None:
    """Sesja konta klienta o adresie ``login``; ``admin`` — przestrzeń administratora instalacji."""
    sesja_pomoc.zaloguj(klient, ADMIN_OWNER if login == "admin" else konto(login))


def test_konto_home_zaczyna_od_pustej_przestrzeni(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj_baze(settings)
    zaloz_konto(settings, "tester@example.com", z_asystentem=True)
    zaloguj(client, "tester@example.com")
    assert client.get("/api/conversations").json() == []
    assert client.get("/api/auth/me").json() == {"username": "Tester", "cloud_url": ""}


def test_rozmowy_nie_przeciekaja_miedzy_kontami(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    przygotuj_baze(settings)
    zaloz_konto(settings, "pierwszy@example.com", z_asystentem=True)
    zaloz_konto(settings, "drugi@example.com", z_asystentem=True)

    zaloguj(client, "pierwszy@example.com")
    utworzona = client.post("/api/conversations", json={"title": "Sprawy pierwszego"}, headers=HEADERS)
    assert utworzona.status_code == 201, utworzona.text
    identyfikator = utworzona.json()["id"]
    assert [pozycja["title"] for pozycja in client.get("/api/conversations").json()] == ["Sprawy pierwszego"]

    client.post("/api/auth/logout", headers=HEADERS)
    zaloguj(client, "drugi@example.com")
    assert client.get("/api/conversations").json() == [], "drugie konto nie może widzieć cudzych rozmów"
    assert client.get(f"/api/conversations/{identyfikator}").status_code == 404
    zmiana = client.patch(f"/api/conversations/{identyfikator}", json={"title": "Przejęte"}, headers=HEADERS)
    assert zmiana.status_code == 404
    assert client.delete(f"/api/conversations/{identyfikator}", headers=HEADERS).status_code == 404

    client.post("/api/auth/logout", headers=HEADERS)
    zaloguj(client, "pierwszy@example.com")
    assert client.get(f"/api/conversations/{identyfikator}").status_code == 200, "właściciel dalej ma dostęp"


def test_pliki_nie_przeciekaja_miedzy_kontami(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    przygotuj_baze(settings)
    zaloz_konto(settings, "wlasciciel@example.com")
    zaloz_konto(settings, "obcy@example.com")

    zaloguj(client, "wlasciciel@example.com")
    wyslany = client.post(
        "/api/files",
        files={"file": ("notatka.txt", io.BytesIO(b"tresc prywatna"), "text/plain")},
        headers=HEADERS,
    )
    assert wyslany.status_code == 201, wyslany.text
    plik = wyslany.json()["id"]
    assert client.get(f"/api/files/{plik}/download").status_code == 200

    client.post("/api/auth/logout", headers=HEADERS)
    zaloguj(client, "obcy@example.com")
    assert client.get(f"/api/files/{plik}/download").status_code == 404
    assert client.get(f"/api/files/{plik}/thumbnail").status_code == 404


def test_administrator_nie_widzi_rozmow_klientow(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    """Konto administratora serwera jest osobną przestrzenią, nie widokiem na wszystkie."""
    przygotuj_baze(settings)
    zaloz_konto(settings, "klient@example.com")
    zaloguj(client, "klient@example.com")
    client.post("/api/conversations", json={"title": "Sprawy klienta"}, headers=HEADERS)

    client.post("/api/auth/logout", headers=HEADERS)
    zaloguj(client, "admin")
    assert client.get("/api/conversations").json() == []


def test_limit_przestrzeni_konta(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    tmp_path: Path,
) -> None:
    """Po wypełnieniu przestrzeni konta kolejny plik ma zostać odrzucony z czytelnym powodem.

    Przestrzeń wyznacza plan konta w Nexus Home, nie jedna wartość wspólna dla wszystkich: okres
    próbny planu wejściowego ma 100 MB. Komunikat podaje liczbę z planu.
    """
    przygotuj_baze(settings)
    zaloz_konto(settings, "pelne@example.com")
    zaloguj(client, "pelne@example.com")
    przestrzen_mb = LIMITY_BEZ_PLANU["przestrzen_mb"]

    pierwszy = client.post(
        "/api/files",
        files={"file": ("notatka.txt", io.BytesIO(b"x" * 10), "text/plain")},
        headers=HEADERS,
    )
    assert pierwszy.status_code == 201, pierwszy.text
    zapelnij_przestrzen(settings, uuid.UUID(pierwszy.json()["id"]), przestrzen_mb * 1024 * 1024)

    odrzucony = client.post(
        "/api/files",
        files={"file": ("duzy.txt", io.BytesIO(b"x" * 10), "text/plain")},
        headers=HEADERS,
    )
    assert odrzucony.status_code == 413, odrzucony.text
    detail = odrzucony.json()["detail"]
    assert "Przestrzeń konta" in detail
    assert opis_przestrzeni(przestrzen_mb) in detail


def test_skrzynki_pocztowe_sa_osobne_dla_kont(settings: Settings) -> None:  # noqa: F811
    """Plik z hasłami skrzynki należy do konta, nie do serwera."""
    import uuid

    from nexus.mail import config_path

    konto = uuid.uuid4()
    assert config_path(settings, ADMIN_OWNER) != config_path(settings, konto)
    assert str(konto) in config_path(settings, konto).name


@pytest.mark.parametrize("sciezka", ["/api/conversations", "/api/files/upload"])
def test_bez_logowania_nie_ma_dostepu(client: TestClient, sciezka: str) -> None:  # noqa: F811
    assert client.get(sciezka).status_code in (401, 404, 405)


def test_baza_wiedzy_nie_przecieka_miedzy_kontami(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    """Kolekcje bazy wiedzy to prywatne dokumenty — wyszukiwanie po cudzych byłoby wyciekiem."""
    przygotuj_baze(settings)
    zaloz_konto(settings, "autor@example.com")
    zaloz_konto(settings, "ciekawski@example.com")

    zaloguj(client, "autor@example.com")
    utworzona = client.post(
        "/api/research/collections", json={"name": "Umowy", "description": ""}, headers=HEADERS
    )
    assert utworzona.status_code == 201, utworzona.text
    kolekcja = utworzona.json()["id"]
    assert [pozycja["name"] for pozycja in client.get("/api/research/collections").json()] == ["Umowy"]

    client.post("/api/auth/logout", headers=HEADERS)
    zaloguj(client, "ciekawski@example.com")
    assert client.get("/api/research/collections").json() == []
    assert client.get(f"/api/research/collections/{kolekcja}/sources").status_code == 404
    assert client.get(f"/api/research/collections/{kolekcja}/notes").status_code == 404
    zmiana = client.patch(f"/api/research/collections/{kolekcja}", json={"name": "Przejęte"}, headers=HEADERS)
    assert zmiana.status_code == 404
    assert client.delete(f"/api/research/collections/{kolekcja}", headers=HEADERS).status_code == 404


def test_research_nie_przecieka_miedzy_kontami(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    """Źródła, notatki, badania i rozmowa z dokumentami — każda trasa Research sprawdza konto.

    Cudzy wpis daje 404 jak nieistniejący: sam kod odpowiedzi nie może potwierdzać, że pod
    identyfikatorem coś jest. Źródło i notatka należą do konta przez kolekcję, badanie przez rozmowę.
    """
    przygotuj_baze(settings)
    zaloz_konto(settings, "badacz@example.com")
    zaloz_konto(settings, "podgladacz@example.com")
    # Badanie to zlecenie asystenta, więc oba konta mają plan z usługą ``agent``.
    assert home_atrapa.biezaca is not None
    for adres in ("badacz@example.com", "podgladacz@example.com"):
        home_atrapa.biezaca.plan(konto(adres), "premium", "aktywna")
    client.app.state.knowledge = FakeKnowledge()  # type: ignore[attr-defined]

    zaloguj(client, "badacz@example.com")
    kolekcja = client.post("/api/research/collections", json={"name": "Najem"}, headers=HEADERS).json()["id"]
    dodane = client.post(
        f"/api/research/collections/{kolekcja}/sources",
        json={"title": "Umowa najmu", "content": "Czynsz 4 200 zł miesięcznie."},
        headers=HEADERS,
    )
    assert dodane.status_code == 201, dodane.text
    zrodlo = dodane.json()["id"]
    dopisana = client.post(
        f"/api/research/collections/{kolekcja}/notes", json={"content": "Negocjować czynsz."}, headers=HEADERS
    )
    assert dopisana.status_code == 201, dopisana.text
    notatka = dopisana.json()["id"]
    wyslany = client.post(
        "/api/files",
        files={"file": ("aneks.txt", io.BytesIO(b"Aneks do umowy najmu"), "text/plain")},
        headers=HEADERS,
    )
    assert wyslany.status_code == 201, wyslany.text
    plik = wyslany.json()["id"]
    # Badanie na końcu: zostawia zadanie w kolejce, a plan wejściowy pozwala na jedno naraz.
    rozpoczete = client.post(
        "/api/research/research",
        json={"question": "Jak negocjować czynsz najmu?", "depth": "quick", "save_sources": False},
        headers=HEADERS,
    )
    assert rozpoczete.status_code == 201, rozpoczete.text
    badanie = rozpoczete.json()["id"]

    client.post("/api/auth/logout", headers=HEADERS)
    zaloguj(client, "podgladacz@example.com")
    wlasna = client.post("/api/research/collections", json={"name": "Moje"}, headers=HEADERS).json()["id"]
    wlasne_zrodlo = client.post(
        f"/api/research/collections/{wlasna}/sources",
        json={"title": "Ustalenia", "content": "Własne ustalenia."},
        headers=HEADERS,
    ).json()["id"]

    assert client.get(f"/api/research/sources/{zrodlo}").status_code == 404
    # Samo sprawdzenie kolekcji docelowej pozwalało przenieść cudze źródło do własnej kolekcji.
    for zmiana in ({"title": "Przejęte"}, {"collection_id": wlasna}):
        odpowiedz = client.patch(f"/api/research/sources/{zrodlo}", json=zmiana, headers=HEADERS)
        assert odpowiedz.status_code == 404, zmiana
    assert client.post(f"/api/research/sources/{zrodlo}/indeksuj", headers=HEADERS).status_code == 404
    assert client.delete(f"/api/research/sources/{zrodlo}", headers=HEADERS).status_code == 404
    edycja = client.patch(f"/api/research/notes/{notatka}", json={"content": "Przejęte"}, headers=HEADERS)
    assert edycja.status_code == 404
    assert client.delete(f"/api/research/notes/{notatka}", headers=HEADERS).status_code == 404
    # Cudzy plik ani cudze źródło nie wchodzą do własnej kolekcji po samym identyfikatorze.
    z_pliku = client.post(
        f"/api/research/collections/{wlasna}/sources", json={"file_id": plik}, headers=HEADERS
    )
    assert z_pliku.status_code == 404
    dopisek = client.post(
        f"/api/research/collections/{wlasna}/notes",
        json={"content": "Dopisek", "source_id": zrodlo},
        headers=HEADERS,
    )
    assert dopisek.status_code == 404
    zawartosc = client.get(f"/api/research/collections/{wlasna}/sources").json()
    assert [pozycja["id"] for pozycja in zawartosc] == [wlasne_zrodlo]

    assert client.get(f"/api/research/research/{badanie}").status_code == 404
    assert client.delete(f"/api/research/research/{badanie}", headers=HEADERS).status_code == 404
    for wybor in (
        {"source_ids": [zrodlo]},
        {"note_ids": [notatka]},
        {"collection_id": kolekcja},
        # Nazwa cudzej kolekcji trafiała do tytułu rozmowy.
        {"source_ids": [wlasne_zrodlo], "collection_id": kolekcja},
    ):
        rozmowa = client.post("/api/research/conversation", json=wybor, headers=HEADERS)
        assert rozmowa.status_code == 404, (wybor, rozmowa.text)
    wlasne_badanie = client.post(
        "/api/research/research",
        json={"question": "Ile kosztuje wynajem biura?", "depth": "quick", "save_sources": False},
        headers=HEADERS,
    )
    assert wlasne_badanie.status_code == 201, wlasne_badanie.text
    wykaz = [pozycja["id"] for pozycja in client.get("/api/research/research").json()]
    assert wykaz == [wlasne_badanie.json()["id"]], "wykaz badań nie może pokazywać cudzych raportów"

    client.post("/api/auth/logout", headers=HEADERS)
    zaloguj(client, "badacz@example.com")
    zachowane = client.get(f"/api/research/sources/{zrodlo}")
    assert zachowane.status_code == 200, "właściciel dalej ma dostęp"
    assert zachowane.json()["title"] == "Umowa najmu" and zachowane.json()["collection_id"] == kolekcja
    notatki = client.get(f"/api/research/collections/{kolekcja}/notes").json()
    assert [pozycja["content"] for pozycja in notatki] == ["Negocjować czynsz."]
    assert [pozycja["id"] for pozycja in client.get("/api/research/research").json()] == [badanie]
    assert client.get(f"/api/research/research/{badanie}").status_code == 200


def test_wyszukiwanie_wektorowe_ma_warunek_na_konto() -> None:
    """Indeks Qdranta jest wspólny dla instalacji, więc rozdziela konta wyłącznie filtr.

    Bez warunku na `owner_id` zapytanie jednego konta trafiałoby we fragmenty dokumentów
    wszystkich pozostałych — wyciek gorszy niż cudza rozmowa, bo zwraca treść bez śladu,
    skąd pochodzi.
    """
    import inspect

    from nexus.knowledge import KnowledgeBase

    zrodlo_search = inspect.getsource(KnowledgeBase.search)
    assert "owner_id" in inspect.signature(KnowledgeBase.search).parameters
    assert 'key="owner_id"' in zrodlo_search, "wyszukiwanie nie filtruje po koncie"

    zrodlo_index = inspect.getsource(KnowledgeBase.index)
    assert "owner_id" in inspect.signature(KnowledgeBase.index).parameters
    assert '"owner_id"' in zrodlo_index, "indeksowanie nie zapisuje konta w ładunku"


def test_narzedzia_agenta_szukaja_tylko_w_dokumentach_konta() -> None:
    """Narzędzie `search_documents` przekazuje konto przebiegu do bazy wektorowej."""
    import inspect

    from nexus.tools import knowledge as narzedzia_wiedzy

    zrodlo = inspect.getsource(narzedzia_wiedzy.search_documents)
    assert "ctx.owner_id" in zrodlo, "narzędzie szuka bez ograniczenia do konta"


def test_klucze_urzadzen_nie_przeciekaja_miedzy_kontami(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    """Klucz urządzenia otwiera przestrzeń konta, więc musi należeć do konta.

    Bez właściciela telefon jednego użytkownika logowałby się do cudzych rozmów i plików,
    a lista urządzeń pokazywałaby wszystkim wszystko.
    """
    przygotuj_baze(settings)
    zaloz_konto(settings, "wlasciciel-telefonu@example.com")
    zaloz_konto(settings, "obcy-telefon@example.com")

    zaloguj(client, "wlasciciel-telefonu@example.com")
    utworzone = client.post("/api/devices", json={"name": "Telefon", "kind": "android"}, headers=HEADERS)
    assert utworzone.status_code == 201, utworzone.text
    urzadzenie = utworzone.json()["id"]
    assert [pozycja["name"] for pozycja in client.get("/api/devices").json()] == ["Telefon"]

    client.post("/api/auth/logout", headers=HEADERS)
    zaloguj(client, "obcy-telefon@example.com")
    assert client.get("/api/devices").json() == [], "drugie konto nie może widzieć cudzych kluczy"
    assert client.delete(f"/api/devices/{urzadzenie}", headers=HEADERS).status_code == 404


def test_klient_nie_dostaje_chmury_wlasciciela(tmp_path: Path) -> None:
    """Nextcloud ma konto właściciela. Klient bez synchronizacji nie dostaje ani odsyłacza, ani loginu."""
    ustawienia = Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="",
        chmura_public_url="https://cloud.example.pl",
        redis_url="",
        voice_warm_up=False,
        qdrant_url="http://127.0.0.1:1",
    )
    przygotuj_baze(ustawienia)
    zaloz_konto(ustawienia, "klient@example.com")
    with TestClient(create_app(ustawienia)) as klient:
        zaloguj(klient, "admin")
        assert klient.get("/api/auth/me").json()["cloud_url"] == "https://cloud.example.pl"
        assert klient.get("/api/cloud/sync").json()["user"] == ustawienia.chmura_user

        klient.post("/api/auth/logout", headers=HEADERS)
        zaloguj(klient, "klient@example.com")
        assert klient.get("/api/auth/me").json()["cloud_url"] == ""
        odmowa = klient.get("/api/cloud/sync")
        assert odmowa.status_code == 403
        assert ustawienia.chmura_user not in odmowa.text
        kalendarz = klient.get("/api/calendar/sync")
        assert kalendarz.status_code == 403
        assert ustawienia.chmura_user not in kalendarz.text


def test_klient_z_wlasnym_kontem_chmury_wchodzi_na_nie_przez_sso(tmp_path: Path) -> None:
    """Plan z synchronizacją daje konto Nextcloud — SSO i /me prowadzą na nie, nie na konto techniczne."""
    from nexus.cloud_accounts import _zapisz_haslo, uid_konta

    ustawienia = Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="",
        chmura_public_url="https://cloud.example.pl",
        chmura_token_file=tmp_path / "app" / "chmura-token",
        redis_url="",
        voice_warm_up=False,
        qdrant_url="http://127.0.0.1:1",
    )
    przygotuj_baze(ustawienia)
    owner = zaloz_konto(ustawienia, "pro@example.com")
    with TestClient(create_app(ustawienia)) as klient:
        zaloguj(klient, "pro@example.com")
        assert klient.get("/api/auth/sso").headers.get("x-nexus-user") is None
        assert klient.get("/api/auth/me").json()["cloud_url"] == ""

        _zapisz_haslo(ustawienia, uid_konta(owner), "haslo-konta")
        assert klient.get("/api/auth/sso").headers.get("x-nexus-user") == uid_konta(owner)
        assert klient.get("/api/auth/me").json()["cloud_url"] == "https://cloud.example.pl"
        # Kalendarz z telefonu łączy się z tym samym kontem Nextcloud, nie z kontem technicznym.
        kalendarz = klient.get("/api/calendar/sync")
        assert kalendarz.status_code == 200 and kalendarz.json()["user"] == uid_konta(owner)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
