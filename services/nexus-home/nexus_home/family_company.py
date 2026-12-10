# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/family_company.py
# Responsibility:   Implements family_company.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wywołania Nexusa (rodziny, organizacje) i serwera Sync (dane synchronizacji) w imieniu zalogowanego konta.

Umowy: ``umowy/rodzina-firma/openapi.yaml`` (Nexus) i ``umowy/sync/openapi.yaml`` (Sync).
Panel działa na sesji Home, więc Home woła obie usługi po stronie serwera przez pętlę zwrotną, z sekretem
współdzielonym w nagłówku; konto, w imieniu którego działa, jest w ścieżce (``sub``). Odpowiedzi 4xx z Nexusa
(``{"kod", "komunikat", "pola"}``) wracają do panelu bez zmian, a awarie i brak konfiguracji dają 503.
"""

from __future__ import annotations

import uuid
from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

import httpx

from nexus_home import account_events
from nexus_home.config import Settings

NAGLOWEK_NEXUSA = "X-Nexus-Home-Sekret"
NAGLOWEK_SYNC = "X-Nexus-One-Sekret"
CZAS_ZADANIA_S = 10.0
KOD_WYLACZONE = "uslugi_wylaczone"
KOD_NIEDOSTEPNE = "usluga_niedostepna"
NIEDOSTEPNE = "Ta część konta jest chwilowo niedostępna. Spróbuj ponownie za chwilę."
WYLACZONE = "Ta część konta będzie dostępna wkrótce."
ETYKIETY_TYPOW_SYNC = {
    32904: "Zakładki",
    37702: "Ustawienia przeglądarki",
    45873: "Hasła",
    306270: "Metody płatności",
    895275: "Klucze dostępu",
    1034378: "Adresy i dane kontaktowe",
    662827: "Sieci Wi-Fi",
    500000001: "Kolekcje",
    500000002: "Przestrzenie robocze",
}
ETYKIETA_INNYCH_DANYCH = "Inne dane"


@dataclass(frozen=True)  # quality-check: no-mutation — zamrożenie nie zmienia działania
class Odpowiedz:
    status: int
    tresc: Any


class BladUslugi(Exception):
    """Usługa nie odpowiedziała albo nie jest skonfigurowana; panel pokazuje ``komunikat``."""

    def __init__(self, kod: str, komunikat: str, status: int = 503) -> None:
        super().__init__(komunikat)
        self.kod = kod
        self.komunikat = komunikat
        self.status = status


def _sekret(plik: Any) -> str:
    try:
        return plik.read_text(encoding="utf-8").strip()
    except OSError:
        return ""


def nexus_wlaczony(settings: Settings) -> bool:
    return bool(settings.nexus_url) and bool(_sekret(settings.nexus_sekret_plik))


def sync_wlaczony(settings: Settings) -> bool:
    return bool(settings.sync_url) and bool(_sekret(settings.sync_sekret_plik))


def _sekret_nexusa_niezgodny(status_http: int, tresc: Any) -> bool:
    """Nexus odpowiada 401 z kodem ``sekret_niezgodny``; 403 to odmowa roli i nie jest błędem konfiguracji."""
    return status_http == 401 and isinstance(tresc, dict) and tresc.get("kod") == "sekret_niezgodny"


def _sekret_sync_niezgodny(status_http: int, tresc: Any) -> bool:
    """Punkty wewnętrzne Sync odpowiadają 403 wyłącznie przy złym sekrecie."""
    return status_http == 403


async def _wywolaj(
    adres: str,
    naglowek: str,
    sekret: str,
    metoda: str,
    sciezka: str,
    sekret_niezgodny: Callable[[int, Any], bool],
    *,
    json: Any = None,
    params: dict[str, str] | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
) -> Odpowiedz:
    try:
        async with httpx.AsyncClient(timeout=CZAS_ZADANIA_S, transport=transport) as http:
            odpowiedz = await http.request(
                metoda, f"{adres}{sciezka}", headers={naglowek: sekret}, json=json, params=params
            )
    except httpx.HTTPError as blad:
        raise BladUslugi(KOD_NIEDOSTEPNE, NIEDOSTEPNE) from blad
    try:
        tresc = odpowiedz.json() if odpowiedz.content else None
    except ValueError:
        tresc = None
    if odpowiedz.status_code >= 500 or sekret_niezgodny(odpowiedz.status_code, tresc):
        # Niezgodny sekret (jak po rotacji) to błąd konfiguracji, nie użytkownika. Inne odmowy, także 403
        # za brak roli w rodzinie lub organizacji, wracają do panelu jako odmowa.
        raise BladUslugi(KOD_NIEDOSTEPNE, NIEDOSTEPNE)
    return Odpowiedz(odpowiedz.status_code, tresc)


async def nexus(
    settings: Settings,
    metoda: str,
    sub: uuid.UUID,
    sciezka: str,
    *,
    json: Any = None,
    params: dict[str, str] | None = None,
    transport: httpx.AsyncBaseTransport | None = None,
) -> Odpowiedz:
    """Wywołanie punktu wewnętrznego Nexusa konta ``sub`` (``sciezka`` zaczyna się od ``/``)."""
    if not nexus_wlaczony(settings):
        raise BladUslugi(KOD_WYLACZONE, WYLACZONE)
    return await _wywolaj(
        settings.nexus_url,
        NAGLOWEK_NEXUSA,
        _sekret(settings.nexus_sekret_plik),
        metoda,
        f"/api/internal/accounts/{sub}{sciezka}",
        _sekret_nexusa_niezgodny,
        json=json,
        params=params,
        transport=transport,
    )


@account_events.ustaw_organizacje_konta
async def organizacja_konta(
    settings: Settings,
    sub: uuid.UUID,
    email: str,
    nazwa: str,
    transport: httpx.AsyncBaseTransport | None = None,
) -> dict[str, Any] | None:
    """Organizacja konta w Nexusie (do SAML organizacji) albo ``None``, gdy konto do żadnej nie należy."""
    try:
        odpowiedz = await nexus(
            settings,
            "GET",
            sub,
            "/organization",
            params={"email": email, "nazwa": nazwa},
            transport=transport,
        )
    except BladUslugi as blad:
        if blad.kod == KOD_WYLACZONE:
            raise account_events.UslugaWylaczona(blad.komunikat) from blad
        raise account_events.UslugaNiedostepna(blad.komunikat) from blad
    organizacja = odpowiedz.tresc.get("organizacja") if isinstance(odpowiedz.tresc, dict) else None
    return organizacja if odpowiedz.status == 200 and isinstance(organizacja, dict) else None


async def katalog_zasad(settings: Settings, transport: httpx.AsyncBaseTransport | None = None) -> Odpowiedz:
    """Publiczny katalog zasad organizacji (bez sekretu), do edytora zasad w panelu."""
    if not settings.nexus_url:
        raise BladUslugi(KOD_WYLACZONE, WYLACZONE)
    try:
        async with httpx.AsyncClient(timeout=CZAS_ZADANIA_S, transport=transport) as http:
            odpowiedz = await http.get(f"{settings.nexus_url}/api/nexus-one/directory-rules")
        odpowiedz.raise_for_status()
        return Odpowiedz(odpowiedz.status_code, odpowiedz.json())
    except (httpx.HTTPError, ValueError) as blad:
        raise BladUslugi(KOD_NIEDOSTEPNE, NIEDOSTEPNE) from blad


async def sync(
    settings: Settings,
    metoda: str,
    sub: uuid.UUID,
    *,
    transport: httpx.AsyncBaseTransport | None = None,
) -> Odpowiedz:
    """Wywołanie punktu danych synchronizacji konta ``sub`` na serwerze Sync."""
    if not sync_wlaczony(settings):
        raise BladUslugi(KOD_WYLACZONE, WYLACZONE)
    odpowiedz = await _wywolaj(
        settings.sync_url,
        NAGLOWEK_SYNC,
        _sekret(settings.sync_sekret_plik),
        metoda,
        f"/wewnetrzne/konta/{sub}/sync",
        _sekret_sync_niezgodny,
        transport=transport,
    )
    if odpowiedz.status not in (200, 204):
        # Sukces to tylko 200 (odczyt) i 204 (czyszczenie); każda inna odpowiedź nie potwierdza operacji.
        raise BladUslugi(KOD_NIEDOSTEPNE, NIEDOSTEPNE)
    return odpowiedz


def widok_sync(tresc: Any) -> dict[str, Any]:
    """Odpowiedź Sync dla panelu: typy z polskimi nazwami, przeglądarki bez szczegółów technicznych."""
    dane = tresc if isinstance(tresc, dict) else {}
    przeglad: dict[str, int] = {}
    for wpis in _wpisy(dane.get("types")):
        rodzaj = wpis.get("dataType")
        etykieta = (
            ETYKIETY_TYPOW_SYNC.get(rodzaj, ETYKIETA_INNYCH_DANYCH)
            if isinstance(rodzaj, int)
            else ETYKIETA_INNYCH_DANYCH
        )
        elementy = wpis.get("items")
        liczba = elementy if isinstance(elementy, int) and not isinstance(elementy, bool) else 0
        przeglad[etykieta] = przeglad.get(etykieta, 0) + liczba
    return {
        "typy": [{"etykieta": etykieta, "elementy": liczba} for etykieta, liczba in przeglad.items()],
        "przegladarki": [
            {
                "nazwa": str(urzadzenie.get("name") or "Przeglądarka"),
                "system": str(urzadzenie.get("platform") or ""),
                "wersja": str(urzadzenie.get("clientVersion") or ""),
                "ostatnio_at": str(urzadzenie.get("lastSeenAt") or ""),
            }
            for urzadzenie in _wpisy(dane.get("devices"))
        ],
    }


def _wpisy(wartosc: Any) -> list[dict[str, Any]]:
    """Tylko obiekty z listy; brak listy albo inny kształt daje pusty wynik."""
    return [wpis for wpis in wartosc if isinstance(wpis, dict)] if isinstance(wartosc, list) else []

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
