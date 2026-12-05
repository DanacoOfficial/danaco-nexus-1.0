# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_keys_devices_scope.py
# Responsibility:   Implements test_keys_devices_scope.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Klucze urządzeń: termin ważności (kryterium 6.1), zakresy (6.2) i wpisy dziennika audytowego (6.3)."""

from __future__ import annotations

import asyncio
import uuid
from datetime import timedelta

from fastapi.testclient import TestClient
from sqlalchemy import select, update
from test_api import HEADERS, client, login, przygotuj_baze, settings  # noqa: F401

from nexus.api import scopes as zakresy
from nexus.config import Settings
from nexus.db import Database, DeviceToken, utcnow
from nexus.models.audit import WpisAudytu


def _wydaj_klucz(client: TestClient, rodzaj: str, **pola: object) -> dict:  # noqa: F811
    odpowiedz = client.post(
        "/api/urzadzenia", json={"name": "Urządzenie", "kind": rodzaj, **pola}, headers=HEADERS
    )
    assert odpowiedz.status_code == 201, odpowiedz.text
    return odpowiedz.json()


def _wpisy(settings: Settings, dzialanie: str) -> list[WpisAudytu]:  # noqa: F811
    async def czytaj() -> list[WpisAudytu]:
        baza = Database(settings.database_url)
        async with baza.session() as sesja:
            wynik = (await sesja.scalars(select(WpisAudytu).where(WpisAudytu.dzialanie == dzialanie))).all()
        await baza.close()
        return list(wynik)

    return asyncio.run(czytaj())


def test_zakres_sciezki_wybiera_najdluzszy_przedrostek() -> None:
    assert zakresy.wymagany_zakres("/api/auth/me") is None
    assert zakresy.wymagany_zakres("/api/conversations/abc/messages") == "czat"
    assert zakresy.wymagany_zakres("/api/kod/projekty") == "kod"
    assert zakresy.wymagany_zakres("/api/pulpit/komputery") == "pulpit"
    assert zakresy.wymagany_zakres("/api/konto") == "czat"
    # Przedrostek musi kończyć się na granicy segmentu: „/api/kodeks” nie jest modułem Kod.
    assert zakresy.wymagany_zakres("/api/kodeks") == ""
    assert zakresy.wymagany_zakres("/api/nieznany") == ""


def test_rozszerzenie_nie_otwiera_kodu_ani_przekaznika_komputera(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    przygotuj_baze(settings)
    login(client)
    klucz = _wydaj_klucz(client, "rozszerzenie", dla_innego_urzadzenia=True)
    assert klucz["scope"] == ["czat", "rozszerzenie"]
    client.cookies.clear()
    naglowek = {"Authorization": f"Bearer {klucz['token']}"}

    assert client.get("/api/rozszerzenie/konfiguracja", headers=naglowek).status_code == 200
    assert client.get("/api/conversations", headers=naglowek).status_code == 200
    assert client.get("/api/kod/projekty", headers=naglowek).status_code == 403
    assert client.get("/api/pulpit/komputery", headers=naglowek).status_code == 403
    assert client.get("/api/poczta/foldery", headers=naglowek).status_code == 403


def test_android_nie_otwiera_kodu_a_czat_tak(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj_baze(settings)
    login(client)
    klucz = _wydaj_klucz(client, "android")
    client.cookies.clear()
    naglowek = {"Authorization": f"Bearer {klucz['token']}"}
    assert client.get("/api/conversations", headers=naglowek).status_code == 200
    assert client.get("/api/kod/projekty", headers=naglowek).status_code == 403
    assert client.get("/api/auth/me", headers=naglowek).status_code == 200


def test_klucz_po_terminie_dostaje_401(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj_baze(settings)
    login(client)
    klucz = _wydaj_klucz(client, "android", waznosc_dni=30)
    assert klucz["expires_at"] is not None and klucz["expired"] is False
    ciasteczka = dict(client.cookies)
    client.cookies.clear()
    naglowek = {"Authorization": f"Bearer {klucz['token']}"}
    assert client.get("/api/conversations", headers=naglowek).status_code == 200

    async def przesun_termin() -> None:
        baza = Database(settings.database_url)
        async with baza.session() as sesja:
            await sesja.execute(
                update(DeviceToken)
                .where(DeviceToken.id == uuid.UUID(klucz["id"]))
                .values(expires_at=utcnow() - timedelta(minutes=1))
            )
        await baza.close()

    asyncio.run(przesun_termin())
    wygasly = client.get("/api/conversations", headers=naglowek)
    assert wygasly.status_code == 401
    assert "wygasł" in wygasly.json()["detail"]
    client.cookies.update(ciasteczka)
    lista = client.get("/api/urzadzenia").json()
    assert next(pozycja for pozycja in lista if pozycja["id"] == klucz["id"])["expired"] is True


def test_klucz_istniejacy_w_trybie_ostrzegawczym_przechodzi_z_wpisem_w_audycie(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    przygotuj_baze(settings)
    login(client)
    klucz = _wydaj_klucz(client, "rozszerzenie")
    client.cookies.clear()
    naglowek = {"Authorization": f"Bearer {klucz['token']}"}

    async def ustaw(**pola: object) -> None:
        baza = Database(settings.database_url)
        async with baza.session() as sesja:
            await sesja.execute(
                update(DeviceToken).where(DeviceToken.id == uuid.UUID(klucz["id"])).values(**pola)
            )
        await baza.close()

    # Klucz wydany po wprowadzeniu zakresów podlega im od razu.
    assert client.get("/api/kod/projekty", headers=naglowek).status_code == 403
    # Klucz istniejący przed zmianą: poza zakresem i po terminie przechodzi, a audyt zapisuje ostrzeżenia.
    asyncio.run(ustaw(tryb_ostrzegawczy=True, expires_at=utcnow() - timedelta(minutes=1)))
    assert client.get("/api/conversations", headers=naglowek).status_code == 200
    assert client.get("/api/kod/projekty", headers=naglowek).status_code != 403
    przedmioty = {wpis.przedmiot.split(":")[0] for wpis in _wpisy(settings, "klucz_ostrzezenie")}
    assert przedmioty == {"termin", "zakres"}

    # Po przełączeniu na egzekwowanie ten sam klucz dostaje 401.
    egzekwowanie = settings.model_copy(update={"klucze_ostrzegaj": False})
    from nexus.api.app import create_app

    with TestClient(create_app(egzekwowanie)) as drugi:
        assert drugi.get("/api/conversations", headers=naglowek).status_code == 401


def test_klucz_bez_terminu_gdy_instalacja_tak_ustawi(tmp_path, settings: Settings) -> None:  # noqa: F811
    from nexus.api.app import create_app

    bez_terminu = settings.model_copy(update={"klucz_urzadzenia_waznosc_dni": 0})
    with TestClient(create_app(bez_terminu)) as klient:
        przygotuj_baze(bez_terminu)
        login(klient)
        assert _wydaj_klucz(klient, "inne")["expires_at"] is None


def test_wydanie_i_cofniecie_klucza_trafia_do_dziennika(client: TestClient, settings: Settings) -> None:  # noqa: F811
    przygotuj_baze(settings)
    login(client)
    klucz = _wydaj_klucz(client, "android")
    wydane = _wpisy(settings, "klucz_wydany")
    assert len(wydane) == 1
    assert wydane[0].przedmiot == klucz["id"]
    assert wydane[0].podmiot_rodzaj == "sesja"
    assert wydane[0].wynik == "ok"

    assert client.delete(f"/api/urzadzenia/{klucz['id']}", headers=HEADERS).status_code == 200
    cofniete = _wpisy(settings, "klucz_cofniety")
    assert [wpis.przedmiot for wpis in cofniete] == [klucz["id"]]


def test_usuniecie_rozmowy_trafia_do_dziennika_a_incognito_nie(
    client: TestClient,  # noqa: F811
    settings: Settings,  # noqa: F811
) -> None:
    przygotuj_baze(settings)
    login(client)
    zwykla = client.post("/api/conversations", json={}, headers=HEADERS).json()["id"]
    ukryta = client.post("/api/conversations", json={"incognito": True}, headers=HEADERS).json()["id"]
    assert client.delete(f"/api/conversations/{zwykla}", headers=HEADERS).status_code == 200
    assert client.delete(f"/api/conversations/{ukryta}", headers=HEADERS).status_code == 200
    assert [wpis.przedmiot for wpis in _wpisy(settings, "rozmowa_usunieta")] == [zwykla]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
