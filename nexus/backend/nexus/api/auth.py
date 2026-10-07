"""Logowanie kontem Nexus Home, sesje Nexusa w bazie, klucze urządzeń, ochrona CSRF.

Konta istnieją wyłącznie w Nexus Home. Witryna loguje kodem autoryzacji z PKCE (``nexus.home.logowanie``),
a sesja to losowy token w ciasteczku ``HttpOnly`` — w bazie wyłącznie jego skrót SHA-256 i zaszyfrowany
refresh token Home (``nexus.home.sesje``). Żądania zmieniające stan wymagają nagłówka ``X-Nexus-Request``
(niedostępnego dla formularzy innych witryn).
"""

from __future__ import annotations

import asyncio
import hashlib
import ipaddress
import logging
import time
import uuid
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass
from datetime import timedelta
from pathlib import Path
from typing import Any
from urllib.parse import quote, urlsplit

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from fastapi.responses import RedirectResponse
from sqlalchemy import select

from nexus.chmura_konta import konto_chmury
from nexus.db import ADMIN_OWNER, Database, DeviceToken, UserSession, utcnow
from nexus.home import klient, konta, logowanie, sesje
from nexus.home.zasob import sprawdz_token_dostepu, token_z_naglowka
from nexus.models.konta_home import KontoHome

#: Domyślna nazwa ciasteczka sesji; obowiązująca pochodzi z ustawień (``NEXUS_COOKIE_NAME``).
COOKIE_NAME = "nexus_session"
CSRF_HEADER = "x-nexus-request"
SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})
#: Ciasteczko z ``state`` logowania w toku: powrót z Home musi trafić do tej samej przeglądarki.
CIASTECZKO_LOGOWANIA = "nexus_logowanie_home"
SCIEZKA_LOGOWANIA = "/api/auth/home"
NAZWA_ADMINISTRATORA = "Administrator"

router = APIRouter(prefix="/api/auth", tags=["auth"])
logger = logging.getLogger(__name__)


def token_hash(token: str) -> str:
    """Skrót tokenu sesji przechowywany w bazie."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def nazwa_ciasteczka(request: Request) -> str:
    """Nazwa ciasteczka sesji tego etapu (``NEXUS_COOKIE_NAME``; przedsionek ma własną)."""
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
    więc ufanie pierwszemu pozwalało obejść licznik logowań, limit kont próbnych i tempo
    piaskownicy jednym nagłówkiem.
    """
    peer = request.client.host if request.client else ""
    if not _proxy_zaufane(peer):
        return peer or "?"
    wpisy = [wpis.strip() for wpis in request.headers.get("x-forwarded-for", "").split(",") if wpis.strip()]
    return wpisy[-1][:64] if wpisy else peer


DEVICE_TOKEN_PREFIX = "nxd_"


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
    if record.last_used_at is None or (utcnow() - record.last_used_at) > timedelta(minutes=5):
        async with database.session() as session:
            biezacy = await session.get(DeviceToken, record.id)
            if biezacy is not None:
                biezacy.last_used_at = utcnow()
    request.state.device = {"id": str(record.id), "name": record.name, "kind": record.kind}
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
        return await sesja_tokenu(request)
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
    return record


async def wlasciciel(sesja: UserSession = Depends(require_session)) -> uuid.UUID:
    """Konto, do którego należą rozmowy, pliki i przebiegi obsługiwane w tym żądaniu."""
    return sesja.owner_id


async def require_admin(sesja: UserSession = Depends(require_session)) -> UserSession:
    """Zależność FastAPI: sesja właściciela instalacji (konto ``NEXUS_ADMIN_SUB``), nie dowolnego konta."""
    if sesja.owner_id != ADMIN_OWNER:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Ta część panelu jest dostępna tylko dla administratora instalacji."
        )
    return sesja


def _ciasteczko_sesji(response: Response, settings: Any, token: str, czas: timedelta) -> None:
    """Ustawia ciasteczko sesji — identycznie dla logowania i dla konta próbnego."""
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


def _na_ekran_logowania(kod: str, dalej: str = "/") -> RedirectResponse:
    return RedirectResponse(f"/zaloguj?blad={kod}&next={quote(dalej, safe='')}", status_code=302)


@router.get("/home/zaloguj", include_in_schema=False)
async def zaloguj_home(request: Request, next: str = "/") -> Response:
    """Początek logowania kontem Nexus Home: przekierowanie na ``/oauth/authorize`` Home."""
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
        odmowa.delete_cookie(CIASTECZKO_LOGOWANIA, path=SCIEZKA_LOGOWANIA)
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
    odpowiedz.delete_cookie(CIASTECZKO_LOGOWANIA, path=SCIEZKA_LOGOWANIA)
    _ciasteczko_sesji(odpowiedz, settings, token, czas)
    return odpowiedz


@router.get("/home/konto", include_in_schema=False)
async def konto_home(request: Request) -> Response:
    """Panel konta w Nexus Home: profil, hasło, plan, płatności i grupa."""
    return RedirectResponse(f"{request.app.state.settings.home_url.rstrip('/')}/konto", status_code=302)


@router.get("/home/zaloz-konto", include_in_schema=False)
async def zaloz_konto_home(request: Request) -> Response:
    """Zakładanie konta w Home z powrotem do logowania Nexusa (adres z NEXUS_HOME_POWROT_DOZWOLONE)."""
    settings = request.app.state.settings
    adres = f"{settings.home_url.rstrip('/')}/zaloz-konto"
    if settings.public_url:
        powrot = f"{settings.public_url.rstrip('/')}/api/auth/home/zaloguj"
        adres = f"{adres}?next={quote(powrot, safe='')}"
    return RedirectResponse(adres, status_code=302)


def grupa_adresu(ip: str) -> str:
    """Adres, od którego liczy się limit kont próbnych: IPv4 cały, IPv6 — sieć /64.

    Operator daje zwykle jednemu łączu całą sieć /64, więc licznik po pełnym adresie IPv6
    obchodziłoby się zmianą ostatnich bitów adresu. Adres IPv4 zapisany w IPv6 liczy się jak IPv4.
    """
    try:
        adres = ipaddress.ip_address(ip)
    except ValueError:
        return ip
    if isinstance(adres, ipaddress.IPv6Address) and adres.ipv4_mapped is not None:
        return str(adres.ipv4_mapped)
    if isinstance(adres, ipaddress.IPv6Address):
        return str(ipaddress.IPv6Network(f"{adres}/64", strict=False))
    return str(adres)


def etap_licznika(settings: Any) -> str:
    """Znacznik etapu w kluczach Valkey: produkcja i przedsionek dzielą serwer Valkey.

    Pochodzi z katalogu danych etapu, więc nie wymaga osobnego ustawienia.
    """
    return hashlib.sha256(str(Path(settings.data_dir).resolve()).encode()).hexdigest()[:8]


class LicznikKontGoscia:
    """Ile kont próbnych wolno założyć z jednego adresu (IPv6: z sieci /64) na dobę.

    Licznik w pamięci procesu zerował się przy każdym wydaniu i był osobny dla każdego
    procesu API. Teraz żyje w Valkey (``INCR`` z czasem życia doby, klucz ze skrótem adresu
    z solą, osobny dla etapu), a bez Valkey — albo przy jego awarii — liczy konta próbne
    z adresu z ostatniej doby w bazie (sesje zapisują adres). Obie drogi przetrwają restart.
    """

    def __init__(
        self,
        ile: int,
        redis_url: str = "",
        etap: str = "",
        sol: str = "",
        okno_sekund: int = 86_400,
        klient: Any = None,
    ) -> None:
        self._ile = ile
        self._url = redis_url
        self._etap = etap
        self._sol = sol
        self._okno = okno_sekund
        self._klient: Any = klient

    def _klucz(self, ip: str) -> str:
        skrot = hashlib.sha256(f"{self._sol}|{grupa_adresu(ip)}".encode()).hexdigest()[:32]
        return f"nexus:goscie:{self._etap}:{skrot}"

    async def _z_valkey(self, ip: str) -> bool | None:
        """Rezerwacja w Valkey; ``None``, gdy Valkey nie jest ustawiony albo nie odpowiada."""
        if self._klient is None and not self._url:
            return None
        try:
            if self._klient is None:
                import redis.asyncio as redis

                self._klient = redis.from_url(self._url, socket_timeout=2, socket_connect_timeout=2)
            klucz = self._klucz(ip)
            # Zwiększenie i czas życia w jednej transakcji; EXPIRE NX nadaje go tylko kluczowi bez
            # wygaśnięcia, więc licznik zawsze wygasa (inaczej adres byłby zablokowany na zawsze),
            # także taki, który stracił czas życia wcześniej.
            async with self._klient.pipeline(transaction=True) as potok:
                potok.incr(klucz)
                potok.expire(klucz, self._okno, nx=True)
                licznik, _ = await potok.execute()
            return int(licznik) <= self._ile
        except Exception as blad:  # noqa: BLE001 - awaria Valkey: liczy baza
            logger.warning(
                "Licznik kont próbnych: Valkey niedostępny (%s) — liczy baza.", blad.__class__.__name__
            )
            return None

    async def _z_bazy(self, database: Database, ip: str) -> bool:
        """Konta próbne założone z tego adresu (grupy adresów) w oknie — z sesji zapisanych w bazie."""
        od = utcnow() - timedelta(seconds=self._okno)
        async with database.session() as session:
            adresy = (
                await session.execute(
                    select(UserSession.owner_id, UserSession.ip_address)
                    .join(KontoHome, KontoHome.sub == UserSession.owner_id)
                    .where(KontoHome.konto_probne.is_(True), KontoHome.utworzone_at >= od)
                )
            ).all()
        grupa = grupa_adresu(ip)
        konta = {wiersz.owner_id for wiersz in adresy if grupa_adresu(wiersz.ip_address or "") == grupa}
        return len(konta) < self._ile

    async def rezerwuj(self, database: Database, ip: str) -> Rezerwacja:
        """Rezerwacja miejsca na konto próbne z tego adresu: czy wolno i czy policzył ją Valkey."""
        wynik = await self._z_valkey(ip)
        if wynik is not None:
            return Rezerwacja(dozwolona=wynik, w_valkey=True)
        return Rezerwacja(dozwolona=await self._z_bazy(database, ip), w_valkey=False)

    async def zarezerwuj(self, database: Database, ip: str) -> bool:
        """Czy z tego adresu wolno założyć kolejne konto próbne (Valkey od razu je liczy)."""
        return (await self.rezerwuj(database, ip)).dozwolona

    async def zwolnij(self, ip: str, rezerwacja: Rezerwacja) -> None:
        """Oddaje rezerwację, gdy konto próbne nie powstało do końca.

        Tylko rezerwację policzoną w Valkey — baza liczy wyłącznie konta, które mają już sesję.
        Zmniejszenie idzie jednym skryptem: tylko istniejący licznik większy od zera, bez zakładania
        klucza (bez czasu życia) i bez osobnego kasowania. Błąd Valkey zostawia rezerwację do końca doby.
        """
        if not (rezerwacja.dozwolona and rezerwacja.w_valkey) or self._klient is None:
            return
        try:
            await self._klient.eval(ZWOLNIENIE_LUA, 1, self._klucz(ip))
        except Exception as blad:  # noqa: BLE001 - zwolnienie nie może przesłonić błędu zakładania
            logger.warning(
                "Licznik kont próbnych: nie udało się oddać rezerwacji (%s).", blad.__class__.__name__
            )


@dataclass(frozen=True)
class Rezerwacja:
    """Wynik ``LicznikKontGoscia.rezerwuj``: czy wolno założyć konto i czy liczył je Valkey."""

    dozwolona: bool
    w_valkey: bool


#: Zmniejszenie licznika kont próbnych tylko wtedy, gdy klucz istnieje i jest większy od zera —
#: DECR na brakującym kluczu założyłby go z wartością -1 i bez czasu życia.
ZWOLNIENIE_LUA = """
local wartosc = tonumber(redis.call('GET', KEYS[1]) or '0')
if wartosc > 0 then
  return redis.call('DECR', KEYS[1])
end
return 0
"""


# Konto próbne: pełna aplikacja bez rejestracji. Zakłada je Nexus Home na prośbę Nexusa (klucz
# aplikacji): adres techniczny, losowe hasło, którego nikt nie zna — wejście daje wyłącznie
# ciasteczko sesji wydane przy zakładaniu konta.
GOSC_NAZWA = "Konto próbne"
GOSC_DNI = 2


@router.post("/gosc")
async def gosc(request: Request, response: Response) -> dict[str, str]:
    """Wejście do aplikacji bez rejestracji: własne konto próbne w Home, własna przestrzeń w Nexusie.

    Gość dostaje to samo okno co klient płacący — rozmowę, pliki i narzędzia — tyle że na koncie,
    które wygasa i ma przydział startowy z okresu próbnego (nadaje go Home).
    """
    sprawdz_naglowek(request)
    settings = request.app.state.settings
    database: Database = request.app.state.database
    limit: LicznikKontGoscia = request.app.state.goscie
    ip = client_ip(request)
    rezerwacja = await limit.rezerwuj(database, ip)
    if not rezerwacja.dozwolona:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Z tego łącza założono już kilka kont próbnych. Załóż zwykłe konto albo spróbuj jutro.",
        )
    utworzone = False
    try:
        try:
            dane = await klient.zaloz_konto_probne(settings)
        except klient.BladHome as blad:
            logger.warning("Konto próbne: Nexus Home nie założył konta (%s).", blad)
            raise HTTPException(
                status.HTTP_503_SERVICE_UNAVAILABLE, "Wejście bez rejestracji jest chwilowo niedostępne."
            ) from None
        sub = uuid.UUID(str(dane["sub"]))
        await konta.zapisz(
            database, sub, {"name": dane.get("name", GOSC_NAZWA), "dostep": True}, konto_probne=True
        )
        token = sesje.nowy_token()
        czas = timedelta(days=GOSC_DNI)
        await sesje.zaloz(
            settings, database, sub, token_hash(token), czas, ip, request.headers.get("user-agent", "")
        )
        utworzone = True
    finally:
        if not utworzone:
            # Konto nie powstało do końca (błąd albo przerwane żądanie) — rezerwacja wraca do puli
            # adresu, inaczej nieudane próby zjadałyby dobowy limit kont próbnych z tego łącza.
            await asyncio.shield(limit.zwolnij(ip, rezerwacja))
    _ciasteczko_sesji(response, settings, token, czas)
    return {"username": GOSC_NAZWA, "gosc": "1"}


@router.post("/logout")
async def logout(
    request: Request, response: Response, _: UserSession = Depends(require_session)
) -> dict[str, Any]:
    """Wylogowanie z Nexusa; ``wyloguj`` to adres wylogowania w Home (pusty dla konta próbnego)."""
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
    return record if record is not None and record.expires_at >= utcnow() else None


@router.get("/sso", include_in_schema=False)
async def sso(request: Request) -> Response:
    """Logowanie jednokrotne do chmury osobistej (wywoływane przez ``forward_auth`` Caddy).

    Nagłówek ``X-Nexus-User`` niesie konto Nextcloud właściciela instalacji, więc wydaje
    go wyłącznie sesja właściciela. Konto klienta portalu i konto próbne mają taką samą
    sesję, a ciasteczko jedzie na poddomenę chmury — dostają 204 bez nagłówka, czyli
    własne logowanie chmury. Bez sesji strona logowania chmury przekierowuje do Nexusa.
    """
    settings = request.app.state.settings
    sesja = await _sesja_ciasteczka(request)
    if sesja is not None and sesja.owner_id == ADMIN_OWNER:
        return Response(
            status_code=status.HTTP_204_NO_CONTENT, headers={SSO_USER_HEADER: settings.chmura_user}
        )
    # Konto klienta z własnym kontem Nextcloud (plan z synchronizacją) wchodzi na nie.
    konto = konto_chmury(settings, sesja.owner_id) if sesja is not None else None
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
    """Nazwa zalogowanego konta (z Home), adres chmury osobistej (pusty, gdy brak) i znacznik konta próbnego.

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
            "gosc": "",
        }
    if wpis is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Konto nie istnieje – zaloguj się ponownie.")
    chmura = konto_chmury(settings, sesja.owner_id)
    return {
        "username": wpis.nazwa or wpis.email,
        "cloud_url": settings.chmura_public_url if chmura else "",
        "gosc": "1" if wpis.konto_probne else "",
    }
