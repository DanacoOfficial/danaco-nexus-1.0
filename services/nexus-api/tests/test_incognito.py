# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_incognito.py
# Responsibility:   Implements test_incognito.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Rozmowy incognito: poza listą, eksportem, Plikami, historią i bazą wiedzy; kasowane po końcu."""

from __future__ import annotations

import asyncio
import io
import os
import uuid
from collections.abc import Iterator
from datetime import timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from home_mock import AtrapaHome
from session_help import zaloguj
from sqlalchemy import update
from test_api import _reset_postgres
from test_nexus_one import HEADERS, WYSTAWCA, _baza, _bearer

from nexus import incognito
from nexus.api.app import create_app
from nexus.config import Settings
from nexus.db import Conversation, Database, Run, StoredFile, utcnow


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    """SQLite albo PostgreSQL (``DANACO_NEXUS_1_TEST_POSTGRES_URL``, jak w ``test_api``)."""
    postgres = os.environ.get("DANACO_NEXUS_1_TEST_POSTGRES_URL", "")
    if postgres:
        _reset_postgres(postgres)
    return Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=postgres or f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url=WYSTAWCA,
        chmura_public_url="",
        redis_url="",
        voice_warm_up=False,
        voice_stt_model_dir=tmp_path / "brak-modelu",
        voice_tts_dir=tmp_path / "brak-glosow",
        voice_google_key_file=tmp_path / "brak-klucza-google",
        qdrant_url="http://127.0.0.1:1",
        agent_piaskownica=False,
    )


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(settings), base_url=WYSTAWCA) as test_client:
        yield test_client


def _klient_z_planem(client: TestClient, settings: Settings) -> uuid.UUID:
    """Konto klienta z planem Pro (atrapa Home: konto bez wpisu ma plan Pro i saldo)."""
    konto = uuid.uuid4()
    zaloguj(client, konto)
    return konto


def _nowa(client: TestClient, incognito_: bool, naglowki: dict[str, str] | None = None) -> str:
    odpowiedz = client.post("/api/conversations", json={"incognito": incognito_}, headers=naglowki or HEADERS)
    assert odpowiedz.status_code == 201, odpowiedz.text
    assert odpowiedz.json()["incognito"] is incognito_
    return odpowiedz.json()["id"]


def _wyslij_plik(client: TestClient, nazwa: str, rozmowa: str | None = None) -> str:
    dane = {"conversation_id": rozmowa} if rozmowa else {}
    odpowiedz = client.post(
        "/api/files",
        files={"file": (nazwa, io.BytesIO(b"tresc " + nazwa.encode()), "text/plain")},
        data=dane,
        headers=HEADERS,
    )
    assert odpowiedz.status_code == 201, odpowiedz.text
    return odpowiedz.json()["id"]


def _rozmowa(settings: Settings, rozmowa: str) -> Conversation | None:
    async def odczyt(database: Database) -> Conversation | None:
        async with database.session() as session:
            return await session.get(Conversation, uuid.UUID(rozmowa))

    return _baza(settings, odczyt)


def _plik(settings: Settings, plik: str) -> StoredFile | None:
    async def odczyt(database: Database) -> StoredFile | None:
        async with database.session() as session:
            return await session.get(StoredFile, uuid.UUID(plik))

    return _baza(settings, odczyt)


def _zapis_sesji(settings: Settings, rozmowa: str) -> Path:
    """Zapis sesji CLI rozmowy w profilu (tak jak zostawia go przebieg agenta)."""
    sesja = str(uuid.uuid4())
    plik = settings.claude_profile_dir / "projects" / "-praca" / f"{sesja}.jsonl"
    plik.parent.mkdir(parents=True, exist_ok=True)
    plik.write_text("{}\n", encoding="utf-8")
    (plik.parent / sesja / "subagents").mkdir(parents=True)

    async def przypisz(database: Database) -> None:
        async with database.session() as session:
            await session.execute(
                update(Conversation)
                .where(Conversation.id == uuid.UUID(rozmowa))
                .values(claude_session_id=sesja)
            )

    _baza(settings, przypisz)
    return plik


def _postarz(
    settings: Settings, rozmowa: str, minut: int, koniec_zadania_min: int | None = None, status="done"
):
    async def postarz(database: Database) -> None:
        async with database.session() as session:
            await session.execute(
                update(Conversation)
                .where(Conversation.id == uuid.UUID(rozmowa))
                .values(updated_at=utcnow() - timedelta(minutes=minut))
            )
            if koniec_zadania_min is not None:
                session.add(
                    Run(
                        conversation_id=uuid.UUID(rozmowa),
                        status=status,
                        finished_at=None
                        if status in incognito.AKTYWNE
                        else utcnow() - timedelta(minutes=koniec_zadania_min),
                    )
                )

    _baza(settings, postarz)


def test_rozmowa_incognito_dziala_ale_nie_ma_jej_na_liscie(client: TestClient, settings: Settings) -> None:
    _klient_z_planem(client, settings)
    zwykla = _nowa(client, False)
    ukryta = _nowa(client, True)

    lista = client.get("/api/conversations").json()
    assert [rozmowa["id"] for rozmowa in lista] == [zwykla]
    assert lista[0]["incognito"] is False

    wyslana = client.post(
        f"/api/conversations/{ukryta}/messages", json={"text": "Tajne pytanie"}, headers=HEADERS
    )
    assert wyslana.status_code == 202, wyslana.text
    run_id = wyslana.json()["run_id"]
    assert client.get(f"/api/runs/{run_id}").json()["conversation_id"] == ukryta
    szczegoly = client.get(f"/api/conversations/{ukryta}").json()
    assert szczegoly["incognito"] is True and szczegoly["turns"][0]["text"] == "Tajne pytanie"
    assert szczegoly["incognito_bezczynnosc_min"] == settings.incognito_bezczynnosc_min
    assert "incognito_bezczynnosc_min" not in client.get(f"/api/conversations/{zwykla}").json()
    assert szczegoly["title"] == "Tajne pytanie"
    # Wiadomość nie wyciąga rozmowy na listę (wyszukiwanie w aplikacji filtruje tę samą listę).
    assert [rozmowa["id"] for rozmowa in client.get("/api/conversations").json()] == [zwykla]


def test_incognito_przez_bearer(client: TestClient, settings: Settings, home: AtrapaHome) -> None:
    konto = _klient_z_planem(client, settings)
    naglowek = _bearer(home.token_dostepu(konto))
    client.cookies.clear()
    ukryta = _nowa(client, True, naglowek)
    assert client.get("/api/conversations", headers=naglowek).json() == []
    wyslana = client.post(
        f"/api/conversations/{ukryta}/messages", json={"text": "Z panelu"}, headers=naglowek
    )
    assert wyslana.status_code == 202, wyslana.text
    assert client.get(f"/api/conversations/{ukryta}", headers=naglowek).json()["incognito"] is True
    assert client.delete(f"/api/conversations/{ukryta}", headers=naglowek).json() == {"ok": True}
    assert _rozmowa(settings, ukryta) is None
    zaloguj(client, konto)
    assert client.get("/api/conversations").json() == []


def test_izolacja_kont(client: TestClient, settings: Settings) -> None:
    _klient_z_planem(client, settings)
    ukryta = _nowa(client, True)
    client.cookies.clear()
    _klient_z_planem(client, settings)
    assert client.get(f"/api/conversations/{ukryta}").status_code == 404
    assert client.delete(f"/api/conversations/{ukryta}", headers=HEADERS).status_code == 404
    assert (
        client.post(
            f"/api/conversations/{ukryta}/messages", json={"text": "obce"}, headers=HEADERS
        ).status_code
        == 404
    )
    assert _rozmowa(settings, ukryta) is not None


def test_eksport_konta_pomija_incognito(client: TestClient, settings: Settings) -> None:
    _klient_z_planem(client, settings)
    zwykla = _nowa(client, False)
    _nowa(client, True)
    eksport = client.get("/api/account/export").json()
    assert [rozmowa["id"] for rozmowa in eksport["rozmowy"]] == [zwykla]


def test_pliki_rozmowy_incognito_nie_trafiaja_do_modulu_pliki(client: TestClient, settings: Settings) -> None:
    _klient_z_planem(client, settings)
    zwykla = _nowa(client, False)
    ukryta = _nowa(client, True)
    luzny = _wyslij_plik(client, "luzny.txt")
    w_zwyklej = _wyslij_plik(client, "zwykly.txt", zwykla)
    w_ukrytej = _wyslij_plik(client, "ukryty.txt", ukryta)

    widoczne = {plik["id"] for plik in client.get("/api/storage").json()["pliki"]}
    # Plik bez rozmowy też musi zostać — warunek „NOT IN” gubiłby go przez NULL.
    assert widoczne == {luzny, w_zwyklej}
    assert w_ukrytej not in {
        plik["id"] for plik in client.get("/api/storage", params={"q": "ukryty"}).json()["pliki"]
    }
    assert client.get(f"/api/files/{w_ukrytej}/download").status_code == 200


def test_plik_konta_dolaczony_do_incognito_nie_ginie_razem_z_rozmowa(
    client: TestClient, settings: Settings
) -> None:
    _klient_z_planem(client, settings)
    ukryta = _nowa(client, True)
    z_plikow = _wyslij_plik(client, "umowa.txt")
    wlasny = _wyslij_plik(client, "notatka.txt", ukryta)
    wyslana = client.post(
        f"/api/conversations/{ukryta}/messages",
        json={"text": "Porównaj", "file_ids": [z_plikow, wlasny]},
        headers=HEADERS,
    )
    assert wyslana.status_code == 202, wyslana.text
    tura = client.get(f"/api/conversations/{ukryta}").json()["turns"][0]
    assert [plik["id"] for plik in tura["files"]] == [z_plikow, wlasny]
    assert _plik(settings, z_plikow).conversation_id is None

    sciezka_wlasnego = settings.files_dir / _plik(settings, wlasny).storage_path
    assert sciezka_wlasnego.is_file()
    assert client.delete(f"/api/conversations/{ukryta}", headers=HEADERS).json() == {"ok": True}
    assert _plik(settings, wlasny) is None and not sciezka_wlasnego.exists()
    assert _plik(settings, z_plikow) is not None
    assert z_plikow in {plik["id"] for plik in client.get("/api/storage").json()["pliki"]}


def test_jawne_zakonczenie_kasuje_zapis_sesji_cli(client: TestClient, settings: Settings) -> None:
    _klient_z_planem(client, settings)
    ukryta, zwykla = _nowa(client, True), _nowa(client, False)
    zapis_ukrytej, zapis_zwyklej = _zapis_sesji(settings, ukryta), _zapis_sesji(settings, zwykla)
    assert client.delete(f"/api/conversations/{ukryta}", headers=HEADERS).json() == {"ok": True}
    assert not zapis_ukrytej.exists() and not zapis_ukrytej.with_suffix("").exists()
    assert _rozmowa(settings, ukryta) is None
    # Zwykła rozmowa zachowuje się jak dotąd: zapis sesji zostaje.
    assert client.delete(f"/api/conversations/{zwykla}", headers=HEADERS).json() == {"ok": True}
    assert zapis_zwyklej.exists()


def test_sprzatanie_po_bezczynnosci(client: TestClient, settings: Settings) -> None:
    _klient_z_planem(client, settings)
    limit = settings.incognito_bezczynnosc_min
    stara = _nowa(client, True)
    plik_starej = _wyslij_plik(client, "stara.txt", stara)
    sciezka = settings.files_dir / _plik(settings, plik_starej).storage_path
    zapis = _zapis_sesji(settings, stara)
    _postarz(settings, stara, limit + 5)
    swieza = _nowa(client, True)
    po_zadaniu = _nowa(client, True)
    _postarz(settings, po_zadaniu, limit + 60, koniec_zadania_min=3)
    pracujaca = _nowa(client, True)
    _postarz(settings, pracujaca, limit + 60, koniec_zadania_min=0, status="running")
    zwykla = _nowa(client, False)
    _postarz(settings, zwykla, limit * 10)

    async def sprzataj(database: Database) -> int:
        return await incognito.sprzataj_bezczynne(settings, database)

    assert _baza(settings, sprzataj) == 1
    assert _rozmowa(settings, stara) is None
    assert _plik(settings, plik_starej) is None and not sciezka.exists() and not zapis.exists()
    for zostaje in (swieza, po_zadaniu, pracujaca, zwykla):
        assert _rozmowa(settings, zostaje) is not None
    assert _baza(settings, sprzataj) == 0


def test_sprzatanie_nie_kasuje_rozmowy_ozywionej_w_ostatniej_chwili(
    client: TestClient, settings: Settings
) -> None:
    """Wiadomość po wyborze kandydatów do sprzątania: warunkowy DELETE cofa całość, pliki zostają."""
    _klient_z_planem(client, settings)
    rozmowa = _nowa(client, True)
    plik = _wyslij_plik(client, "zywy.txt", rozmowa)
    sciezka = settings.files_dir / _plik(settings, plik).storage_path
    _postarz(settings, rozmowa, settings.incognito_bezczynnosc_min + 5)

    async def kandydaci(database: Database) -> list[uuid.UUID]:
        return await incognito.bezczynne(settings, database)

    assert _baza(settings, kandydaci) == [uuid.UUID(rozmowa)]
    wyslana = client.post(f"/api/conversations/{rozmowa}/messages", json={"text": "Jestem"}, headers=HEADERS)
    assert wyslana.status_code == 202, wyslana.text

    async def usun(database: Database) -> bool:
        return await incognito.usun_rozmowe(settings, database, uuid.UUID(rozmowa))

    assert _baza(settings, usun) is False
    assert _rozmowa(settings, rozmowa) is not None
    assert _plik(settings, plik) is not None and sciezka.is_file()


def test_historia_zadan_i_zadania_w_toku(client: TestClient, settings: Settings) -> None:
    _klient_z_planem(client, settings)
    ukryta = _nowa(client, True)
    zwykla = _nowa(client, False)
    for rozmowa, tytul in ((ukryta, "Sekretny temat"), (zwykla, "Jawny temat")):
        client.patch(f"/api/conversations/{rozmowa}", json={"title": tytul}, headers=HEADERS)

    async def przebiegi(database: Database) -> None:
        async with database.session() as session:
            for rozmowa in (ukryta, zwykla):
                session.add(Run(conversation_id=uuid.UUID(rozmowa), status="done", finished_at=utcnow()))
            session.add(Run(conversation_id=uuid.UUID(ukryta), status="running"))

    _baza(settings, przebiegi)
    agenci = client.get("/api/agents/tasks").json()
    assert [zadanie["title"] for zadanie in agenci["finished"]] == ["Jawny temat"]
    assert [(z["title"], z["incognito"]) for z in agenci["active"]] == [("Rozmowa incognito", True)]
    w_toku = client.get("/api/w-progress").json()
    assert [(z["title"], z["incognito"]) for z in w_toku] == [("Rozmowa incognito", True)]
    assert "Sekretny" not in str(agenci) + str(w_toku)


@pytest.mark.parametrize(
    ("narzedzie", "argumenty", "zapis"),
    [
        ("index_documents", {"file_ids": ["a"]}, True),
        ("knowledge_save", {"content": "x"}, True),
        ("knowledge_notes", {"action": "add", "content": "x"}, True),
        ("knowledge_notes", {"action": "list"}, False),
        ("search_documents", {"query": "umowa"}, False),
        ("knowledge_read", {}, False),
    ],
)
def test_regula_zapisu_do_bazy_wiedzy(narzedzie: str, argumenty: dict, zapis: bool) -> None:
    assert incognito.zapis_do_wiedzy(narzedzie, argumenty) is zapis


def test_serwer_narzedzi_odmawia_bazy_wiedzy_w_incognito(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path, settings: Settings
) -> None:
    from mcp import types

    from nexus import mcp_server

    async def rozmowy(database: Database) -> tuple[str, str]:
        ukryta = Conversation(incognito=True)
        zwykla = Conversation()
        async with database.session() as session:
            session.add_all([ukryta, zwykla])
        return str(ukryta.id), str(zwykla.id)

    ukryta, zwykla = _baza(settings, rozmowy)
    monkeypatch.setenv("DANACO_NEXUS_1_DATABASE_URL", settings.database_url)
    monkeypatch.setenv("DANACO_NEXUS_1_RUN_ID", str(uuid.uuid4()))
    monkeypatch.setenv("DANACO_NEXUS_1_OWNER_ID", str(uuid.uuid4()))
    monkeypatch.setenv("DANACO_NEXUS_1_WORK_DIR", str(tmp_path / "praca"))
    monkeypatch.setenv("DANACO_NEXUS_1_DATA_DIR", str(settings.data_dir))

    async def wywolaj(rozmowa: str, narzedzie: str, argumenty: dict) -> types.CallToolResult:
        monkeypatch.setenv("DANACO_NEXUS_1_CONVERSATION_ID", rozmowa)
        mcp_server.get_settings.cache_clear()
        serwer = mcp_server.ToolServer()
        try:
            return await serwer.call_tool(
                None, types.CallToolRequestParams(name=narzedzie, arguments=argumenty)
            )
        finally:
            await serwer._database.close()

    try:
        odmowa = asyncio.run(
            wywolaj(ukryta, "knowledge_notes", {"action": "add", "title": "t", "content": "x"})
        )
        assert odmowa.is_error and "incognito" in odmowa.content[0].text
        # Odczyt bazy wiedzy w rozmowie incognito i zapis w zwykłej nie trafiają na regułę.
        odczyt = asyncio.run(wywolaj(ukryta, "knowledge_notes", {"action": "list"}))
        zwykly = asyncio.run(
            wywolaj(zwykla, "knowledge_notes", {"action": "add", "title": "t", "content": "x"})
        )
        for wynik in (odczyt, zwykly):
            assert "incognito" not in wynik.content[0].text
    finally:
        mcp_server.get_settings.cache_clear()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
