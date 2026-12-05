# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/api/sso.py
# Responsibility:   Implements sso.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Logowanie zewnętrzne (Google, Microsoft): wykaz dostawców, początek i powrót logowania, powiązania konta.

Przebieg opisuje ``nexus_accounts.sso``. Błędy wracają do strony jako kod w parametrze ``sso_blad``
(strona zamienia go na komunikat), bo powrót od dostawcy jest zwykłą nawigacją przeglądarki.
"""

from __future__ import annotations

import secrets
import uuid
from typing import Any
from urllib.parse import urlencode

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import RedirectResponse, Response

from nexus_accounts import accounts as konta
from nexus_accounts import consents as zgody
from nexus_accounts import security_log as dziennik_bezpieczenstwa
from nexus_accounts import sso
from nexus_accounts.two_factor import services as dwuetapowe
from nexus_home import account_events
from nexus_home.config import Settings
from nexus_home.db import Database, utcnow
from nexus_home.models.accounts import PortalUser
from nexus_home.models.sso import PowiazanieSso

router = APIRouter(prefix="/api/account/sso", tags=["sso"])

BEZ_PAMIECI = {"Cache-Control": "no-store"}
STRONA_LOGOWANIA = "/login"
STRONA_REJESTRACJI = "/create-account"
STRONA_KONTA = "/account"
SCIEZKA_CIASTECZKA = "/api/account/sso"


def _ustawienia(request: Request) -> Settings:
    return request.app.state.settings


def _baza(request: Request) -> Database:
    return request.app.state.database


def _dostawca(request: Request, kod: str) -> sso.Dostawca:
    dostawca = sso.dostawca_wlaczony(_ustawienia(request), kod)
    if dostawca is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "To logowanie nie jest dostępne.")
    return dostawca


def _powrot_z_bledem(cel: str, kod_bledu: str, nastepny: str = "") -> RedirectResponse:
    strona = {"rejestracja": STRONA_REJESTRACJI, "polaczenie": f"{STRONA_KONTA}"}.get(cel, STRONA_LOGOWANIA)
    parametry = {"sso_blad": kod_bledu}
    if nastepny and cel != "polaczenie":
        parametry["next"] = nastepny
    odpowiedz = RedirectResponse(f"{strona}?{urlencode(parametry)}", status_code=302, headers=BEZ_PAMIECI)
    odpowiedz.delete_cookie(sso.CIASTECZKO_PRZEGLADARKI, path=SCIEZKA_CIASTECZKA)
    return odpowiedz


@router.get("")
async def wykaz(request: Request) -> dict[str, Any]:
    """Włączeni dostawcy; bez konfiguracji lista jest pusta, a strony nie pokazują przycisków."""
    return {"dostawcy": [{"kod": d.kod, "nazwa": d.nazwa} for d in sso.dostawcy(_ustawienia(request))]}


@router.get("/connections")
async def polaczenia(
    request: Request, user: PortalUser = Depends(konta.wymagaj_konta)
) -> list[dict[str, Any]]:
    nazwy = {d.kod: d.nazwa for d in sso.dostawcy(_ustawienia(request))}
    async with _baza(request).session() as session:
        wpisy = await sso.powiazania_konta(session, user.id)
    return [
        {
            "id": str(wpis.id),
            "dostawca": wpis.dostawca,
            "nazwa": nazwy.get(wpis.dostawca, wpis.dostawca.capitalize()),
            "email": wpis.email,
            "utworzone": wpis.utworzone_at.isoformat(),
            "ostatnie_logowanie": wpis.ostatnie_logowanie_at.isoformat()
            if wpis.ostatnie_logowanie_at
            else None,
        }
        for wpis in wpisy
    ]


@router.delete("/connections/{polaczenie_id}")
async def odlacz(
    polaczenie_id: uuid.UUID, request: Request, user: PortalUser = Depends(konta.wymagaj_konta)
) -> dict[str, bool]:
    async with _baza(request).session() as session:
        wpis = await session.get(PowiazanieSso, polaczenie_id)
        if wpis is None or wpis.user_id != user.id:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "Nie znaleziono połączenia.")
        await session.delete(wpis)
        dziennik_bezpieczenstwa.zapisz(
            session,
            user.id,
            dziennik_bezpieczenstwa.SSO_ODLACZONE,
            request=request,
            szczegoly={"dostawca": wpis.dostawca},
        )
    return {"ok": True}


@router.get("/{kod}/start")
async def start(
    kod: str, request: Request, cel: str = "logowanie", next: str = "", zgoda: bool = False
) -> Response:
    """Przekierowuje do dostawcy; ``cel``: logowanie, rejestracja (z ``zgoda``) albo polaczenie."""
    dostawca = _dostawca(request, kod)
    ustawienia = _ustawienia(request)
    if cel not in sso.CELE:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Nieznany cel logowania.")
    nastepny = konta.bezpieczny_adres(next, ustawienia.powrot_dozwolone)
    konto_id: uuid.UUID | None = None
    if cel == "polaczenie":
        user = await konta.konto_sesji(request)
        if user is None:
            return _powrot_z_bledem("logowanie", "sesja")
        konto_id = user.id
    async with _baza(request).session() as session:
        adres, przegladarka = await sso.rozpocznij(
            session,
            ustawienia,
            dostawca,
            cel=cel,
            konto_id=konto_id,
            zgoda=zgoda and cel != "polaczenie",
            nastepny=nastepny,
        )
    odpowiedz = RedirectResponse(adres, status_code=302, headers=BEZ_PAMIECI)
    odpowiedz.set_cookie(
        sso.CIASTECZKO_PRZEGLADARKI,
        przegladarka,
        max_age=int(sso.TTL_PRZEBIEGU.total_seconds()),
        httponly=True,
        secure=ustawienia.cookie_secure,
        samesite="lax",
        path=SCIEZKA_CIASTECZKA,
    )
    return odpowiedz


@router.get("/{kod}/return")
async def powrot(
    kod: str,
    request: Request,
    code: str = "",
    state: str = "",
    error: str = "",
) -> Response:
    """Powrót od dostawcy: zakłada sesję konta albo wraca na stronę z kodem błędu."""
    dostawca = _dostawca(request, kod)
    ustawienia = _ustawienia(request)
    baza = _baza(request)
    przegladarka = request.cookies.get(sso.CIASTECZKO_PRZEGLADARKI, "")
    async with baza.session() as session:
        przebieg = await sso.zuzyj_przebieg(session, state) if state else None
    cel = przebieg.cel if przebieg is not None else "logowanie"
    nastepny = przebieg.nastepny if przebieg is not None else ""
    try:
        przebieg = sso.sprawdz_przebieg(przebieg, przegladarka, kod)
        if error or not code:
            raise sso.BladSso("odmowa")
        tozsamosc = await sso.pobierz_tozsamosc(
            ustawienia, dostawca, code, przebieg, getattr(request.app.state, "sso_transport", None)
        )
    except sso.BladSso as blad:
        return _powrot_z_bledem(cel, _kod_bledu(blad), nastepny)
    wynik = await _zakoncz_logowanie(request, przebieg, tozsamosc)
    if isinstance(wynik, str):
        return _powrot_z_bledem(cel, wynik, nastepny)
    odpowiedz, token, czas = wynik
    odpowiedz.delete_cookie(sso.CIASTECZKO_PRZEGLADARKI, path=SCIEZKA_CIASTECZKA)
    if token:
        konta.ustaw_ciasteczko(odpowiedz, token, czas, ustawienia)
    return odpowiedz


def _kod_bledu(blad: sso.BladSso) -> str:
    kody = {"wygasle", "odmowa"}
    return blad.komunikat if blad.komunikat in kody else "dostawca"


async def _zakoncz_logowanie(request: Request, przebieg: Any, tozsamosc: sso.Tozsamosc) -> Any:
    """Łączy tożsamość z kontem, loguje albo zakłada konto: ``(odpowiedź, token, czas)`` albo kod błędu."""
    ustawienia = _ustawienia(request)
    nastepny = przebieg.nastepny
    async with _baza(request).session() as session:
        istniejace = await sso.powiazanie(session, tozsamosc.dostawca, tozsamosc.podmiot)
        if przebieg.cel == "polaczenie":
            user = await konta.konto_sesji(request)
            if user is None or user.id != przebieg.konto_id:
                return "sesja"
            if istniejace is not None and istniejace.user_id != user.id:
                return "zajete"
            if istniejace is None:
                session.add(
                    PowiazanieSso(
                        user_id=user.id,
                        dostawca=tozsamosc.dostawca,
                        podmiot=tozsamosc.podmiot,
                        email=tozsamosc.email,
                    )
                )
                dziennik_bezpieczenstwa.zapisz(
                    session,
                    user.id,
                    dziennik_bezpieczenstwa.SSO_POLACZONE,
                    request=request,
                    szczegoly={"dostawca": tozsamosc.dostawca},
                )
            return RedirectResponse(f"{STRONA_KONTA}#bezpieczenstwo", 302, headers=BEZ_PAMIECI), "", None
        if istniejace is not None:
            user = await session.get(PortalUser, istniejace.user_id)
            if user is None:
                return "dostawca"
            if not user.active:
                return "zablokowane"
        else:
            if not tozsamosc.email_potwierdzony:
                return "adres"
            if await konta.znajdz_konto(session, tozsamosc.email) is not None:
                return "konto_istnieje"
            if ustawienia.poczta_domena_kont:
                # Konto zaczyna się od wyboru nazwy adresu w domenie kont; zewnętrzne konto
                # można połączyć dopiero z założonym kontem.
                return "adres_wybor"
            if not przebieg.zgoda:
                return "brak_konta"
            if not ustawienia.registration_open:
                return "rejestracja_zamknieta"
            try:
                user = await konta.utworz_konto(
                    session, tozsamosc.email, secrets.token_urlsafe(32), tozsamosc.nazwa
                )
            except konta.BladKonta:
                await session.rollback()
                return "konto_istnieje"
            user.email_confirmed_at = utcnow()
            await zgody.zapisz_zgody_rejestracji(session, user.id)
            account_events.konto_zarejestrowane(session)
            session.add(
                PowiazanieSso(
                    user_id=user.id,
                    dostawca=tozsamosc.dostawca,
                    podmiot=tozsamosc.podmiot,
                    email=tozsamosc.email,
                )
            )
            dziennik_bezpieczenstwa.zapisz(
                session,
                user.id,
                dziennik_bezpieczenstwa.KONTO_ZALOZONE,
                request=request,
                szczegoly={"dostawca": tozsamosc.dostawca},
            )
        if istniejace is not None:
            istniejace.ostatnie_logowanie_at = utcnow()
        if await dwuetapowe.totp_wlaczone(session, user.id):
            # Konto z drugim składnikiem nie loguje się samym kontem zewnętrznym: sesja powstaje po kodzie.
            wyzwanie = await dwuetapowe.utworz_wyzwanie(
                session,
                ustawienia,
                dwuetapowe.DRUGI_SKLADNIK,
                user.id,
                next=nastepny,
                zrodlo=dwuetapowe.ZRODLO_SSO,
            )
            metody = "kod" + (",klucz_dostepu" if await dwuetapowe.klucze_dostepu(session, user.id) else "")
            dziennik_bezpieczenstwa.zapisz(
                session,
                user.id,
                dziennik_bezpieczenstwa.SSO_LOGOWANIE,
                request=request,
                szczegoly={"dostawca": tozsamosc.dostawca, "etap": "drugi_skladnik"},
            )
            cel = f"{STRONA_LOGOWANIA}#{urlencode({'mfa': wyzwanie, 'metody': metody})}"
            return RedirectResponse(cel, 302, headers=BEZ_PAMIECI), "", None
        token, czas = await konta.zaloz_sesje(
            session, user, request, ustawienia.session_days, dwuetapowe.AMR_SSO
        )
        dziennik_bezpieczenstwa.zapisz(
            session,
            user.id,
            dziennik_bezpieczenstwa.SSO_LOGOWANIE,
            request=request,
            szczegoly={"dostawca": tozsamosc.dostawca},
        )
    adres = nastepny or STRONA_KONTA
    return RedirectResponse(adres, 302, headers=BEZ_PAMIECI), token, czas

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
