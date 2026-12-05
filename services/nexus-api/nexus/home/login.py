# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/home/login.py
# Responsibility:   Implements login.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Logowanie kontem Nexus Home w witrynie Nexusa: kod autoryzacji z PKCE (klient ``nexus-web``).

``rozpocznij`` zapisuje logowanie w toku (skrót ``state``, weryfikator PKCE, ``nonce``, adres powrotu)
i zwraca adres ``/oauth/authorize`` Home. ``dokoncz`` przyjmuje powrót: zgodny ``state`` i ``iss``,
wymiana kodu, sprawdzenie ``id_token`` i dostępu konta do aplikacji ``nexus``. Token niesie tylko
tożsamość (``sub``, adres, nazwa); dostęp i plan podaje ``/api/access`` Home po ``sub``.
"""

from __future__ import annotations

import base64
import hashlib
import secrets
import uuid
from dataclasses import dataclass
from datetime import timedelta
from typing import Any
from urllib.parse import urlencode

from sqlalchemy import delete

from nexus.config import Settings
from nexus.db import Database, utcnow
from nexus.home import accounts as konta
from nexus.home import client as klient
from nexus.home import tokens as tokeny
from nexus.models.accounts_home import LogowanieHome

ZAKRESY = "openid email profile offline_access nexus.assistant nexus.cloud"
CZAS_LOGOWANIA = timedelta(minutes=10)
SCIEZKA_POWROTU = "/api/auth/home/return"


class BladLogowania(Exception):
    """Logowanie nie powiodło się; ``kod`` trafia na ekran logowania (``/zaloguj?blad=``).

    ``dalej`` to adres zapamiętany przy rozpoczęciu logowania (``/``, gdy logowanie w toku jest nieznane),
    żeby ponowna próba prowadziła tam, dokąd użytkownik szedł.
    """

    def __init__(self, kod: str, opis: str, dalej: str = "/") -> None:
        super().__init__(opis)
        self.kod, self.dalej = kod, dalej


def _skrot(wartosc: str) -> str:
    return hashlib.sha256(wartosc.encode()).hexdigest()


def adres_powrotu(settings: Settings) -> str:
    return settings.public_url.rstrip("/") + SCIEZKA_POWROTU


def bezpieczny_adres(dalej: str) -> str:
    """Adres powrotu tylko w obrębie Nexusa: ścieżka od ``/``, bez hosta i znaków sterujących."""
    if (
        not dalej.startswith("/")
        or dalej.startswith("//")
        or "\\" in dalej
        or any(ord(znak) < 32 or ord(znak) == 127 for znak in dalej)
    ):
        return "/"
    return dalej[:500]


async def rozpocznij(settings: Settings, database: Database, dalej: str) -> tuple[str, str]:
    """Adres logowania w Home i ``state``, który przeglądarka dostaje też w ciasteczku."""
    stan = secrets.token_urlsafe(32)
    weryfikator = secrets.token_urlsafe(64)
    nonce = secrets.token_urlsafe(24)
    wyzwanie = base64.urlsafe_b64encode(hashlib.sha256(weryfikator.encode()).digest()).rstrip(b"=").decode()
    teraz = utcnow()
    async with database.session() as session:
        await session.execute(delete(LogowanieHome).where(LogowanieHome.wygasa_at < teraz))
        session.add(
            LogowanieHome(
                stan_hash=_skrot(stan),
                weryfikator=weryfikator,
                nonce=nonce,
                dalej=bezpieczny_adres(dalej),
                wygasa_at=teraz + CZAS_LOGOWANIA,
            )
        )
    parametry = {
        "response_type": "code",
        "client_id": settings.home_klient,
        "redirect_uri": adres_powrotu(settings),
        "scope": ZAKRESY,
        "state": stan,
        "nonce": nonce,
        "code_challenge": wyzwanie,
        "code_challenge_method": "S256",
    }
    return f"{settings.home_url.rstrip('/')}/oauth/authorize?{urlencode(parametry)}", stan


@dataclass(frozen=True)
class Zalogowanie:
    sub: uuid.UUID
    nazwa: str
    dalej: str
    tokeny: dict[str, Any]


async def _zuzyj(database: Database, stan: str) -> LogowanieHome | None:
    async with database.session() as session:
        wpis = await session.get(LogowanieHome, _skrot(stan))
        if wpis is not None:
            await session.delete(wpis)
    if wpis is None or wpis.wygasa_at < utcnow():
        return None
    return wpis


async def dokoncz(
    settings: Settings, database: Database, parametry: dict[str, str], stan_przegladarki: str
) -> Zalogowanie:
    """Konto zalogowane w Home po powrocie z ``/oauth/authorize``."""
    stan = parametry.get("state", "")
    if not stan or not secrets.compare_digest(stan, stan_przegladarki):
        raise BladLogowania("wygaslo", "Brak albo niezgodny state logowania.")
    wpis = await _zuzyj(database, stan)
    if wpis is None:
        raise BladLogowania("wygaslo", "Logowanie w toku wygasło albo zostało już użyte.")
    if parametry.get("iss", "").rstrip("/") != settings.home_wystawca_tokenow:
        raise BladLogowania("obcy-serwer", "Parametr iss niezgodny z wystawcą Home.", wpis.dalej)
    if parametry.get("error") or not parametry.get("code"):
        opis = f"Home zwrócił błąd: {parametry.get('error', 'brak kodu')}."
        raise BladLogowania("przerwane", opis, wpis.dalej)
    try:
        wydane = await klient.wymien_kod(
            settings, parametry["code"], wpis.weryfikator, adres_powrotu(settings)
        )
        roszczenia = await tokeny.zweryfikuj_id_token(settings, str(wydane.get("id_token", "")), wpis.nonce)
    except (klient.TokenOdrzucony, tokeny.BladTokenu) as blad:
        raise BladLogowania("niepotwierdzone", f"Kod albo id_token odrzucony: {blad}", wpis.dalej) from blad
    except klient.BladHome as blad:
        raise BladLogowania("niedostepne", f"Nexus Home nie odpowiada: {blad}", wpis.dalej) from blad
    sub = uuid.UUID(str(roszczenia["sub"]))
    try:
        decyzja = await klient.dostep_konta(settings, sub)
    except klient.BladHome as blad:
        raise BladLogowania("niedostepne", f"Nexus Home nie odpowiada: {blad}", wpis.dalej) from blad
    if decyzja.get("dostep") is not True:
        raise BladLogowania("brak-dostepu", "Konto bez dostępu do aplikacji nexus.", wpis.dalej)
    await konta.zapisz(database, sub, decyzja)
    nazwa = str(roszczenia.get("name") or roszczenia.get("email") or "")
    return Zalogowanie(sub=sub, nazwa=nazwa, dalej=wpis.dalej, tokeny=wydane)


def adres_wylogowania(settings: Settings, id_token: str) -> str:
    """Wylogowanie w Home (koniec rodziny tokenów i sesji przeglądarki) z powrotem na stronę Nexusa."""
    if not id_token or not settings.home_url:
        return ""
    parametry = {"id_token_hint": id_token, "post_logout_redirect_uri": settings.public_url.rstrip("/") + "/"}
    return f"{settings.home_url.rstrip('/')}/oauth/end-session?{urlencode(parametry)}"

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
