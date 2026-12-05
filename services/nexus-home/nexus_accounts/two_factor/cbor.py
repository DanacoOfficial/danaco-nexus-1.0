# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/two_factor/cbor.py
# Responsibility:   Implements cbor.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Dekoder CBOR (RFC 8949) w zakresie potrzebnym WebAuthn: liczby całkowite, bajty, tekst, tablice, mapy,
wartości logiczne i ``null``, długości określone. Formatu spoza tego zakresu nie przyjmuje."""

from __future__ import annotations

from typing import Any

MAKS_GLEBOKOSC = 8
MAKS_ELEMENTOW = 64


class BladCbor(ValueError):
    """Dane nie są poprawnym CBOR-em w obsługiwanym zakresie."""


def _argument(dane: bytes, pozycja: int, info: int) -> tuple[int, int]:
    if info < 24:
        return info, pozycja
    rozmiar = {24: 1, 25: 2, 26: 4, 27: 8}.get(info)
    if rozmiar is None:
        raise BladCbor("Nieobsługiwana długość CBOR.")
    koniec = pozycja + rozmiar
    if koniec > len(dane):
        raise BladCbor("Ucięte dane CBOR.")
    return int.from_bytes(dane[pozycja:koniec], "big"), koniec


def _element(dane: bytes, pozycja: int, glebokosc: int) -> tuple[Any, int]:
    if glebokosc > MAKS_GLEBOKOSC:
        raise BladCbor("Zbyt głębokie zagnieżdżenie CBOR.")
    if pozycja >= len(dane):
        raise BladCbor("Ucięte dane CBOR.")
    typ, info = dane[pozycja] >> 5, dane[pozycja] & 0x1F
    wartosc, pozycja = _argument(dane, pozycja + 1, info)
    if typ == 0:
        return wartosc, pozycja
    if typ == 1:
        return -1 - wartosc, pozycja
    if typ in (2, 3):
        koniec = pozycja + wartosc
        if koniec > len(dane):
            raise BladCbor("Ucięte dane CBOR.")
        surowe = dane[pozycja:koniec]
        if typ == 2:
            return surowe, koniec
        try:
            return surowe.decode("utf-8"), koniec
        except UnicodeDecodeError as blad:
            raise BladCbor("Tekst CBOR nie jest UTF-8.") from blad
    if typ in (4, 5):
        if wartosc > MAKS_ELEMENTOW:
            raise BladCbor("Zbyt duża struktura CBOR.")
        if typ == 4:
            lista = []
            for _ in range(wartosc):
                element, pozycja = _element(dane, pozycja, glebokosc + 1)
                lista.append(element)
            return lista, pozycja
        mapa: dict[Any, Any] = {}
        for _ in range(wartosc):
            klucz, pozycja = _element(dane, pozycja, glebokosc + 1)
            element, pozycja = _element(dane, pozycja, glebokosc + 1)
            if not isinstance(klucz, int | str | bytes) or klucz in mapa:
                raise BladCbor("Niedozwolony klucz mapy CBOR.")
            mapa[klucz] = element
        return mapa, pozycja
    if typ == 7 and info in (20, 21, 22):
        return {20: False, 21: True, 22: None}[info], pozycja
    raise BladCbor("Nieobsługiwany typ CBOR.")


def dekoduj(dane: bytes, pozycja: int = 0) -> tuple[Any, int]:
    """Pierwszy element od ``pozycja`` i pozycja za nim."""
    return _element(dane, pozycja, 0)


def dekoduj_calosc(dane: bytes) -> Any:
    wartosc, koniec = dekoduj(dane)
    if koniec != len(dane):
        raise BladCbor("Nadmiarowe dane po elemencie CBOR.")
    return wartosc

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
