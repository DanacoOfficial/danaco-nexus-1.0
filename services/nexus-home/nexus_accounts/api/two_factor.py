# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/api/two_factor.py
# Responsibility:   Implements two_factor.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Punkty drugiego składnika: aplikacja uwierzytelniająca z kodami zapasowymi i klucze dostępu (WebAuthn).

Krok po haśle (``POST /api/konto/logowanie`` zwraca ``mfa: true``) kończą ``/logowanie/mfa`` i
``/logowanie/mfa/klucz``; logowanie samym kluczem dostępu to ``/logowanie/klucz``. Sesja powstaje dopiero po
spełnieniu drugiego składnika, a jej ``amr`` trafia do ``id_token``.
"""

from __future__ import annotations

import secrets
import uuid
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

from nexus_accounts import accounts as konta
from nexus_accounts import login_events as zdarzenia_logowania
from nexus_accounts.api.account import _baza, _blad, _obudz_poczte, _profil, _ustawienia
from nexus_accounts.api.auth import ZA_DUZO_PROB, client_ip, grupa_adresu, klucz_konta
from nexus_accounts.attempt_limits import z_zadania
from nexus_accounts.mail import account_notices as zdarzenia_kont
from nexus_accounts.two_factor import services as uslugi
from nexus_accounts.two_factor import webauthn
from nexus_home.db import utcnow
from nexus_home.models.accounts import PortalUser
from nexus_home.models.login_two_step import PortalKluczDostepu, PortalWyzwanieLogowania

router = APIRouter(prefix="/api/konto", tags=["dwuetapowe"])

NAZWA_STRONY = "Danaco Nexus"
BLAD_KODU = "Kod jest nieprawidłowy. Wpisz kod z aplikacji albo jeden z kodów zapasowych."
BLAD_HASLA = "Hasło jest nieprawidłowe. Wpisz je ponownie."
WYGASLO = "Czas na potwierdzenie minął. Zaloguj się jeszcze raz."
ZA_DUZO_PROB_KODU = "Zbyt wiele nieudanych prób. Spróbuj za 15 minut."
DOMYSLNA_NAZWA_KLUCZA = "Klucz dostępu"
#: Ile zapytań o opcje klucza (tworzą wyzwania w bazie) może wyjść z jednego adresu w 15 minut.
OPCJE_KLUCZA_NA_ADRES = 30


class Haslo(BaseModel):
    password: str = Field(max_length=konta.MAX_HASLO)


class Kod(BaseModel):
    kod: str = Field(max_length=64)


class HasloIKod(BaseModel):
    password: str = Field(max_length=konta.MAX_HASLO)
    kod: str = Field(max_length=64)


class NowyKlucz(BaseModel):
    wyzwanie: str = Field(max_length=200)
    nazwa: str = Field("", max_length=80)
    client_data_json: str = Field(max_length=webauthn.MAKS_KLUCZ_B64)
    attestation_object: str = Field(max_length=webauthn.MAKS_KLUCZ_B64)


class DrugiSkladnik(BaseModel):
    wyzwanie: str = Field(max_length=200)
    kod: str = Field(max_length=64)


class WyzwanieDrugiegoSkladnika(BaseModel):
    wyzwanie: str = Field(max_length=200)


class PoczatekLogowaniaKluczem(BaseModel):
    next: str = Field("", max_length=500)


class LogowanieKluczem(BaseModel):
    wyzwanie: str = Field(max_length=200)
    id: str = Field(max_length=1024)
    client_data_json: str = Field(max_length=webauthn.MAKS_KLUCZ_B64)
    authenticator_data: str = Field(max_length=webauthn.MAKS_KLUCZ_B64)
    signature: str = Field(max_length=webauthn.MAKS_KLUCZ_B64)
    user_handle: str = Field("", max_length=200)


def _niedostepne(blad: uslugi.BladDwuetapowe) -> HTTPException:
    return HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(blad))


async def _sprawdz_haslo(request: Request, user_id: uuid.UUID, haslo: str) -> None:
    """Hasło konta przy operacji na zabezpieczeniach; nieudane próby liczą się do limitu konta."""
    limit = z_zadania(request, "zabezpieczenia-haslo")
    klucz = str(user_id)
    if await limit.zablokowany(klucz):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, ZA_DUZO_PROB)
    async with _baza(request).session() as session:
        rekord = await session.get(PortalUser, user_id)
        zgodne = rekord is not None and konta.haslo_zgodne(rekord, haslo)
    if not zgodne:
        await limit.porazka(klucz)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, BLAD_HASLA)
    await limit.sukces(klucz)


async def _sprawdz_kod(request: Request, user_id: uuid.UUID, kod: str) -> str:
    """Kod z aplikacji albo zapasowy przy wrażliwej operacji; zwraca ``totp`` lub ``kod_zapasowy``."""
    limit = z_zadania(request, "zabezpieczenia-kod", _ustawienia(request).login_attempts_per_account_15_min)
    klucz = str(user_id)
    if await limit.zablokowany(klucz):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, ZA_DUZO_PROB_KODU)
    async with _baza(request).session() as session:
        try:
            sposob = await uslugi.sprawdz_kod(session, _ustawienia(request), user_id, kod)
        except uslugi.BladDwuetapowe as blad:
            raise _niedostepne(blad) from blad
    if sposob is None:
        await limit.porazka(klucz)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, BLAD_KODU)
    await limit.sukces(klucz)
    return sposob


# --- Stan i aplikacja uwierzytelniająca ---------------------------------------------------------------------


@router.get("/mfa")
async def stan_mfa(request: Request, user: PortalUser = Depends(konta.wymagaj_konta)) -> dict[str, Any]:
    settings = _ustawienia(request)
    async with _baza(request).session() as session:
        dane = await uslugi.stan(session, user.id)
    dane["totp_dostepne"] = settings.mfa_klucz_plik.is_file()
    try:
        uslugi.strona_webauthn(settings)
        dane["klucze_dostepne"] = True
    except uslugi.BladDwuetapowe:
        dane["klucze_dostepne"] = False
    return dane


@router.post("/mfa/totp/start")
async def zacznij_totp(
    payload: Haslo, request: Request, user: PortalUser = Depends(konta.wymagaj_konta)
) -> dict[str, str]:
    """Nowy sekret do aplikacji uwierzytelniającej; ochrona zaczyna działać po potwierdzeniu kodem."""
    await _sprawdz_haslo(request, user.id, payload.password)
    async with _baza(request).session() as session:
        try:
            return await uslugi.rozpocznij_totp(session, _ustawienia(request), user.email, user.id)
        except uslugi.BladDwuetapowe as blad:
            raise _niedostepne(blad) from blad


@router.post("/mfa/totp/potwierdz")
async def potwierdz_totp(
    payload: Kod, request: Request, user: PortalUser = Depends(konta.wymagaj_konta)
) -> dict[str, Any]:
    """Włącza aplikację uwierzytelniającą pierwszym kodem i zwraca kody zapasowe (widoczne tylko teraz)."""
    limit = z_zadania(request, "zabezpieczenia-kod", _ustawienia(request).login_attempts_per_account_15_min)
    klucz = str(user.id)
    if await limit.zablokowany(klucz):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, ZA_DUZO_PROB_KODU)
    blad: uslugi.BladDwuetapowe | None = None
    kody: list[str] = []
    async with _baza(request).session() as session:
        try:
            kody = await uslugi.potwierdz_totp(session, _ustawienia(request), user.id, payload.kod)
        except uslugi.BladDwuetapowe as error:
            blad = error
        else:
            zdarzenia_logowania.zapisz(session, user.id, zdarzenia_logowania.MFA_WLACZONE, request=request)
            zdarzenia_kont.zabezpieczenia_zmienione(
                session, user, request, "włączono aplikację uwierzytelniającą"
            )
    if blad is not None:
        await limit.porazka(klucz)
        raise _blad(blad)
    await limit.sukces(klucz)
    _obudz_poczte(request)
    return {"ok": True, "kody_zapasowe": kody}


@router.post("/mfa/wylacz")
async def wylacz_totp(
    payload: HasloIKod, request: Request, user: PortalUser = Depends(konta.wymagaj_konta)
) -> dict[str, bool]:
    """Wyłącza aplikację uwierzytelniającą i kody zapasowe; wymaga hasła i ważnego kodu."""
    await _sprawdz_haslo(request, user.id, payload.password)
    await _sprawdz_kod(request, user.id, payload.kod)
    async with _baza(request).session() as session:
        await uslugi.wylacz_totp(session, user.id)
        zdarzenia_logowania.zapisz(session, user.id, zdarzenia_logowania.MFA_WYLACZONE, request=request)
        zdarzenia_kont.zabezpieczenia_zmienione(
            session, user, request, "wyłączono aplikację uwierzytelniającą"
        )
    _obudz_poczte(request)
    return {"ok": True}


@router.post("/mfa/kody-zapasowe")
async def nowe_kody_zapasowe(
    payload: HasloIKod, request: Request, user: PortalUser = Depends(konta.wymagaj_konta)
) -> dict[str, Any]:
    """Nowe kody zapasowe zamiast dotychczasowych; wymaga hasła i ważnego kodu."""
    await _sprawdz_haslo(request, user.id, payload.password)
    await _sprawdz_kod(request, user.id, payload.kod)
    async with _baza(request).session() as session:
        kody = await uslugi.nowe_kody_zapasowe(session, user.id)
        zdarzenia_logowania.zapisz(
            session, user.id, zdarzenia_logowania.MFA_KODY_ZAPASOWE_NOWE, request=request
        )
        zdarzenia_kont.zabezpieczenia_zmienione(session, user, request, "wygenerowano nowe kody zapasowe")
    _obudz_poczte(request)
    return {"ok": True, "kody_zapasowe": kody}


# --- Klucze dostępu: zarządzanie ----------------------------------------------------------------------------


def _opis_klucza(klucz: PortalKluczDostepu) -> dict[str, Any]:
    return {
        "id": str(klucz.id),
        "nazwa": klucz.nazwa,
        "synchronizowany": klucz.synchronizowany,
        "created_at": klucz.created_at.isoformat(),
        "last_used_at": klucz.ostatnio_at.isoformat() if klucz.ostatnio_at else None,
    }


@router.get("/klucze-dostepu")
async def lista_kluczy(
    request: Request, user: PortalUser = Depends(konta.wymagaj_konta)
) -> list[dict[str, Any]]:
    async with _baza(request).session() as session:
        return [_opis_klucza(klucz) for klucz in await uslugi.klucze_dostepu(session, user.id)]


@router.post("/klucze-dostepu/opcje")
async def opcje_rejestracji_klucza(
    payload: Haslo, request: Request, user: PortalUser = Depends(konta.wymagaj_konta)
) -> dict[str, Any]:
    """Opcje ``navigator.credentials.create`` i token wyzwania; wymaga hasła."""
    settings = _ustawienia(request)
    try:
        strona = uslugi.strona_webauthn(settings)
    except uslugi.BladDwuetapowe as blad:
        raise _niedostepne(blad) from blad
    await _sprawdz_haslo(request, user.id, payload.password)
    wyzwanie = webauthn.b64(secrets.token_bytes(32))
    async with _baza(request).session() as session:
        istniejace = await uslugi.klucze_dostepu(session, user.id)
        if len(istniejace) >= uslugi.MAKS_KLUCZY_DOSTEPU:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                f"Możesz mieć najwyżej {uslugi.MAKS_KLUCZY_DOSTEPU} kluczy dostępu. Usuń nieużywany klucz.",
            )
        token = await uslugi.utworz_wyzwanie(
            session, settings, uslugi.KLUCZ_REJESTRACJA, user.id, wyzwanie=wyzwanie
        )
    return {
        "wyzwanie": token,
        "opcje": {
            "challenge": wyzwanie,
            "rp": {"id": strona.rp_id, "name": NAZWA_STRONY},
            "user": {
                "id": webauthn.b64(user.id.bytes),
                "name": user.email,
                "displayName": user.name or user.email,
            },
            "pubKeyCredParams": [
                {"type": "public-key", "alg": webauthn.ALG_ES256},
                {"type": "public-key", "alg": webauthn.ALG_RS256},
            ],
            "timeout": settings.mfa_wyzwanie_minuty * 60_000,
            "attestation": "none",
            "authenticatorSelection": {
                "residentKey": "required",
                "requireResidentKey": True,
                "userVerification": "required",
            },
            "excludeCredentials": [{"type": "public-key", "id": klucz.credential_id} for klucz in istniejace],
        },
    }


@router.post("/klucze-dostepu", status_code=status.HTTP_201_CREATED)
async def dodaj_klucz(
    payload: NowyKlucz, request: Request, user: PortalUser = Depends(konta.wymagaj_konta)
) -> dict[str, Any]:
    settings = _ustawienia(request)
    try:
        strona = uslugi.strona_webauthn(settings)
    except uslugi.BladDwuetapowe as blad:
        raise _niedostepne(blad) from blad
    komunikat = ""
    opis: dict[str, Any] = {}
    async with _baza(request).session() as session:
        try:
            wpis = await uslugi.pobierz_wyzwanie(session, payload.wyzwanie, uslugi.KLUCZ_REJESTRACJA)
        except uslugi.BladDwuetapowe as blad:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(blad)) from blad
        if wpis.user_id != user.id or not await uslugi.zuzyj_wyzwanie(session, wpis):
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, WYGASLO)
        try:
            nowy = webauthn.weryfikuj_rejestracje(
                payload.client_data_json, payload.attestation_object, wpis.wyzwanie, strona
            )
        except webauthn.BladWebauthn as blad:
            komunikat = str(blad)
        else:
            klucz = PortalKluczDostepu(
                user_id=user.id,
                credential_id=nowy.credential_id,
                klucz_publiczny=nowy.klucz_publiczny,
                licznik=nowy.licznik,
                nazwa=payload.nazwa.strip()[:80] or DOMYSLNA_NAZWA_KLUCZA,
                synchronizowany=nowy.synchronizowany,
            )
            session.add(klucz)
            try:
                await session.flush()
            except IntegrityError:
                # Nieudany zapis wycofuje transakcję; bez jawnego wycofania commit na końcu bloku zawiedzie.
                await session.rollback()
                komunikat = "Ten klucz dostępu jest już zapisany."
            else:
                zdarzenia_logowania.zapisz(
                    session,
                    user.id,
                    zdarzenia_logowania.KLUCZ_DOSTEPU_DODANY,
                    request=request,
                    szczegoly={"nazwa": klucz.nazwa},
                )
                zdarzenia_kont.zabezpieczenia_zmienione(session, user, request, "dodano klucz dostępu")
                opis = _opis_klucza(klucz)
    if komunikat:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, komunikat)
    _obudz_poczte(request)
    return opis


@router.delete("/klucze-dostepu/{klucz_id}")
async def usun_klucz(
    klucz_id: uuid.UUID, payload: Haslo, request: Request, user: PortalUser = Depends(konta.wymagaj_konta)
) -> dict[str, bool]:
    await _sprawdz_haslo(request, user.id, payload.password)
    async with _baza(request).session() as session:
        klucz = await session.scalar(
            select(PortalKluczDostepu).where(
                PortalKluczDostepu.id == klucz_id, PortalKluczDostepu.user_id == user.id
            )
        )
        if klucz is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono klucza dostępu.")
        nazwa = klucz.nazwa
        await session.delete(klucz)
        zdarzenia_logowania.zapisz(
            session,
            user.id,
            zdarzenia_logowania.KLUCZ_DOSTEPU_USUNIETY,
            request=request,
            szczegoly={"nazwa": nazwa},
        )
        zdarzenia_kont.zabezpieczenia_zmienione(session, user, request, "usunięto klucz dostępu")
    _obudz_poczte(request)
    return {"ok": True}


# --- Logowanie: drugi składnik po haśle ---------------------------------------------------------------------


async def _koniec_logowania(
    request: Request, response: Response, user: PortalUser, token: str, czas: Any, next_: str
) -> dict[str, Any]:
    settings = _ustawienia(request)
    dane = await _profil(request, user)
    konta.ustaw_ciasteczko(response, token, czas, settings)
    dane["dalej"] = konta.bezpieczny_adres(next_, settings.powrot_dozwolone)
    return dane


@router.post("/logowanie/mfa")
async def logowanie_drugi_skladnik(
    payload: DrugiSkladnik, request: Request, response: Response
) -> dict[str, Any]:
    """Kod z aplikacji albo kod zapasowy po poprawnym haśle; kończy logowanie i zakłada sesję."""
    konta.sprawdz_naglowek(request)
    settings = _ustawienia(request)
    limit_adresu = z_zadania(request, "logowanie-mfa")
    limit_konta = z_zadania(request, "logowanie-mfa-konto", settings.login_attempts_per_account_15_min)
    adres_ip = grupa_adresu(client_ip(request))
    if await limit_adresu.zablokowany(adres_ip):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, ZA_DUZO_PROB_KODU)
    wynik: tuple[PortalUser, str, Any, str] | None = None
    konto_proby = ""
    pozostalo = 0
    async with _baza(request).session() as session:
        try:
            wpis = await uslugi.pobierz_wyzwanie(session, payload.wyzwanie, uslugi.DRUGI_SKLADNIK)
        except uslugi.BladDwuetapowe as blad:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, str(blad)) from blad
        konto_proby = str(wpis.user_id)
        if await limit_konta.zablokowany(konto_proby):
            raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, ZA_DUZO_PROB_KODU)
        user = await session.get(PortalUser, wpis.user_id)
        try:
            sposob = await uslugi.sprawdz_kod(session, settings, wpis.user_id, payload.kod) if user else None
        except uslugi.BladDwuetapowe as blad:
            raise _niedostepne(blad) from blad
        if (
            sposob is None
            or user is None
            or not user.active
            or not await uslugi.zuzyj_wyzwanie(session, wpis)
        ):
            pozostalo = await uslugi.odejmij_probe(session, wpis)
            zdarzenia_logowania.zapisz(
                session, wpis.user_id, zdarzenia_logowania.MFA_NIEUDANE, request=request
            )
        else:
            await konta.usun_wygasle(session)
            amr = uslugi.AMR_SSO_KOD if wpis.zrodlo == uslugi.ZRODLO_SSO else uslugi.AMR_KOD
            token, czas = await konta.zaloz_sesje(session, user, request, settings.session_days, amr)
            zdarzenia_logowania.zapisz(
                session,
                user.id,
                zdarzenia_logowania.LOGOWANIE,
                request=request,
                szczegoly={"amr": amr},
            )
            if sposob == "kod_zapasowy":
                zdarzenia_logowania.zapisz(
                    session, user.id, zdarzenia_logowania.MFA_KOD_ZAPASOWY, request=request
                )
            if sposob == "kod_zapasowy":
                zdarzenia_kont.zabezpieczenia_zmienione(
                    session, user, request, "użyto kodu zapasowego do logowania"
                )
            wynik = (user, token, czas, wpis.next)
    if wynik is None:
        await limit_adresu.porazka(adres_ip)
        await limit_konta.porazka(konto_proby)
        tekst = BLAD_KODU if pozostalo else f"{BLAD_KODU} Zaloguj się jeszcze raz."
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, tekst)
    await limit_konta.sukces(konto_proby)
    _obudz_poczte(request)
    user, token, czas, dalej = wynik
    # Hasło było poprawne, a drugi składnik zaliczony: licznik prób na to konto zaczyna od zera.
    await z_zadania(request, "logowanie-konto", settings.login_attempts_per_account_15_min).sukces(
        klucz_konta(user.email)
    )
    return await _koniec_logowania(request, response, user, token, czas, dalej)


def _opcje_asercji(
    wyzwanie: str, strona: webauthn.DaneStrony, minuty: int, dopuszczone: list[str]
) -> dict[str, Any]:
    return {
        "challenge": wyzwanie,
        "rpId": strona.rp_id,
        "timeout": minuty * 60_000,
        "userVerification": "required",
        "allowCredentials": [{"type": "public-key", "id": identyfikator} for identyfikator in dopuszczone],
    }


async def _nowe_wyzwanie_asercji(
    request: Request, user_id: uuid.UUID | None, next_: str, zrodlo: str = ""
) -> dict[str, Any]:
    settings = _ustawienia(request)
    strona = uslugi.strona_webauthn(settings)
    wyzwanie = webauthn.b64(secrets.token_bytes(32))
    async with _baza(request).session() as session:
        dopuszczone: list[str] = []
        if user_id is not None:
            dopuszczone = [k.credential_id for k in await uslugi.klucze_dostepu(session, user_id)]
            if not dopuszczone:
                raise HTTPException(status.HTTP_409_CONFLICT, "To konto nie ma kluczy dostępu.")
        token = await uslugi.utworz_wyzwanie(
            session, settings, uslugi.KLUCZ_LOGOWANIE, user_id, wyzwanie=wyzwanie, next=next_, zrodlo=zrodlo
        )
    return {
        "wyzwanie": token,
        "opcje": _opcje_asercji(wyzwanie, strona, settings.mfa_wyzwanie_minuty, dopuszczone),
    }


@router.post("/logowanie/mfa/klucz/opcje")
async def opcje_klucza_po_hasle(payload: WyzwanieDrugiegoSkladnika, request: Request) -> dict[str, Any]:
    """Opcje ``navigator.credentials.get`` dla klucza dostępu użytego jako drugi składnik po haśle."""
    konta.sprawdz_naglowek(request)
    try:
        uslugi.strona_webauthn(_ustawienia(request))
    except uslugi.BladDwuetapowe as blad:
        raise _niedostepne(blad) from blad
    async with _baza(request).session() as session:
        try:
            wpis = await uslugi.pobierz_wyzwanie(session, payload.wyzwanie, uslugi.DRUGI_SKLADNIK)
        except uslugi.BladDwuetapowe as blad:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, str(blad)) from blad
        user_id, dalej, zrodlo = wpis.user_id, wpis.next, wpis.zrodlo
    return await _nowe_wyzwanie_asercji(request, user_id, dalej, zrodlo)


@router.post("/logowanie/klucz/opcje")
async def opcje_klucza_bez_hasla(payload: PoczatekLogowaniaKluczem, request: Request) -> dict[str, Any]:
    """Opcje ``navigator.credentials.get`` dla logowania samym kluczem dostępu (bez hasła)."""
    konta.sprawdz_naglowek(request)
    try:
        uslugi.strona_webauthn(_ustawienia(request))
    except uslugi.BladDwuetapowe as blad:
        raise _niedostepne(blad) from blad
    limit = z_zadania(request, "klucz-opcje", OPCJE_KLUCZA_NA_ADRES)
    adres_ip = grupa_adresu(client_ip(request))
    if await limit.zablokowany(adres_ip):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, ZA_DUZO_PROB_KODU)
    await limit.porazka(adres_ip)
    return await _nowe_wyzwanie_asercji(request, None, payload.next)


@router.post("/logowanie/klucz")
async def logowanie_kluczem(
    payload: LogowanieKluczem, request: Request, response: Response
) -> dict[str, Any]:
    """Kończy logowanie kluczem dostępu: bez hasła albo jako drugi składnik po haśle."""
    konta.sprawdz_naglowek(request)
    settings = _ustawienia(request)
    try:
        strona = uslugi.strona_webauthn(settings)
    except uslugi.BladDwuetapowe as blad:
        raise _niedostepne(blad) from blad
    limit = z_zadania(request, "logowanie-klucz")
    adres_ip = grupa_adresu(client_ip(request))
    if await limit.zablokowany(adres_ip):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, ZA_DUZO_PROB_KODU)
    wynik: tuple[PortalUser, str, Any, str] | None = None
    async with _baza(request).session() as session:
        try:
            wpis = await uslugi.pobierz_wyzwanie(session, payload.wyzwanie, uslugi.KLUCZ_LOGOWANIE)
        except uslugi.BladDwuetapowe as blad:
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, str(blad)) from blad
        if not await uslugi.zuzyj_wyzwanie(session, wpis):
            raise HTTPException(status.HTTP_401_UNAUTHORIZED, WYGASLO)
        klucz = await session.scalar(
            select(PortalKluczDostepu).where(PortalKluczDostepu.credential_id == payload.id[:1024])
        )
        user = await session.get(PortalUser, klucz.user_id) if klucz is not None else None
        poprawny = klucz is not None and user is not None and user.active
        poprawny = poprawny and (wpis.user_id is None or wpis.user_id == klucz.user_id)
        if poprawny and payload.user_handle:
            try:
                poprawny = webauthn.z_b64(payload.user_handle) == klucz.user_id.bytes
            except webauthn.BladWebauthn:
                poprawny = False
        if poprawny:
            try:
                asercja = webauthn.weryfikuj_asercje(
                    klucz.klucz_publiczny,
                    klucz.licznik,
                    payload.client_data_json,
                    payload.authenticator_data,
                    payload.signature,
                    wpis.wyzwanie,
                    strona,
                )
            except webauthn.BladWebauthn:
                poprawny = False
        if not poprawny:
            zdarzenia_logowania.zapisz(
                session,
                klucz.user_id if klucz else None,
                zdarzenia_logowania.MFA_NIEUDANE,
                request=request,
                szczegoly={"sposob": "klucz_dostepu"},
            )
        else:
            klucz.licznik, klucz.ostatnio_at = asercja.licznik, utcnow()
            if wpis.user_id is not None:
                await session.execute(
                    delete(PortalWyzwanieLogowania).where(
                        PortalWyzwanieLogowania.user_id == user.id,
                        PortalWyzwanieLogowania.rodzaj == uslugi.DRUGI_SKLADNIK,
                    )
                )
            amr = uslugi.amr_klucza(klucz, po_hasle=wpis.user_id is not None, zrodlo=wpis.zrodlo)
            await konta.usun_wygasle(session)
            token, czas = await konta.zaloz_sesje(session, user, request, settings.session_days, amr)
            zdarzenia_logowania.zapisz(
                session, user.id, zdarzenia_logowania.LOGOWANIE, request=request, szczegoly={"amr": amr}
            )
            wynik = (user, token, czas, wpis.next)
    if wynik is None:
        await limit.porazka(adres_ip)
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED, "Nie udało się zalogować kluczem dostępu. Spróbuj jeszcze raz."
        )
    await limit.sukces(adres_ip)
    user, token, czas, dalej = wynik
    return await _koniec_logowania(request, response, user, token, czas, dalej)

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
