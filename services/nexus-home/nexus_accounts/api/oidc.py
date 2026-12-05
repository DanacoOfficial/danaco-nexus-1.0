# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/api/oidc.py
# Responsibility:   Implements oidc.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Punkty dostawcy OIDC: odkrywanie, JWKS, authorize, token, userinfo, revoke, end-session.

Logowanie w ``/oauth/authorize`` to istniejąca sesja konta Nexus Home; bez niej
przekierowanie na ``/login`` z powrotem do authorize. Klienci są aplikacjami pierwszej
strony, więc nie ma ekranu zgody. Szczegóły protokołu: ``nexus_home/oidc/serwis.py``.
"""

from __future__ import annotations

import base64
import html
import logging
import re
import uuid
from datetime import datetime
from typing import Any
from urllib.parse import parse_qsl, quote, urlencode

from fastapi import APIRouter, Request
from fastapi.responses import HTMLResponse, JSONResponse, RedirectResponse, Response
from sqlalchemy import delete

from nexus_accounts import accounts as konta
from nexus_accounts import security_log as dziennik_bezpieczenstwa
from nexus_accounts.api.auth import client_ip, grupa_adresu, token_hash
from nexus_accounts.attempt_limits import z_zadania
from nexus_accounts.oidc import reauthentication as ponowne_logowanie
from nexus_accounts.oidc import service as serwis
from nexus_accounts.oidc.claims import roszczenia_konta
from nexus_accounts.oidc.clients import (
    KLIENCI,
    ZAKRESY,
    ZASOBY,
    AdresyKlienta,
    Klient,
    adresy_klienta,
    odbiorcy,
)
from nexus_accounts.oidc.keys import ALGORYTM, BrakKlucza, magazyn
from nexus_accounts.oidc.tokens import (
    ACR_JEDEN_SKLADNIK,
    ACR_WIELE_SKLADNIKOW,
    TTL_DOSTEPU,
    TYP_DOSTEPU,
    TYP_ID,
    BladTokenu,
    id_token,
    sprawdz_token_dostepu,
    token_dostepu,
    wystawca,
    zweryfikuj,
)
from nexus_accounts.two_factor import services as dwuetapowe
from nexus_home import app_keys
from nexus_home.config import Settings
from nexus_home.db import Database, utcnow
from nexus_home.models.accounts import PortalSession

router = APIRouter(tags=["oidc"], include_in_schema=False)
logger = logging.getLogger(__name__)

BEZ_PAMIECI = {"Cache-Control": "no-store", "Pragma": "no-cache", "X-Robots-Tag": "noindex"}
PUBLICZNE = {"Cache-Control": "public, max-age=300", "X-Robots-Tag": "noindex"}
ZAKRESY_ZASOBOW = frozenset().union(*ZASOBY.values())
_WYZWANIE = re.compile(r"^[A-Za-z0-9_-]{43}$")
#: Nieudane wymiany w /oauth/token z jednego adresu IP, po których punkt odpowiada 429 na 15 minut.
NIEUDANE_WYMIANY_NA_15_MIN = 30


def _ustawienia(request: Request) -> Settings:
    return request.app.state.settings


def _baza(request: Request) -> Database:
    return request.app.state.database


def _json(dane: dict[str, Any], kod: int = 200, naglowki: dict[str, str] | None = None) -> JSONResponse:
    return JSONResponse(dane, status_code=kod, headers=naglowki or BEZ_PAMIECI)


def _blad(kod: str, opis: str, status: int = 400) -> JSONResponse:
    return _json({"error": kod, "error_description": opis}, status)


def _nieskonfigurowany() -> JSONResponse:
    return _blad("temporarily_unavailable", "Dostawca logowania nie jest skonfigurowany.", 503)


def _strona(tytul: str, tresc: str, kod: int = 200) -> HTMLResponse:
    dokument = (
        '<!doctype html><html lang="pl"><head><meta charset="utf-8">'
        '<meta name="viewport" content="width=device-width, initial-scale=1">'
        f"<title>{html.escape(tytul)} – Danaco Nexus</title>"
        "<style>body{font-family:system-ui,sans-serif;background:#f7f7f5;color:#1b1d22;display:grid;"
        "place-items:center;min-height:100vh;margin:0;padding:16px}main{max-width:28rem;text-align:center}"
        "h1{font-size:1.5rem}p{color:#4a4f5a}</style></head>"
        f"<body><main><h1>{html.escape(tytul)}</h1><p>{html.escape(tresc)}</p></main></body></html>"
    )
    return HTMLResponse(dokument, status_code=kod, headers=BEZ_PAMIECI)


def _adresy(settings: Settings, klient: Klient, wystawca_etapu: str) -> AdresyKlienta:
    return adresy_klienta(klient, wystawca_etapu, settings.oidc_adresy_klientow, settings.adresy_aplikacji)


def _przekierowanie(adres: str, parametry: dict[str, str]) -> RedirectResponse:
    znak = "&" if "?" in adres else "?"
    return RedirectResponse(f"{adres}{znak}{urlencode(parametry)}", status_code=302, headers=BEZ_PAMIECI)


@router.get("/.well-known/openid-configuration")
async def konfiguracja(request: Request) -> Response:
    adres = wystawca(_ustawienia(request))
    if not adres:
        return _nieskonfigurowany()
    return _json(
        {
            "issuer": adres,
            "authorization_endpoint": f"{adres}/oauth/authorize",
            "token_endpoint": f"{adres}/oauth/token",
            "userinfo_endpoint": f"{adres}/oauth/userinfo",
            "revocation_endpoint": f"{adres}/oauth/revoke",
            "end_session_endpoint": f"{adres}/oauth/end-session",
            "jwks_uri": f"{adres}/.well-known/jwks.json",
            "scopes_supported": list(ZAKRESY),
            "response_types_supported": ["code"],
            "response_modes_supported": ["query"],
            "grant_types_supported": ["authorization_code", "refresh_token"],
            "subject_types_supported": ["public"],
            "id_token_signing_alg_values_supported": [ALGORYTM],
            "token_endpoint_auth_methods_supported": ["none"],
            "revocation_endpoint_auth_methods_supported": ["none"],
            "code_challenge_methods_supported": ["S256"],
            "acr_values_supported": [ACR_WIELE_SKLADNIKOW, ACR_JEDEN_SKLADNIK],
            "prompt_values_supported": ["none", "login", "create"],
            "authorization_response_iss_parameter_supported": True,
            "backchannel_logout_supported": bool(_ustawienia(request).oidc_wylogowanie_zaplecza),
            "backchannel_logout_session_supported": bool(_ustawienia(request).oidc_wylogowanie_zaplecza),
            "claims_supported": [
                "sub",
                "iss",
                "aud",
                "exp",
                "iat",
                "auth_time",
                "acr",
                "amr",
                "nonce",
                "sid",
                "email",
                "email_verified",
                "name",
                "locale",
            ],
            "resource_indicators_supported": list(ZASOBY),
        },
        naglowki=PUBLICZNE,
    )


@router.get("/.well-known/jwks.json")
async def jwks(request: Request) -> Response:
    klucze = magazyn(_ustawienia(request).oidc_klucze_dir)
    try:
        klucze.aktywny()
    except BrakKlucza:
        return _nieskonfigurowany()
    return _json({"keys": [klucz.jwk() for klucz in klucze.opublikowane()]}, naglowki=PUBLICZNE)


async def _zalogowane_konto(request: Request) -> tuple[uuid.UUID, datetime, str] | None:
    """Konto z ważnej sesji Nexus Home, chwila zalogowania tej sesji (nie ostatniego logowania konta)
    i sposoby uwierzytelnienia sesji (``amr``)."""
    zalogowanie = await konta.zalogowanie_sesji(request)
    if zalogowanie is not None:
        return zalogowanie[0].id, zalogowanie[1], zalogowanie[2]
    return None


def _wznowienie_po_logowaniu(request: Request, settings: Settings) -> str:
    """Zapytanie ``/oauth/authorize`` po ponownym logowaniu: bez ``prompt=login``, ze znacznikiem chwili."""
    pozostale = []
    for nazwa, wartosc in parse_qsl(request.url.query, keep_blank_values=True):
        if nazwa == ponowne_logowanie.PARAMETR:
            continue
        if nazwa == "prompt":
            wartosc = " ".join(czesc for czesc in wartosc.split() if czesc not in ("login", "create"))
            if not wartosc:
                continue
        pozostale.append((nazwa, wartosc))
    pozostale.append((ponowne_logowanie.PARAMETR, ponowne_logowanie.znacznik(settings, utcnow())))
    return f"/oauth/authorize?{urlencode(pozostale)}"


async def _wymaga_ponownego_logowania(
    request: Request, settings: Settings, konto: tuple[uuid.UUID, datetime, str]
) -> bool:
    """Czy żądanie klienta (``prompt=login``, ``max_age``, ``acr_values``) wymaga nowego logowania.

    Sesja założona po chwili ze znacznika ``wymus_od`` spełnia wymóg ponownego logowania, więc ``max_age``
    i ``prompt=login`` nie dają pętli. ``acr_values`` jest życzeniem klienta (OIDC Core §3.1.2.1): poziom
    z wieloma składnikami wymusza logowanie tylko dla konta, które ma drugi składnik, i tylko raz; konto bez
    niego dostaje token z faktycznym ``acr``, a decyzję podejmuje klient.
    """
    p = request.query_params
    teraz = utcnow()
    od = ponowne_logowanie.chwila_z_znacznika(settings, p.get(ponowne_logowanie.PARAMETR, ""), teraz)
    if od is not None and konto[1] >= od:
        return False
    if "login" in p.get("prompt", "").split():
        return True
    if p.get("max_age") and (teraz - konto[1]).total_seconds() > int(p["max_age"]):
        return True
    if ACR_WIELE_SKLADNIKOW in p.get("acr_values", "").split() and "mfa" not in konto[2].split():
        async with _baza(request).session() as session:
            return await dwuetapowe.totp_wlaczone(session, konto[0]) or bool(
                await dwuetapowe.klucze_dostepu(session, konto[0])
            )
    return False


@router.get("/oauth/authorize")
async def authorize(request: Request) -> Response:
    settings = _ustawienia(request)
    adres = wystawca(settings)
    if not adres:
        return _nieskonfigurowany()
    p = request.query_params
    klient = KLIENCI.get(p.get("client_id", ""))
    if klient is None or p.get("redirect_uri") not in _adresy(settings, klient, adres).powrot:
        return _strona(
            "Nieprawidłowe żądanie logowania",
            "Aplikacja podała nieznany identyfikator albo adres powrotu. Zaktualizuj aplikację.",
            400,
        )
    powrot = p["redirect_uri"]
    stan = p.get("state", "")

    def odmowa(kod: str, opis: str) -> RedirectResponse:
        parametry = {"error": kod, "error_description": opis, "iss": adres}
        return _przekierowanie(powrot, {**parametry, "state": stan} if stan else parametry)

    zakresy = p.get("scope", "").split()
    if p.get("response_type") != "code":
        return odmowa("unsupported_response_type", "Obsługiwany jest wyłącznie response_type=code.")
    if not stan or len(stan) > 500:
        return odmowa("invalid_request", "Brak parametru state.")
    if not p.get("nonce") or len(p.get("nonce", "")) > 200:
        return odmowa("invalid_request", "Brak parametru nonce.")
    if not p.get("code_challenge") or p.get("code_challenge_method") != "S256":
        return odmowa("invalid_request", "Wymagane PKCE z metodą S256.")
    if not _WYZWANIE.fullmatch(p["code_challenge"]):
        return odmowa("invalid_request", "Nieprawidłowe code_challenge.")
    if "openid" not in zakresy or any(zakres not in ZAKRESY for zakres in zakresy):
        return odmowa("invalid_scope", "Nieznany zakres albo brak zakresu openid.")
    prompty = p.get("prompt", "").split()
    if "none" in prompty and len(prompty) > 1:
        return odmowa("invalid_request", "Wartość prompt=none nie łączy się z innymi.")
    maks_wiek = p.get("max_age", "")
    if maks_wiek and not (maks_wiek.isascii() and maks_wiek.isdigit() and len(maks_wiek) <= 10):
        return odmowa("invalid_request", "Parametr max_age musi być liczbą sekund.")
    zalogowanie = await konta.zalogowanie_sesji(request)
    if zalogowanie is not None and zalogowanie[0].haslo_do_zmiany:
        # Konto startowe z hasłem początkowym nie loguje aplikacji, dopóki nie ustawi własnego hasła.
        return RedirectResponse("/account#bezpieczenstwo", status_code=302, headers=BEZ_PAMIECI)
    konto = await _zalogowane_konto(request)
    if konto is None or await _wymaga_ponownego_logowania(request, settings, konto):
        if "none" in prompty:
            return odmowa("login_required", "Wymagane logowanie.")
        cel = _wznowienie_po_logowaniu(request, settings)
        if "create" in prompty and konto is None:
            # Rejestracja z aplikacji to ten sam formularz Home; po założeniu konta wraca tu bez
            # ``prompt=create`` i kończy logowanie aplikacji.
            adres_rejestracji = f"/create-account?next={quote(cel, safe='')}"
            return RedirectResponse(adres_rejestracji, status_code=302, headers=BEZ_PAMIECI)
        return RedirectResponse(f"/login?next={quote(cel, safe='')}", status_code=302, headers=BEZ_PAMIECI)
    kod = await serwis.wydaj_kod(
        _baza(request),
        klient=klient.client_id,
        owner=konto[0],
        redirect_uri=powrot,
        zakres=" ".join(dict.fromkeys(zakresy)),
        nonce=p["nonce"],
        wyzwanie=p["code_challenge"],
        auth_time=konto[1],
        amr=konto[2],
        urzadzenie_identyfikator=p.get("device_id", ""),
        urzadzenie_nazwa=p.get("device_name", ""),
        sesja_hash=token_hash(request.cookies.get(settings.cookie_name, "")),
    )
    return _przekierowanie(powrot, {"code": kod, "state": stan, "iss": adres})


async def _odpowiedz_tokenu(
    request: Request, klient: Klient, wydanie: serwis.Wydanie, zakresy: list[str], zasob: str
) -> JSONResponse:
    settings = _ustawienia(request)
    rodzina = wydanie.rodzina
    odbiorcy_tokenu = [zasob] if zasob else odbiorcy(set(zakresy))
    zakresy_dostepu = [
        zakres
        for zakres in zakresy
        if zakres not in ZAKRESY_ZASOBOW or any(zakres in ZASOBY[aud] for aud in odbiorcy_tokenu)
    ]
    odpowiedz: dict[str, Any] = {
        "access_token": token_dostepu(
            settings, rodzina.owner_id, klient.client_id, zakresy_dostepu, rodzina.id, odbiorcy_tokenu
        ),
        "token_type": "Bearer",
        "expires_in": int(TTL_DOSTEPU.total_seconds()),
        "scope": " ".join(zakresy_dostepu),
    }
    if "openid" in zakresy:
        roszczenia = await roszczenia_konta(_baza(request), rodzina.owner_id, set(zakresy))
        odpowiedz["id_token"] = id_token(
            settings, klient.client_id, roszczenia, rodzina.id, rodzina.auth_time, wydanie.nonce, rodzina.amr
        )
    if wydanie.refresh_token:
        odpowiedz["refresh_token"] = wydanie.refresh_token
    return _json(odpowiedz)


@router.post("/oauth/token")
async def token(request: Request) -> Response:
    if not wystawca(_ustawienia(request)):
        return _nieskonfigurowany()
    limit = z_zadania(request, "oidc-wymiana", NIEUDANE_WYMIANY_NA_15_MIN)
    adres_ip = grupa_adresu(client_ip(request))
    # Serwer aplikacji (witryna Nexusa) odświeża tokeny wszystkich swoich sesji z jednego adresu:
    # licznik po adresie zablokowałby wszystkich jego użytkowników naraz, więc z kluczem aplikacji go nie ma.
    if app_keys.aplikacja_zadania(_ustawienia(request), request) is not None:
        return await _wymiana(request)
    if await limit.zablokowany(adres_ip):
        odpowiedz = _blad("temporarily_unavailable", "Zbyt wiele nieudanych prób. Spróbuj za 15 minut.", 429)
        odpowiedz.headers["Retry-After"] = "900"
        return odpowiedz
    wynik = await _wymiana(request)
    if wynik.status_code in (400, 401):
        await limit.porazka(adres_ip)
    return wynik


def _sekret_klienta(request: Request, pole: dict[str, str]) -> str:
    """Sekret podany w formularzu albo w ``Authorization: Basic`` (RFC 6749 §2.3.1); ``?`` — nieczytelny."""
    sekret = pole.get("client_secret", "")
    naglowek = request.headers.get("authorization", "")
    if not sekret and naglowek[:6].lower() == "basic ":
        try:
            sekret = base64.b64decode(naglowek[6:].strip(), validate=True).decode("utf-8").partition(":")[2]
        except (ValueError, UnicodeDecodeError):
            return "?"
    return sekret


def _klient_publiczny(request: Request, pole: dict[str, str]) -> Klient | None:
    """Klient z wykazu; niepusty sekret oznacza klienta, który nie jest naszym klientem publicznym."""
    klient = KLIENCI.get(pole.get("client_id", ""))
    if klient is None or _sekret_klienta(request, pole):
        return None
    return klient


def _zakresy_zadania(przyznane: list[str], pole: dict[str, str], zasob: str) -> list[str] | JSONResponse:
    """Zakresy wydawanego tokenu albo błąd ``invalid_scope``/``invalid_target`` — przed zużyciem grantu."""
    zakresy = przyznane
    if pole.get("scope"):
        zawezone = pole["scope"].split()
        if any(zakres not in przyznane for zakres in zawezone):
            return _blad("invalid_scope", "Zakres szerszy niż przyznany.")
        zakresy = list(dict.fromkeys(zawezone))
    if zasob and not ZASOBY[zasob] & set(zakresy):
        return _blad("invalid_target", "Przyznane zakresy nie obejmują tego zasobu.")
    return zakresy


async def _wymiana(request: Request) -> Response:
    formularz = await request.form()
    pole = {nazwa: str(formularz.get(nazwa) or "") for nazwa in formularz}
    klient = _klient_publiczny(request, pole)
    if klient is None:
        return _blad("invalid_client", "Nieznany klient albo klient publiczny z sekretem.", 401)
    zasob = pole.get("resource", "")
    if zasob and zasob not in ZASOBY:
        return _blad("invalid_target", "Nieznany zasób.")
    rodzaj = pole.get("grant_type", "")
    database = _baza(request)
    # Zakres i zasób sprawdza się na danych grantu odczytanych bez zużycia: odrzucone żądanie
    # nie może spalić kodu ani refresh tokenu (rotacja i wykrywanie ponownego użycia).
    try:
        if rodzaj == "authorization_code":
            if not all(pole.get(nazwa) for nazwa in ("code", "redirect_uri", "code_verifier")):
                return _blad("invalid_request", "Wymagane code, redirect_uri i code_verifier.")
            przyznane = await serwis.zakres_kodu(database, pole["code"], klient.client_id)
            if przyznane is not None and isinstance(
                odmowa := _zakresy_zadania(przyznane, {}, zasob), JSONResponse
            ):
                return odmowa
            wydanie = await serwis.wymien_kod(
                database, pole["code"], klient.client_id, pole["redirect_uri"], pole["code_verifier"]
            )
        elif rodzaj == "refresh_token":
            if not pole.get("refresh_token"):
                return _blad("invalid_request", "Wymagany refresh_token.")
            rodzina = await serwis.rodzina_tokenu(database, pole["refresh_token"])
            if (
                rodzina is not None
                and rodzina.klient == klient.client_id
                and isinstance(odmowa := _zakresy_zadania(rodzina.zakres.split(), pole, zasob), JSONResponse)
            ):
                return odmowa
            wydanie = await serwis.odswiez(database, pole["refresh_token"], klient.client_id)
        else:
            return _blad("unsupported_grant_type", "Obsługiwane: authorization_code, refresh_token.")
    except serwis.BladOAuth as blad:
        return _blad(blad.kod, blad.opis)
    zakresy = _zakresy_zadania(
        wydanie.rodzina.zakres.split(), pole if rodzaj == "refresh_token" else {}, zasob
    )
    if isinstance(zakresy, JSONResponse):
        return zakresy
    try:
        return await _odpowiedz_tokenu(request, klient, wydanie, zakresy, zasob)
    except BrakKlucza:
        logger.error("OIDC: brak klucza podpisu — uruchom nexus-home-cli oidc-klucze pokaz.")
        return _nieskonfigurowany()


@router.api_route("/oauth/userinfo", methods=["GET", "POST"])
async def userinfo(request: Request) -> Response:
    dostep = await sprawdz_token_dostepu(request, "openid", odbiorca=None)
    return _json(await roszczenia_konta(_baza(request), dostep.owner_id, set(dostep.zakresy)))


@router.post("/oauth/revoke")
async def revoke(request: Request) -> Response:
    """RFC 7009: odpowiedź 200 także dla nieznanego tokenu; unieważnia rodzinę tokenu."""
    settings = _ustawienia(request)
    formularz = await request.form()
    klient = _klient_publiczny(request, {nazwa: str(formularz.get(nazwa) or "") for nazwa in formularz})
    if klient is None:
        return _blad("invalid_client", "Nieznany klient albo klient publiczny z sekretem.", 401)
    wartosc = str(formularz.get("token") or "")
    database = _baza(request)
    rodzina = await serwis.rodzina_tokenu(database, wartosc) if wartosc else None
    if rodzina is not None:
        await serwis.uniewaznij_rodzine(database, rodzina.id, "wylogowanie", klient.client_id)
    elif wartosc.startswith("eyJ") and wystawca(settings):
        try:
            dane = zweryfikuj(settings, wartosc, TYP_DOSTEPU)
            if dane.get("client_id") == klient.client_id:
                await serwis.uniewaznij_rodzine(database, uuid.UUID(str(dane["sid"])), "wylogowanie")
        except (BladTokenu, KeyError, ValueError):
            pass
    return Response(status_code=200, headers=BEZ_PAMIECI)


@router.api_route("/oauth/end-session", methods=["GET", "POST"])
async def end_session(request: Request) -> Response:
    """Wylogowanie aplikacji: kończy rodzinę z ``id_token_hint`` i sesję tego konta w przeglądarce."""
    settings = _ustawienia(request)
    adres = wystawca(settings)
    if not adres:
        return _nieskonfigurowany()
    p = dict(request.query_params)
    if request.method == "POST":
        p |= {nazwa: str(wartosc) for nazwa, wartosc in (await request.form()).items()}
    database = _baza(request)
    klient = KLIENCI.get(p.get("client_id", ""))
    owner: uuid.UUID | None = None
    if p.get("id_token_hint"):
        try:
            dane = zweryfikuj(settings, p["id_token_hint"], TYP_ID, sprawdz_wygasniecie=False)
            klient_tokenu = KLIENCI.get(str(dane.get("aud", "")))
            if klient_tokenu is None or (klient is not None and klient is not klient_tokenu):
                raise BladTokenu("Token innego klienta.")
            klient, owner = klient_tokenu, uuid.UUID(str(dane["sub"]))
            await serwis.uniewaznij_rodzine(database, uuid.UUID(str(dane["sid"])), "wylogowanie")
        except (BladTokenu, KeyError, ValueError):
            return _strona("Nie wylogowano", "Aplikacja podała nieprawidłowy token wylogowania.", 400)
    token = request.cookies.get(settings.cookie_name, "")
    odpowiedz: Response
    powrot = p.get("post_logout_redirect_uri", "")
    if klient is not None and owner is not None and powrot in _adresy(settings, klient, adres).wylogowanie:
        parametry = {"state": p["state"]} if p.get("state") else {}
        odpowiedz = (
            _przekierowanie(powrot, parametry)
            if parametry
            else RedirectResponse(powrot, 302, headers=BEZ_PAMIECI)
        )
    else:
        aplikacja = klient.nazwa if klient is not None else "Aplikacja"
        odpowiedz = _strona("Wylogowano", f"{aplikacja}: wylogowano. Możesz zamknąć tę kartę.")
    if token and owner is not None:
        async with database.session() as session:
            usuniete = await session.execute(
                delete(PortalSession).where(
                    PortalSession.token_hash == token_hash(token), PortalSession.user_id == owner
                )
            )
            if usuniete.rowcount:
                # Wylogowanie z Home kończy też logowania innych aplikacji z tej samej sesji.
                await serwis.uniewaznij_sesje(session, token_hash(token))
                dziennik_bezpieczenstwa.zapisz(
                    session, owner, dziennik_bezpieczenstwa.WYLOGOWANIE, request=request
                )
        if usuniete.rowcount:
            odpowiedz.delete_cookie(settings.cookie_name, path="/", domain=settings.cookie_domain or None)
    return odpowiedz


@router.get("/oauth/nexus-one/callback")
@router.get("/oauth/nexus-one/android")
async def powrot_aplikacji(request: Request) -> Response:
    """Adres powrotu klientów: aplikacja przechwytuje nawigację, a strona zostaje tylko jako zapas."""
    if request.query_params.get("error"):
        return _strona("Logowanie nie powiodło się", "Wróć do aplikacji Nexus One i spróbuj ponownie.")
    return _strona("Zalogowano", "Możesz wrócić do aplikacji Nexus One i zamknąć tę kartę.")

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
