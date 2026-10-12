"""Konta klientów: rejestracja, logowanie, sesje, profil, hasło, odzyskiwanie i usunięcie konta.

Hasła haszuje Argon2 (``auth.hasher``), sesja to losowy token w ciasteczku ``HttpOnly``
(w bazie wyłącznie skrót SHA-256), a żądania zmieniające stan wymagają nagłówka ``X-Nexus-Request``.
Sesja gaśnie po upływie czasu życia (``NEXUS_HOME_SESSION_DAYS``) albo po ``BEZCZYNNOSC``.
Potwierdzenie adresu poczty niczego nie blokuje: konto działa od razu.
"""

from __future__ import annotations

import re
import secrets
import uuid
from collections.abc import Collection
from datetime import datetime, timedelta
from typing import Any
from urllib.parse import urlsplit

from argon2.exceptions import InvalidHashError, VerificationError
from fastapi import HTTPException, Request, Response, status
from sqlalchemy import delete, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_home import (
    dziennik_bezpieczenstwa,
    sso,
    sync_usuwanie,
    wylogowanie_zaplecza,
    zdarzenia_aplikacji,
)
from nexus_home.api import auth
from nexus_home.config import Settings
from nexus_home.db import utcnow
from nexus_home.dwuetapowe import uslugi as dwuetapowe
from nexus_home.models.administracja import CzynnoscAdministratora
from nexus_home.models.konta import (
    PortalEmailConfirmation,
    PortalPasswordReset,
    PortalSession,
    PortalUser,
    PortalZmianaAdresu,
)
from nexus_home.models.poczta import STAN_CZEKA, WiadomoscPoczty
from nexus_home.models.zdarzenia_aplikacji import CEL_MAIL, CEL_NEXUS, TYP_KONTO_USUNIETE
from nexus_home.models.zgody import PortalZgoda
from nexus_home.oidc.serwis import sprzataj as sprzataj_oidc
from nexus_home.oidc.serwis import uniewaznij_konto, uniewaznij_sesje
from nexus_home.oidc.serwis import usun_konto as usun_dane_oidc
from nexus_home.platnosci.kredyty import RuchKredytow, SaldoKredytow
from nexus_home.models.znane_urzadzenia import ZnaneUrzadzenie
from nexus_home.platnosci.model import STATUSY_UPRAWNIAJACE, Subskrypcja
from nexus_home.poczta import nowe_logowanie

MIN_HASLO = 12
MAX_HASLO = 500
ODSWIEZ_PO = timedelta(minutes=5)
# Wygaszanie sesji bezczynnej: niezależnie od daty wygaśnięcia ciasteczka sesja przestaje działać,
# gdy klient nie korzystał z konta przez ten czas. Krótsze z dwóch ograniczeń rozstrzyga.
BEZCZYNNOSC = timedelta(days=7)
POTWIERDZENIE_USUNIECIA = "USUWAM"
# Odsyłacz potwierdzający adres żyje dobę: klient czyta pocztę także następnego dnia, a token
# niczego nie odblokowuje, więc dłuższy termin nie jest potrzebny.
POTWIERDZENIE_WAZNE = timedelta(hours=24)
ZMIANA_ADRESU_WAZNA = timedelta(hours=24)
# Skrót porównywany, gdy konto nie istnieje – wyrównuje czas odpowiedzi logowania (brak wskazówki,
# czy adres jest zarejestrowany).
HASLO_ZASTEPCZE = auth.HASLO_ZASTEPCZE
ADRES_POCZTY = re.compile(r"^[^@\s,;<>]{1,64}@[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9-]+)+$", re.IGNORECASE)


#: Trasy dostępne dla konta z hasłem początkowym: zmiana hasła, odczyt konta i wylogowanie.
TRASY_PRZY_ZMIANIE_HASLA = frozenset(
    {"/api/konto/haslo", "/api/konto/ja", "/api/konto/sesja", "/api/konto/wylogowanie"}
)


class BladKonta(ValueError):
    """Niepoprawne dane konta (adres, hasło, zajęty adres)."""


class AdresZajety(BladKonta):
    """Konto o tym adresie już istnieje."""


def sprawdz_adres_poczty(wartosc: str) -> str:
    """Adres pocztowy małymi literami albo ``BladKonta``."""
    oczyszczony = wartosc.strip().lower()
    if len(oczyszczony) > 320 or not ADRES_POCZTY.match(oczyszczony):
        raise BladKonta("Podaj poprawny adres e-mail.")
    return oczyszczony


def sprawdz_haslo_polityka(haslo: str, email: str = "") -> str:
    """Hasło zgodne z polityką: długość w zakresie i treść inna niż adres konta."""
    if len(haslo) < MIN_HASLO:
        raise BladKonta(f"Hasło jest za krótkie – dopisz znaki tak, aby było ich co najmniej {MIN_HASLO}.")
    if len(haslo) > MAX_HASLO:
        raise BladKonta(f"Hasło jest za długie – skróć je do {MAX_HASLO} znaków.")
    if email and haslo.strip().lower() == email.strip().lower():
        raise BladKonta("Hasło nie może być powtórzeniem adresu e-mail. Wpisz inne hasło.")
    return haslo


def sprawdz_nowe_haslo(user: PortalUser, haslo: str) -> None:
    """Nowe hasło nie może być powtórzeniem obecnego (reguła serwera, nie tylko interfejsu)."""
    if haslo_zgodne(user, haslo):
        raise BladKonta("Nowe hasło musi się różnić od obecnego. Wpisz inne hasło.")


WAGI_NIP = (6, 5, 7, 2, 3, 4, 5, 6, 7)
KOD_POCZTOWY = re.compile(r"^\d{2}-\d{3}$")


def sprawdz_nip(wartosc: str) -> str:
    """NIP jako same cyfry (przyjmuje myślniki, spacje i prefiks PL); pusty tekst znaczy „bez NIP”."""
    tekst = wartosc.strip().upper().removeprefix("PL")
    cyfry = re.sub(r"[\s-]", "", tekst)
    if not cyfry:
        return ""
    if not (cyfry.isascii() and cyfry.isdigit() and len(cyfry) == 10):
        raise BladKonta("NIP ma 10 cyfr, na przykład 5482734802.")
    suma = sum(int(cyfra) * waga for cyfra, waga in zip(cyfry, WAGI_NIP, strict=False)) % 11
    if suma == 10 or suma != int(cyfry[9]):
        raise BladKonta("Ten NIP ma błędną sumę kontrolną. Sprawdź, czy wpisano wszystkie cyfry.")
    return cyfry


def sprawdz_adres_rozliczeniowy(linia: str, kod: str, miasto: str) -> tuple[str, str, str]:
    """Adres do faktury: albo kompletny (ulica z numerem, kod ``00-000``, miejscowość), albo pusty."""
    linia, kod, miasto = linia.strip(), kod.strip(), miasto.strip()
    if not (linia or kod or miasto):
        return "", "", ""
    if not (linia and kod and miasto):
        raise BladKonta("Adres do faktury wymaga ulicy z numerem, kodu pocztowego i miejscowości.")
    if not KOD_POCZTOWY.match(kod):
        raise BladKonta("Kod pocztowy wpisz w postaci 00-000.")
    return linia[:200], kod, miasto[:100]


def profil(user: PortalUser) -> dict[str, Any]:
    """Dane konta zwracane interfejsowi (bez skrótu hasła). Plan dopisuje warstwa API z subskrypcji."""
    return {
        "id": str(user.id),
        "email": user.email,
        "name": user.name,
        "company": user.company,
        "nip": user.nip,
        "adres_linia": user.adres_linia,
        "adres_kod_pocztowy": user.adres_kod_pocztowy,
        "adres_miasto": user.adres_miasto,
        "adres_kontaktowy": user.adres_kontaktowy,
        "haslo_do_zmiany": user.haslo_do_zmiany,
        "email_confirmed": user.email_confirmed_at is not None,
        "created_at": user.created_at.isoformat(),
        "last_login_at": user.last_login_at.isoformat() if user.last_login_at else None,
    }


async def znajdz_konto(session: AsyncSession, email: str) -> PortalUser | None:
    """Konto o podanym adresie albo ``None``."""
    return await session.scalar(select(PortalUser).where(PortalUser.email == email.strip().lower()))


async def utworz_konto(
    session: AsyncSession,
    email: str,
    haslo: str,
    name: str = "",
    company: str = "",
    identyfikator: uuid.UUID | None = None,
) -> PortalUser:
    """Zakłada konto klienta; adres musi być wolny, hasło zgodne z polityką.

    ``identyfikator`` (``sub``) podaje rejestracja, która zna go przed zapisem konta (skrzynka w Nexus Mail
    jest wiązana z ``sub``).
    """
    adres = sprawdz_adres_poczty(email)
    sprawdz_haslo_polityka(haslo, adres)
    zajety = AdresZajety("Konto o tym adresie już istnieje. Zaloguj się albo odzyskaj hasło.")
    if await znajdz_konto(session, adres) is not None:
        raise zajety
    user = PortalUser(
        id=identyfikator or uuid.uuid4(),
        email=adres,
        password_hash=auth.hasher.hash(haslo),
        name=name.strip()[:120],
        company=company.strip()[:200],
    )
    session.add(user)
    try:
        await session.flush()
    except IntegrityError as error:
        # Dwa zgłoszenia tego samego adresu naraz – unikalność rozstrzyga baza, nie sprawdzenie wyżej.
        raise zajety from error
    return user


def haslo_zgodne(user: PortalUser | None, haslo: str) -> bool:
    """Czy hasło pasuje do konta (przy braku konta liczy skrót zastępczy).

    Skrót ze słabszymi parametrami Argon2 niż obecne jest przy udanym sprawdzeniu liczony od
    nowa; zapisuje go sesja, w której jest konto.
    """
    try:
        zgodne = auth.hasher.verify(user.password_hash if user else HASLO_ZASTEPCZE, haslo)
    except (VerificationError, InvalidHashError):
        return False
    if user is not None and auth.hasher.check_needs_rehash(user.password_hash):
        user.password_hash = auth.hasher.hash(haslo)
    return zgodne


async def ustaw_haslo(session: AsyncSession, user: PortalUser, haslo: str, *, wyloguj_wszedzie: bool) -> None:
    """Zmienia hasło konta i unieważnia jego tokeny odzyskiwania.

    ``wyloguj_wszedzie`` kończy wszystkie sesje konta w przeglądarce i logowania aplikacji (OIDC);
    bez niego zalogowane urządzenia działają dalej. Odzyskanie hasła zawsze go ustawia.
    """
    sprawdz_haslo_polityka(haslo, user.email)
    user.password_hash = auth.hasher.hash(haslo)
    user.haslo_do_zmiany = False
    user.updated_at = utcnow()
    await session.execute(delete(PortalPasswordReset).where(PortalPasswordReset.user_id == user.id))
    if not wyloguj_wszedzie:
        return
    await session.execute(delete(PortalSession).where(PortalSession.user_id == user.id))
    await uniewaznij_konto(session, user.id, "haslo")


async def zaloz_sesje(
    session: AsyncSession, user: PortalUser, request: Request, dni: int, amr: str = "pwd"
) -> tuple[str, timedelta]:
    """Zakłada sesję klienta i zwraca token oraz czas jej życia; ``amr`` — sposoby uwierzytelnienia."""
    token = secrets.token_urlsafe(32)
    czas = timedelta(days=dni)
    session.add(
        PortalSession(
            token_hash=auth.token_hash(token),
            user_id=user.id,
            expires_at=utcnow() + czas,
            ip_address=auth.client_ip(request)[:64],
            user_agent=request.headers.get("user-agent", "")[:300],
            amr=amr,
        )
    )
    user.last_login_at = utcnow()
    await nowe_logowanie.odnotuj(session, request.app.state.settings, user, request)
    return token, czas


def bezpieczny_adres(wartosc: str, dozwolone: Collection[str] = ()) -> str:
    """Adres powrotu po rejestracji i logowaniu: ścieżka w tej witrynie albo pełny adres aplikacji,
    której początek (schemat, host i port) jest na liście ``dozwolone`` (``NEXUS_HOME_POWROT_DOZWOLONE``)."""
    adres = (wartosc or "").strip()
    if "\\" in adres or len(adres) > 500:
        return ""
    # Przeglądarka usuwa tabulatory i znaki nowej linii z adresu, więc "/\t/host" stałby się "//host".
    if any(ord(znak) < 0x20 or ord(znak) == 0x7F for znak in adres):
        return ""
    if adres.startswith("/") and not adres.startswith("//"):
        return adres
    try:
        czesci = urlsplit(adres)
        port = czesci.port
    except ValueError:
        return ""
    if czesci.scheme not in ("https", "http") or not czesci.hostname or czesci.username or czesci.password:
        return ""
    poczatek = f"{czesci.scheme}://{czesci.hostname}{f':{port}' if port is not None else ''}"
    return adres if poczatek in dozwolone else ""


def ustaw_ciasteczko(response: Response, token: str, czas: timedelta, settings: Settings) -> None:
    """Zapisuje ciasteczko sesji konta (``HttpOnly``, ``SameSite=Lax``)."""
    response.set_cookie(
        settings.cookie_name,
        token,
        max_age=int(czas.total_seconds()),
        httponly=True,
        secure=settings.cookie_secure,
        samesite="lax",
        path="/",
        domain=settings.cookie_domain or None,
    )


def usun_ciasteczko(response: Response, settings: Settings) -> None:
    """Kasuje ciasteczko sesji konta."""
    response.delete_cookie(settings.cookie_name, path="/", domain=settings.cookie_domain or None)


def sprawdz_naglowek(request: Request) -> None:
    """Ochrona CSRF: żądanie musi pochodzić z aplikacji (nagłówek ``X-Nexus-Request``)."""
    if request.headers.get(auth.CSRF_HEADER) != "1":
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Brak nagłówka żądania aplikacji.")


def _token_sesji(request: Request) -> str:
    settings: Settings = request.app.state.settings
    return request.cookies.get(settings.cookie_name, "")


def sesja_wazna(record: PortalSession, teraz: datetime) -> bool:
    """Czy sesja nie wygasła: ani z upływu czasu życia, ani z bezczynności klienta."""
    return record.expires_at >= teraz and (teraz - record.last_seen_at) <= BEZCZYNNOSC


async def konto_sesji(request: Request) -> PortalUser | None:
    """Konto z ważnej sesji albo ``None`` — bez wyjątku, gdy nikt nie jest zalogowany.

    ``wymagaj_konta`` odmawia 401, bo strzeże zasobów. Pytanie „czy ktoś tu jest” to co
    innego: brak sesji jest poprawną odpowiedzią, nie błędem.
    """
    token = _token_sesji(request)
    if not token:
        return None
    database = request.app.state.database
    async with database.session() as session:
        record = await session.get(PortalSession, auth.token_hash(token))
        if record is None or not sesja_wazna(record, utcnow()):
            return None
        user = await session.get(PortalUser, record.user_id)
    return user if user is not None and user.active else None


async def zalogowanie_sesji(request: Request) -> tuple[PortalUser, datetime, str] | None:
    """Konto z ważnej sesji, chwila jej zalogowania (``auth_time``) i sposoby uwierzytelnienia (``amr``)."""
    token = _token_sesji(request)
    if not token:
        return None
    async with request.app.state.database.session() as session:
        record = await session.get(PortalSession, auth.token_hash(token))
        if record is None or not sesja_wazna(record, utcnow()):
            return None
        user = await session.get(PortalUser, record.user_id)
    return (user, record.created_at, record.amr) if user is not None and user.active else None


async def wymagaj_konta(request: Request) -> PortalUser:
    """Zależność FastAPI: ważna sesja konta (i nagłówek CSRF przy zmianach stanu)."""
    token = _token_sesji(request)
    if not token:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Zaloguj się, aby zobaczyć dane konta.")
    database = request.app.state.database
    async with database.session() as session:
        record = await session.get(PortalSession, auth.token_hash(token))
        teraz = utcnow()
        if record is None or not sesja_wazna(record, teraz):
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Sesja wygasła – zaloguj się ponownie.")
        user = await session.get(PortalUser, record.user_id)
        if user is None or not user.active:
            raise HTTPException(
                status.HTTP_403_FORBIDDEN,
                "Konto jest nieaktywne. Napisz do nas przez formularz kontaktowy, aby je odblokować.",
            )
        if (teraz - record.last_seen_at) > ODSWIEZ_PO:
            record.last_seen_at = teraz
    if request.method not in auth.SAFE_METHODS:
        sprawdz_naglowek(request)
    if user.haslo_do_zmiany and request.url.path not in TRASY_PRZY_ZMIANIE_HASLA:
        raise HTTPException(
            status.HTTP_403_FORBIDDEN,
            "To konto ma hasło początkowe. Ustaw własne hasło w panelu konta (Bezpieczeństwo), "
            "a potem wróć do tej czynności.",
        )
    return user


async def zakoncz_sesje(session: AsyncSession, token: str) -> bool:
    """Usuwa sesję klienta o podanym tokenie i kończy logowania aplikacji z tej sesji.

    Zwraca ``True``, gdy sesja istniała.
    """
    skrot = auth.token_hash(token)
    usuniete = await session.execute(delete(PortalSession).where(PortalSession.token_hash == skrot))
    await uniewaznij_sesje(session, skrot)
    return bool(usuniete.rowcount)


async def token_odzyskiwania(session: AsyncSession, user: PortalUser, minuty: int) -> str:
    """Wydaje jednorazowy token odzyskiwania hasła; wcześniejsze tokeny konta przestają działać."""
    await session.execute(delete(PortalPasswordReset).where(PortalPasswordReset.user_id == user.id))
    token = secrets.token_urlsafe(32)
    session.add(
        PortalPasswordReset(
            token_hash=auth.token_hash(token),
            user_id=user.id,
            expires_at=utcnow() + timedelta(minutes=minuty),
        )
    )
    return token


async def konto_z_tokenu(session: AsyncSession, token: str) -> PortalUser:
    """Konto wskazane ważnym, niewykorzystanym tokenem odzyskiwania."""
    record = await session.get(PortalPasswordReset, auth.token_hash(token))
    if record is None or record.used_at is not None or record.expires_at < utcnow():
        raise BladKonta("Odsyłacz wygasł albo został już użyty. Wróć na stronę konta i poproś o nowy.")
    user = await session.get(PortalUser, record.user_id)
    if user is None or not user.active:
        raise BladKonta("Konto jest nieaktywne. Napisz do nas przez formularz kontaktowy, aby je odblokować.")
    record.used_at = utcnow()
    return user


async def token_potwierdzenia(session: AsyncSession, user: PortalUser) -> str:
    """Wydaje jednorazowy token potwierdzenia adresu; wcześniejsze tokeny konta przestają działać."""
    await session.execute(delete(PortalEmailConfirmation).where(PortalEmailConfirmation.user_id == user.id))
    token = secrets.token_urlsafe(32)
    session.add(
        PortalEmailConfirmation(
            token_hash=auth.token_hash(token),
            user_id=user.id,
            expires_at=utcnow() + POTWIERDZENIE_WAZNE,
        )
    )
    return token


async def potwierdz_adres(session: AsyncSession, token: str) -> PortalUser:
    """Oznacza adres konta jako potwierdzony ważnym, niewykorzystanym tokenem."""
    record = await session.get(PortalEmailConfirmation, auth.token_hash(token))
    if record is None or record.used_at is not None or record.expires_at < utcnow():
        raise BladKonta("Odsyłacz wygasł albo został już użyty. Zaloguj się i poproś o nowy odsyłacz.")
    user = await session.get(PortalUser, record.user_id)
    if user is None or not user.active:
        raise BladKonta("Konto jest nieaktywne. Napisz do nas przez formularz kontaktowy, aby je odblokować.")
    teraz = utcnow()
    record.used_at = teraz
    if user.email_confirmed_at is None:
        user.email_confirmed_at = teraz
        user.updated_at = teraz
    await session.execute(delete(PortalEmailConfirmation).where(PortalEmailConfirmation.user_id == user.id))
    return user


async def token_zmiany_adresu(session: AsyncSession, user: PortalUser, nowy_adres: str) -> tuple[str, str]:
    """Wydaje jednorazowy token zmiany adresu i zwraca go razem z nowym adresem po sprawdzeniu.

    Wcześniejsze prośby konta przestają działać. Adres zmienia się dopiero po potwierdzeniu tokenem
    wysłanym na nowy adres (``potwierdz_zmiane_adresu``).
    """
    nowy = sprawdz_adres_poczty(nowy_adres)
    if nowy == user.email:
        raise BladKonta("To już jest adres tego konta. Wpisz inny adres.")
    if await znajdz_konto(session, nowy) is not None:
        raise BladKonta("Konto o tym adresie już istnieje. Wpisz inny adres.")
    await session.execute(delete(PortalZmianaAdresu).where(PortalZmianaAdresu.user_id == user.id))
    token = secrets.token_urlsafe(32)
    session.add(
        PortalZmianaAdresu(
            token_hash=auth.token_hash(token),
            user_id=user.id,
            nowy_email=nowy,
            expires_at=utcnow() + ZMIANA_ADRESU_WAZNA,
        )
    )
    return token, nowy


async def potwierdz_zmiane_adresu(session: AsyncSession, token: str) -> tuple[PortalUser, str]:
    """Zmienia adres konta ważnym tokenem; zwraca konto z nowym adresem i adres dotychczasowy.

    Odbiór tokenu na nowym adresie potwierdza ten adres. Wszystkie sesje i logowania aplikacji kończą się,
    bo tokeny niosą dotychczasowy adres.
    """
    prosba = await session.get(PortalZmianaAdresu, auth.token_hash(token))
    if prosba is None or prosba.used_at is not None or prosba.expires_at < utcnow():
        raise BladKonta(
            "Odsyłacz wygasł albo został już użyty. Zaloguj się i poproś o zmianę adresu jeszcze raz."
        )
    user = await session.get(PortalUser, prosba.user_id)
    if user is None or not user.active:
        raise BladKonta("Konto jest nieaktywne. Napisz do nas przez formularz kontaktowy, aby je odblokować.")
    if await znajdz_konto(session, prosba.nowy_email) is not None:
        raise BladKonta("Konto o tym adresie już istnieje. Poproś o zmianę na inny adres.")
    dawny = user.email
    teraz = utcnow()
    user.email = prosba.nowy_email
    user.email_confirmed_at = teraz
    user.updated_at = teraz
    prosba.used_at = teraz
    try:
        await session.flush()
    except IntegrityError as error:
        # Ten sam adres zajęty równolegle po sprawdzeniu wyżej: unikalność rozstrzyga baza.
        raise BladKonta("Konto o tym adresie już istnieje. Poproś o zmianę na inny adres.") from error
    await session.execute(delete(PortalZmianaAdresu).where(PortalZmianaAdresu.user_id == user.id))
    await session.execute(delete(PortalEmailConfirmation).where(PortalEmailConfirmation.user_id == user.id))
    await session.execute(delete(PortalSession).where(PortalSession.user_id == user.id))
    await uniewaznij_konto(session, user.id, "zmiana_adresu")
    return user, dawny


async def usun_konto(session: AsyncSession, user: PortalUser) -> None:
    """Usuwa konto klienta wraz z sesjami, tokenami OIDC, zgodami i wpisami audytowymi (nieodwracalnie).

    W tej samej transakcji zgłasza usunięcie danych konta wszystkim aplikacjom: w serwerze Sync Nexus One
    (``sync_usuwanie``) oraz w Nexusie i Nexus Mail (``zdarzenia_aplikacji``, ``konto_usuniete``). Konto nie
    zniknie bez wpisów w kolejkach, a zdarzenia dochodzą natychmiast, bez okresu karencji (decyzja 35).
    """
    await sync_usuwanie.zglos(session, user.id)
    await zdarzenia_aplikacji.zglos_wszystkim(
        session, TYP_KONTO_USUNIETE, user.id, cele=(CEL_NEXUS, CEL_MAIL)
    )
    await session.execute(delete(CzynnoscAdministratora).where(CzynnoscAdministratora.konto_id == user.id))
    await session.execute(
        delete(WiadomoscPoczty).where(
            WiadomoscPoczty.konto_id == user.id, WiadomoscPoczty.stan == STAN_CZEKA
        )
    )
    await usun_dane_oidc(session, user.id)
    await session.execute(delete(PortalSession).where(PortalSession.user_id == user.id))
    await session.execute(delete(PortalPasswordReset).where(PortalPasswordReset.user_id == user.id))
    await session.execute(delete(PortalEmailConfirmation).where(PortalEmailConfirmation.user_id == user.id))
    await session.execute(delete(PortalZgoda).where(PortalZgoda.user_id == user.id))
    await session.execute(delete(PortalZmianaAdresu).where(PortalZmianaAdresu.user_id == user.id))
    await session.execute(delete(ZnaneUrzadzenie).where(ZnaneUrzadzenie.user_id == user.id))
    await dwuetapowe.usun_dane_konta(session, user.id)
    await dziennik_bezpieczenstwa.usun_konto(session, user.id)
    await sso.usun_konto(session, user.id)
    await session.delete(user)


async def subskrypcja_do_zakonczenia(session: AsyncSession, user: PortalUser) -> str:
    """Identyfikator odnawianej subskrypcji Stripe konta (do zakończenia teraz) albo pusty napis."""
    subskrypcja = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == str(user.id)))
    if (
        subskrypcja is not None
        and subskrypcja.stripe_subscription_id
        and subskrypcja.status in STATUSY_UPRAWNIAJACE
    ):
        return subskrypcja.stripe_subscription_id
    return ""


async def usun_konto_klienta(session: AsyncSession, user: PortalUser) -> None:
    """Usunięcie konta na prośbę klienta: najpierw rozliczenia, potem ``usun_konto``.

    Usunięcie jest natychmiastowe (decyzja 35). Odnawiany plan kończy przed wywołaniem tej funkcji trasa
    ``DELETE /api/konto`` (natychmiastowe anulowanie subskrypcji w Stripe, ``subskrypcja_do_zakonczenia``),
    więc Stripe nie pobierze kolejnej opłaty za konto, którego nie ma. Subskrypcja ze Stripe zostaje w bazie
    dla zdarzeń rozliczeniowych i faktur (obowiązek przechowywania dokumentów księgowych); pozostałe dane
    rozliczeń konta znikają.
    """
    owner = str(user.id)
    subskrypcja = await session.scalar(select(Subskrypcja).where(Subskrypcja.uzytkownik == owner))
    if subskrypcja is not None and not (subskrypcja.stripe_customer_id or subskrypcja.stripe_subscription_id):
        await session.delete(subskrypcja)
    await session.execute(delete(RuchKredytow).where(RuchKredytow.owner_id == user.id))
    await session.execute(delete(SaldoKredytow).where(SaldoKredytow.owner_id == user.id))
    await usun_konto(session, user)


async def usun_wygasle(session: AsyncSession) -> None:
    """Sprząta sesje wygasłe i bezczynne oraz przeterminowane tokeny i dane OIDC (przy logowaniu)."""
    teraz = utcnow()
    await sprzataj_oidc(session, teraz)
    await session.execute(
        delete(PortalSession).where(
            or_(
                PortalSession.expires_at < teraz,
                PortalSession.last_seen_at < teraz - BEZCZYNNOSC,
            )
        )
    )
    await session.execute(delete(PortalPasswordReset).where(PortalPasswordReset.expires_at < teraz))
    await session.execute(delete(PortalEmailConfirmation).where(PortalEmailConfirmation.expires_at < teraz))
    await session.execute(delete(PortalZmianaAdresu).where(PortalZmianaAdresu.expires_at < teraz))
    await dwuetapowe.usun_wygasle(session)
    await dziennik_bezpieczenstwa.usun_stare(session)
    await wylogowanie_zaplecza.usun_stare(session)
    await sso.usun_wygasle(session)
