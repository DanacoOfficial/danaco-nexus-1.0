# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/tests/test_family_company.py
# Responsibility:   Implements test_family_company.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Panel konta: rodzina, organizacja i dane Sync — Home jako proxy do Nexusa i serwera Sync."""

from __future__ import annotations

import json
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient

from nexus_home import family_company as rodzina_firma
from nexus_home.api.app import create_app
from nexus_home.config import Settings

HASLO_KLIENTA = "klient-portalu-2026"
HEADERS = {"X-Nexus-Request": "1"}
SEKRET_NEXUSA = "sekret-nexusa-testowy-0123456789abcdef"
SEKRET_SYNC = "sekret-sync-testowy-0123456789abcdef"
NEXUS = "http://nexus.test"
SYNC = "http://sync.test"


class AtrapaUslug:
    """Zapisuje wywołania i odpowiada według tabeli (host, metoda, ścieżka) → (status, treść)."""

    def __init__(self) -> None:
        self.zadania: list[httpx.Request] = []
        self.odpowiedzi: dict[tuple[str, str, str], tuple[int, Any]] = {}
        self.wyjatek: Exception | None = None

    def ustaw(self, host: str, metoda: str, sciezka: str, status: int, tresc: Any = None) -> None:
        self.odpowiedzi[(host, metoda, sciezka)] = (status, tresc)

    def __call__(self, zadanie: httpx.Request) -> httpx.Response:
        self.zadania.append(zadanie)
        if self.wyjatek is not None:
            raise self.wyjatek
        sciezka = zadanie.url.path
        for (host, metoda, wzorzec), (status, tresc) in self.odpowiedzi.items():
            if zadanie.url.host == host and zadanie.method == metoda and sciezka.endswith(wzorzec):
                return httpx.Response(status, json=tresc) if tresc is not None else httpx.Response(status)
        return httpx.Response(599)


@pytest.fixture
def uslugi() -> AtrapaUslug:
    return AtrapaUslug()


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    (tmp_path / "sekret-nexusa").write_text(f"{SEKRET_NEXUSA}\n", encoding="utf-8")
    (tmp_path / "sekret-sync").write_text(f"{SEKRET_SYNC}\n", encoding="utf-8")
    return Settings(
        data_dir=tmp_path / "data",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'konta.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="",
        nexus_url=NEXUS,
        nexus_sekret_plik=tmp_path / "sekret-nexusa",
        sync_url=SYNC,
        sync_sekret_plik=tmp_path / "sekret-sync",
    )


@pytest.fixture
def client(settings: Settings, uslugi: AtrapaUslug) -> Iterator[TestClient]:
    with TestClient(create_app(settings, dzienniki=False), base_url="https://test.danaco-nexus.pl") as klient:
        klient.app.state.nexus_transport = httpx.MockTransport(uslugi)
        klient.app.state.sync_transport = httpx.MockTransport(uslugi)
        yield klient


def zaloguj(client: TestClient) -> str:
    """Zakłada konto, zwraca jego identyfikator (``sub``)."""
    odpowiedz = client.post(
        "/api/account/registration",
        json={"email": "ania@example.com", "password": HASLO_KLIENTA, "name": "Ania Nowak", "zgoda": True},
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 201, odpowiedz.text
    return client.get("/api/account/me").json()["id"]


def test_wszystkie_punkty_wymagaja_sesji(client: TestClient, uslugi: AtrapaUslug) -> None:
    for metoda, adres in (
        ("get", "/api/account/family"),
        ("get", "/api/account/organization"),
        ("get", "/api/account/organization/directory-rules"),
        ("get", "/api/account/sync"),
        ("post", "/api/account/family/invitations"),
        ("put", "/api/account/organization/rules"),
        ("delete", "/api/account/sync"),
    ):
        assert getattr(client, metoda)(adres, headers=HEADERS).status_code == 401, adres
    assert uslugi.zadania == []


def test_zmiany_wymagaja_naglowka_zadania(client: TestClient, uslugi: AtrapaUslug) -> None:
    zaloguj(client)
    assert client.post("/api/account/family/join", json={"kod": "ABCDEFGHJK"}).status_code == 403
    assert uslugi.zadania == []


def test_odczyt_rodziny_niesie_sub_sekret_i_dane_konta(client: TestClient, uslugi: AtrapaUslug) -> None:
    sub = zaloguj(client)
    uslugi.ustaw("nexus.test", "GET", f"/api/internal/accounts/{sub}/family", 200, {"rodzina": None})
    odpowiedz = client.get("/api/account/family")
    assert odpowiedz.status_code == 200 and odpowiedz.json() == {"rodzina": None}
    assert odpowiedz.headers["cache-control"] == "no-store"
    (zadanie,) = uslugi.zadania
    assert zadanie.headers[rodzina_firma.NAGLOWEK_NEXUSA] == SEKRET_NEXUSA
    assert dict(zadanie.url.params) == {"email": "ania@example.com", "nazwa": "Ania Nowak"}


def test_zakladanie_rodziny_i_organizacji_przekazuje_nazwe_i_tozsamosc(
    client: TestClient, uslugi: AtrapaUslug
) -> None:
    sub = zaloguj(client)
    uslugi.ustaw("nexus.test", "POST", f"/accounts/{sub}/family", 201, {"rodzina": {"id": "r1"}})
    uslugi.ustaw("nexus.test", "POST", f"/accounts/{sub}/organization", 201, {"organizacja": {"id": "o1"}})
    assert client.post("/api/account/family", json={"nazwa": "Nowakowie"}, headers=HEADERS).status_code == 201
    assert (
        client.post("/api/account/organization", json={"nazwa": "Firma"}, headers=HEADERS).status_code == 201
    )
    rodzina, organizacja = (json.loads(z.content) for z in uslugi.zadania)
    assert rodzina == {"rodzina": "Nowakowie", "email": "ania@example.com", "nazwa": "Ania Nowak"}
    assert organizacja == {"organizacja": "Firma", "email": "ania@example.com", "nazwa": "Ania Nowak"}


def test_odmowa_nexusa_wraca_z_komunikatem_kodem_i_polami(client: TestClient, uslugi: AtrapaUslug) -> None:
    sub = zaloguj(client)
    uslugi.ustaw(
        "nexus.test",
        "PUT",
        f"/accounts/{sub}/family/children/00000000-0000-0000-0000-000000000001/rules",
        422,
        {
            "kod": "bledne_dane",
            "komunikat": "Popraw zaznaczone pola.",
            "pola": {"tryb_filtra": "Wybierz tryb."},
        },
    )
    odpowiedz = client.put(
        "/api/account/family/children/00000000-0000-0000-0000-000000000001/rules",
        json={
            "tryb_filtra": "x",
            "bezpieczne_wyszukiwanie": True,
            "blokada_incognito": True,
        },
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 422
    assert odpowiedz.json() == {
        "detail": "Popraw zaznaczone pola.",
        "kod": "bledne_dane",
        "pola": {"tryb_filtra": "Wybierz tryb."},
    }


def test_konflikt_nexusa_nie_gubi_kodu(client: TestClient, uslugi: AtrapaUslug) -> None:
    sub = zaloguj(client)
    uslugi.ustaw(
        "nexus.test",
        "POST",
        f"/accounts/{sub}/family/join",
        409,
        {"kod": "juz_w_rodzinie", "komunikat": "To konto należy już do rodziny."},
    )
    odpowiedz = client.post("/api/account/family/join", json={"kod": "ABCDEFGHJK"}, headers=HEADERS)
    assert odpowiedz.status_code == 409
    assert odpowiedz.json() == {"detail": "To konto należy już do rodziny.", "kod": "juz_w_rodzinie"}


@pytest.mark.parametrize(("status", "kod"), [(401, "sekret_niezgodny"), (500, "x"), (503, "x")])
def test_awaria_i_niezgodny_sekret_daja_503_bez_szczegolow(
    client: TestClient, uslugi: AtrapaUslug, status: int, kod: str
) -> None:
    sub = zaloguj(client)
    uslugi.ustaw(
        "nexus.test", "GET", f"/accounts/{sub}/organization", status, {"kod": kod, "komunikat": "wewnętrzne"}
    )
    odpowiedz = client.get("/api/account/organization")
    assert odpowiedz.status_code == 503
    assert odpowiedz.json() == {"detail": rodzina_firma.NIEDOSTEPNE, "kod": "usluga_niedostepna"}


def test_odmowa_roli_403_jest_pokazywana_jako_odmowa(client: TestClient, uslugi: AtrapaUslug) -> None:
    sub = zaloguj(client)
    uslugi.ustaw(
        "nexus.test",
        "GET",
        f"/accounts/{sub}/organization",
        403,
        {"kod": "brak_uprawnien", "komunikat": "Tę operację może wykonać tylko administrator organizacji."},
    )
    odpowiedz = client.get("/api/account/organization")
    assert odpowiedz.status_code == 403
    assert odpowiedz.json() == {
        "detail": "Tę operację może wykonać tylko administrator organizacji.",
        "kod": "brak_uprawnien",
    }


@pytest.mark.parametrize("status", [404, 410, 202, 403])
def test_dane_sync_inna_odpowiedz_niz_200_daje_503(
    client: TestClient, uslugi: AtrapaUslug, status: int
) -> None:
    sub = zaloguj(client)
    uslugi.ustaw("sync.test", "GET", f"/internal/accounts/{sub}/sync", status, {"types": [], "devices": []})
    odpowiedz = client.get("/api/account/sync")
    assert odpowiedz.status_code == 503 and odpowiedz.json()["kod"] == "usluga_niedostepna"


def test_czyszczenie_sync_bez_204_nie_jest_sukcesem(client: TestClient, uslugi: AtrapaUslug) -> None:
    sub = zaloguj(client)
    uslugi.ustaw("sync.test", "DELETE", f"/internal/accounts/{sub}/sync", 404)
    odpowiedz = client.request(
        "DELETE", "/api/account/sync", json={"password": HASLO_KLIENTA}, headers=HEADERS
    )
    assert odpowiedz.status_code == 503 and odpowiedz.json()["kod"] == "usluga_niedostepna"


def test_widok_sync_znosi_brak_pol() -> None:
    widok = rodzina_firma.widok_sync(
        {"types": [{"dataType": 32904}, "zepsute", {"items": 4}], "devices": [{"id": "d1"}, 7]}
    )
    assert widok["typy"] == [
        {"etykieta": "Zakładki", "elementy": 0},
        {"etykieta": "Inne dane", "elementy": 4},
    ]
    assert widok["przegladarki"] == [{"nazwa": "Przeglądarka", "system": "", "wersja": "", "ostatnio_at": ""}]
    assert rodzina_firma.widok_sync({"types": "x", "devices": None}) == {"typy": [], "przegladarki": []}


def test_brak_polaczenia_z_nexusem_daje_503(client: TestClient, uslugi: AtrapaUslug) -> None:
    zaloguj(client)
    uslugi.wyjatek = httpx.ConnectError("odmowa")
    odpowiedz = client.get("/api/account/family")
    assert odpowiedz.status_code == 503 and odpowiedz.json()["kod"] == "usluga_niedostepna"


def test_bez_konfiguracji_sekcje_sa_wylaczone(settings: Settings, uslugi: AtrapaUslug) -> None:
    bez_nexusa = settings.model_copy(update={"nexus_url": ""})
    with TestClient(
        create_app(bez_nexusa, dzienniki=False), base_url="https://test.danaco-nexus.pl"
    ) as klient:
        klient.app.state.nexus_transport = httpx.MockTransport(uslugi)
        zaloguj(klient)
        odpowiedz = klient.get("/api/account/family")
        assert odpowiedz.status_code == 200
        assert odpowiedz.json() == {"wylaczone": True, "komunikat": rodzina_firma.WYLACZONE}
        assert klient.get("/api/account/organization/directory-rules").json()["wylaczone"] is True
    assert uslugi.zadania == []


def test_pusty_plik_sekretu_wylacza_sekcje(settings: Settings, uslugi: AtrapaUslug, tmp_path: Path) -> None:
    (tmp_path / "sekret-nexusa").write_text("\n", encoding="utf-8")
    with TestClient(create_app(settings, dzienniki=False), base_url="https://test.danaco-nexus.pl") as klient:
        klient.app.state.nexus_transport = httpx.MockTransport(uslugi)
        zaloguj(klient)
        assert klient.get("/api/account/organization").json()["wylaczone"] is True
    assert uslugi.zadania == []


def test_katalog_zasad_jest_pobierany_bez_sekretu(client: TestClient, uslugi: AtrapaUslug) -> None:
    zaloguj(client)
    katalog = {"wersja": 1, "zasady": [{"nazwa": "PrintingEnabled", "typ": "boolean"}]}
    uslugi.ustaw("nexus.test", "GET", "/api/nexus-one/directory-rules", 200, katalog)
    odpowiedz = client.get("/api/account/organization/directory-rules")
    assert odpowiedz.status_code == 200 and odpowiedz.json() == katalog
    assert rodzina_firma.NAGLOWEK_NEXUSA not in uslugi.zadania[0].headers


def test_widok_sync_ma_polskie_nazwy_i_scala_typy() -> None:
    widok = rodzina_firma.widok_sync(
        {
            "types": [
                {"dataType": 32904, "items": 120},
                {"dataType": 45873, "items": 8},
                {"dataType": 999999, "items": 2},
                {"dataType": 888888, "items": 3},
            ],
            "devices": [
                {
                    "id": "d1",
                    "name": "Laptop",
                    "platform": "linux",
                    "clientVersion": None,
                    "lastSeenAt": "2026-10-11T08:00:00.000Z",
                }
            ],
        }
    )
    assert widok["typy"] == [
        {"etykieta": "Zakładki", "elementy": 120},
        {"etykieta": "Hasła", "elementy": 8},
        {"etykieta": "Inne dane", "elementy": 5},
    ]
    assert widok["przegladarki"] == [
        {"nazwa": "Laptop", "system": "linux", "wersja": "", "ostatnio_at": "2026-10-11T08:00:00.000Z"}
    ]
    assert rodzina_firma.widok_sync(None) == {"typy": [], "przegladarki": []}


def test_dane_sync_z_serwera_sync(client: TestClient, uslugi: AtrapaUslug) -> None:
    sub = zaloguj(client)
    uslugi.ustaw("sync.test", "GET", f"/internal/accounts/{sub}/sync", 200, {"types": [], "devices": []})
    odpowiedz = client.get("/api/account/sync")
    assert odpowiedz.status_code == 200 and odpowiedz.json() == {"typy": [], "przegladarki": []}
    assert uslugi.zadania[0].headers[rodzina_firma.NAGLOWEK_SYNC] == SEKRET_SYNC


def test_czyszczenie_sync_wymaga_hasla(client: TestClient, uslugi: AtrapaUslug) -> None:
    sub = zaloguj(client)
    uslugi.ustaw("sync.test", "DELETE", f"/internal/accounts/{sub}/sync", 204)
    zle = client.request("DELETE", "/api/account/sync", json={"password": "zle-haslo-2026"}, headers=HEADERS)
    assert zle.status_code == 401 and zle.json()["kod"] == "haslo_nieprawidlowe"
    assert uslugi.zadania == []
    dobre = client.request("DELETE", "/api/account/sync", json={"password": HASLO_KLIENTA}, headers=HEADERS)
    assert dobre.status_code == 204
    assert [z.method for z in uslugi.zadania] == ["DELETE"]


def test_awaria_sync_przy_czyszczeniu_daje_503(client: TestClient, uslugi: AtrapaUslug) -> None:
    zaloguj(client)
    uslugi.wyjatek = httpx.ReadTimeout("czas")
    odpowiedz = client.request(
        "DELETE", "/api/account/sync", json={"password": HASLO_KLIENTA}, headers=HEADERS
    )
    assert odpowiedz.status_code == 503 and odpowiedz.json()["kod"] == "usluga_niedostepna"


def test_czyszczenie_sync_ma_limit_blednych_hasel(client: TestClient, uslugi: AtrapaUslug) -> None:
    zaloguj(client)
    kody = [
        client.request(
            "DELETE", "/api/account/sync", json={"password": "zle-haslo-2026"}, headers=HEADERS
        ).status_code
        for _ in range(30)
    ]
    assert kody[0] == 401 and kody[-1] == 429


@pytest.mark.parametrize("pole", ["nexus_url", "sync_url"])
def test_adresy_nexusa_i_sync_sa_sprawdzane(tmp_path: Path, pole: str) -> None:
    with pytest.raises(ValueError, match=pole.upper()):
        Settings(data_dir=tmp_path / "data", **{pole: "ftp://127.0.0.1"})


def test_godziny_dostepu_dziecka_przechodza_do_nexusa_tylko_gdy_podane(
    client: TestClient, uslugi: AtrapaUslug
) -> None:
    sub = zaloguj(client)
    dziecko = "00000000-0000-0000-0000-000000000001"
    sciezka = f"/accounts/{sub}/family/children/{dziecko}/rules"
    uslugi.ustaw("nexus.test", "PUT", sciezka, 200, {"ustawienia": {}})
    zasady = {"tryb_filtra": "blocklist", "bezpieczne_wyszukiwanie": True, "blokada_incognito": False}
    okna = [{"days": [1, 2, 3, 4, 5], "from": "15:00", "to": "19:30"}]
    adres = f"/api/account/family/children/{dziecko}/rules"

    assert client.put(adres, json={**zasady, "godziny_dostepu": okna}, headers=HEADERS).status_code == 200
    assert client.put(adres, json={**zasady, "godziny_dostepu": []}, headers=HEADERS).status_code == 200
    assert client.put(adres, json=zasady, headers=HEADERS).status_code == 200
    z_oknami, zdjete, bez_klucza = (json.loads(z.content) for z in uslugi.zadania)
    assert z_oknami["godziny_dostepu"] == okna
    assert zdjete["godziny_dostepu"] == []
    assert "godziny_dostepu" not in bez_klucza

    za_duzo = [{"days": [1], "from": "08:00", "to": "09:00"}] * 29
    assert client.put(adres, json={**zasady, "godziny_dostepu": za_duzo}, headers=HEADERS).status_code == 422

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
