"""Usunięcie danych konta: tylko dane tego konta, razem z plikami na dysku; konto właściciela nietykalne."""

from __future__ import annotations

import asyncio
import io
import uuid
from datetime import timedelta
from pathlib import Path

import pytest
from sqlalchemy import func, select

from nexus.agent.piaskownica import pamiec_budow
from nexus.api.auth import GOSC_DOMENA, GOSC_PLAN, token_hash
from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Conversation, Database, Message, Run, StoredFile, UserSession, utcnow
from nexus.models.portal import PortalUser
from nexus.models.research import KnowledgeCollection, KnowledgeNote
from nexus.platnosci.model import Subskrypcja
from nexus.storage import FileStorage
from nexus.usuwanie_konta import UsuniecieNiedozwolone, usun_dane_konta, usun_wygasle_konta_probne


@pytest.fixture
def ustawienia(tmp_path: Path) -> Settings:
    # Chmura i indeks wektorowy są niedostępne: te kroki mają się zalogować i nie zatrzymać reszty.
    return Settings(
        data_dir=tmp_path / "dane",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        chmura_url="",
        qdrant_url="http://127.0.0.1:1",
    )


async def _konto_z_danymi(database: Database, magazyn: FileStorage, owner: uuid.UUID) -> Path:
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
        magazyn = FileStorage(ustawienia.files_dir)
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

        assert wynik == {"rozmowy": 1, "pliki": 1, "kolekcje": 1, "subskrypcje": 0}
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


def test_sprzatanie_usuwa_tylko_wygasle_konta_probne(ustawienia: Settings) -> None:
    async def run() -> None:
        database = Database(ustawienia.database_url)
        await database.create_schema()
        dawno = utcnow() - timedelta(days=5)

        def gosc(znacznik: str, utworzone: object) -> PortalUser:
            return PortalUser(
                email=f"probny-{znacznik}@{GOSC_DOMENA}",
                password_hash="x",
                name="Konto próbne",
                plan=GOSC_PLAN,
                active=True,
                created_at=utworzone,
            )

        wygasly, z_sesja, swiezy = gosc("a", dawno), gosc("b", dawno), gosc("c", utcnow())
        klient = PortalUser(
            email="klient@example.com",
            password_hash="x",
            name="Klient",
            plan="start",
            active=True,
            created_at=dawno,
        )
        async with database.session() as session:
            session.add_all([wygasly, z_sesja, swiezy, klient])
            await session.flush()
            session.add_all(
                [
                    Conversation(id=uuid.uuid4(), owner_id=wygasly.id, title="Próba"),
                    UserSession(
                        token_hash=token_hash("aktywna"),
                        owner_id=z_sesja.id,
                        expires_at=utcnow() + timedelta(hours=3),
                    ),
                ]
            )

        assert await usun_wygasle_konta_probne(ustawienia, database) == 1
        async with database.session() as session:
            zostaly = set((await session.scalars(select(PortalUser.email))).all())
        assert zostaly == {z_sesja.email, swiezy.email, klient.email}
        assert await _liczba(database, Conversation, owner_id=wygasly.id) == 0
        await database.close()

    asyncio.run(run())


def test_sprzatanie_kasuje_wygasle_sesje_i_stara_historie_dzialan(ustawienia: Settings) -> None:
    """Polityka prywatności: sesja do wygaśnięcia, historia działań 30 dni po decyzji."""
    from nexus.models.biuro import PendingAction
    from nexus.usuwanie_konta import sprzataj_przeterminowane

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
            "urzadzenia": 0,
            "oidc": 0,
        }
        assert await _liczba(database, UserSession) == 1
        assert await _liczba(database, PendingAction) == 2
        await database.close()

    asyncio.run(run())


def _gosc(znacznik: str, utworzone: object) -> PortalUser:
    return PortalUser(
        email=f"probny-{znacznik}@{GOSC_DOMENA}",
        password_hash="x",
        name="Konto próbne",
        plan=GOSC_PLAN,
        active=True,
        created_at=utworzone,
    )


def test_usuniecie_konta_zabiera_subskrypcje_bez_stripe(ustawienia: Settings) -> None:
    """Rekord bez identyfikatorów Stripe znika z kontem; z klientem Stripe zostaje (dane rozliczeniowe)."""

    async def run() -> None:
        database = Database(ustawienia.database_url)
        await database.create_schema()
        bez_stripe, ze_stripe = uuid.uuid4(), uuid.uuid4()
        async with database.session() as session:
            session.add_all(
                [
                    Subskrypcja(uzytkownik=str(bez_stripe), plan_kod="osobisty", status="brak"),
                    Subskrypcja(
                        uzytkownik=str(ze_stripe),
                        plan_kod="pro",
                        status="anulowana",
                        stripe_customer_id="cus_1",
                    ),
                ]
            )

        assert (await usun_dane_konta(ustawienia, database, bez_stripe))["subskrypcje"] == 1
        assert (await usun_dane_konta(ustawienia, database, ze_stripe))["subskrypcje"] == 0

        assert await _liczba(database, Subskrypcja, uzytkownik=str(bez_stripe)) == 0
        assert await _liczba(database, Subskrypcja, uzytkownik=str(ze_stripe)) == 1
        await database.close()

    asyncio.run(run())


def test_sprzatanie_pomija_konta_probne_z_platnoscia(
    ustawienia: Settings, caplog: pytest.LogCaptureFixture
) -> None:
    """Konto próbne z klientem Stripe albo subskrypcją uprawniającą zostaje — w dzienniku i w diagnostyce."""
    from nexus.kontrole.konta_probne import check_konta_probne_z_platnoscia

    async def run() -> None:
        database = Database(ustawienia.database_url)
        await database.create_schema()
        dawno = utcnow() - timedelta(days=5)
        z_klientem, z_planem, zwykly = _gosc("stripe", dawno), _gosc("plan", dawno), _gosc("zwykly", dawno)
        async with database.session() as session:
            session.add_all([z_klientem, z_planem, zwykly])
            await session.flush()
            session.add_all(
                [
                    Subskrypcja(uzytkownik=str(z_klientem.id), status="brak", stripe_customer_id="cus_gosc"),
                    Subskrypcja(uzytkownik=str(z_planem.id), plan_kod="osobisty", status="aktywna"),
                    Subskrypcja(uzytkownik=str(zwykly.id), plan_kod="osobisty", status="brak"),
                ]
            )

        with caplog.at_level("WARNING", logger="nexus.usuwanie_konta"):
            assert await usun_wygasle_konta_probne(ustawienia, database) == 1

        async with database.session() as session:
            zostaly = set((await session.scalars(select(PortalUser.id))).all())
        assert zostaly == {z_klientem.id, z_planem.id}
        # Rekord subskrypcji skasowanego konta próbnego (bez Stripe) znika razem z nim.
        assert await _liczba(database, Subskrypcja, uzytkownik=str(zwykly.id)) == 0
        assert str(z_klientem.id) in caplog.text and str(z_planem.id) in caplog.text
        await database.close()

        wynik = await check_konta_probne_z_platnoscia(ustawienia)
        assert wynik.ok and wynik.ostrzezenie
        assert wynik.detail.startswith("2 wygasłych kont próbnych zostaje")
        assert str(z_klientem.id) in wynik.detail and str(z_planem.id) in wynik.detail

    asyncio.run(run())


def test_czyszczenie_osieroconych_subskrypcji(
    ustawienia: Settings, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    """Jednorazowe polecenie: podgląd, potem usunięcie rekordów bez konta i bez Stripe — nic ponadto."""
    from nexus import cli
    from nexus.usuwanie_konta import osierocone_subskrypcje

    monkeypatch.setattr(cli, "get_settings", lambda: ustawienia)

    async def przygotuj() -> uuid.UUID:
        database = Database(ustawienia.database_url)
        await database.create_schema()
        klient = PortalUser(email="klient@example.com", password_hash="x", name="Klient", plan="osobisty")
        async with database.session() as session:
            session.add(klient)
            await session.flush()
            session.add_all(
                [
                    Subskrypcja(uzytkownik=str(uuid.uuid4()), plan_kod="osobisty", status="brak"),
                    Subskrypcja(uzytkownik=str(uuid.uuid4()), plan_kod="osobisty", status="brak"),
                    Subskrypcja(uzytkownik=str(uuid.uuid4()), status="brak", stripe_customer_id="cus_2"),
                    Subskrypcja(uzytkownik=str(uuid.uuid4()), plan_kod="pro", status="aktywna"),
                    Subskrypcja(uzytkownik=str(ADMIN_OWNER), plan_kod="bez_limitu", status="aktywna"),
                    Subskrypcja(uzytkownik="admin", plan_kod="osobisty", status="brak"),
                    Subskrypcja(uzytkownik=str(klient.id), plan_kod="osobisty", status="brak"),
                ]
            )
        await database.close()
        return klient.id

    async def zostale() -> tuple[int, int]:
        database = Database(ustawienia.database_url)
        try:
            return len(await osierocone_subskrypcje(database)), await _liczba(database, Subskrypcja)
        finally:
            await database.close()

    asyncio.run(przygotuj())

    assert cli.main(["subskrypcje-osierocone"]) == 0
    podglad = capsys.readouterr().out
    assert "Podgląd: rekordów subskrypcji bez konta i bez Stripe: 2 (osobisty/brak: 2)" in podglad
    assert asyncio.run(zostale()) == (2, 7)

    assert cli.main(["subskrypcje-osierocone", "--usun"]) == 0
    assert "Usunięto rekordów subskrypcji bez konta i bez Stripe: 2" in capsys.readouterr().out
    # SELECT rekordów bez konta = 0; zostały: ze Stripe, uprawniający, właściciel, login, konto klienta.
    assert asyncio.run(zostale()) == (0, 5)

