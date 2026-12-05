# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/api/auth.py
# Responsibility:   Implements auth.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Logowanie kontem Nexus Home, sesje Nexusa w bazie, klucze urządzeń, ochrona CSRF.

Konta istnieją wyłącznie w Nexus Home. Witryna loguje kodem autoryzacji z PKCE (``nexus.home.login``),
a sesja to losowy token w ciasteczku ``HttpOnly`` — w bazie wyłącznie jego skrót SHA-256 i zaszyfrowany
refresh token Home (``nexus.home.sessions``). Żądania zmieniające stan wymagają nagłówka ``X-Nexus-Request``
(niedostępnego dla formularzy innych witryn).
"""

from __future__ import annotations

import hashlib
import ipaddress
import logging
import time
import uuid
from collections import deque
from collections.abc import Callable
from datetime import timedelta
from typing import Any
from urllib.parse import parse_qs, quote, urlencode, urlsplit

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.responses import RedirectResponse
from sqlalchemy import select

from nexus import audit as audyt
from nexus.api import scopes as zakresy
from nexus.cloud_accounts import BladKontaChmury, KontoChmury, konto_chmury, konto_wedlug_planu
from nexus.db import ADMIN_OWNER, Database, DeviceToken, UserSession, utcnow
from nexus.home import accounts as konta
from nexus.home import login as logowanie
from nexus.home import logout as wylogowanie
from nexus.home import sessions as sesje
from nexus.home.asset import sprawdz_token_dostepu, token_z_naglowka
from nexus.home.client import BladHome
from nexus.logging_setup import ustaw_kontekst

#: Domyślna nazwa ciasteczka sesji; obowiązująca pochodzi z ustawień (``DANACO_NEXUS_1_COOKIE_NAME``).
COOKIE_NAME = "nexus_session"
CSRF_HEADER = "x-nexus-request"
SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})
#: Ciasteczko z ``state`` logowania w toku: powrót z Home musi trafić do tej samej przeglądarki.
CIASTECZKO_LOGOWANIA = "nexus_logowanie_home"
SCIEZKA_LOGOWANIA = "/api/auth/home"
KAMPANIA = frozenset({"utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "z"})
NAZWA_ADMINISTRATORA = "Administrator"

router = APIRouter(prefix="/api/auth", tags=["auth"])
#: Największy przyjmowany `logout_token` (JWT z kilkoma roszczeniami ma poniżej 2 KB).
MAX_BAJTOW_WYLOGOWANIA = 16_384
logger = logging.getLogger(__name__)


def token_hash(token: str) -> str:
    """Skrót tokenu sesji przechowywany w bazie."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def nazwa_ciasteczka(request: Request) -> str:
    """Nazwa ciasteczka sesji tego etapu (``DANACO_NEXUS_1_COOKIE_NAME``; przedsionek ma własną)."""
    return request.app.state.settings.cookie_name


def token_sesji(request: Request) -> str:
    """Token sesji z ciasteczka tego etapu (pusty, gdy go nie ma)."""
    return request.cookies.get(nazwa_ciasteczka(request), "")


class LoginThrottle:
    """Limit nieudanych prób w oknie czasu dla klucza (adres IP albo login).

    Pamięta wyłącznie klucze z próbami w oknie: sprawdzenie nie zakłada wpisu, wygasłe znikają.
    """

    def __init__(
        self, attempts: int, window_seconds: int = 900, zegar: Callable[[], float] = time.monotonic
    ) -> None:
        self._attempts = attempts
        self._window = window_seconds
        self._zegar = zegar
        self._failures: dict[str, deque[float]] = {}
        self._przeglad_po = zegar() + window_seconds

    def __len__(self) -> int:
        return len(self._failures)

    def _recent(self, key: str) -> deque[float] | None:
        entries = self._failures.get(key)
        if entries is None:
            return None
        cutoff = self._zegar() - self._window
        while entries and entries[0] < cutoff:
            entries.popleft()
        if not entries:
            del self._failures[key]
            return None
        return entries

    def _przejrzyj(self) -> None:
        teraz = self._zegar()
        if teraz < self._przeglad_po:
            return
        self._przeglad_po = teraz + self._window
        for key in list(self._failures):
            self._recent(key)

    def blocked(self, key: str) -> bool:
        entries = self._recent(key)
        return entries is not None and len(entries) >= self._attempts

    def failure(self, key: str) -> None:
        self._przejrzyj()
        entries = self._recent(key)
        if entries is None:
            entries = self._failures[key] = deque(maxlen=max(1, self._attempts))
        entries.append(self._zegar())

    def success(self, key: str) -> None:
        self._failures.pop(key, None)


def sprawdz_naglowek(request: Request) -> None:
    """Ochrona CSRF punktów bez sesji: żądanie musi pochodzić z aplikacji (nagłówek ``X-Nexus-Request``)."""
    if request.headers.get(CSRF_HEADER) != "1":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Brak nagłówka żądania aplikacji.")


# Odwrotne proxy wdrożenia (Caddy) stoi na tej samej maszynie i łączy się z API po pętli
# zwrotnej, więc tylko stamtąd nagłówek ``X-Forwarded-For`` może pochodzić od proxy.
SIECI_PROXY = tuple(ipaddress.ip_network(zapis) for zapis in ("127.0.0.0/8", "::1/128"))


def _proxy_zaufane(adres: str) -> bool:
    """Czy żądanie przyszło od własnego proxy, czyli z pętli zwrotnej tej maszyny."""
    try:
        return any(ipaddress.ip_address(adres) in siec for siec in SIECI_PROXY)
    except ValueError:
        return False


def client_ip(request: Request) -> str:
    """Adres klienta odporny na podszycie nagłówkiem ``X-Forwarded-For``.

    Nagłówek liczy się wyłącznie w żądaniu z pętli zwrotnej i brany jest jego ostatni wpis –
    ten dopisuje proxy z adresu, który samo zobaczyło. Wpisy wcześniejsze przysyła klient,
    więc ufanie pierwszemu pozwalało obejść licznik logowań i tempo
    piaskownicy jednym nagłówkiem.
    """
    peer = request.client.host if request.client else ""
    if not _proxy_zaufane(peer):
        return peer or "?"
    wpisy = [wpis.strip() for wpis in request.headers.get("x-forwarded-for", "").split(",") if wpis.strip()]
    return wpisy[-1][:64] if wpisy else peer


DEVICE_TOKEN_PREFIX = "nxd_"


def klucz_wygasl(record: DeviceToken) -> bool:
    """Czy klucz urządzenia ma termin i ten termin minął (klucz bez terminu nie wygasa)."""
    return record.expires_at is not None and record.expires_at <= utcnow()


def klucz_w_trybie_ostrzegawczym(settings: Any, record: DeviceToken) -> bool:
    """Czy przekroczenie terminu albo zakresu tego klucza zostaje tylko zapisane w audycie (nie odrzucone)."""
    return bool(settings.klucze_ostrzegaj and record.tryb_ostrzegawczy)


#: Ostrzeżenia trybu ostrzegawczego zapisujemy najwyżej raz na godzinę dla pary (klucz, przedmiot).
_OSTRZEZENIA_CO_S = 3600.0
_ostrzezenia: dict[tuple[str, str], float] = {}


async def ostrzez_o_kluczu(request: Request, record: DeviceToken, przedmiot: str) -> None:
    """Wpis ``klucz_ostrzezenie`` w audycie: klucz przekroczył termin albo zakres, ale został
    przepuszczony."""
    teraz = time.monotonic()
    para = (str(record.id), przedmiot.split(":")[0])
    if teraz - _ostrzezenia.get(para, -_OSTRZEZENIA_CO_S) < _OSTRZEZENIA_CO_S:
        return
    _ostrzezenia[para] = teraz
    await audyt.zapisz(
        request.app.state.database,
        dzialanie=audyt.KLUCZ_OSTRZEZENIE,
        podmiot_rodzaj="urzadzenie",
        podmiot_id=str(record.id),
        owner_id=record.owner_id,
        przedmiot=przedmiot,
        wynik="ok",
        adres=client_ip(request),
        szczegoly={"sciezka": request.url.path[:200], "rodzaj": record.kind, "tryb": "ostrzegawczy"},
    )


async def device_session(request: Request) -> UserSession | None:
    """Sesja urządzenia z nagłówka ``Authorization: Bearer nxd_…`` (lub ``None``)."""
    header = request.headers.get("authorization", "")
    if not header.lower().startswith("bearer "):
        return None
    token = header[7:].strip()
    if not token.startswith(DEVICE_TOKEN_PREFIX):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Nieprawidłowy klucz urządzenia.")
    database: Database = request.app.state.database
    async with database.session() as session:
        record = await session.scalar(select(DeviceToken).where(DeviceToken.token_hash == token_hash(token)))
    if (
        record is None
        or record.revoked
        or not await konta.konto_aktywne(request.app.state.settings, database, record.owner_id)
    ):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Klucz urządzenia jest nieważny lub cofnięty.")
    ostrzegaj = klucz_w_trybie_ostrzegawczym(request.app.state.settings, record)
    if klucz_wygasl(record):
        if not ostrzegaj:
            raise HTTPException(
                status.HTTP_401_UNAUTHORIZED, "Klucz urządzenia wygasł. Wydaj nowy w module Urządzenia."
            )
        await ostrzez_o_kluczu(request, record, "termin")
    try:
        zakresy.sprawdz(request, zakresy.odczytaj(record.scope, record.kind))
    except HTTPException as blad:
        if not ostrzegaj or blad.status_code != status.HTTP_403_FORBIDDEN:
            raise
        await ostrzez_o_kluczu(request, record, f"zakres:{zakresy.wymagany_zakres(request.url.path) or '?'}")
    if record.last_used_at is None or (utcnow() - record.last_used_at) > timedelta(minutes=5):
        async with database.session() as session:
            biezacy = await session.get(DeviceToken, record.id)
            if biezacy is not None:
                biezacy.last_used_at = utcnow()
    request.state.device = {
        "id": str(record.id),
        "name": record.name,
        "kind": record.kind,
        # Klucz w trybie ostrzegawczym nie ogranicza narzędzi agenta (jak nie ogranicza API): inaczej
        # działający klient
        # straciłby pocztę, kalendarz albo chmurę w rozmowie jeszcze przed egzekwowaniem zakresów.
        "scope": ""
        if ostrzegaj
        else zakresy.zapisz(tuple(sorted(zakresy.odczytaj(record.scope, record.kind)))),
    }
    request.state.podmiot = ("urzadzenie", str(record.id))
    ustaw_kontekst(device_id=record.id)
    now = utcnow()
    return UserSession(
        token_hash=f"device:{record.id}",
        owner_id=record.owner_id,
        created_at=now,
        expires_at=now + timedelta(days=1),
        last_seen_at=now,
    )


def oidc_zakres(zakres: str) -> Callable[[Request], None]:
    """Zależność routera, który przyjmuje token Nexus One z zakresem ``zakres`` obok sesji.

    Musi stać przed ``require_session``; routery bez niej odrzucają każdy token JWT.
    """

    def oznacz(request: Request) -> None:
        request.state.oidc_zakres = zakres

    return oznacz


async def sesja_tokenu(request: Request) -> UserSession:
    """Sesja konta z tokenu Nexus One; zakres wyznacza router (``oidc_zakres``)."""
    zakres = getattr(request.state, "oidc_zakres", "")
    if not zakres:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Ten punkt nie przyjmuje tokenów aplikacji.")
    token = await sprawdz_token_dostepu(request, zakres)
    teraz = utcnow()
    return UserSession(
        token_hash=f"oidc:{token.rodzina_id}",
        owner_id=token.owner_id,
        created_at=teraz,
        expires_at=teraz + timedelta(minutes=15),
        last_seen_at=teraz,
    )


async def require_session(request: Request) -> UserSession:
    """Zależność FastAPI: wymaga ważnej sesji (i nagłówka CSRF dla zmian stanu).

    Urządzenia (Android, Desktop, rozszerzenie) uwierzytelniają się kluczem w nagłówku
    ``Authorization`` – takie żądania nie korzystają z ciasteczek, więc nie wymagają CSRF.
    Token Nexus One (``eyJ…``) działa tylko w routerach z ``oidc_zakres`` i też nie wymaga CSRF.
    Sesja przeglądarki co kilka minut potwierdza logowanie w Home (``sesje.sprawdz``).
    """
    if token_z_naglowka(request) is not None:
        sesja = await sesja_tokenu(request)
        request.state.podmiot = ("aplikacja", sesja.token_hash.removeprefix("oidc:"))
        return sesja
    device = await device_session(request)
    if device is not None:
        return device
    token = token_sesji(request)
    if not token:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wymagane logowanie.")
    database: Database = request.app.state.database
    async with database.session() as session:
        record = await session.get(UserSession, token_hash(token))
    wygasla = HTTPException(status.HTTP_401_UNAUTHORIZED, "Sesja wygasła – zaloguj się ponownie.")
    if record is None or record.expires_at < utcnow():
        raise wygasla
    if not await sesje.sprawdz(request.app.state.settings, database, record):
        raise wygasla
    if (utcnow() - record.last_seen_at) > timedelta(minutes=5):
        async with database.session() as session:
            biezacy = await session.get(UserSession, record.token_hash)
            if biezacy is not None:
                biezacy.last_seen_at = utcnow()
    if request.method not in SAFE_METHODS and request.headers.get(CSRF_HEADER) != "1":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Brak nagłówka żądania aplikacji.")
    request.state.podmiot = ("sesja", record.token_hash[:16])
    return record


async def audytuj(
    request: Request,
    dzialanie: str,
    owner: uuid.UUID | None,
    przedmiot: str = "",
    wynik: str = "ok",
    szczegoly: dict[str, Any] | None = None,
) -> None:
    """Dopisuje do dziennika audytowego działanie wykonane w tym żądaniu (podmiot z uwierzytelnienia)."""
    rodzaj, identyfikator = getattr(request.state, "podmiot", ("system", ""))
    await audyt.zapisz(
        request.app.state.database,
        dzialanie=dzialanie,
        podmiot_rodzaj=rodzaj,
        podmiot_id=identyfikator,
        owner_id=owner,
        przedmiot=przedmiot,
        wynik=wynik,
        adres=client_ip(request),
        szczegoly=szczegoly,
    )


async def wlasciciel(sesja: UserSession = Depends(require_session)) -> uuid.UUID:
    """Konto, do którego należą rozmowy, pliki i przebiegi obsługiwane w tym żądaniu."""
    return sesja.owner_id


async def require_admin(sesja: UserSession = Depends(require_session)) -> UserSession:
    """Zależność FastAPI: sesja właściciela instalacji (konto ``DANACO_NEXUS_1_ADMIN_SUB``), nie dowolnego
    konta."""
    if sesja.owner_id != ADMIN_OWNER:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Ta część panelu jest dostępna tylko dla administratora instalacji."
        )
    return sesja


def _ciasteczko_sesji(response: Response, settings: Any, token: str, czas: timedelta) -> None:
    """Ustawia ciasteczko sesji po logowaniu kontem Home."""
    response.set_cookie(
        settings.cookie_name,
        token,
        max_age=int(czas.total_seconds()),
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path="/",
        # Z domeną nadrzędną ciasteczko trafia też do chmury (logowanie jednokrotne).
        domain=settings.cookie_domain or None,
    )


def _domena(request: Request) -> str | None:
    domena = request.app.state.settings.cookie_domain.lstrip(".")
    host = request.url.hostname or ""
    return domena if domena and (host == domena or host.endswith(f".{domena}")) else None


def _na_ekran_logowania(kod: str, dalej: str = "/") -> RedirectResponse:
    return RedirectResponse(f"/zaloguj?blad={kod}&next={quote(dalej, safe='')}", status_code=302)


@router.get("/home/zaloguj", include_in_schema=False)
async def zaloguj_home(request: Request, next: str = "/") -> Response:
    """Logowanie kontem Home; ``state`` w domenie nadrzędnej (strona ``nexus.`` wraca na ``app.``)."""
    settings = request.app.state.settings
    if not (settings.home_url and settings.public_url):
        return _na_ekran_logowania("niedostepne", next)
    adres, stan = await logowanie.rozpocznij(settings, request.app.state.database, next)
    odpowiedz = RedirectResponse(adres, status_code=302, headers={"Cache-Control": "no-store"})
    odpowiedz.set_cookie(
        CIASTECZKO_LOGOWANIA,
        stan,
        max_age=int(logowanie.CZAS_LOGOWANIA.total_seconds()),
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path=SCIEZKA_LOGOWANIA,
        domain=_domena(request),
    )
    return odpowiedz


@router.get("/home/powrot", include_in_schema=False)
async def powrot_home(request: Request) -> Response:
    """Powrót z Home: sesja Nexusa dla przestrzeni konta i przejście pod zapamiętany adres."""
    settings = request.app.state.settings
    database: Database = request.app.state.database
    parametry = dict(request.query_params)
    try:
        wynik = await logowanie.dokoncz(
            settings, database, parametry, request.cookies.get(CIASTECZKO_LOGOWANIA, "")
        )
    except logowanie.BladLogowania as blad:
        logger.info("Logowanie kontem Nexus Home nieudane: %s", blad.kod)
        odmowa = _na_ekran_logowania(blad.kod, blad.dalej)
        odmowa.delete_cookie(CIASTECZKO_LOGOWANIA, path=SCIEZKA_LOGOWANIA, domain=_domena(request))
        return odmowa
    token = sesje.nowy_token()
    czas = timedelta(days=settings.session_days)
    await sesje.zaloz(
        settings,
        database,
        konta.przestrzen(settings, wynik.sub),
        token_hash(token),
        czas,
        client_ip(request),
        request.headers.get("user-agent", ""),
        wynik.tokeny,
    )
    odpowiedz = RedirectResponse(wynik.dalej, status_code=302, headers={"Cache-Control": "no-store"})
    odpowiedz.delete_cookie(CIASTECZKO_LOGOWANIA, path=SCIEZKA_LOGOWANIA, domain=_domena(request))
    _ciasteczko_sesji(odpowiedz, settings, token, czas)
    return odpowiedz


@router.get("/home/konto", include_in_schema=False)
async def konto_home(request: Request) -> Response:
    """Panel konta w Nexus Home: profil, hasło, plan, płatności i grupa."""
    return RedirectResponse(f"{request.app.state.settings.home_url.rstrip('/')}/account", status_code=302)


@router.post("/home/wylogowanie-zaplecza", include_in_schema=False)
async def wylogowanie_zaplecza(request: Request) -> Response:
    """Back-channel logout z Nexus Home (OpenID Connect Back-Channel Logout 1.0, umowa kont).

    Bez sesji i bez nagłówka ``X-Nexus-Request``: żądanie wysyła serwer Home, a jego prawdziwość wynika z
    podpisu
    ``logout_token``. 200 po przyjęciu, 400 po odrzuceniu (Home wtedy nie ponawia).
    """
    tresc = (await request.body())[:MAX_BAJTOW_WYLOGOWANIA]
    pola = parse_qs(tresc.decode("utf-8", errors="replace"))
    token = (pola.get("logout_token") or [""])[0]
    naglowki = {"Cache-Control": "no-store"}
    if not token:
        return Response('{"error":"invalid_request"}', 400, naglowki, "application/json")
    try:
        await wylogowanie.przyjmij(request.app.state.settings, request.app.state.database, token)
    except wylogowanie.OdrzuconeWylogowanie as blad:
        logger.info("Wylogowanie zaplecza odrzucone: %s", blad)
        return Response('{"error":"invalid_request"}', 400, naglowki, "application/json")
    return Response(status_code=200, headers=naglowki)


@router.get("/home/zaloz-konto", include_in_schema=False)
async def zaloz_konto_home(request: Request) -> Response:
    """Zakładanie konta w Home z powrotem do logowania Nexusa (adres z DANACO_NEXUS_1_HOME_RETURN_ALLOWED)."""
    settings = request.app.state.settings
    adres = f"{settings.home_url.rstrip('/')}/create-account"
    parametry = {}
    if settings.public_url:
        parametry["next"] = f"{settings.public_url.rstrip('/')}/api/auth/home/zaloguj"
    parametry |= {nazwa: tekst[:200] for nazwa, tekst in request.query_params.items() if nazwa in KAMPANIA}
    if parametry:
        adres = f"{adres}?{urlencode(parametry, quote_via=quote, safe='')}"
    return RedirectResponse(adres, status_code=302)


@router.post("/logout")
async def logout(
    request: Request, response: Response, _: UserSession = Depends(require_session)
) -> dict[str, Any]:
    """Wylogowanie z Nexusa; ``wyloguj`` to adres wylogowania w Home (pusty dla administratora bez Home)."""
    database: Database = request.app.state.database
    id_token = await sesje.zakoncz(database, token_hash(token_sesji(request)))
    settings = request.app.state.settings
    response.delete_cookie(settings.cookie_name, path="/", domain=settings.cookie_domain or None)
    return {"ok": True, "wyloguj": logowanie.adres_wylogowania(settings, id_token)}


SSO_USER_HEADER = "X-Nexus-User"
CLOUD_LOGIN_PATHS = frozenset({"/login", "/index.php/login"})


async def _sesja_ciasteczka(request: Request) -> UserSession | None:
    """Nieprzeterminowana sesja z ciasteczka (dowolne konto) albo ``None``."""
    token = token_sesji(request)
    if not token:
        return None
    database: Database = request.app.state.database
    async with database.session() as session:
        record = await session.get(UserSession, token_hash(token))
    if record is None or record.expires_at < utcnow():
        return None
    # Sesja cofnięta w Home nie może dalej wpuszczać do chmury.
    return record if await sesje.sprawdz(request.app.state.settings, database, record) else None


async def _konto_chmury_sesji(request: Request, sesja: UserSession) -> KontoChmury | None:
    """Konto Nextcloud sesji klienta; istniejące bez pytania Home, nowe według planu."""
    settings = request.app.state.settings
    konto = konto_chmury(settings, sesja.owner_id)
    if konto is not None or sesja.owner_id == ADMIN_OWNER:
        return konto
    try:
        return await konto_wedlug_planu(settings, request.app.state.database, sesja.owner_id)
    except (BladKontaChmury, BladHome, httpx.HTTPError, OSError) as blad:
        logger.warning("Logowanie jednokrotne: konto chmury %s niedostępne: %s", sesja.owner_id, blad)
        return None


@router.get("/sso", include_in_schema=False)
async def sso(request: Request) -> Response:
    """Logowanie jednokrotne do chmury osobistej (wywoływane przez ``forward_auth`` Caddy).

    Nagłówek ``X-Nexus-User`` z kontem technicznym Nextcloud wydaje wyłącznie sesja administratora
    instalacji. Sesja konta klienta wchodzi na własne konto Nextcloud: istniejące albo zakładane przy
    pierwszym wejściu, gdy plan obejmuje synchronizację. Plan bez synchronizacji albo błąd zakładania
    konta — 204 bez nagłówka, czyli własne logowanie chmury. Bez sesji strona logowania chmury
    przekierowuje do Nexusa.
    """
    settings = request.app.state.settings
    sesja = await _sesja_ciasteczka(request)
    if sesja is not None and sesja.owner_id == ADMIN_OWNER:
        return Response(
            status_code=status.HTTP_204_NO_CONTENT, headers={SSO_USER_HEADER: settings.chmura_user}
        )
    konto = await _konto_chmury_sesji(request, sesja) if sesja is not None else None
    if konto is not None:
        return Response(status_code=status.HTTP_204_NO_CONTENT, headers={SSO_USER_HEADER: konto.uid})
    original = urlsplit(request.headers.get("x-forwarded-uri", "/"))
    direct = "direct=1" in original.query.split("&")
    if sesja is None and original.path in CLOUD_LOGIN_PATHS and not direct and settings.public_url:
        return Response(
            status_code=status.HTTP_302_FOUND,
            headers={"Location": f"{settings.public_url.rstrip('/')}/?next=cloud"},
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/me")
async def me(request: Request, sesja: UserSession = Depends(require_session)) -> dict[str, str]:
    """Nazwa zalogowanego konta (z Home), adres chmury osobistej (pusty, gdy brak).

    Adres chmury dostaje właściciel instalacji i konto z własnym kontem Nextcloud (plan z synchronizacją).
    """
    settings = request.app.state.settings
    database: Database = request.app.state.database
    sub = konta.konto_home(settings, sesja.owner_id)
    wpis = await konta.pobierz(database, sub) if sub is not None else None
    if sesja.owner_id == ADMIN_OWNER:
        nazwa = (wpis.nazwa or wpis.email) if wpis is not None else ""
        return {
            "username": nazwa or NAZWA_ADMINISTRATORA,
            "cloud_url": settings.chmura_public_url,
        }
    if wpis is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Konto nie istnieje – zaloguj się ponownie.")
    chmura = konto_chmury(settings, sesja.owner_id)
    return {
        "username": wpis.nazwa or wpis.email,
        "cloud_url": settings.chmura_public_url if chmura else "",
    }

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
