#!/usr/bin/env python3
# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/e2e/platform/e2e_platform.py
# Responsibility:   Implements e2e_platform.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Testy end-to-end platformy Nexus 1.0 na żywym etapie: jedno konto testowe Nexus Home.

    python3 testy-e2e/e2e_platformy.py staging|production [--tylko nazwy] [--oczekujace]

Konto testowe: plik testu dymnego Nexus Home etapu (DANACO_NEXUS_1_SMOKE_LOGIN, DANACO_NEXUS_1_SMOKE_PASSWORD; inny plik:
E2E_PLIK_KONTA), hasło stagingu z konta testowego Nexus One (DANACO_NEXUS_1_ONE_TEST_BASIC_*; inny plik:
E2E_PLIK_STAGINGU). Pliki czyta tylko root — uruchamia deploy/server-release/e2e.sh. Zmienne E2E_EMAIL, E2E_HASLO,
E2E_BASIC_UZYTKOWNIK i E2E_BASIC_HASLO zastępują pliki. Żadna z tych wartości nie trafia na wyjście.

Testy:
  nexus       przeglądarka: logowanie kontem Home, sesja (/api/auth/me 200), wylogowanie (401)
  nexus-one   API tokenów: logowanie w Home, kod PKCE klienta przeglądarki, wymiana na sesję
              Nexus One Account, token Sync i polecenie Sync; na końcu unieważnienie tokenów
  scenariusze platformy (scenarios_platform.py): załóż konto z Nexusa, cennik, konto bez asystenta
              (402), płatność planu podpisanym zdarzeniem Stripe, usunięcie konta, SSO chmury, Nexus Mail
              (JMAP i asystent; trzy ostatnie i płatność tylko na stagingu), /wyprobuj, linki prawne,
              tabela domen. E2E_DOMENA_KONT: domena kont Home etapu (konta testowe w tej domenie).
              Scenariusz zależny od niewydanych zmian ma stan
              OCZEKUJE z powodem i nie psuje wyniku; --oczekujace albo E2E_OCZEKUJACE=1 uruchamia go mimo to.
  --tylko a,b  tylko wymienione scenariusze platformy (np. tabela-domen,cennik), bez testów Nexusa i Nexus One

Testy tylko logują się i czytają; każda sesja, którą założyły, jest na końcu zamykana.
Kod wyjścia: 0 — wszystko zielone (pominięte nie psują wyniku), 1 — co najmniej jeden błąd, 2 — złe użycie.
"""

from __future__ import annotations

import base64
import hashlib
import http.cookiejar
import json
import os
import secrets
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from pathlib import Path

KATALOG = Path(__file__).resolve().parent
if str(KATALOG) not in sys.path:
    sys.path.insert(0, str(KATALOG))

import scenarios_platform as scenariusze  # noqa: E402  (ścieżka modułu ustawiona wyżej)

TEST_PRZEGLADARKI = KATALOG / "nexus_browser.mjs"


@dataclass(frozen=True)
class Etap:
    home: str
    nexus: str
    uslugi_nexus_one: str
    haslo_stagingu: bool
    nazwa: str = ""
    strona_nexus: str = ""


ETAPY: dict[str, Etap] = {
    "staging": Etap(
        home="https://test.danaco-nexus.pl",
        nexus="https://test-app.danaco-nexus.pl",
        uslugi_nexus_one="https://test.danaco-nexus.pl/nexus-one2",
        haslo_stagingu=True,
        nazwa="staging",
        strona_nexus="https://test-nexus.danaco-nexus.pl",
    ),
    "production": Etap(
        home="https://danaco-nexus.pl",
        nexus="https://app.danaco-nexus.pl",
        uslugi_nexus_one="https://api.danaco-nexus.pl/nexus-one2",
        haslo_stagingu=False,
        nazwa="production",
        strona_nexus="https://nexus.danaco-nexus.pl",
    ),
}

KLIENT_NEXUS_ONE = "nexus-one-desktop"
ZAKRESY_NEXUS_ONE = "openid email profile offline_access nexus.sync"
KLIENT_PRZEGLADARKI = "nexus-browser"
ZAKRES_SYNC = "https://www.googleapis.com/auth/chromesync"
ZAKRES_PROFILU = (
    "https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile"
)
WYMIANA_TOKENU = "urn:ietf:params:oauth:grant-type:token-exchange"
URZADZENIE_TESTU = "Testy E2E platformy"
TRESC_NIE_PROTOBUF = b"\xff\xff"
LIMIT_S = 60
SEKRETY_PROJEKTU = os.environ.get("DANACO_NEXUS_1_SECRETS_DIR", "")
#: Pliki sekretów etapów (nazwy po P10.2).
PLIKI_KONTA = (SEKRETY_PROJEKTU + "/nexus-home/{srodowisko}/smoke-account.env",)
PLIKI_STAGINGU = (SEKRETY_PROJEKTU + "/nexus-one/staging-test-account.env",)


def pierwszy_istniejacy(kandydaci: tuple[str, ...]) -> str:
    """Pierwszy plik, który istnieje; bez żadnego — pierwszy (komunikat błędu wskaże układ projektu)."""
    return next((plik for plik in kandydaci if os.path.exists(plik)), kandydaci[0])


@dataclass(frozen=True)
class Konto:
    email: str
    haslo: str
    basic_uzytkownik: str = ""
    basic_haslo: str = ""

    def naglowek_stagingu(self) -> dict[str, str]:
        if not self.basic_uzytkownik:
            return {}
        para = f"{self.basic_uzytkownik}:{self.basic_haslo}".encode()
        return {"authorization": "Basic " + base64.b64encode(para).decode()}


class BladUzycia(Exception):
    pass


def wczytaj_env(plik: Path) -> dict[str, str]:
    wartosci: dict[str, str] = {}
    for wiersz in plik.read_text(encoding="utf-8").splitlines():
        wiersz = wiersz.strip()
        if wiersz and not wiersz.startswith("#") and "=" in wiersz:
            klucz, wartosc = wiersz.split("=", 1)
            wartosci[klucz.strip()] = wartosc.strip().strip("'\"")
    return wartosci


def dane_konta(nazwa_etapu: str, srodowisko: Mapping[str, str]) -> dict[str, str]:
    """Zmienne E2E_* konta testowego: ze środowiska, a czego tam brak — z plików etapu."""
    dane = {k: v for k, v in srodowisko.items() if k.startswith("E2E_") and v}
    pliki = [
        (
            srodowisko.get("E2E_PLIK_KONTA")
            or pierwszy_istniejacy(
                tuple(plik.format(etap=nazwa_etapu, srodowisko=nazwa_etapu) for plik in PLIKI_KONTA)
            ),
            {"E2E_EMAIL": "DANACO_NEXUS_1_SMOKE_LOGIN", "E2E_HASLO": "DANACO_NEXUS_1_SMOKE_PASSWORD"},
        )
    ]
    if ETAPY[nazwa_etapu].haslo_stagingu:
        pliki.append(
            (
                srodowisko.get("E2E_PLIK_STAGINGU") or pierwszy_istniejacy(PLIKI_STAGINGU),
                {
                    "E2E_BASIC_UZYTKOWNIK": "DANACO_NEXUS_1_ONE_TEST_BASIC_USER",
                    "E2E_BASIC_HASLO": "DANACO_NEXUS_1_ONE_TEST_BASIC_PASSWORD",
                },
            )
        )
    for plik, klucze in pliki:
        if all(dane.get(nasz) for nasz in klucze):
            continue
        try:
            wartosci = wczytaj_env(Path(plik))
        except OSError as blad:
            raise BladUzycia(
                f"Nie mogę przeczytać {plik}: {blad.strerror} (testy uruchamia deploy/server-release/e2e.sh)"
            ) from blad
        for nasz, ich in klucze.items():
            if not dane.get(nasz) and wartosci.get(ich):
                dane[nasz] = wartosci[ich]
    return dane


def konto_ze_zmiennych(srodowisko: Mapping[str, str], etap: Etap) -> Konto:
    brak = [nazwa for nazwa in ("E2E_EMAIL", "E2E_HASLO") if not srodowisko.get(nazwa)]
    if etap.haslo_stagingu:
        brak += [n for n in ("E2E_BASIC_UZYTKOWNIK", "E2E_BASIC_HASLO") if not srodowisko.get(n)]
    if brak:
        raise BladUzycia("Brak danych konta testowego w zmiennych: " + ", ".join(brak))
    return Konto(
        email=srodowisko["E2E_EMAIL"],
        haslo=srodowisko["E2E_HASLO"],
        basic_uzytkownik=srodowisko.get("E2E_BASIC_UZYTKOWNIK", "") if etap.haslo_stagingu else "",
        basic_haslo=srodowisko.get("E2E_BASIC_HASLO", "") if etap.haslo_stagingu else "",
    )


@dataclass
class Wynik:
    nazwa: str
    stan: str = "OK"
    kroki: list[tuple[bool, str]] = field(default_factory=list)
    powod: str = ""

    def krok(self, ok: bool, opis: str) -> bool:
        self.kroki.append((ok, opis))
        if not ok:
            self.stan = "BŁĄD"
        return ok


# --- HTTP bez przekierowań, z ciasteczkami ----------------------------------------------------


class _BezPrzekierowan(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


@dataclass
class Odpowiedz:
    status: int
    naglowki: Mapping[str, str]
    tresc: bytes

    def json(self) -> dict:
        try:
            dane = json.loads(self.tresc or b"null")
        except ValueError:
            return {}
        return dane if isinstance(dane, dict) else {}


class Klient:
    def __init__(self) -> None:
        self.ciasteczka = http.cookiejar.CookieJar()
        self._otwieracz = urllib.request.build_opener(
            urllib.request.HTTPCookieProcessor(self.ciasteczka), _BezPrzekierowan()
        )

    def zadanie(
        self,
        metoda: str,
        adres: str,
        *,
        json_: dict | None = None,
        formularz: dict | None = None,
        dane: bytes | None = None,
        naglowki: Mapping[str, str] | None = None,
    ) -> Odpowiedz:
        wszystkie = dict(naglowki or {})
        if json_ is not None:
            dane = json.dumps(json_).encode()
            wszystkie["content-type"] = "application/json"
        elif formularz is not None:
            dane = urllib.parse.urlencode(formularz).encode()
            wszystkie["content-type"] = "application/x-www-form-urlencoded"
        zadanie = urllib.request.Request(adres, data=dane, headers=wszystkie, method=metoda)
        try:
            with self._otwieracz.open(zadanie, timeout=LIMIT_S) as odpowiedz:
                return Odpowiedz(odpowiedz.status, dict(odpowiedz.headers), odpowiedz.read())
        except urllib.error.HTTPError as blad:
            return Odpowiedz(blad.code, dict(blad.headers), blad.read())


def _b64url(dane: bytes) -> str:
    return base64.urlsafe_b64encode(dane).rstrip(b"=").decode()


def roszczenia(jwt: str) -> dict:
    """Część danych JWT bez sprawdzania podpisu — test patrzy tylko na odbiorcę i zakres."""
    try:
        czesc = jwt.split(".")[1]
        return json.loads(base64.urlsafe_b64decode(czesc + "=" * (-len(czesc) % 4)))
    except (IndexError, ValueError):
        return {}


# --- Nexus One ----------------------------------------------------------------------------------


def sprawdz_nexus_one(etap: Etap, konto: Konto, klient: Klient | None = None) -> Wynik:
    """Logowanie kontem Home tą drogą, którą idzie przeglądarka Nexus One, i Sync na jego tokenie."""
    wynik = Wynik("nexus-one")
    klient = klient or Klient()
    home = etap.home.rstrip("/")
    konto_n1 = etap.uslugi_nexus_one.rstrip("/") + "/konto"
    sync = etap.uslugi_nexus_one.rstrip("/") + "/sync"
    do_uniewaznienia: list[tuple[str, Callable[[], Odpowiedz]]] = []
    try:
        odp = klient.zadanie(
            "POST",
            f"{home}/api/konto/logowanie",
            json_={"email": konto.email, "password": konto.haslo},
            naglowki={"x-nexus-request": "1", **konto.naglowek_stagingu()},
        )
        if not wynik.krok(odp.status == 200, f"logowanie w Nexus Home — HTTP {odp.status}"):
            return wynik
        do_uniewaznienia.append(
            (
                "wylogowanie z Nexus Home",
                lambda: klient.zadanie(
                    "POST",
                    f"{home}/api/konto/wylogowanie",
                    naglowki={"x-nexus-request": "1", **konto.naglowek_stagingu()},
                ),
            )
        )

        weryfikator = _b64url(secrets.token_bytes(48))
        stan = _b64url(secrets.token_bytes(16))
        powrot = f"{home}/oauth/nexus-one/callback"
        parametry = {
            "response_type": "code",
            "client_id": KLIENT_NEXUS_ONE,
            "redirect_uri": powrot,
            "scope": ZAKRESY_NEXUS_ONE,
            "state": stan,
            "nonce": _b64url(secrets.token_bytes(16)),
            "code_challenge": _b64url(hashlib.sha256(weryfikator.encode()).digest()),
            "code_challenge_method": "S256",
            "device_name": URZADZENIE_TESTU,
        }
        odp = klient.zadanie("GET", f"{home}/oauth/authorize?" + urllib.parse.urlencode(parametry))
        cel = urllib.parse.urlsplit(odp.naglowki.get("Location") or odp.naglowki.get("location") or "")
        zapytanie = urllib.parse.parse_qs(cel.query)
        kod_ok = (
            odp.status in (302, 303)
            and cel.path == "/oauth/nexus-one/callback"
            and "code" in zapytanie
            and zapytanie.get("state") == [stan]
        )
        if not wynik.krok(kod_ok, f"autoryzacja klienta {KLIENT_NEXUS_ONE} — HTTP {odp.status} → {cel.path}"):
            return wynik

        odp = klient.zadanie(
            "POST",
            f"{home}/oauth/token",
            formularz={
                "grant_type": "authorization_code",
                "code": zapytanie["code"][0],
                "redirect_uri": powrot,
                "client_id": KLIENT_NEXUS_ONE,
                "code_verifier": weryfikator,
            },
        )
        tokeny = odp.json()
        if not wynik.krok(
            odp.status == 200 and "refresh_token" in tokeny and "id_token" in tokeny,
            f"wymiana kodu na tokeny Home — HTTP {odp.status}",
        ):
            return wynik
        odswiezanie_home = tokeny["refresh_token"]
        do_uniewaznienia.append(
            (
                "unieważnienie tokenów Home",
                lambda: klient.zadanie(
                    "POST",
                    f"{home}/oauth/revoke",
                    formularz={"token": odswiezanie_home, "client_id": KLIENT_NEXUS_ONE},
                ),
            )
        )
        tozsamosc = roszczenia(tokeny["id_token"])
        wynik.krok(
            tozsamosc.get("email", "").lower() == konto.email.lower(),
            "id_token wskazuje konto testowe",
        )

        odp = klient.zadanie(
            "POST",
            f"{konto_n1}/oauth2/v4/token",
            formularz={
                "grant_type": WYMIANA_TOKENU,
                "client_id": KLIENT_PRZEGLADARKI,
                "subject_token": tokeny["access_token"],
                "subject_token_type": "urn:ietf:params:oauth:token-type:access_token",
                "actor_token": tokeny["id_token"],
                "actor_token_type": "urn:ietf:params:oauth:token-type:id_token",
                "device_name": URZADZENIE_TESTU,
            },
        )
        sesja = odp.json()
        if not wynik.krok(
            odp.status == 200 and "refresh_token" in sesja,
            f"sesja Nexus One Account z tokenu Home — HTTP {odp.status}",
        ):
            return wynik
        odswiezanie_n1 = sesja["refresh_token"]
        do_uniewaznienia.append(
            (
                "unieważnienie sesji Nexus One Account",
                lambda: klient.zadanie(
                    "POST", f"{konto_n1}/oauth2/revoke", formularz={"token": odswiezanie_n1}
                ),
            )
        )

        odp = klient.zadanie(
            "POST",
            f"{konto_n1}/oauth2/v4/token",
            formularz={
                "grant_type": "refresh_token",
                "client_id": KLIENT_PRZEGLADARKI,
                "refresh_token": odswiezanie_n1,
                "scope": ZAKRES_SYNC,
            },
        )
        token_sync = odp.json().get("access_token", "")
        if not wynik.krok(odp.status == 200 and bool(token_sync), f"token Sync — HTTP {odp.status}"):
            return wynik

        odp = klient.zadanie(
            "POST",
            f"{konto_n1}/oauth2/v4/token",
            formularz={
                "grant_type": "refresh_token",
                "client_id": KLIENT_PRZEGLADARKI,
                "refresh_token": odswiezanie_n1,
                "scope": ZAKRES_PROFILU,
            },
        )
        token_profilu = odp.json().get("access_token", "")
        odp = klient.zadanie(
            "GET", f"{konto_n1}/oauth2/v1/userinfo", naglowki={"authorization": f"Bearer {token_profilu}"}
        )
        wynik.krok(
            odp.status == 200 and odp.json().get("email", "").lower() == konto.email.lower(),
            f"konto przeglądarki (userinfo) — HTTP {odp.status}",
        )
        wynik.krok(*_polecenie_sync(klient, sync, token_sync))
        return wynik
    except (urllib.error.URLError, TimeoutError, OSError) as blad:
        wynik.krok(False, f"brak połączenia: {getattr(blad, 'reason', blad)}")
        return wynik
    finally:
        for opis, uniewaznij in reversed(do_uniewaznienia):
            try:
                odp = uniewaznij()
                wynik.krok(odp.status == 200, f"{opis} — HTTP {odp.status}")
            except (urllib.error.URLError, TimeoutError, OSError) as blad:
                wynik.krok(False, f"{opis}: {getattr(blad, 'reason', blad)}")


def _polecenie_sync(klient: Klient, sync: str, token: str) -> tuple[bool, str]:
    """Serwer Sync przyjmuje token: bez tokenu 401, z tokenem 422 za treść, która nie jest protobufem.

    Celowo zła treść: poprawne polecenie Sync założyłoby kontu magazyn danych, a test niczego nie zostawia.
    """
    adres = f"{sync}/chrome-sync/command/?client=Chromium&client_id=e2e-platformy"
    naglowki = {"content-type": "application/octet-stream"}
    bez = klient.zadanie("POST", adres, dane=TRESC_NIE_PROTOBUF, naglowki=naglowki)
    z = klient.zadanie(
        "POST", adres, dane=TRESC_NIE_PROTOBUF, naglowki={**naglowki, "authorization": f"Bearer {token}"}
    )
    ok = bez.status == 401 and z.status == 422
    return ok, f"serwer Sync: bez tokenu HTTP {bez.status}, z tokenem Sync HTTP {z.status}"


# --- Nexus (przeglądarka) -----------------------------------------------------------------------


def sprawdz_nexus(etap: Etap, srodowisko: Mapping[str, str], polecenie: list[str] | None = None) -> Wynik:
    """Test przeglądarki w Node (Playwright); wiersze „OK …”/„BŁĄD …” to jego kroki."""
    wynik = Wynik("nexus")
    polecenie = polecenie or [srodowisko.get("E2E_NODE", "node"), str(TEST_PRZEGLADARKI)]
    try:
        proces = subprocess.run(
            [*polecenie, etap.nexus],
            env=dict(srodowisko),
            capture_output=True,
            text=True,
            timeout=4 * LIMIT_S,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired) as blad:
        wynik.krok(False, f"test przeglądarki nie wystartował albo nie skończył się: {blad}")
        return wynik
    for wiersz in proces.stdout.splitlines():
        if wiersz.startswith("OK "):
            wynik.krok(True, wiersz[3:].strip())
        elif wiersz.startswith("BŁĄD "):
            wynik.krok(False, wiersz[5:].strip())
    if proces.returncode != 0 and wynik.stan == "OK":
        ostatni = (proces.stderr.strip().splitlines() or ["brak komunikatu"])[-1]
        wynik.krok(False, f"test przeglądarki zakończył się kodem {proces.returncode}: {ostatni}")
    if not wynik.kroki:
        wynik.krok(False, "test przeglądarki nie zgłosił żadnego kroku")
    return wynik


# --- Raport -------------------------------------------------------------------------------------


def raport(nazwa_etapu: str, wyniki: list[Wynik]) -> tuple[str, int]:
    wiersze = [f"Testy E2E platformy — {nazwa_etapu}"]
    for wynik in wyniki:
        wiersze.append(f"{wynik.stan:<10} {wynik.nazwa}" + (f" — {wynik.powod}" if wynik.powod else ""))
        for ok, opis in wynik.kroki:
            wiersze.append(f"    {'ok ' if ok else 'ŹLE'} {opis}")
    bledy = [w.nazwa for w in wyniki if w.stan == "BŁĄD"]
    pominiete = [w.nazwa for w in wyniki if w.stan == "POMINIĘTY"]
    oczekujace = [w.nazwa for w in wyniki if w.stan == "OCZEKUJE"]
    zielone = len(wyniki) - len(bledy) - len(pominiete) - len(oczekujace)
    stan = "BŁĄD" if bledy else "OK"
    wiersze.append(
        f"WYNIK: {stan} — zielone {zielone}, błędy {len(bledy)}, pominięte {len(pominiete)}"
        + (f", oczekujące na wydanie {len(oczekujace)}" if oczekujace else "")
    )
    return "\n".join(wiersze), 1 if bledy else 0


def sprawdz_scenariusze(
    etap: Etap,
    konto: Konto,
    srodowisko: Mapping[str, str],
    *,
    wybrane: tuple[str, ...] = (),
    oczekujace: bool = False,
) -> list[Wynik]:
    kontekst = scenariusze.Kontekst(
        nazwa_etapu=etap.nazwa,
        home=etap.home.rstrip("/"),
        nexus=etap.nexus.rstrip("/"),
        strona_nexus=etap.strona_nexus.rstrip("/"),
        srodowisko=srodowisko,
        nowy_klient=Klient,
        naglowki_stagingu=konto.naglowek_stagingu(),
        polecenie_node=(srodowisko.get("E2E_NODE", "node"),),
        konto_bez_asystenta=scenariusze.konto_bez_asystenta(srodowisko, etap.nazwa),
        plik_sekretu_webhooka=scenariusze.plik_sekretu_webhooka(srodowisko, etap.nazwa),
        domena_kont=srodowisko.get("E2E_DOMENA_KONT", "").strip().lower().lstrip("@"),
    )
    wyniki = scenariusze.uruchom(kontekst, wybrane=wybrane, oczekujace=oczekujace)
    return [Wynik(w.nazwa, w.stan, w.kroki, w.powod) for w in wyniki]


def parametry(argumenty: list[str]) -> tuple[str, tuple[str, ...], bool] | None:
    """Etap, wybrane scenariusze platformy i flaga --oczekujace; None przy złym użyciu."""
    etap, wybrane, oczekujace = "", (), False
    reszta = list(argumenty)
    while reszta:
        glowa = reszta.pop(0)
        if glowa == "--oczekujace":
            oczekujace = True
        elif glowa == "--tylko" and reszta:
            wybrane = tuple(n for n in reszta.pop(0).split(",") if n)
        elif glowa in ETAPY and not etap:
            etap = glowa
        else:
            return None
    nieznane = set(wybrane) - {s.nazwa for s in scenariusze.SCENARIUSZE}
    return None if not etap or nieznane else (etap, wybrane, oczekujace)


def main(argumenty: list[str], srodowisko: Mapping[str, str]) -> int:
    ustawienia = parametry(argumenty)
    if ustawienia is None:
        nazwy = [s.nazwa for s in scenariusze.SCENARIUSZE]
        print(
            f"Użycie: e2e_platform.py {'|'.join(ETAPY)} [--tylko {','.join(nazwy)}] [--oczekujace]",
            file=sys.stderr,
        )
        return 2
    nazwa_etapu, wybrane, oczekujace = ustawienia
    oczekujace = oczekujace or srodowisko.get("E2E_OCZEKUJACE") == "1"
    etap = ETAPY[nazwa_etapu]
    try:
        srodowisko = {**srodowisko, **dane_konta(nazwa_etapu, srodowisko)}
        konto = konto_ze_zmiennych(srodowisko, etap)
    except BladUzycia as blad:
        print(blad, file=sys.stderr)
        return 2
    # Nexus Mail sprawdza scenariusz platformy nexus-mail (scenarios_platform.py).
    wyniki = [] if wybrane else [sprawdz_nexus(etap, srodowisko), sprawdz_nexus_one(etap, konto)]
    wyniki += sprawdz_scenariusze(etap, konto, srodowisko, wybrane=wybrane, oczekujace=oczekujace)
    tekst, kod = raport(nazwa_etapu, wyniki)
    print(tekst)
    return kod


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:], os.environ))

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
