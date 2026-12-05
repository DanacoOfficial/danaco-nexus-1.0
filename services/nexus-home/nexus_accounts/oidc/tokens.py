# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/oidc/tokens.py
# Responsibility:   Implements tokens.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Tokeny JWT ES256 dostawcy OIDC i zależność FastAPI weryfikująca access token.

Access token (``typ: at+jwt``, RFC 9068) żyje 15 minut i niesie ``sid`` — rodzinę refresh
tokenów. Serwer Sync weryfikuje go samym JWKS; API Nexusa sprawdza dodatkowo, czy rodzina
nie została unieważniona, więc cofnięcie urządzenia działa tu od razu.
"""

from __future__ import annotations

import secrets
import uuid
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any

import jwt
from fastapi import HTTPException, Request, status

from nexus_accounts.oidc.clients import AUD_API, ZASOBY
from nexus_accounts.oidc.keys import ALGORYTM, magazyn
from nexus_accounts.oidc.service import konto_aktywne
from nexus_home.config import Settings
from nexus_home.db import Database, utcnow
from nexus_home.models.oidc import OidcRodzina

#: Poziomy uwierzytelnienia (``acr``) w wartościach profili REFEDS: jeden składnik i wiele składników.
ACR_JEDEN_SKLADNIK = "https://refeds.org/profile/sfa"
ACR_WIELE_SKLADNIKOW = "https://refeds.org/profile/mfa"


def acr_z_amr(amr: str) -> str:
    """Poziom uwierzytelnienia wynikający ze sposobów w ``amr``: ``mfa`` oznacza co najmniej dwa składniki."""
    return ACR_WIELE_SKLADNIKOW if "mfa" in amr.split() else ACR_JEDEN_SKLADNIK


TTL_DOSTEPU = timedelta(minutes=15)
TTL_ID = timedelta(minutes=15)
TYP_DOSTEPU = "at+jwt"
TYP_ID = "JWT"
TYP_WYLOGOWANIA = "logout+jwt"
ZDARZENIE_WYLOGOWANIA = "http://schemas.openid.net/event/backchannel-logout"


class BladTokenu(Exception):
    """Token nieprawidłowy, wygasły, z obcym kluczem albo innego rodzaju."""


def wystawca(settings: Settings) -> str:
    """Wystawca tokenów etapu; pusty, gdy dostawca nie jest skonfigurowany."""
    return (settings.oidc_wystawca or settings.public_url).rstrip("/")


def _podpisz(settings: Settings, dane: dict[str, Any], typ: str) -> str:
    klucz = magazyn(settings.oidc_klucze_dir).aktywny()
    return jwt.encode(dane, klucz.prywatny, algorithm=ALGORYTM, headers={"kid": klucz.kid, "typ": typ})


def _czas(chwila: datetime) -> int:
    return int(chwila.timestamp())


def token_dostepu(
    settings: Settings,
    owner: uuid.UUID,
    klient: str,
    zakresy: list[str],
    rodzina: uuid.UUID,
    odbiorcy: list[str],
) -> str:
    teraz = utcnow()
    return _podpisz(
        settings,
        {
            "iss": wystawca(settings),
            "sub": str(owner),
            "aud": odbiorcy[0] if len(odbiorcy) == 1 else odbiorcy,
            "client_id": klient,
            "scope": " ".join(zakresy),
            "sid": str(rodzina),
            "jti": secrets.token_urlsafe(16),
            "iat": _czas(teraz),
            "exp": _czas(teraz + TTL_DOSTEPU),
        },
        TYP_DOSTEPU,
    )


def id_token(
    settings: Settings,
    klient: str,
    roszczenia: dict[str, Any],
    rodzina: uuid.UUID,
    auth_time: datetime,
    nonce: str = "",
    amr: str = "pwd",
) -> str:
    teraz = utcnow()
    dane = {
        **roszczenia,
        "iss": wystawca(settings),
        "aud": klient,
        "azp": klient,
        "sid": str(rodzina),
        "auth_time": _czas(auth_time),
        "amr": amr.split(),
        "acr": acr_z_amr(amr),
        "iat": _czas(teraz),
        "exp": _czas(teraz + TTL_ID),
    }
    if nonce:
        dane["nonce"] = nonce
    return _podpisz(settings, dane, TYP_ID)


def token_wylogowania(
    settings: Settings,
    *,
    klient: str,
    konto: uuid.UUID,
    sesja: uuid.UUID | None,
    wydano: datetime,
    jti: str,
    wazny_do: datetime,
) -> str:
    """Token wylogowania zaplecza (OpenID Connect Back-Channel Logout 1.0 §2.4) dla jednego klienta.

    Bez ``nonce``. Z ``sesja`` kończy jedną sesję (``sid``), bez niej — wszystkie sesje konta u klienta.
    """
    dane: dict[str, Any] = {
        "iss": wystawca(settings),
        "sub": str(konto),
        "aud": klient,
        "iat": _czas(wydano),
        "exp": _czas(wazny_do),
        "jti": jti,
        "events": {ZDARZENIE_WYLOGOWANIA: {}},
    }
    if sesja is not None:
        dane["sid"] = str(sesja)
    return _podpisz(settings, dane, TYP_WYLOGOWANIA)


def zweryfikuj(
    settings: Settings,
    token: str,
    typ: str,
    odbiorca: str | None = None,
    sprawdz_wygasniecie: bool = True,
) -> dict[str, Any]:
    """Treść tokenu po sprawdzeniu podpisu, ``kid``, ``typ``, wystawcy i (gdy podany) odbiorcy."""
    try:
        naglowek = jwt.get_unverified_header(token)
        if naglowek.get("alg") != ALGORYTM or naglowek.get("typ") != typ:
            raise BladTokenu("Nieobsługiwany rodzaj tokenu.")
        klucz = magazyn(settings.oidc_klucze_dir).publiczny(str(naglowek.get("kid", "")))
        if klucz is None:
            raise BladTokenu("Nieznany klucz podpisu.")
        return jwt.decode(
            token,
            klucz,
            algorithms=[ALGORYTM],
            issuer=wystawca(settings),
            audience=odbiorca,
            options={
                "verify_aud": odbiorca is not None,
                "verify_exp": sprawdz_wygasniecie,
                "require": ["iss", "sub", "aud", "exp", "iat"],
            },
        )
    except jwt.PyJWTError as blad:
        raise BladTokenu(str(blad)) from blad


@dataclass(frozen=True)
class TokenDostepu:
    """Zweryfikowany access token: konto, klient, zakresy i rodzina (urządzenie)."""

    owner_id: uuid.UUID
    klient: str
    zakresy: frozenset[str]
    rodzina_id: uuid.UUID
    odbiorcy: frozenset[str]


def token_z_naglowka(request: Request) -> str | None:
    """Token JWT z ``Authorization: Bearer`` (klucze urządzeń ``nxd_…`` nie są JWT)."""
    naglowek = request.headers.get("authorization", "")
    if not naglowek.lower().startswith("bearer "):
        return None
    token = naglowek[7:].strip()
    return token if token.startswith("eyJ") else None


def _odmowa(kod: int, blad: str, opis: str, zakres: str = "") -> HTTPException:
    # Nagłówek HTTP przyjmuje tylko Latin-1 — polski opis idzie w treści odpowiedzi.
    wyzwanie = f'Bearer error="{blad}"'
    if zakres:
        wyzwanie += f', scope="{zakres}"'
    return HTTPException(kod, opis, headers={"WWW-Authenticate": wyzwanie})


async def rodzina_aktywna(database: Database, rodzina: uuid.UUID) -> bool:
    """Rodzina nie jest unieważniona, a jej konto jest aktywne (blokada działa od razu)."""
    async with database.session() as session:
        wpis = await session.get(OidcRodzina, rodzina)
        return (
            wpis is not None and wpis.uniewazniona_at is None and await konto_aktywne(session, wpis.owner_id)
        )


async def sprawdz_token_dostepu(
    request: Request, zakres: str | None, odbiorca: str | None = AUD_API
) -> TokenDostepu:
    """Weryfikuje access token z żądania; ``odbiorca=None`` przyjmuje każdego odbiorcę Nexusa."""
    settings: Settings = request.app.state.settings
    token = token_z_naglowka(request)
    if token is None or not wystawca(settings):
        raise _odmowa(status.HTTP_401_UNAUTHORIZED, "invalid_token", "Wymagany token dostępu.")
    try:
        dane = zweryfikuj(settings, token, TYP_DOSTEPU, odbiorca)
        rodzina = uuid.UUID(str(dane["sid"]))
        owner = uuid.UUID(str(dane["sub"]))
    except (BladTokenu, KeyError, ValueError):
        raise _odmowa(
            status.HTTP_401_UNAUTHORIZED, "invalid_token", "Token nieprawidłowy lub wygasły."
        ) from None
    odbiorcy = dane["aud"] if isinstance(dane["aud"], list) else [dane["aud"]]
    if odbiorca is None and not set(odbiorcy) & set(ZASOBY):
        raise _odmowa(status.HTTP_401_UNAUTHORIZED, "invalid_token", "Token dla innego odbiorcy.")
    zakresy = frozenset(str(dane.get("scope", "")).split())
    if zakres is not None and zakres not in zakresy:
        raise _odmowa(status.HTTP_403_FORBIDDEN, "insufficient_scope", "Brak wymaganego zakresu.", zakres)
    if not await rodzina_aktywna(request.app.state.database, rodzina):
        raise _odmowa(
            status.HTTP_401_UNAUTHORIZED,
            "invalid_token",
            "Urządzenie zostało wylogowane albo konto jest nieaktywne.",
        )
    wynik = TokenDostepu(owner, str(dane.get("client_id", "")), zakresy, rodzina, frozenset(odbiorcy))
    request.state.token_oidc = wynik
    return wynik


def wymagaj_tokenu(zakres: str, odbiorca: str = AUD_API) -> Callable[[Request], Awaitable[TokenDostepu]]:
    """Zależność FastAPI: ważny access token OIDC z zakresem ``zakres`` dla odbiorcy ``odbiorca``.

    Przykład: ``token: TokenDostepu = Depends(wymagaj_tokenu("nexus.assistant"))``.
    """

    async def zaleznosc(request: Request) -> TokenDostepu:
        return await sprawdz_token_dostepu(request, zakres, odbiorca)

    return zaleznosc

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
