# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_browser_agent.py
# Responsibility:   Implements test_browser_agent.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Przeglądarka agenta i zestaw stron: narzędzia, granice adresów, sterownik.

Agent miał dotąd odczyt strony po HTTP i jednorazowy zrzut — wszystko za kliknięciem albo
formularzem było dla niego zamknięte. Testy pilnują, że narzędzia są zarejestrowane, że
adresy sieci wewnętrznej nie przechodzą i że sterownik naprawdę otwiera stronę oraz klika
(ten ostatni tylko tam, gdzie jest Chromium i wyjście do sieci).
"""

from __future__ import annotations

import os
import uuid
from pathlib import Path

import pytest

from nexus.creative.browser import NODE, STEROWNIK, Przegladarka
from nexus.tools import registry
from nexus.tools.kit_www import KIT

NARZEDZIA_PRZEGLADARKI = ("browser_open", "browser_click", "browser_type", "browser_scroll", "browser_back")


def test_narzedzia_przegladarki_sa_w_rejestrze() -> None:
    nazwy = set(registry.names())
    assert set(NARZEDZIA_PRZEGLADARKI) <= nazwy


def test_narzedzia_zestawu_stron_sa_w_rejestrze() -> None:
    nazwy = set(registry.names())
    assert "site_kit_catalog" in nazwy
    # Generator stron zniknął 28.09.2026: agent sam wybiera szablon i układa stronę.
    assert not {"site_from_kit", "site_from_template"} & nazwy


def test_opis_przegladarki_mowi_kiedy_jej_uzyc() -> None:
    """Opis narzędzia jest jedyną instrukcją, jaką model widzi przy wyborze."""
    opis = registry.get("browser_open").description
    assert "browser_click" in opis
    assert "web_fetch_page" in opis, "model musi wiedzieć, kiedy wystarczy zwykły odczyt"


@pytest.mark.parametrize(
    "adres",
    ["http://127.0.0.1:8930/", "http://localhost/", "http://192.168.0.5/", "file:///etc/passwd"],
)
def test_adresy_sieci_wewnetrznej_nie_przechodza(adres: str) -> None:
    from nexus.research.web import check_url

    with pytest.raises(Exception):  # noqa: B017 - rodzaj wyjątku zależy od powodu odrzucenia
        check_url(adres)


def test_sterownik_jest_na_swoim_miejscu() -> None:
    assert STEROWNIK.is_file()


def test_przegladarka_bez_okna_nie_dziedziczy_ekranu(monkeypatch: pytest.MonkeyPatch) -> None:
    """Zawieszony wspólny ekran (Xvfb) nie może zatrzymać przeglądarki, która okna nie potrzebuje."""
    from nexus.creative.browser import ZMIENNE_EKRANU, Przegladarka

    monkeypatch.setenv("DISPLAY", ":99")
    monkeypatch.setenv("XAUTHORITY", "/nie/ma/xauth")
    monkeypatch.setenv("WAYLAND_DISPLAY", "wayland-0")
    srodowisko = Przegladarka()._srodowisko()
    assert not ZMIENNE_EKRANU & set(srodowisko)
    assert srodowisko["PLAYWRIGHT_BROWSERS_PATH"]


@pytest.mark.skipif(
    not Path(NODE).exists() or os.environ.get("DANACO_NEXUS_1_WITHOUT_NETWORK") == "1",
    reason="brak Node albo test bez sieci",
)
def test_sterownik_otwiera_strone_i_klika(monkeypatch: pytest.MonkeyPatch) -> None:
    # Własne okno z własnym kontem: gniazdo sesji konta administratora jest wspólne dla wszystkich
    # procesów tego użytkownika (inne pliki testów, praca agenta), więc pod równoległym
    # uruchomieniem „na koncie działa już przeglądarka” kończyło test. Luźniejsze limity czasu
    # sterownika – start Chromium i ładowanie strony pod obciążeniem trwają dłużej niż 20 s.
    monkeypatch.setenv("DANACO_NEXUS_1_TIME_ACTION_MS", "60000")
    okno = Przegladarka(uuid.uuid4())
    try:
        stan = okno.polecenie({"akcja": "otworz", "adres": "https://example.com"})
        assert stan["tytul"]
        assert stan["elementy"], "strona bez wykazu elementów jest dla modelu nieklikalna"
        nazwa = stan["elementy"][0]["nazwa"]
        po_kliknieciu = okno.polecenie({"akcja": "klik", "co": nazwa})
        assert po_kliknieciu["adres"] != stan["adres"]
        assert okno.polecenie({"akcja": "wstecz"})["adres"].startswith("https://example.com")
    finally:
        okno.zamknij()


@pytest.mark.skipif(not KIT.is_dir(), reason="Web Kit nie jest zainstalowany")
def test_katalog_zestawu_stron_ma_presety_i_motywy() -> None:
    from nexus.tools.kit_www import _lista_katalogow, _presety

    assert len(_presety()) >= 5
    assert len(_lista_katalogow(KIT / "themes")) >= 5


class _SterownikPodstawiony:
    """Zastępuje okno Chromium: zlicza polecenia i zwraca stały stan strony."""

    def __init__(self) -> None:
        self.polecenia: list[dict] = []

    def polecenie(self, dane: dict) -> dict:
        self.polecenia.append(dane)
        return {"adres": "https://example.com/", "tytul": "Przykład", "tekst": "treść", "elementy": []}


@pytest.fixture
def sterownik(monkeypatch: pytest.MonkeyPatch) -> _SterownikPodstawiony:
    okno = _SterownikPodstawiony()
    monkeypatch.setattr("nexus.tools.browser.przegladarka", lambda: okno)
    return okno


def _wywolania() -> list[tuple[str, dict]]:
    return [
        ("browser_open", {"adres": "https://example.com"}),
        ("browser_click", {"co": "Cennik"}),
        ("browser_type", {"pole": "Szukaj", "tekst": "abc"}),
        ("browser_scroll", {"ile": 400}),
        ("browser_back", {}),
    ]


@pytest.mark.parametrize("nazwa", NARZEDZIA_PRZEGLADARKI)
def test_narzedzia_przegladarki_wolaja_sterownik(
    harness, sterownik: _SterownikPodstawiony, nazwa: str
) -> None:
    ctx = harness.context()
    argumenty = dict(_wywolania())[nazwa]
    narzedzie = registry.get(nazwa)
    wynik = narzedzie.handler(ctx, narzedzie.parse(argumenty))
    assert len(sterownik.polecenia) == 1
    assert wynik.data["adres"] == "https://example.com/"
    assert "kod" not in wynik.data


def test_sterownik_nie_dostaje_konfiguracji_serwera(monkeypatch: pytest.MonkeyPatch) -> None:
    """Proces serwera MCP ma adres bazy i ścieżki kluczy; sterownik i Chromium ich nie widzą."""
    monkeypatch.setenv("DANACO_NEXUS_1_DATABASE_URL", "postgresql://nexus@127.0.0.1/baza")
    monkeypatch.setenv("DANACO_NEXUS_1_STRIPE_KEY_FILE", "/opt/test-host-config/stripe")
    srodowisko = Przegladarka(uuid.uuid4())._srodowisko()
    assert "DANACO_NEXUS_1_DATABASE_URL" not in srodowisko
    assert "DANACO_NEXUS_1_STRIPE_KEY_FILE" not in srodowisko


def test_sterownik_nie_wylacza_izolacji_chromium_na_stale() -> None:
    assert "--no-sandbox" not in STEROWNIK.read_text(encoding="utf-8")


@pytest.mark.skipif(
    not Path(NODE).exists() or os.environ.get("DANACO_NEXUS_1_WITHOUT_NETWORK") == "1",
    reason="brak Node albo test bez sieci",
)
def test_sterownik_dziala_w_piaskownicy(monkeypatch: pytest.MonkeyPatch) -> None:
    from nexus.agent import sandbox as piaskownica
    from nexus.creative.browser import piaskownica_wlaczona

    if not piaskownica_wlaczona():
        pytest.skip("bwrap niedostępny")
    monkeypatch.setenv("DANACO_NEXUS_1_TIME_ACTION_MS", "60000")
    okno = Przegladarka(uuid.uuid4())
    try:
        stan = okno.polecenie({"akcja": "otworz", "adres": "https://example.com"})
        assert stan["tytul"]
        assert okno._proces is not None
        assert okno._proces.args[0] == piaskownica.znajdz_bwrap()
    finally:
        okno.zamknij()


@pytest.mark.skipif(not Path(NODE).exists(), reason="brak środowiska Node")
def test_sterownik_bez_piaskownicy_otwiera_strone(monkeypatch: pytest.MonkeyPatch) -> None:
    """Instalacja bez ``bwrap``: sterownik startuje wprost i sam zakłada katalog gniazda konta."""
    from nexus.creative import browser as przegladarka

    monkeypatch.setattr(przegladarka, "piaskownica_wlaczona", lambda: False)
    okno = Przegladarka(uuid.uuid4())
    try:
        stan = okno.polecenie({"akcja": "otworz", "adres": "about:blank"})
        assert stan["ok"]
        assert okno._proces is not None
        assert okno._proces.args[0] == NODE
    finally:
        okno.zamknij()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
