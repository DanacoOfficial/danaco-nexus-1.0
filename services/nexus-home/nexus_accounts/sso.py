# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/sso.py
# Responsibility:   Implements sso.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Logowanie zewnętrzne (Google, Microsoft) przez OpenID Connect z kodem autoryzacji i PKCE.

Home jest tu klientem poufnym dostawcy: identyfikator aplikacji OAuth podaje
``DANACO_NEXUS_1_HOME_SSO_*_CLIENT_ID``,
sekret leży w pliku ``sekrety/sso-<dostawca>-sekret`` etapu. Dostawca bez identyfikatora albo sekretu jest
wyłączony (``dostawcy`` go nie zwraca, a strony nie pokazują przycisku).

Zasady bezpieczeństwa:

* powiązanie to para (dostawca, ``sub``); konto nigdy nie łączy się z tożsamością samym adresem e-mail;
* nowe konto powstaje tylko z adresu, który dostawca potwierdził (``email_verified``), więc nie z Microsoft:
  jego ``email`` bywa niepotwierdzony i można go ustawić na cudzy adres;
* stan, ``nonce`` i weryfikator PKCE są po stronie serwera, a powrót musi przyjść z przeglądarki, która
  zaczęła logowanie (ciasteczko ``przegladarka``);
* ``id_token`` jest sprawdzany podpisem z JWKS dostawcy, wystawcą, odbiorcą, ważnością i ``nonce``;
  wystawcę Microsoft wyznacza ``tid`` z tokenu (aplikacja wielodzierżawna).

Moduł nie zna sesji kont; zakłada je warstwa API (``nexus_accounts.api.sso``).
"""

from __future__ import annotations

import base64
import hashlib
import re
import secrets
import time
import uuid
from dataclasses import dataclass
from datetime import timedelta
from typing import Any
from urllib.parse import urlencode

import httpx
import jwt
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from nexus_home.config import Settings
from nexus_home.db import utcnow
from nexus_home.models.sso import PowiazanieSso, PrzebiegSso

TTL_PRZEBIEGU = timedelta(minutes=10)
CZAS_ZADANIA_S = 10.0
KLUCZE_WAZNE_S = 3600.0
CIASTECZKO_PRZEGLADARKI = "nexus_home_sso"
CELE = ("logowanie", "rejestracja", "polaczenie")
ZAKRES = "openid email profile"
ALGORYTMY = ["RS256"]


class BladSso(Exception):
    """Logowanie zewnętrzne się nie udało; ``komunikat`` można pokazać użytkownikowi."""

    def __init__(self, komunikat: str) -> None:
        super().__init__(komunikat)
        self.komunikat = komunikat


@dataclass(frozen=True)
class Dostawca:
    kod: str
    nazwa: str
    adres_autoryzacji: str
    adres_tokenu: str
    adres_kluczy: str
    #: Dostawca potwierdza adres e-mail w ``email_verified``; bez tego nie zakładamy konta z jego adresu.
    potwierdza_adres: bool


def _dostawca(kod: str, settings: Settings) -> Dostawca | None:
    if kod == "google":
        return Dostawca(
            "google",
            "Google",
            "https://accounts.google.com/o/oauth2/v2/auth",
            "https://oauth2.googleapis.com/token",
            "https://www.googleapis.com/oauth2/v3/certs",
            True,
        )
    if kod == "microsoft":
        dzierzawa = settings.sso_microsoft_dzierzawa
        baza = f"https://login.microsoftonline.com/{dzierzawa}"
        return Dostawca(
            "microsoft",
            "Microsoft",
            f"{baza}/oauth2/v2.0/authorize",
            f"{baza}/oauth2/v2.0/token",
            f"https://login.microsoftonline.com/{dzierzawa}/discovery/v2.0/keys",
            False,
        )
    return None


def _identyfikator(kod: str, settings: Settings) -> str:
    return {"google": settings.sso_google_client_id, "microsoft": settings.sso_microsoft_client_id}.get(
        kod, ""
    )


def _plik_sekretu(kod: str, settings: Settings) -> Any:
    return {"google": settings.sso_google_sekret_plik, "microsoft": settings.sso_microsoft_sekret_plik}[kod]


def _sekret(kod: str, settings: Settings) -> str:
    try:
        return _plik_sekretu(kod, settings).read_text(encoding="utf-8").strip()
    except OSError:
        return ""


def dostawcy(settings: Settings) -> list[Dostawca]:
    """Włączeni dostawcy: z identyfikatorem aplikacji, sekretem i adresem etapu."""
    wlaczeni = []
    for kod in ("google", "microsoft"):
        dostawca = _dostawca(kod, settings)
        if dostawca and _identyfikator(kod, settings) and _sekret(kod, settings) and settings.public_url:
            wlaczeni.append(dostawca)
    return wlaczeni


def dostawca_wlaczony(settings: Settings, kod: str) -> Dostawca | None:
    return next((dostawca for dostawca in dostawcy(settings) if dostawca.kod == kod), None)


def adres_powrotu(settings: Settings, kod: str) -> str:
    return f"{settings.public_url.rstrip('/')}/api/account/sso/{kod}/return"


def _skrot(wartosc: str) -> str:
    return hashlib.sha256(wartosc.encode("utf-8")).hexdigest()


def _wyzwanie(weryfikator: str) -> str:
    return (
        base64.urlsafe_b64encode(hashlib.sha256(weryfikator.encode("ascii")).digest()).rstrip(b"=").decode()
    )


async def rozpocznij(
    session: AsyncSession,
    settings: Settings,
    dostawca: Dostawca,
    *,
    cel: str,
    konto_id: uuid.UUID | None,
    zgoda: bool,
    nastepny: str,
) -> tuple[str, str]:
    """Zapisuje przebieg i zwraca adres dostawcy oraz wartość ciasteczka przeglądarki."""
    stan = secrets.token_urlsafe(32)
    przegladarka = secrets.token_urlsafe(32)
    nonce = secrets.token_urlsafe(24)
    weryfikator = secrets.token_urlsafe(48)
    session.add(
        PrzebiegSso(
            stan_hash=_skrot(stan),
            dostawca=dostawca.kod,
            nonce=nonce,
            weryfikator=weryfikator,
            przegladarka_hash=_skrot(przegladarka),
            cel=cel,
            konto_id=konto_id,
            zgoda=zgoda,
            nastepny=nastepny,
            wygasa_at=utcnow() + TTL_PRZEBIEGU,
        )
    )
    parametry = {
        "client_id": _identyfikator(dostawca.kod, settings),
        "response_type": "code",
        "redirect_uri": adres_powrotu(settings, dostawca.kod),
        "scope": ZAKRES,
        "state": stan,
        "nonce": nonce,
        "code_challenge": _wyzwanie(weryfikator),
        "code_challenge_method": "S256",
    }
    if dostawca.kod == "google":
        parametry["prompt"] = "select_account"
    return f"{dostawca.adres_autoryzacji}?{urlencode(parametry)}", przegladarka


async def zuzyj_przebieg(session: AsyncSession, stan: str) -> PrzebiegSso | None:
    """Jednorazowo pobiera przebieg o podanym stanie (usuwa go z bazy); ``None``, gdy go nie ma."""
    przebieg = await session.get(PrzebiegSso, _skrot(stan))
    if przebieg is not None:
        await session.delete(przebieg)
    return przebieg


def sprawdz_przebieg(przebieg: PrzebiegSso | None, przegladarka: str, kod: str) -> PrzebiegSso:
    """Przebieg musi istnieć, należeć do dostawcy ``kod``, nie wygasnąć i wrócić do tej samej przeglądarki."""
    if przebieg is None:
        raise BladSso("wygasle")
    if (
        przebieg.dostawca != kod
        or przebieg.wygasa_at < utcnow()
        or not przegladarka
        or not secrets.compare_digest(przebieg.przegladarka_hash, _skrot(przegladarka))
    ):
        raise BladSso("wygasle")
    return przebieg


@dataclass(frozen=True)
class Tozsamosc:
    dostawca: str
    podmiot: str
    email: str
    email_potwierdzony: bool
    nazwa: str


_klucze: dict[str, tuple[float, dict[str, Any]]] = {}


async def _klucz_podpisu(dostawca: Dostawca, kid: str, transport: httpx.AsyncBaseTransport | None) -> Any:
    teraz = time.monotonic()
    wpis = _klucze.get(dostawca.adres_kluczy)
    if wpis is None or teraz - wpis[0] > KLUCZE_WAZNE_S or kid not in wpis[1]:
        try:
            async with httpx.AsyncClient(timeout=CZAS_ZADANIA_S, transport=transport) as http:
                odpowiedz = await http.get(dostawca.adres_kluczy)
                odpowiedz.raise_for_status()
                zestaw = odpowiedz.json()
        except (httpx.HTTPError, ValueError) as blad:
            raise BladSso(f"Nie udało się pobrać kluczy {dostawca.nazwa}. Spróbuj za chwilę.") from blad
        klucze = {
            str(jwk["kid"]): jwt.PyJWK.from_dict(jwk)
            for jwk in zestaw.get("keys", [])
            if jwk.get("kid") and jwk.get("kty") == "RSA"
        }
        _klucze[dostawca.adres_kluczy] = (teraz, klucze)
        wpis = _klucze[dostawca.adres_kluczy]
    klucz = wpis[1].get(kid)
    if klucz is None:
        raise BladSso("Nieznany klucz podpisu dostawcy.")
    return klucz.key


def _wystawca_poprawny(dostawca: Dostawca, dane: dict[str, Any]) -> bool:
    wystawca = str(dane.get("iss", ""))
    if dostawca.kod == "google":
        return wystawca in ("https://accounts.google.com", "accounts.google.com")
    dzierzawa = str(dane.get("tid", ""))
    return bool(re.fullmatch(r"[0-9a-f-]{36}", dzierzawa)) and wystawca == (
        f"https://login.microsoftonline.com/{dzierzawa}/v2.0"
    )


async def pobierz_tozsamosc(
    settings: Settings,
    dostawca: Dostawca,
    kod: str,
    przebieg: PrzebiegSso,
    transport: httpx.AsyncBaseTransport | None = None,
) -> Tozsamosc:
    """Wymienia kod na ``id_token`` i zwraca zweryfikowaną tożsamość."""
    try:
        async with httpx.AsyncClient(timeout=CZAS_ZADANIA_S, transport=transport) as http:
            odpowiedz = await http.post(
                dostawca.adres_tokenu,
                data={
                    "grant_type": "authorization_code",
                    "code": kod,
                    "redirect_uri": adres_powrotu(settings, dostawca.kod),
                    "client_id": _identyfikator(dostawca.kod, settings),
                    "client_secret": _sekret(dostawca.kod, settings),
                    "code_verifier": przebieg.weryfikator,
                },
            )
    except httpx.HTTPError as blad:
        raise BladSso(f"{dostawca.nazwa} nie odpowiada. Spróbuj za chwilę.") from blad
    if odpowiedz.status_code != 200:
        raise BladSso(f"{dostawca.nazwa} odrzucił logowanie. Zacznij od nowa.")
    try:
        id_token = str(odpowiedz.json()["id_token"])
        kid = str(jwt.get_unverified_header(id_token)["kid"])
        klucz = await _klucz_podpisu(dostawca, kid, transport)
        dane = jwt.decode(
            id_token,
            klucz,
            algorithms=ALGORYTMY,
            audience=_identyfikator(dostawca.kod, settings),
            options={"require": ["exp", "iat", "iss", "sub", "aud"]},
        )
    except BladSso:
        raise
    except (KeyError, ValueError, jwt.PyJWTError) as blad:
        raise BladSso(f"Odpowiedź {dostawca.nazwa} jest nieprawidłowa. Zacznij od nowa.") from blad
    if not _wystawca_poprawny(dostawca, dane) or not secrets.compare_digest(
        str(dane.get("nonce", "")), przebieg.nonce
    ):
        raise BladSso(f"Odpowiedź {dostawca.nazwa} jest nieprawidłowa. Zacznij od nowa.")
    email = str(dane.get("email") or "").strip().lower()
    potwierdzony = dostawca.potwierdza_adres and dane.get("email_verified") in (True, "true")
    return Tozsamosc(
        dostawca.kod,
        str(dane["sub"])[:255],
        email,
        bool(email) and potwierdzony,
        str(dane.get("name") or "")[:120],
    )


async def powiazanie(session: AsyncSession, dostawca: str, podmiot: str) -> PowiazanieSso | None:
    return await session.scalar(
        select(PowiazanieSso).where(PowiazanieSso.dostawca == dostawca, PowiazanieSso.podmiot == podmiot)
    )


async def powiazania_konta(session: AsyncSession, user_id: uuid.UUID) -> list[PowiazanieSso]:
    return list(
        (
            await session.scalars(
                select(PowiazanieSso)
                .where(PowiazanieSso.user_id == user_id)
                .order_by(PowiazanieSso.utworzone_at)
            )
        ).all()
    )


async def usun_konto(session: AsyncSession, user_id: uuid.UUID) -> None:
    await session.execute(delete(PowiazanieSso).where(PowiazanieSso.user_id == user_id))
    await session.execute(delete(PrzebiegSso).where(PrzebiegSso.konto_id == user_id))


async def usun_wygasle(session: AsyncSession) -> None:
    await session.execute(delete(PrzebiegSso).where(PrzebiegSso.wygasa_at < utcnow()))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
