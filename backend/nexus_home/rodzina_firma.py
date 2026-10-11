"""Wywołania Nexusa (rodziny, organizacje) i serwera Sync (dane synchronizacji) w imieniu zalogowanego konta.

Umowy: ``umowy/rodzina-firma/openapi.yaml`` (Nexus) i ``umowy/sync/openapi.yaml`` (Sync).
Panel działa na sesji Home, więc Home woła obie usługi po stronie serwera przez pętlę zwrotną, z sekretem
współdzielonym w nagłówku; konto, w imieniu którego działa, jest w ścieżce (``sub``). Odpowiedzi 4xx z Nexusa
(``{"kod", "komunikat", "pola"}``) wracają do panelu bez zmian, a awarie i brak konfiguracji dają 503.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Any

import httpx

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


@dataclass(frozen=True)  # bramka: bez-mutacji — zamrożenie nie zmienia działania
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


async def _wywolaj(
    adres: str,
    naglowek: str,
    sekret: str,
    metoda: str,
    sciezka: str,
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
    if odpowiedz.status_code >= 500 or odpowiedz.status_code in (401, 403):
        # 403 oznacza niezgodny sekret (np. po rotacji): to błąd konfiguracji, nie użytkownika.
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
        f"/api/wewnetrzne/konta/{sub}{sciezka}",
        json=json,
        params=params,
        transport=transport,
    )


async def katalog_zasad(settings: Settings, transport: httpx.AsyncBaseTransport | None = None) -> Odpowiedz:
    """Publiczny katalog zasad organizacji (bez sekretu), do edytora zasad w panelu."""
    if not settings.nexus_url:
        raise BladUslugi(KOD_WYLACZONE, WYLACZONE)
    try:
        async with httpx.AsyncClient(timeout=CZAS_ZADANIA_S, transport=transport) as http:
            odpowiedz = await http.get(f"{settings.nexus_url}/api/nexus-one/katalog-zasad")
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
    return await _wywolaj(
        settings.sync_url,
        NAGLOWEK_SYNC,
        _sekret(settings.sync_sekret_plik),
        metoda,
        f"/wewnetrzne/konta/{sub}/sync",
        transport=transport,
    )


def widok_sync(tresc: Any) -> dict[str, Any]:
    """Odpowiedź Sync dla panelu: typy z polskimi nazwami, przeglądarki bez szczegółów technicznych."""
    typy = [
        {
            "etykieta": ETYKIETY_TYPOW_SYNC.get(wpis["dataType"], ETYKIETA_INNYCH_DANYCH),
            "elementy": wpis["items"],
        }
        for wpis in (tresc or {}).get("types", [])
    ]
    przeglad: dict[str, int] = {}
    for typ in typy:
        przeglad[typ["etykieta"]] = przeglad.get(typ["etykieta"], 0) + typ["elementy"]
    return {
        "typy": [{"etykieta": etykieta, "elementy": liczba} for etykieta, liczba in przeglad.items()],
        "przegladarki": [
            {
                "nazwa": urzadzenie["name"],
                "system": urzadzenie["platform"],
                "wersja": urzadzenie.get("clientVersion") or "",
                "ostatnio_at": urzadzenie["lastSeenAt"],
            }
            for urzadzenie in (tresc or {}).get("devices", [])
        ],
    }
