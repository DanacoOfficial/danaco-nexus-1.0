# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/account_directory.py
# Responsibility:   Implements account_directory.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Interfejs kont dla Nexus Home: dane konta, sesja, token dostępu, zgody zakupu, hasło i wiadomość.

Plany, płatności i trasy Home (``platnosci``, ``lejek``, ``plany_reczne``, ``przeniesienie_planow``,
``zachowanie_danych``, ``dostep``, ``aplikacje``, ``api/{platnosci,rodzina_firma,administracja,dostep}``)
nie importują modeli ani modułów kont, tylko ten moduł. W jednym procesie funkcje czytają wspólną bazę
(``nexus_accounts.directory``); gdy Home ma ``accounts_url`` i klucz wewnętrznego API, ``connect``
przełącza je na wywołania programu kont (``/internal/accounts-program/…``). Argument ``session`` dotyczy
wtedy tylko bazy Home.
"""

from __future__ import annotations

import uuid
from typing import Any

import httpx
from fastapi import HTTPException, Request, status
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_accounts import accounts as konta
from nexus_accounts import directory
from nexus_accounts.api.auth import SAFE_METHODS, client_ip, grupa_adresu
from nexus_accounts.consents import wymagaj_zgod_przy_zakupie
from nexus_accounts.directory import KontoKlienta, SesjaKonta
from nexus_accounts.oidc.clients import APLIKACJE
from nexus_accounts.oidc.tokens import sprawdz_token_dostepu
from nexus_home import account_events
from nexus_home.db import Database
from nexus_home.models.events_app import TYP_DANE_PONAD_PLAN
from nexus_home.service_auth import BAD_SIGNATURE, InternalClient, ServiceError

__all__ = [
    "APLIKACJE",
    "MAX_HASLO",
    "TYP_DANE_PONAD_PLAN",
    "KontoKlienta",
    "connect",
    "disconnect",
    "identyfikatory_w_domenie",
    "konta_z_dawnym_planem",
    "konto",
    "konto_po_adresie",
    "konto_z_powierzeniem",
    "liczba_kont",
    "potwierdz_haslo",
    "token_dostepu",
    "usun_konto",
    "wymagaj_konta",
    "wymagaj_zgod_przy_zakupie",
    "wyslij_raz",
    "zapisz_zgody_zakupu",
    "zglos_aplikacjom",
    "zmien_dawny_plan",
]

PREFIX = "/internal/accounts-program"
MAX_HASLO = konta.MAX_HASLO
# Odmowy programu kont przekazywane klientowi Home bez zmian (sesja, token, limit prób).
PRZEKAZYWANE = frozenset({401, 403, 429})
_client: InternalClient | None = None


def connect(client: InternalClient | None) -> None:
    """Kieruje funkcje modułu do programu kont (``None`` — z powrotem do wspólnej bazy)."""
    global _client
    _client = client


def disconnect() -> None:
    connect(None)


async def _account_or_none(sciezka: str, params: dict[str, Any] | None = None) -> KontoKlienta | None:
    assert _client is not None
    odpowiedz = await _client.request("GET", f"{PREFIX}{sciezka}", params=params)
    if odpowiedz.status_code == 404:
        return None
    if not odpowiedz.is_success:
        raise account_events.UslugaNiedostepna(account_events.NIEDOSTEPNE)
    return KontoKlienta.from_json(odpowiedz.json())


def _detail(odpowiedz: httpx.Response) -> str:
    try:
        return str(odpowiedz.json().get("detail", ""))
    except (ValueError, AttributeError):
        return ""


async def _odpowiedz(metoda: str, sciezka: str, **opcje: Any) -> httpx.Response:
    """Odpowiedź programu kont dla trasy Home; odmowy 401, 403 i 429 jako ``HTTPException``, awaria — 503."""
    assert _client is not None
    try:
        odpowiedz = await _client.request(metoda, f"{PREFIX}{sciezka}", **opcje)
    except ServiceError:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, account_events.NIEDOSTEPNE) from None
    opis = _detail(odpowiedz)
    if odpowiedz.status_code in PRZEKAZYWANE and opis != BAD_SIGNATURE:
        wyzwanie = odpowiedz.headers.get("WWW-Authenticate")
        naglowki = {"WWW-Authenticate": wyzwanie} if wyzwanie else None
        raise HTTPException(odpowiedz.status_code, opis, headers=naglowki)
    return odpowiedz


async def _json(metoda: str, sciezka: str, **opcje: Any) -> Any:
    odpowiedz = await _odpowiedz(metoda, sciezka, **opcje)
    if not odpowiedz.is_success:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, account_events.NIEDOSTEPNE)
    return odpowiedz.json()


async def wymagaj_konta(request: Request) -> KontoKlienta:
    """Zależność FastAPI tras Home: konto ważnej sesji z ciasteczka (i nagłówek CSRF przy zmianach stanu)."""
    token = request.cookies.get(request.app.state.settings.cookie_name, "")
    if _client is None:
        sesja = await directory.session_account(request.app.state.database, token)
    else:
        wynik = await _json("POST", "/session", json={"token": token})
        sesja = SesjaKonta(KontoKlienta.from_json(wynik["konto"]), bool(wynik["haslo_do_zmiany"]))
    if request.method not in SAFE_METHODS:
        konta.sprawdz_naglowek(request)
    if sesja.haslo_do_zmiany and request.url.path not in konta.TRASY_PRZY_ZMIANIE_HASLA:
        raise HTTPException(status.HTTP_403_FORBIDDEN, konta.HASLO_POCZATKOWE)
    return sesja.konto


async def token_dostepu(request: Request) -> uuid.UUID:
    """Konto access tokenu z nagłówka ``Authorization`` (każdy odbiorca Nexusa); odmowa 401 albo 403."""
    if _client is None:
        return (await sprawdz_token_dostepu(request, None, odbiorca=None)).owner_id
    naglowek = request.headers.get("Authorization")
    wynik = await _json("GET", "/token-access", headers={"Authorization": naglowek} if naglowek else None)
    return uuid.UUID(wynik["sub"])


async def konto_z_powierzeniem(
    database: Database, konto_id: uuid.UUID
) -> tuple[KontoKlienta | None, dict[str, str] | None]:
    """Konto i ostatnia akceptacja umów powierzenia (``None``, gdy jej nie ma albo konta nie ma)."""
    if _client is None:
        async with database.session() as session:
            konto_klienta = await directory.account(session, konto_id)
            if konto_klienta is None:
                return None, None
            return konto_klienta, await directory.entrustment(session, konto_id)
    odpowiedz = await _odpowiedz("GET", f"/accounts/{konto_id}/entrustment")
    if odpowiedz.status_code == 404:
        return None, None
    if not odpowiedz.is_success:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, account_events.NIEDOSTEPNE)
    wynik = odpowiedz.json()
    return KontoKlienta.from_json(wynik["konto"]), wynik["powierzenie"]


async def zapisz_zgody_zakupu(database: Database, konto_id: uuid.UUID, kwota_brutto_gr: int | None) -> None:
    """Zgody przed kasą w rejestrze zgód programu kont."""
    if _client is None:
        await directory.record_purchase_consents(database, konto_id, kwota_brutto_gr)
        return
    await _json("POST", f"/accounts/{konto_id}/consents-purchase", json={"kwota_brutto_gr": kwota_brutto_gr})


async def potwierdz_haslo(request: Request, konto_id: uuid.UUID, haslo: str, licznik: str) -> bool:
    """Hasło konta z trwałym limitem nieudanych prób ``licznik`` dla adresu klienta (429 po przekroczeniu)."""
    adres = grupa_adresu(client_ip(request))
    if _client is None:
        prob = request.app.state.settings.login_attempts_per_15_min
        database = request.app.state.database
        return await directory.check_password(database, konto_id, haslo, licznik, adres, prob)
    tresc = {"haslo": haslo, "licznik": licznik, "adres": adres}
    return bool((await _json("POST", f"/accounts/{konto_id}/password", json=tresc))["zgodne"])


async def konto(session: AsyncSession, konto_id: uuid.UUID) -> KontoKlienta | None:
    if _client is None:
        return await directory.account(session, konto_id)
    return await _account_or_none(f"/accounts/{konto_id}")


async def konto_po_adresie(session: AsyncSession, email: str) -> KontoKlienta | None:
    if _client is None:
        return await directory.account_by_email(session, email)
    return await _account_or_none("/account", {"email": email})


async def identyfikatory_w_domenie(session: AsyncSession, domena: str) -> set[str]:
    """Identyfikatory (tekst) kont z adresem ``@<domena>``."""
    if _client is None:
        return await directory.ids_in_domain(session, domena)
    wynik = await _client.call("GET", f"{PREFIX}/domain", params={"domena": domena})
    return set(wynik["identyfikatory"])


async def liczba_kont(session: AsyncSession, *, tylko_aktywowane: bool = False) -> int:
    if _client is None:
        return await directory.count_accounts(session, tylko_aktywowane=tylko_aktywowane)
    wynik = await _client.call("GET", f"{PREFIX}/count", params={"tylko_aktywowane": tylko_aktywowane})
    return int(wynik["liczba"])


async def zmien_dawny_plan(session: AsyncSession, dawny: str, nowy: str) -> int:
    """Zmienia kod planu w dawnej kolumnie ``plan`` kont (przejście na plany platformy); zwraca liczbę."""
    if _client is None:
        return await directory.change_legacy_plan(session, dawny, nowy)
    wynik = await _client.call("POST", f"{PREFIX}/legacy-plan", json={"dawny": dawny, "nowy": nowy})
    return int(wynik["liczba"])


async def konta_z_dawnym_planem(session: AsyncSession, plan: str, domena: str) -> list[uuid.UUID]:
    """Konta z kodem ``plan`` w dawnej kolumnie ``plan`` i adresem ``@<domena>``."""
    if _client is None:
        return await directory.accounts_with_legacy_plan(session, plan, domena)
    wynik = await _client.call("GET", f"{PREFIX}/legacy-plan", params={"plan": plan, "domena": domena})
    return [uuid.UUID(wartosc) for wartosc in wynik["identyfikatory"]]


async def usun_konto(session: AsyncSession, konto_id: uuid.UUID) -> bool:
    """Usuwa konto ze wszystkimi danymi kont; ``False``, gdy konta nie ma.

    Osobno: rozliczenia konta usuwają obsługi Home w bieżącej transakcji, a program kont dostaje
    ``bez_home=1`` i nie woła Home z powrotem.
    """
    if _client is None:
        return await directory.delete_account(session, konto_id)
    await account_events.konto_usuwane(session, konto_id)
    wynik = await _client.call("DELETE", f"{PREFIX}/accounts/{konto_id}", params={"bez_home": 1})
    return bool(wynik["usuniete"])


async def wyslij_raz(
    database: Database, klucz: str, kod: str, konto_id: uuid.UUID, zmienne: dict[str, Any]
) -> bool:
    """Kolejkuje wiadomość poczty systemowej do konta raz dla ``klucz``; adres i imię dopisuje z konta.

    Zwraca ``False``, gdy konta nie ma albo wiadomość o tym kluczu już jest w kolejce.
    """
    if _client is None:
        return await directory.send_once(database, klucz, kod, konto_id, zmienne)
    tresc = {"klucz": klucz, "kod": kod, "zmienne": zmienne}
    wynik = await _client.call("POST", f"{PREFIX}/accounts/{konto_id}/message", json=tresc)
    return bool(wynik["zakolejkowana"])


async def zglos_aplikacjom(
    session: AsyncSession, typ: str, konto_id: uuid.UUID, tresc: dict[str, Any], okres: str = ""
) -> int:
    """Zdarzenie konta dla aplikacji (Nexus, Nexus Mail); w jednym procesie w bieżącej transakcji."""
    if _client is None:
        return await directory.notify_apps(session, typ, konto_id, tresc, okres)
    dane = {"typ": typ, "tresc": tresc, "okres": okres}
    wynik = await _client.call("POST", f"{PREFIX}/accounts/{konto_id}/event", json=dane)
    return int(wynik["liczba"])

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
