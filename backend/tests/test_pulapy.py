"""Pułap kredytów jednego zadania, krótszy limit czasu konta próbnego i trwały licznik kont próbnych."""

from __future__ import annotations

import asyncio
import time
import uuid
from datetime import timedelta
from pathlib import Path

import pytest
from sqlalchemy import update
from test_agent import prepare

from nexus.agent.runner import AgentRunner, run_timeout_minutes
from nexus.api.auth import GOSC_DOMENA, GOSC_PLAN, LicznikKontGoscia, grupa_adresu
from nexus.config import Settings
from nexus.db import ADMIN_OWNER, Conversation, Database, Run, UserSession, utcnow
from nexus.models.portal import PortalUser
from nexus.platnosci import kredyty, pulapy


class AtrapaValkey:
    """Wspólny magazyn kluczy jak serwer Valkey: ``SET … EX … NX`` i ``INCR`` z czasem życia."""

    def __init__(self) -> None:
        self.wartosci: dict[str, int] = {}
        self.wygasa: dict[str, float] = {}
        self.awaria = False

    def _zywy(self, klucz: str) -> bool:
        if klucz in self.wygasa and self.wygasa[klucz] <= time.monotonic():
            self.wartosci.pop(klucz, None)
            self.wygasa.pop(klucz, None)
        return klucz in self.wartosci

    async def set(self, klucz: str, wartosc: int, ex: int | None = None, nx: bool = False) -> bool:
        if self.awaria:
            raise ConnectionError("Valkey nie odpowiada")
        if nx and self._zywy(klucz):
            return False
        self.wartosci[klucz] = int(wartosc)
        if ex is not None:
            self.wygasa[klucz] = time.monotonic() + ex
        return True

    async def incr(self, klucz: str) -> int:
        if self.awaria:
            raise ConnectionError("Valkey nie odpowiada")
        self._zywy(klucz)
        self.wartosci[klucz] = self.wartosci.get(klucz, 0) + 1
        return self.wartosci[klucz]

    async def decr(self, klucz: str) -> int:
        if self.awaria:
            raise ConnectionError("Valkey nie odpowiada")
        self._zywy(klucz)
        self.wartosci[klucz] = self.wartosci.get(klucz, 0) - 1
        return self.wartosci[klucz]

    async def delete(self, klucz: str) -> int:
        if self.awaria:
            raise ConnectionError("Valkey nie odpowiada")
        self.wygasa.pop(klucz, None)
        return int(self.wartosci.pop(klucz, None) is not None)


# --- pułap kredytów jednego zadania -------------------------------------------------------


def test_odczyt_pulapow_z_ustawien() -> None:
    assert pulapy.odczytaj_pulapy("gosc=300, probny=600;pro=4000,*=9000") == {
        "gosc": 300,
        "probny": 600,
        "pro": 4000,
        "*": 9000,
    }
    assert pulapy.odczytaj_pulapy("") == {} and pulapy.odczytaj_pulapy("pro=duzo") == {}
    assert pulapy.pulap_dla({"pro": 10, "*": 5}, "grupa") == 5
    assert pulapy.pulap_dla({"pro": 10}, "grupa") == 0


async def test_klucz_pulapu_wedlug_konta(tmp_path: Path) -> None:
    """Konto próbne bez rejestracji ma klucz „gosc”, konto bez opłaconego planu — „probny”,
    właściciel instalacji pułapu nie ma."""
    database = Database(f"sqlite+aiosqlite:///{(tmp_path / 'p.db').as_posix()}")
    await database.create_schema()
    gosc, klient = uuid.uuid4(), uuid.uuid4()
    async with database.session() as session:
        session.add(PortalUser(id=gosc, email=f"probny-1@{GOSC_DOMENA}", password_hash="-", plan=GOSC_PLAN))
        session.add(PortalUser(id=klient, email="klient@example.com", password_hash="-"))
    try:
        assert await pulapy.klucz_planu(database, gosc) == "gosc"
        assert await pulapy.klucz_planu(database, klient) == "probny"
        assert await pulapy.klucz_planu(database, ADMIN_OWNER) == ""
        adres = database.engine.url.render_as_string(False)
        ustawienia = Settings(database_url=adres, pulap_przebiegu="gosc=30")
        assert await pulapy.pulap_przebiegu(ustawienia, database, gosc) == 30
        assert await pulapy.pulap_przebiegu(ustawienia, database, klient) == 0
    finally:
        await database.close()


async def test_straznik_zatrzymuje_po_pulapie_przebiegu(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Duże saldo, mały pułap planu: zadanie staje z powodem „pulap”, a nie po zużyciu salda.

    Strażnik zatrzymywał pracę dopiero przy wyczerpanym saldzie — jedno zadanie mogło zużyć
    cały przydział okresu. Naliczone jest to, co zadanie zdążyło zużyć.
    """
    settings, database, _conversation_id, run_id, _file_id, _log = await prepare(
        tmp_path, monkeypatch, "zuzycie"
    )
    settings = settings.model_copy(update={"run_check_s": 0.2, "pulap_przebiegu": "pro=50,*=100000"})

    async def plan_pro(_database: Database, _owner: uuid.UUID) -> str:
        return "pro"

    # Atrapa CLI pracuje poza piaskownicą, więc zadanie należy do właściciela instalacji —
    # plan ustawiamy wprost (klucze kont sprawdza test wyżej).
    monkeypatch.setattr(pulapy, "klucz_planu", plan_pro)
    await kredyty.przydziel(database, ADMIN_OWNER, 10_000, "test")
    await asyncio.wait_for(AgentRunner(settings, database).execute(run_id), 30)
    async with database.session() as session:
        run = await session.get(Run, run_id)
    assert run is not None and run.status == "failed" and run.powod_konca == "pulap"
    assert "górną granicę pracy jednego zadania" in run.error
    assert (await kredyty.stan(database, ADMIN_OWNER)).saldo == 10_000 - 100
    await database.close()


# --- limit czasu konta próbnego ----------------------------------------------------------


def test_gosc_krotszy_limit_czasu_ustawienia() -> None:
    ustawienia = Settings(
        run_timeout_minutes=120,
        run_timeout_research_minutes=360,
        gosc_run_timeout_minutes=30,
        gosc_run_timeout_research_minutes=60,
    )
    assert run_timeout_minutes(ustawienia, "chat", gosc=True) == 30
    assert run_timeout_minutes(ustawienia, "research", gosc=True) == 60
    assert run_timeout_minutes(ustawienia, "chat") == 120
    assert run_timeout_minutes(ustawienia, "research") == 360
    # Bez ustawienia konto próbne ma ten sam limit, co pozostałe.
    assert run_timeout_minutes(Settings(run_timeout_minutes=120), "chat", gosc=True) == 120


async def test_gosc_krotszy_limit_czasu(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """Zadanie konta próbnego kończy się po krótszym limicie (liczonym od pierwszego startu)."""
    settings, database, conversation_id, run_id, _file_id, _log = await prepare(tmp_path, monkeypatch, "hang")
    settings = settings.model_copy(update={"run_timeout_minutes": 120, "gosc_run_timeout_minutes": 1})
    gosc = uuid.uuid4()
    async with database.session() as session:
        session.add(PortalUser(id=gosc, email=f"probny-2@{GOSC_DOMENA}", password_hash="-", plan=GOSC_PLAN))
        await session.execute(
            update(Conversation).where(Conversation.id == conversation_id).values(owner_id=gosc)
        )
        # Zadanie ruszyło dwie minuty temu (np. wraca do kolejki po restarcie procesu).
        dwie_minuty_temu = utcnow() - timedelta(minutes=2)
        await session.execute(update(Run).where(Run.id == run_id).values(started_at=dwie_minuty_temu))
    await asyncio.wait_for(AgentRunner(settings, database).execute(run_id), 30)
    async with database.session() as session:
        run = await session.get(Run, run_id)
    assert run is not None and run.status == "failed" and "limit czasu (1 min)" in run.error
    await database.close()


# --- licznik kont próbnych -----------------------------------------------------------------


def test_limit_kont_goscia_przetrwa_restart() -> None:
    """Dwa procesy API (albo proces przed i po wydaniu) na wspólnym Valkey: 21. konto z adresu — odmowa.

    Licznik w pamięci procesu zerował się przy każdym wydaniu i był osobny dla każdego procesu.
    """
    valkey = AtrapaValkey()

    async def run() -> None:
        pierwszy = LicznikKontGoscia(20, etap="produkcja", sol="s", klient=valkey)
        assert all([await pierwszy.zarezerwuj(None, "203.0.113.7") for _ in range(20)])  # type: ignore[arg-type]
        drugi = LicznikKontGoscia(20, etap="produkcja", sol="s", klient=valkey)
        assert await drugi.zarezerwuj(None, "203.0.113.7") is False  # type: ignore[arg-type]
        assert await drugi.zarezerwuj(None, "198.51.100.1") is True  # type: ignore[arg-type]
        # Przedsionek na tym samym serwerze Valkey liczy osobno (klucz z etapem).
        przedsionek = LicznikKontGoscia(20, etap="przedsionek", sol="s", klient=valkey)
        assert await przedsionek.zarezerwuj(None, "203.0.113.7") is True  # type: ignore[arg-type]
        # Adres nie leży w Valkey jawnie, a licznik ma czas życia doby.
        assert not any("203.0.113" in klucz for klucz in valkey.wartosci)
        assert all(klucz in valkey.wygasa for klucz in valkey.wartosci)

    asyncio.run(run())


def test_nieudane_konto_goscia_oddaje_rezerwacje() -> None:
    """Rezerwacja, po której konto próbne nie powstało, wraca do puli adresu (przegląd P3).

    Licznik rezerwuje miejsce przed założeniem konta (wyścig dwóch żądań), więc bez zwolnienia
    każda nieudana próba zjadałaby dobowy limit kont z łącza.
    """
    valkey = AtrapaValkey()

    async def run() -> None:
        licznik = LicznikKontGoscia(2, etap="produkcja", sol="s", klient=valkey)
        assert await licznik.zarezerwuj(None, "203.0.113.7") is True  # type: ignore[arg-type]
        assert await licznik.zarezerwuj(None, "203.0.113.7") is True  # type: ignore[arg-type]
        await licznik.zwolnij("203.0.113.7")  # drugie konto nie powstało
        assert await licznik.zarezerwuj(None, "203.0.113.7") is True  # type: ignore[arg-type]
        assert await licznik.zarezerwuj(None, "203.0.113.7") is False  # type: ignore[arg-type]
        # Zwolnienie nie schodzi poniżej zera, a awaria Valkey nie przesłania błędu zakładania konta.
        await licznik.zwolnij("198.51.100.1")
        assert not any(wartosc < 0 for wartosc in valkey.wartosci.values())
        valkey.awaria = True
        await licznik.zwolnij("203.0.113.7")
        # Bez Valkey nie ma czego oddawać (baza liczy tylko konta z sesją).
        await LicznikKontGoscia(2).zwolnij("203.0.113.7")

    asyncio.run(run())


def test_limit_kont_goscia_ipv6_prefiks() -> None:
    """Adresy IPv6 z jednej sieci /64 (jedno łącze) liczą się razem; inna sieć — osobno."""
    assert grupa_adresu("2001:db8:1:2::1") == grupa_adresu("2001:db8:1:2:ffff::9") == "2001:db8:1:2::/64"
    assert grupa_adresu("::ffff:203.0.113.7") == "203.0.113.7"
    assert grupa_adresu("testclient") == "testclient"
    valkey = AtrapaValkey()

    async def run() -> None:
        licznik = LicznikKontGoscia(20, etap="produkcja", sol="s", klient=valkey)
        for numer in range(1, 21):
            assert await licznik.zarezerwuj(None, f"2001:db8:1:2::{numer:x}")  # type: ignore[arg-type]
        assert await licznik.zarezerwuj(None, "2001:db8:1:2:abcd::1") is False  # type: ignore[arg-type]
        assert await licznik.zarezerwuj(None, "2001:db8:1:3::1") is True  # type: ignore[arg-type]

    asyncio.run(run())


async def test_limit_kont_goscia_bez_valkey_liczy_z_bazy(tmp_path: Path) -> None:
    """Bez Valkey (albo przy jego awarii) licznik liczy konta próbne z adresu z ostatniej doby w bazie."""
    database = Database(f"sqlite+aiosqlite:///{(tmp_path / 'g.db').as_posix()}")
    await database.create_schema()

    async def gosc_z(adres: str, ile_godzin_temu: float = 0) -> None:
        konto = uuid.uuid4()
        kiedy = utcnow() - timedelta(hours=ile_godzin_temu)
        async with database.session() as session:
            session.add(
                PortalUser(
                    id=konto, email=f"probny-{konto.hex[:8]}@{GOSC_DOMENA}", password_hash="-",
                    plan=GOSC_PLAN, created_at=kiedy,
                )
            )  # fmt: skip
            session.add(
                UserSession(
                    token_hash=uuid.uuid4().hex, owner_id=konto, expires_at=utcnow() + timedelta(days=2),
                    ip_address=adres,
                )
            )  # fmt: skip

    try:
        for numer in range(3):
            await gosc_z(f"2001:db8:5:6::{numer + 1}")
        await gosc_z("2001:db8:5:6::99", ile_godzin_temu=30)  # sprzed doby — już się nie liczy
        bez_valkey = LicznikKontGoscia(3)
        assert await bez_valkey.zarezerwuj(database, "2001:db8:5:6::1234") is False
        assert await bez_valkey.zarezerwuj(database, "2001:db8:5:7::1") is True
        # Valkey ustawiony, ale nie odpowiada: ta sama odpowiedź z bazy, bez odmowy wejścia.
        valkey = AtrapaValkey()
        valkey.awaria = True
        awaria = LicznikKontGoscia(3, klient=valkey)
        assert await awaria.zarezerwuj(database, "2001:db8:5:6::abcd") is False
        assert await awaria.zarezerwuj(database, "198.51.100.1") is True
    finally:
        await database.close()


def test_stala_gosc_na_adres_usunieta() -> None:
    """Limit kont próbnych ma jedno źródło — ustawienie ``goscie_na_adres``."""
    from nexus.api import auth

    assert not [nazwa for nazwa in dir(auth) if nazwa.endswith("_NA_ADRES")]
    assert not hasattr(auth, "LimitKontGoscia")


def test_pulapy_w_diagnostyce() -> None:
    from nexus.kontrole.pulapy import check_pulapy

    bez = check_pulapy(Settings(pulap_przebiegu=""))
    assert bez.ok and bez.ostrzezenie and "bez pułapu" in bez.detail
    z = check_pulapy(
        Settings(pulap_przebiegu="gosc=300,pro=4000", gosc_run_timeout_minutes=30, goscie_na_adres=20)
    )
    assert z.ok and not z.ostrzezenie
    assert "gosc=300" in z.detail and "zadanie do 30 min" in z.detail and "20 na dobę" in z.detail
