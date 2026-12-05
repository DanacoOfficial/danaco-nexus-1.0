# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/tests/home_mock.py
# Responsibility:   Implements home_mock.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Atrapa Nexus Home dla testów Nexusa: punkty z umowy kont (``repozytorium/umowy/konta/openapi.yaml``).

Konto bez wpisu jest aktywne z planem Pro i dużym saldem, więc testy niezwiązane z kontami nie muszą
go zakładać. Testy kont ustawiają wpis (``konto``), czytają zgłoszone obciążenia i wydają tokeny
podpisane kluczem atrapy (JWKS atrapy). Testy integracyjne z prawdziwym Home: ``test_home_integracja.py``.
"""

from __future__ import annotations

import json
import secrets
import time
import uuid
from dataclasses import dataclass, field
from typing import Any
from urllib.parse import parse_qs

import httpx
import jwt
from cryptography.hazmat.primitives.asymmetric import ec

ADRES = "http://home.test"
KLUCZ_APLIKACJI = "nxa_klucz-testowy-nexusa"
KLIENT = "nexus-web"
LIMITY_PRO = {
    "zadania_rownolegle": 4,
    "automatyzacje": 5,
    "konta": 1,
    "przestrzen_mb": 2048,
    "skrzynki": 1,
    "wersjonowanie": 1,
    "synchronizacja": 1,
}
#: Konto bez opłaconego planu: plan Osobisty w zakresie okresu próbnego, jak w Home.
LIMITY_BEZ_PLANU = {
    "zadania_rownolegle": 4,
    "automatyzacje": 0,
    "konta": 1,
    "przestrzen_mb": 100,
    "skrzynki": 0,
    "wersjonowanie": 0,
    "synchronizacja": 0,
}
PRZYDZIAL_PROBNY = 300
#: Plany Home z asystentem (umowa planów platformy): limity opłaconego planu i nazwa.
PLANY = {
    "premium": ("Personal Premium", {**LIMITY_BEZ_PLANU, "przestrzen_mb": 1024, "skrzynki": 1}),
    "professional": (
        "Professional",
        {**LIMITY_PRO, "zadania_rownolegle": 8, "automatyzacje": 20, "skrzynki": 10},
    ),
    "ultra": (
        "Ultra AI",
        {**LIMITY_PRO, "zadania_rownolegle": 8, "automatyzacje": 100, "konta": 5, "skrzynki": 10},
    ),
    "bez_limitu": (
        "Właściciel",
        {
            **LIMITY_PRO,
            "zadania_rownolegle": 1_000,
            "automatyzacje": 100_000,
            "konta": 1_000,
            "przestrzen_mb": 10_000_000,
            "skrzynki": 1_000,
        },
    ),
}
STATUSY_UPRAWNIAJACE = frozenset({"aktywna", "zalegla"})
#: Krotność pracy agenta planu (umowa planów platformy).
KROTNOSC_PLANU = {"premium": 1, "professional": 5, "ultra": 20, "bez_limitu": 20}


@dataclass
class KontoAtrapy:
    sub: uuid.UUID
    plan: str = "professional"
    nazwa_planu: str = "Professional"
    status: str = "aktywna"
    probny: bool = False
    aktywne: bool = True
    istnieje: bool = True
    nexus_active: bool = True
    email: str = ""
    name: str = "Konto testowe"
    saldo: int = 100_000
    przydzielone: int = 100_000
    zuzyte: int = 0
    grupa: dict[str, str] | None = None
    konto_rozliczeniowe: uuid.UUID | None = None
    limity: dict[str, int] = field(default_factory=lambda: dict(LIMITY_PRO))
    #: Usługi planu i krotność pracy agenta (umowa planów platformy); ``None`` — Home sprzed umowy.
    uslugi: list[str] | None = field(default_factory=lambda: ["agent"])
    krotnosc_agenta: int | None = 5


class AtrapaHome:
    def __init__(self) -> None:
        self.konta: dict[uuid.UUID, KontoAtrapy] = {}
        self.obciazenia: list[dict[str, Any]] = []
        self.klucze_obciazen: dict[str, dict[str, Any]] = {}
        self.wywolania: list[tuple[str, str]] = []
        self.awaria = False
        self.wylogowane_rodziny: set[str] = set()
        self.odrzucone_refresh: set[str] = set()
        self.kody: dict[str, dict[str, Any]] = {}
        self._klucz = ec.generate_private_key(ec.SECP256R1())
        self._kid = "klucz-atrapy"

    def konto(self, sub: uuid.UUID | None = None, **pola: Any) -> KontoAtrapy:
        sub = sub or uuid.uuid4()
        wpis = self.konta.get(sub) or KontoAtrapy(sub=sub, email=f"{sub.hex[:8]}@example.com")
        for nazwa, wartosc in pola.items():
            setattr(wpis, nazwa, wartosc)
        self.konta[sub] = wpis
        return wpis

    def bez_planu(self, sub: uuid.UUID | None = None, **pola: Any) -> KontoAtrapy:
        """Konto bez opłaconego planu: plan `free` bez asystenta (umowa planów platformy)."""
        return self.konto(
            sub,
            **{
                "plan": "free",
                "nazwa_planu": "Nexus Free",
                "status": "brak",
                "nexus_active": False,
                "limity": dict(LIMITY_BEZ_PLANU),
                "uslugi": [],
                "krotnosc_agenta": 0,
                "saldo": PRZYDZIAL_PROBNY,
                "przydzielone": PRZYDZIAL_PROBNY,
                **pola,
            },
        )

    def plan(self, sub: uuid.UUID | None, plan: str, status: str, **pola: Any) -> KontoAtrapy:
        """Konto z subskrypcją jak w Home: bez uprawniającego statusu plan `free`, inaczej limity planu."""
        if status not in STATUSY_UPRAWNIAJACE or plan not in PLANY:
            return self.bez_planu(sub, status=status, **pola)
        nazwa, limity = PLANY[plan]
        return self.konto(
            sub,
            **{"plan": plan, "nazwa_planu": nazwa, "status": status, "probny": False, "nexus_active": True,
               "limity": dict(limity), "uslugi": ["agent"], "krotnosc_agenta": KROTNOSC_PLANU[plan], **pola},
        )  # fmt: skip

    def _wpis(self, sub: uuid.UUID) -> KontoAtrapy:
        return self.konta.get(sub) or self.konto(sub)

    def jwks(self) -> dict[str, Any]:
        jwk = json.loads(jwt.algorithms.ECAlgorithm.to_jwk(self._klucz.public_key()))
        return {"keys": [{**jwk, "kid": self._kid, "alg": "ES256", "use": "sig"}]}

    def podpisz(self, dane: dict[str, Any], typ: str) -> str:
        return jwt.encode(dane, self._klucz, algorithm="ES256", headers={"kid": self._kid, "typ": typ})

    def token_dostepu(
        self,
        sub: uuid.UUID,
        zakres: str = "nexus.assistant nexus.cloud",
        sid: str = "",
        aud: str = "nexus-api",
        klient: str = "nexus-one-desktop",
    ) -> str:
        teraz = int(time.time())
        return self.podpisz(
            {
                "iss": ADRES,
                "sub": str(sub),
                "aud": aud,
                "client_id": klient,
                "scope": zakres,
                "sid": sid or str(uuid.uuid4()),
                "jti": secrets.token_urlsafe(8),
                "iat": teraz,
                "exp": teraz + 900,
            },
            "at+jwt",
        )

    def id_token(self, sub: uuid.UUID, nonce: str, sid: str = "") -> str:
        wpis = self._wpis(sub)
        teraz = int(time.time())
        return self.podpisz(
            {
                "iss": ADRES,
                "sub": str(sub),
                "aud": KLIENT,
                "azp": KLIENT,
                "sid": sid or str(uuid.uuid4()),
                "auth_time": teraz,
                "iat": teraz,
                "exp": teraz + 900,
                "nonce": nonce,
                "email": wpis.email,
                "email_verified": True,
                "name": wpis.name,
            },
            "JWT",
        )

    def wydaj_kod(self, sub: uuid.UUID, nonce: str) -> str:
        kod = secrets.token_urlsafe(16)
        self.kody[kod] = {"sub": sub, "nonce": nonce}
        return kod

    @staticmethod
    def _uslugi(wpis: KontoAtrapy, aktywne: bool) -> dict[str, Any]:
        if wpis.uslugi is None:
            return {}
        return {
            "nexus_uslugi": list(wpis.uslugi) if aktywne else [],
            "nexus_krotnosc_agenta": wpis.krotnosc_agenta if aktywne else 0,
        }

    def _dostep(self, sub: uuid.UUID) -> dict[str, Any]:
        wpis = self._wpis(sub)
        aktywne = wpis.istnieje and wpis.aktywne
        powod = None if aktywne else ("konto_nieznane" if not wpis.istnieje else "konto_nieaktywne")
        return {
            "sub": str(sub),
            "aplikacja": "nexus",
            "dostep": aktywne,
            "powod": powod,
            "konto_aktywne": aktywne,
            "plan": wpis.plan if aktywne and wpis.nexus_active else None,
            "nexus_active": aktywne and wpis.nexus_active,
            "aplikacje": ["nexus", "nexus-one", "nexus-mail"] if aktywne else [],
            "grupa": wpis.grupa if aktywne else None,
            "email": wpis.email if aktywne else None,
            "email_verified": aktywne,
            "name": wpis.name if aktywne else None,
            **self._uslugi(wpis, aktywne),
        }

    def _kredyty(self, wpis: KontoAtrapy) -> dict[str, int]:
        platnik = self._wpis(wpis.konto_rozliczeniowe) if wpis.konto_rozliczeniowe else wpis
        return {"saldo": platnik.saldo, "przydzielone": platnik.przydzielone, "zuzyte": platnik.zuzyte}

    def _rozliczenie(self, wpis: KontoAtrapy) -> dict[str, Any]:
        return {
            "sub": str(wpis.sub),
            "plan": wpis.plan,
            "nazwa_planu": wpis.nazwa_planu,
            "status": wpis.status,
            "uslugi": list(wpis.uslugi or []),
            "krotnosc_agenta": wpis.krotnosc_agenta or 0,
            "limity": dict(wpis.limity),
            "grupa": wpis.grupa,
            "konto_rozliczeniowe": str(wpis.konto_rozliczeniowe or wpis.sub),
            "kredyty": self._kredyty(wpis),
        }

    def obsluz(self, zadanie: httpx.Request) -> httpx.Response:
        sciezka = zadanie.url.path
        self.wywolania.append((zadanie.method, sciezka))
        if self.awaria:
            return httpx.Response(503, json={"detail": "awaria"})
        if sciezka == "/.well-known/jwks.json":
            return httpx.Response(200, json=self.jwks())
        if sciezka == "/oauth/token":
            return self._token(dict(parse_qs(zadanie.content.decode())))
        if sciezka == "/api/dostep/ja":
            return self._dostep_tokenu(zadanie)
        if sciezka == "/api/konto/platnosci/cennik":
            return httpx.Response(200, json={"plany": [{"kod": "professional", "nazwa": "Professional"}]})
        if zadanie.headers.get("authorization") != f"Bearer {KLUCZ_APLIKACJI}":
            return httpx.Response(401, json={"detail": "Wymagany klucz aplikacji."})
        czesci = sciezka.strip("/").split("/")
        if czesci[:3] != ["api", "dostep", "konta"] or len(czesci) < 4:
            return httpx.Response(404, json={"detail": "Nie ma takiego punktu."})
        sub = uuid.UUID(czesci[3])
        if len(czesci) == 4:
            return httpx.Response(200, json=self._dostep(sub))
        wpis = self._wpis(sub)
        if not wpis.istnieje:
            return httpx.Response(404, json={"detail": "Nie ma takiego konta."})
        reszta = "/".join(czesci[4:])
        if reszta == "rozliczenie":
            if not wpis.aktywne:
                return httpx.Response(409, json={"detail": "Konto jest zablokowane."})
            return httpx.Response(200, json=self._rozliczenie(wpis))
        if reszta == "kredyty/przed-zleceniem":
            if not wpis.aktywne:
                return httpx.Response(409, json={"detail": "Konto jest zablokowane."})
            kredyty = self._kredyty(wpis)
            return httpx.Response(200, json={"wystarczy": kredyty["saldo"] >= 1, "kredyty": kredyty})
        if reszta == "kredyty/obciazenia":
            return self._obciaz(wpis, json.loads(zadanie.content))
        return httpx.Response(404, json={"detail": "Nie ma takiego punktu."})

    def _obciaz(self, wpis: KontoAtrapy, tresc: dict[str, Any]) -> httpx.Response:
        klucz = tresc["klucz"]
        platnik = self._wpis(wpis.konto_rozliczeniowe) if wpis.konto_rozliczeniowe else wpis
        if klucz in self.klucze_obciazen:
            poprzednie = self.klucze_obciazen[klucz]
            return httpx.Response(
                200, json={**poprzednie, "powtorzone": True, "kredyty": self._kredyty(wpis)}
            )
        ile = min(int(tresc["kredyty"]), platnik.saldo)
        platnik.saldo -= ile
        platnik.zuzyte += ile
        wynik = {"zaksiegowane": ile, "powtorzone": False, "konto_rozliczeniowe": str(platnik.sub)}
        self.klucze_obciazen[klucz] = wynik
        self.obciazenia.append({**tresc, "konto": str(wpis.sub), "zaksiegowane": ile})
        return httpx.Response(200, json={**wynik, "kredyty": self._kredyty(wpis)})

    def _dostep_tokenu(self, zadanie: httpx.Request) -> httpx.Response:
        token = zadanie.headers.get("authorization", "")[7:]
        try:
            dane = jwt.decode(
                token, self._klucz.public_key(), algorithms=["ES256"], options={"verify_aud": False}
            )
        except jwt.PyJWTError:
            return httpx.Response(401, json={"detail": "Token nieprawidłowy."})
        if dane.get("sid") in self.wylogowane_rodziny:
            return httpx.Response(401, json={"detail": "Token wylogowany."})
        odpowiedz = self._dostep(uuid.UUID(dane["sub"]))
        if not odpowiedz["dostep"]:
            return httpx.Response(401, json={"detail": "Konto nieaktywne."})
        return httpx.Response(200, json=odpowiedz)

    def _token(self, pola: dict[str, list[str]]) -> httpx.Response:
        rodzaj = pola.get("grant_type", [""])[0]
        if rodzaj == "authorization_code":
            wpis = self.kody.pop(pola.get("code", [""])[0], None)
            if wpis is None:
                return httpx.Response(
                    400, json={"error": "invalid_grant", "error_description": "Kod nieważny."}
                )
            return httpx.Response(200, json=self._tokeny(wpis["sub"], wpis["nonce"]))
        if rodzaj == "refresh_token":
            refresh = pola.get("refresh_token", [""])[0]
            sub_tekst = refresh.split(":")[0]
            if refresh in self.odrzucone_refresh or not refresh.startswith(sub_tekst):
                return httpx.Response(400, json={"error": "invalid_grant", "error_description": "Odrzucony."})
            sub = uuid.UUID(sub_tekst)
            wpis = self.konta.get(sub)
            if wpis is not None and not wpis.aktywne:
                return httpx.Response(
                    400, json={"error": "invalid_grant", "error_description": "Konto zablokowane."}
                )
            self.odrzucone_refresh.add(refresh)
            return httpx.Response(200, json=self._tokeny(sub, ""))
        return httpx.Response(400, json={"error": "unsupported_grant_type", "error_description": "?"})

    def _tokeny(self, sub: uuid.UUID, nonce: str) -> dict[str, Any]:
        return {
            "access_token": self.token_dostepu(sub),
            "token_type": "Bearer",
            "expires_in": 900,
            "scope": "openid email profile offline_access nexus.assistant",
            "id_token": self.id_token(sub, nonce),
            "refresh_token": f"{sub}:{secrets.token_urlsafe(16)}",
        }


#: Atrapa bieżącego testu (ustawia ją fikstura ``home`` z ``conftest.py``) — dla pomocników bez fikstur.
biezaca: AtrapaHome | None = None

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
