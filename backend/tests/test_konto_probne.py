"""Wejście bez rejestracji: „Wypróbuj” otwiera aplikację, nie pokaz obok niej.

Konto próbne zakłada Nexus Home na prośbę Nexusa — ma własną przestrzeń, własne kredyty i własny
termin ważności. Testy pilnują trzech rzeczy: że gość dostaje aplikację, że nie widzi
cudzych danych i że z jednego łącza nie da się zakładać kont bez końca.
"""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient
from home_atrapa import AtrapaHome
from test_api import HEADERS, client, przygotuj_baze, settings  # noqa: F401
from test_izolacja_kont import zaloguj, zaloz_konto  # noqa: F401

from nexus.config import Settings


def test_blad_zakladania_konta_goscia_oddaje_rezerwacje(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Błąd po rezerwacji w ``POST /api/auth/gosc`` (tu: przy zapisie konta Home) oddaje miejsce
    w dobowym limicie łącza — nieudane próby nie mogą go zjadać (przegląd P3)."""
    from test_pulapy import AtrapaValkey

    from nexus.api import auth

    valkey = AtrapaValkey()
    client.app.state.goscie = auth.LicznikKontGoscia(3, etap="proba", sol="s", klient=valkey)  # type: ignore[attr-defined]

    async def awaria(*_: object, **__: object) -> None:
        raise RuntimeError("baza chwilowo niedostępna")

    monkeypatch.setattr(auth.konta, "zapisz", awaria)
    with pytest.raises(RuntimeError):
        client.post("/api/auth/gosc", headers=HEADERS)
    assert valkey.wartosci and set(valkey.wartosci.values()) == {0}, "rezerwacja wróciła do puli"
    assert all(klucz in valkey.wygasa for klucz in valkey.wartosci), "licznik zachował czas życia"


def test_gosc_dostaje_wlasne_konto_i_kredyty(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj_baze(settings)
    odpowiedz = client.post("/api/auth/gosc", headers=HEADERS)
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert odpowiedz.json()["gosc"] == "1"

    ja = client.get("/api/auth/me")
    assert ja.status_code == 200, ja.text
    assert ja.json()["gosc"] == "1"
    assert ja.json()["username"] != "admin", "gość nie może widzieć nazwy administratora instalacji"

    saldo = client.get("/api/platnosci/kredyty")
    assert saldo.status_code == 200, saldo.text
    assert saldo.json()["saldo"] > 0, "bez kredytów konto próbne nie zleciłoby ani jednego zadania"

    # To ma być aplikacja, a nie makieta: rozmowy działają od razu.
    utworzona = client.post("/api/conversations", json={"title": "Pierwsza sprawa"}, headers=HEADERS)
    assert utworzona.status_code == 201, utworzona.text


def test_gosc_nie_widzi_cudzych_rozmow(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj_baze(settings)
    zaloz_konto(settings, "klient@example.com")
    zaloguj(client, "klient@example.com")
    client.post("/api/conversations", json={"title": "Sprawy klienta"}, headers=HEADERS)
    client.post("/api/auth/logout", headers=HEADERS)

    client.post("/api/auth/gosc", headers=HEADERS)
    assert client.get("/api/conversations").json() == []


def test_kazde_wejscie_to_osobne_konto(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj_baze(settings)
    client.post("/api/auth/gosc", headers=HEADERS)
    client.post("/api/conversations", json={"title": "Pierwszy gość"}, headers=HEADERS)
    client.post("/api/auth/logout", headers=HEADERS)

    client.post("/api/auth/gosc", headers=HEADERS)
    assert client.get("/api/conversations").json() == [], "drugi gość zaczyna od pustej historii"


def test_limit_kont_z_jednego_adresu(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj_baze(settings)
    for _ in range(settings.goscie_na_adres):
        assert client.post("/api/auth/gosc", headers=HEADERS).status_code == 200
    odmowa = client.post("/api/auth/gosc", headers=HEADERS)
    assert odmowa.status_code == 429


def test_gosc_wymaga_naglowka_aplikacji(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj_baze(settings)
    assert client.post("/api/auth/gosc").status_code == 403


@pytest.mark.parametrize("sciezka", ["/api/conversations", "/api/platnosci/kredyty"])
def test_bez_wejscia_brak_dostepu(client: TestClient, settings: Settings, sciezka: str) -> None:  # noqa: F811
    przygotuj_baze(settings)
    assert client.get(sciezka).status_code == 401


def test_home_niedostepny_daje_503_i_oddaje_rezerwacje(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    home: AtrapaHome,
) -> None:
    """Gdy Home nie założy konta, gość dostaje 503, a nieudana próba nie zjada limitu łącza."""
    przygotuj_baze(settings)
    home.awaria = True
    odmowa = client.post("/api/auth/gosc", headers=HEADERS)
    assert odmowa.status_code == 503
    assert odmowa.json()["detail"] == "Wejście bez rejestracji jest chwilowo niedostępne."
    home.awaria = False
    for _ in range(settings.goscie_na_adres):
        assert client.post("/api/auth/gosc", headers=HEADERS).status_code == 200


def test_konto_probne_powstaje_w_home(client: TestClient, settings: Settings, home: AtrapaHome) -> None:  # noqa: F811
    """Konto próbne zakłada Home (klucz aplikacji); Nexus zapamiętuje je jako próbne bez tokenów Home."""
    przygotuj_baze(settings)
    assert client.post("/api/auth/gosc", headers=HEADERS).status_code == 200
    probne = [wpis for wpis in home.konta.values() if wpis.konto_probne]
    assert len(probne) == 1
    assert ("POST", "/api/dostep/konta-probne") in home.wywolania
    assert client.get("/api/auth/me").json() == {"username": "Konto próbne", "cloud_url": "", "gosc": "1"}
