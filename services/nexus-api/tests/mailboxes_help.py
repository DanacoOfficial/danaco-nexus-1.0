# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/mailboxes_help.py
# Responsibility:   Implements mailboxes_help.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wspólne dane testów modułu skrzynek: ustawienia, baza, konta Home z planem i atrapa Stalwarta."""

from __future__ import annotations

import imaplib
import secrets
import string
import uuid
from collections.abc import AsyncIterator
from datetime import timedelta
from pathlib import Path
from typing import Any

import home_mock as home_atrapa
import pytest
from office_help import FakeIMAP, MailServer
from stalwart_mock import KLUCZ_API, AtrapaStalwarta

from nexus import mail
from nexus.api.auth import token_hash
from nexus.config import Settings
from nexus.db import Database, UserSession, utcnow
from nexus.home import accounts as konta
from nexus.home import settlement as rozliczenie
from nexus.mail import ZRODLO_NEXUS, MailConfig, save_accounts
from nexus.mailboxes import services as uslugi
from nexus.mailboxes.client import KlientStalwart
from nexus.mailboxes.configuration import UstawieniaSkrzynek
from nexus.mailboxes.model import STAN_CZYNNA, STAN_ZAKLADANA, Skrzynka

DOMENA = "nexus.mail.pl"
HEADERS = {"X-Nexus-Request": "1"}
#: Serwer poczty skrzynek w testach: adres, który od razu odmawia połączenia. ``nexus.mail`` łączy
#: się wyłącznie z adresami publicznymi na portach poczty, więc przepuszcza go tylko ``serwer_imap``.
SERWER_ATRAPY = "127.0.0.1"
PORT_ATRAPY = 1


def ustawienia_skrzynek(**zmiany: Any) -> UstawieniaSkrzynek:
    """Moduł włączony; serwer poczty pod adresem, który od razu odmawia."""
    wartosci: dict[str, Any] = {
        "stalwart_url": "http://127.0.0.1:8080",
        "stalwart_klucz": KLUCZ_API,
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


def nowe_haslo() -> str:
    """Hasło skrzynki: 40 liter i cyfr, jak generował je Nexus przed przeniesieniem zakładania do Home."""
    return "".join(secrets.choice(string.ascii_letters + string.digits) for _ in range(40))


def podepnij_w_poczcie(
    settings: Settings, ustawienia: UstawieniaSkrzynek, owner: uuid.UUID, adres: str, haslo: str, nazwa: str
) -> MailConfig:
    """Wpis skrzynki w pliku kont modułu Poczta (źródło ``nexus``), jak zapisywał go Nexus przy zakładaniu."""
    konta = [
        konto for konto in _konta_poczty(settings, owner) if adres not in (konto.id, konto.address.lower())
    ]
    nowe = MailConfig(
        login=adres,
        password=haslo,
        address=adres,
        name=nazwa,
        imap_host=ustawienia.serwer_poczty,
        imap_port=ustawienia.imap_port,
        smtp_host=ustawienia.serwer_poczty,
        smtp_port=ustawienia.smtp_port,
        smtp_security="ssl",
        id=adres,
        label=adres,
        zrodlo=ZRODLO_NEXUS,
    )
    konta.append(nowe)
    save_accounts(settings, konta, konta[0].id, owner)
    return nowe


async def zaloz_skrzynke(
    settings: Settings,
    ustawienia: UstawieniaSkrzynek,
    database: Database,
    klient: KlientStalwart,
    owner: uuid.UUID,
    nazwa: str,
) -> Skrzynka:
    """Skrzynka w stanie, w jakim zostawił ją Nexus, zanim przestał zakładać skrzynki.

    Produkcyjnego kodu zakładania już nie ma — skrzynkę zakłada Nexus Home. Testy usuwania, haseł aplikacji
    i uzgodnienia potrzebują jednak skrzynki, która istnieje na serwerze poczty, w bazie i w module Poczta.
    Skrzynka
    nie ma limitu miejsca ani wpisu na dawnej liście nowych skrzynek (poczta bez limitów).
    """
    lokalna = nazwa.strip().lower().partition("@")[0]
    adres = f"{lokalna}@{ustawienia.domena}"
    _, nazwa_konta = await uslugi.dane_konta(database, owner)
    skrzynka = Skrzynka(owner_id=owner, adres=adres, stan=STAN_ZAKLADANA, limit_bajtow=0)
    async with database.session() as session:
        session.add(skrzynka)
    haslo = nowe_haslo()
    stalwart_id = await klient.zaloz_konto(
        lokalna, ustawienia.domena, haslo, skrzynka.limit_bajtow, nazwa_konta
    )
    podepnij_w_poczcie(settings, ustawienia, owner, adres, haslo, nazwa_konta)
    teraz = utcnow()
    async with database.session() as session:
        rekord = await session.get(Skrzynka, skrzynka.id)
        assert rekord is not None
        rekord.stan, rekord.stalwart_id, rekord.aktywna_od, rekord.updated_at = (
            STAN_CZYNNA,
            stalwart_id,
            teraz,
            teraz,
        )
    return rekord


def _konta_poczty(settings: Settings, owner: uuid.UUID) -> list[MailConfig]:
    try:
        return mail.load_accounts(settings, owner)
    except mail.MailError:
        return []


async def konto_portalu(
    database: Database,
    plan: str = "professional",
    status: str = "aktywna",
    email: str = "",
    nazwa: str = "Jan Nowak",
) -> uuid.UUID:
    """Konto Nexus Home z subskrypcją (``status`` = ``brak`` — bez opłaconego planu), znane Nexusowi."""
    assert home_atrapa.biezaca is not None
    owner = uuid.uuid4()
    adres = email or f"{owner.hex[:8]}@example.com"
    home_atrapa.biezaca.plan(owner, plan, status, email=adres, name=nazwa)
    await konta.zapisz(database, owner, {"email": adres, "name": nazwa, "dostep": True})
    return owner


async def zmien_subskrypcje(database: Database, owner: uuid.UUID, plan: str, status: str) -> None:
    """Zmiana planu w Home; Nexus widzi ją przy następnym pytaniu (pamięć rozliczeń wyczyszczona)."""
    assert home_atrapa.biezaca is not None
    home_atrapa.biezaca.plan(owner, plan, status)
    rozliczenie.wyczysc_pamiec()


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

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
