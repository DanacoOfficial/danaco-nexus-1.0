# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/nexus_one/cloud.py
# Responsibility:   Implements cloud.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Hasła aplikacji Nextcloud dla urządzeń Nexus One (WebDAV w przeglądarce).

Hasło wydaje ``occ user:auth-tokens:add`` na własnym koncie Nextcloud klienta
(``nexus/cloud_accounts.py``); w bazie jest tylko identyfikator tokenu w Nextcloud i jego unikalna
nazwa. Urządzeniem jest logowanie aplikacji w Nexus Home — rodzina tokenów (``sid``). Hasło jest
oznaczane do usunięcia (``cofniecie_at``), gdy Home odpowie, że rodzina już nie żyje, gdy konto jest
nieaktywne, gdy urządzenie nie odezwało się dłużej niż żyje refresh token Home i przy ponownym
wydaniu dla tej samej rodziny. Usuwa je ``cofnij_oznaczone`` — od razu i co godzinę w procesie
roboczym, aż Nextcloud potwierdzi.
"""

from __future__ import annotations

import asyncio
import json
import logging
import secrets
import uuid
from dataclasses import dataclass
from datetime import timedelta
from typing import Any

import httpx
from sqlalchemy import and_, exists, func, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from nexus import cloud_accounts as chmura_konta
from nexus.config import Settings
from nexus.db import Database, utcnow
from nexus.models.accounts_home import KontoHome
from nexus.models.nexus_one import OidcHasloChmury

logger = logging.getLogger(__name__)

DOMYSLNA_CHMURA = "https://cloud.danaco-nexus.pl"
PRZEDROSTEK_NAZWY = "Nexus One"
#: Wpis bez identyfikatora tokenu młodszy niż ten czas to wydanie w toku — sprzątanie go pomija.
WYDANIE_W_TOKU = timedelta(minutes=5)
#: Urządzenie milczące dłużej niż żyje refresh token Home (30 dni) nie jest już zalogowane.
ZYCIE_BEZ_UZYCIA = timedelta(days=30)
PACZKA = 200

# Jedno wydanie naraz dla rodziny: równoległe wywołania kończą się jednym ważnym hasłem.
_blokady: dict[uuid.UUID, asyncio.Lock] = {}


class BrakKontaChmury(Exception):
    """Konto nie ma własnego konta Nextcloud, a plan go nie obejmuje (brak synchronizacji)."""


class BladHaslaChmury(Exception):
    """Nextcloud nie wydał, nie wypisał albo nie usunął hasła aplikacji."""


@dataclass(frozen=True)
class DostepChmury:
    webdav_url: str
    login: str
    haslo_aplikacji: str


def adres_webdav(settings: Settings, uid: str) -> str:
    serwer = (settings.chmura_public_url or DOMYSLNA_CHMURA).rstrip("/")
    return f"{serwer}/remote.php/dav/files/{uid}/"


def _occ(settings: Settings, occ: chmura_konta.Occ | None) -> chmura_konta.Occ:
    # Odczyt przy wywołaniu, nie przy imporcie: testy podmieniają ``chmura_konta.occ_uslugi``.
    return occ or chmura_konta.occ_uslugi(settings)


def _skrot_wyjscia(wyjscie: str) -> str:
    return wyjscie.strip()[-200:]


async def _id_tokenu(occ: chmura_konta.Occ, uid: str, nazwa: str) -> int | None:
    """Identyfikator tokenu Nextcloud o nazwie ``nazwa``; ``None``, gdy go nie ma (także bez konta)."""
    kod, wyjscie = await occ(["user:auth-tokens:list", "--output=json", "--no-warnings", uid], {})
    if kod != 0:
        if "not found" in wyjscie:
            return None
        raise BladHaslaChmury(f"occ user:auth-tokens:list {uid}: {_skrot_wyjscia(wyjscie)}")
    try:
        tokeny: list[dict[str, Any]] = json.loads(wyjscie[wyjscie.index("[") : wyjscie.rindex("]") + 1])
    except ValueError as blad:
        raise BladHaslaChmury(f"occ user:auth-tokens:list {uid}: nieczytelna odpowiedź") from blad
    pasujace = [int(token["id"]) for token in tokeny if token.get("name") == nazwa and "id" in token]
    return max(pasujace) if pasujace else None


def _haslo_z_wyjscia(wyjscie: str) -> str:
    """Hasło z wyjścia ``user:auth-tokens:add``: wiersz po ``app password:``."""
    wiersze = [wiersz.strip() for wiersz in wyjscie.splitlines()]
    try:
        haslo = next(w for w in wiersze[wiersze.index("app password:") + 1 :] if w)
    except (ValueError, StopIteration):
        return ""
    return haslo if haslo.isalnum() else ""


def _oznacz_martwe(teraz: Any) -> Any:
    """Warunek haseł urządzeń milczących ponad życie refresh tokenu i kont nieaktywnych w Home."""
    ostatnio = func.coalesce(OidcHasloChmury.widziane_at, OidcHasloChmury.utworzone_at)
    nieaktywne_konto = exists().where(KontoHome.sub == OidcHasloChmury.owner_id, KontoHome.aktywne.is_(False))
    return and_(
        OidcHasloChmury.cofniecie_at.is_(None), or_(ostatnio < teraz - ZYCIE_BEZ_UZYCIA, nieaktywne_konto)
    )


async def oznacz_rodzine(database: Database, rodzina_id: uuid.UUID) -> None:
    """Home odpowiedział, że rodzina tokenów nie żyje: hasła jej urządzenia idą do usunięcia."""
    async with database.session() as session:
        await session.execute(
            update(OidcHasloChmury)
            .where(OidcHasloChmury.rodzina_id == rodzina_id, OidcHasloChmury.cofniecie_at.is_(None))
            .values(cofniecie_at=utcnow())
        )


async def oznacz_konto(session: AsyncSession, owner: uuid.UUID) -> None:
    """Usunięcie danych konta: wszystkie hasła jego urządzeń idą do usunięcia (w transakcji usuwania)."""
    await session.execute(
        update(OidcHasloChmury)
        .where(OidcHasloChmury.owner_id == owner, OidcHasloChmury.cofniecie_at.is_(None))
        .values(cofniecie_at=utcnow())
    )


async def widziana_rodzina(database: Database, rodzina_id: uuid.UUID) -> None:
    async with database.session() as session:
        await session.execute(
            update(OidcHasloChmury)
            .where(OidcHasloChmury.rodzina_id == rodzina_id, OidcHasloChmury.cofniecie_at.is_(None))
            .values(widziane_at=utcnow())
        )


async def oznacz_wygasle(session: AsyncSession) -> int:
    """Oznacza do usunięcia hasła urządzeń milczących ponad życie logowania i kont nieaktywnych."""
    teraz = utcnow()
    wynik = await session.execute(
        update(OidcHasloChmury).where(_oznacz_martwe(teraz)).values(cofniecie_at=teraz)
    )
    return int(wynik.rowcount or 0)


async def wydaj(
    settings: Settings,
    database: Database,
    owner: uuid.UUID,
    rodzina_id: uuid.UUID,
    transport: httpx.AsyncBaseTransport | None = None,
    occ: chmura_konta.Occ | None = None,
) -> DostepChmury:
    """Nowe hasło aplikacji dla urządzenia (rodziny tokenów Home); poprzednie hasła rodziny tracą ważność.

    Konto bez własnego konta Nextcloud dostaje je, gdy plan obejmuje synchronizację
    (``konto_wedlug_planu``); w przeciwnym razie ``BrakKontaChmury``.
    """
    occ = _occ(settings, occ)
    konto = await chmura_konta.konto_wedlug_planu(settings, database, owner, transport)
    if konto is None:
        raise BrakKontaChmury
    async with _blokady.setdefault(rodzina_id, asyncio.Lock()):
        nazwa = f"{PRZEDROSTEK_NAZWY} ({secrets.token_hex(4)})"
        wpis = OidcHasloChmury(
            owner_id=owner,
            urzadzenie_id=rodzina_id,
            rodzina_id=rodzina_id,
            uid=konto.uid,
            nazwa=nazwa,
            widziane_at=utcnow(),
        )
        # Wpis powstaje przed tokenem: przerwane wydanie zostawia ślad, po którym sprzątanie
        # znajdzie token w Nextcloud po nazwie i go usunie.
        async with database.session() as session:
            session.add(wpis)
        kod, wyjscie, haslo, token_id = 1, "", "", None
        try:
            kod, wyjscie = await occ(
                ["user:auth-tokens:add", "--password-from-env", "--name", nazwa, konto.uid],
                {"OC_PASS": konto.haslo},
            )
            haslo = _haslo_z_wyjscia(wyjscie) if kod == 0 else ""
            token_id = await _id_tokenu(occ, konto.uid, nazwa) if haslo else None
        except (BladHaslaChmury, OSError) as blad:
            # Token mógł powstać — wpis oznaczony niżej usunie go sprzątanie po nazwie.
            logger.warning("Wydanie hasła aplikacji chmury konta %s: %s", owner, blad)
            kod, wyjscie = 1, str(blad)
        async with database.session() as session:
            biezacy = await session.get(OidcHasloChmury, wpis.id)
            assert biezacy is not None
            if not haslo or token_id is None:
                biezacy.cofniecie_at = utcnow()
            else:
                biezacy.token_id = token_id
                await session.execute(
                    update(OidcHasloChmury)
                    .where(
                        OidcHasloChmury.rodzina_id == rodzina_id,
                        OidcHasloChmury.id != wpis.id,
                        OidcHasloChmury.utworzone_at < biezacy.utworzone_at,
                        OidcHasloChmury.cofniecie_at.is_(None),
                    )
                    .values(cofniecie_at=utcnow())
                )
    if kod != 0:
        raise BladHaslaChmury(f"occ user:auth-tokens:add {konto.uid}: {_skrot_wyjscia(wyjscie)}")
    if not haslo or token_id is None:
        # Wyjście udanego polecenia zawiera hasło — do dziennika trafia tylko opis.
        raise BladHaslaChmury(f"occ user:auth-tokens:add {konto.uid}: brak hasła albo tokenu na liście")
    logger.info("Wydano hasło aplikacji chmury urządzeniu %s konta %s", rodzina_id, owner)
    await cofnij_bez_bledu(settings, database, owner, occ)
    return DostepChmury(adres_webdav(settings, konto.uid), konto.uid, haslo)


async def cofnij_oznaczone(
    settings: Settings,
    database: Database,
    owner: uuid.UUID | None = None,
    occ: chmura_konta.Occ | None = None,
) -> dict[str, int]:
    """Usuwa w Nextcloud hasła oznaczone do usunięcia (konta ``owner`` albo wszystkie)."""
    occ = _occ(settings, occ)
    teraz = utcnow()
    async with database.session() as session:
        await oznacz_wygasle(session)
        zapytanie = select(OidcHasloChmury).where(
            OidcHasloChmury.cofniecie_at.is_not(None),
            or_(OidcHasloChmury.token_id.is_not(None), OidcHasloChmury.utworzone_at < teraz - WYDANIE_W_TOKU),
        )
        if owner is not None:
            zapytanie = zapytanie.where(OidcHasloChmury.owner_id == owner)
        wpisy = list(
            (await session.scalars(zapytanie.order_by(OidcHasloChmury.cofniecie_at).limit(PACZKA))).all()
        )
    wynik = {"usuniete": 0, "bledy": 0}
    for wpis in wpisy:
        try:
            token_id = wpis.token_id or await _id_tokenu(occ, wpis.uid, wpis.nazwa)
            if token_id is not None:
                kod, wyjscie = await occ(["user:auth-tokens:delete", wpis.uid, str(token_id)], {})
                if kod != 0:
                    raise BladHaslaChmury(
                        f"occ user:auth-tokens:delete {wpis.uid}: {_skrot_wyjscia(wyjscie)}"
                    )
        except (BladHaslaChmury, OSError) as blad:
            wynik["bledy"] += 1
            async with database.session() as session:
                biezacy = await session.get(OidcHasloChmury, wpis.id)
                if biezacy is not None:
                    biezacy.proby += 1
                    biezacy.ostatni_blad = str(blad)[:300]
            continue
        async with database.session() as session:
            biezacy = await session.get(OidcHasloChmury, wpis.id)
            if biezacy is not None:
                await session.delete(biezacy)
        wynik["usuniete"] += 1
    if wynik["bledy"]:
        logger.warning("Hasła aplikacji chmury Nexus One: %s", wynik)
    return wynik


async def cofnij_bez_bledu(
    settings: Settings,
    database: Database,
    owner: uuid.UUID | None = None,
    occ: chmura_konta.Occ | None = None,
) -> None:
    """``cofnij_oznaczone`` po zdarzeniu konta: błąd zostaje dla cogodzinnego ponowienia."""
    try:
        await cofnij_oznaczone(settings, database, owner, occ)
    except Exception:  # noqa: BLE001 - usunięcie haseł ponawia proces roboczy
        logger.warning("Nie udało się od razu usunąć haseł aplikacji chmury konta %s", owner, exc_info=True)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
