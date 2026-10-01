"""Hasła aplikacji Nextcloud dla urządzeń Nexus One (WebDAV w przeglądarce).

Hasło wydaje ``occ user:auth-tokens:add`` na własnym koncie Nextcloud klienta
(``nexus/chmura_konta.py``); w bazie jest tylko identyfikator tokenu w Nextcloud i jego unikalna
nazwa. Hasło żyje tak długo jak urządzenie na liście urządzeń konta: unieważnienie rodziny
(wylogowanie, cofnięcie urządzenia, zmiana hasła, blokada konta, ponowne logowanie instalacji),
usunięcie konta, wygaśnięcie logowania i ponowne wydanie dla tego samego urządzenia oznaczają je
do usunięcia (``cofniecie_at``). Usuwa je ``cofnij_oznaczone`` — od razu po tych zdarzeniach
i co godzinę w procesie roboczym, aż Nextcloud potwierdzi.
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
from sqlalchemy import and_, exists, not_, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from nexus import chmura_konta
from nexus.config import Settings
from nexus.db import Database, utcnow
from nexus.models.oidc import OidcHasloChmury, OidcRefresh, OidcRodzina, OidcUrzadzenie
from nexus.models.portal import PortalUser

logger = logging.getLogger(__name__)

DOMYSLNA_CHMURA = "https://cloud.danaco-nexus.pl"
PRZEDROSTEK_NAZWY = "Nexus One"
#: Wpis bez identyfikatora tokenu młodszy niż ten czas to wydanie w toku — sprzątanie go pomija.
WYDANIE_W_TOKU = timedelta(minutes=5)
#: Rodzina bez żywego refresh tokenu liczy się jako zalogowana tyle, ile żyje jej access token.
ZYCIE_BEZ_REFRESH = timedelta(minutes=15)
PACZKA = 200

# Jedno wydanie naraz dla urządzenia: równoległe wywołania kończą się jednym ważnym hasłem.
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
    """Warunek haseł, których urządzenie zniknęło z listy urządzeń konta (jak ``urzadzenia_konta``)."""
    zywy_refresh = exists().where(
        OidcRefresh.rodzina_id == OidcRodzina.id,
        OidcRefresh.uzyty_at.is_(None),
        OidcRefresh.wygasa_at > teraz,
    )
    zywa_rodzina = exists().where(
        OidcRodzina.id == OidcHasloChmury.rodzina_id,
        OidcRodzina.uniewazniona_at.is_(None),
        or_(zywy_refresh, OidcRodzina.utworzona_at > teraz - ZYCIE_BEZ_REFRESH),
    )
    zywe_urzadzenie = exists().where(
        OidcUrzadzenie.id == OidcHasloChmury.urzadzenie_id, OidcUrzadzenie.cofniete_at.is_(None)
    )
    # Zablokowane konto traci chmurę urządzeń od razu, jak access tokeny (``konto_aktywne``).
    aktywne_konto = exists().where(PortalUser.id == OidcHasloChmury.owner_id, PortalUser.active.is_(True))
    return and_(
        OidcHasloChmury.cofniecie_at.is_(None), not_(and_(zywa_rodzina, zywe_urzadzenie, aktywne_konto))
    )


async def oznacz_wygasle(session: AsyncSession) -> int:
    """Oznacza do usunięcia hasła urządzeń wylogowanych, cofniętych, wygasłych i kont zablokowanych."""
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
    """Nowe hasło aplikacji dla urządzenia rodziny; poprzednie hasła tego urządzenia tracą ważność.

    Konto bez własnego konta Nextcloud dostaje je, gdy plan obejmuje synchronizację
    (``konto_wedlug_planu``); w przeciwnym razie ``BrakKontaChmury``.
    """
    occ = _occ(settings, occ)
    async with database.session() as session:
        rodzina = await session.get(OidcRodzina, rodzina_id)
        urzadzenie = await session.get(OidcUrzadzenie, rodzina.urzadzenie_id) if rodzina else None
    if rodzina is None or urzadzenie is None or rodzina.owner_id != owner:
        raise BladHaslaChmury("Logowanie urządzenia nie istnieje.")
    konto = await chmura_konta.konto_wedlug_planu(settings, database, owner, transport)
    if konto is None:
        raise BrakKontaChmury
    async with _blokady.setdefault(urzadzenie.id, asyncio.Lock()):
        nazwa = f"{PRZEDROSTEK_NAZWY} – {urzadzenie.nazwa[:60]} ({secrets.token_hex(4)})"
        wpis = OidcHasloChmury(
            owner_id=owner, urzadzenie_id=urzadzenie.id, rodzina_id=rodzina.id, uid=konto.uid, nazwa=nazwa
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
                        OidcHasloChmury.urzadzenie_id == urzadzenie.id,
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
    logger.info("Wydano hasło aplikacji chmury urządzeniu %s konta %s", urzadzenie.id, owner)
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
