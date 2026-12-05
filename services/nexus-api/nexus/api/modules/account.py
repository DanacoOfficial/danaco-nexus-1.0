# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/account.py
# Responsibility:   Implements account.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Konto i preferencje: to, co użytkownik ustawia o sobie i o pracy Nexusa.

Moduł Ustawienia w aplikacji miał do tej pory trzy kafelki motywu i listę głosów —
wszystko inne albo nie istniało, albo siedziało w ``localStorage`` jednej przeglądarki.
Tu są ustawienia, które należą do konta i jadą za nim na każde urządzenie: preferencje pracy,
sesje zalogowanych przeglądarek i eksport danych. Profil, hasło, plan i płatności zmienia się
w panelu konta Nexus Home (``/api/auth/home/account``).

Preferencje są dokumentem JSON w ``ustawienia_konta`` z wykazem dozwolonych kluczy
(``POLA``). Klucz spoza wykazu jest odrzucany, a nie zapisywany po cichu: dokument ma
zostać zbiorem ustawień, a nie workiem, do którego dowolny klient wrzuca, co chce.
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import delete, select

from nexus.api.auth import require_session, token_hash, token_sesji
from nexus.db import ADMIN_OWNER, Conversation, Database, UserSession, utcnow
from nexus.home import accounts as konta
from nexus.home import assistant as asystent
from nexus.models.settings import UstawieniaKonta

router = APIRouter(prefix="/api/account", tags=["konto"], dependencies=[Depends(require_session)])

# Dozwolone preferencje: nazwa → (typ, wartość domyślna, dopuszczalne wartości dla tekstu).
# Wykaz jest jednocześnie dokumentacją tego, co interfejs może ustawić.
POLA: dict[str, tuple[type, Any, tuple[str, ...]]] = {
    # Wygląd okna.
    "motyw": (str, "dark", ("system", "dark", "light")),
    "ograniczony_ruch": (bool, False, ()),
    # Rozmowa: czym wysyła się wiadomość i od czego zaczyna się praca po zalogowaniu.
    "wysylka": (str, "enter", ("enter", "ctrl-enter")),
    "modul_startowy": (str, "chat", ()),
    # Głos, którym Nexus czyta odpowiedzi (ten sam, którego używa okno rozmowy głosowej).
    "glos": (str, "", ()),
}

DOMYSLNE: dict[str, Any] = {nazwa: wartosc for nazwa, (_, wartosc, _) in POLA.items()}


def _baza(request: Request) -> Database:
    return request.app.state.database


def _oczysc(dane: dict[str, Any]) -> dict[str, Any]:
    """Zostawia wyłącznie znane klucze o właściwym typie; resztę odrzuca."""
    wynik: dict[str, Any] = {}
    for nazwa, wartosc in dane.items():
        pole = POLA.get(nazwa)
        if pole is None:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, f"Nieznane ustawienie: {nazwa}.")
        typ, _, dozwolone = pole
        if typ is bool:
            if not isinstance(wartosc, bool):
                raise HTTPException(
                    status.HTTP_422_UNPROCESSABLE_ENTITY, f"Ustawienie {nazwa} ma być tak/nie."
                )
            wynik[nazwa] = wartosc
            continue
        if not isinstance(wartosc, str) or len(wartosc) > 60:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY, f"Ustawienie {nazwa} ma być krótkim tekstem."
            )
        if dozwolone and wartosc not in dozwolone:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                f"Ustawienie {nazwa} przyjmuje: {', '.join(dozwolone)}.",
            )
        wynik[nazwa] = wartosc
    return wynik


@router.get("")
async def profil(request: Request, sesja: UserSession = Depends(require_session)) -> dict[str, Any]:
    """Kto jest zalogowany: nazwa, adres i plan według Nexus Home; zmiany — w panelu konta Home."""
    settings = request.app.state.settings
    sub = konta.konto_home(settings, sesja.owner_id)
    wpis = await konta.pobierz(_baza(request), sub) if sub is not None else None
    administrator = sesja.owner_id == ADMIN_OWNER
    dostep = await asystent.dostep(settings, _baza(request), sesja.owner_id)
    return {
        "nazwa": (wpis.nazwa or wpis.email) if wpis is not None else "Administrator",
        "email": wpis.email if wpis is not None else "",
        "plan": "administrator" if administrator else (wpis.plan if wpis is not None else ""),
        "asystent": dostep.asystent,
        "plany": asystent.adres_planow(settings),
        "wlasne_konto": not administrator,
        "panel_konta": "/api/auth/home/account",
    }


@router.get("/preferences")
async def preferencje(request: Request, sesja: UserSession = Depends(require_session)) -> dict[str, Any]:
    """Preferencje konta; brakujące pola wracają z wartościami domyślnymi."""
    async with _baza(request).session() as session:
        record = await session.get(UstawieniaKonta, sesja.owner_id)
        zapisane = dict(record.dane) if record and isinstance(record.dane, dict) else {}
    return {**DOMYSLNE, **{k: v for k, v in zapisane.items() if k in POLA}}


@router.put("/preferences")
async def zapisz_preferencje(
    payload: dict[str, Any], request: Request, sesja: UserSession = Depends(require_session)
) -> dict[str, Any]:
    """Zapisuje przesłane preferencje (scalenie, nie podmiana całości)."""
    zmiany = _oczysc(payload)
    async with _baza(request).session() as session:
        record = await session.get(UstawieniaKonta, sesja.owner_id)
        if record is None:
            record = UstawieniaKonta(owner_id=sesja.owner_id, dane=zmiany)
            session.add(record)
        else:
            record.dane = {**(record.dane if isinstance(record.dane, dict) else {}), **zmiany}
            record.updated_at = utcnow()
    return await preferencje(request, sesja)


@router.get("/sessions")
async def sesje(request: Request, sesja: UserSession = Depends(require_session)) -> list[dict[str, Any]]:
    """Zalogowane przeglądarki tego konta — od ostatnio widzianej."""
    biezacy = token_sesji(request)
    skrot = token_hash(biezacy) if biezacy else ""
    async with _baza(request).session() as session:
        wpisy = (
            await session.scalars(
                select(UserSession)
                .where(UserSession.owner_id == sesja.owner_id)
                .order_by(UserSession.last_seen_at.desc())
                .limit(50)
            )
        ).all()
        return [
            {
                "biezaca": wpis.token_hash == skrot,
                "utworzona": wpis.created_at.isoformat(),
                "ostatnio": wpis.last_seen_at.isoformat(),
                "wygasa": wpis.expires_at.isoformat(),
                "adres_ip": wpis.ip_address,
                "przegladarka": wpis.user_agent[:200],
            }
            for wpis in wpisy
        ]


@router.post("/sessions/end-others")
async def zakoncz_pozostale(
    request: Request, sesja: UserSession = Depends(require_session)
) -> dict[str, int]:
    """Wylogowuje wszystkie pozostałe przeglądarki tego konta; bieżąca zostaje."""
    biezacy = token_sesji(request)
    skrot = token_hash(biezacy) if biezacy else ""
    async with _baza(request).session() as session:
        wynik = await session.execute(
            delete(UserSession).where(
                UserSession.owner_id == sesja.owner_id, UserSession.token_hash != skrot
            )
        )
    return {"zakonczone": int(wynik.rowcount or 0)}


@router.get("/export")
async def eksport(request: Request, sesja: UserSession = Depends(require_session)) -> dict[str, Any]:
    """Dane konta w jednym dokumencie JSON (RODO, art. 20 — prawo do przenoszenia).

    Eksport obejmuje profil, preferencje i spis rozmów (bez rozmów incognito). Treść plików
    i rozmów pobiera się osobno — jeden dokument z całą pracą użytkownika potrafiłby mieć gigabajty.
    """
    dane = await profil(request, sesja)
    ustawienia = await preferencje(request, sesja)
    async with _baza(request).session() as session:
        rozmowy = (
            await session.scalars(
                select(Conversation)
                .where(Conversation.owner_id == sesja.owner_id, Conversation.incognito.is_(False))
                .order_by(Conversation.created_at.desc())
                .limit(2000)
            )
        ).all()
    return {
        "wygenerowano": utcnow().isoformat(),
        "profil": dane,
        "preferencje": ustawienia,
        "rozmowy": [
            {
                "id": str(rozmowa.id),
                "tytul": rozmowa.title,
                "utworzona": rozmowa.created_at.isoformat(),
            }
            for rozmowa in rozmowy
        ],
    }

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
