# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_events_accounts_home.py
# Responsibility:   Implements test_events_accounts_home.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Zdarzenia Home o koncie: konto usunięte i dane ponad plan bezpłatny.

Odbiornik ``POST /api/wewnetrzne/zdarzenia-konta`` (umowa kont, webhook ``zdarzeniaKonta``; nagłówek
``X-Nexus-Sekret``)
opisuje ``dokumentacja/integrations/nexus-home-events-accounts.md``. Wyzwalacz „tylko dopisywanie” dziennika
audytowego
działa na PostgreSQL, więc testy sprawdzają jego treść w rewizji ``0008`` i kontrolowaną ścieżkę usunięcia
(``audyt.usun_wpisy_konta``) na SQLite.
"""

from __future__ import annotations

import asyncio
import io
import uuid
from collections.abc import Iterator
from datetime import timedelta
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from nexus import audit as audyt
from nexus import migrations as migracje
from nexus.api.app import create_app
from nexus.config import Settings
from nexus.db import Conversation, Database, DeviceToken, Message, Run, StoredFile, UserSession, utcnow
from nexus.models.accounts_home import KontoHome, ObciazenieHome
from nexus.models.audit import WpisAudytu
from nexus.models.creative import STAN_GOTOWE, ZadanieModulu
from nexus.models.research import KnowledgeCollection
from nexus.storage import DiskFileStorage

SEKRET = "sekret-wewnetrzny-testowy-0123456789"
WSPOLNY_SEKRET = "inny-sekret-punktow-rodzin-0123456789"
NAGLOWKI = {"X-Nexus-Sekret": SEKRET}
ADRES = "/api/wewnetrzne/zdarzenia-konta"
MB = 1024 * 1024
#: Limity planu ``free`` z katalogu Home: bez przestrzeni i bez asystenta.
LIMITY_FREE = {
    "zadania_rownolegle": 0,
    "automatyzacje": 0,
    "konta": 1,
    "przestrzen_mb": 0,
    "skrzynki": 1,
    "wersjonowanie": 0,
    "synchronizacja": 0,
}


@pytest.fixture
def ustawienia(tmp_path: Path) -> Settings:
    sekret = tmp_path / "home-zdarzenia-sekret"
    sekret.write_text(f"{SEKRET}\n", encoding="utf-8")
    wspolny = tmp_path / "home-sekret-wewnetrzny"
    wspolny.write_text(f"{WSPOLNY_SEKRET}\n", encoding="utf-8")
    return Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        redis_url="",
        voice_warm_up=False,
        voice_stt_model_dir=tmp_path / "brak-modelu",
        voice_tts_dir=tmp_path / "brak-glosow",
        voice_google_key_file=tmp_path / "brak-klucza-google",
        qdrant_url="http://127.0.0.1:1",
        chmura_url="",
        agent_piaskownica=False,
        home_sekret_wewnetrzny_file=wspolny,
        home_zdarzenia_sekret_file=sekret,
    )


@pytest.fixture
def client(ustawienia: Settings) -> Iterator[TestClient]:
    with TestClient(create_app(ustawienia), base_url="https://test.danaco-nexus.pl") as test_client:
        yield test_client


def zdarzenie(sub: uuid.UUID, typ: str, **dodatkowe: Any) -> dict[str, Any]:
    """Treść zdarzenia z umowy ``ZdarzenieKonta``."""
    podstawa = {"id": str(uuid.uuid4()), "zdarzenie": typ, "sub": str(sub), "czas": "2026-10-12T10:00:00Z"}
    return {**podstawa, **dodatkowe}


def ponad_plan(sub: uuid.UUID, *, przestrzen_mb: int = 0, zadania: int = 0) -> dict[str, Any]:
    limity = {**LIMITY_FREE, "przestrzen_mb": przestrzen_mb, "zadania_rownolegle": zadania}
    return zdarzenie(sub, "dane_ponad_plan_do_usuniecia", plan_docelowy="free", limity=limity)


async def _dane_konta(
    ustawienia: Settings, owner: uuid.UUID, rozmiary_mb: tuple[int, ...] = (1,)
) -> list[Path]:
    """Konto z rozmową, przebiegiem, kolekcją wiedzy, wpisami audytu, wpisem Home i plikami (od
    najstarszego)."""
    database = Database(ustawienia.database_url)
    magazyn = DiskFileStorage(ustawienia.files_dir)
    rozmowa = Conversation(id=uuid.uuid4(), owner_id=owner, title="Rozmowa")
    sciezki: list[Path] = []
    async with database.session() as session:
        session.add_all([rozmowa, KnowledgeCollection(owner_id=owner, name="Wiedza")])
        await session.flush()
        przebieg = Run(conversation_id=rozmowa.id)
        session.add(przebieg)
        await session.flush()
        session.add(
            Message(conversation_id=rozmowa.id, run_id=przebieg.id, role="user", kind="user", content=[])
        )
        session.add(audyt.wpis(dzialanie=audyt.ROZMOWA_USUNIETA, podmiot_rodzaj="sesja", owner_id=owner))
        session.add(audyt.wpis(dzialanie=audyt.KLUCZ_WYDANY, podmiot_rodzaj="sesja", owner_id=owner))
        session.add(KontoHome(sub=owner, email="jan@nexus.mail.pl", nazwa="Jan"))
        session.add(
            UserSession(token_hash=f"t-{owner}", owner_id=owner, expires_at=utcnow() + timedelta(days=1))
        )
        session.add(DeviceToken(owner_id=owner, token_hash=f"k-{owner}", name="Pulpit", kind="desktop"))
        session.add(ZadanieModulu(owner_id=owner, konto_id=owner, kind="upscale", status=STAN_GOTOWE))
        session.add(ObciazenieHome(klucz=f"o-{owner}", owner_id=owner, kredyty=3, opis="Zadanie"))
        for numer, rozmiar in enumerate(rozmiary_mb):
            zawartosc = io.BytesIO(b"x" * 16)
            identyfikator, wzgledna, _, skrot = magazyn.save_stream(zawartosc, f"p{numer}.txt", MB)
            session.add(
                StoredFile(
                    id=identyfikator,
                    conversation_id=rozmowa.id,
                    owner_id=owner,
                    origin="upload",
                    name=f"p{numer}.txt",
                    mime="text/plain",
                    size=rozmiar * MB,
                    sha256=skrot,
                    storage_path=wzgledna,
                    created_at=utcnow() - timedelta(days=len(rozmiary_mb) - numer),
                )
            )
            sciezki.append(magazyn.root / wzgledna)
    await database.close()
    return sciezki


async def _liczba(ustawienia: Settings, model: type, **warunki: object) -> int:
    database = Database(ustawienia.database_url)
    try:
        async with database.session() as session:
            zapytanie = select(func.count()).select_from(model)
            for pole, wartosc in warunki.items():
                zapytanie = zapytanie.where(getattr(model, pole) == wartosc)
            return int(await session.scalar(zapytanie) or 0)
    finally:
        await database.close()


def liczba(ustawienia: Settings, model: type, **warunki: object) -> int:
    return asyncio.run(_liczba(ustawienia, model, **warunki))


def test_zdarzenia_wymagaja_sekretu_z_naglowka_x_nexus_sekret(client: TestClient) -> None:
    tresc = zdarzenie(uuid.uuid4(), "konto_usuniete")
    brak = client.post(ADRES, json=tresc)
    assert brak.status_code == 401 and brak.json()["kod"] == "sekret_niezgodny"
    assert client.post(ADRES, json=tresc, headers={"X-Nexus-Sekret": "zly"}).status_code == 401
    # Sekret punktów rodzin i organizacji to inny nagłówek — tu nie wystarcza.
    assert client.post(ADRES, json=tresc, headers={"X-Nexus-Home-Sekret": SEKRET}).status_code == 401
    # Wspólny sekret punktów wewnętrznych (rodziny, organizacje) nie otwiera zdarzeń konta.
    assert client.post(ADRES, json=tresc, headers={"X-Nexus-Sekret": WSPOLNY_SEKRET}).status_code == 401


def test_bez_pliku_sekretu_zdarzenia_sa_odrzucane(client: TestClient, ustawienia: Settings) -> None:
    ustawienia.home_zdarzenia_sekret_file.write_text("", encoding="utf-8")
    tresc = zdarzenie(uuid.uuid4(), "konto_usuniete")
    assert client.post(ADRES, json=tresc, headers={"X-Nexus-Sekret": ""}).status_code == 401


def test_konto_usuniete_kasuje_dane_i_wpisy_audytu_tego_konta(
    client: TestClient, ustawienia: Settings
) -> None:
    konto, inne = uuid.uuid4(), uuid.uuid4()
    pliki = asyncio.run(_dane_konta(ustawienia, konto))
    inne_pliki = asyncio.run(_dane_konta(ustawienia, inne))
    assert pliki[0].is_file() and inne_pliki[0].is_file()

    odpowiedz = client.post(ADRES, json=zdarzenie(konto, "konto_usuniete"), headers=NAGLOWKI)

    assert odpowiedz.status_code == 200 and odpowiedz.json()["wykonano"] is True
    assert odpowiedz.json()["usunieto"]["wpisy_audytu"] == 2
    assert not pliki[0].exists() and inne_pliki[0].is_file()
    for model in (Conversation, StoredFile, KnowledgeCollection, UserSession, DeviceToken, WpisAudytu):
        assert liczba(ustawienia, model, owner_id=konto) == 0, model.__name__
    assert liczba(ustawienia, KontoHome, sub=konto) == 0
    # Zadania modułów twórczych i niezaksięgowane obciążenia kredytów też znikają, cudze zostają.
    assert liczba(ustawienia, ZadanieModulu, owner_id=konto) == 0
    assert liczba(ustawienia, ObciazenieHome, owner_id=konto) == 0
    assert liczba(ustawienia, ZadanieModulu, owner_id=inne) == 1
    assert liczba(ustawienia, ObciazenieHome, owner_id=inne) == 1
    # Dane innego konta, także jego wpisy audytu, zostają; po usuniętym zostaje wpis systemowy bez konta.
    assert liczba(ustawienia, WpisAudytu, owner_id=inne) == 2
    assert liczba(ustawienia, Conversation, owner_id=inne) == 1
    assert liczba(ustawienia, WpisAudytu, dzialanie=audyt.KONTO_USUNIETE) == 1


def test_konto_usuniete_powtorzone_jest_idempotentne(client: TestClient, ustawienia: Settings) -> None:
    konto = uuid.uuid4()
    asyncio.run(_dane_konta(ustawienia, konto))
    tresc = zdarzenie(konto, "konto_usuniete")
    assert client.post(ADRES, json=tresc, headers=NAGLOWKI).status_code == 200
    assert client.post(ADRES, json=tresc, headers=NAGLOWKI).status_code == 200
    assert liczba(ustawienia, Conversation, owner_id=konto) == 0
    # Powtórzenie nie dopisuje drugiego wpisu systemowego.
    assert liczba(ustawienia, WpisAudytu, dzialanie=audyt.KONTO_USUNIETE) == 1


def test_konta_wlasciciela_instalacji_zdarzenie_nie_usuwa(ustawienia: Settings) -> None:
    wlasciciel = uuid.uuid4()
    ustawienia = ustawienia.model_copy(update={"admin_sub": str(wlasciciel)})
    with TestClient(create_app(ustawienia), base_url="https://test.danaco-nexus.pl") as client:
        for tresc in (zdarzenie(wlasciciel, "konto_usuniete"), ponad_plan(wlasciciel)):
            odpowiedz = client.post(ADRES, json=tresc, headers=NAGLOWKI)
            # 200, żeby Home nie ponawiał bez końca; dane właściciela zostają.
            assert odpowiedz.status_code == 200
            assert odpowiedz.json() == {"wykonano": False, "powod": "konto_wlasciciela"}


def test_dane_ponad_plan_bez_asystenta_usuwaja_rozmowy_i_pliki_ponad_przydzial(
    client: TestClient, ustawienia: Settings
) -> None:
    konto = uuid.uuid4()
    # Trzy pliki po 40 MB (od najstarszego); przydział 100 MB mieści dwa najstarsze.
    pliki = asyncio.run(_dane_konta(ustawienia, konto, (40, 40, 40)))

    odpowiedz = client.post(ADRES, json=ponad_plan(konto, przestrzen_mb=100), headers=NAGLOWKI)

    assert odpowiedz.status_code == 200
    assert odpowiedz.json()["usunieto"] == {"rozmowy": 1, "kolekcje": 1, "zadania_modulow": 1, "pliki": 1}
    assert [plik.exists() for plik in pliki] == [True, True, False]
    assert liczba(ustawienia, Conversation, owner_id=konto) == 0
    assert liczba(ustawienia, KnowledgeCollection, owner_id=konto) == 0
    assert liczba(ustawienia, StoredFile, owner_id=konto) == 2
    assert liczba(ustawienia, ZadanieModulu, owner_id=konto) == 0
    # Obciążenia kredytów to dane rozliczeniowe konta, nie funkcja płatna: zostają.
    assert liczba(ustawienia, ObciazenieHome, owner_id=konto) == 1
    # Konto, sesje, klucze urządzeń i wpisy audytu zostają; dopisany jest wpis o usunięciu danych płatnych.
    assert liczba(ustawienia, KontoHome, sub=konto) == 1
    assert liczba(ustawienia, UserSession, owner_id=konto) == 1
    assert liczba(ustawienia, DeviceToken, owner_id=konto) == 1
    assert liczba(ustawienia, WpisAudytu, owner_id=konto) == 3

    async def wpis_konta() -> tuple[object, WpisAudytu]:
        database = Database(ustawienia.database_url)
        try:
            async with database.session() as session:
                konto_home = await session.get(KontoHome, konto)
                wpis = (
                    await session.scalars(
                        select(WpisAudytu).where(WpisAudytu.dzialanie == audyt.DANE_PLATNE_USUNIETE)
                    )
                ).one()
                return (konto_home.dane_platne_usuniete_at if konto_home else None), wpis
        finally:
            await database.close()

    kiedy, wpis = asyncio.run(wpis_konta())
    assert kiedy is not None
    assert wpis.owner_id == konto and wpis.przedmiot == "asystent,pliki"
    assert wpis.szczegoly["przestrzen_mb"] == 100 and wpis.szczegoly["asystent"] is False


def test_dane_ponad_plan_z_asystentem_zostawiaja_rozmowy_i_tna_tylko_pliki(
    client: TestClient, ustawienia: Settings
) -> None:
    konto = uuid.uuid4()
    pliki = asyncio.run(_dane_konta(ustawienia, konto, (60, 60)))

    odpowiedz = client.post(ADRES, json=ponad_plan(konto, przestrzen_mb=100, zadania=4), headers=NAGLOWKI)

    assert odpowiedz.status_code == 200
    assert odpowiedz.json()["usunieto"] == {"rozmowy": 0, "kolekcje": 0, "zadania_modulow": 0, "pliki": 1}
    assert [plik.exists() for plik in pliki] == [True, False]
    assert liczba(ustawienia, Conversation, owner_id=konto) == 1
    assert liczba(ustawienia, Message) == 1


def test_dane_ponad_plan_powtorzone_niczego_wiecej_nie_usuwa(
    client: TestClient, ustawienia: Settings
) -> None:
    konto = uuid.uuid4()
    asyncio.run(_dane_konta(ustawienia, konto, (10, 10)))
    tresc = ponad_plan(konto, przestrzen_mb=10, zadania=1)
    pierwsza = client.post(ADRES, json=tresc, headers=NAGLOWKI)
    druga = client.post(ADRES, json=tresc, headers=NAGLOWKI)
    assert pierwsza.json()["usunieto"]["pliki"] == 1
    assert druga.json()["usunieto"] == {"rozmowy": 0, "kolekcje": 0, "zadania_modulow": 0, "pliki": 0}
    assert liczba(ustawienia, StoredFile, owner_id=konto) == 1
    assert liczba(ustawienia, WpisAudytu, dzialanie=audyt.DANE_PLATNE_USUNIETE) == 1


def test_dane_ponad_plan_bez_limitow_planu_docelowego_niczego_nie_kasuje(
    client: TestClient, ustawienia: Settings
) -> None:
    """Brak ``limity`` nie może znaczyć „plan bezpłatny”: błąd po stronie Home nie może kasować danych."""
    konto = uuid.uuid4()
    asyncio.run(_dane_konta(ustawienia, konto))
    odpowiedz = client.post(
        ADRES, json=zdarzenie(konto, "dane_ponad_plan_do_usuniecia", plan_docelowy="free"), headers=NAGLOWKI
    )
    assert odpowiedz.status_code == 422 and odpowiedz.json()["kod"] == "brak_limitow"
    assert liczba(ustawienia, Conversation, owner_id=konto) == 1


@pytest.mark.parametrize(
    "zmiana",
    [
        {"zdarzenie": "konto_zablokowane"},
        {"sub": "nie-uuid"},
        {"id": "nie-uuid"},
        {"czas": "wczoraj"},
    ],
)
def test_nieznane_zdarzenie_albo_niepelne_pole_daje_422(
    client: TestClient, ustawienia: Settings, zmiana: dict[str, str]
) -> None:
    tresc = {**zdarzenie(uuid.uuid4(), "konto_usuniete"), **zmiana}
    assert client.post(ADRES, json=tresc, headers=NAGLOWKI).status_code == 422


def test_usun_wpisy_konta_usuwa_tylko_wpisy_tego_konta(ustawienia: Settings) -> None:
    async def run() -> None:
        database = Database(ustawienia.database_url)
        await database.create_schema()
        a, b = uuid.uuid4(), uuid.uuid4()
        async with database.session() as session:
            session.add_all(
                [
                    audyt.wpis(dzialanie=audyt.KLUCZ_WYDANY, podmiot_rodzaj="sesja", owner_id=a),
                    audyt.wpis(dzialanie=audyt.KLUCZ_WYDANY, podmiot_rodzaj="sesja", owner_id=a),
                    audyt.wpis(dzialanie=audyt.KLUCZ_WYDANY, podmiot_rodzaj="sesja", owner_id=b),
                    audyt.wpis(dzialanie=audyt.KLUCZ_OSTRZEZENIE, podmiot_rodzaj="system"),
                ]
            )
        async with database.session() as session:
            assert await audyt.usun_wpisy_konta(session, a) == 2
        async with database.session() as session:
            assert await session.scalar(select(func.count()).select_from(WpisAudytu)) == 2
        await database.close()

    asyncio.run(run())


def test_wyzwalacz_dopuszcza_usuniecie_tylko_dla_konta_z_transakcji() -> None:
    """Rewizja 0008 zmienia tylko ciało funkcji wyzwalacza; wyjątek obejmuje DELETE wierszy jednego konta."""
    from nexus.migrations.versions import __path__ as wersje

    rewizja = next(Path(wersje[0]).glob("0008_*.py")).read_text(encoding="utf-8")
    assert "CREATE OR REPLACE FUNCTION audit_log_tylko_dopisywanie()" in rewizja
    assert "TG_OP = 'DELETE'" in rewizja
    assert "current_setting('nexus.deletion_accounts', true) = OLD.owner_id::text" in rewizja
    # UPDATE nie ma wyjątku, a wyzwalacz nie jest tworzony ani usuwany ponownie.
    assert "TG_OP = 'UPDATE'" not in rewizja
    assert "CREATE TRIGGER" not in rewizja and "DROP TRIGGER" not in rewizja
    assert audyt.ZMIENNA_USUWANIA_KONTA == "nexus.deletion_accounts"


def test_lancuch_rewizji_konczy_sie_na_0013() -> None:
    assert migracje.rewizja_docelowa() == "0013"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
