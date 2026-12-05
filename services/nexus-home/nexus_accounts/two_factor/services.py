# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/two_factor/services.py
# Responsibility:   Implements services.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Logika drugiego składnika: aplikacja uwierzytelniająca, kody zapasowe, klucze dostępu i wyzwania."""

from __future__ import annotations

import hashlib
import ipaddress
import secrets
import uuid
from datetime import timedelta
from urllib.parse import urlsplit

from sqlalchemy import delete, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_accounts.two_factor import secret as sekret
from nexus_accounts.two_factor import totp, webauthn
from nexus_home.config import Settings
from nexus_home.db import utcnow
from nexus_home.models.login_two_step import (
    PortalKluczDostepu,
    PortalKodZapasowy,
    PortalProbaLogowania,
    PortalTotp,
    PortalWyzwanieLogowania,
)

OKNO_PROB = timedelta(minutes=15)
LICZBA_KODOW_ZAPASOWYCH = 10
PROB_W_WYZWANIU = 5
MAKS_KLUCZY_DOSTEPU = 10
ALFABET_KODU = "abcdefghjkmnpqrstuvwxyz23456789"

DRUGI_SKLADNIK = "drugi-skladnik"
KLUCZ_LOGOWANIE = "klucz-logowanie"
KLUCZ_REJESTRACJA = "klucz-rejestracja"

ZRODLO_SSO = "sso"

AMR_HASLO = "pwd"
AMR_KOD = "pwd otp mfa"
#: Logowanie kontem zewnętrznym (Google, Microsoft); RFC 8176 nie ma osobnej wartości, więc ``fed``.
AMR_SSO = "fed"
AMR_SSO_KOD = "fed otp mfa"


class BladDwuetapowe(ValueError):
    """Operacja odrzucona; komunikat jest przeznaczony dla klienta."""


def _skrot(wartosc: str) -> str:
    return hashlib.sha256(wartosc.encode("utf-8")).hexdigest()


def klucz_szyfrujacy(settings: Settings) -> bytes:
    try:
        return sekret.wczytaj_klucz(settings.mfa_klucz_plik)
    except sekret.BrakKluczaMfa as blad:
        raise BladDwuetapowe(
            "Aplikacja uwierzytelniająca jest chwilowo niedostępna. Spróbuj później albo napisz do pomocy."
        ) from blad


def _adres_ip(host: str) -> bool:
    """Adres IP nie może być identyfikatorem strony WebAuthn (przeglądarki go odrzucają)."""
    try:
        ipaddress.ip_address(host.strip("[]"))
    except ValueError:
        return False
    return True


def strona_webauthn(settings: Settings) -> webauthn.DaneStrony:
    """Domena i adresy, z których działają klucze dostępu; bez adresu etapu funkcja jest niedostępna."""
    adres = settings.public_url.strip().rstrip("/")
    host = settings.webauthn_rp_id.strip() or (urlsplit(adres).hostname or "")
    poczatki = tuple(p.rstrip("/") for p in settings.webauthn_origins) or ((adres,) if adres else ())
    if not host or not poczatki or _adres_ip(host):
        raise BladDwuetapowe("Klucze dostępu są chwilowo niedostępne. Spróbuj później albo napisz do pomocy.")
    return webauthn.DaneStrony(rp_id=host, origins=poczatki)


# --- Stan ---------------------------------------------------------------------------------------------------


async def totp_wlaczone(session: AsyncSession, user_id: uuid.UUID) -> bool:
    wpis = await session.get(PortalTotp, user_id)
    return wpis is not None and wpis.potwierdzony_at is not None


async def klucze_dostepu(session: AsyncSession, user_id: uuid.UUID) -> list[PortalKluczDostepu]:
    return list(
        (
            await session.scalars(
                select(PortalKluczDostepu)
                .where(PortalKluczDostepu.user_id == user_id)
                .order_by(PortalKluczDostepu.created_at)
            )
        ).all()
    )


async def kodow_zapasowych_pozostalo(session: AsyncSession, user_id: uuid.UUID) -> int:
    kody = await session.scalars(
        select(PortalKodZapasowy.id).where(
            PortalKodZapasowy.user_id == user_id, PortalKodZapasowy.uzyty_at.is_(None)
        )
    )
    return len(kody.all())


async def stan(session: AsyncSession, user_id: uuid.UUID) -> dict[str, object]:
    wlaczone = await totp_wlaczone(session, user_id)
    return {
        "totp_wlaczone": wlaczone,
        "kodow_zapasowych": await kodow_zapasowych_pozostalo(session, user_id) if wlaczone else 0,
        "kluczy_dostepu": len(await klucze_dostepu(session, user_id)),
    }


# --- Aplikacja uwierzytelniająca ----------------------------------------------------------------------------


async def rozpocznij_totp(
    session: AsyncSession, settings: Settings, email: str, user_id: uuid.UUID
) -> dict[str, str]:
    """Nowy sekret do dodania w aplikacji; logowanie chroni dopiero po potwierdzeniu pierwszym kodem."""
    klucz = klucz_szyfrujacy(settings)
    if await totp_wlaczone(session, user_id):
        raise BladDwuetapowe("Aplikacja uwierzytelniająca jest już włączona. Najpierw ją wyłącz.")
    nowy = totp.nowy_sekret()
    szyfrogram = sekret.zaszyfruj(klucz, nowy, str(user_id))
    wpis = await session.get(PortalTotp, user_id)
    if wpis is None:
        session.add(PortalTotp(user_id=user_id, sekret_szyfrogram=szyfrogram))
    else:
        wpis.sekret_szyfrogram, wpis.ostatni_krok, wpis.created_at = szyfrogram, 0, utcnow()
    return {"sekret": totp.sekret_do_wpisania(nowy), "uri": totp.uri(nowy, email)}


async def potwierdz_totp(
    session: AsyncSession, settings: Settings, user_id: uuid.UUID, kod: str
) -> list[str]:
    """Włącza aplikację po poprawnym kodzie i zwraca kody zapasowe (jedyny raz w postaci jawnej)."""
    wpis = await session.get(PortalTotp, user_id)
    if wpis is None or wpis.potwierdzony_at is not None:
        raise BladDwuetapowe("Najpierw rozpocznij dodawanie aplikacji uwierzytelniającej.")
    tajny = _odszyfruj(settings, wpis, user_id)
    krok = totp.sprawdz(tajny, kod, 0)
    if krok is None:
        raise BladDwuetapowe(
            "Kod jest nieprawidłowy. Sprawdź, czy zegar telefonu jest dokładny, i wpisz bieżący kod."
        )
    wpis.potwierdzony_at, wpis.ostatni_krok = utcnow(), krok
    return await nowe_kody_zapasowe(session, user_id)


def _odszyfruj(settings: Settings, wpis: PortalTotp, user_id: uuid.UUID) -> str:
    try:
        return sekret.odszyfruj(klucz_szyfrujacy(settings), wpis.sekret_szyfrogram, str(user_id))
    except sekret.BladSzyfrogramu as blad:
        raise BladDwuetapowe("Nie da się odczytać sekretu aplikacji. Napisz do pomocy.") from blad


def _nowy_kod_zapasowy() -> str:
    znaki = "".join(secrets.choice(ALFABET_KODU) for _ in range(10))
    return f"{znaki[:5]}-{znaki[5:]}"


def _normalizuj_kod_zapasowy(kod: str) -> str:
    return "".join(znak for znak in kod.lower() if znak.isalnum())


async def nowe_kody_zapasowe(session: AsyncSession, user_id: uuid.UUID) -> list[str]:
    """Dziesięć nowych kodów; poprzednie, także nieużyte, przestają działać."""
    await session.execute(delete(PortalKodZapasowy).where(PortalKodZapasowy.user_id == user_id))
    kody = [_nowy_kod_zapasowy() for _ in range(LICZBA_KODOW_ZAPASOWYCH)]
    for kod in kody:
        session.add(PortalKodZapasowy(user_id=user_id, kod_hash=_skrot(_normalizuj_kod_zapasowy(kod))))
    return kody


async def sprawdz_kod(
    session: AsyncSession, settings: Settings, user_id: uuid.UUID, podany: str
) -> str | None:
    """Sprawdza kod z aplikacji albo kod zapasowy; zwraca ``"totp"``, ``"kod_zapasowy"`` albo ``None``.

    Kod z aplikacji i kod zapasowy zużywa warunkowy ``UPDATE``: dwa równoległe żądania z tym samym kodem
    nie przejdą oba.
    """
    wpis = await session.get(PortalTotp, user_id)
    if wpis is None or wpis.potwierdzony_at is None:
        return None
    tekst = podany.strip()
    if len(tekst) > 64:
        return None
    krok = totp.sprawdz(_odszyfruj(settings, wpis, user_id), tekst, wpis.ostatni_krok)
    if krok is not None:
        zuzyty = await session.execute(
            update(PortalTotp)
            .where(PortalTotp.user_id == user_id, PortalTotp.ostatni_krok < krok)
            .values(ostatni_krok=krok)
        )
        return "totp" if zuzyty.rowcount else None
    skrot = _skrot(_normalizuj_kod_zapasowy(tekst))
    zuzyty = await session.execute(
        update(PortalKodZapasowy)
        .where(
            PortalKodZapasowy.user_id == user_id,
            PortalKodZapasowy.kod_hash == skrot,
            PortalKodZapasowy.uzyty_at.is_(None),
        )
        .values(uzyty_at=utcnow())
    )
    return "kod_zapasowy" if zuzyty.rowcount else None


async def wylacz_totp(session: AsyncSession, user_id: uuid.UUID) -> None:
    await session.execute(delete(PortalKodZapasowy).where(PortalKodZapasowy.user_id == user_id))
    await session.execute(delete(PortalTotp).where(PortalTotp.user_id == user_id))


# --- Wyzwania -----------------------------------------------------------------------------------------------


async def utworz_wyzwanie(
    session: AsyncSession,
    settings: Settings,
    rodzaj: str,
    user_id: uuid.UUID | None,
    *,
    wyzwanie: str = "",
    next: str = "",
    zrodlo: str = "",
) -> str:
    """Zapisuje wyzwanie i zwraca token (w bazie leży jego skrót).

    ``zrodlo`` — pierwszy składnik (``sso``).
    """
    token = secrets.token_urlsafe(32)
    session.add(
        PortalWyzwanieLogowania(
            token_hash=_skrot(token),
            user_id=user_id,
            rodzaj=rodzaj,
            wyzwanie=wyzwanie,
            next=next[:500],
            zrodlo=zrodlo,
            pozostale_proby=PROB_W_WYZWANIU,
            expires_at=utcnow() + timedelta(minutes=settings.mfa_wyzwanie_minuty),
        )
    )
    return token


async def pobierz_wyzwanie(session: AsyncSession, token: str, rodzaj: str) -> PortalWyzwanieLogowania:
    wpis = await session.get(PortalWyzwanieLogowania, _skrot(token[:200]))
    if wpis is None or wpis.rodzaj != rodzaj or wpis.expires_at < utcnow():
        raise BladDwuetapowe("Czas na potwierdzenie minął. Zaloguj się jeszcze raz.")
    return wpis


async def zuzyj_wyzwanie(session: AsyncSession, wpis: PortalWyzwanieLogowania) -> bool:
    """Jednorazowo zabiera wyzwanie; ``False``, gdy ktoś zabrał je równolegle."""
    wynik = await session.execute(
        delete(PortalWyzwanieLogowania).where(PortalWyzwanieLogowania.token_hash == wpis.token_hash)
    )
    return bool(wynik.rowcount)


async def odejmij_probe(session: AsyncSession, wpis: PortalWyzwanieLogowania) -> int:
    """Odejmuje próbę wyzwania i zwraca, ile ich zostało; bez prób wyzwanie przepada (nowe da ponowne hasło).

    Wywołujący musi zatwierdzić transakcję przed odmową żądania — wyjątek HTTP wycofałby odjętą próbę.
    """
    # Odejmowanie w bazie (nie przypisaniem w ORM): równoległe żądania nie przekroczą limitu prób wyzwania.
    wynik = await session.execute(
        update(PortalWyzwanieLogowania)
        .where(
            PortalWyzwanieLogowania.token_hash == wpis.token_hash,
            PortalWyzwanieLogowania.pozostale_proby > 0,
        )
        .values(pozostale_proby=PortalWyzwanieLogowania.pozostale_proby - 1)
        .returning(PortalWyzwanieLogowania.pozostale_proby)
    )
    pozostalo = wynik.scalar_one_or_none()
    if pozostalo is None or pozostalo <= 0:
        # Brak wiersza: próby wyczerpał inny proces albo wyzwanie już zabrano.
        await zuzyj_wyzwanie(session, wpis)
        return 0
    return int(pozostalo)


# --- Sposoby uwierzytelnienia ------------------------------------------------------------------------------


def amr_klucza(klucz: PortalKluczDostepu, po_hasle: bool, zrodlo: str = "") -> str:
    """``amr`` logowania kluczem dostępu: klucz i weryfikacja użytkownika (UV) to dwa składniki.

    ``po_hasle`` oznacza, że klucz jest drugim składnikiem po pierwszym (hasło albo konto zewnętrzne ``sso``).
    """
    sposob = "swk" if klucz.synchronizowany else "hwk"
    if not po_hasle:
        return f"{sposob} user mfa"
    return f"{AMR_SSO if zrodlo == ZRODLO_SSO else 'pwd'} {sposob} user mfa"


# --- Sprzątanie ---------------------------------------------------------------------------------------------


async def usun_dane_konta(session: AsyncSession, user_id: uuid.UUID) -> None:
    for model in (PortalKodZapasowy, PortalKluczDostepu):
        await session.execute(delete(model).where(model.user_id == user_id))
    await session.execute(delete(PortalTotp).where(PortalTotp.user_id == user_id))
    await session.execute(delete(PortalWyzwanieLogowania).where(PortalWyzwanieLogowania.user_id == user_id))


async def usun_wygasle(session: AsyncSession) -> None:
    await session.execute(
        delete(PortalWyzwanieLogowania).where(PortalWyzwanieLogowania.expires_at < utcnow())
    )
    # Próby starsze niż okno liczenia nie wpływają na blokadę; sprzątanie nie czeka na kolejną porażkę.
    await session.execute(
        delete(PortalProbaLogowania).where(PortalProbaLogowania.czas < utcnow() - OKNO_PROB)
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
