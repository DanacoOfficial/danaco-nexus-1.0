"""Wspólne dane testów modułu skrzynek: ustawienia, baza, konta portalu z planem i atrapa Stalwarta."""

from __future__ import annotations

import imaplib
import uuid
from collections.abc import AsyncIterator
from datetime import timedelta
from pathlib import Path
from typing import Any

import pytest
from biuro_pomoc import FakeIMAP, MailServer
from stalwart_atrapa import KLUCZ_API, AtrapaStalwarta

from nexus import mail
from nexus.api.auth import token_hash
from nexus.config import Settings
from nexus.db import Database, UserSession, utcnow
from nexus.skrzynki import uslugi
from nexus.skrzynki.klient import KlientStalwart
from nexus.skrzynki.konfiguracja import UstawieniaSkrzynek

DOMENA = "nexus.mail.pl"
HEADERS = {"X-Nexus-Request": "1"}
#: Serwer poczty skrzynek w testach: adres, który od razu odmawia połączenia. ``nexus.mail`` łączy
#: się wyłącznie z adresami publicznymi na portach poczty, więc przepuszcza go tylko ``serwer_imap``.
SERWER_ATRAPY = "127.0.0.1"
PORT_ATRAPY = 1


def ustawienia_skrzynek(**zmiany: Any) -> UstawieniaSkrzynek:
    """Moduł włączony dla wszystkich kont; serwer poczty pod adresem, który od razu odmawia."""
    wartosci: dict[str, Any] = {
        "stalwart_url": "http://127.0.0.1:8080",
        "stalwart_klucz": KLUCZ_API,
        "konta": "*",
        "serwer_poczty": SERWER_ATRAPY,
        "imap_port": PORT_ATRAPY,
        "smtp_port": PORT_ATRAPY,
    }
    wartosci.update(zmiany)
    return UstawieniaSkrzynek(**wartosci)


def ustawienia_nexusa(tmp_path: Path) -> Settings:
    return Settings(
        data_dir=tmp_path / "data",
        static_dir=tmp_path / "static",
        database_url=f"sqlite+aiosqlite:///{(tmp_path / 'nexus.db').as_posix()}",
        cookie_secure=False,
        cookie_domain="",
        public_url="",
        poczta_config_file=tmp_path / "poczta.json",
        redis_url="",
        voice_warm_up=False,
        voice_stt_model_dir=tmp_path / "brak-modelu",
        voice_tts_dir=tmp_path / "brak-glosow",
        voice_google_key_file=tmp_path / "brak-klucza-google",
        qdrant_url="http://127.0.0.1:1",
        push_enabled=False,
    )


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return ustawienia_nexusa(tmp_path)


@pytest.fixture
async def database(settings: Settings) -> AsyncIterator[Database]:
    baza = Database(settings.database_url)
    await baza.create_schema()
    yield baza
    await baza.close()


@pytest.fixture
def atrapa() -> AtrapaStalwarta:
    return AtrapaStalwarta()


@pytest.fixture
def ustawienia() -> UstawieniaSkrzynek:
    return ustawienia_skrzynek()


@pytest.fixture
def klient(atrapa: AtrapaStalwarta, ustawienia: UstawieniaSkrzynek) -> KlientStalwart:
    return KlientStalwart(ustawienia, transport=atrapa.transport())


@pytest.fixture(autouse=True)
def powitania(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    """Wiadomość powitalna trafia na listę zamiast do skrzynki przez IMAP."""
    dostarczone: list[str] = []

    def dostarcz(_settings: Settings, konto: Any, *_reszta: Any) -> None:
        dostarczone.append(konto.address)

    monkeypatch.setattr(uslugi, "dostarcz_powitanie", dostarcz, raising=False)
    return dostarczone


async def konto_portalu(
    database: Database,
    plan: str = "pro",
    status: str = "aktywna",
    email: str = "",
    nazwa: str = "Jan Nowak",
) -> uuid.UUID:
    """Konto portalu z subskrypcją (``status`` = ``brak`` — bez opłaconego planu)."""
    from nexus.models.portal import PortalUser
    from nexus.platnosci.model import Subskrypcja

    owner = uuid.uuid4()
    async with database.session() as session:
        session.add(
            PortalUser(id=owner, email=email or f"{owner.hex[:8]}@example.com", password_hash="-", name=nazwa)
        )
        session.add(Subskrypcja(uzytkownik=str(owner), plan_kod=plan, status=status))
    return owner


async def zmien_subskrypcje(database: Database, owner: uuid.UUID, plan: str, status: str) -> None:
    from sqlalchemy import select

    from nexus.platnosci.model import Subskrypcja

    async with database.session() as session:
        rekord = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == str(owner)))
        assert rekord is not None
        rekord.plan_kod, rekord.status = plan, status


async def sesja(database: Database, owner: uuid.UUID) -> str:
    """Token sesji aplikacji dla konta (do ciasteczka ``nexus_session``)."""
    token = uuid.uuid4().hex
    async with database.session() as session:
        session.add(
            UserSession(token_hash=token_hash(token), owner_id=owner, expires_at=utcnow() + timedelta(days=1))
        )
    return token


@pytest.fixture
def serwer_imap(monkeypatch: pytest.MonkeyPatch, atrapa: AtrapaStalwarta) -> MailServer:
    """IMAP skrzynek w pamięci; logowanie sprawdza atrapa Stalwarta (hasło skrzynki albo aplikacji).

    Kontrola serwera w ``nexus.mail`` przepuszcza wyłącznie parę adres–port atrapy; każdy inny
    serwer (sieć lokalna, zły port) nadal odrzuca prawdziwe ``sprawdz_serwer``.
    """
    serwer = MailServer()
    prawdziwa_kontrola = mail.sprawdz_serwer

    def sprawdz_serwer(host: str, port: int) -> None:
        if (host, port) != (SERWER_ATRAPY, PORT_ATRAPY):
            prawdziwa_kontrola(host, port)

    class ImapSkrzynki(FakeIMAP):
        def login(self, user: str, password: str) -> tuple[str, list[bytes]]:
            if not atrapa.sprawdz_logowanie(user, password):
                raise imaplib.IMAP4.error("AUTHENTICATIONFAILED")
            serwer.logins.append(f"imap:{user}")
            return "OK", [b"zalogowano"]

    ImapSkrzynki.server = serwer
    monkeypatch.setattr(imaplib, "IMAP4_SSL", ImapSkrzynki)
    monkeypatch.setattr(mail, "sprawdz_serwer", sprawdz_serwer)
    return serwer
