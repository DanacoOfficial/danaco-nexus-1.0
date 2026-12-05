# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/studio_preview.py
# Responsibility:   Implements studio_preview.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Podgląd ekranu piaskownicy studia projektowego w interfejsie Nexusa.

Piaskownica studia (broker stref ``environments-broker``) wystawia ekran przez noVNC na gnieździe
uniksowym sesji. Ten moduł przekazuje ten strumień przeglądarce klienta, ale tylko klientowi, który ma
tę sesję:

* tożsamość zadania brokera składa serwer z uwierzytelnionego konta i identyfikatora rozmowy
  (``nexus:<konto>:<rozmowa>``, tak samo jak narzędzie ``srodowisko``) — klient nie podaje ani zadania,
  ani ścieżki gniazda; konto wchodzi do zadania z sesji logowania, więc cudzej piaskownicy nie da się
  nazwać, a broker zna tylko sesje tej tożsamości;
* gniazdo i hasło VNC zwraca broker na zapytanie ``podglad`` wykonane w imieniu zadania; hasło dostaje
  przeglądarka właściciela sesji (protokół RFB), model go nie widzi;
* WebSocket sprawdza ``Origin`` i sesję jak podgląd przeglądarki agenta, a co ``ODSTEP_KONTROLI_S``
  potwierdza, że sesja logowania i piaskownica jeszcze istnieją — koniec któregokolwiek zamyka połączenie.

Samo oglądanie nie przedłuża sesji w brokerze (zapytania kontrolne nie odświeżają bezczynności).
"""

from __future__ import annotations

import asyncio
import contextlib
import json
import logging
import re
import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, WebSocket, status
from starlette.websockets import WebSocketState
from websockets.asyncio.client import unix_connect
from websockets.exceptions import WebSocketException

from nexus.api.auth import wlasciciel
from nexus.api.modules.browser_on_live import (
    KOD_BRAK_SESJI,
    KOD_OBCY_ORIGIN,
    origin_dozwolony,
    sesja_uzytkownika,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/studio", tags=["studio"])

PREFIKS_STREFY = "design-studio-"
RODZAJ = re.compile(r"[a-z0-9]{1,20}")
CZAS_POLACZENIA_S = 10.0
CZAS_ODPOWIEDZI_S = 30.0
ODSTEP_KONTROLI_S = 20.0
#: Największa ramka od serwera VNC (nieskompresowana aktualizacja ekranu 1920×1080 ma ok. 8 MB).
MAX_RAMKA_B = 32 * 1024 * 1024
#: Ile otwartych podglądów ma jedna piaskownica (dwa okna przeglądarki tego samego konta).
MAX_WIDZOW_PIASKOWNICY = 2

KOD_KONIEC_PIASKOWNICY = 4410
KOD_BLAD_BROKERA = 4411
KOD_ZAJETE = 4409

_widzowie: dict[tuple[uuid.UUID, uuid.UUID, str], int] = {}


class BladBrokera(Exception):
    """Broker stref nie odpowiada albo odmówił (komunikat bez ścieżek serwera)."""


def zadanie_brokera(konto: uuid.UUID, rozmowa: uuid.UUID) -> str:
    return f"nexus:{konto}:{rozmowa}"


def _sciezka_gniazda(polaczenie: Request | WebSocket) -> str:
    return str(polaczenie.app.state.settings.srodowiska_gniazdo or "")


async def zapytaj_brokera(sciezka_gniazda: str, naglowek: dict[str, Any]) -> dict[str, Any]:
    """Jedno żądanie do brokera stref; zwraca ``wynik`` albo zgłasza ``BladBrokera``."""
    if not sciezka_gniazda:
        raise BladBrokera("Strefy środowisk są wyłączone w konfiguracji tej instalacji.")
    try:
        czytnik, pisarz = await asyncio.wait_for(
            asyncio.open_unix_connection(sciezka_gniazda), CZAS_POLACZENIA_S
        )
    except (OSError, TimeoutError) as blad:
        raise BladBrokera("Usługa stref środowisk nie odpowiada.") from blad
    try:
        pisarz.write((json.dumps(naglowek, ensure_ascii=False) + "\n").encode("utf-8"))
        await pisarz.drain()
        async with asyncio.timeout(CZAS_ODPOWIEDZI_S):
            while wiersz := await czytnik.readline():
                ramka = json.loads(wiersz)
                if ramka.get("typ") != "koniec":
                    continue
                if not ramka.get("ok"):
                    raise BladBrokera(str(ramka.get("blad") or "Odmowa usługi stref środowisk."))
                wynik = ramka.get("wynik")
                return wynik if isinstance(wynik, dict) else {}
    except (OSError, TimeoutError, ValueError) as blad:
        raise BladBrokera("Usługa stref środowisk przerwała odpowiedź.") from blad
    finally:
        pisarz.close()
    raise BladBrokera("Usługa stref środowisk zamknęła połączenie bez odpowiedzi.")


async def piaskownice_konta(sciezka_gniazda: str, konto: uuid.UUID) -> list[dict[str, Any]]:
    """Gotowe piaskownice studia otwarte w rozmowach konta (zadania ``nexus:<konto>:<rozmowa>``)."""
    przedrostek = f"nexus:{konto}:"
    strefy = await zapytaj_brokera(sciezka_gniazda, {"op": "strefy", "zadanie": przedrostek.rstrip(":")})
    wynik: list[dict[str, Any]] = []
    for nazwa, opis in strefy.items():
        if not nazwa.startswith(PREFIKS_STREFY) or not isinstance(opis, dict):
            continue
        for sesja in opis.get("sesje") or []:
            if not isinstance(sesja, dict) or not sesja.get("gotowa"):
                continue
            zadanie = str(sesja.get("zadanie", ""))
            if not zadanie.startswith(przedrostek):
                continue
            try:
                rozmowa = uuid.UUID(zadanie.removeprefix(przedrostek))
            except ValueError:
                continue
            wynik.append(
                {
                    "rozmowa": str(rozmowa),
                    "rodzaj": nazwa.removeprefix(PREFIKS_STREFY),
                    "opis": opis.get("rodzaj") or nazwa,
                    "profil": sesja.get("profil"),
                    "profile": opis.get("profile") or [],
                }
            )
    return sorted(wynik, key=lambda p: (p["rozmowa"], p["rodzaj"]))


async def _piaskownica_istnieje(
    polaczenie: Request | WebSocket, konto: uuid.UUID, rozmowa: uuid.UUID, rodzaj: str
) -> bool:
    piaskownice = await piaskownice_konta(_sciezka_gniazda(polaczenie), konto)
    return any(p["rozmowa"] == str(rozmowa) and p["rodzaj"] == rodzaj for p in piaskownice)


async def _dostep(
    polaczenie: Request | WebSocket, konto: uuid.UUID, rozmowa: uuid.UUID, rodzaj: str
) -> dict[str, Any]:
    """Gniazdo i hasło podglądu piaskownicy rodzaju ``rodzaj`` tej rozmowy; brak sesji → ``LookupError``."""
    if not await _piaskownica_istnieje(polaczenie, konto, rozmowa, rodzaj):
        raise LookupError(rodzaj)
    wynik = await zapytaj_brokera(
        _sciezka_gniazda(polaczenie),
        {"op": "podglad", "strefa": PREFIKS_STREFY + rodzaj, "zadanie": zadanie_brokera(konto, rozmowa)},
    )
    podglad = wynik.get("podglad")
    if not isinstance(podglad, dict) or not podglad.get("gniazdo"):
        raise BladBrokera("Broker nie zwrócił podglądu sesji.")
    return podglad


def _niedostepne(blad: BladBrokera) -> HTTPException:
    logger.warning("Studio: %s", blad)
    return HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "Studio projektowe jest chwilowo niedostępne.")


@router.get("/sandboxes")
async def lista_piaskownic(request: Request, konto: uuid.UUID = Depends(wlasciciel)) -> dict[str, Any]:
    """Piaskownice studia otwarte w rozmowach konta (bez haseł i ścieżek serwera)."""
    try:
        return {"piaskownice": await piaskownice_konta(_sciezka_gniazda(request), konto)}
    except BladBrokera as blad:
        raise _niedostepne(blad) from blad


@router.get("/conversations/{rozmowa}/sandboxes/{rodzaj}/access")
async def dostep_do_podgladu(
    rozmowa: uuid.UUID, rodzaj: str, request: Request, konto: uuid.UUID = Depends(wlasciciel)
) -> dict[str, str]:
    """Hasło VNC piaskownicy dla przeglądarki jej właściciela; strumień idzie osobnym WebSocketem."""
    if not RODZAJ.fullmatch(rodzaj):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono piaskownicy.")
    try:
        podglad = await _dostep(request, konto, rozmowa, rodzaj)
    except LookupError as blad:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono piaskownicy.") from blad
    except BladBrokera as blad:
        raise _niedostepne(blad) from blad
    return {"haslo": str(podglad.get("haslo_vnc") or "")}


async def _zamknij(websocket: WebSocket, kod: int, powod: str = "") -> None:
    if websocket.client_state == WebSocketState.CONNECTED:
        with contextlib.suppress(Exception):
            await websocket.close(code=kod, reason=powod)


async def _do_serwera(websocket: WebSocket, gora: Any) -> None:
    while True:
        wiadomosc = await websocket.receive()
        if wiadomosc["type"] == "websocket.disconnect":
            return
        if wiadomosc.get("bytes") is not None:
            await gora.send(wiadomosc["bytes"])
        elif wiadomosc.get("text") is not None:
            await gora.send(wiadomosc["text"])


async def _do_przegladarki(websocket: WebSocket, gora: Any) -> None:
    async for wiadomosc in gora:
        if isinstance(wiadomosc, bytes):
            await websocket.send_bytes(wiadomosc)
        else:
            await websocket.send_text(wiadomosc)


async def _pilnuj(websocket: WebSocket, konto: uuid.UUID, rozmowa: uuid.UUID, rodzaj: str) -> int:
    """Co ``ODSTEP_KONTROLI_S`` sprawdza sesję logowania i piaskownicę; zwraca kod zamknięcia."""
    while True:
        await asyncio.sleep(ODSTEP_KONTROLI_S)
        sesja = await sesja_uzytkownika(websocket)
        if sesja is None or sesja.owner_id != konto:
            return KOD_BRAK_SESJI
        try:
            istnieje = await _piaskownica_istnieje(websocket, konto, rozmowa, rodzaj)
        except BladBrokera:
            return KOD_BLAD_BROKERA
        if not istnieje:
            return KOD_KONIEC_PIASKOWNICY


@router.websocket("/conversations/{rozmowa}/sandboxes/{rodzaj}/ws")
async def podglad(websocket: WebSocket, rozmowa: uuid.UUID, rodzaj: str) -> None:
    """Strumień RFB piaskownicy rodzaju ``rodzaj`` w rozmowie zalogowanego konta (tylko jej właściciel)."""
    podprotokoly = websocket.scope.get("subprotocols") or []
    await websocket.accept(subprotocol="binary" if "binary" in podprotokoly else None)
    if not origin_dozwolony(websocket):
        await _zamknij(websocket, KOD_OBCY_ORIGIN, "Obce pochodzenie")
        return
    sesja = await sesja_uzytkownika(websocket)
    if sesja is None:
        await _zamknij(websocket, KOD_BRAK_SESJI, "Wymagane logowanie")
        return
    konto = sesja.owner_id
    if not RODZAJ.fullmatch(rodzaj):
        await _zamknij(websocket, KOD_KONIEC_PIASKOWNICY, "Brak piaskownicy")
        return
    try:
        gniazdo = str((await _dostep(websocket, konto, rozmowa, rodzaj))["gniazdo"])
    except LookupError:
        await _zamknij(websocket, KOD_KONIEC_PIASKOWNICY, "Brak piaskownicy")
        return
    except BladBrokera as blad:
        logger.warning("Studio: podgląd: %s", blad)
        await _zamknij(websocket, KOD_BLAD_BROKERA, "Studio niedostępne")
        return
    klucz = (konto, rozmowa, rodzaj)
    if _widzowie.get(klucz, 0) >= MAX_WIDZOW_PIASKOWNICY:
        await _zamknij(websocket, KOD_ZAJETE, "Za dużo otwartych podglądów")
        return
    _widzowie[klucz] = _widzowie.get(klucz, 0) + 1
    try:
        await _przekaz(websocket, gniazdo, konto, rozmowa, rodzaj)
    finally:
        _widzowie[klucz] -= 1
        if _widzowie[klucz] <= 0:
            del _widzowie[klucz]


async def _przekaz(
    websocket: WebSocket, gniazdo: str, konto: uuid.UUID, rozmowa: uuid.UUID, rodzaj: str
) -> None:
    try:
        gora = await unix_connect(
            gniazdo,
            "ws://podglad/websockify",
            subprotocols=["binary"],
            max_size=MAX_RAMKA_B,
            open_timeout=CZAS_POLACZENIA_S,
            compression=None,
        )
    except (OSError, TimeoutError, WebSocketException) as blad:
        logger.warning("Studio: gniazdo podglądu: %s", type(blad).__name__)
        await _zamknij(websocket, KOD_KONIEC_PIASKOWNICY, "Brak podglądu")
        return
    od_przegladarki = asyncio.create_task(_do_serwera(websocket, gora))
    od_piaskownicy = asyncio.create_task(_do_przegladarki(websocket, gora))
    kontrola = asyncio.create_task(_pilnuj(websocket, konto, rozmowa, rodzaj))
    zadania = (od_przegladarki, od_piaskownicy, kontrola)
    kod = 1000
    try:
        gotowe, _ = await asyncio.wait(zadania, return_when=asyncio.FIRST_COMPLETED)
        if kontrola in gotowe:
            kod = kontrola.result()
        elif od_piaskownicy in gotowe:
            kod = KOD_KONIEC_PIASKOWNICY
    finally:
        for zadanie in zadania:
            zadanie.cancel()
        await asyncio.gather(*zadania, return_exceptions=True)
        with contextlib.suppress(Exception):
            await gora.close()
        await _zamknij(websocket, kod, "")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
