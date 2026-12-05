# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_security.py
# Responsibility:   Implements test_security.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Testy poprawek bezpieczeństwa nowych powierzchni publicznych: konta, chmura, krótkie odpowiedzi modelu.

Każdy test opisuje jedno nadużycie, które przed poprawką było możliwe: wejście konta
klienta do panelu redakcyjnego portalu, przejęcie cudzej rozmowy przez import z chmury
i wyciek treści błędu serwera w krótkiej odpowiedzi modelu.
"""

from __future__ import annotations

import asyncio
import io
import json
import threading
import time
import uuid
from pathlib import Path
from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient
from home_mock import LIMITY_BEZ_PLANU
from office_help import HEADERS as HEADERS_BIURO
from office_help import api, biuro_settings  # noqa: F401
from session_help import zaloguj as zaloguj_przestrzen
from sqlalchemy import select
from test_api import HEADERS, client, przygotuj_baze, settings  # noqa: F401
from test_isolation_accounts import zaloguj, zaloz_konto, zapelnij_przestrzen  # noqa: F401
from test_office_cloud import FakeNextcloud

from nexus import model_short as model_krotki
from nexus.api.auth import SSO_USER_HEADER
from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Conversation, Database, StoredFile
from nexus.desktop import MEMORY_BROKER, online_computers
from nexus.payments.permissions import opis_przestrzeni
from nexus.tools import pc as narzedzia_pc
from nexus.tools.base import ToolContext

KLIENT_POCZTA = "klient@example.com"


# --- panel redakcyjny portalu: sesja to za mało, potrzebny właściciel instalacji ---


@pytest.mark.parametrize("sciezka", ["/api/portal/admin/wiadomosci", "/api/portal/admin/tresci"])
def test_panel_portalu_zamkniety_dla_konta_klienta(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    sciezka: str,
) -> None:
    """Konto klienta loguje się do aplikacji, ale nie do panelu redakcyjnego portalu."""
    przygotuj_baze(settings)
    zaloz_konto(settings, KLIENT_POCZTA)
    zaloguj(client, KLIENT_POCZTA)
    assert client.get(sciezka).status_code == 403, "konto klienta widziało dane wszystkich klientów"


def test_panel_portalu_otwarty_dla_administratora(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    """Ta sama ścieżka działa dla właściciela instalacji — poprawka niczego mu nie odbiera."""
    przygotuj_baze(settings)
    zaloguj(client, "admin")
    assert client.get("/api/portal/admin/wiadomosci").status_code == 200


# --- import z chmury: plik i rozmowa należą do konta, które go zleciło ---


@pytest.fixture
def chmura(api: TestClient) -> FakeNextcloud:  # noqa: F811
    atrapa = FakeNextcloud()
    api.app.state.cloud_transport = atrapa.transport()
    return atrapa


def _rozmowa_admina(ustawienia: Settings) -> uuid.UUID:
    """Rozmowa właściciela instalacji — cel próby dołożenia plików z cudzego konta."""

    async def run() -> uuid.UUID:
        database = Database(ustawienia.database_url)
        async with database.session() as session:
            rozmowa = Conversation(owner_id=ADMIN_OWNER, title="Sprawy właściciela")
            session.add(rozmowa)
            await session.flush()
            identyfikator = rozmowa.id
        await database.close()
        return identyfikator

    return asyncio.run(run())


def _pliki_konta(ustawienia: Settings, owner: uuid.UUID) -> list[str]:
    async def run() -> list[str]:
        database = Database(ustawienia.database_url)
        async with database.session() as session:
            rekordy = (await session.scalars(select(StoredFile).where(StoredFile.owner_id == owner))).all()
            nazwy = [rekord.name for rekord in rekordy]
        await database.close()
        return nazwy

    return asyncio.run(run())


def _klient_w_chmurze(api: TestClient, ustawienia: Settings) -> uuid.UUID:  # noqa: F811
    """Loguje konto klienta bez opłaconego planu (bez własnego konta Nextcloud); zwraca jego identyfikator."""
    konto = zaloz_konto(ustawienia, KLIENT_POCZTA)
    api.post("/api/auth/logout", headers=HEADERS_BIURO)
    zaloguj_przestrzen(api, konto)
    return konto


def test_plik_z_chmury_nalezy_do_konta_klienta(
    api: TestClient,  # noqa: F811
    biuro_settings: Settings,  # noqa: F811
    chmura: FakeNextcloud,
) -> None:
    """Plik wzięty z chmury zapisuje się na koncie klienta, nie na koncie właściciela."""
    konto = _klient_w_chmurze(api, biuro_settings)
    api.put("/api/cloud/plik", params={"path": "/Notatka.txt"}, content=b"Tekst", headers=HEADERS_BIURO)
    odpowiedz = api.post(
        "/api/cloud/do-rozmowy", json={"paths": ["/Notatka.txt"], "send": False}, headers=HEADERS_BIURO
    )
    assert odpowiedz.status_code == 200, odpowiedz.text
    assert _pliki_konta(biuro_settings, konto) == ["Notatka.txt"]
    assert _pliki_konta(biuro_settings, ADMIN_OWNER) == [], "plik klienta trafiał do wykazu właściciela"


def test_chmura_nie_dolaczy_plikow_do_cudzej_rozmowy(
    api: TestClient,  # noqa: F811
    biuro_settings: Settings,  # noqa: F811
    chmura: FakeNextcloud,
) -> None:
    """Sam identyfikator cudzej rozmowy nie wystarcza, aby dołożyć do niej pliki."""
    cudza = _rozmowa_admina(biuro_settings)
    _klient_w_chmurze(api, biuro_settings)
    api.put("/api/cloud/plik", params={"path": "/Notatka.txt"}, content=b"Tekst", headers=HEADERS_BIURO)
    odpowiedz = api.post(
        "/api/cloud/do-rozmowy",
        json={"paths": ["/Notatka.txt"], "conversation_id": str(cudza), "send": False},
        headers=HEADERS_BIURO,
    )
    assert odpowiedz.status_code == 404, "pliki dopisywały się do rozmowy innego konta"


# --- krótka odpowiedź modelu: komunikat bez treści z serwera ---


def test_model_krotki_nie_podaje_sciezki_programu(tmp_path: Path) -> None:
    """Nieudane uruchomienie programu opisuje fakt, a nie ścieżkę na serwerze."""
    uruchamiacz = model_krotki._domyslny_uruchamiacz(5)
    brakujacy = str(tmp_path / "nie-ma-takiego-programu")
    with pytest.raises(model_krotki.BladModelu) as blad:
        uruchamiacz([brakujacy], {}, tmp_path)
    assert brakujacy not in str(blad.value)


def test_model_krotki_nie_powtarza_bledu_silnika() -> None:
    """Treść błędu silnika zostaje w dzienniku — użytkownik dostaje samo stwierdzenie faktu."""
    with pytest.raises(model_krotki.BladModelu) as blad:
        model_krotki.odczytaj_odpowiedz('{"is_error": true, "result": "klucz sk_live_tajny odrzucony"}')
    assert "sk_live_tajny" not in str(blad.value)


# --- logowanie jednokrotne do chmury: tylko właściciel instalacji ---


def test_sso_nie_wpuszcza_konta_klienta_do_chmury(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    """Konto klienta portalu loguje się do aplikacji, ale nie do chmury osobistej właściciela."""
    przygotuj_baze(settings)
    zaloz_konto(settings, KLIENT_POCZTA)
    zaloguj(client, KLIENT_POCZTA)
    odpowiedz = client.get("/api/auth/sso")
    assert odpowiedz.status_code == 204
    assert SSO_USER_HEADER.lower() not in odpowiedz.headers


def test_sso_zaklada_konto_chmury_przy_pierwszym_wejsciu_planu_z_synchronizacja(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    """Sesja konta z planem z synchronizacją wchodzi wprost na chmurę: konto Nextcloud powstaje w SSO."""
    import home_mock as home_atrapa

    from nexus import cloud_accounts as chmura_konta
    from nexus.home import settlement as rozliczenie

    settings.chmura_token_file = tmp_path / "app" / "chmura-token"
    przygotuj_baze(settings)
    owner = zaloz_konto(settings, KLIENT_POCZTA)
    zaloguj(client, KLIENT_POCZTA)
    zalozone: list[tuple[uuid.UUID, int]] = []

    async def zapewnij(ustawienia: Settings, konto: uuid.UUID, przestrzen_mb: int, *_: Any) -> Any:
        zalozone.append((konto, przestrzen_mb))
        uid = chmura_konta.uid_konta(konto)
        chmura_konta._zapisz_haslo(ustawienia, uid, "haslo-konta")
        return chmura_konta.KontoChmury(uid, "haslo-konta")

    monkeypatch.setattr(chmura_konta, "zapewnij_konto", zapewnij)
    bez_synchronizacji = client.get("/api/auth/sso")
    assert bez_synchronizacji.status_code == 204 and SSO_USER_HEADER.lower() not in bez_synchronizacji.headers
    assert zalozone == []

    assert home_atrapa.biezaca is not None
    home_atrapa.biezaca.plan(owner, "professional", "aktywna")
    rozliczenie.wyczysc_pamiec()
    pierwsze = client.get("/api/auth/sso", headers={"X-Forwarded-Uri": "/apps/files/"})
    assert pierwsze.headers[SSO_USER_HEADER] == chmura_konta.uid_konta(owner)
    assert zalozone == [(owner, 2048)]
    # Kolejne żądania chmury (zasoby strony) idą na istniejące konto bez ponownego zakładania.
    assert client.get("/api/auth/sso").headers[SSO_USER_HEADER] == chmura_konta.uid_konta(owner)
    assert len(zalozone) == 1


def test_sso_bez_konta_chmury_przy_bledzie_zakladania(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
    tmp_path: Path,
) -> None:
    """Nextcloud nie założył konta — 204 bez nagłówka (logowanie chmury), nie błąd forward_auth."""
    import home_mock as home_atrapa

    from nexus import cloud_accounts as chmura_konta
    from nexus.home import settlement as rozliczenie

    settings.chmura_token_file = tmp_path / "app" / "chmura-token"
    przygotuj_baze(settings)
    owner = zaloz_konto(settings, KLIENT_POCZTA)
    assert home_atrapa.biezaca is not None
    home_atrapa.biezaca.plan(owner, "professional", "aktywna")
    rozliczenie.wyczysc_pamiec()
    zaloguj(client, KLIENT_POCZTA)

    async def odmowa(*_: Any) -> Any:
        raise chmura_konta.BladKontaChmury("occ: odmowa")

    monkeypatch.setattr(chmura_konta, "zapewnij_konto", odmowa)
    odpowiedz = client.get("/api/auth/sso")
    assert odpowiedz.status_code == 204 and SSO_USER_HEADER.lower() not in odpowiedz.headers


def test_sso_wpuszcza_wlasciciela_instalacji(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    """Ta sama ścieżka nadal loguje właściciela instalacji — poprawka niczego mu nie odbiera."""
    przygotuj_baze(settings)
    zaloguj(client, "admin")
    odpowiedz = client.get("/api/auth/sso")
    assert odpowiedz.headers[SSO_USER_HEADER] == settings.chmura_user


# --- przekaźnik komputera: komputer należy do konta, które wydało klucz ---


def test_konto_klienta_nie_widzi_komputera_wlasciciela(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    """Wykaz komputerów pokazuje maszyny konta, nie wszystkie podłączone do instalacji."""
    MEMORY_BROKER._online.clear()
    przygotuj_baze(settings)
    zaloguj(client, "admin")
    klucz = client.post("/api/urzadzenia", json={"name": "Laptop", "kind": "desktop"}, headers=HEADERS)
    assert klucz.status_code == 201, klucz.text
    with client.websocket_connect("/api/pulpit/ws") as gniazdo:
        gniazdo.send_json({"type": "auth", "token": klucz.json()["token"], "host": "BIURO-PC"})
        assert gniazdo.receive_json()["type"] == "ready"
        assert [item["host"] for item in client.get("/api/pulpit/komputery").json()] == ["BIURO-PC"]
        zaloz_konto(settings, KLIENT_POCZTA)
        zaloguj(client, KLIENT_POCZTA)
        widziane = client.get("/api/pulpit/komputery")
        assert widziane.status_code == 200, widziane.text
        assert widziane.json() == [], "konto klienta sięgało do komputera właściciela instalacji"


def test_wykaz_komputerow_rozdziela_konta() -> None:
    """Funkcja wykazu oddaje maszyny wskazanego konta, nie wszystkie podłączone."""
    wpis = {"name": "Laptop", "host": "BIURO-PC", "seen": time.time(), "connected_at": 1.0}

    class Rejestr:
        def online_sync(self) -> dict[str, str]:
            return {"urzadzenie-1": json.dumps({**wpis, "owner": str(ADMIN_OWNER)})}

    rejestr = Rejestr()
    assert [c["host"] for c in online_computers(rejestr, owner=str(ADMIN_OWNER))] == ["BIURO-PC"]  # type: ignore[arg-type]
    assert online_computers(rejestr, owner=str(uuid.uuid4())) == []  # type: ignore[arg-type]


def test_narzedzie_pc_pyta_o_komputery_swojego_konta(
    settings: Settings,  # noqa: F811
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Dowód dla samego narzędzia: ``pc_info`` podaje przekaźnikowi konto przebiegu.

    Poprzedni test sprawdzał funkcję wykazu, więc podmiana konta w ``tools/pc.py`` na stałą
    przechodziła niezauważona. Tutaj liczy się wartość, którą narzędzie naprawdę przekazuje.
    """
    konto = uuid.uuid4()
    przekazane: dict[str, Any] = {}

    def falszywe_wywolanie(_broker: Any, _tool: str, _payload: Any, **nazwane: Any) -> Any:
        przekazane.update(nazwane)
        return {"data": {}}, {"name": "Laptop", "host": "BIURO-PC"}

    monkeypatch.setattr(narzedzia_pc, "sync_broker", lambda _settings: MEMORY_BROKER)
    monkeypatch.setattr(narzedzia_pc, "call_computer", falszywe_wywolanie)
    kontekst = ToolContext(
        settings,
        uuid.uuid4(),
        resolve_file=lambda _id: None,  # type: ignore[arg-type,return-value]
        cancel=threading.Event(),
        progress=lambda _tekst: None,
        owner_id=konto,
    )
    narzedzia_pc.pc_info(kontekst, narzedzia_pc.PcInfoInput())
    assert przekazane["owner"] == str(konto), "narzędzie pytało o cudze komputery"
    assert przekazane["owner"] != str(ADMIN_OWNER)


# --- import z chmury: przydział przestrzeni planu obowiązuje tak samo jak przy wgraniu ---


def test_import_z_chmury_respektuje_przestrzen_planu(
    api: TestClient,  # noqa: F811
    biuro_settings: Settings,  # noqa: F811
    chmura: FakeNextcloud,
) -> None:
    """Pełna przestrzeń konta odrzuca plik z chmury tak samo jak plik wgrany z dysku."""
    przestrzen_mb = LIMITY_BEZ_PLANU["przestrzen_mb"]
    _klient_w_chmurze(api, biuro_settings)
    pierwszy = api.post(
        "/api/files",
        files={"file": ("notatka.txt", io.BytesIO(b"x" * 10), "text/plain")},
        headers=HEADERS_BIURO,
    )
    assert pierwszy.status_code == 201, pierwszy.text
    zapelnij_przestrzen(biuro_settings, uuid.UUID(pierwszy.json()["id"]), przestrzen_mb * 1024 * 1024)

    api.put("/api/cloud/plik", params={"path": "/Notatka.txt"}, content=b"Tekst", headers=HEADERS_BIURO)
    odrzucony = api.post(
        "/api/cloud/do-rozmowy", json={"paths": ["/Notatka.txt"], "send": False}, headers=HEADERS_BIURO
    )
    assert odrzucony.status_code == 413, odrzucony.text
    detail = odrzucony.json()["detail"]
    assert "Przestrzeń konta" in detail and opis_przestrzeni(przestrzen_mb) in detail


# --- pliki: dokument SVG nie wyświetla się w domenie aplikacji ---


def test_svg_z_parametrem_nie_wyswietla_sie_w_przegladarce(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    """Parametr przy typie nośnika nie omija zakazu wyświetlania dokumentów SVG."""
    przygotuj_baze(settings)
    zaloguj(client, "admin")
    wgrany = client.post(
        "/api/files",
        files={
            "file": (
                "rysunek.svg",
                io.BytesIO(b"<svg xmlns='http://www.w3.org/2000/svg'/>"),
                "image/svg+xml; charset=utf-8",
            )
        },
        headers=HEADERS,
    )
    assert wgrany.status_code == 201, wgrany.text
    assert wgrany.json()["mime"] == "image/svg+xml"
    pobrany = client.get(f"/api/files/{wgrany.json()['id']}/download", params={"inline": 1})
    assert pobrany.status_code == 200, pobrany.text
    assert pobrany.headers["content-type"] == "application/octet-stream"
    assert pobrany.headers["content-disposition"].startswith("attachment"), "SVG szedł do wyświetlenia"


# --- moduł Kod: projekt to cudza przestrzeń wykonywania programów ---


def _projekt_wlasciciela(
    klient: TestClient, ustawienia: Settings, nazwa: str = "projekt-wlasciciela"
) -> None:
    """Właściciel instalacji zakłada projekt modułu Kod."""
    przygotuj_baze(ustawienia)
    zaloguj(klient, "admin")
    utworzony = klient.post("/api/kod/projekty", json={"name": nazwa}, headers=HEADERS)
    assert utworzony.status_code == 201, utworzony.text


def test_konto_klienta_nie_siega_do_projektu_wlasciciela(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    """Konto klienta zakładało projekt, widziało cudze i uruchamiało w nich programy prawami serwera."""
    _projekt_wlasciciela(client, settings)
    zaloz_konto(settings, KLIENT_POCZTA)
    zaloguj(client, KLIENT_POCZTA)
    assert client.get("/api/kod/projekty").json() == [], "konto klienta widziało cudzy projekt"
    assert client.get("/api/kod/projekty/projekt-wlasciciela/drzewo").status_code == 404
    polecenie = client.post(
        "/api/kod/projekty/projekt-wlasciciela/polecenie",
        json={"polecenie": "cat README.md"},
        headers=HEADERS,
    )
    assert polecenie.status_code == 404, polecenie.text
    assert client.delete("/api/kod/projekty/projekt-wlasciciela", headers=HEADERS).status_code == 404


def test_zadanie_w_tle_nie_wchodzi_do_cudzego_projektu(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    """Tryb Kod uruchamia agenta w katalogu projektu — nazwa cudzego projektu jest odrzucana."""
    _projekt_wlasciciela(client, settings)
    zaloz_konto(settings, KLIENT_POCZTA)
    zaloguj(client, KLIENT_POCZTA)
    zlecone = client.post(
        "/api/agenci/zadania",
        json={"text": "Zbuduj projekt", "mode": "code", "workspace": "projekt-wlasciciela"},
        headers=HEADERS,
    )
    assert zlecone.status_code == 422, zlecone.text


@pytest.mark.parametrize(
    "polecenie", ["cat /etc/hostname", "python ../../ucieczka.py", "ruff check --config=/etc/ruff.toml ."]
)
def test_terminal_projektu_nie_czyta_plikow_serwera(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
    polecenie: str,
) -> None:
    """Wykaz programów pilnował, co wolno uruchomić; argumenty wskazywały dowolny plik serwera."""
    _projekt_wlasciciela(client, settings, "projekt-terminal")
    odmowa = client.post(
        "/api/kod/projekty/projekt-terminal/polecenie", json={"polecenie": polecenie}, headers=HEADERS
    )
    assert odmowa.status_code == 422, f"{polecenie} → {odmowa.status_code}"
    assert "poza projekt" in odmowa.json()["detail"]


# --- Twórca stron: strona należy do konta, które ją założyło ---


def test_konto_klienta_nie_kasuje_strony_wlasciciela(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    """Konto klienta widziało wszystkie strony instalacji i mógł skasować witrynę właściciela."""
    przygotuj_baze(settings)
    zaloguj(client, "admin")
    strona = client.post("/api/strony", json={"title": "Strona właściciela"}, headers=HEADERS)
    assert strona.status_code == 201, strona.text
    adres = strona.json()["address"]

    zaloz_konto(settings, KLIENT_POCZTA)
    zaloguj(client, KLIENT_POCZTA)
    assert client.get("/api/strony").json() == [], "konto klienta widziało cudzą stronę"
    assert client.get(f"/api/strony/{adres}").status_code == 404
    zmiana = client.patch(f"/api/strony/{adres}", json={"title": "Przejęta"}, headers=HEADERS)
    assert zmiana.status_code == 404
    assert client.post(f"/api/strony/{adres}/publikuj", headers=HEADERS).status_code == 404
    skasowana = client.delete(f"/api/strony/{adres}", headers=HEADERS)
    assert skasowana.status_code == 404, skasowana.text

    zaloguj(client, "admin")
    assert [item["address"] for item in client.get("/api/strony").json()] == [adres], "strona zniknęła"


# --- wykazy zadań: tytuły rozmów i postęp to treść konta ---


def test_wykazy_zadan_nie_pokazuja_cudzych_rozmow(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    """Konto klienta czytało tytuły rozmów, opisy podagentów i błędy zadań całej instalacji."""
    przygotuj_baze(settings)
    zaloguj(client, "admin")
    rozmowa = client.post("/api/conversations", json={}, headers=HEADERS).json()
    wyslane = client.post(
        f"/api/conversations/{rozmowa['id']}/messages",
        json={"text": "Tajne rozliczenie kwartału"},
        headers=HEADERS,
    )
    assert wyslane.status_code == 202, wyslane.text
    zadania = client.get("/api/agenci/zadania").json()
    assert [item["title"] for item in zadania["active"]] == ["Tajne rozliczenie kwartału"]
    assert zadania["config"]["queued"] == 1

    zaloz_konto(settings, KLIENT_POCZTA)
    zaloguj(client, KLIENT_POCZTA)
    klienta = client.get("/api/agenci/zadania").json()
    assert klienta["active"] == [] and klienta["finished"] == []
    assert klienta["config"]["queued"] == 0
    assert client.get("/api/w-toku").json() == [], "konto klienta widziało cudze zadania w toku"


# --- chmura osobista: podgląd pliku z tą samą normalizacją typu, co pliki rozmowy ---


class ChmuraZeSvg(FakeNextcloud):
    """Atrapa chmury oddająca typ nośnika z wielkimi literami — tak zapisał go serwer plików."""

    def handle(self, request: httpx.Request) -> httpx.Response:
        odpowiedz = super().handle(request)
        if request.method == "GET" and request.url.path.endswith(".svg"):
            return httpx.Response(200, content=odpowiedz.content, headers={"content-type": "image/SVG+xml"})
        return odpowiedz


def test_podglad_z_chmury_nie_wyswietla_svg_z_wielkich_liter(
    api: TestClient,  # noqa: F811
    biuro_settings: Settings,  # noqa: F811
) -> None:
    """Podgląd pliku z chmury porównywał typ bez zmiany wielkości liter, więc ``image/SVG+xml``
    omijało wykaz dokumentów zakazanych i szło do wyświetlenia w domenie aplikacji."""
    api.app.state.cloud_transport = ChmuraZeSvg().transport()
    wgrany = api.put(
        "/api/cloud/plik",
        params={"path": "/rysunek.svg"},
        content=b"<svg xmlns='http://www.w3.org/2000/svg'/>",
        headers=HEADERS_BIURO,
    )
    assert wgrany.status_code == 200, wgrany.text
    podglad = api.get("/api/cloud/pobierz", params={"path": "/rysunek.svg", "inline": 1})
    assert podglad.status_code == 200, podglad.text
    assert podglad.headers["content-type"] == "application/octet-stream"
    assert podglad.headers["content-disposition"].startswith("attachment"), "SVG szedł do wyświetlenia"


def test_uszkodzony_wykaz_wlascicieli_nie_przepisuje_projektow(tmp_path: Path) -> None:
    """Uszkodzony plik nie może po cichu oddać cudzych projektów właścicielowi instalacji.

    `_wykaz` zwracał pusty słownik przy każdym błędzie odczytu, a pusty wykaz znaczy
    „wszystko należy do administratora”. Jedna nieudana operacja na pliku przepisywała
    więc projekty wszystkich kont. Brak pliku nadal znaczy pusty wykaz — to stan normalny
    na świeżej instalacji.
    """
    from nexus.agent.spaces import (
        WLASCICIELE,
        WykazNieczytelny,
        przypisz_projekt,
        wlasciciel_projektu,
    )
    from nexus.config import Settings

    ustawienia = Settings(data_dir=tmp_path, database_url="sqlite+aiosqlite:///:memory:")
    konto = uuid.uuid4()
    przypisz_projekt(ustawienia, "projekt", konto)
    assert wlasciciel_projektu(ustawienia, "projekt") == konto

    (ustawienia.kod_dir / WLASCICIELE).write_text("{to nie jest json", encoding="utf-8")
    with pytest.raises(WykazNieczytelny):
        wlasciciel_projektu(ustawienia, "projekt")

    (ustawienia.kod_dir / WLASCICIELE).unlink()
    assert wlasciciel_projektu(ustawienia, "projekt") == ADMIN_OWNER

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
