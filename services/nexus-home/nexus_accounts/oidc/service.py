# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/oidc/service.py
# Responsibility:   Implements service.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Kody autoryzacji, urządzenia i rodziny refresh tokenów (OAuth 2.1, RFC 9700).

Jednorazowość kodu i refresh tokenu rozstrzyga warunkowy ``UPDATE … WHERE uzyty_at IS NULL``,
nie odczyt przed zapisem: dwa równoległe użycia tego samego tokenu kończą się tak, że drugie
widzi token zużyty. Ponowne użycie unieważnia całą rodzinę (wyciek tokenu).
"""

from __future__ import annotations

import base64
import hashlib
import re
import secrets
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlalchemy import delete, exists, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_accounts import backchannel_logout as wylogowanie_zaplecza
from nexus_home import account_events
from nexus_home.db import Database, utcnow
from nexus_home.models.accounts import PortalUser
from nexus_home.models.oidc import OidcKod, OidcRefresh, OidcRodzina, OidcUrzadzenie

TTL_KODU = timedelta(seconds=60)
TTL_ODSWIEZANIA = timedelta(days=30)
_WERYFIKATOR = re.compile(r"^[A-Za-z0-9\-._~]{43,128}$")


class BladOAuth(Exception):
    """Błąd punktu ``/oauth/token`` w postaci RFC 6749 §5.2."""

    def __init__(self, kod: str, opis: str) -> None:
        super().__init__(opis)
        self.kod, self.opis = kod, opis


def skrot(wartosc: str) -> str:
    return hashlib.sha256(wartosc.encode("utf-8")).hexdigest()


def wyzwanie_s256(weryfikator: str) -> str:
    """``code_challenge`` metody S256 dla weryfikatora (RFC 7636 §4.2)."""
    return (
        base64.urlsafe_b64encode(hashlib.sha256(weryfikator.encode("ascii")).digest()).rstrip(b"=").decode()
    )


@dataclass(frozen=True)
class Wydanie:
    """Wynik wymiany kodu albo odświeżenia: rodzina i nowy refresh token (``""`` bez offline_access)."""

    rodzina: OidcRodzina
    refresh_token: str
    nonce: str = ""


async def konto_aktywne(session: AsyncSession, owner: uuid.UUID) -> bool:
    konto = await session.get(PortalUser, owner)
    return konto is not None and konto.active


async def _odnotuj_aktywacje(session: AsyncSession, owner: uuid.UUID, teraz: datetime) -> None:
    """Pierwsze zalogowanie konta do aplikacji: znacznik na koncie i zdarzenie lejka.

    Konto, które miało już logowanie aplikacji przed wprowadzeniem znacznika, dostaje go bez zdarzenia —
    jego aktywacja nie wydarzyła się teraz.
    """
    konto = await session.get(PortalUser, owner)
    if konto is None or konto.aktywowane_at is not None:
        return
    konto.aktywowane_at = teraz
    wczesniej = await session.scalar(select(exists().where(OidcRodzina.owner_id == owner)))
    if not wczesniej:
        account_events.konto_aktywowane(session)


async def wydaj_kod(
    database: Database,
    *,
    klient: str,
    owner: uuid.UUID,
    redirect_uri: str,
    zakres: str,
    nonce: str,
    wyzwanie: str,
    auth_time: datetime,
    amr: str = "pwd",
    urzadzenie_identyfikator: str = "",
    urzadzenie_nazwa: str = "",
    sesja_hash: str = "",
) -> str:
    kod = secrets.token_urlsafe(32)
    async with database.session() as session:
        session.add(
            OidcKod(
                kod_hash=skrot(kod),
                klient=klient,
                owner_id=owner,
                redirect_uri=redirect_uri,
                zakres=zakres,
                nonce=nonce,
                wyzwanie=wyzwanie,
                urzadzenie_identyfikator=urzadzenie_identyfikator[:64],
                urzadzenie_nazwa=urzadzenie_nazwa[:100],
                auth_time=auth_time,
                amr=amr,
                sesja_hash=sesja_hash,
                wygasa_at=utcnow() + TTL_KODU,
            )
        )
    return kod


async def _uniewaznij_rodziny(session: AsyncSession, powod: str, *warunki) -> int:
    """Unieważnia żywe rodziny spełniające ``warunki`` i zapisuje wywołania wylogowania zaplecza."""
    kiedy = utcnow()
    wynik = await session.execute(
        update(OidcRodzina)
        .where(OidcRodzina.uniewazniona_at.is_(None), *warunki)
        .values(uniewazniona_at=kiedy, powod=powod)
        .returning(OidcRodzina.id, OidcRodzina.klient, OidcRodzina.owner_id)
    )
    rodziny = [(wiersz.id, wiersz.klient, wiersz.owner_id) for wiersz in wynik]
    wylogowanie_zaplecza.zakolejkuj(session, rodziny, powod, kiedy)
    return len(rodziny)


async def _nowy_refresh(session: AsyncSession, rodzina: uuid.UUID) -> str:
    token = secrets.token_urlsafe(48)
    session.add(
        OidcRefresh(token_hash=skrot(token), rodzina_id=rodzina, wygasa_at=utcnow() + TTL_ODSWIEZANIA)
    )
    return token


async def _urzadzenie(session: AsyncSession, kod: OidcKod) -> OidcUrzadzenie:
    """Urządzenie o identyfikatorze instalacji (jego poprzednie logowania wygasają) albo nowe."""
    if kod.urzadzenie_identyfikator:
        istniejace = await session.scalar(
            select(OidcUrzadzenie).where(
                OidcUrzadzenie.owner_id == kod.owner_id,
                OidcUrzadzenie.klient == kod.klient,
                OidcUrzadzenie.identyfikator == kod.urzadzenie_identyfikator,
                OidcUrzadzenie.cofniete_at.is_(None),
            )
        )
        if istniejace is not None:
            await _uniewaznij_rodziny(session, "nowe_logowanie", OidcRodzina.urzadzenie_id == istniejace.id)
            istniejace.ostatnio_at = utcnow()
            if kod.urzadzenie_nazwa:
                istniejace.nazwa = kod.urzadzenie_nazwa
            return istniejace
    from nexus_accounts.oidc.clients import KLIENCI

    urzadzenie = OidcUrzadzenie(
        owner_id=kod.owner_id,
        klient=kod.klient,
        identyfikator=kod.urzadzenie_identyfikator,
        nazwa=kod.urzadzenie_nazwa or KLIENCI[kod.klient].nazwa,
    )
    session.add(urzadzenie)
    await session.flush()
    return urzadzenie


async def zakres_kodu(database: Database, kod: str, klient: str) -> list[str] | None:
    """Zakres zapisany przy kodzie klienta — odczyt bez zużycia kodu; ``None``, gdy kodu nie ma."""
    async with database.session() as session:
        wpis = await session.get(OidcKod, skrot(kod))
        return wpis.zakres.split() if wpis is not None and wpis.klient == klient else None


async def wymien_kod(
    database: Database, kod: str, klient: str, redirect_uri: str, weryfikator: str
) -> Wydanie:
    """Wymiana kodu na rodzinę tokenów. Kod jest zużywany także przy złym weryfikatorze PKCE."""
    teraz = utcnow()
    blad: BladOAuth | None = None
    wydanie: Wydanie | None = None
    async with database.session() as session:
        wpis = await session.get(OidcKod, skrot(kod))
        if wpis is None or wpis.klient != klient or wpis.redirect_uri != redirect_uri:
            raise BladOAuth("invalid_grant", "Kod autoryzacji jest nieprawidłowy.")
        zuzycie = await session.execute(
            update(OidcKod)
            .where(OidcKod.kod_hash == wpis.kod_hash, OidcKod.uzyty_at.is_(None))
            .values(uzyty_at=teraz)
        )
        if not zuzycie.rowcount:
            if wpis.rodzina_id is not None:
                await _uniewaznij_rodziny(session, "kod_ponownie", OidcRodzina.id == wpis.rodzina_id)
            blad = BladOAuth("invalid_grant", "Kod autoryzacji został już użyty.")
        elif wpis.wygasa_at <= teraz:
            blad = BladOAuth("invalid_grant", "Kod autoryzacji wygasł.")
        elif not _WERYFIKATOR.fullmatch(weryfikator) or not secrets.compare_digest(
            wyzwanie_s256(weryfikator), wpis.wyzwanie
        ):
            blad = BladOAuth("invalid_grant", "Weryfikator PKCE nie pasuje do wyzwania.")
        elif not await konto_aktywne(session, wpis.owner_id):
            blad = BladOAuth("invalid_grant", "Konto jest nieaktywne.")
        else:
            await _odnotuj_aktywacje(session, wpis.owner_id, teraz)
            urzadzenie = await _urzadzenie(session, wpis)
            rodzina = OidcRodzina(
                urzadzenie_id=urzadzenie.id,
                owner_id=wpis.owner_id,
                klient=klient,
                zakres=wpis.zakres,
                auth_time=wpis.auth_time,
                amr=wpis.amr,
                sesja_hash=wpis.sesja_hash,
            )
            session.add(rodzina)
            await session.flush()
            wpis.rodzina_id = rodzina.id
            refresh = (
                await _nowy_refresh(session, rodzina.id) if "offline_access" in wpis.zakres.split() else ""
            )
            wydanie = Wydanie(rodzina, refresh, wpis.nonce)
    if blad is not None:
        raise blad
    assert wydanie is not None
    return wydanie


async def odswiez(database: Database, token: str, klient: str) -> Wydanie:
    """Rotacja refresh tokenu; ponowne użycie zużytego tokenu unieważnia rodzinę."""
    teraz = utcnow()
    blad: BladOAuth | None = None
    wydanie: Wydanie | None = None
    nieprawidlowy = BladOAuth("invalid_grant", "Refresh token jest nieprawidłowy lub wygasł.")
    async with database.session() as session:
        wpis = await session.get(OidcRefresh, skrot(token))
        rodzina = await session.get(OidcRodzina, wpis.rodzina_id) if wpis is not None else None
        if wpis is None or rodzina is None or rodzina.klient != klient:
            raise nieprawidlowy
        zuzycie = await session.execute(
            update(OidcRefresh)
            .where(OidcRefresh.token_hash == wpis.token_hash, OidcRefresh.uzyty_at.is_(None))
            .values(uzyty_at=teraz)
        )
        urzadzenie = await session.get(OidcUrzadzenie, rodzina.urzadzenie_id)
        if not zuzycie.rowcount:
            await _uniewaznij_rodziny(session, "ponowne_uzycie", OidcRodzina.id == rodzina.id)
            blad = BladOAuth("invalid_grant", "Refresh token użyty ponownie — urządzenie zostało wylogowane.")
        elif (
            rodzina.uniewazniona_at is not None
            or wpis.wygasa_at <= teraz
            or urzadzenie is None
            or urzadzenie.cofniete_at is not None
            or not await konto_aktywne(session, rodzina.owner_id)
        ):
            blad = nieprawidlowy
        else:
            urzadzenie.ostatnio_at = teraz
            wydanie = Wydanie(rodzina, await _nowy_refresh(session, rodzina.id))
    if blad is not None:
        raise blad
    assert wydanie is not None
    return wydanie


async def uniewaznij_rodzine(database: Database, rodzina: uuid.UUID, powod: str, klient: str = "") -> bool:
    async with database.session() as session:
        warunki = [OidcRodzina.id == rodzina] + ([OidcRodzina.klient == klient] if klient else [])
        return bool(await _uniewaznij_rodziny(session, powod, *warunki))


async def rodzina_tokenu(database: Database, token: str) -> OidcRodzina | None:
    async with database.session() as session:
        wpis = await session.get(OidcRefresh, skrot(token))
        return await session.get(OidcRodzina, wpis.rodzina_id) if wpis is not None else None


async def uniewaznij_konto(session: AsyncSession, owner: uuid.UUID, powod: str) -> int:
    """Wylogowuje wszystkie urządzenia konta (zmiana hasła, blokada konta)."""
    return await _uniewaznij_rodziny(session, powod, OidcRodzina.owner_id == owner)


async def uniewaznij_sesje(session: AsyncSession, sesja_hash: str) -> int:
    """Kończy logowania aplikacji, które wydano z sesji w przeglądarce o tym skrócie tokenu."""
    if not sesja_hash:
        return 0
    return await _uniewaznij_rodziny(session, "sesja", OidcRodzina.sesja_hash == sesja_hash)


async def cofnij_urzadzenie(database: Database, owner: uuid.UUID, urzadzenie_id: uuid.UUID) -> bool:
    """Cofnięcie z listy urządzeń konta: refresh tokeny przestają działać od razu."""
    async with database.session() as session:
        wpis = await session.scalar(
            select(OidcUrzadzenie).where(OidcUrzadzenie.id == urzadzenie_id, OidcUrzadzenie.owner_id == owner)
        )
        if wpis is None:
            return False
        wpis.cofniete_at = wpis.cofniete_at or utcnow()
        await _uniewaznij_rodziny(session, "cofniecie", OidcRodzina.urzadzenie_id == wpis.id)
    return True


async def urzadzenia_konta(database: Database, owner: uuid.UUID) -> list[OidcUrzadzenie]:
    """Zalogowane urządzenia: nie cofnięte i z żywą rodziną (ważny refresh albo świeży access token)."""
    teraz = utcnow()
    zywy_refresh = exists().where(
        OidcRefresh.rodzina_id == OidcRodzina.id,
        OidcRefresh.uzyty_at.is_(None),
        OidcRefresh.wygasa_at > teraz,
    )
    zywa_rodzina = exists().where(
        OidcRodzina.urzadzenie_id == OidcUrzadzenie.id,
        OidcRodzina.uniewazniona_at.is_(None),
        or_(zywy_refresh, OidcRodzina.utworzona_at > teraz - timedelta(minutes=15)),
    )
    async with database.session() as session:
        return list(
            (
                await session.scalars(
                    select(OidcUrzadzenie)
                    .where(
                        OidcUrzadzenie.owner_id == owner, OidcUrzadzenie.cofniete_at.is_(None), zywa_rodzina
                    )
                    .order_by(OidcUrzadzenie.ostatnio_at.desc())
                )
            ).all()
        )


async def usun_konto(session: AsyncSession, owner: uuid.UUID) -> None:
    """Usuwa dane OIDC konta (usunięcie konta); klienci dostają wcześniej wylogowanie całego konta."""
    await _uniewaznij_rodziny(session, "usuniecie", OidcRodzina.owner_id == owner)
    rodziny = select(OidcRodzina.id).where(OidcRodzina.owner_id == owner)
    await session.execute(delete(OidcRefresh).where(OidcRefresh.rodzina_id.in_(rodziny)))
    await session.execute(delete(OidcRodzina).where(OidcRodzina.owner_id == owner))
    await session.execute(delete(OidcUrzadzenie).where(OidcUrzadzenie.owner_id == owner))
    await session.execute(delete(OidcKod).where(OidcKod.owner_id == owner))


async def sprzataj(session: AsyncSession, teraz: datetime) -> int:
    """Kasuje przeterminowane kody i refresh tokeny oraz stare cofnięte urządzenia."""
    usuniete = 0
    for zapytanie in (
        delete(OidcKod).where(OidcKod.wygasa_at < teraz - timedelta(days=1)),
        delete(OidcRefresh).where(OidcRefresh.wygasa_at < teraz),
        delete(OidcRefresh).where(
            OidcRefresh.rodzina_id.in_(
                select(OidcRodzina.id).where(OidcRodzina.uniewazniona_at < teraz - TTL_ODSWIEZANIA)
            )
        ),
        delete(OidcRodzina).where(OidcRodzina.uniewazniona_at < teraz - TTL_ODSWIEZANIA),
    ):
        usuniete += int((await session.execute(zapytanie)).rowcount or 0)
    return usuniete

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
