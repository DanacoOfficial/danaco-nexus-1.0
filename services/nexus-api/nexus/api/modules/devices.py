# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/devices.py
# Responsibility:   Implements devices.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Klucze urządzeń: aplikacja Android, Nexus Desktop, rozszerzenie przeglądarki.

Klucz tworzy zalogowany użytkownik (sesja przeglądarki); jest pokazywany tylko raz.
Urządzenie wysyła go w nagłówku ``Authorization: Bearer nxd_…``.

Okno aplikacji Android i Nexus Desktop zakłada klucz dla siebie z własnej sesji (ciasteczko
jak w przeglądarce). Klucz zapamiętuje tę sesję, a cofnięcie klucza ją kończy: zgubiony
telefon traci wtedy i klucz, i zalogowane okno, więc nie założy sobie nowego klucza.

Aplikacje Nexus One logują się kontem Nexus Home i są na liście urządzeń konta w Home — tam też
się je wylogowuje.
"""

from __future__ import annotations

import secrets
import uuid
from datetime import timedelta
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import delete, exists, select

from nexus import audit as audyt
from nexus.api import scopes as zakresy
from nexus.api.auth import (
    DEVICE_TOKEN_PREFIX,
    audytuj,
    client_ip,
    klucz_wygasl,
    require_session,
    token_hash,
    token_sesji,
    wlasciciel,
)
from nexus.db import Conversation, Database, DeviceToken, UserSession, utcnow
from nexus.models.nexus_one import OidcHasloChmury

router = APIRouter(prefix="/api/urzadzenia", tags=["urzadzenia"], dependencies=[Depends(require_session)])


class NewDevice(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    kind: Literal["android", "desktop", "rozszerzenie", "inne"] = "inne"
    # Formularz w module Sprzęt wydaje klucz dla innego urządzenia (rozszerzenie, klucz
    # wklejany w Nexus Desktop) — sesji przeglądarki, która go wydała, nie wiążemy, bo jego
    # cofnięcie wylogowałoby tę przeglądarkę. Okno aplikacji pola nie wysyła.
    dla_innego_urzadzenia: bool = False
    # Ważność w dniach; pominięta — wartość instalacji (``DANACO_NEXUS_1_KEY_DEVICES_VALIDITY_DAYS``).
    waznosc_dni: int | None = Field(default=None, ge=1, le=730)


def _require_browser_login(request: Request) -> None:
    # Nowe klucze wydaje wyłącznie zalogowana przeglądarka – nie inne urządzenie.
    if not token_sesji(request) or getattr(request.state, "device", None):
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Klucze urządzeń zarządza się z zalogowanej przeglądarki."
        )


def _payload(record: DeviceToken, zywe_sesje: set[str] | None = None) -> dict[str, Any]:
    return {
        "id": str(record.id),
        "name": record.name,
        "kind": record.kind,
        "created_at": record.created_at.isoformat(),
        "last_used_at": record.last_used_at.isoformat() if record.last_used_at else None,
        "expires_at": record.expires_at.isoformat() if record.expires_at else None,
        "expired": klucz_wygasl(record),
        "scope": sorted(zakresy.odczytaj(record.scope, record.kind)),
        "revoked": record.revoked,
        # Czy cofnięcie klucza wyloguje też okno aplikacji, które go założyło. Tylko wtedy,
        # gdy ta sesja jeszcze trwa: okno zalogowane ponownie po wygaśnięciu sesji (30 dni)
        # zatrzymuje stary klucz, a jego nowej sesji klucz nie zna — obietnica byłaby pusta.
        "wylogowuje_okno": record.sesja_hash is not None
        and (zywe_sesje is None or record.sesja_hash in zywe_sesje),
    }


@router.get("")
async def list_devices(
    request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> list[dict[str, Any]]:
    """Klucze urządzeń konta (bez samych kluczy)."""
    database: Database = request.app.state.database
    async with database.session() as session:
        rows = (
            await session.scalars(
                select(DeviceToken)
                .where(DeviceToken.owner_id == owner)
                .order_by(DeviceToken.created_at.desc())
            )
        ).all()
        zywe = set(
            (
                await session.scalars(
                    select(UserSession.token_hash).where(
                        UserSession.owner_id == owner, UserSession.expires_at > utcnow()
                    )
                )
            ).all()
        )
    return [_payload(row, zywe) for row in rows]


@router.get("/nexus-one")
async def nexus_one_polaczony(request: Request, owner: uuid.UUID = Depends(wlasciciel)) -> dict[str, bool]:
    """Czy konto ma przeglądarkę Nexus One: aktywne hasło WebDAV jej urządzenia albo rozmowa z niej.

    Aplikacja pokazuje po tym odnośniki „Otwórz w Nexus One”, które bez przeglądarki prowadziłyby donikąd.
    """
    database: Database = request.app.state.database
    async with database.session() as session:
        z_haslem = select(
            exists().where(OidcHasloChmury.owner_id == owner, OidcHasloChmury.cofniecie_at.is_(None))
        )
        z_rozmowa = select(
            exists().where(
                Conversation.owner_id == owner, Conversation.meta["zrodlo"].as_string() == "nexus-one"
            )
        )
        polaczony = bool(await session.scalar(z_haslem)) or bool(await session.scalar(z_rozmowa))
    return {"polaczony": polaczony}


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_device(
    payload: NewDevice, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, Any]:
    """Tworzy klucz urządzenia konta; zwraca go jednorazowo w polu ``token``.

    Klucz urządzenia daje dostęp do rozmów i plików konta, więc musi mieć właściciela.
    Bez niego wpadałby domyślny administrator i telefon jednego użytkownika otwierałby
    cudzą przestrzeń.
    """
    _require_browser_login(request)
    token = DEVICE_TOKEN_PREFIX + secrets.token_urlsafe(32)
    sesja = None if payload.dla_innego_urzadzenia else token_hash(token_sesji(request))
    ustawienia = request.app.state.settings
    dni = payload.waznosc_dni if payload.waznosc_dni is not None else ustawienia.klucz_urzadzenia_waznosc_dni
    record = DeviceToken(
        token_hash=token_hash(token),
        owner_id=owner,
        name=payload.name.strip(),
        kind=payload.kind,
        sesja_hash=sesja,
        expires_at=utcnow() + timedelta(days=dni) if dni > 0 else None,
        scope=zakresy.zapisz(zakresy.zakresy_rodzaju(payload.kind)),
    )
    database: Database = request.app.state.database
    async with database.session() as session:
        session.add(record)
    await audytuj(
        request,
        audyt.KLUCZ_WYDANY,
        owner,
        str(record.id),
        szczegoly={"nazwa": record.name, "rodzaj": record.kind, "zakres": record.scope},
    )
    return {**_payload(record), "token": token}


@router.delete("/{device_id}")
async def revoke_device(
    device_id: uuid.UUID, request: Request, owner: uuid.UUID = Depends(wlasciciel)
) -> dict[str, bool]:
    """Cofa klucz urządzenia należący do konta i kończy sesję, z której go założono.

    Klucz bez zapamiętanej sesji (założony przed tą zmianą albo dla innego urządzenia)
    jest wyłącznie unieważniany, jak dotąd.
    """
    _require_browser_login(request)
    database: Database = request.app.state.database
    async with database.session() as session:
        record = await session.scalar(
            select(DeviceToken).where(DeviceToken.id == device_id, DeviceToken.owner_id == owner)
        )
        if record is not None:
            record.revoked = True
            if record.sesja_hash:
                await session.execute(
                    delete(UserSession).where(
                        UserSession.token_hash == record.sesja_hash, UserSession.owner_id == owner
                    )
                )
            session.add(
                audyt.wpis(
                    dzialanie=audyt.KLUCZ_COFNIETY,
                    podmiot_rodzaj=getattr(request.state, "podmiot", ("sesja", ""))[0],
                    podmiot_id=getattr(request.state, "podmiot", ("sesja", ""))[1],
                    owner_id=owner,
                    przedmiot=str(record.id),
                    adres=client_ip(request),
                    szczegoly={"nazwa": record.name, "rodzaj": record.kind},
                )
            )
            return {"ok": True}
    raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono urządzenia.")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
