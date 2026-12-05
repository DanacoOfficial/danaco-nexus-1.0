# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/two_factor/webauthn.py
# Responsibility:   Implements webauthn.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Weryfikacja WebAuthn (klucze dostępu) po stronie serwera: rejestracja i asercja.

Obsługa obejmuje algorytmy ES256 (P-256) i RS256, atestację ``none`` (zaświadczenie producenta nie jest
sprawdzane — ``attStmt`` jest pomijany) oraz wymaga weryfikacji użytkownika (flaga UV), bo dopiero z nią klucz
dostępu jest drugim składnikiem. Algorytm i budowa danych: W3C WebAuthn Level 2/3, §7.1 i §7.2.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
from dataclasses import dataclass
from typing import Any

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec, padding, rsa

from nexus_accounts.two_factor import cbor

FLAGA_UP = 0x01
FLAGA_UV = 0x04
FLAGA_BE = 0x08
FLAGA_AT = 0x40
ALG_ES256 = -7
ALG_RS256 = -257
MAKS_KLUCZ_B64 = 4096


class BladWebauthn(ValueError):
    """Odpowiedź uwierzytelniacza jest nieprawidłowa; komunikat jest przeznaczony dla klienta."""


def b64(dane: bytes) -> str:
    return base64.urlsafe_b64encode(dane).rstrip(b"=").decode("ascii")


def z_b64(tekst: str) -> bytes:
    if not isinstance(tekst, str) or len(tekst) > MAKS_KLUCZ_B64:
        raise BladWebauthn("Odpowiedź klucza dostępu jest nieprawidłowa.")
    try:
        return base64.urlsafe_b64decode(tekst + "=" * (-len(tekst) % 4))
    except ValueError as blad:
        raise BladWebauthn("Odpowiedź klucza dostępu jest nieprawidłowa.") from blad


@dataclass(frozen=True)
class DaneStrony:
    """Identyfikator strony (domena) i dozwolone początki adresów wywołujących WebAuthn."""

    rp_id: str
    origins: tuple[str, ...]


@dataclass(frozen=True)
class NoweWyswietlenie:
    credential_id: str
    klucz_publiczny: str
    licznik: int
    synchronizowany: bool


@dataclass(frozen=True)
class WynikAsercji:
    licznik: int


def _dane_klienta(surowe: bytes, typ: str, wyzwanie: str, strona: DaneStrony) -> None:
    try:
        dane = json.loads(surowe.decode("utf-8"))
    except (UnicodeDecodeError, ValueError) as blad:
        raise BladWebauthn("Odpowiedź klucza dostępu jest nieprawidłowa.") from blad
    if not isinstance(dane, dict) or dane.get("type") != typ:
        raise BladWebauthn("Odpowiedź klucza dostępu ma niewłaściwy rodzaj.")
    if not hmac.compare_digest(str(dane.get("challenge", "")), wyzwanie):
        raise BladWebauthn("Wyzwanie klucza dostępu wygasło albo jest niezgodne. Spróbuj jeszcze raz.")
    if dane.get("origin") not in strona.origins or dane.get("crossOrigin") is True:
        raise BladWebauthn("Klucz dostępu został użyty na innej stronie.")


def _dane_uwierzytelniacza(surowe: bytes, strona: DaneStrony) -> tuple[int, int]:
    """Sprawdza skrót strony i flagi; zwraca flagi i licznik."""
    if len(surowe) < 37:
        raise BladWebauthn("Odpowiedź klucza dostępu jest nieprawidłowa.")
    if not hmac.compare_digest(surowe[:32], hashlib.sha256(strona.rp_id.encode("utf-8")).digest()):
        raise BladWebauthn("Klucz dostępu należy do innej strony.")
    flagi = surowe[32]
    if not flagi & FLAGA_UP:
        raise BladWebauthn("Klucz dostępu nie potwierdził obecności użytkownika.")
    if not flagi & FLAGA_UV:
        raise BladWebauthn("Klucz dostępu nie zweryfikował użytkownika (PIN, odcisk palca albo twarz).")
    return flagi, int.from_bytes(surowe[33:37], "big")


def _klucz_z_cose(cose: dict[Any, Any]) -> Any:
    rodzaj, algorytm = cose.get(1), cose.get(3)
    if rodzaj == 2 and algorytm == ALG_ES256 and cose.get(-1) == 1:
        x, y = cose.get(-2), cose.get(-3)
        if not (isinstance(x, bytes) and isinstance(y, bytes) and len(x) == len(y) == 32):
            raise BladWebauthn("Klucz publiczny jest nieprawidłowy.")
        try:
            return ec.EllipticCurvePublicNumbers(
                int.from_bytes(x, "big"), int.from_bytes(y, "big"), ec.SECP256R1()
            ).public_key()
        except ValueError as blad:
            raise BladWebauthn("Klucz publiczny jest nieprawidłowy.") from blad
    if rodzaj == 3 and algorytm == ALG_RS256:
        n, e = cose.get(-1), cose.get(-2)
        if not (isinstance(n, bytes) and isinstance(e, bytes)) or not 256 <= len(n) <= 1024:
            raise BladWebauthn("Klucz publiczny jest nieprawidłowy.")
        try:
            return rsa.RSAPublicNumbers(int.from_bytes(e, "big"), int.from_bytes(n, "big")).public_key()
        except ValueError as blad:
            raise BladWebauthn("Klucz publiczny jest nieprawidłowy.") from blad
    raise BladWebauthn("Ten rodzaj klucza nie jest obsługiwany. Użyj klucza ES256 albo RS256.")


def weryfikuj_rejestracje(
    client_data_json: str, attestation_object: str, wyzwanie: str, strona: DaneStrony
) -> NoweWyswietlenie:
    _dane_klienta(z_b64(client_data_json), "webauthn.create", wyzwanie, strona)
    try:
        atestacja = cbor.dekoduj_calosc(z_b64(attestation_object))
        auth_data = atestacja["authData"]
        if not isinstance(auth_data, bytes):
            raise TypeError
    except (cbor.BladCbor, KeyError, TypeError) as blad:
        raise BladWebauthn("Odpowiedź klucza dostępu jest nieprawidłowa.") from blad
    flagi, licznik = _dane_uwierzytelniacza(auth_data, strona)
    if not flagi & FLAGA_AT or len(auth_data) < 55:
        raise BladWebauthn("Odpowiedź klucza dostępu nie zawiera poświadczenia.")
    dlugosc = int.from_bytes(auth_data[53:55], "big")
    poczatek_klucza = 55 + dlugosc
    if dlugosc == 0 or dlugosc > 1023 or poczatek_klucza > len(auth_data):
        raise BladWebauthn("Odpowiedź klucza dostępu jest nieprawidłowa.")
    identyfikator = auth_data[55:poczatek_klucza]
    try:
        cose, koniec = cbor.dekoduj(auth_data, poczatek_klucza)
    except cbor.BladCbor as blad:
        raise BladWebauthn("Klucz publiczny jest nieprawidłowy.") from blad
    if not isinstance(cose, dict):
        raise BladWebauthn("Klucz publiczny jest nieprawidłowy.")
    _klucz_z_cose(cose)
    return NoweWyswietlenie(
        credential_id=b64(identyfikator),
        klucz_publiczny=b64(auth_data[poczatek_klucza:koniec]),
        licznik=licznik,
        synchronizowany=bool(flagi & FLAGA_BE),
    )


def weryfikuj_asercje(
    klucz_publiczny: str,
    zapisany_licznik: int,
    client_data_json: str,
    authenticator_data: str,
    podpis: str,
    wyzwanie: str,
    strona: DaneStrony,
) -> WynikAsercji:
    surowe_klienta = z_b64(client_data_json)
    _dane_klienta(surowe_klienta, "webauthn.get", wyzwanie, strona)
    auth_data = z_b64(authenticator_data)
    _, licznik = _dane_uwierzytelniacza(auth_data, strona)
    try:
        cose = cbor.dekoduj_calosc(z_b64(klucz_publiczny))
    except cbor.BladCbor as blad:
        raise BladWebauthn("Klucz publiczny jest nieprawidłowy.") from blad
    klucz = _klucz_z_cose(cose)
    dane = auth_data + hashlib.sha256(surowe_klienta).digest()
    try:
        if isinstance(klucz, ec.EllipticCurvePublicKey):
            klucz.verify(z_b64(podpis), dane, ec.ECDSA(hashes.SHA256()))
        else:
            klucz.verify(z_b64(podpis), dane, padding.PKCS1v15(), hashes.SHA256())
    except InvalidSignature as blad:
        raise BladWebauthn("Podpis klucza dostępu jest nieprawidłowy.") from blad
    # Licznik podpisów rośnie; zero po obu stronach to uwierzytelniacz bez licznika (klucze synchronizowane).
    if (licznik or zapisany_licznik) and licznik <= zapisany_licznik:
        raise BladWebauthn("Licznik klucza dostępu się cofnął — klucz mógł zostać skopiowany.")
    return WynikAsercji(licznik=licznik)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
