# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/home/tokens.py
# Responsibility:   Implements tokens.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Sprawdzanie tokenów wydanych przez Nexus Home kluczami publicznymi z JWKS (ES256).

``id_token`` z logowania witryny (odbiorca: klient ``nexus-web``, ``nonce`` z żądania) i token dostępu
aplikacji Nexus One (odbiorca ``nexus-api``). JWKS jest pamiętany i pobierany ponownie przy nieznanym
``kid`` (rotacja kluczy w Home), najwyżej raz na ``ODSWIEZENIE_PO_NIEZNANYM``.
"""

from __future__ import annotations

import time
from typing import Any

import jwt

from nexus.config import Settings
from nexus.home import client as klient

ALGORYTM = "ES256"
TYP_ID = "JWT"
TYP_DOSTEPU = "at+jwt"
AUD_API = "nexus-api"
WAZNOSC_JWKS_S = 3600.0
ODSWIEZENIE_PO_NIEZNANYM_S = 60.0

_klucze: dict[str, tuple[float, dict[str, Any]]] = {}


class BladTokenu(Exception):
    """Token nieprawidłowy, wygasły, z obcym kluczem, innego rodzaju albo dla innego odbiorcy."""


async def _klucz(settings: Settings, kid: str) -> Any:
    adres = settings.home_adres_wewnetrzny
    pobrane, zestaw = _klucze.get(adres, (None, {}))
    wiek = time.monotonic() - pobrane if pobrane is not None else WAZNOSC_JWKS_S + 1
    if wiek > WAZNOSC_JWKS_S or (kid not in zestaw and wiek > ODSWIEZENIE_PO_NIEZNANYM_S):
        try:
            dane = await klient.jwks(settings)
        except klient.BladHome as blad:
            raise BladTokenu(f"Nie można pobrać kluczy Nexus Home: {blad}") from blad
        zestaw = {str(jwk.get("kid", "")): jwk for jwk in dane.get("keys", [])}
        _klucze[adres] = (time.monotonic(), zestaw)
    jwk = zestaw.get(kid)
    if jwk is None:
        raise BladTokenu("Nieznany klucz podpisu.")
    return jwt.PyJWK(jwk).key


async def zweryfikuj(settings: Settings, token: str, typ: str, odbiorca: str) -> dict[str, Any]:
    """Treść tokenu po sprawdzeniu podpisu, ``typ``, wystawcy, odbiorcy i ważności."""
    try:
        naglowek = jwt.get_unverified_header(token)
    except jwt.PyJWTError as blad:
        raise BladTokenu(str(blad)) from blad
    if naglowek.get("alg") != ALGORYTM or naglowek.get("typ") != typ:
        raise BladTokenu("Nieobsługiwany rodzaj tokenu.")
    klucz = await _klucz(settings, str(naglowek.get("kid", "")))
    try:
        return jwt.decode(
            token,
            klucz,
            algorithms=[ALGORYTM],
            issuer=settings.home_wystawca_tokenow,
            audience=odbiorca,
            options={"require": ["iss", "sub", "aud", "exp", "iat"]},
        )
    except jwt.PyJWTError as blad:
        raise BladTokenu(str(blad)) from blad


async def zweryfikuj_id_token(settings: Settings, token: str, nonce: str) -> dict[str, Any]:
    dane = await zweryfikuj(settings, token, TYP_ID, settings.home_klient)
    if dane.get("nonce") != nonce:
        raise BladTokenu("Token logowania z innego żądania (nonce).")
    return dane


#: Okno zgodne z nadawcą (Home ponawia wysyłkę po 1, 10 i 60 minutach i porzuca ją; odbiorcy nie przyjmują
# tokenu
#: starszego niż dwie godziny — ``nexus_home/wylogowanie_zaplecza.py``). Zapas zegara dla ``iat`` z
# przyszłości.
NAJSTARSZY_TOKEN_WYLOGOWANIA_S = 2 * 3600
ZAPAS_ZEGARA_S = 300
TYP_WYLOGOWANIA = "logout+jwt"
EVENT_WYLOGOWANIA = "http://schemas.openid.net/event/backchannel-logout"


async def zweryfikuj_wylogowanie(settings: Settings, token: str) -> dict[str, Any]:
    """Treść ``logout_token`` z Nexus Home (OpenID Connect Back-Channel Logout 1.0, umowa kont).

    Sprawdza podpis kluczem z JWKS Home, ``typ=logout+jwt``, wystawcę, odbiorcę (klient tej aplikacji),
    obecność
    ``jti`` i zdarzenia wylogowania oraz brak ``nonce``; wymaga ``sub`` albo ``sid``. Unikalność ``jti``
    sprawdza wywołujący.
    """
    try:
        naglowek = jwt.get_unverified_header(token)
    except jwt.PyJWTError as blad:
        raise BladTokenu(str(blad)) from blad
    if naglowek.get("alg") != ALGORYTM or naglowek.get("typ") != TYP_WYLOGOWANIA:
        raise BladTokenu("Nieobsługiwany rodzaj tokenu.")
    klucz = await _klucz(settings, str(naglowek.get("kid", "")))
    try:
        dane = jwt.decode(
            token,
            klucz,
            algorithms=[ALGORYTM],
            issuer=settings.home_wystawca_tokenow,
            audience=settings.home_klient,
            options={"require": ["iss", "aud", "iat", "exp", "jti"]},
        )
    except jwt.PyJWTError as blad:
        raise BladTokenu(str(blad)) from blad
    wiek_s = time.time() - float(dane["iat"])
    if wiek_s > NAJSTARSZY_TOKEN_WYLOGOWANIA_S or wiek_s < -ZAPAS_ZEGARA_S:
        raise BladTokenu("Token wylogowania spoza dozwolonego okna czasu (iat).")
    zdarzenia = dane.get("events")
    if not isinstance(zdarzenia, dict) or EVENT_WYLOGOWANIA not in zdarzenia:
        raise BladTokenu("Token nie niesie zdarzenia wylogowania.")
    if "nonce" in dane:
        raise BladTokenu("Token wylogowania nie może zawierać nonce.")
    if not dane.get("sub") and not dane.get("sid"):
        raise BladTokenu("Token wylogowania wymaga sub albo sid.")
    return dane


def wyczysc_pamiec() -> None:
    _klucze.clear()

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
