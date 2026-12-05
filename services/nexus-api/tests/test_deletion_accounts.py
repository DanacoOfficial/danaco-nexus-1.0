# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/test_deletion_accounts.py
# Responsibility:   Implements test_deletion_accounts.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Usunięcie danych konta: tylko dane tego konta, razem z plikami na dysku; konto właściciela nietykalne.

Konto usunięte w Nexus Home traci dane w Nexusie przy uzgodnieniu kont; konto próbne — po wygaśnięciu.
"""

from __future__ import annotations

import asyncio
import io
import uuid
from datetime import timedelta
from pathlib import Path

import pytest
from home_mock import AtrapaHome
from sqlalchemy import func, select, update

from nexus import audit as audyt
from nexus.agent.sandbox import pamiec_budow
from nexus.api.auth import token_hash
from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Conversation, Database, Message, Run, StoredFile, UserSession, utcnow
from nexus.deletion_accounts import (
    UsuniecieNiedozwolone,
    usun_dane_konta,
    uzgodnij_konta_z_home,
)
from nexus.home import accounts as konta
from nexus.models.accounts_home import KontoHome
from nexus.models.audit import WpisAudytu
from nexus.models.research import KnowledgeCollection, KnowledgeNote
from nexus.storage import DiskFileStorage


@pytest.fixture
def ustawienia(tmp_path: Path) -> Settings:
    # Chmura i indeks wektorowy są niedostępne: te kroki mają się zalogować i nie zatrzymać reszty.
    return Settings(
        data_dir=tmp_path / "dane",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        chmura_url="",
        qdrant_url="http://127.0.0.1:1",
    )


async def _konto_z_danymi(database: Database, magazyn: DiskFileStorage, owner: uuid.UUID) -> Path:
    """Rozmowa z przebiegiem, plik na dysku, kolekcja z notatką i sesja okna aplikacji."""
    file_id, relative, size, digest = magazyn.save_stream(io.BytesIO(b"tresc prywatna"), "notatka.txt", 10**6)
    rozmowa = Conversation(id=uuid.uuid4(), owner_id=owner, title="Rozmowa")
    kolekcja = KnowledgeCollection(owner_id=owner, name="Ogólne")
    async with database.session() as session:
        session.add_all([rozmowa, kolekcja])
        await session.flush()
        przebieg = Run(conversation_id=rozmowa.id)
        session.add(przebieg)
        await session.flush()
        session.add_all(
            [
                Message(conversation_id=rozmowa.id, run_id=przebieg.id, role="user", kind="user", content=[]),
                StoredFile(
                    id=file_id,
                    conversation_id=rozmowa.id,
                    owner_id=owner,
                    origin="upload",
                    name="notatka.txt",
                    mime="text/plain",
                    size=size,
                    sha256=digest,
                    storage_path=relative,
                ),
                KnowledgeNote(collection_id=kolekcja.id, title="Notatka", content="Wnioski"),
                audyt.wpis(dzialanie=audyt.ROZMOWA_USUNIETA, podmiot_rodzaj="sesja", owner_id=owner),
                audyt.wpis(dzialanie=audyt.KLUCZ_WYDANY, podmiot_rodzaj="sesja", owner_id=owner),
                UserSession(
                    token_hash=token_hash(uuid.uuid4().hex),
                    owner_id=owner,
                    expires_at=utcnow() + timedelta(days=1),
                ),
            ]
        )
    return magazyn.root / relative


async def _liczba(database: Database, model: type, **warunki: object) -> int:
    async with database.session() as session:
        zapytanie = select(func.count()).select_from(model)
        for pole, wartosc in warunki.items():
            zapytanie = zapytanie.where(getattr(model, pole) == wartosc)
        return int(await session.scalar(zapytanie) or 0)


def test_usuwa_dane_konta_i_zostawia_cudze(ustawienia: Settings) -> None:
    async def run() -> None:
        database = Database(ustawienia.database_url)
        await database.create_schema()
        magazyn = DiskFileStorage(ustawienia.files_dir)
        klient, inny = uuid.uuid4(), uuid.uuid4()
        plik_klienta = await _konto_z_danymi(database, magazyn, klient)
        plik_innego = await _konto_z_danymi(database, magazyn, inny)
        assert plik_klienta.is_file() and plik_innego.is_file()
        # Trwała pamięć zależności budów (run_program, terminal) — osobna dla każdego konta.
        budowy = {konto: pamiec_budow(ustawienia.cache_dir, konto) for konto in (klient, inny)}
        for katalog in budowy.values():
            (katalog / "gradle").mkdir()
            (katalog / "gradle" / "zaleznosc.jar").write_bytes(b"jar")

        wynik = await usun_dane_konta(ustawienia, database, klient)

        assert wynik == {"rozmowy": 1, "pliki": 1, "kolekcje": 1, "wpisy_audytu": 2}
        # Wpisy dziennika audytowego usuniętego konta znikają, cudze zostają; zostaje wpis
        # systemowy bez konta (same liczby).
        assert await _liczba(database, WpisAudytu, owner_id=klient) == 0
        assert await _liczba(database, WpisAudytu, owner_id=inny) == 2
        async with database.session() as session:
            systemowy = (
                await session.scalars(select(WpisAudytu).where(WpisAudytu.dzialanie == audyt.KONTO_USUNIETE))
            ).one()
        assert systemowy.owner_id is None and systemowy.szczegoly["wpisy_audytu"] == 2
        assert not plik_klienta.exists(), "plik konta ma zniknąć z dysku"
        assert plik_innego.is_file(), "pliki innego konta zostają"
        assert not budowy[klient].exists(), "pamięć budów konta ma zniknąć"
        assert (budowy[inny] / "gradle" / "zaleznosc.jar").is_file()
        for model in (Conversation, StoredFile, KnowledgeCollection, UserSession):
            assert await _liczba(database, model, owner_id=klient) == 0, model.__name__
            assert await _liczba(database, model, owner_id=inny) == 1, model.__name__
        assert await _liczba(database, Run) == 1 and await _liczba(database, Message) == 1
        assert await _liczba(database, KnowledgeNote) == 1
        await database.close()

    asyncio.run(run())


def test_danych_wlasciciela_instalacji_nie_da_sie_usunac(ustawienia: Settings) -> None:
    async def run() -> None:
        database = Database(ustawienia.database_url)
        await database.create_schema()
        with pytest.raises(UsuniecieNiedozwolone):
            await usun_dane_konta(ustawienia, database, ADMIN_OWNER)
        await database.close()

    asyncio.run(run())


def test_uzgodnienie_usuwa_dane_kont_usunietych_w_home(ustawienia: Settings, home: AtrapaHome) -> None:
    """RODO: konto usunięte w Home traci dane w Nexusie; konto nieznane Nexusowi (sprzed Home) zostaje."""

    async def run() -> None:
        database = Database(ustawienia.database_url)
        await database.create_schema()
        magazyn = DiskFileStorage(ustawienia.files_dir)
        usuniete, zywe, sprzed_home = home.konto(), home.konto(), uuid.uuid4()
        home.konto(sprzed_home, istnieje=False)
        plik_usunietego = await _konto_z_danymi(database, magazyn, usuniete.sub)
        await _konto_z_danymi(database, magazyn, zywe.sub)
        await _konto_z_danymi(database, magazyn, sprzed_home)
        await _konto_z_danymi(database, magazyn, ADMIN_OWNER)
        for konto in (usuniete, zywe):
            await konta.zapisz(database, konto.sub, {"name": "Konto"})
        dawno = utcnow() - timedelta(days=2)
        async with database.session() as session:
            await session.execute(update(KontoHome).values(sprawdzono_at=dawno))

        home.konto(usuniete.sub, istnieje=False)
        assert await uzgodnij_konta_z_home(ustawienia, database) == 1
        assert not plik_usunietego.exists()
        for owner, liczba in ((usuniete.sub, 0), (zywe.sub, 1), (sprzed_home, 1), (ADMIN_OWNER, 1)):
            assert await _liczba(database, Conversation, owner_id=owner) == liczba, owner
        async with database.session() as session:
            assert await session.get(KontoHome, usuniete.sub) is None
            wpis = await session.get(KontoHome, zywe.sub)
        assert wpis is not None and wpis.sprawdzono_at > dawno
        sprawdzone = [sciezka for _, sciezka in home.wywolania]
        assert f"/api/access/accounts/{ADMIN_OWNER}" not in sprawdzone

        # Świeżo sprawdzone konta nie są pytane ponownie; przerwa w Home niczego nie usuwa.
        home.wywolania.clear()
        home.konto(zywe.sub, istnieje=False)
        assert await uzgodnij_konta_z_home(ustawienia, database) == 0
        assert [s for _, s in home.wywolania] == [f"/api/access/accounts/{sprzed_home}"]
        async with database.session() as session:
            await session.execute(update(KontoHome).values(sprawdzono_at=dawno))
        home.awaria = True
        assert await uzgodnij_konta_z_home(ustawienia, database) == 0
        assert await _liczba(database, Conversation, owner_id=zywe.sub) == 1
        await database.close()

    asyncio.run(run())


def test_sprzatanie_kasuje_wygasle_sesje_i_stara_historie_dzialan(ustawienia: Settings) -> None:
    """Polityka prywatności: sesja do wygaśnięcia, historia działań 30 dni po decyzji."""
    from nexus.deletion_accounts import sprzataj_przeterminowane
    from nexus.models.office import PendingAction

    async def run() -> None:
        database = Database(ustawienia.database_url)
        await database.create_schema()
        klient = uuid.uuid4()
        dawno = utcnow() - timedelta(days=45)
        async with database.session() as session:
            session.add_all(
                [
                    UserSession(
                        token_hash=token_hash("stara"),
                        owner_id=klient,
                        expires_at=utcnow() - timedelta(hours=1),
                    ),
                    UserSession(
                        token_hash=token_hash("wazna"),
                        owner_id=klient,
                        expires_at=utcnow() + timedelta(days=1),
                    ),
                    PendingAction(kind="mail", status="done", owner_id=klient, updated_at=dawno),
                    PendingAction(kind="mail", status="cancelled", owner_id=klient, updated_at=utcnow()),
                    PendingAction(kind="mail", status="pending", owner_id=klient, updated_at=dawno),
                ]
            )
        assert await sprzataj_przeterminowane(database) == {
            "sesje": 1,
            "dzialania": 1,
            "poczta": 0,
            "logowania": 0,
        }
        assert await _liczba(database, UserSession) == 1
        assert await _liczba(database, PendingAction) == 2
        await database.close()

    asyncio.run(run())

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
