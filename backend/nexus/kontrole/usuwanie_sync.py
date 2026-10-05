"""Kontrole usuwania danych synchronizacji Nexus One po usunięciu konta.

Usunięcie konta w Nexusie prosi serwer Sync o skasowanie danych synchronizacji, a nieudane wywołanie
trafia do kolejki ponowień (``nexus_one_usuniecia_sync``). Kolejka, która nie maleje, znaczy dane
usuniętych kont trzymane wbrew obietnicy usunięcia. Druga kontrola sprawdza, czy pod adresem
``NEXUS_SYNC_NEXUS_ONE_URL`` odpowiada serwer Sync, a nie inna usługa, która zajęła jego port.
"""

from __future__ import annotations

from datetime import timedelta

import httpx
from sqlalchemy import func, select

from nexus.config import Settings
from nexus.db import Database, utcnow
from nexus.kontrole import LEKKA, Check, kontrola

NAZWA_KOLEJKI = "usuwanie danych Sync"
NAZWA_SERWERA = "serwer Sync Nexus One"
#: Po tylu godzinach w kolejce dane usuniętego konta czekają za długo — kontrola jest czerwona.
ALARM_PO_H = 48
CZAS_ZAPYTANIA_S = 5.0


@kontrola(LEKKA, kolejnosc=129)
async def check_kolejka_usuniec_sync(settings: Settings) -> Check:
    """Wpisy kolejki starsze niż ``ALARM_PO_H`` godzin — błąd; młodsze — ostrzeżenie."""
    from nexus.models.nexus_one import UsuniecieSync

    database = Database(settings.database_url)
    try:
        async with database.session() as session:
            wszystkie = await session.scalar(select(func.count()).select_from(UsuniecieSync)) or 0
            zalegle = (
                await session.scalar(
                    select(func.count())
                    .select_from(UsuniecieSync)
                    .where(UsuniecieSync.utworzone_at < utcnow() - timedelta(hours=ALARM_PO_H))
                )
                or 0
            )
    except Exception as blad:  # noqa: BLE001 - brak bazy rozstrzyga kontrola „baza danych”
        return Check(NAZWA_KOLEJKI, True, f"nie sprawdzono ({blad.__class__.__name__})", ostrzezenie=True)
    finally:
        await database.close()
    if zalegle:
        return Check(
            NAZWA_KOLEJKI,
            False,
            f"{zalegle} usuniętych kont czeka dłużej niż {ALARM_PO_H} h na skasowanie danych Sync "
            "— sprawdź serwer Sync i NEXUS_SYNC_NEXUS_ONE_URL",
        )
    if wszystkie:
        return Check(
            NAZWA_KOLEJKI,
            True,
            f"{wszystkie} kont w kolejce ponowień (ponawiane samoczynnie)",
            ostrzezenie=True,
        )
    return Check(NAZWA_KOLEJKI, True, "kolejka ponowień pusta")


@kontrola(LEKKA, kolejnosc=131)
def check_serwer_sync(settings: Settings) -> Check:
    """Punkt ``/health/live`` serwera Sync odpowiada ``{"status": "ok"}``; inna odpowiedź — ostrzeżenie.

    Ostrzeżenie, nie błąd: bez serwera Sync usunięcia czekają w kolejce, a alarm daje kontrola kolejki,
    gdy dane usuniętego konta czekają za długo.
    """
    from nexus.nexus_one_sync import sekret

    if not sekret(settings) or not settings.sync_nexus_one_url:
        return Check(NAZWA_SERWERA, True, "integracja wyłączona (brak sekretu albo adresu)")
    adres = f"{settings.sync_nexus_one_url.rstrip('/')}/health/live"
    try:
        odpowiedz = httpx.get(adres, timeout=CZAS_ZAPYTANIA_S)
    except httpx.HTTPError as blad:
        return Check(NAZWA_SERWERA, True, f"{adres}: {blad.__class__.__name__}", ostrzezenie=True)
    try:
        tresc = odpowiedz.json() if odpowiedz.status_code == 200 else None
    except ValueError:
        tresc = None
    if not isinstance(tresc, dict) or tresc.get("status") != "ok":
        return Check(
            NAZWA_SERWERA,
            True,
            f"{adres} → HTTP {odpowiedz.status_code}: "
            "pod adresem NEXUS_SYNC_NEXUS_ONE_URL nie odpowiada serwer Sync",
            ostrzezenie=True,
        )
    return Check(NAZWA_SERWERA, True, f"{adres} → HTTP 200, status ok")
