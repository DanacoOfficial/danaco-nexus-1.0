"""Znane urządzenia logowania i wiadomość o logowaniu z nowego urządzenia.

Nowe urządzenie to brak wpisu z tą samą rodziną przeglądarki, systemem i siecią /24 w ostatnich
90 dniach. Sesje (``sessions``, ``portal_sessions``) się do tego nie nadają: znikają przy
wylogowaniu, zmianie hasła i po tygodniu bezczynności, więc każdy powrót wyglądałby na nowe
urządzenie. Pierwsze logowanie — konto bez żadnego znanego urządzenia — wiadomości nie wywołuje;
rejestracja zapisuje urządzenie od razu.
"""

from __future__ import annotations

import hashlib
import logging
import uuid

from fastapi import Request
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError

from nexus.api.auth import GOSC_DOMENA, client_ip
from nexus.db import Database, utcnow
from nexus.models.korespondencja import ZNANE_URZADZENIE, UrzadzenieLogowania
from nexus.models.portal import PortalUser
from nexus.portal import formaty_poczty as formaty
from nexus.portal import kolejka_poczty

logger = logging.getLogger("nexus.portal.logowania")


def odcisk(konto: uuid.UUID, user_agent: str, adres_ip: str) -> str:
    """Skrót rodziny przeglądarki, systemu i sieci — bez adresu IP i pełnego User-Agent w bazie."""
    znaki = "|".join(
        (
            str(konto),
            formaty.rodzina_przegladarki(user_agent),
            formaty.system_operacyjny(user_agent),
            formaty.siec(adres_ip),
        )
    )
    return hashlib.sha256(znaki.encode("utf-8")).hexdigest()


async def zapamietaj(database: Database, konto: uuid.UUID, user_agent: str, adres_ip: str) -> bool:
    """Zapisuje urządzenie; ``True``, gdy jest nowe na koncie, które ma już znane urządzenia."""
    teraz = utcnow()
    znak = odcisk(konto, user_agent, adres_ip)
    try:
        async with database.session() as session:
            await session.execute(
                delete(UrzadzenieLogowania).where(
                    UrzadzenieLogowania.owner_id == konto,
                    UrzadzenieLogowania.ostatnie_at < teraz - ZNANE_URZADZENIE,
                )
            )
            rekord = await session.scalar(
                select(UrzadzenieLogowania).where(
                    UrzadzenieLogowania.owner_id == konto, UrzadzenieLogowania.odcisk == znak
                )
            )
            if rekord is not None:
                rekord.ostatnie_at = teraz
                return False
            znane = await session.scalar(
                select(func.count())
                .select_from(UrzadzenieLogowania)
                .where(UrzadzenieLogowania.owner_id == konto)
            )
            session.add(
                UrzadzenieLogowania(owner_id=konto, odcisk=znak, pierwsze_at=teraz, ostatnie_at=teraz)
            )
    except IntegrityError:
        # Dwa logowania z tego samego nowego urządzenia naraz: wiadomość wysyła pierwsze.
        return False
    return bool(znane)


async def po_logowaniu(database: Database, konto: uuid.UUID, request: Request) -> None:
    """Zapisuje urządzenie udanego logowania; z nowego urządzenia kolejkuje wiadomość do konta.

    Błąd nie przerywa logowania — człowiek przy ekranie ma wejść, a wiadomość jest dodatkiem.
    """
    try:
        user_agent = request.headers.get("user-agent", "")
        adres_ip = client_ip(request)
        if not await zapamietaj(database, konto, user_agent, adres_ip):
            return
        async with database.session() as session:
            uzytkownik = await session.get(PortalUser, konto)
        if uzytkownik is None or uzytkownik.email.endswith(f"@{GOSC_DOMENA}"):
            return
        teraz = utcnow()
        zmienne = {
            "email": uzytkownik.email,
            "imie": formaty.imie(uzytkownik.name),
            "urzadzenie": formaty.urzadzenie(user_agent),
            "czas": formaty.data_czas(teraz),
            "adres_ip": adres_ip,
        }
        klucz = f"nowe-logowanie:{konto}:{odcisk(konto, user_agent, adres_ip)}:{teraz.date().isoformat()}"
        await kolejka_poczty.zakolejkuj(database, "nowe-logowanie", uzytkownik.email, zmienne, klucz, konto)
    except Exception:  # noqa: BLE001 - logowanie musi się udać także bez wiadomości
        logger.exception("Nie udało się ocenić urządzenia logowania konta %s.", konto)


async def po_rejestracji(database: Database, konto: uuid.UUID, request: Request) -> None:
    """Urządzenie, z którego założono konto, jest od razu znane — kolejne logowanie z niego to nie alarm."""
    try:
        await zapamietaj(database, konto, request.headers.get("user-agent", ""), client_ip(request))
    except Exception:  # noqa: BLE001 - rejestracja musi się udać także bez wpisu urządzenia
        logger.exception("Nie udało się zapisać urządzenia rejestracji konta %s.", konto)
