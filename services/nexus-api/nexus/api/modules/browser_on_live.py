# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/modules/browser_on_live.py
# Responsibility:   Implements browser_on_live.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Przeglądarka agenta na żywo: obraz, wejście, konsola, sieć i inspektor przez jeden WebSocket.

Chromium agenta działa na serwerze (``tworczy.przegladarka``). Ten moduł pokazuje jego kartę
w oknie aplikacji: strumień klatek JPEG (``Page.startScreencast``), przekazywanie myszy
i klawiatury użytkownika, konsola i sieć strony oraz inspektor elementów („Select an element”).

Kanał ma jedną kopertę: każda wiadomość do klienta to obiekt JSON z polami ``typ`` i ``seq``
(numer nadaje wyłącznie serwer), a każda wiadomość od klienta ma pole ``typ``. Nie ma tu
``shared/contract.json`` (to repozytorium go nie prowadzi), więc komunikaty opisują obsługa
klienta w ``frontend/src/components/preview-www/channel-on-live.ts`` i słownik ``obsluga`` w
``SesjaPodgladu.obsluz`` (od klienta), a od serwera — metody ``komunikat``, ``blad`` i ``stan``.

Zasady:

* uwierzytelnianie jak w reszcie API — ciasteczko sesji, ważna sesja w bazie i ``Origin`` tej
  samej witryny; podgląd dotyczy wyłącznie przeglądarki konta zalogowanego (gniazdo sesji jest
  nazwane identyfikatorem konta);
* jedno połączenie podglądu na konto, 10 minut bez wejścia użytkownika i bez poleceń agenta
  zamyka sesję, limit wiadomości na sekundę;
* wejście (mysz, klawiatura, nawigacja, wskazywanie elementów) jest przyjmowane tylko po
  „Przejmij” — do czasu „Oddaj agentowi” agent czeka;
* przeciwciśnienie zależy od klasy komunikatu: klatki — zostaje tylko najnowsza (starsze są
  potwierdzane i gubione), konsola i sieć — ograniczona kolejka z licznikiem zgubionych,
  komunikaty stanu i błędy — nigdy nie są gubione;
* nawigacja do adresu wpisanego przez użytkownika najpierw przechodzi ``research.web.check_url``
  (ochrona przed SSRF), a ruch samej strony idzie przez proxy sieci.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging
import math
import time
import uuid
from collections import deque
from collections.abc import Awaitable, Callable
from typing import Any, Protocol
from urllib.parse import urlsplit

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from starlette.websockets import WebSocketState

from nexus.api.auth import token_hash
from nexus.creative.browser import BladPrzegladarki, Przegladarka, gniazdo_konta
from nexus.db import UserSession, utcnow
from nexus.home import sessions as sesje
from nexus.research.web import check_url

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/api/przegladarka-na-zywo", tags=["przegladarka-na-zywo"])

#: Zegar czasu trwania połączenia; testy podmieniają go, żeby nie czekać 10 minut.
ZEGAR: Callable[[], float] = time.monotonic
LIMIT_BEZCZYNNOSCI_S = 600.0
KROK_BEZCZYNNOSCI_S = 5.0
LIMIT_WIADOMOSCI_NA_S = 200
ODSTEP_SZUKANIA_S = 1.0
LIMIT_KOLEJKI = 500
LIMIT_TEKSTU = 2000
LIMIT_HTML = 20000
CZAS_POLECENIA_S = 20.0

KOD_BRAK_SESJI = 4401
KOD_OBCY_ORIGIN = 4403
KOD_BEZCZYNNOSC = 4408
KOD_ZAJETE = 4409
KOD_LIMIT = 4429

DOMYSLNA_SZEROKOSC = 960
DOMYSLNA_WYSOKOSC = 600
DOMYSLNA_JAKOSC = 60

STYLE_OBLICZONE = (
    "display",
    "position",
    "width",
    "height",
    "margin-top",
    "margin-right",
    "margin-bottom",
    "margin-left",
    "padding-top",
    "padding-right",
    "padding-bottom",
    "padding-left",
    "color",
    "background-color",
    "font-family",
    "font-size",
    "font-weight",
    "line-height",
    "text-align",
    "z-index",
    "opacity",
)

FUNKCJA_SELEKTORA = """function () {
  const czesci = [];
  let w = this;
  while (w && w.nodeType === 1 && czesci.length < 8) {
    let s = w.tagName.toLowerCase();
    if (w.id) { czesci.unshift(s + '#' + CSS.escape(w.id)); break; }
    const klasy = (w.getAttribute('class') || '').trim().split(/\\s+/).filter(Boolean).slice(0, 2);
    if (klasy.length) s += '.' + klasy.map((k) => CSS.escape(k)).join('.');
    const rodzic = w.parentElement;
    if (rodzic) {
      const rodzenstwo = [...rodzic.children].filter((k) => k.tagName === w.tagName);
      if (rodzenstwo.length > 1) s += ':nth-of-type(' + (rodzenstwo.indexOf(w) + 1) + ')';
    }
    czesci.unshift(s);
    w = rodzic;
  }
  return czesci.join(' > ');
}"""

KOLORY_OBRYSU = {
    "showInfo": True,
    "showStyles": True,
    "contentColor": {"r": 111, "g": 168, "b": 220, "a": 0.66},
    "paddingColor": {"r": 147, "g": 196, "b": 125, "a": 0.55},
    "borderColor": {"r": 255, "g": 229, "b": 153, "a": 0.66},
    "marginColor": {"r": 246, "g": 178, "b": 107, "a": 0.66},
}


class BladCdp(Exception):
    """Polecenie CDP zakończone błędem albo sesja przeglądarki się zamknęła."""


class ZrodloCdp(Protocol):
    """Sesja CDP karty agenta (w produkcji: gniazdo sterownika; w testach: atrapa)."""

    async def wyslij(self, metoda: str, parametry: dict[str, Any] | None = None) -> dict[str, Any]: ...

    def subskrybuj(self, wywolanie: Callable[[str, dict[str, Any]], None]) -> Callable[[], None]: ...

    async def zamknij(self) -> None: ...


class PolaczenieGniazdo:
    """Klient gniazda sesji sterownika: polecenia CDP i zdarzenia, wiersze JSON."""

    def __init__(self, czytnik: asyncio.StreamReader, pisarz: asyncio.StreamWriter) -> None:
        self._czytnik = czytnik
        self._pisarz = pisarz
        self._numer = 0
        self._oczekujace: dict[int, asyncio.Future[dict[str, Any]]] = {}
        self._sluchacze: list[Callable[[str, dict[str, Any]], None]] = []
        self._zadanie = asyncio.get_running_loop().create_task(self._czytaj())

    @classmethod
    async def polacz(cls, sciezka: str) -> PolaczenieGniazdo | None:
        """Połączenie z żywą sesją albo ``None``, gdy przeglądarka konta nie działa."""
        try:
            # Klatki są długimi wierszami (JPEG w base64), więc limit wiersza jest duży.
            czytnik, pisarz = await asyncio.open_unix_connection(sciezka, limit=64 * 1024 * 1024)
        except OSError:
            return None
        return cls(czytnik, pisarz)

    async def _czytaj(self) -> None:
        import json

        try:
            while wiersz := await self._czytnik.readline():
                try:
                    wiadomosc = json.loads(wiersz)
                except ValueError:
                    continue
                if "id" in wiadomosc and (przyszlosc := self._oczekujace.pop(wiadomosc["id"], None)):
                    if not przyszlosc.done():
                        przyszlosc.set_result(wiadomosc)
                elif "zd" in wiadomosc:
                    for sluchacz in list(self._sluchacze):
                        sluchacz(str(wiadomosc["zd"]), wiadomosc.get("p") or {})
        except (ConnectionError, OSError, asyncio.LimitOverrunError, ValueError):
            pass
        finally:
            for przyszlosc in self._oczekujace.values():
                if not przyszlosc.done():
                    przyszlosc.set_exception(BladCdp("Sesja przeglądarki została zamknięta."))
            self._oczekujace.clear()
            for sluchacz in list(self._sluchacze):
                sluchacz("@zamknieto", {"powod": "rozlaczono"})

    async def wyslij(self, metoda: str, parametry: dict[str, Any] | None = None) -> dict[str, Any]:
        import json

        self._numer += 1
        numer = self._numer
        przyszlosc: asyncio.Future[dict[str, Any]] = asyncio.get_running_loop().create_future()
        self._oczekujace[numer] = przyszlosc
        try:
            self._pisarz.write((json.dumps({"id": numer, "m": metoda, "p": parametry or {}}) + "\n").encode())
            await self._pisarz.drain()
            odpowiedz = await asyncio.wait_for(przyszlosc, CZAS_POLECENIA_S)
        except (ConnectionError, OSError, TimeoutError) as blad:
            raise BladCdp("Sesja przeglądarki nie odpowiada.") from blad
        finally:
            self._oczekujace.pop(numer, None)
        if "blad" in odpowiedz:
            raise BladCdp(str(odpowiedz["blad"]))
        wynik = odpowiedz.get("wynik")
        return wynik if isinstance(wynik, dict) else {}

    def subskrybuj(self, wywolanie: Callable[[str, dict[str, Any]], None]) -> Callable[[], None]:
        self._sluchacze.append(wywolanie)

        def anuluj() -> None:
            with contextlib.suppress(ValueError):
                self._sluchacze.remove(wywolanie)

        return anuluj

    async def zamknij(self) -> None:
        self._zadanie.cancel()
        self._pisarz.close()
        with contextlib.suppress(Exception):
            await self._pisarz.wait_closed()


#: Przeglądarki uruchomione na prośbę użytkownika w tym procesie (agent nie ma wtedy własnej).
_wlasne: dict[uuid.UUID, Przegladarka] = {}
#: Aktywne połączenia podglądu: jedno na konto.
_widzowie: dict[uuid.UUID, SesjaPodgladu] = {}
# Zadania sprzątania po rozłączeniu; silne odwołania, żeby pętla zdarzeń ich nie porzuciła.
_sprzatania: set[asyncio.Task[None]] = set()


async def otworz_zrodlo(wlasciciel: uuid.UUID) -> ZrodloCdp | None:
    """Sesja przeglądarki konta (agenta albo własna), jeśli działa."""
    return await PolaczenieGniazdo.polacz(str(gniazdo_konta(wlasciciel)))


async def uruchom_wlasna(wlasciciel: uuid.UUID, adres: str) -> ZrodloCdp | None:
    """Uruchamia przeglądarkę na prośbę użytkownika (gdy agent jej nie używa) i otwiera adres."""
    okno = _wlasne.get(wlasciciel) or Przegladarka(wlasciciel)
    _wlasne[wlasciciel] = okno
    try:
        await asyncio.to_thread(okno.polecenie, {"akcja": "otworz", "adres": adres})
    except BladPrzegladarki:
        _wlasne.pop(wlasciciel, None)
        await asyncio.to_thread(okno.zamknij)
        raise
    return await otworz_zrodlo(wlasciciel)


async def zamknij_wlasna(wlasciciel: uuid.UUID) -> None:
    okno = _wlasne.pop(wlasciciel, None)
    if okno is not None:
        await asyncio.to_thread(okno.zamknij)


def _liczba(wartosc: Any, najmniej: float, najwiecej: float, domyslna: float | None = None) -> float | None:
    """Liczba skończona z zakresu albo ``domyslna``; wartości spoza zakresu są przycinane."""
    if isinstance(wartosc, bool) or not isinstance(wartosc, int | float) or not math.isfinite(wartosc):
        return domyslna
    return max(najmniej, min(najwiecej, float(wartosc)))


def _tekst(wartosc: Any, limit: int = LIMIT_TEKSTU) -> str:
    return wartosc[:limit] if isinstance(wartosc, str) else ""


# ---- przekształcenia zdarzeń CDP na wpisy panelu -------------------------------------------------

POZIOMY = {
    "log": "log",
    "info": "info",
    "warning": "warn",
    "error": "error",
    "debug": "debug",
    "assert": "error",
}


def _tekst_argumentu(argument: dict[str, Any]) -> str:
    if "value" in argument:
        wartosc = argument["value"]
        return wartosc if isinstance(wartosc, str) else str(wartosc)
    return str(argument.get("description") or argument.get("type") or "")


def wpis_konsoli(zdarzenie: dict[str, Any], teraz_ms: float) -> dict[str, Any]:
    """``Runtime.consoleAPICalled`` → wpis konsoli."""
    ramka = ((zdarzenie.get("stackTrace") or {}).get("callFrames") or [{}])[0]
    return {
        "poziom": POZIOMY.get(str(zdarzenie.get("type")), "log"),
        "tekst": " ".join(_tekst_argumentu(a) for a in zdarzenie.get("args") or [])[:LIMIT_TEKSTU],
        "zrodlo": _tekst(ramka.get("url"), 500) or None,
        "wiersz": int(ramka["lineNumber"]) + 1 if "lineNumber" in ramka else None,
        "kolumna": int(ramka["columnNumber"]) + 1 if "columnNumber" in ramka else None,
        "czas": int(zdarzenie.get("timestamp") or teraz_ms),
    }


def wpis_wyjatku(zdarzenie: dict[str, Any], teraz_ms: float) -> dict[str, Any]:
    """``Runtime.exceptionThrown`` → wpis konsoli z poziomem „error” i miejscem błędu."""
    szczegoly = zdarzenie.get("exceptionDetails") or {}
    opis = (szczegoly.get("exception") or {}).get("description") or szczegoly.get("text") or "Nieznany błąd"
    return {
        "poziom": "error",
        "tekst": str(opis).split("\n    at ", 1)[0][:LIMIT_TEKSTU],
        "zrodlo": _tekst(szczegoly.get("url"), 500) or None,
        "wiersz": int(szczegoly["lineNumber"]) + 1 if "lineNumber" in szczegoly else None,
        "kolumna": int(szczegoly["columnNumber"]) + 1 if "columnNumber" in szczegoly else None,
        "czas": int(teraz_ms),
    }


RODZAJE_SIECI = {"Fetch": "fetch", "XHR": "xhr", "Document": "dokument"}


class SledzenieSieci:
    """Skleja zdarzenia domeny Network w jeden wpis na żądanie (adres, status, czas)."""

    LIMIT = 2000

    def __init__(self) -> None:
        self._zadania: dict[str, dict[str, Any]] = {}

    def zdarzenie(self, nazwa: str, p: dict[str, Any]) -> list[dict[str, Any]]:
        identyfikator = str(p.get("requestId", ""))
        gotowe: list[dict[str, Any]] = []
        if nazwa == "Network.requestWillBeSent":
            poprzednie = self._zadania.get(identyfikator)
            przekierowanie = p.get("redirectResponse")
            if poprzednie is not None and przekierowanie:
                gotowe.append(
                    self._wpis(poprzednie, int(przekierowanie.get("status", 0)), p.get("timestamp"))
                )
            zadanie = p.get("request") or {}
            if len(self._zadania) >= self.LIMIT:
                self._zadania.pop(next(iter(self._zadania)))
            self._zadania[identyfikator] = {
                "id": identyfikator,
                "metoda": str(zadanie.get("method", "GET")),
                "adres": _tekst(zadanie.get("url"), 2000),
                "rodzaj": RODZAJE_SIECI.get(str(p.get("type")), "zasob"),
                "start": p.get("timestamp") or 0,
                "status": 0,
            }
        elif nazwa == "Network.responseReceived" and identyfikator in self._zadania:
            self._zadania[identyfikator]["status"] = int((p.get("response") or {}).get("status", 0))
        elif nazwa in ("Network.loadingFinished", "Network.loadingFailed"):
            zadanie = self._zadania.pop(identyfikator, None)
            if zadanie is not None:
                status = zadanie["status"] if nazwa == "Network.loadingFinished" else 0
                gotowe.append(self._wpis(zadanie, status, p.get("timestamp")))
        return gotowe

    @staticmethod
    def _wpis(zadanie: dict[str, Any], status: int, koniec: Any) -> dict[str, Any]:
        czas = max(0.0, (float(koniec or zadanie["start"]) - float(zadanie["start"])) * 1000)
        return {
            "id": zadanie["id"],
            "metoda": zadanie["metoda"],
            "adres": zadanie["adres"],
            "status": status,
            "czasMs": round(czas),
            "rodzaj": zadanie["rodzaj"],
        }


# ---- klawiatura i pudełko elementu ---------------------------------------------------------------

KLAWISZE_SPECJALNE = {
    "Enter": (13, "\r"),
    "Backspace": (8, ""),
    "Tab": (9, ""),
    "Escape": (27, ""),
    "Delete": (46, ""),
    "ArrowLeft": (37, ""),
    "ArrowUp": (38, ""),
    "ArrowRight": (39, ""),
    "ArrowDown": (40, ""),
    "Home": (36, ""),
    "End": (35, ""),
    "PageUp": (33, ""),
    "PageDown": (34, ""),
    "Insert": (45, ""),
    "Shift": (16, ""),
    "Control": (17, ""),
    "Alt": (18, ""),
    "Meta": (91, ""),
    "CapsLock": (20, ""),
}


def _kod_klawisza(klawisz: str) -> int:
    if len(klawisz) == 1 and klawisz.isascii():
        znak = klawisz.upper()
        if znak.isalnum() or znak == " ":
            return ord(znak)
    return 0


def klawisz_na_cdp(wiadomosc: dict[str, Any]) -> list[tuple[str, dict[str, Any]]]:
    """Wiadomość „klawisz” klienta → polecenia CDP (klawisz specjalny, znak ASCII albo wstawienie tekstu)."""
    klawisz = _tekst(wiadomosc.get("klawisz"), 32)
    if not klawisz:
        return []
    zmiana = 1 if wiadomosc.get("zdarzenie") == "puszczono" else 0
    modyfikatory = int(_liczba(wiadomosc.get("modyfikatory"), 0, 15, 0) or 0)
    kod = _tekst(wiadomosc.get("kod"), 32)
    if klawisz in KLAWISZE_SPECJALNE:
        wirtualny, tekst = KLAWISZE_SPECJALNE[klawisz]
        parametry: dict[str, Any] = {
            "type": "keyUp" if zmiana else ("keyDown" if tekst else "rawKeyDown"),
            "key": klawisz,
            "code": kod,
            "windowsVirtualKeyCode": wirtualny,
            "modifiers": modyfikatory,
        }
        if tekst and not zmiana:
            parametry["text"] = tekst
        return [("Input.dispatchKeyEvent", parametry)]
    if len(klawisz) != 1:
        return []  # nieznany klawisz funkcyjny (F5, MediaPlay…) — nie przekazujemy
    if not klawisz.isascii():
        # Znaki spoza układu (ą, ł, €): Chromium przyjmuje je jako wstawiony tekst.
        return [] if zmiana else [("Input.insertText", {"text": klawisz})]
    skrot = bool(modyfikatory & (2 | 4))  # Ctrl / Meta — bez tekstu, tylko zdarzenie klawisza
    parametry = {
        "type": "keyUp" if zmiana else ("rawKeyDown" if skrot else "keyDown"),
        "key": klawisz,
        "code": kod,
        "windowsVirtualKeyCode": _kod_klawisza(klawisz),
        "modifiers": modyfikatory,
    }
    if not zmiana and not skrot:
        parametry["text"] = klawisz
    return [("Input.dispatchKeyEvent", parametry)]


def _boki(zewnetrzny: list[float], wewnetrzny: list[float]) -> list[float]:
    """Grubość warstwy pudełka (góra, prawo, dół, lewo) z dwóch czworokątów CDP."""
    return [
        round(wewnetrzny[1] - zewnetrzny[1], 2),
        round(zewnetrzny[2] - wewnetrzny[2], 2),
        round(zewnetrzny[5] - wewnetrzny[5], 2),
        round(wewnetrzny[0] - zewnetrzny[0], 2),
    ]


def pudelko_elementu(model: dict[str, Any]) -> tuple[dict[str, Any], dict[str, float]]:
    """``DOM.getBoxModel`` → pudełko (warstwy) i obrys ramki w pikselach strony."""
    tresc, wypelnienie, ramka, margines = (model[k] for k in ("content", "padding", "border", "margin"))
    x = min(ramka[0::2])
    y = min(ramka[1::2])
    obrys = {
        "x": round(x, 1),
        "y": round(y, 1),
        "w": round(max(ramka[0::2]) - x, 1),
        "h": round(max(ramka[1::2]) - y, 1),
    }
    pudelko = {
        "szerokosc": model.get("width", 0),
        "wysokosc": model.get("height", 0),
        "margines": _boki(margines, ramka),
        "ramka": _boki(ramka, wypelnienie),
        "wypelnienie": _boki(wypelnienie, tresc),
    }
    return pudelko, obrys


def atrybuty_wezla(plaskie: list[str] | None) -> dict[str, str]:
    plaskie = plaskie or []
    return {str(plaskie[i])[:100]: str(plaskie[i + 1])[:500] for i in range(0, len(plaskie) - 1, 2)}


# ---- sesja jednego połączenia --------------------------------------------------------------------

Wyslij = Callable[[dict[str, Any]], Awaitable[None]]


class LimitWiadomosci:
    """Wiadro żetonów: ``limit`` wiadomości na sekundę, zegar wstrzykiwany."""

    def __init__(self, limit: int, zegar: Callable[[], float]) -> None:
        self._limit = limit
        self._zegar = zegar
        self._zetony = float(limit)
        self._ostatnio = zegar()
        self.odrzucone_z_rzedu = 0

    def wolno(self) -> bool:
        teraz = self._zegar()
        self._zetony = min(float(self._limit), self._zetony + (teraz - self._ostatnio) * self._limit)
        self._ostatnio = teraz
        if self._zetony >= 1:
            self._zetony -= 1
            self.odrzucone_z_rzedu = 0
            return True
        self.odrzucone_z_rzedu += 1
        return False


class SesjaPodgladu:
    """Jedno połączenie podglądu: przekazuje zdarzenia z sesji CDP i wykonuje polecenia użytkownika."""

    def __init__(
        self,
        wyslij: Wyslij,
        wlasciciel: uuid.UUID,
        *,
        zegar: Callable[[], float] = time.monotonic,
        czas_ms: Callable[[], float] = lambda: time.time() * 1000,
        sprawdz_adres: Callable[[str], str] | None = None,
        uruchom_wlasna: Callable[[uuid.UUID, str], Awaitable[ZrodloCdp | None]] | None = None,
        limit_bezczynnosci_s: float = LIMIT_BEZCZYNNOSCI_S,
        limit_wiadomosci: int = LIMIT_WIADOMOSCI_NA_S,
    ) -> None:
        self._wyslij_ramka = wyslij
        self.wlasciciel = wlasciciel
        self._zegar = zegar
        self._czas_ms = czas_ms
        self._sprawdz_adres = sprawdz_adres or check_url
        self._uruchom_wlasna = uruchom_wlasna or uruchom_wlasna_domyslnie
        self._limit_bezczynnosci = limit_bezczynnosci_s
        self._limit = LimitWiadomosci(limit_wiadomosci, zegar)
        self._ostatnia_aktywnosc = zegar()
        self._seq = 0
        self.zrodlo: ZrodloCdp | None = None
        self._anuluj_subskrypcje: Callable[[], None] | None = None
        self.przejete = False
        self.wskazywanie = False
        self.adres = ""
        self.tytul = ""
        self.szerokosc_strony = 0.0
        self.wysokosc_strony = 0.0
        self.rozmiar = (DOMYSLNA_SZEROKOSC, DOMYSLNA_WYSOKOSC)
        self.jakosc = DOMYSLNA_JAKOSC
        self._siec = SledzenieSieci()
        # Kolejki wysyłki: krytyczne (stan, błędy) nie giną, zwykłe (konsola, sieć) są ograniczone.
        self._krytyczne: deque[dict[str, Any]] = deque()
        self._zwykle: deque[dict[str, Any]] = deque()
        self._klatka: dict[str, Any] | None = None
        self._sygnal = asyncio.Event()
        self.zgubione_klatki = 0
        self.zgubione_wpisy = 0
        self._najazd_w_toku = False
        self._ostatni_najazd: dict[str, float] | None = None
        self.zamkniete: str | None = None
        self._zadania_tla: set[asyncio.Task[Any]] = set()

    # -- wysyłka do klienta --

    def _koperta(self, typ: str, **pola: Any) -> dict[str, Any]:
        return {"typ": typ, **pola}

    def _numeruj(self, ramka: dict[str, Any]) -> dict[str, Any]:
        """Numer ``seq`` nadaje serwer w chwili wysyłki, więc rośnie bez dziur mimo gubionych klatek."""
        self._seq += 1
        return {"typ": ramka.pop("typ"), "seq": self._seq, **ramka}

    def komunikat(self, typ: str, **pola: Any) -> None:
        """Komunikat, którego nie wolno zgubić."""
        self._krytyczne.append(self._koperta(typ, **pola))
        self._sygnal.set()

    def blad(self, kod: str, komunikat: str, **pola: Any) -> None:
        self.komunikat("blad", kod=kod, komunikat=komunikat, **pola)

    def _wpis(self, typ: str, **pola: Any) -> None:
        if len(self._zwykle) >= LIMIT_KOLEJKI:
            self._zwykle.popleft()
            self.zgubione_wpisy += 1
        self._zwykle.append(self._koperta(typ, **pola))
        self._sygnal.set()

    def stan(self) -> None:
        self.komunikat(
            "stan",
            aktywna=self.zrodlo is not None,
            sterowanie="uzytkownik" if self.przejete else "agent",
            adres=self.adres,
            tytul=self.tytul,
            wskazywanie=self.wskazywanie,
            zgubioneKlatki=self.zgubione_klatki,
            zgubioneWpisy=self.zgubione_wpisy,
        )

    async def petla_wysylki(self) -> None:
        """Wysyła kolejki po kolei: najpierw komunikaty stanu, potem wpisy, na końcu najnowsza klatka."""
        while True:
            await self._sygnal.wait()
            self._sygnal.clear()
            while self._krytyczne or self._zwykle or self._klatka:
                if self._krytyczne:
                    await self._wyslij_ramka(self._numeruj(self._krytyczne.popleft()))
                elif self._zwykle:
                    await self._wyslij_ramka(self._numeruj(self._zwykle.popleft()))
                else:
                    klatka, self._klatka = self._klatka, None
                    assert klatka is not None
                    metadane = klatka.pop("_metadane")
                    klatka["s"] = self._czas_ms()
                    await self._wyslij_ramka(self._numeruj(klatka))
                    self._potwierdz(metadane["sessionId"])

    def _potwierdz(self, identyfikator: Any) -> None:
        if self.zrodlo is not None and identyfikator is not None:
            self._w_tle(self._polecenie("Page.screencastFrameAck", {"sessionId": identyfikator}))

    def _w_tle(self, korutyna: Awaitable[Any]) -> None:
        zadanie = asyncio.ensure_future(korutyna)
        self._zadania_tla.add(zadanie)
        zadanie.add_done_callback(self._zadania_tla.discard)

    # -- źródło CDP --

    async def _polecenie(self, metoda: str, parametry: dict[str, Any] | None = None) -> dict[str, Any] | None:
        """Polecenie CDP; błąd sesji nie przerywa połączenia (zwraca ``None``)."""
        zrodlo = self.zrodlo
        if zrodlo is None:
            return None
        try:
            return await zrodlo.wyslij(metoda, parametry)
        except BladCdp as blad:
            logger.debug("Polecenie %s nie powiodło się: %s", metoda, blad)
            return None

    async def podlacz(self, zrodlo: ZrodloCdp) -> None:
        """Podpina sesję przeglądarki: subskrypcja zdarzeń, domeny CDP i strumień obrazu."""
        self.zrodlo = zrodlo
        self._anuluj_subskrypcje = zrodlo.subskrybuj(self._zdarzenie)
        for metoda in ("Page.enable", "Runtime.enable", "Network.enable"):
            await self._polecenie(metoda)
        stan = await self._polecenie("@stan")
        if stan:
            self.przejete = stan.get("sterowanie") == "uzytkownik"
            self.adres = _tekst(stan.get("adres"), 2000)
            self.tytul = _tekst(stan.get("tytul"), 300)
        await self._uruchom_obraz()
        self.stan()

    async def _uruchom_obraz(self) -> None:
        szerokosc, wysokosc = self.rozmiar
        await self._polecenie(
            "Page.startScreencast",
            {
                "format": "jpeg",
                "quality": self.jakosc,
                "maxWidth": szerokosc,
                "maxHeight": wysokosc,
                "everyNthFrame": 1,
            },
        )

    def odlacz(self, powod: str) -> None:
        if self._anuluj_subskrypcje is not None:
            self._anuluj_subskrypcje()
        self._anuluj_subskrypcje = None
        self.zrodlo = None
        self.przejete = False
        self.wskazywanie = False
        self._klatka = None
        self.komunikat("zamkniete", powod=powod)
        self.stan()
        if self.wlasciciel in _wlasne:
            self._w_tle(zamknij_wlasna(self.wlasciciel))

    def _zdarzenie(self, nazwa: str, p: dict[str, Any]) -> None:
        """Zdarzenie z sesji CDP (wywoływane w pętli zdarzeń, bez blokowania)."""
        if nazwa == "Page.screencastFrame":
            self._klatka_cdp(p)
        elif nazwa == "Runtime.consoleAPICalled":
            self._wpis("konsola", **wpis_konsoli(p, self._czas_ms()))
        elif nazwa == "Runtime.exceptionThrown":
            self._wpis("konsola", **wpis_wyjatku(p, self._czas_ms()))
        elif nazwa.startswith("Network."):
            for wpis in self._siec.zdarzenie(nazwa, p):
                self._wpis("siec", **wpis)
        elif nazwa == "Page.frameNavigated":
            ramka = p.get("frame") or {}
            if not ramka.get("parentId"):
                self.adres = _tekst(ramka.get("url"), 2000)
                self.komunikat("nawigacja", adres=self.adres)
        elif nazwa == "Overlay.inspectNodeRequested":
            self._w_tle(self._wskazano(p.get("backendNodeId")))
        elif nazwa == "@sterowanie":
            nowe = p.get("stan") == "uzytkownik"
            if nowe != self.przejete:
                self.przejete = nowe
                self.stan()
        elif nazwa == "@agent":
            self._ostatnia_aktywnosc = self._zegar()
        elif nazwa == "@zamknieto":
            self.odlacz(str(p.get("powod") or "zamknieto"))

    def _klatka_cdp(self, p: dict[str, Any]) -> None:
        metadane = p.get("metadata") or {}
        if self._klatka is not None:
            # Wolny odbiorca: starsza klatka jest potwierdzana i gubiona, zostaje najnowsza.
            self.zgubione_klatki += 1
            self._potwierdz(self._klatka["_metadane"].get("sessionId"))
        szerokosc = float(metadane.get("deviceWidth") or 0)
        wysokosc = float(metadane.get("deviceHeight") or 0)
        self.szerokosc_strony, self.wysokosc_strony = (
            szerokosc or self.szerokosc_strony,
            wysokosc or self.wysokosc_strony,
        )
        znacznik = metadane.get("timestamp")
        klatka = self._koperta(
            "klatka",
            t=round(float(znacznik) * 1000, 1) if znacznik else self._czas_ms(),
            w=szerokosc,
            h=wysokosc,
            dane=p.get("data", ""),
        )
        klatka["_metadane"] = {"sessionId": p.get("sessionId")}
        self._klatka = klatka
        self._sygnal.set()

    # -- polecenia klienta --

    def aktywnosc(self) -> None:
        self._ostatnia_aktywnosc = self._zegar()

    async def sprawdz_bezczynnosc(self) -> bool:
        """Zamyka sesję przeglądarki po limicie bezczynności; zwraca, czy została zamknięta."""
        if self._zegar() - self._ostatnia_aktywnosc <= self._limit_bezczynnosci:
            return False
        self.zamkniete = "bezczynnosc"
        await self._polecenie("@zamknij")
        return True

    async def obsluz(self, wiadomosc: Any) -> None:
        """Jedna wiadomość klienta. Zwraca po wykonaniu; błędy klienta wracają jako komunikat „blad”."""
        if not self._limit.wolno():
            if self._limit.odrzucone_z_rzedu == 1:
                self.blad("limit", "Zbyt wiele zdarzeń na sekundę – część została pominięta.")
            return
        if not isinstance(wiadomosc, dict) or not isinstance(wiadomosc.get("typ"), str):
            self.blad("format", "Nieczytelna wiadomość.")
            return
        typ = wiadomosc["typ"]
        if typ == "ping":
            self.komunikat("pong", t=_liczba(wiadomosc.get("t"), 0, 1e15), s=self._czas_ms())
            return
        self.aktywnosc()
        obsluga = {
            "przejmij": self._przejmij,
            "oddaj": self._oddaj,
            "mysz": self._mysz,
            "klawisz": self._klawisz,
            "nawiguj": self._nawiguj,
            "historia": self._historia,
            "rozmiar": self._zmien_rozmiar,
            "wskazywanie": self._przelacz_wskazywanie,
            "wezel": self._pobierz_wezel,
            "zrzut": self._zrzut,
            "zamknij": self._zamknij_sesje,
        }.get(typ)
        if obsluga is None:
            self.blad("nieznany", "Nieznany rodzaj wiadomości.")
            return
        await obsluga(wiadomosc)

    def _wymagaj_przejecia(self) -> bool:
        if self.zrodlo is None:
            self.blad("brak_sesji", "Przeglądarka nie jest teraz uruchomiona.")
            return False
        if not self.przejete:
            self.blad("bez_przejecia", "Najpierw przejmij sterowanie przeglądarką.")
            return False
        return True

    async def _przejmij(self, _: dict[str, Any]) -> None:
        if self.zrodlo is None:
            self.blad("brak_sesji", "Przeglądarka nie jest teraz uruchomiona.")
            return
        if await self._polecenie("@sterowanie", {"stan": "uzytkownik"}) is not None:
            self.przejete = True
        self.stan()

    async def _oddaj(self, _: dict[str, Any]) -> None:
        if self.zrodlo is None:
            return
        if self.wskazywanie:
            await self._wskazywanie(False)
        await self._polecenie("@sterowanie", {"stan": "agent"})
        self.przejete = False
        self.stan()

    async def _mysz(self, m: dict[str, Any]) -> None:
        if not self._wymagaj_przejecia():
            return
        rodzaje = {
            "ruch": "mouseMoved",
            "wcisnieto": "mousePressed",
            "puszczono": "mouseReleased",
            "kolo": "mouseWheel",
        }
        typ = rodzaje.get(str(m.get("zdarzenie")))
        x = _liczba(m.get("x"), 0, self.szerokosc_strony or 20000)
        y = _liczba(m.get("y"), 0, self.wysokosc_strony or 20000)
        if typ is None or x is None or y is None:
            self.blad("format", "Nieprawidłowe zdarzenie myszy.")
            return
        przyciski = {"lewy": "left", "srodkowy": "middle", "prawy": "right"}
        przycisk = przyciski.get(str(m.get("przycisk")), "none")
        parametry: dict[str, Any] = {
            "type": typ,
            "x": x,
            "y": y,
            "button": przycisk if typ != "mouseMoved" else "none",
            "modifiers": int(_liczba(m.get("modyfikatory"), 0, 15, 0) or 0),
        }
        if typ in ("mousePressed", "mouseReleased"):
            parametry["clickCount"] = int(_liczba(m.get("liczbaKlikniec"), 1, 3, 1) or 1)
        if typ == "mouseWheel":
            parametry["deltaX"] = _liczba(m.get("dx"), -5000, 5000, 0)
            parametry["deltaY"] = _liczba(m.get("dy"), -5000, 5000, 0)
        await self._polecenie("Input.dispatchMouseEvent", parametry)
        if self.wskazywanie and typ == "mouseMoved" and not self._najazd_w_toku:
            self._najazd_w_toku = True
            self._w_tle(self._najazd(int(x), int(y)))

    async def _klawisz(self, m: dict[str, Any]) -> None:
        if not self._wymagaj_przejecia():
            return
        for metoda, parametry in klawisz_na_cdp(m):
            await self._polecenie(metoda, parametry)

    async def _nawiguj(self, m: dict[str, Any]) -> None:
        adres = _tekst(m.get("adres"), 2000).strip()
        if not adres:
            self.blad("adres", "Wpisz adres strony.")
            return
        if "://" not in adres:
            adres = "https://" + adres
        if self.zrodlo is not None and not self.przejete:
            self.blad("bez_przejecia", "Najpierw przejmij sterowanie przeglądarką.")
            return
        try:
            sprawdzony = await asyncio.to_thread(self._sprawdz_adres, adres)
        except Exception as blad:  # noqa: BLE001 - komunikat ochrony przed SSRF idzie do użytkownika
            self.blad("adres", f"Nie można otworzyć tego adresu: {blad}")
            return
        if self.zrodlo is None:
            try:
                zrodlo = await self._uruchom_wlasna(self.wlasciciel, sprawdzony)
            except BladPrzegladarki as blad:
                self.blad("przegladarka", str(blad))
                return
            if zrodlo is not None:
                await self.podlacz(zrodlo)
            return
        await self._polecenie("Page.navigate", {"url": sprawdzony})

    async def _historia(self, m: dict[str, Any]) -> None:
        if not self._wymagaj_przejecia():
            return
        akcja = m.get("akcja")
        if akcja == "odswiez":
            await self._polecenie("Page.reload")
            return
        historia = await self._polecenie("Page.getNavigationHistory")
        if not historia or akcja not in ("wstecz", "dalej"):
            return
        indeks = int(historia.get("currentIndex", 0)) + (-1 if akcja == "wstecz" else 1)
        wpisy = historia.get("entries") or []
        if 0 <= indeks < len(wpisy):
            await self._polecenie("Page.navigateToHistoryEntry", {"entryId": wpisy[indeks]["id"]})

    async def _zmien_rozmiar(self, m: dict[str, Any]) -> None:
        szerokosc = _liczba(m.get("szerokosc"), 200, 1920)
        wysokosc = _liczba(m.get("wysokosc"), 150, 1200)
        jakosc = _liczba(m.get("jakosc"), 30, 90, self.jakosc)
        if szerokosc is None or wysokosc is None:
            self.blad("format", "Nieprawidłowy rozmiar podglądu.")
            return
        self.rozmiar, self.jakosc = (int(szerokosc), int(wysokosc)), int(jakosc or self.jakosc)
        if self.zrodlo is not None:
            await self._polecenie("Page.stopScreencast")
            await self._uruchom_obraz()

    async def _przelacz_wskazywanie(self, m: dict[str, Any]) -> None:
        if not self._wymagaj_przejecia():
            return
        await self._wskazywanie(bool(m.get("wlacz")))
        self.stan()

    async def _wskazywanie(self, wlacz: bool) -> None:
        if wlacz:
            for metoda in ("DOM.enable", "Overlay.enable", "CSS.enable"):
                await self._polecenie(metoda)
            await self._polecenie("DOM.getDocument", {"depth": 0})
            await self._polecenie(
                "Overlay.setInspectMode", {"mode": "searchForNode", "highlightConfig": KOLORY_OBRYSU}
            )
        else:
            await self._polecenie("Overlay.setInspectMode", {"mode": "none", "highlightConfig": {}})
            await self._polecenie("Overlay.hideHighlight")
            if self._ostatni_najazd is not None:
                self._ostatni_najazd = None
                self._wymien_najazd(None)
        self.wskazywanie = wlacz

    async def _najazd(self, x: int, y: int) -> None:
        """Obrys elementu pod wskaźnikiem we wskazywaniu (nakładka Chromium nie trafia do strumienia)."""
        try:
            trafiony = await self._polecenie("DOM.getNodeForLocation", {"x": x, "y": y})
            identyfikator = (trafiony or {}).get("backendNodeId")
            obrys = None
            if isinstance(identyfikator, int):
                model = await self._polecenie("DOM.getBoxModel", {"backendNodeId": identyfikator})
                if model and "model" in model:
                    obrys = pudelko_elementu(model["model"])[1]
            if self.wskazywanie and obrys != self._ostatni_najazd:
                self._ostatni_najazd = obrys
                self._wymien_najazd(obrys)
        finally:
            self._najazd_w_toku = False

    def _wymien_najazd(self, obrys: dict[str, float] | None) -> None:
        """Komunikat „najazd” zastępuje poprzedni, jeszcze niewysłany — liczy się tylko ostatni."""
        self._krytyczne = deque(k for k in self._krytyczne if k["typ"] != "najazd")
        self.komunikat("najazd", obrys=obrys)

    async def _wskazano(self, identyfikator_zaplecza: Any) -> None:
        """Użytkownik kliknął element w trybie wskazywania: opis trafia do panelu, tryb się wyłącza."""
        if not isinstance(identyfikator_zaplecza, int):
            return
        self.wskazywanie = False
        self._ostatni_najazd = None
        await self._polecenie("Overlay.setInspectMode", {"mode": "none", "highlightConfig": {}})
        wyniki = await self._polecenie(
            "DOM.pushNodesByBackendIdsToFrontend", {"backendNodeIds": [identyfikator_zaplecza]}
        )
        identyfikatory = (wyniki or {}).get("nodeIds") or []
        if identyfikatory and (opis := await self.opisz_wezel(int(identyfikatory[0]))):
            wezel, obrys = opis
            self.komunikat("wskazano", wezel=wezel, obrys=obrys)
        self.stan()

    async def opisz_wezel(self, identyfikator: int) -> tuple[dict[str, Any], dict[str, float] | None] | None:
        """Węzeł DOM w postaci ``WezelDom`` panelu: selektor, atrybuty, HTML, style obliczone, pudełko."""
        opis = await self._polecenie("DOM.describeNode", {"nodeId": identyfikator, "depth": 1})
        if not opis or "node" not in opis:
            return None
        wezel = opis["node"]
        selektor = ""
        rozwiniety = await self._polecenie("DOM.resolveNode", {"nodeId": identyfikator})
        obiekt = ((rozwiniety or {}).get("object") or {}).get("objectId")
        if obiekt:
            wynik = await self._polecenie(
                "Runtime.callFunctionOn",
                {"objectId": obiekt, "functionDeclaration": FUNKCJA_SELEKTORA, "returnByValue": True},
            )
            selektor = _tekst(((wynik or {}).get("result") or {}).get("value"), 500)
        znacznik = str(wezel.get("nodeName", "")).lower()
        selektor = selektor or znacznik
        wynik_wezla: dict[str, Any] = {
            "selektor": selektor,
            "znacznik": znacznik,
            "atrybuty": atrybuty_wezla(wezel.get("attributes")),
            "dzieci": self._dzieci(selektor, wezel.get("children") or []),
        }
        html = await self._polecenie("DOM.getOuterHTML", {"nodeId": identyfikator})
        if html:
            wynik_wezla["outerHTML"] = _tekst(html.get("outerHTML"), LIMIT_HTML)
        styl = await self._polecenie("CSS.getComputedStyleForNode", {"nodeId": identyfikator})
        if styl:
            obliczone = {w["name"]: w["value"] for w in styl.get("computedStyle") or [] if "name" in w}
            wynik_wezla["style"] = {n: obliczone[n] for n in STYLE_OBLICZONE if n in obliczone}
        obrys = None
        model = await self._polecenie("DOM.getBoxModel", {"nodeId": identyfikator})
        if model and "model" in model:
            wynik_wezla["pudelko"], obrys = pudelko_elementu(model["model"])
        return wynik_wezla, obrys

    @staticmethod
    def _dzieci(selektor: str, dzieci: list[dict[str, Any]]) -> list[dict[str, Any]]:
        elementy = [d for d in dzieci if d.get("nodeType") == 1]
        wynik = []
        for dziecko in elementy[:50]:
            znacznik = str(dziecko.get("nodeName", "")).lower()
            rodzenstwo = [d for d in elementy if str(d.get("nodeName", "")).lower() == znacznik]
            pozycja = f":nth-of-type({rodzenstwo.index(dziecko) + 1})" if len(rodzenstwo) > 1 else ""
            wynik.append(
                {
                    "selektor": f"{selektor} > {znacznik}{pozycja}",
                    "znacznik": znacznik,
                    "atrybuty": atrybuty_wezla(dziecko.get("attributes")),
                }
            )
        return wynik

    async def _pobierz_wezel(self, m: dict[str, Any]) -> None:
        if self.zrodlo is None:
            self.blad("brak_sesji", "Przeglądarka nie jest teraz uruchomiona.", id=m.get("id"))
            return
        selektor = _tekst(m.get("selektor"), 500)
        odpowiedz: dict[str, Any] = {"id": m.get("id"), "wezel": None}
        for metoda in ("DOM.enable", "CSS.enable"):
            await self._polecenie(metoda)
        korzen = await self._polecenie("DOM.getDocument", {"depth": 0})
        if korzen and selektor:
            znaleziony = await self._polecenie(
                "DOM.querySelector", {"nodeId": korzen["root"]["nodeId"], "selector": selektor}
            )
            if (
                znaleziony
                and znaleziony.get("nodeId")
                and (opis := await self.opisz_wezel(int(znaleziony["nodeId"])))
            ):
                odpowiedz["wezel"], odpowiedz["obrys"] = opis
        self.komunikat("wezel", **odpowiedz)

    async def _zrzut(self, m: dict[str, Any]) -> None:
        if self.zrodlo is None:
            self.blad("brak_sesji", "Przeglądarka nie jest teraz uruchomiona.", id=m.get("id"))
            return
        wynik = await self._polecenie("Page.captureScreenshot", {"format": "png"})
        self.komunikat("zrzut", id=m.get("id"), dane=(wynik or {}).get("data", ""))

    async def _zamknij_sesje(self, _: dict[str, Any]) -> None:
        if self.zrodlo is not None:
            self.zamkniete = "uzytkownik"
            await self._polecenie("@zamknij")

    async def zakoncz(self) -> None:
        """Sprzątanie po rozłączeniu klienta: sterowanie wraca do agenta, zadania tła się kończą."""
        if self.zrodlo is not None and (self.przejete or self.wskazywanie):
            await self._polecenie("@sterowanie", {"stan": "agent"})
        if self._anuluj_subskrypcje is not None:
            self._anuluj_subskrypcje()
        for zadanie in list(self._zadania_tla):
            zadanie.cancel()
        zrodlo, self.zrodlo = self.zrodlo, None
        if zrodlo is not None:
            with contextlib.suppress(Exception):
                await zrodlo.zamknij()


async def uruchom_wlasna_domyslnie(wlasciciel: uuid.UUID, adres: str) -> ZrodloCdp | None:
    return await uruchom_wlasna(wlasciciel, adres)


# ---- punkt WebSocket -----------------------------------------------------------------------------


def origin_dozwolony(websocket: WebSocket) -> bool:
    """``Origin`` musi wskazywać tę samą witrynę (host żądania albo ``public_url``); brak = odmowa."""
    origin = websocket.headers.get("origin", "")
    host = urlsplit(origin).netloc.lower()
    if not host:
        return False
    if host == websocket.headers.get("host", "").lower():
        return True
    publiczny = urlsplit(str(getattr(websocket.app.state.settings, "public_url", "") or "")).netloc.lower()
    return bool(publiczny) and host == publiczny


async def sesja_uzytkownika(websocket: WebSocket) -> UserSession | None:
    token = websocket.cookies.get(websocket.app.state.settings.cookie_name, "")
    if not token:
        return None
    database = websocket.app.state.database
    async with database.session() as session:
        rekord = await session.get(UserSession, token_hash(token))
        if rekord is None or rekord.expires_at < utcnow():
            return None
        session.expunge(rekord)
    if not await sesje.sprawdz(websocket.app.state.settings, database, rekord):
        return None
    return rekord


async def _zamknij(websocket: WebSocket, kod: int, powod: str = "") -> None:
    if websocket.client_state == WebSocketState.CONNECTED:
        with contextlib.suppress(Exception):
            await websocket.close(code=kod, reason=powod)


@router.websocket("/ws")
async def kanal(websocket: WebSocket) -> None:
    """Podgląd przeglądarki konta: jedna sesja na konto, wejście po „Przejmij”."""
    await websocket.accept()
    if not origin_dozwolony(websocket):
        await _zamknij(websocket, KOD_OBCY_ORIGIN, "Obce pochodzenie")
        return
    sesja_konta = await sesja_uzytkownika(websocket)
    if sesja_konta is None:
        await _zamknij(websocket, KOD_BRAK_SESJI, "Wymagane logowanie")
        return
    wlasciciel = sesja_konta.owner_id
    if wlasciciel in _widzowie:
        await websocket.send_json(
            {
                "typ": "blad",
                "seq": 1,
                "kod": "zajete",
                "komunikat": "Podgląd przeglądarki jest już otwarty w innym oknie tego konta.",
            }
        )
        await _zamknij(websocket, KOD_ZAJETE, "Jedna sesja na konto")
        return

    async def wyslij(ramka: dict[str, Any]) -> None:
        await websocket.send_json(ramka)

    sesja = SesjaPodgladu(wyslij, wlasciciel, zegar=lambda: ZEGAR())
    _widzowie[wlasciciel] = sesja
    zadania = [
        asyncio.create_task(sesja.petla_wysylki()),
        asyncio.create_task(_pilnuj(sesja, websocket)),
    ]
    try:
        zrodlo = await otworz_zrodlo(wlasciciel)
        if zrodlo is not None:
            await sesja.podlacz(zrodlo)
        else:
            sesja.stan()
            zadania.append(asyncio.create_task(_szukaj_sesji(sesja)))
        while True:
            try:
                wiadomosc = await websocket.receive_json()
            except ValueError:
                sesja.blad("format", "Nieczytelna wiadomość.")
                continue
            await sesja.obsluz(wiadomosc)
            if sesja._limit.odrzucone_z_rzedu > 5 * LIMIT_WIADOMOSCI_NA_S:
                await _zamknij(websocket, KOD_LIMIT, "Zbyt wiele wiadomości")
                return
    except WebSocketDisconnect:
        pass
    finally:
        if _widzowie.get(wlasciciel) is sesja:
            del _widzowie[wlasciciel]
        for zadanie in zadania:
            zadanie.cancel()
        # Osobne zadanie w osłonie: anulowanie obsługi gniazda (zamknięcie serwera, rozłączenie
        # w trakcie sprzątania) nie może zostawić przeglądarki konta w rękach użytkownika.
        sprzatanie = asyncio.create_task(_sprzataj(sesja, zadania))
        _sprzatania.add(sprzatanie)
        sprzatanie.add_done_callback(_sprzatania.discard)
        await asyncio.shield(sprzatanie)


async def _sprzataj(sesja: SesjaPodgladu, zadania: list[asyncio.Task[Any]]) -> None:
    """Kończy zadania tła widza i oddaje sterowanie agentowi."""
    await asyncio.gather(*zadania, return_exceptions=True)
    await sesja.zakoncz()


async def _szukaj_sesji(sesja: SesjaPodgladu) -> None:
    """Gdy przeglądarka konta jeszcze nie działa (agent nie zaczął), podłącza się, gdy tylko powstanie."""
    while True:
        await asyncio.sleep(ODSTEP_SZUKANIA_S)
        if sesja.zrodlo is not None:
            continue
        zrodlo = await otworz_zrodlo(sesja.wlasciciel)
        if zrodlo is not None and sesja.zrodlo is None:
            await sesja.podlacz(zrodlo)


async def _pilnuj(sesja: SesjaPodgladu, websocket: WebSocket) -> None:
    """Zamyka połączenie po 10 minutach bezczynności."""
    while True:
        await asyncio.sleep(KROK_BEZCZYNNOSCI_S)
        if await sesja.sprawdz_bezczynnosc():
            sesja.blad("bezczynnosc", "Sesja przeglądarki zamknięta po 10 minutach bezczynności.")
            await asyncio.sleep(0.1)
            await _zamknij(websocket, KOD_BEZCZYNNOSC, "Bezczynność")
            return

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
