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
from nexus.home import klient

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


def wyczysc_pamiec() -> None:
    _klucze.clear()
