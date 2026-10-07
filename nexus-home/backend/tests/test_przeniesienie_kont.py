"""Przeniesienie kont z bazy Nexusa do bazy Nexus Home (SQLite i PostgreSQL).

Wariant PostgreSQL wymaga NEXUS_HOME_TEST_POSTGRES_URL — adresu serwera testowego, na którym
test zakłada i usuwa własne bazy (jak NEXUS_TEST_POSTGRES_URL w testach Nexusa).
"""

from __future__ import annotations

import asyncio
import hashlib
import os
import secrets
import uuid
from collections.abc import Iterator
from datetime import timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select, text
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import create_async_engine

from nexus_home import cli
from nexus_home.api.app import create_app
from nexus_home.api.auth import hasher
from nexus_home.config import Settings, get_settings
from nexus_home.db import Database, utcnow
from nexus_home.models.grupy import CzlonekGrupy, Grupa, ZaproszenieGrupy
from nexus_home.models.konta import PortalSession, PortalUser
from nexus_home.models.oidc import OidcRefresh, OidcRodzina, OidcUrzadzenie
from nexus_home.models.zgody import PortalZgoda
from nexus_home.platnosci.kredyty import RuchKredytow, SaldoKredytow
from nexus_home.platnosci.model import Subskrypcja
from nexus_home.przeniesienie_kont import BladPrzeniesienia, przenies_konta

POSTGRES_URL = os.environ.get("NEXUS_HOME_TEST_POSTGRES_URL", "")
ADMIN_NEXUSA = uuid.UUID("00000000-0000-0000-0000-0000000000a1")
HASLO = "Haslo-testowe-2026!"
WYSTAWCA = "https://danaco-nexus.pl"
DESKTOP = "nexus-one-desktop"


async def _wykonaj_bez_transakcji(adres: str, polecenie: str) -> None:
    serwer = create_async_engine(adres, isolation_level="AUTOCOMMIT")
    async with serwer.connect() as polaczenie:
        await polaczenie.execute(text(polecenie))
    await serwer.dispose()


@pytest.fixture(
    params=[
        "sqlite",
        pytest.param(
            "postgresql",
            # bramka: wydmuszka-ok — wariant PostgreSQL wymaga serwera testowego, jak test_postgres w Nexusie
            marks=pytest.mark.skipif(not POSTGRES_URL, reason="Brak NEXUS_HOME_TEST_POSTGRES_URL"),
        ),
    ]
)
def adresy(request: pytest.FixtureRequest, tmp_path: Path) -> Iterator[tuple[str, str]]:
    """Adresy pustej bazy źródłowej (Nexus) i docelowej (Nexus Home)."""
    if request.param == "sqlite":
        yield (
            f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
            f"sqlite+aiosqlite:///{(tmp_path / 'nexus-home.db').as_posix()}",
        )
        return
    serwer = make_url(POSTGRES_URL)
    nazwy = [f"{rola}_{secrets.token_hex(4)}" for rola in ("nexus", "nexus_home")]
    for nazwa in nazwy:
        asyncio.run(_wykonaj_bez_transakcji(POSTGRES_URL, f"CREATE DATABASE {nazwa}"))
    try:
        zrodlo, cel = (serwer.set(database=nazwa).render_as_string(hide_password=False) for nazwa in nazwy)
        yield zrodlo, cel
    finally:
        for nazwa in nazwy:
            asyncio.run(
                _wykonaj_bez_transakcji(POSTGRES_URL, f"DROP DATABASE IF EXISTS {nazwa} WITH (FORCE)")
            )


def _skrot(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


class Zrodlo:
    """Baza Nexusa: tabele kont z kolumną i tabelą, których Nexus Home nie zna."""

    def __init__(self, adres: str) -> None:
        self.adres = adres
        self.klient = PortalUser(
            id=uuid.uuid4(),
            email="klient@example.com",
            password_hash=hasher.hash(HASLO),
            name="Klient",
            plan="pro",
        )
        self.drugi = PortalUser(
            id=uuid.uuid4(), email="drugi@example.com", password_hash=hasher.hash(HASLO), active=False
        )
        self.gosc = PortalUser(
            id=uuid.uuid4(),
            email="gosc-1@goscie.danaco-nexus.local",
            password_hash=hasher.hash(HASLO),
            plan="probny",
        )
        self.refresh = secrets.token_urlsafe(48)
        self.urzadzenie = OidcUrzadzenie(
            id=uuid.uuid4(), owner_id=self.klient.id, klient=DESKTOP, nazwa="Laptop"
        )
        self.rodzina = OidcRodzina(
            id=uuid.uuid4(),
            urzadzenie_id=self.urzadzenie.id,
            owner_id=self.klient.id,
            klient=DESKTOP,
            zakres="openid email offline_access nexus.sync",
            auth_time=utcnow(),
        )
        self.grupa = Grupa(id=uuid.uuid4(), zalozyciel_id=self.klient.id, nazwa="Kancelaria")
        self.grupa_admina = Grupa(id=uuid.uuid4(), zalozyciel_id=ADMIN_NEXUSA, nazwa="Administrator")

    async def _przygotuj(self, z_oidc: bool) -> None:
        baza = Database(self.adres)
        await baza.create_schema()
        async with baza.session() as session:
            session.add_all([self.klient, self.drugi, self.gosc])
            await session.flush()
            session.add_all(
                [
                    PortalZgoda(
                        user_id=self.klient.id,
                        rodzaj="rejestracja",
                        regulamin_wersja="1.4",
                        polityka_wersja="1.4",
                        tresc="Akceptuję regulamin.",
                    ),
                    PortalZgoda(
                        user_id=self.gosc.id,
                        rodzaj="konto-probne",
                        regulamin_wersja="1.4",
                        polityka_wersja="1.4",
                        tresc="Akceptuję regulamin.",
                    ),
                    Subskrypcja(uzytkownik=str(self.klient.id), plan_kod="pro", status="aktywna"),
                    Subskrypcja(uzytkownik=str(ADMIN_NEXUSA), plan_kod="bez_limitu", status="aktywna"),
                    PortalSession(
                        token_hash=_skrot("sesja"),
                        user_id=self.klient.id,
                        expires_at=utcnow() + timedelta(days=1),
                    ),
                    self.grupa,
                    self.grupa_admina,
                    SaldoKredytow(owner_id=self.klient.id, saldo=1_400, przydzielone=1_500, zuzyte=100),
                    SaldoKredytow(owner_id=ADMIN_NEXUSA, saldo=1_000_000, przydzielone=1_000_000, zuzyte=0),
                    SaldoKredytow(owner_id=self.gosc.id, saldo=300, przydzielone=300, zuzyte=0),
                    RuchKredytow(
                        owner_id=self.klient.id,
                        zmiana=1_500,
                        saldo_po=1_500,
                        powod="zakup",
                        klucz_stripe="cs_test_zakup",
                    ),
                    RuchKredytow(owner_id=self.klient.id, zmiana=-100, saldo_po=1_400, powod="przebieg"),
                    RuchKredytow(owner_id=ADMIN_NEXUSA, zmiana=1_000_000, saldo_po=1_000_000, powod="start"),
                    RuchKredytow(owner_id=self.gosc.id, zmiana=300, saldo_po=300, powod="start"),
                ]
            )
            await session.flush()
            session.add_all(
                [
                    CzlonekGrupy(grupa_id=self.grupa.id, uzytkownik_id=self.klient.id, rola="zalozyciel"),
                    CzlonekGrupy(grupa_id=self.grupa.id, uzytkownik_id=self.drugi.id, rola="czlonek"),
                    # Konto próbne gościa nie przechodzi, więc jego członkostwo też nie.
                    CzlonekGrupy(grupa_id=self.grupa.id, uzytkownik_id=self.gosc.id, rola="czlonek"),
                    CzlonekGrupy(
                        grupa_id=self.grupa_admina.id, uzytkownik_id=ADMIN_NEXUSA, rola="zalozyciel"
                    ),
                    ZaproszenieGrupy(
                        token_hash=_skrot("zaproszenie"),
                        grupa_id=self.grupa.id,
                        email="nowy@example.com",
                        zaprosil_id=self.klient.id,
                        wygasa_at=utcnow() + timedelta(days=14),
                    ),
                    ZaproszenieGrupy(
                        token_hash=_skrot("zaproszenie-admina"),
                        grupa_id=self.grupa_admina.id,
                        email="ktos@example.com",
                        zaprosil_id=ADMIN_NEXUSA,
                        wygasa_at=utcnow() + timedelta(days=14),
                    ),
                ]
            )
            if z_oidc:
                admin = OidcUrzadzenie(owner_id=ADMIN_NEXUSA, klient=DESKTOP, nazwa="Admin")
                session.add_all([self.urzadzenie, admin])
                await session.flush()
                rodzina_admina = OidcRodzina(
                    urzadzenie_id=admin.id,
                    owner_id=ADMIN_NEXUSA,
                    klient=DESKTOP,
                    zakres="openid",
                    auth_time=utcnow(),
                )
                # Niespójny wiersz: rodzina konta na urządzeniu administratora — klucz obcy nie przeszedłby.
                niespojna = OidcRodzina(
                    urzadzenie_id=admin.id,
                    owner_id=self.klient.id,
                    klient=DESKTOP,
                    zakres="openid",
                    auth_time=utcnow(),
                )
                session.add_all([self.rodzina, rodzina_admina, niespojna])
                await session.flush()
                session.add_all(
                    [
                        OidcRefresh(
                            token_hash=_skrot(self.refresh),
                            rodzina_id=self.rodzina.id,
                            wygasa_at=utcnow() + timedelta(days=30),
                        ),
                        OidcRefresh(
                            token_hash=_skrot("admin"),
                            rodzina_id=rodzina_admina.id,
                            wygasa_at=utcnow() + timedelta(days=1),
                        ),
                    ]
                )
        async with baza.engine.begin() as polaczenie:
            await polaczenie.execute(text("ALTER TABLE portal_users ADD COLUMN stara_kolumna VARCHAR(10)"))
            await polaczenie.execute(text("CREATE TABLE oidc_hasla_chmury (id VARCHAR(36) PRIMARY KEY)"))
            if not z_oidc:
                for tabela in ("oidc_refresh", "oidc_rodziny", "oidc_urzadzenia"):
                    await polaczenie.execute(text(f"DROP TABLE {tabela}"))
        await baza.close()

    def przygotuj(self, z_oidc: bool = True) -> Zrodlo:
        asyncio.run(self._przygotuj(z_oidc))
        return self


def _przenies(adresy: tuple[str, str], proba: bool = False) -> dict[str, tuple[int, int, int, int]]:
    async def uruchom() -> dict[str, tuple[int, int, int, int]]:
        zrodlo, cel = Database(adresy[0]), Database(adresy[1])
        try:
            wyniki = await przenies_konta(zrodlo, cel, proba=proba)
        finally:
            await zrodlo.close()
            await cel.close()
        return {n: (w.w_zrodle, w.przeniesione, w.istniejace, w.pominiete) for n, w in wyniki.items()}

    return asyncio.run(uruchom())


def _policz(adres: str, model: type) -> int:
    async def policz() -> int:
        baza = Database(adres)
        async with baza.session() as session:
            wynik = await session.scalar(select(func.count()).select_from(model))
        await baza.close()
        return int(wynik or 0)

    return asyncio.run(policz())


def test_przenosi_konta_zgody_subskrypcje_grupy_kredyty_i_logowania(adresy: tuple[str, str]) -> None:
    zrodlo = Zrodlo(adresy[0]).przygotuj()
    assert _przenies(adresy) == {
        "portal_users": (3, 2, 0, 1),
        "portal_zgody": (2, 1, 0, 1),
        "platnosci_subskrypcje": (2, 1, 0, 1),
        "grupy": (2, 1, 0, 1),
        "grupy_czlonkowie": (4, 2, 0, 2),
        "grupy_zaproszenia": (2, 1, 0, 1),
        "platnosci_kredyty": (3, 1, 0, 2),
        "platnosci_kredyty_ruchy": (4, 2, 0, 2),
        "oidc_urzadzenia": (2, 1, 0, 1),
        "oidc_rodziny": (3, 1, 0, 2),
        "oidc_refresh": (2, 1, 0, 1),
    }

    async def sprawdz() -> None:
        baza = Database(adresy[1])
        async with baza.session() as session:
            klient = await session.get(PortalUser, zrodlo.klient.id)
            assert klient is not None and klient.email == "klient@example.com" and klient.plan == "pro"
            assert klient.password_hash == zrodlo.klient.password_hash and klient.name == "Klient"
            drugi = await session.get(PortalUser, zrodlo.drugi.id)
            assert drugi is not None and drugi.active is False
            assert await session.get(PortalUser, zrodlo.gosc.id) is None
            subskrypcja = await session.scalar(select(Subskrypcja))
            assert subskrypcja is not None and subskrypcja.uzytkownik == str(zrodlo.klient.id)
            rodzina = await session.get(OidcRodzina, zrodlo.rodzina.id)
            assert rodzina is not None and rodzina.urzadzenie_id == zrodlo.urzadzenie.id
            assert await session.scalar(select(func.count()).select_from(PortalSession)) == 0
            grupa = await session.get(Grupa, zrodlo.grupa.id)
            assert grupa is not None and (grupa.nazwa, grupa.zalozyciel_id) == (
                "Kancelaria",
                zrodlo.klient.id,
            )
            czlonkowie = (await session.execute(select(CzlonekGrupy.uzytkownik_id, CzlonekGrupy.rola))).all()
            assert sorted(czlonkowie) == sorted(
                [(zrodlo.klient.id, "zalozyciel"), (zrodlo.drugi.id, "czlonek")]
            )
            zaproszenie = await session.get(ZaproszenieGrupy, _skrot("zaproszenie"))
            assert zaproszenie is not None and zaproszenie.grupa_id == zrodlo.grupa.id
            saldo = await session.get(SaldoKredytow, zrodlo.klient.id)
            assert saldo is not None and (saldo.saldo, saldo.przydzielone, saldo.zuzyte) == (
                1_400,
                1_500,
                100,
            )
            ruchy = (await session.execute(select(RuchKredytow.powod, RuchKredytow.klucz_stripe))).all()
            assert sorted(ruchy, key=str) == sorted([("przebieg", None), ("zakup", "cs_test_zakup")], key=str)
        await baza.close()

    asyncio.run(sprawdz())
    assert _policz(adresy[0], PortalUser) == 3


def test_przeniesione_konto_loguje_sie_a_aplikacja_odswieza_token(
    adresy: tuple[str, str], tmp_path: Path
) -> None:
    zrodlo = Zrodlo(adresy[0]).przygotuj()
    _przenies(adresy)
    ustawienia = Settings(
        data_dir=tmp_path / "dane", database_url=adresy[1], cookie_secure=False, public_url=WYSTAWCA
    )
    with TestClient(create_app(ustawienia, dzienniki=False), base_url=WYSTAWCA) as klient:
        odpowiedz = klient.post(
            "/api/konto/logowanie",
            json={"email": "klient@example.com", "password": HASLO},
            headers={"X-Nexus-Request": "1"},
        )
        assert odpowiedz.status_code == 200, odpowiedz.text
        assert [u["name"] for u in klient.get("/api/konto/urzadzenia").json()] == ["Laptop"]
        tokeny = klient.post(
            "/oauth/token",
            data={"grant_type": "refresh_token", "refresh_token": zrodlo.refresh, "client_id": DESKTOP},
        )
        assert tokeny.status_code == 200, tokeny.text
        info = klient.get(
            "/oauth/userinfo", headers={"Authorization": f"Bearer {tokeny.json()['access_token']}"}
        )
        assert info.json()["sub"] == str(zrodlo.klient.id)
        assert (info.json()["nexus_plan"], info.json()["nexus_active"]) == ("pro", True)
        assert info.json()["nexus_grupa"] == {"id": str(zrodlo.grupa.id), "rola": "zalozyciel"}
        grupa = klient.get("/api/konto/grupa").json()["grupa"]
        assert grupa["nazwa"] == "Kancelaria" and len(grupa["czlonkowie"]) == 2
        assert len(grupa["zaproszenia"]) == 1
        historia = klient.get("/api/konto/platnosci/kredyty").json()["historia"]
        assert sorted(wpis["powod"] for wpis in historia) == ["przebieg", "zakup"]
        nieaktywne = klient.post(
            "/api/konto/logowanie",
            json={"email": "drugi@example.com", "password": HASLO},
            headers={"X-Nexus-Request": "1"},
        )
        assert nieaktywne.status_code == 401


def test_ponowne_uruchomienie_niczego_nie_powiela(adresy: tuple[str, str]) -> None:
    Zrodlo(adresy[0]).przygotuj()
    _przenies(adresy)
    drugi = _przenies(adresy)
    assert drugi["portal_users"] == (3, 0, 2, 1) and drugi["oidc_refresh"] == (2, 0, 1, 1)
    assert drugi["grupy_czlonkowie"] == (4, 0, 2, 2) and drugi["platnosci_kredyty_ruchy"] == (4, 0, 2, 2)
    assert _policz(adresy[1], PortalUser) == 2
    assert _policz(adresy[1], CzlonekGrupy) == 2 and _policz(adresy[1], RuchKredytow) == 2


def test_proba_niczego_nie_zapisuje(adresy: tuple[str, str]) -> None:
    Zrodlo(adresy[0]).przygotuj()
    assert _przenies(adresy, proba=True)["portal_users"] == (3, 2, 0, 1)
    assert _policz(adresy[1], PortalUser) == 0 and _policz(adresy[1], OidcRefresh) == 0


def test_zajety_adres_przerywa_bez_zapisu(adresy: tuple[str, str]) -> None:
    Zrodlo(adresy[0]).przygotuj()

    async def zajmij() -> None:
        baza = Database(adresy[1])
        await baza.create_schema()
        async with baza.session() as session:
            session.add(PortalUser(email="klient@example.com", password_hash=hasher.hash("Inne-haslo-2026!")))
        await baza.close()

    asyncio.run(zajmij())
    with pytest.raises(BladPrzeniesienia, match="email"):
        _przenies(adresy)
    assert _policz(adresy[1], PortalUser) == 1 and _policz(adresy[1], PortalZgoda) == 0


def test_czlonek_innej_grupy_w_nexus_home_przerywa_bez_zapisu(adresy: tuple[str, str]) -> None:
    """Konto należy najwyżej do jednej grupy: członkostwo z Nexusa nie może zdublować członkostwa w Home."""
    zrodlo = Zrodlo(adresy[0]).przygotuj()

    async def dolacz_gdzie_indziej() -> None:
        baza = Database(adresy[1])
        await baza.create_schema()
        async with baza.session() as session:
            session.add(
                PortalUser(id=zrodlo.drugi.id, email="drugi@example.com", password_hash=hasher.hash(HASLO))
            )
            inna = Grupa(id=uuid.uuid4(), zalozyciel_id=zrodlo.drugi.id, nazwa="Inna")
            session.add(inna)
            await session.flush()
            session.add(CzlonekGrupy(grupa_id=inna.id, uzytkownik_id=zrodlo.drugi.id, rola="zalozyciel"))
        await baza.close()

    asyncio.run(dolacz_gdzie_indziej())
    with pytest.raises(BladPrzeniesienia, match="uzytkownik_id"):
        _przenies(adresy)
    assert _policz(adresy[1], Grupa) == 1 and _policz(adresy[1], SaldoKredytow) == 0


def test_ruch_kredytow_z_zajetym_obiektem_stripe_przerywa_bez_zapisu(adresy: tuple[str, str]) -> None:
    """Przydział z tego samego obiektu Stripe jest już w Home przy innym wpisie — kredyty by się podwoiły."""
    Zrodlo(adresy[0]).przygotuj()

    async def zaksieguj() -> None:
        baza = Database(adresy[1])
        await baza.create_schema()
        async with baza.session() as session:
            session.add(
                RuchKredytow(
                    owner_id=uuid.uuid4(), zmiana=1, saldo_po=1, powod="zakup", klucz_stripe="cs_test_zakup"
                )
            )
        await baza.close()

    asyncio.run(zaksieguj())
    with pytest.raises(BladPrzeniesienia, match="klucz_stripe"):
        _przenies(adresy)
    assert _policz(adresy[1], PortalUser) == 0 and _policz(adresy[1], RuchKredytow) == 1


def test_zrodlo_bez_tabel_oidc(adresy: tuple[str, str]) -> None:
    Zrodlo(adresy[0]).przygotuj(z_oidc=False)
    wynik = _przenies(adresy)
    assert wynik["portal_users"] == (3, 2, 0, 1)
    assert wynik["oidc_urzadzenia"] == wynik["oidc_rodziny"] == wynik["oidc_refresh"] == (0, 0, 0, 0)


def test_polecenie_przenies_konta(
    adresy: tuple[str, str],
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    Zrodlo(adresy[0]).przygotuj()
    monkeypatch.setenv("NEXUS_HOME_DATA_DIR", str(tmp_path / "dane"))
    monkeypatch.setenv("NEXUS_HOME_DATABASE_URL", adresy[1])
    monkeypatch.setenv(cli.ZMIENNA_ZRODLA, adresy[0])
    get_settings.cache_clear()
    try:
        assert cli.main(["przenies-konta", "--proba"]) == 0
        assert "Próba: nic nie zostało zapisane." in capsys.readouterr().out
        assert cli.main(["przenies-konta"]) == 0
        wyjscie = capsys.readouterr().out
        assert "portal_users: w źródle 3, przeniesione 2, już były 0, pominięte 1" in wyjscie
        assert "klient@example.com" not in wyjscie and "argon2" not in wyjscie
        _przenies((adresy[0], adresy[1]))
        asyncio.run(_zmien_adres(adresy[1]))
        assert cli.main(["przenies-konta"]) == 1
        assert "nic nie zapisano" in capsys.readouterr().err
    finally:
        get_settings.cache_clear()


async def _zmien_adres(adres: str) -> None:
    """Konto w Nexus Home dostaje adres innego konta źródła — kolejne przeniesienie musi się zatrzymać."""
    baza = Database(adres)
    async with baza.session() as session:
        drugi = await session.scalar(select(PortalUser).where(PortalUser.email == "drugi@example.com"))
        assert drugi is not None
        drugi.email = "zmieniony@example.com"
        session.add(PortalUser(email="drugi@example.com", password_hash=hasher.hash(HASLO)))
    await baza.close()
