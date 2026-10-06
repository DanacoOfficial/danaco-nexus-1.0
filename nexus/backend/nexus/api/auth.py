"""Uwierzytelnianie administratora: hasło (Argon2), sesje w bazie, ochrona CSRF.

Sesja to losowy token w ciasteczku ``HttpOnly``; w bazie przechowywany jest
wyłącznie jego skrót SHA-256. Żądania zmieniające stan wymagają nagłówka
``X-Nexus-Request`` (niedostępnego dla formularzy innych witryn).
"""

from __future__ import annotations

import asyncio
import hashlib
import ipaddress
import logging
import secrets
import time
import uuid
from collections import deque
from collections.abc import Callable
from dataclasses import dataclass
from datetime import timedelta
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import delete, select, update

from nexus.chmura_konta import konto_chmury
from nexus.db import ADMIN_OWNER, Database, DeviceToken, Setting, UserSession, utcnow
from nexus.oidc.serwis import konto_aktywne, uniewaznij_konto
from nexus.oidc.tokeny import sprawdz_token_dostepu, token_z_naglowka

#: Domyślna nazwa ciasteczka sesji; obowiązująca pochodzi z ustawień (``NEXUS_COOKIE_NAME``).
COOKIE_NAME = "nexus_session"
CSRF_HEADER = "x-nexus-request"
USERNAME_KEY = "admin_username"
PASSWORD_KEY = "admin_password_hash"
DEFAULT_USERNAME = "admin"
SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})

hasher = PasswordHasher()
# Skrót porównywany, gdy login nie wskazuje konta — każda próba logowania liczy tyle samo Argon2,
# więc czas odpowiedzi nie zdradza loginu administratora ani adresów klientów.
HASLO_ZASTEPCZE = hasher.hash(secrets.token_urlsafe(32))
router = APIRouter(prefix="/api/auth", tags=["auth"])
logger = logging.getLogger(__name__)


class LoginRequest(BaseModel):
    username: str = Field(max_length=100)
    password: str = Field(max_length=500)


def token_hash(token: str) -> str:
    """Skrót tokenu sesji przechowywany w bazie."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def nazwa_ciasteczka(request: Request) -> str:
    """Nazwa ciasteczka sesji tego etapu (``NEXUS_COOKIE_NAME``; przedsionek ma własną)."""
    return request.app.state.settings.cookie_name


def token_sesji(request: Request) -> str:
    """Token sesji z ciasteczka tego etapu (pusty, gdy go nie ma)."""
    return request.cookies.get(nazwa_ciasteczka(request), "")


async def set_admin_credentials(
    database: Database, username: str, password: str, *, wyloguj_wszedzie: bool = False
) -> None:
    """Ustawia login i hasło administratora.

    ``wyloguj_wszedzie`` (``set-password --wyloguj-wszedzie``) unieważnia dodatkowo wszystkie
    sesje okien, klucze urządzeń administratora i jego logowania aplikacji Nexus One.
    """
    if len(password) < 12:
        raise ValueError("Hasło musi mieć co najmniej 12 znaków.")
    async with database.session() as session:
        for key, value in ((USERNAME_KEY, username), (PASSWORD_KEY, hasher.hash(password))):
            existing = await session.get(Setting, key)
            if existing is None:
                session.add(Setting(key=key, value=value))
            else:
                existing.value, existing.updated_at = value, utcnow()
        if wyloguj_wszedzie:
            await session.execute(delete(UserSession))
            await session.execute(
                update(DeviceToken).where(DeviceToken.owner_id == ADMIN_OWNER).values(revoked=True)
            )
            await uniewaznij_konto(session, ADMIN_OWNER, "haslo")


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
        if record is None or record.revoked or not await konto_aktywne(session, record.owner_id):
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Klucz urządzenia jest nieważny lub cofnięty.")
        if record.last_used_at is None or (utcnow() - record.last_used_at) > timedelta(minutes=5):
            record.last_used_at = utcnow()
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
    """Zależność routera, który przyjmuje token OIDC z zakresem ``zakres`` obok sesji.

    Musi stać przed ``require_session``; routery bez niej odrzucają każdy token JWT.
    """

    def oznacz(request: Request) -> None:
        request.state.oidc_zakres = zakres

    return oznacz


async def sesja_tokenu(request: Request) -> UserSession:
    """Sesja konta z tokenu OIDC; zakres wyznacza router (``oidc_zakres``)."""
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
    Token OIDC (``eyJ…``) działa tylko w routerach z ``oidc_zakres`` i też nie wymaga CSRF.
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
        # Sesja konta, którego już nie ma (albo zablokowanego), nie może trafić do gałęzi administratora.
        if (
            record is None
            or record.expires_at < utcnow()
            or not await konto_aktywne(session, record.owner_id)
        ):
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sesja wygasła – zaloguj się ponownie.")
        if (utcnow() - record.last_seen_at) > timedelta(minutes=5):
            record.last_seen_at = utcnow()
    if request.method not in SAFE_METHODS and request.headers.get(CSRF_HEADER) != "1":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Brak nagłówka żądania aplikacji.")
    return record


async def wlasciciel(sesja: UserSession = Depends(require_session)) -> uuid.UUID:
    """Konto, do którego należą rozmowy, pliki i przebiegi obsługiwane w tym żądaniu."""
    return sesja.owner_id


async def require_admin(sesja: UserSession = Depends(require_session)) -> UserSession:
    """Zależność FastAPI: sesja właściciela instalacji, nie dowolnego konta.

    Sama ważna sesja nie wystarcza do części administracyjnych: konto klienta portalu
    i konto próbne dostają taką samą sesję przy logowaniu, więc sprawdzenie musi pytać
    o właściciela, a nie o to, że ktokolwiek jest zalogowany.
    """
    if sesja.owner_id != ADMIN_OWNER:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "Ta część panelu jest dostępna tylko dla administratora instalacji."
        )
    return sesja


async def _konto_portalu(database: Database, login: str, haslo: str) -> tuple[uuid.UUID, str] | None:
    """Konto klienta portalu o podanym adresie e-mail, gdy hasło się zgadza.

    Import jest lokalny, bo moduł portalu korzysta z tego pliku (zależność w drugą stronę).
    """
    from nexus.models.portal import PortalUser

    adres = login.strip().lower()
    user = None
    if "@" in adres:
        async with database.session() as session:
            user = await session.scalar(select(PortalUser).where(PortalUser.email == adres))
    zgodne = skrot_zgodny(user.password_hash if user is not None else HASLO_ZASTEPCZE, haslo)
    if user is None or not user.active or not zgodne:
        return None
    return user.id, user.name or user.email


def skrot_zgodny(skrot: str, haslo: str) -> bool:
    """Czy hasło pasuje do skrótu Argon2; uszkodzony skrót to brak zgodności, nie błąd."""
    try:
        return hasher.verify(skrot, haslo)
    except (VerificationError, InvalidHashError):
        return False


def _ciasteczko_sesji(response: Response, settings, token: str, czas: timedelta) -> None:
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


@router.post("/login")
async def login(payload: LoginRequest, request: Request, response: Response) -> dict[str, str]:
    """Logowanie administratora."""
    if request.headers.get(CSRF_HEADER) != "1":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Brak nagłówka żądania aplikacji.")
    settings = request.app.state.settings
    throttle: LoginThrottle = request.app.state.login_throttle
    throttle_konta: LoginThrottle = request.app.state.login_throttle_konta
    ip = client_ip(request)
    grupa = grupa_adresu(ip)
    konto_proby = klucz_konta(payload.username)
    if throttle.blocked(grupa) or throttle_konta.blocked(konto_proby):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, ZA_DUZO_PROB)
    database: Database = request.app.state.database
    async with database.session() as session:
        stored = {
            row.key: row.value
            for row in (
                await session.scalars(select(Setting).where(Setting.key.in_([USERNAME_KEY, PASSWORD_KEY])))
            ).all()
        }
    password_hash = stored.get(PASSWORD_KEY)
    if not password_hash:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Hasło administratora nie jest ustawione. Na serwerze uruchom: deploy/nexus-cli.sh set-password",
        )
    username_ok = secrets.compare_digest(
        payload.username.strip().lower(), stored.get(USERNAME_KEY, DEFAULT_USERNAME).lower()
    )
    skrot_admina = password_hash if username_ok else HASLO_ZASTEPCZE
    password_ok = skrot_zgodny(skrot_admina, payload.password) and username_ok
    owner = ADMIN_OWNER
    nazwa = stored.get(USERNAME_KEY, DEFAULT_USERNAME)
    if not (username_ok and password_ok):
        # Aplikacja przyjmuje też konta klientów założone w portalu. Każde ma własną
        # przestrzeń: rozmowy, pliki i przebiegi widzi wyłącznie właściciel.
        konto = await _konto_portalu(database, payload.username, payload.password)
        if konto is None:
            throttle.failure(grupa)
            throttle_konta.failure(konto_proby)
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Nieprawidłowy login lub hasło.")
        owner, nazwa = konto
    throttle.success(grupa)
    throttle_konta.success(konto_proby)
    token = secrets.token_urlsafe(32)
    lifetime = timedelta(days=settings.session_days)
    async with database.session() as session:
        session.add(
            UserSession(
                token_hash=token_hash(token),
                owner_id=owner,
                expires_at=utcnow() + lifetime,
                ip_address=ip[:64],
                user_agent=request.headers.get("user-agent", "")[:300],
            )
        )
        if owner == ADMIN_OWNER and hasher.check_needs_rehash(password_hash):
            record = await session.get(Setting, PASSWORD_KEY)
            if record is not None:
                record.value = hasher.hash(payload.password)
    if owner != ADMIN_OWNER:
        # Logowanie klienta z nieznanego urządzenia — wiadomość na adres konta (moduł portalu
        # korzysta z tego pliku, stąd import na miejscu).
        from nexus.portal.logowania import po_logowaniu

        await po_logowaniu(database, owner, request)
    _ciasteczko_sesji(response, settings, token, lifetime)
    return {"username": nazwa}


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


ZA_DUZO_PROB = "Zbyt wiele nieudanych prób logowania. Spróbuj za 15 minut."


def klucz_konta(login: str) -> str:
    """Klucz licznika prób dla loginu — znormalizowany jak przy wyszukiwaniu konta.

    Liczy się każdy login, także nieistniejący, więc blokada nie zdradza, czy konto jest.
    """
    return login.strip().lower()[:320]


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
        from nexus.models.portal import PortalUser

        od = utcnow() - timedelta(seconds=self._okno)
        async with database.session() as session:
            adresy = (
                await session.execute(
                    select(UserSession.owner_id, UserSession.ip_address)
                    .join(PortalUser, PortalUser.id == UserSession.owner_id)
                    .where(
                        PortalUser.plan == GOSC_PLAN,
                        PortalUser.email.endswith(f"@{GOSC_DOMENA}"),
                        PortalUser.created_at >= od,
                    )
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


# Konto próbne: pełna aplikacja bez rejestracji. Adres jest techniczny (nikt go nie
# podaje i nie odbiera poczty), hasło losowe i nigdzie nie ujawniane — wejście daje
# wyłącznie ciasteczko sesji wydane przy zakładaniu konta.
GOSC_DOMENA = "goscie.danaco-nexus.local"
GOSC_PLAN = "probny"
GOSC_NAZWA = "Konto próbne"
GOSC_DNI = 2


async def _konto_goscia(database: Database) -> tuple[uuid.UUID, str]:
    """Zakłada świeże konto próbne i zwraca jego identyfikator oraz nazwę."""
    from nexus.models.portal import PortalUser

    znacznik = secrets.token_hex(8)
    uzytkownik = PortalUser(
        email=f"probny-{znacznik}@{GOSC_DOMENA}",
        password_hash=hasher.hash(secrets.token_urlsafe(32)),
        name=GOSC_NAZWA,
        plan=GOSC_PLAN,
        active=True,
    )
    async with database.session() as session:
        session.add(uzytkownik)
        await session.flush()
        owner = uzytkownik.id
    return owner, GOSC_NAZWA


@router.post("/gosc")
async def gosc(request: Request, response: Response) -> dict[str, str]:
    """Wejście do aplikacji bez rejestracji: własne konto próbne, własna przestrzeń.

    Gość dostaje to samo okno co klient płacący — rozmowę, pliki i narzędzia — tyle że
    na koncie, które wygasa i ma przydział startowy z okresu próbnego. Bez tego przycisk
    „Wypróbuj” pokazywałby makietę zamiast produktu.
    """
    if request.headers.get(CSRF_HEADER) != "1":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Brak nagłówka żądania aplikacji.")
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
        owner, nazwa = await _konto_goscia(database)

        from nexus.platnosci import kredyty as ksiega

        await ksiega.przydziel(
            database, owner, _kredyty_goscia(), "start", "Przydział konta próbnego"
        )
        token = secrets.token_urlsafe(32)
        czas = timedelta(days=GOSC_DNI)
        async with database.session() as session:
            session.add(
                UserSession(
                    token_hash=token_hash(token),
                    owner_id=owner,
                    expires_at=utcnow() + czas,
                    ip_address=ip[:64],
                    user_agent=request.headers.get("user-agent", "")[:300],
                )
            )
        utworzone = True
    finally:
        if not utworzone:
            # Konto nie powstało do końca (błąd albo przerwane żądanie) — rezerwacja wraca do puli
            # adresu, inaczej nieudane próby zjadałyby dobowy limit kont próbnych z tego łącza.
            await asyncio.shield(limit.zwolnij(ip, rezerwacja))
    _ciasteczko_sesji(response, settings, token, czas)
    return {"username": nazwa, "gosc": "1"}


def _kredyty_goscia() -> int:
    """Przydział kredytów konta próbnego — tyle, ile daje okres próbny planu domyślnego."""
    from nexus.platnosci.plany import PLAN_DOMYSLNY, pozycja_katalogu

    pozycja = pozycja_katalogu(PLAN_DOMYSLNY)
    return pozycja.probny_kredyty if pozycja else 300


@router.post("/logout")
async def logout(
    request: Request, response: Response, _: UserSession = Depends(require_session)
) -> dict[str, bool]:
    """Wylogowanie (usunięcie sesji)."""
    token = token_sesji(request)
    database: Database = request.app.state.database
    async with database.session() as session:
        await session.execute(delete(UserSession).where(UserSession.token_hash == token_hash(token)))
    settings = request.app.state.settings
    response.delete_cookie(settings.cookie_name, path="/", domain=settings.cookie_domain or None)
    return {"ok": True}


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
    """Dane zalogowanego użytkownika i adres chmury osobistej (pusty, gdy brak).

    Konto klienta widzi własną nazwę, nie nazwę administratora instalacji: nazwa z ustawień
    dotyczy wyłącznie właściciela instalacji.

    Adres chmury dostaje wyłącznie właściciel. Logowanie jednokrotne (``sso``) wpuszcza do
    Nextcloud tylko jego, a klienci nie mają tam jeszcze własnych kont — odsyłacz prowadziłby
    ich na ekran logowania, którego nie przejdą. Pliki klienta działają w Nexusie bez zmian.
    """
    from nexus.models.portal import PortalUser

    database: Database = request.app.state.database
    async with database.session() as session:
        if sesja.owner_id != ADMIN_OWNER:
            konto = await session.get(PortalUser, sesja.owner_id)
            if konto is None:
                raise HTTPException(
                    status.HTTP_401_UNAUTHORIZED, "Konto nie istnieje – zaloguj się ponownie."
                )
            chmura = konto_chmury(request.app.state.settings, sesja.owner_id)
            return {
                "username": konto.name or konto.email,
                "cloud_url": request.app.state.settings.chmura_public_url if chmura else "",
                "gosc": "1" if konto.plan == GOSC_PLAN else "",
            }
        record = await session.get(Setting, USERNAME_KEY)
    return {
        "username": record.value if record else DEFAULT_USERNAME,
        "cloud_url": request.app.state.settings.chmura_public_url,
        "gosc": "",
    }
