# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/home/sessions.py
# Responsibility:   Implements sessions.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Sesja Nexusa na tożsamości z Nexus Home: zakładanie, okresowe odświeżenie w Home, koniec.

Ciasteczko sesji to losowy token (w bazie skrót, jak dotąd). Sesja logowania kontem Home trzyma
zaszyfrowany refresh token i co ``CO_ILE_SPRAWDZAC`` odświeża go w Home: zmiana hasła z wylogowaniem
wszędzie, wylogowanie w Home i blokada konta kończą wtedy sesję Nexusa. Refresh token jest jednorazowy,
więc odświeża tylko jedno żądanie naraz (znacznik ``home_odswiezanie_at`` ustawiany warunkowo).
"""

from __future__ import annotations

import base64
import logging
import os
import secrets
import uuid
from datetime import timedelta
from typing import Any

import jwt
from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF
from sqlalchemy import delete, or_, update

from nexus.config import Settings
from nexus.db import Database, UserSession, utcnow
from nexus.home import accounts as konta
from nexus.home import client as klient

logger = logging.getLogger(__name__)

CO_ILE_SPRAWDZAC = timedelta(minutes=5)
#: Odświeżenie, które nie skończyło się w tym czasie (proces padł), nie blokuje następnego.
ODSWIEZANIE_PORZUCONE = timedelta(seconds=60)
_INFO_KLUCZA = b"nexus-sesje-home-refresh"


def _szyfr(settings: Settings) -> AESGCM:
    klucz = klient.klucz_aplikacji(settings)
    if not klucz:
        raise klient.HomeNiedostepny("Brak klucza aplikacji Nexus Home (DANACO_NEXUS_1_HOME_KEY_FILE).")
    pochodny = HKDF(algorithm=hashes.SHA256(), length=32, salt=None, info=_INFO_KLUCZA).derive(klucz.encode())
    return AESGCM(pochodny)


def zaszyfruj(settings: Settings, tekst: str) -> str:
    nonce = os.urandom(12)
    return base64.urlsafe_b64encode(nonce + _szyfr(settings).encrypt(nonce, tekst.encode(), None)).decode()


def odszyfruj(settings: Settings, zapis: str) -> str | None:
    """Treść zapisu; ``None`` po zmianie klucza aplikacji albo dla uszkodzonego zapisu."""
    try:
        surowe = base64.urlsafe_b64decode(zapis.encode())
        return _szyfr(settings).decrypt(surowe[:12], surowe[12:], None).decode()
    except (InvalidTag, ValueError):
        return None


async def zaloz(
    settings: Settings,
    database: Database,
    owner: uuid.UUID,
    token_hash: str,
    czas: timedelta,
    ip: str,
    przegladarka: str,
    tokeny: dict[str, Any] | None = None,
) -> None:
    """Zapisuje sesję przestrzeni ``owner``; ``tokeny`` z logowania OIDC."""
    refresh = (tokeny or {}).get("refresh_token", "")
    async with database.session() as session:
        session.add(
            UserSession(
                token_hash=token_hash,
                owner_id=owner,
                expires_at=utcnow() + czas,
                ip_address=ip[:64],
                user_agent=przegladarka[:300],
                home_refresh=zaszyfruj(settings, refresh) if refresh else "",
                home_id_token=(tokeny or {}).get("id_token", ""),
                home_sprawdzono_at=utcnow(),
            )
        )


async def _zajmij_odswiezenie(database: Database, token_hash: str) -> bool:
    teraz = utcnow()
    async with database.session() as session:
        wynik = await session.execute(
            update(UserSession)
            .where(
                UserSession.token_hash == token_hash,
                or_(
                    UserSession.home_odswiezanie_at.is_(None),
                    UserSession.home_odswiezanie_at < teraz - ODSWIEZANIE_PORZUCONE,
                ),
            )
            .values(home_odswiezanie_at=teraz)
        )
    return bool(wynik.rowcount)


async def sprawdz(settings: Settings, database: Database, sesja: UserSession) -> bool:
    """Czy sesja nadal obowiązuje w Home; ``False`` kończy ją (usuwa z bazy).

    Sesja bez refresh tokenu pyta Home kluczem aplikacji o aktywność konta. Gdy Home nie
    odpowiada, sesja trwa — przerwa w Home nie wylogowuje użytkowników Nexusa.
    """
    if sesja.home_sprawdzono_at is not None and utcnow() - sesja.home_sprawdzono_at < CO_ILE_SPRAWDZAC:
        return True
    if not sesja.home_refresh:
        aktywne = await konta.konto_aktywne(settings, database, sesja.owner_id)
        return await _oznacz(database, sesja.token_hash, aktywne)
    if not await _zajmij_odswiezenie(database, sesja.token_hash):
        return True
    refresh = odszyfruj(settings, sesja.home_refresh)
    if refresh is None:
        return await _oznacz(database, sesja.token_hash, False)
    try:
        tokeny = await klient.odswiez(settings, refresh)
    except klient.TokenOdrzucony:
        return await _oznacz(database, sesja.token_hash, False)
    except klient.BladHome as blad:
        logger.warning("Odświeżenie sesji w Nexus Home nieudane (%s) — sesja trwa.", blad)
        async with database.session() as session:
            await session.execute(
                update(UserSession)
                .where(UserSession.token_hash == sesja.token_hash)
                .values(home_odswiezanie_at=None, home_sprawdzono_at=utcnow())
            )
        return True
    async with database.session() as session:
        await session.execute(
            update(UserSession)
            .where(UserSession.token_hash == sesja.token_hash)
            .values(
                home_refresh=zaszyfruj(settings, tokeny.get("refresh_token", refresh)),
                home_id_token=tokeny.get("id_token", sesja.home_id_token),
                home_sprawdzono_at=utcnow(),
                home_odswiezanie_at=None,
            )
        )
    if not await _zapamietaj_roszczenia(settings, database, str(tokeny.get("id_token", ""))):
        return await _oznacz(database, sesja.token_hash, False)
    return True


async def _zapamietaj_roszczenia(settings: Settings, database: Database, id_token: str) -> bool:
    """Decyzja Home o koncie z nowego ``id_token``: plan i dostęp z ``/api/access``, nie z tokenu.

    Token przyszedł wprost z Home, więc ``sub`` czytany jest bez ponownej weryfikacji. ``False`` tylko
    przy odmowie dostępu; gdy Home nie odpowiada, sesja trwa z ostatnią znaną decyzją.
    """
    try:
        roszczenia = jwt.decode(id_token, options={"verify_signature": False})
        sub = uuid.UUID(str(roszczenia["sub"]))
    except (jwt.PyJWTError, KeyError, ValueError):
        return True
    try:
        decyzja = await klient.dostep_konta(settings, sub)
    except klient.BladHome as blad:
        logger.warning("Decyzja Nexus Home o koncie %s niedostępna (%s) — sesja trwa.", sub, blad)
        return True
    return (await konta.zapisz(database, sub, decyzja)).aktywne


async def _oznacz(database: Database, token_hash: str, wazna: bool) -> bool:
    async with database.session() as session:
        if wazna:
            await session.execute(
                update(UserSession)
                .where(UserSession.token_hash == token_hash)
                .values(home_sprawdzono_at=utcnow())
            )
        else:
            await session.execute(delete(UserSession).where(UserSession.token_hash == token_hash))
    return wazna


async def zakoncz(database: Database, token_hash: str) -> str:
    """Usuwa sesję; zwraca jej ``id_token`` (wskazówka wylogowania w Home), pusty bez logowania OIDC."""
    async with database.session() as session:
        sesja = await session.get(UserSession, token_hash)
        if sesja is None:
            return ""
        id_token = sesja.home_id_token
        await session.delete(sesja)
    return id_token


def nowy_token() -> str:
    return secrets.token_urlsafe(32)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
