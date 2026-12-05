# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/metrics.py
# Responsibility:   Implements metrics.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Metryki Prometheus: instrumenty procesu, stan systemu z bazy i punkt ``/metrics`` na porcie wewnętrznym.

Każdy proces wystawia własne metryki na ``DANACO_NEXUS_1_METRYKI_ADDRESS:DANACO_NEXUS_1_METRYKI_PORT`` (port 0
= wyłączone).
Liczniki zdarzeń rosną tam, gdzie zdarzenie się dzieje; stan współdzielony (kolejka, zadania modułów,
limity konta, usługi pomocnicze) odświeża proces roboczy i czyta go ``nexus.alerts``.
"""

from __future__ import annotations

import asyncio
import contextlib
import json
import logging
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Any

import httpx
from prometheus_client import Counter, Gauge, Histogram, start_http_server
from sqlalchemy import func, select, text

from nexus.config import Settings
from nexus.db import Database, Run, Setting, utcnow
from nexus.models.creative import STAN_OCZEKUJE, STAN_WYKONYWANE, ZadanieModulu
from nexus.queue_tasks import MigawkaKolejki, migawka_kolejki

logger = logging.getLogger(__name__)

KLUCZ_LIMITOW_KONTA = "claude.limity"
ODSWIEZANIE_CO_SEKUND = 15.0
CZAS_PRZEBIEGU_PRZEDZIALY = (1, 5, 15, 30, 60, 120, 300, 600, 1800, 3600, 7200, 21600, 86400)
CZAS_NARZEDZIA_PRZEDZIALY = (0.1, 0.5, 1, 5, 15, 30, 60, 180, 600, 1800, 5400)
CZAS_HTTP_PRZEDZIALY = (0.005, 0.025, 0.1, 0.5, 1, 2.5, 10, 30, 120)
#: Błędy wynikające z decyzji użytkownika albo planu nie są awarią usługi i nie liczą się do udziału błędów.
POWODY_NIEAWARYJNE = ("kredyty", "pulap")

PRZEBIEGI = Counter(
    "nexus_przebiegi_zakonczone_total", "Przebiegi agenta według statusu i trybu rozmowy.", ["status", "tryb"]
)
CZAS_PRZEBIEGU = Histogram(
    "nexus_przebieg_czas_sekundy",
    "Czas przebiegu od startu do zakończenia.",
    ["tryb"],
    buckets=CZAS_PRZEBIEGU_PRZEDZIALY,
)
TURY = Counter("nexus_przebieg_tury_total", "Tury agenta w zakończonych przebiegach.", ["tryb"])
TOKENY = Counter("nexus_tokeny_total", "Tokeny zużyte przez przebiegi.", ["rodzaj"])
WYWOLANIA_NARZEDZI = Counter(
    "nexus_narzedzia_wywolania_total", "Wywołania narzędzi (wpisy tool_calls).", ["narzedzie", "status"]
)
CZAS_NARZEDZI = Histogram(
    "nexus_narzedzia_czas_sekundy",
    "Czas wywołania narzędzia.",
    ["narzedzie"],
    buckets=CZAS_NARZEDZIA_PRZEDZIALY,
)
PLIKI_NARZEDZI = Counter(
    "nexus_narzedzia_pliki_wynikowe_total", "Pliki wynikowe zapisane przez narzędzia.", ["narzedzie"]
)
UTRATY_SESJI = Counter(
    "nexus_utrata_sesji_cli_total",
    "Przebiegi, które zamiast wznowionej sesji CLI dostały streszczenie rozmowy.",
)
PIERWSZY_ZNAK = Histogram(
    "nexus_pierwszy_znak_sekundy",
    "Czas od utworzenia przebiegu do pierwszego fragmentu odpowiedzi (wskaźnik poziomu usługi).",
    ["tryb"],
    buckets=(0.5, 1, 2, 3, 5, 10, 30, 60, 120, 300),
)
OPOZNIENIE_ZDARZENIA = Histogram(
    "nexus_opoznienie_zdarzenia_sekundy",
    "Czas od zapisu zdarzenia w bazie do wysłania go w strumieniu SSE (wskaźnik poziomu usługi).",
    buckets=(0.05, 0.1, 0.25, 0.5, 1, 2, 5, 15),
)
STRUMIENIE_OTWARTE = Gauge("nexus_strumienie_sse_otwarte","Otwarte strumienie zdarzeń przebiegów (SSE).")
ODRZUCONE_STRUMIENIE = Counter(
    "nexus_strumienie_sse_odrzucone_total", "Strumienie odrzucone z powodu limitu strumieni konta."
)
ROZLACZENIA_STRUMIENI = Counter(
    "nexus_strumienie_sse_rozlaczenia_total",
    "Strumienie zdarzeń zamknięte przez klienta przed końcem przebiegu.",
)
ZADANIA_HTTP = Counter(
    "nexus_http_zadania_total",
    "Żądania HTTP API według metody, trasy i kodu odpowiedzi.",
    ["metoda", "trasa", "kod"],
)
CZAS_HTTP = Histogram(
    "nexus_http_czas_sekundy", "Czas obsługi żądania HTTP.", ["metoda", "trasa"], buckets=CZAS_HTTP_PRZEDZIALY
)
ZADANIA_MODULOW_ZAKONCZONE = Counter(
    "nexus_zadania_modulow_zakonczone_total",
    "Zadania modułów twórczych według narzędzia i statusu.",
    ["narzedzie", "status"],
)
POWIADOMIENIA_PUSH = Counter(
    "nexus_powiadomienia_push_total",
    "Powiadomienia Web Push o zakończonych zadaniach według wyniku.",
    ["wynik"],
)
LIDER_POWIADOMIEN = Gauge("nexus_powiadomienia_lider", "1, gdy ten proces trzyma dzierżawę powiadomień.")

KOLEJKA_GLEBOKOSC = Gauge("nexus_kolejka_glebokosc", "Przebiegi czekające na proces roboczy.")
KOLEJKA_NAJSTARSZE = Gauge("nexus_kolejka_najstarsze_sekundy", "Wiek najstarszego czekającego przebiegu.")
KOLEJKA_WEDLUG_PRIORYTETU = Gauge(
    "nexus_kolejka_wedlug_priorytetu", "Przebiegi gotowe do podjęcia według priorytetu.", ["priorytet"]
)
KOLEJKA_WEDLUG_PULI = Gauge(
    "nexus_kolejka_wedlug_puli", "Przebiegi gotowe do podjęcia według puli rozmowy.", ["pula"]
)
KOLEJKA_OPOZNIONE = Gauge(
    "nexus_kolejka_opoznione", "Przebiegi czekające na upływ opóźnienia ponowienia po błędzie przejściowym."
)
KOLEJKA_MARTWE = Gauge("nexus_kolejka_martwe", "Przebiegi w kolejce zadań martwych (ponowienia wyczerpane).")
PONOWIENIA_PRZEBIEGOW = Counter(
    "nexus_przebiegi_ponowienia_total", "Przebiegi, które wróciły do kolejki po błędzie przejściowym."
)
MIGAWKI_SESJI = Counter(
    "nexus_migawki_sesji_cli_total", "Migawki zapisów sesji CLI w magazynie według wyniku.", ["wynik"]
)
PORZADKI_USUNIETE = Counter(
    "nexus_porzadki_usuniete_total", "Elementy usunięte przez proces porządków według rodzaju.", ["rodzaj"]
)
ZADANIA_MARTWE = Counter(
    "nexus_przebiegi_martwe_total", "Przebiegi przekazane do kolejki zadań martwych po wyczerpaniu ponowień."
)
PRZEBIEGI_W_TOKU = Gauge("nexus_przebiegi_w_toku", "Przebiegi wykonywane przez procesy robocze.")
UDZIAL_BLEDOW = Gauge(
    "nexus_przebiegi_udzial_bledow_godzina", "Udział przebiegów zakończonych awarią w ostatniej godzinie."
)
ZADANIA_MODULOW = Gauge("nexus_zadania_modulow", "Zadania modułów twórczych w toku.", ["stan"])
ZADANIA_MODULOW_NAJSTARSZE = Gauge(
    "nexus_zadania_modulow_najstarsze_sekundy",
    "Wiek najstarszego zadania modułu czekającego na proces media.",
)
UTRATY_SESJI_DOBA = Gauge(
    "nexus_utrata_sesji_cli_doba", "Przebiegi z utratą sesji CLI w ostatniej dobie (z bazy, bez restartów)."
)
LIMIT_KONTA = Gauge(
    "nexus_limit_konta_wykorzystanie", "Wykorzystanie okna limitu konta Claude (0–1).", ["okno"]
)
LIMIT_KONTA_ODCZYT = Gauge(
    "nexus_limit_konta_odczyt_sekundy", "Ile sekund temu proces roboczy zapisał stan limitów konta."
)
KOMPUTERY_ONLINE = Gauge("nexus_pulpit_komputery_online", "Komputery połączone z przekaźnikiem pc_*.")
USLUGA_POMOCNICZA = Gauge(
    "nexus_usluga_pomocnicza_dostepna", "1, gdy usługa pomocnicza odpowiada; 0, gdy nie.", ["usluga"]
)

_serwer_uruchomiony = False


@dataclass(frozen=True, slots=True)
class StanSystemu:
    """Migawka stanu: to, co zasila gauge'e, i to, co ocenia ``nexus.alerts``."""

    kolejka_glebokosc: int
    kolejka_najstarsze_s: float
    w_toku: int
    zakonczone_godzina: int
    awarie_godzina: int
    utraty_sesji_godzina: int
    utraty_sesji_doba: int
    zadania_modulow: dict[str, int]
    zadania_modulow_najstarsze_s: float
    limity_okna: dict[str, float]
    limity_odczyt_s: float | None
    uslugi: dict[str, bool]
    komputery_online: int | None = field(default=None)
    kolejka: MigawkaKolejki | None = field(default=None)

    @property
    def udzial_awarii(self) -> float:
        return self.awarie_godzina / self.zakonczone_godzina if self.zakonczone_godzina else 0.0


def uruchom_serwer(settings: Settings, usluga: str) -> bool:
    """Wystawia ``/metrics`` na porcie wewnętrznym procesu; ``False``, gdy wyłączone albo port zajęty."""
    global _serwer_uruchomiony
    if settings.metryki_port <= 0 or _serwer_uruchomiony:
        return _serwer_uruchomiony
    try:
        start_http_server(settings.metryki_port, addr=settings.metryki_adres)
    except OSError as blad:
        logger.warning("Metryki procesu %s niedostępne — port %s: %s", usluga, settings.metryki_port, blad)
        return False
    _serwer_uruchomiony = True
    adres = f"{settings.metryki_adres}:{settings.metryki_port}"
    logger.info("Metryki procesu %s: http://%s/metrics", usluga, adres)
    return True


def zlicz_przebieg(status: str, tryb: str, usage: dict[str, Any], sekundy: float) -> None:
    """Przebieg zakończony ostatecznie (nie wracający do kolejki po restarcie)."""
    PRZEBIEGI.labels(status=status, tryb=tryb).inc()
    CZAS_PRZEBIEGU.labels(tryb=tryb).observe(max(sekundy, 0.0))
    TURY.labels(tryb=tryb).inc(_liczba(usage.get("num_turns")))
    for rodzaj, klucz in (
        ("wejscie", "input_tokens"),
        ("wyjscie", "output_tokens"),
        ("pamiec_odczyt", "cache_read_input_tokens"),
        ("pamiec_zapis", "cache_creation_input_tokens"),
    ):
        TOKENY.labels(rodzaj=rodzaj).inc(_liczba(usage.get(klucz)))


def zlicz_narzedzie(nazwa: str, status: str, czas_ms: int, plikow: int) -> None:
    WYWOLANIA_NARZEDZI.labels(narzedzie=nazwa, status=status).inc()
    CZAS_NARZEDZI.labels(narzedzie=nazwa).observe(max(czas_ms, 0) / 1000)
    if plikow:
        PLIKI_NARZEDZI.labels(narzedzie=nazwa).inc(plikow)


def _liczba(wartosc: object) -> float:
    return float(wartosc) if isinstance(wartosc, int | float) and not isinstance(wartosc, bool) else 0.0


def _wiek_s(od: datetime | None, teraz: datetime) -> float:
    return (teraz - od).total_seconds() if od is not None else 0.0


async def zbierz_stan(settings: Settings, database: Database) -> StanSystemu:
    """Czyta stan kolejki, zadań modułów, limitów konta i usług pomocniczych (zapytania tylko do odczytu)."""
    teraz = utcnow()
    godzina, doba = teraz - timedelta(hours=1), teraz - timedelta(days=1)
    kolejka = await migawka_kolejki(database)
    async with database.session() as session:
        w_toku = await session.scalar(select(func.count()).select_from(Run).where(Run.status == "running"))
        zakonczone = Run.finished_at > godzina, Run.status.in_(("done", "failed"))
        zakonczone_godzina = await session.scalar(select(func.count()).select_from(Run).where(*zakonczone))
        awarie_godzina = await session.scalar(
            select(func.count())
            .select_from(Run)
            .where(*zakonczone, Run.status == "failed")
            .where(Run.powod_konca.is_(None) | Run.powod_konca.not_in(POWODY_NIEAWARYJNE))
        )
        utraty = [
            await session.scalar(
                select(func.count()).select_from(Run).where(Run.utrata_sesji.is_(True), Run.created_at > od)
            )
            for od in (godzina, doba)
        ]
        zadania = {
            stan: liczba
            for stan, liczba in (
                await session.execute(
                    select(ZadanieModulu.status, func.count())
                    .where(ZadanieModulu.status.in_((STAN_OCZEKUJE, STAN_WYKONYWANE)))
                    .group_by(ZadanieModulu.status)
                )
            ).tuples()
        }
        najstarsze_zadanie = await session.scalar(
            select(func.min(ZadanieModulu.created_at)).where(ZadanieModulu.status == STAN_OCZEKUJE)
        )
        limity = await session.get(Setting, KLUCZ_LIMITOW_KONTA)
    okna, odczyt = _limity_konta(limity.value if limity is not None else "", teraz)
    valkey, komputery = await _valkey(settings)
    return StanSystemu(
        kolejka_glebokosc=kolejka.glebokosc,
        kolejka_najstarsze_s=kolejka.najstarsze_s,
        w_toku=w_toku or 0,
        zakonczone_godzina=zakonczone_godzina or 0,
        awarie_godzina=awarie_godzina or 0,
        utraty_sesji_godzina=utraty[0] or 0,
        utraty_sesji_doba=utraty[1] or 0,
        zadania_modulow=zadania,
        zadania_modulow_najstarsze_s=_wiek_s(najstarsze_zadanie, teraz),
        limity_okna=okna,
        limity_odczyt_s=odczyt,
        uslugi={"postgres": True, "valkey": valkey, "qdrant": await _qdrant(settings)},
        komputery_online=komputery,
        kolejka=kolejka,
    )


def _limity_konta(zapis: str, teraz: datetime) -> tuple[dict[str, float], float | None]:
    """Okna limitu z ``rate_limit_event`` zapisanego przez runner i wiek tego zapisu w sekundach."""
    try:
        dane = json.loads(zapis) if zapis else {}
        okna = dane.get("unifiedWindows") if isinstance(dane, dict) else None
        zapisano = datetime.fromisoformat(str(dane.get("updated_at") or "")) if okna else None
    except (ValueError, AttributeError):
        logger.warning("Zapis limitów konta Claude (%s) jest nieczytelny", KLUCZ_LIMITOW_KONTA)
        return {}, None
    if not isinstance(okna, dict) or zapisano is None:
        return {}, None
    wartosci = {
        str(okno): _liczba(wartosc.get("utilization"))
        for okno, wartosc in okna.items()
        if isinstance(wartosc, dict)
    }
    return wartosci, max(_wiek_s(zapisano, teraz), 0.0)


async def _valkey(settings: Settings) -> tuple[bool, int | None]:
    """Czy Valkey odpowiada i ile komputerów jest w przekaźniku; bez adresu usługa jest opcjonalna."""
    if not settings.redis_url:
        return True, None
    import redis.asyncio as redis

    from nexus.desktop import ONLINE_KEY

    klient = redis.from_url(settings.redis_url, socket_timeout=2, socket_connect_timeout=2)
    try:
        await klient.ping()
        return True, int(await klient.hlen(ONLINE_KEY))
    except Exception:  # noqa: BLE001 - niedostępność jest wynikiem sondy, nie błędem odświeżania
        return False, None
    finally:
        with contextlib.suppress(Exception):
            await klient.aclose()


async def _qdrant(settings: Settings) -> bool:
    naglowki = {"api-key": settings.qdrant_api_key} if settings.qdrant_api_key else {}
    try:
        async with httpx.AsyncClient(timeout=2) as klient:
            odpowiedz = await klient.get(f"{settings.qdrant_url.rstrip('/')}/readyz", headers=naglowki)
    except httpx.HTTPError:
        return False
    return odpowiedz.status_code == 200


def ustaw_gauge(stan: StanSystemu) -> None:
    KOLEJKA_GLEBOKOSC.set(stan.kolejka_glebokosc)
    KOLEJKA_NAJSTARSZE.set(stan.kolejka_najstarsze_s)
    if stan.kolejka is not None:
        # Wartości, które zniknęły z kolejki (pusta pula, priorytet bez zadań), nie mogą zostać w odczycie.
        KOLEJKA_WEDLUG_PRIORYTETU.clear()
        KOLEJKA_WEDLUG_PULI.clear()
        for priorytet, liczba in stan.kolejka.wedlug_priorytetu.items():
            KOLEJKA_WEDLUG_PRIORYTETU.labels(priorytet=str(priorytet)).set(liczba)
        for pula, liczba in stan.kolejka.wedlug_puli.items():
            KOLEJKA_WEDLUG_PULI.labels(pula=pula or "bez-puli").set(liczba)
        KOLEJKA_OPOZNIONE.set(stan.kolejka.opoznione)
        KOLEJKA_MARTWE.set(stan.kolejka.martwe)
    PRZEBIEGI_W_TOKU.set(stan.w_toku)
    UDZIAL_BLEDOW.set(stan.udzial_awarii)
    UTRATY_SESJI_DOBA.set(stan.utraty_sesji_doba)
    for nazwa in (STAN_OCZEKUJE, STAN_WYKONYWANE):
        ZADANIA_MODULOW.labels(stan=nazwa).set(stan.zadania_modulow.get(nazwa, 0))
    ZADANIA_MODULOW_NAJSTARSZE.set(stan.zadania_modulow_najstarsze_s)
    for okno, wykorzystanie in stan.limity_okna.items():
        LIMIT_KONTA.labels(okno=okno).set(wykorzystanie)
    if stan.limity_odczyt_s is not None:
        LIMIT_KONTA_ODCZYT.set(stan.limity_odczyt_s)
    if stan.komputery_online is not None:
        KOMPUTERY_ONLINE.set(stan.komputery_online)
    for usluga, dziala in stan.uslugi.items():
        USLUGA_POMOCNICZA.labels(usluga=usluga).set(int(dziala))


async def odswiezaj_stan(settings: Settings, database: Database, zatrzymaj: asyncio.Event) -> None:
    """Pętla odświeżania gauge'ów do ``zatrzymaj``; błąd jednego odświeżenia trafia do dziennika."""
    while not zatrzymaj.is_set():
        try:
            ustaw_gauge(await zbierz_stan(settings, database))
        except Exception:  # noqa: BLE001 - metryki nie mogą zatrzymać procesu roboczego
            logger.exception("Nie udało się odświeżyć metryk stanu")
            USLUGA_POMOCNICZA.labels(usluga="postgres").set(0)
        with contextlib.suppress(TimeoutError):
            await asyncio.wait_for(zatrzymaj.wait(), ODSWIEZANIE_CO_SEKUND)


async def sprawdz_baze(database: Database) -> bool:
    """``SELECT 1`` na bazie — wspólny składnik punktu gotowości i sondy."""
    try:
        async with database.engine.connect() as polaczenie:
            await polaczenie.execute(text("SELECT 1"))
    except Exception:  # noqa: BLE001 - wynik sondy
        return False
    return True

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
