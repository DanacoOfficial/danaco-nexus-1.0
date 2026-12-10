# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           tests/e2e/platform/scenarios_platform.py
# Responsibility:   Implements scenarios_platform.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Scenariusze E2E platformy zgodne z umową planów i dostępu: jedno konto Nexus Home, wejście do aplikacji.

Moduł nie zna klasy Klient ani Wynik z e2e_platform.py: dostaje fabrykę klienta HTTP bez przekierowań
(`zadanie(metoda, adres, naglowki=…)` → obiekt z `status`, `naglowki`, `tresc`, `json()`) i zwraca
`Rezultat`. Dzięki temu testy jednostkowe podstawiają mock, a e2e_platform.py nie importuje się w kółko.

Scenariusz zależny od zmian jeszcze niewydanych ma w rejestrze powód w polu `oczekuje`. Taki scenariusz
jest w pełni napisany, ale domyślnie nie jest uruchamiany (stan OCZEKUJE z powodem); `--oczekujace` albo
E2E_OCZEKUJACE=1 uruchamia go mimo to, a po wydaniu zmiany wystarczy usunąć powód z rejestru.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import subprocess
import time
import urllib.error
import urllib.parse
import uuid
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field, replace
from pathlib import Path
from typing import Any

KATALOG = Path(__file__).resolve().parent
TEST_PRZEGLADARKI = KATALOG / "platform_browser.mjs"
LIMIT_S = 60
DOMENA = "danaco-nexus.pl"
SEKRETY_HOME = os.environ.get("DANACO_NEXUS_1_SECRETS_DIR", "") + "/nexus-home/{srodowisko}"


PLIK_KONTA_BEZ_ASYSTENTA = SEKRETY_HOME + "/smoke-account-without-assistant.env"
PLIK_SEKRETU_WEBHOOKA = SEKRETY_HOME + "/secrets/stripe-webhook-secret"
KLIENT_HOME = "nexus-one-desktop"
ZAKRESY_HOME = "openid email profile offline_access nexus.sync"
# Klucz wyszukiwania ceny planu Personal Premium (miesiąc) z konfiguracji płatności Home.
KLUCZ_CENY_PREMIUM = "nexus_premium_month"
POTWIERDZENIE_USUNIECIA = "USUWAM"
# Klucze wyszukiwania cen planów (miesiąc) w zapisie konfiguracji płatności Home stagingu.
KLUCZE_CEN_PLANOW = {"premium": KLUCZ_CENY_PREMIUM, "professional": "nexus_professional_month"}
# Plan konta scenariusza chmury: w Home konto chmury dostaje tylko plan z synchronizacją plików
# (Professional, Ultra AI); Personal Premium jej nie ma i z założenia trafia na logowanie chmury.
PLAN_CHMURY = "professional"

Krok = tuple[bool, str]


@dataclass(frozen=True)
class Plan:
    kod: str
    nazwa: str
    netto_miesiac_gr: int
    netto_rok_gr: int
    asystent: bool
    krotnosc_agenta: int


# Plany z umowy planów (07.10.2026), w kolejności wyświetlania. Cennik Home musi je publikować dokładnie tak;
# strony nie mają własnych cen, więc porównujemy je z odpowiedzią Home, a nie z tą tabelą.
PLANY_UMOWY = (
    Plan("free", "Nexus Free", 0, 0, False, 0),
    Plan("standard", "Personal Standard", 850, 9350, False, 0),
    Plan("premium", "Personal Premium", 8900, 97900, True, 1),
    Plan("professional", "Professional", 24900, 273900, True, 5),
    Plan("ultra", "Ultra AI", 88900, 977900, True, 20),
)
APLIKACJE_W_KAZDYM_PLANIE = ("nexus", "nexus-one", "nexus-mail")
# Sformułowania, które po zmianie umowy nie mogą wrócić na żadną stronę platformy.
ZAKAZANE_SFORMULOWANIA = (
    "wypróbuj",
    "bez rejestracji",
    "konto próbne",
    "okres próbny",
    "7 dni",
    "plan grupa",
    "opłata za miejsce",
)
DOKUMENTY_PRAWNE = ("/terms", "/privacy", "/cookies", "/contact")
WZORZEC_LINKU_PRAWNEGO = re.compile(r"regulamin|prywatno|cookies|kontakt|terms|privacy|contact", re.IGNORECASE)


@dataclass
class Rezultat:
    nazwa: str
    stan: str = "OK"
    kroki: list[Krok] = field(default_factory=list)
    powod: str = ""

    def krok(self, ok: bool, opis: str) -> bool:
        self.kroki.append((ok, opis))
        if not ok:
            self.stan = "BŁĄD"
        return ok


@dataclass(frozen=True)
class Kontekst:
    """Wszystko, czego scenariusz potrzebuje od uruchamiającego."""

    nazwa_etapu: str
    home: str
    nexus: str
    strona_nexus: str
    srodowisko: Mapping[str, str]
    nowy_klient: Callable[[], Any]
    naglowki_stagingu: Mapping[str, str]
    polecenie_node: tuple[str, ...]
    konto_bez_asystenta: tuple[str, str] | None = None
    plik_sekretu_webhooka: str = ""
    #: Zegar i uśpienie scenariuszy z oczekiwaniem na stan (testy podają własne); limit w sekundach.
    zegar: Callable[[], float] = time.monotonic
    spij: Callable[[float], None] = time.sleep
    limit_oczekiwania_s: int = 150
    #: Domena kont etapu Home (`poczta_domena_kont`, zmienna `E2E_DOMENA_KONT`): pusta — konto testowe
    #: dostaje adres `…@test.invalid`; ustawiona — rejestracja przez pole `nazwa`, adres w tej domenie.
    domena_kont: str = ""

    def na_etap(self, adres: str) -> str:
        """Adres kanoniczny (produkcja) przepisany na host sprawdzanego etapu."""
        czesci = urllib.parse.urlsplit(adres)
        if self.nazwa_etapu == "production" or czesci.hostname != DOMENA:
            return adres
        podstawa = urllib.parse.urlsplit(self.home)
        return urllib.parse.urlunsplit(czesci._replace(scheme=podstawa.scheme, netloc=podstawa.netloc))


# --- pomocnicze --------------------------------------------------------------------------------


def pobierz(kontekst: Kontekst, klient: Any, adres: str, *, z_haslem: bool = True) -> Any:
    naglowki = dict(kontekst.naglowki_stagingu) if z_haslem else {}
    return klient.zadanie("GET", adres, naglowki=naglowki)


def dane_rejestracji(
    kontekst: Kontekst, prefiks: str, numer: str, haslo: str, imie: str
) -> tuple[dict[str, Any], str]:
    """Treść rejestracji konta testowego i jego adres (w domenie kont etapu albo w `test.invalid`)."""
    nazwa = f"{prefiks}-{numer}"
    if kontekst.domena_kont:
        return (
            {"nazwa": nazwa, "password": haslo, "name": imie, "zgoda": True},
            f"{nazwa}@{kontekst.domena_kont}",
        )
    email = f"{nazwa}@test.invalid"
    return {"email": email, "password": haslo, "name": imie, "zgoda": True}, email


def lokalizacja(odpowiedz: Any) -> str:
    return odpowiedz.naglowki.get("Location") or odpowiedz.naglowki.get("location") or ""


def naglowek(odpowiedz: Any, nazwa: str) -> str:
    for klucz, wartosc in odpowiedz.naglowki.items():
        if klucz.lower() == nazwa:
            return wartosc
    return ""


def uruchom_przegladarke(kontekst: Kontekst, *argumenty: str) -> subprocess.CompletedProcess[str] | None:
    """Wynik skryptu Playwright albo None, gdy się nie uruchomił lub przekroczył czas."""
    try:
        return subprocess.run(
            [*kontekst.polecenie_node, str(TEST_PRZEGLADARKI), *argumenty],
            env=dict(kontekst.srodowisko),
            capture_output=True,
            text=True,
            timeout=4 * LIMIT_S,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired):
        return None


def strona_w_przegladarce(kontekst: Kontekst, adres: str) -> dict[str, Any]:
    """Wyrenderowana strona: {url, tekst, linki: [{tekst, href}]}; pusty słownik, gdy się nie udało."""
    proces = uruchom_przegladarke(kontekst, "strona", adres)
    if proces is None or proces.returncode != 0:
        return {}
    try:
        dane = json.loads(proces.stdout)
    except ValueError:
        return {}
    return dane if isinstance(dane, dict) else {}


def tekst_znormalizowany(tekst: str) -> str:
    return re.sub(r"\s+", " ", tekst)


def warianty_kwoty(grosze: int) -> list[str]:
    """Zapisy kwoty, jakie dopuszczamy na stronie: 89, 89,00, 1 099, 1099, 1 099,50."""
    zlote, reszta = divmod(grosze, 100)
    z_separatorem = f"{zlote:,}".replace(",", " ")
    wyniki = []
    for calosc in {str(zlote), z_separatorem}:
        wyniki.append(f"{calosc},{reszta:02d}")
        if reszta == 0:
            wyniki.append(calosc)
    return wyniki


def kwota_na_stronie(tekst: str, grosze: int) -> bool:
    for wariant in warianty_kwoty(grosze):
        if re.search(rf"(?<![\d,.]){re.escape(wariant)}(?:\s?zł|\s?PLN)", tekst):
            return True
    return False


# --- 3. cennik ---------------------------------------------------------------------------------


def _szukaj_klucza(dane: Any, fragmenty: tuple[str, ...]) -> list[str]:
    znalezione: list[str] = []
    if isinstance(dane, dict):
        for klucz, wartosc in dane.items():
            if any(fragment in klucz.lower() for fragment in fragmenty):
                znalezione.append(klucz)
            znalezione += _szukaj_klucza(wartosc, fragmenty)
    elif isinstance(dane, list):
        for wartosc in dane:
            znalezione += _szukaj_klucza(wartosc, fragmenty)
    return znalezione


def sprawdz_cennik_home(wynik: Rezultat, cennik: dict[str, Any]) -> list[dict[str, Any]]:
    """Cennik Home zgodny z umową: plany, kolejność, ceny netto, usługi, krotność, brak pól sprzed zmiany."""
    plany = cennik.get("plany") if isinstance(cennik.get("plany"), list) else []
    kody = [plan.get("kod") for plan in plany]
    wynik.krok(kody == [p.kod for p in PLANY_UMOWY], f"plany w cenniku Home i ich kolejność: {kody}")
    wynik.krok(str(cennik.get("waluta", "")).upper() == "PLN", f"waluta cennika: {cennik.get('waluta')}")
    po_kodzie = {plan.get("kod"): plan for plan in plany}
    for umowa in PLANY_UMOWY:
        plan = po_kodzie.get(umowa.kod, {})
        netto = (plan.get("cena_miesiac_gr"), plan.get("cena_rok_gr"))
        wynik.krok(
            plan.get("nazwa") == umowa.nazwa and netto == (umowa.netto_miesiac_gr, umowa.netto_rok_gr),
            f"plan {umowa.kod}: nazwa i ceny netto zgodne z umową",
        )
        uslugi = plan.get("uslugi") or []
        wynik.krok(
            ("agent" in uslugi) == umowa.asystent and plan.get("krotnosc_agenta") == umowa.krotnosc_agenta,
            f"plan {umowa.kod}: asystent i krotność pracy agenta ({plan.get('krotnosc_agenta')})",
        )
        wynik.krok(
            set(APLIKACJE_W_KAZDYM_PLANIE) <= set(plan.get("aplikacje") or []),
            f"plan {umowa.kod}: dostęp do Nexusa, Nexus One i Nexus Mail",
        )
        if umowa.netto_miesiac_gr:
            wynik.krok(
                plan.get("stawka_vat") == 23
                and (plan.get("cena_miesiac_brutto_gr") or 0) > umowa.netto_miesiac_gr
                and (plan.get("cena_rok_brutto_gr") or 0) > umowa.netto_rok_gr,
                f"plan {umowa.kod}: cena brutto z VAT 23%",
            )
    pozostalosci = _szukaj_klucza(cennik, ("prob", "miejsc", "trial", "seat"))
    wynik.krok(not pozostalosci, f"brak pól okresu próbnego i opłaty za miejsce: {sorted(set(pozostalosci))}")
    return plany


def sprawdz_strone_cennika(wynik: Rezultat, etykieta: str, strona: dict[str, Any], plany: list[dict]) -> None:
    if not wynik.krok(bool(strona.get("tekst")), f"{etykieta}: strona wyrenderowana"):
        return
    tekst = tekst_znormalizowany(strona["tekst"])
    for plan in plany:
        nazwa = plan.get("nazwa", "")
        if not wynik.krok(nazwa in tekst, f"{etykieta}: plan „{nazwa}”"):
            continue
        if plan.get("bezplatny"):
            continue
        # Wymagana jest cena netto za miesiąc (cena umowy); pozostałe kwoty strona pokazuje według
        # własnego układu (strona Nexusa podaje tylko netto), więc raport je wymienia bez wymagania.
        kwoty = (
            ("netto/miesiąc", plan.get("cena_miesiac_gr")),
            ("brutto/miesiąc", plan.get("cena_miesiac_brutto_gr")),
            ("netto/rok", plan.get("cena_rok_gr")),
            ("brutto/rok", plan.get("cena_rok_brutto_gr")),
        )
        widoczne = [
            opis for opis, grosze in kwoty if isinstance(grosze, int) and kwota_na_stronie(tekst, grosze)
        ]
        wynik.krok(
            "netto/miesiąc" in widoczne,
            f"{etykieta}: cena netto/miesiąc planu „{nazwa}” jak w Home "
            f"(widoczne: {', '.join(widoczne) or '-'})",
        )
    wynik.krok(
        not [fraza for fraza in ZAKAZANE_SFORMULOWANIA if fraza in tekst.lower()],
        f"{etykieta}: brak sformułowań sprzed zmiany umowy",
    )


def scenariusz_cennik(kontekst: Kontekst) -> Rezultat:
    wynik = Rezultat("cennik")
    klient = kontekst.nowy_klient()
    adres_api = f"{kontekst.home}/api/account/payments/pricing"
    odpowiedz = pobierz(kontekst, klient, adres_api)
    if not wynik.krok(odpowiedz.status == 200, f"GET /api/account/payments/pricing — HTTP {odpowiedz.status}"):
        return wynik
    cennik = odpowiedz.json()
    plany = sprawdz_cennik_home(wynik, cennik)
    for etykieta, adres in (
        ("strona platformy", f"{kontekst.home}/"),
        ("strona Nexusa", f"{kontekst.strona_nexus}/cennik"),
    ):
        sprawdz_strone_cennika(wynik, etykieta, strona_w_przegladarce(kontekst, adres), plany)
    return wynik


# --- 6. linki prawne ---------------------------------------------------------------------------


def kotwica_tej_strony(strona: dict[str, Any], href: str) -> bool:
    """Odsyłacz do sekcji tej samej strony (na przykład ``#prywatnosc``; przeglądarka podaje go jako pełny adres)."""
    adres = urllib.parse.urlsplit(urllib.parse.urljoin(strona.get("url", ""), href))
    biezacy = urllib.parse.urlsplit(strona.get("url", ""))
    return bool(adres.fragment) and adres._replace(fragment="") == biezacy._replace(fragment="")


def linki_prawne(strona: dict[str, Any]) -> list[str]:
    return sorted(
        {
            link["href"]
            for link in strona.get("linki", [])
            if not kotwica_tej_strony(strona, link.get("href", ""))
            and (
                WZORZEC_LINKU_PRAWNEGO.search(link.get("href", ""))
                or WZORZEC_LINKU_PRAWNEGO.search(link.get("tekst", ""))
            )
        }
    )


def sprawdz_linki_prawne(
    kontekst: Kontekst, wynik: Rezultat, etykieta: str, strona: dict[str, Any], wymagane: int
) -> None:
    if not wynik.krok(bool(strona), f"{etykieta}: strona wyrenderowana"):
        return
    linki = linki_prawne(strona)
    wynik.krok(
        len(linki) >= wymagane, f"{etykieta}: linków prawnych {len(linki)} (wymagane co najmniej {wymagane})"
    )
    klient = kontekst.nowy_klient()
    for link in linki:
        czesci = urllib.parse.urlsplit(urllib.parse.urljoin(strona["url"], link))
        if czesci.scheme == "mailto":
            continue
        na_platformie = czesci.hostname == DOMENA or (
            kontekst.nazwa_etapu != "production"
            and czesci.hostname == urllib.parse.urlsplit(kontekst.home).hostname
        )
        wynik.krok(
            na_platformie and czesci.path.rstrip("/") in DOKUMENTY_PRAWNE,
            f"{etykieta}: {czesci.netloc}{czesci.path} prowadzi do {DOMENA} (dokument platformy)",
        )
        if na_platformie:
            odpowiedz = pobierz(kontekst, klient, kontekst.na_etap(f"https://{DOMENA}{czesci.path}"))
            wynik.krok(odpowiedz.status == 200, f"{etykieta}: {czesci.path} — HTTP {odpowiedz.status}")


def scenariusz_linki_prawne(kontekst: Kontekst) -> Rezultat:
    wynik = Rezultat("linki-prawne")
    for etykieta, adres, wymagane in (
        ("strona platformy", f"{kontekst.home}/", 3),
        ("formularz zakładania konta", f"{kontekst.home}/create-account", 2),
        ("strona Nexusa", f"{kontekst.strona_nexus}/", 3),
    ):
        sprawdz_linki_prawne(kontekst, wynik, etykieta, strona_w_przegladarce(kontekst, adres), wymagane)
    proces = uruchom_przegladarke(kontekst, "linki-aplikacji", kontekst.nexus)
    if proces is None:
        wynik.krok(False, "aplikacja: nie udało się uruchomić testu przeglądarki")
        return wynik
    try:
        aplikacja = json.loads(proces.stdout.splitlines()[-1]) if proces.stdout.strip() else {}
    except ValueError:
        aplikacja = {}
    for wiersz in proces.stdout.splitlines():
        if wiersz.startswith("BŁĄD "):
            wynik.krok(False, f"aplikacja: {wiersz[5:].strip()}")
    sprawdz_linki_prawne(kontekst, wynik, "aplikacja po zalogowaniu", aplikacja, 1)
    return wynik


# --- 1. załóż konto -> logowanie -> powrót do aplikacji ---------------------------------------


def kroki_z_wyjscia(wynik: Rezultat, proces: subprocess.CompletedProcess[str] | None) -> None:
    if proces is None:
        wynik.krok(False, "test przeglądarki nie wystartował albo nie skończył się")
        return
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


def scenariusz_zaloz_konto(kontekst: Kontekst) -> Rezultat:
    wynik = Rezultat("create-account-z-nexusa")
    kroki_z_wyjscia(
        wynik, uruchom_przegladarke(kontekst, "create-account", kontekst.strona_nexus, kontekst.nexus)
    )
    return wynik


# --- 4. konto bez asystenta: 402 w aplikacji ---------------------------------------------------


def przejdz_logowanie_aplikacji(
    kontekst: Kontekst, klient: Any, wynik: Rezultat, email: str, haslo: str
) -> bool:
    """Logowanie w Home i powrót do aplikacji tą drogą, którą idzie przeglądarka (przekierowania ręcznie)."""
    naglowki = {"x-nexus-request": "1", **kontekst.naglowki_stagingu}
    odpowiedz = klient.zadanie(
        "POST",
        f"{kontekst.home}/api/account/login",
        json_={"email": email, "password": haslo},
        naglowki=naglowki,
    )
    if not wynik.krok(
        odpowiedz.status == 200, f"logowanie kontem testowym w Nexus Home — HTTP {odpowiedz.status}"
    ):
        return False
    adres = f"{kontekst.nexus}/api/auth/home/login?next=/"
    for _ in range(8):
        odpowiedz = pobierz(kontekst, klient, adres)
        cel = lokalizacja(odpowiedz)
        if odpowiedz.status not in (301, 302, 303, 307, 308) or not cel:
            break
        adres = urllib.parse.urljoin(adres, cel)
    stan = klient.zadanie("GET", f"{kontekst.nexus}/api/auth/me", naglowki=dict(kontekst.naglowki_stagingu))
    # Ostatni adres bez parametrów poza kodem błędu ekranu logowania (``/zaloguj?blad=``).
    czesci = urllib.parse.urlsplit(adres)
    blad = urllib.parse.parse_qs(czesci.query).get("blad", [""])[0]
    koniec = f"{czesci.netloc}{czesci.path}" + (f"?blad={blad}" if blad else "")
    return wynik.krok(
        stan.status == 200,
        f"konto testowe wchodzi do aplikacji — /api/auth/me {stan.status} "
        f"(ostatni adres: {koniec}, HTTP {odpowiedz.status})",
    )


def scenariusz_bez_asystenta(kontekst: Kontekst) -> Rezultat:
    wynik = Rezultat("konto-bez-asystenta")
    if kontekst.konto_bez_asystenta is None:
        wynik.krok(
            False, "brak konta testowego bez asystenta (E2E_EMAIL_BEZ_ASYSTENTA, E2E_HASLO_BEZ_ASYSTENTA)"
        )
        return wynik
    email, haslo = kontekst.konto_bez_asystenta
    klient = kontekst.nowy_klient()
    naglowki = {"x-nexus-request": "1", **kontekst.naglowki_stagingu}
    zalogowano_w_home = False
    try:
        zalogowano_w_home = przejdz_logowanie_aplikacji(kontekst, klient, wynik, email, haslo)
        if not zalogowano_w_home:
            return wynik
        odpowiedz = klient.zadanie(
            "GET", f"{kontekst.nexus}/api/conversations", naglowki=dict(kontekst.naglowki_stagingu)
        )
        tresc = odpowiedz.tresc.decode("utf-8", errors="replace")
        wynik.krok(
            odpowiedz.status == 402, f"asystent na koncie bez planu z asystentem — HTTP {odpowiedz.status}"
        )
        wynik.krok("wymagany_plan_z_asystentem" in tresc, "odpowiedź z kodem wymagany_plan_z_asystentem")
        wynik.krok(
            f"{DOMENA}/account/plans" in tresc.replace("\\/", "/"),
            f"odpowiedź odsyła do wyboru planu w Home ({DOMENA}/account/plans)",
        )
        zlecenia = klient.zadanie(
            "GET",
            f"{kontekst.nexus}/api/runs/{uuid.UUID(int=0)}",
            naglowki=dict(kontekst.naglowki_stagingu),
        )
        wynik.krok(zlecenia.status == 402, f"zlecenia agenta też zamknięte — HTTP {zlecenia.status}")
    except (urllib.error.URLError, TimeoutError, OSError) as blad:
        wynik.krok(False, f"brak połączenia: {getattr(blad, 'reason', blad)}")
    finally:
        for opis, adres in (
            ("wylogowanie z aplikacji", f"{kontekst.nexus}/api/auth/logout"),
            ("wylogowanie z Nexus Home", f"{kontekst.home}/api/account/logout"),
        ):
            try:
                odpowiedz = klient.zadanie("POST", adres, naglowki=naglowki)
                wynik.krok(odpowiedz.status == 200, f"{opis} — HTTP {odpowiedz.status}")
            except (urllib.error.URLError, TimeoutError, OSError) as blad:
                wynik.krok(False, f"{opis}: {getattr(blad, 'reason', blad)}")
    return wynik


# --- 5. /wyprobuj ------------------------------------------------------------------------------


def scenariusz_wyprobuj(kontekst: Kontekst) -> Rezultat:
    wynik = Rezultat("wyprobuj-zamkniete")
    klient = kontekst.nowy_klient()
    odpowiedz = pobierz(kontekst, klient, f"{kontekst.nexus}/wyprobuj")
    cel = lokalizacja(odpowiedz)
    ciasteczka = naglowek(odpowiedz, "set-cookie")
    wynik.krok(
        odpowiedz.status in (301, 302, 303, 307, 308, 404, 410) and "wyprobuj" not in cel,
        f"aplikacja: /wyprobuj — HTTP {odpowiedz.status}{' → ' + cel.split('?')[0] if cel else ''}",
    )
    wynik.krok(
        "nexus_session" not in ciasteczka and "nexus_demo" not in ciasteczka,
        "aplikacja: /wyprobuj nie ustawia sesji",
    )
    for sciezka in ("/api/demo", "/api/demo/session"):
        sesja = pobierz(kontekst, klient, f"{kontekst.nexus}{sciezka}")
        wynik.krok(
            sesja.status in (404, 405, 410), f"aplikacja: {sciezka} nie istnieje — HTTP {sesja.status}"
        )
    stan = pobierz(kontekst, klient, f"{kontekst.nexus}/api/auth/me")
    wynik.krok(stan.status == 401, f"po wejściu na /wyprobuj brak sesji — /api/auth/me {stan.status}")
    # Witryna przekierowuje ekrany aplikacji na app. (301); zamknięcie /wyprobuj sprawdza krok wyżej.
    strona = pobierz(kontekst, klient, f"{kontekst.strona_nexus}/wyprobuj")
    cel_strony = lokalizacja(strona)
    wynik.krok(
        strona.status in (404, 410)
        or (
            300 <= strona.status < 400
            and ("wyprobuj" not in cel_strony or cel_strony.startswith(f"{kontekst.nexus}/wyprobuj"))
        ),
        f"strona Nexusa: /wyprobuj — HTTP {strona.status} → {cel_strony.split('?')[0] or '(brak)'}",
    )
    return wynik


# --- 8. wybór planu -> płatność -> dostęp w Nexusie --------------------------------------------


def podpisz_zdarzenie(ladunek: bytes, sekret: str, znacznik: int) -> str:
    """Nagłówek ``Stripe-Signature`` jak go liczy Stripe: HMAC-SHA256 z ``<znacznik>.<treść>``."""
    podpis = hmac.new(sekret.encode(), f"{znacznik}.".encode() + ladunek, hashlib.sha256).hexdigest()
    return f"t={znacznik},v1={podpis}"


def zdarzenie_subskrypcji(
    typ: str, konto: str, numer: str, status: str, czas: int, plan: str = "premium"
) -> dict[str, Any]:
    """Zdarzenie Stripe o subskrypcji planu (domyślnie Premium) w postaci, jaką przyjmuje webhook Home.

    Konto wskazują metadane subskrypcji, plan — klucz wyszukiwania ceny pozycji; Home nie odpytuje
    przy tym API Stripe.
    """
    return {
        "id": f"evt_e2e_{numer}_{typ.rsplit('.', 1)[-1]}",
        "object": "event",
        "type": typ,
        "created": czas,
        "data": {
            "object": {
                "id": f"sub_e2e_{numer}",
                "object": "subscription",
                "customer": f"cus_e2e_{numer}",
                "status": status,
                "cancel_at_period_end": False,
                "metadata": {"uzytkownik": konto, "plan": plan, "okres": "miesiac"},
                "items": {
                    "data": [
                        {
                            "id": f"si_e2e_{numer}",
                            "price": {"id": f"price_e2e_{numer}", "lookup_key": KLUCZE_CEN_PLANOW[plan]},
                            "current_period_start": czas,
                            "current_period_end": czas + 30 * 86400,
                        }
                    ]
                },
            }
        },
    }


def plik_sekretu_webhooka(srodowisko: Mapping[str, str], nazwa_etapu: str) -> str:
    """Ścieżka pliku z sekretem webhooka etapu (sam sekret czyta dopiero scenariusz)."""
    return srodowisko.get("E2E_PLIK_SEKRETU_WEBHOOKA") or PLIK_SEKRETU_WEBHOOKA.format(srodowisko=nazwa_etapu)


def roszczenia_tokenu(jwt: str) -> dict[str, Any]:
    """Treść JWT bez sprawdzania podpisu; pusty słownik, gdy token jest nieczytelny."""
    try:
        czesc = jwt.split(".")[1]
        dane = json.loads(base64.urlsafe_b64decode(czesc + "=" * (-len(czesc) % 4)))
    except (IndexError, ValueError):
        return {}
    return dane if isinstance(dane, dict) else {}


def _b64url(dane: bytes) -> str:
    return base64.urlsafe_b64encode(dane).rstrip(b"=").decode()


def tokeny_home(kontekst: Kontekst, klient: Any, wynik: Rezultat, etykieta: str) -> dict[str, Any]:
    """Tokeny klienta Nexus One (desktop) zalogowanego w Home; pusty słownik przy błędzie."""
    return tokeny_klienta(
        kontekst,
        klient,
        wynik,
        etykieta,
        klient_id=KLIENT_HOME,
        powrot=f"{kontekst.home}/oauth/nexus-one/callback",
        zakresy=ZAKRESY_HOME,
    )


def tokeny_klienta(
    kontekst: Kontekst,
    klient: Any,
    wynik: Rezultat,
    etykieta: str,
    *,
    klient_id: str,
    powrot: str,
    zakresy: str,
) -> dict[str, Any]:
    """Kod z PKCE dla zalogowanego w Home klienta i jego wymiana na tokeny; pusty słownik przy błędzie.

    Adresy ``/oauth/*`` i ``/api/access/*`` stagingu są poza hasłem stagingu, więc nagłówek
    hasła nie jest tu wysyłany (``/api/access/me`` potrzebuje Authorization: Bearer).
    """
    weryfikator = _b64url(secrets.token_bytes(48))
    stan = _b64url(secrets.token_bytes(16))
    parametry = {
        "response_type": "code",
        "client_id": klient_id,
        "redirect_uri": powrot,
        "scope": zakresy,
        "state": stan,
        "nonce": _b64url(secrets.token_bytes(16)),
        "code_challenge": _b64url(hashlib.sha256(weryfikator.encode()).digest()),
        "code_challenge_method": "S256",
        "device_name": "Testy E2E płatności",
    }
    odpowiedz = klient.zadanie("GET", f"{kontekst.home}/oauth/authorize?" + urllib.parse.urlencode(parametry))
    cel = urllib.parse.urlsplit(lokalizacja(odpowiedz))
    zapytanie = urllib.parse.parse_qs(cel.query)
    if not wynik.krok(
        odpowiedz.status in (302, 303) and "code" in zapytanie and zapytanie.get("state") == [stan],
        f"{etykieta}: autoryzacja klienta {klient_id} — HTTP {odpowiedz.status}",
    ):
        return {}
    odpowiedz = klient.zadanie(
        "POST",
        f"{kontekst.home}/oauth/token",
        formularz={
            "grant_type": "authorization_code",
            "code": zapytanie["code"][0],
            "redirect_uri": powrot,
            "client_id": klient_id,
            "code_verifier": weryfikator,
        },
    )
    tokeny = odpowiedz.json()
    if not wynik.krok(
        odpowiedz.status == 200 and "access_token" in tokeny and "id_token" in tokeny,
        f"{etykieta}: wymiana kodu na tokeny Home — HTTP {odpowiedz.status}",
    ):
        return {}
    return tokeny


def sprawdz_dostep_home(
    kontekst: Kontekst, klient: Any, wynik: Rezultat, etykieta: str, tokeny: dict[str, Any], plan: str | None
) -> None:
    """Plan konta w ``/api/access/me`` według umowy; ``id_token`` tylko z tożsamością (D3)."""
    umowa = next((p for p in PLANY_UMOWY if p.kod == plan), None)
    krotnosc = umowa.krotnosc_agenta if umowa else 0
    uslugi = ["agent"] if umowa and umowa.asystent else []
    odpowiedz = klient.zadanie(
        "GET",
        f"{kontekst.home}/api/access/me?aplikacja=nexus",
        naglowki={"authorization": f"Bearer {tokeny['access_token']}"},
    )
    dostep = odpowiedz.json()
    wynik.krok(
        odpowiedz.status == 200
        and dostep.get("plan") == plan
        and dostep.get("nexus_uslugi") == uslugi
        and dostep.get("nexus_krotnosc_agenta") == krotnosc
        and dostep.get("nexus_active") is bool(uslugi),
        f"{etykieta}: /api/access/me — HTTP {odpowiedz.status}, plan {dostep.get('plan')}, "
        f"krotność {dostep.get('nexus_krotnosc_agenta')} (oczekiwano {plan}, {krotnosc})",
    )
    tozsamosc = roszczenia_tokenu(tokeny["id_token"])
    pola_aplikacji = sorted(klucz for klucz in tozsamosc if klucz.startswith("nexus_"))
    wynik.krok(
        bool(tozsamosc.get("sub")) and not pola_aplikacji,
        f"{etykieta}: id_token tylko z tożsamością (sub, adres, nazwa); pola aplikacji: "
        f"{', '.join(pola_aplikacji) or 'brak'}",
    )


def wyslij_zdarzenie(kontekst: Kontekst, klient: Any, sekret: str, zdarzenie: dict[str, Any]) -> Any:
    """Wysyła podpisane zdarzenie Stripe na webhook Home (za hasłem stagingu)."""
    ladunek = json.dumps(zdarzenie, separators=(",", ":")).encode()
    naglowki = {
        **kontekst.naglowki_stagingu,
        "content-type": "application/json",
        "stripe-signature": podpisz_zdarzenie(ladunek, sekret, int(time.time())),
    }
    return klient.zadanie(
        "POST", f"{kontekst.home}/api/account/payments/webhook", dane=ladunek, naglowki=naglowki
    )


def przyjete(odpowiedz: Any) -> bool:
    """Webhook odpowiedział 200 i zdarzenie zostało obsłużone (a nie pominięte jako obce)."""
    tresc = odpowiedz.json()
    return odpowiedz.status == 200 and tresc.get("obsluzone") is True and not tresc.get("duplikat")


def scenariusz_platnosc(kontekst: Kontekst) -> Rezultat:
    wynik = Rezultat("platnosc-plan")
    if kontekst.nazwa_etapu == "production":
        wynik.stan = "POMINIĘTY"
        wynik.powod = (
            "scenariusz podpisuje zdarzenia Stripe sekretem webhooka i zakłada konto testowe; "
            "na produkcji nie wolno symulować płatności, uruchamia się go wyłącznie na stagingu"
        )
        return wynik
    try:
        sekret = Path(kontekst.plik_sekretu_webhooka).read_text(encoding="utf-8").strip()
    except OSError as blad:
        wynik.krok(False, f"nie można odczytać sekretu webhooka stagingu: {blad.strerror}")
        return wynik
    if not wynik.krok(sekret.startswith("whsec_"), "sekret webhooka stagingu ma postać whsec_…"):
        return wynik

    numer = secrets.token_hex(6)
    haslo = secrets.token_urlsafe(24)
    rejestracja, email = dane_rejestracji(kontekst, "e2e-platnosc", numer, haslo, "Test E2E płatności")
    klient = kontekst.nowy_klient()
    naglowki = {"x-nexus-request": "1", **kontekst.naglowki_stagingu}
    konto = ""
    czas = int(time.time())
    subskrypcja_aktywna = False
    tokeny: dict[str, Any] = {}
    zalogowano_w_nexusie = False
    try:
        odpowiedz = klient.zadanie(
            "POST",
            f"{kontekst.home}/api/account/registration",
            json_=rejestracja,
            naglowki=naglowki,
        )
        konto = str(odpowiedz.json().get("id") or "")
        if not wynik.krok(
            odpowiedz.status == 201 and bool(konto),
            f"założenie konta testowego w Home — HTTP {odpowiedz.status}",
        ):
            return wynik
        tokeny = tokeny_home(kontekst, klient, wynik, "przed płatnością")
        if not tokeny:
            return wynik
        sprawdz_dostep_home(kontekst, klient, wynik, "przed płatnością", tokeny, "free")

        utworzona = zdarzenie_subskrypcji("customer.subscription.created", konto, numer, "active", czas)
        odpowiedz = wyslij_zdarzenie(kontekst, klient, sekret, utworzona)
        subskrypcja_aktywna = odpowiedz.status == 200
        if not wynik.krok(
            przyjete(odpowiedz), f"webhook: customer.subscription.created — HTTP {odpowiedz.status}"
        ):
            return wynik
        powtorzone = wyslij_zdarzenie(kontekst, klient, sekret, utworzona)
        wynik.krok(
            powtorzone.status == 200 and powtorzone.json().get("duplikat") is True,
            f"webhook: powtórzone zdarzenie rozpoznane jako duplikat — HTTP {powtorzone.status}",
        )
        zle_podpisane = klient.zadanie(
            "POST",
            f"{kontekst.home}/api/account/payments/webhook",
            dane=b"{}",
            naglowki={**kontekst.naglowki_stagingu, "stripe-signature": "t=1,v1=00"},
        )
        wynik.krok(
            zle_podpisane.status == 400, f"webhook: zły podpis odrzucony — HTTP {zle_podpisane.status}"
        )

        # Nowy kod autoryzacji po płatności: plan jest przy koncie, token nadal bez pól planu (D3).
        tokeny_po = tokeny_home(kontekst, klient, wynik, "po płatności")
        if tokeny_po:
            tokeny = tokeny_po
            sprawdz_dostep_home(kontekst, klient, wynik, "po płatności", tokeny, "premium")

        zalogowano_w_nexusie = przejdz_logowanie_aplikacji(kontekst, klient, wynik, email, haslo)
        if zalogowano_w_nexusie:
            asystent = klient.zadanie(
                "GET", f"{kontekst.nexus}/api/conversations", naglowki=dict(kontekst.naglowki_stagingu)
            )
            wynik.krok(
                asystent.status == 200, f"asystent Nexus na planie Personal Premium — HTTP {asystent.status}"
            )
    except (urllib.error.URLError, TimeoutError, OSError) as blad:
        wynik.krok(False, f"brak połączenia: {getattr(blad, 'reason', blad)}")
    finally:
        sprzatnij_konto_platnosci(
            kontekst,
            klient,
            wynik,
            sekret,
            (konto, numer, email, haslo),
            subskrypcja_aktywna,
            zalogowano_w_nexusie,
        )
    return wynik


def sprzatnij_konto_platnosci(
    kontekst: Kontekst,
    klient: Any,
    wynik: Rezultat,
    sekret: str,
    dane: tuple[str, str, str, str],
    subskrypcja_aktywna: bool,
    zalogowano_w_nexusie: bool,
    plan: str = "premium",
) -> None:
    """Kończy symulowaną subskrypcję, zamyka sesje i usuwa konto testowe; każdy krok niezależnie."""
    konto, numer, email, haslo = dane
    naglowki = {"x-nexus-request": "1", **kontekst.naglowki_stagingu}
    if not konto:
        return

    def krok(opis: str, wywolanie: Callable[[], Any], oczekiwany: Callable[[Any], bool]) -> None:
        try:
            odpowiedz = wywolanie()
            wynik.krok(oczekiwany(odpowiedz), f"sprzątanie: {opis} — HTTP {odpowiedz.status}")
        except (urllib.error.URLError, TimeoutError, OSError) as blad:
            wynik.krok(False, f"sprzątanie: {opis}: {getattr(blad, 'reason', blad)}")

    if subskrypcja_aktywna:
        usunieta = zdarzenie_subskrypcji(
            "customer.subscription.deleted", konto, numer, "canceled", int(time.time()) + 1, plan
        )
        krok(
            "zakończenie symulowanej subskrypcji (customer.subscription.deleted)",
            lambda: wyslij_zdarzenie(kontekst, klient, sekret, usunieta),
            przyjete,
        )
    if zalogowano_w_nexusie:
        krok(
            "wylogowanie z aplikacji",
            lambda: klient.zadanie("POST", f"{kontekst.nexus}/api/auth/logout", naglowki=naglowki),
            lambda odpowiedz: odpowiedz.status == 200,
        )
    krok(
        f"usunięcie konta testowego {email}",
        lambda: klient.zadanie(
            "DELETE",
            f"{kontekst.home}/api/account",
            json_={"password": haslo, "potwierdzenie": POTWIERDZENIE_USUNIECIA},
            naglowki=naglowki,
        ),
        lambda odpowiedz: odpowiedz.status == 200,
    )


# --- 6b. integracje: usunięcie konta, SSO chmury, Nexus Mail ----------------------------------

KROK_OCZEKIWANIA_S = 5.0
#: Treść, która nie jest protobufem: serwer Sync odpowiada po sprawdzeniu tokenu, nie zakłada kontu magazynu.
TRESC_NIE_PROTOBUF = b"nie-protobuf"
KLIENT_POCZTY = "nexus-mail-mobile"
ZAKRESY_POCZTY = "openid email profile offline_access nexus.mail nexus.assistant"
#: Adres powrotu klientów natywnych Nexus Mail (RFC 8252); inny podaje E2E_MAIL_REDIRECT_URI.
POWROT_POCZTY = "pl.danaco-core.nexus-mail://callback"
DOMENA_SKRZYNEK = "nexus.mail.pl"
POWOD_PRODUKCJI = (
    "scenariusz zakłada konta testowe i symuluje płatność sekretem webhooka; na produkcji nie wolno "
    "tego robić, uruchamia się go wyłącznie na stagingu"
)


def czekaj_na(kontekst: Kontekst, warunek: Callable[[], bool], limit_s: int | None = None) -> bool:
    """Sprawdza ``warunek`` co ``KROK_OCZEKIWANIA_S`` s do skutku albo limitu; błąd sieci: „jeszcze nie”."""
    limit = kontekst.limit_oczekiwania_s if limit_s is None else limit_s
    start = kontekst.zegar()
    while True:
        try:
            if warunek():
                return True
        except (urllib.error.URLError, TimeoutError, OSError):
            pass
        if kontekst.zegar() - start >= limit:
            return False
        kontekst.spij(KROK_OCZEKIWANIA_S)


def uslugi_nexus_one(kontekst: Kontekst) -> str:
    """Adres usług Nexus One etapu (prefiks ``/nexus-one2`` zdejmuje brama)."""
    if kontekst.nazwa_etapu == "production":
        return f"https://api.{DOMENA}/nexus-one2"
    return f"{kontekst.home}/nexus-one2"


def adres_poczty(kontekst: Kontekst) -> str:
    """Adres Nexus Mail etapu: ``poczta.`` na produkcji, ``test-poczta.`` na stagingu."""
    host = f"poczta.{DOMENA}" if kontekst.nazwa_etapu == "production" else f"test-poczta.{DOMENA}"
    return f"https://{host}"


def zaloz_konto_testowe(
    kontekst: Kontekst, klient: Any, wynik: Rezultat, prefiks: str
) -> tuple[str, str, str, str] | None:
    """Konto testowe w Home (z wymaganą zgodą): (id, numer, adres, hasło) albo None."""
    numer = secrets.token_hex(6)
    haslo = secrets.token_urlsafe(24)
    rejestracja, email = dane_rejestracji(kontekst, prefiks, numer, haslo, f"Test E2E {prefiks}")
    odpowiedz = klient.zadanie(
        "POST",
        f"{kontekst.home}/api/account/registration",
        json_=rejestracja,
        naglowki={"x-nexus-request": "1", **kontekst.naglowki_stagingu},
    )
    konto = str(odpowiedz.json().get("id") or "")
    if not wynik.krok(
        odpowiedz.status == 201 and bool(konto), f"założenie konta testowego w Home — HTTP {odpowiedz.status}"
    ):
        return None
    return konto, numer, email, haslo


def usun_konto_testowe(kontekst: Kontekst, klient: Any, haslo: str) -> Any:
    return klient.zadanie(
        "DELETE",
        f"{kontekst.home}/api/account",
        json_={"password": haslo, "potwierdzenie": POTWIERDZENIE_USUNIECIA},
        naglowki={"x-nexus-request": "1", **kontekst.naglowki_stagingu},
    )


def nadaj_plan(
    kontekst: Kontekst,
    klient: Any,
    wynik: Rezultat,
    sekret: str,
    konto: str,
    numer: str,
    plan: str = "premium",
) -> bool:
    """Podpisane zdarzenie Stripe nadaje kontu plan (domyślnie Premium, jak w scenariuszu płatności)."""
    zdarzenie = zdarzenie_subskrypcji(
        "customer.subscription.created", konto, numer, "active", int(time.time()), plan
    )
    odpowiedz = wyslij_zdarzenie(kontekst, klient, sekret, zdarzenie)
    return wynik.krok(
        przyjete(odpowiedz), f"webhook: plan {plan} dla konta testowego — HTTP {odpowiedz.status}"
    )


def sprawdz_plan_aplikacji(
    kontekst: Kontekst, klient: Any, wynik: Rezultat, token: str, aplikacja: str, plan: str
) -> bool:
    """Plan i dostęp do aplikacji odczytane z ``/api/access/me`` przy koncie, nie z tokenu (D3)."""
    odpowiedz = klient.zadanie(
        "GET",
        f"{kontekst.home}/api/access/me?aplikacja={aplikacja}",
        naglowki={"authorization": f"Bearer {token}"},
    )
    dostep = odpowiedz.json()
    return wynik.krok(
        odpowiedz.status == 200 and dostep.get("dostep") is True and dostep.get("plan") == plan,
        f"/api/access/me?aplikacja={aplikacja} — HTTP {odpowiedz.status}, dostęp {dostep.get('dostep')}, "
        f"plan {dostep.get('plan')} (oczekiwano {plan})",
    )


def sekret_webhooka(kontekst: Kontekst, wynik: Rezultat) -> str:
    try:
        sekret = Path(kontekst.plik_sekretu_webhooka).read_text(encoding="utf-8").strip()
    except OSError as blad:
        wynik.krok(False, f"nie można odczytać sekretu webhooka stagingu: {blad.strerror}")
        return ""
    if not wynik.krok(sekret.startswith("whsec_"), "sekret webhooka stagingu ma postać whsec_…"):
        return ""
    return sekret


def scenariusz_usuniecie_konta(kontekst: Kontekst) -> Rezultat:
    """Usunięcie konta w Home kończy dostęp w Home, Sync i Nexusie w ograniczonym czasie (umowy)."""
    wynik = Rezultat("usuniecie-konta")
    if kontekst.nazwa_etapu == "production":
        wynik.stan = "POMINIĘTY"
        wynik.powod = POWOD_PRODUKCJI
        return wynik
    klient = kontekst.nowy_klient()
    konto = zaloz_konto_testowe(kontekst, klient, wynik, "e2e-usuniecie")
    if konto is None:
        return wynik
    _, _, email, haslo = konto
    naglowki_stagingu = dict(kontekst.naglowki_stagingu)
    sync = f"{uslugi_nexus_one(kontekst)}/sync/chrome-sync/command/?client=Chromium&client_id=e2e-usuniecie"
    konto_usuniete = False
    try:
        tokeny = tokeny_home(kontekst, klient, wynik, "przed usunięciem")
        if not tokeny:
            return wynik
        naglowek_tokenu = {"authorization": f"Bearer {tokeny['access_token']}"}
        naglowki_sync = {**naglowek_tokenu, "content-type": "application/octet-stream"}
        if not przejdz_logowanie_aplikacji(kontekst, klient, wynik, email, haslo):
            return wynik
        dostep = f"{kontekst.home}/api/access/me?aplikacja=nexus"

        przed = klient.zadanie("GET", dostep, naglowki=naglowek_tokenu)
        wynik.krok(
            przed.status == 200, f"przed usunięciem: token Home żyje (/api/access/me) — HTTP {przed.status}"
        )
        sync_przed = klient.zadanie("POST", sync, dane=TRESC_NIE_PROTOBUF, naglowki=naglowki_sync)
        # Konto nie logowało się do Nexus One: Sync zna token, nie zna konta (403) albo go przyjmuje (422).
        wynik.krok(
            sync_przed.status in (403, 422),
            f"przed usunięciem: Sync rozpoznaje token Home — HTTP {sync_przed.status}",
        )
        sesja_przed = klient.zadanie("GET", f"{kontekst.nexus}/api/auth/me", naglowki=naglowki_stagingu)
        wynik.krok(
            sesja_przed.status == 200, f"przed usunięciem: sesja w Nexusie — HTTP {sesja_przed.status}"
        )

        usuniecie = usun_konto_testowe(kontekst, klient, haslo)
        konto_usuniete = usuniecie.status == 200
        if not wynik.krok(konto_usuniete, f"usunięcie konta w Home — HTTP {usuniecie.status}"):
            return wynik

        wynik.krok(
            czekaj_na(
                kontekst,
                lambda: klient.zadanie("GET", dostep, naglowki=naglowek_tokenu).status == 401,
                limit_s=30,
            ),
            "po usunięciu: Home odrzuca token dostępu (401)",
        )
        odswiezenie = klient.zadanie(
            "POST",
            f"{kontekst.home}/oauth/token",
            formularz={
                "grant_type": "refresh_token",
                "refresh_token": tokeny.get("refresh_token", ""),
                "client_id": KLIENT_HOME,
            },
        )
        wynik.krok(
            odswiezenie.status == 400 and odswiezenie.json().get("error") == "invalid_grant",
            f"po usunięciu: odświeżenie tokenu daje invalid_grant — HTTP {odswiezenie.status}",
        )
        wynik.krok(
            czekaj_na(
                kontekst,
                lambda: (
                    klient.zadanie("POST", sync, dane=TRESC_NIE_PROTOBUF, naglowki=naglowki_sync).status
                    == 401
                ),
            ),
            f"po usunięciu, w ciągu {kontekst.limit_oczekiwania_s} s: Sync odrzuca token Home (401)",
        )
        wynik.krok(
            czekaj_na(
                kontekst,
                lambda: (
                    klient.zadanie("GET", f"{kontekst.nexus}/api/auth/me", naglowki=naglowki_stagingu).status
                    == 401
                ),
            ),
            f"po usunięciu, w ciągu {kontekst.limit_oczekiwania_s} s: sesja w Nexusie kończy się (401)",
        )
    except (urllib.error.URLError, TimeoutError, OSError) as blad:
        wynik.krok(False, f"brak połączenia: {getattr(blad, 'reason', blad)}")
    finally:
        if not konto_usuniete:
            try:
                sprzatanie = usun_konto_testowe(kontekst, klient, haslo)
                wynik.krok(
                    sprzatanie.status == 200,
                    f"sprzątanie: usunięcie konta testowego — HTTP {sprzatanie.status}",
                )
            except (urllib.error.URLError, TimeoutError, OSError) as blad:
                wynik.krok(False, f"sprzątanie: {getattr(blad, 'reason', blad)}")
    return wynik


def scenariusz_chmura_sso(kontekst: Kontekst) -> Rezultat:
    """Sesja aplikacji Nexus loguje do chmury bez osobnego hasła; bez sesji chmura nie wpuszcza."""
    wynik = Rezultat("chmura-sso")
    if kontekst.nazwa_etapu == "production":
        wynik.stan = "POMINIĘTY"
        wynik.powod = POWOD_PRODUKCJI
        return wynik
    sekret = sekret_webhooka(kontekst, wynik)
    if not sekret:
        return wynik
    klient = kontekst.nowy_klient()
    konto = zaloz_konto_testowe(kontekst, klient, wynik, "e2e-chmura")
    if konto is None:
        return wynik
    konto_id, numer, email, haslo = konto
    naglowki_stagingu = dict(kontekst.naglowki_stagingu)
    chmura = f"{kontekst.home}/chmura/"
    subskrypcja = False
    zalogowano = False
    try:
        subskrypcja = nadaj_plan(kontekst, klient, wynik, sekret, konto_id, numer, PLAN_CHMURY)
        if not subskrypcja:
            return wynik
        tokeny = tokeny_home(kontekst, klient, wynik, "po płatności")
        if not tokeny or not sprawdz_plan_aplikacji(
            kontekst, klient, wynik, tokeny["access_token"], "nexus", PLAN_CHMURY
        ):
            return wynik
        anonim = kontekst.nowy_klient().zadanie("GET", chmura, naglowki=naglowki_stagingu)
        wynik.krok(anonim.status != 200, f"bez sesji chmura nie wpuszcza — HTTP {anonim.status}")
        zalogowano = przejdz_logowanie_aplikacji(kontekst, klient, wynik, email, haslo)
        if not zalogowano:
            return wynik
        # Konto w chmurze powstaje przy pierwszym wejściu; sesja Nexusa wystarcza (bez hasła do chmury).
        odpowiedz = klient.zadanie("GET", chmura, naglowki=naglowki_stagingu)
        przekierowanie = lokalizacja(odpowiedz)
        wynik.krok(
            odpowiedz.status in (200, 301, 302, 303, 307, 308) and "login" not in przekierowanie,
            f"z sesją aplikacji chmura wpuszcza bez logowania — HTTP {odpowiedz.status}"
            + (f" → {przekierowanie.split('?')[0]}" if przekierowanie else ""),
        )
        stan = klient.zadanie("GET", f"{chmura}status.php", naglowki=naglowki_stagingu)
        wynik.krok(
            stan.status == 200 and stan.json().get("installed") is True,
            f"stan chmury (status.php) — HTTP {stan.status}",
        )
    except (urllib.error.URLError, TimeoutError, OSError) as blad:
        wynik.krok(False, f"brak połączenia: {getattr(blad, 'reason', blad)}")
    finally:
        sprzatnij_konto_platnosci(
            kontekst,
            klient,
            wynik,
            sekret,
            (konto_id, numer, email, haslo),
            subskrypcja,
            zalogowano,
            PLAN_CHMURY,
        )
    return wynik


def wywolanie_jmap(klient: Any, adres_api: str, token: str, metody: list[list[Any]]) -> list[list[Any]]:
    """Jedno wywołanie JMAP (RFC 8620) z tokenem poczty; lista ``methodResponses`` albo pusta."""
    odpowiedz = klient.zadanie(
        "POST",
        adres_api,
        json_={
            "using": [
                "urn:ietf:params:jmap:core",
                "urn:ietf:params:jmap:mail",
                "urn:ietf:params:jmap:submission",
            ],
            "methodCalls": metody,
        },
        naglowki={"authorization": f"Bearer {token}"},
    )
    odpowiedzi = odpowiedz.json().get("methodResponses")
    return odpowiedzi if odpowiedz.status == 200 and isinstance(odpowiedzi, list) else []


def odpowiedz_metody(odpowiedzi: list[list[Any]], identyfikator: str) -> dict[str, Any]:
    for wpis in odpowiedzi:
        if len(wpis) == 3 and wpis[2] == identyfikator and isinstance(wpis[1], dict):
            return wpis[1]
    return {}


def skrzynka_konta(kontekst: Kontekst, wynik: Rezultat, email: str) -> str:
    """Adres skrzynki konta testowego (pusty: błąd).

    Skrzynkę osobistą zakłada Home przy rejestracji w domenie kont; samoobsługowe zakładanie skrzynki
    w płaszczyźnie sterowania (`POST /v1/me/mailboxes`) wycofano (ADR-0100 i ADR-0104 Nexus Mail).
    """
    ok = bool(kontekst.domena_kont) and email.endswith(f"@{DOMENA_SKRZYNEK}")
    wynik.krok(ok, f"skrzynka konta założona przy rejestracji w domenie {DOMENA_SKRZYNEK}")
    return email if ok else ""


def scenariusz_poczta(kontekst: Kontekst) -> Rezultat:
    """Nexus Mail na stagingu: logowanie przez Home, skrzynka, wysyłka do siebie i odbiór, asystent Nexusa."""
    wynik = Rezultat("nexus-mail")
    if kontekst.nazwa_etapu == "production":
        wynik.stan = "POMINIĘTY"
        wynik.powod = POWOD_PRODUKCJI
        return wynik
    # Konto testowe powstaje w domenie skrzynek, bo skrzynkę osobistą zakłada Home przy rejestracji.
    kontekst = replace(kontekst, domena_kont=kontekst.domena_kont or DOMENA_SKRZYNEK)
    powrot = kontekst.srodowisko.get("E2E_MAIL_REDIRECT_URI") or POWROT_POCZTY
    sekret = sekret_webhooka(kontekst, wynik)
    if not sekret:
        return wynik
    poczta = adres_poczty(kontekst)
    klient = kontekst.nowy_klient()
    strona = klient.zadanie("GET", f"{poczta}/signed-out", naglowki=dict(kontekst.naglowki_stagingu))
    wynik.krok(strona.status == 200, f"webmail stagingu odpowiada — HTTP {strona.status}")
    konto = zaloz_konto_testowe(kontekst, klient, wynik, "e2e-poczta")
    if konto is None:
        return wynik
    konto_id, numer, email, haslo = konto
    subskrypcja = False
    try:
        subskrypcja = nadaj_plan(kontekst, klient, wynik, sekret, konto_id, numer)
        if not subskrypcja:
            return wynik
        tokeny = tokeny_klienta(
            kontekst,
            klient,
            wynik,
            "Nexus Mail",
            klient_id=KLIENT_POCZTY,
            powrot=powrot,
            zakresy=ZAKRESY_POCZTY,
        )
        if not tokeny:
            return wynik
        zakresy = str(roszczenia_tokenu(tokeny["access_token"]).get("scope", "")).split()
        wynik.krok(
            "nexus.mail" in zakresy and "nexus.assistant" in zakresy,
            "token dostępu Home niesie zakresy nexus.mail i nexus.assistant",
        )
        if not sprawdz_plan_aplikacji(
            kontekst, klient, wynik, tokeny["access_token"], "nexus-mail", "premium"
        ):
            return wynik
        home = {"authorization": f"Bearer {tokeny['access_token']}"}
        adres = skrzynka_konta(kontekst, wynik, email)
        if not adres:
            return wynik

        token_poczty = klient.zadanie("POST", f"{poczta}/v1/me/mail-token", naglowki=home)
        dane_tokenu = token_poczty.json()
        poczty = str(dane_tokenu.get("access_token") or "")
        if not wynik.krok(
            token_poczty.status == 200 and bool(poczty) and dane_tokenu.get("address") == adres,
            f"wymiana tokenu Home na token poczty — HTTP {token_poczty.status}",
        ):
            return wynik

        sesja = klient.zadanie(
            "GET", f"{poczta}/jmap/session", naglowki={"authorization": f"Bearer {poczty}"}
        )
        opis_sesji = sesja.json()
        konto_jmap = str((opis_sesji.get("primaryAccounts") or {}).get("urn:ietf:params:jmap:mail") or "")
        sciezka_api = urllib.parse.urlsplit(str(opis_sesji.get("apiUrl") or "")).path
        if not wynik.krok(
            sesja.status == 200 and bool(konto_jmap) and bool(sciezka_api),
            f"sesja JMAP na tokenie poczty — HTTP {sesja.status}",
        ):
            return wynik
        adres_api = f"{poczta}{sciezka_api}"

        wstepne = wywolanie_jmap(
            klient,
            adres_api,
            poczty,
            [
                ["Mailbox/get", {"accountId": konto_jmap, "properties": ["id", "role"]}, "skrzynki"],
                ["Identity/get", {"accountId": konto_jmap}, "tozsamosc"],
            ],
        )
        role = {
            m.get("role"): m.get("id")
            for m in odpowiedz_metody(wstepne, "skrzynki").get("list", [])
            if isinstance(m, dict)
        }
        tozsamosci = odpowiedz_metody(wstepne, "tozsamosc").get("list", [])
        tozsamosc = tozsamosci[0].get("id") if tozsamosci and isinstance(tozsamosci[0], dict) else ""
        if not wynik.krok(
            bool(role.get("drafts")) and bool(role.get("inbox")) and bool(tozsamosc),
            "JMAP: skrzynki Drafts i Inbox oraz tożsamość nadawcy istnieją",
        ):
            return wynik

        temat = f"Próba E2E {numer}"
        wiadomosc = {
            "mailboxIds": {role["drafts"]: True},
            "keywords": {"$draft": True},
            "from": [{"email": adres}],
            "to": [{"email": adres}],
            "subject": temat,
            "bodyStructure": {"partId": "1", "type": "text/plain"},
            "bodyValues": {"1": {"value": "Wiadomość próbna testów E2E platformy."}},
        }
        wyslane = wywolanie_jmap(
            klient,
            adres_api,
            poczty,
            [
                ["Email/set", {"accountId": konto_jmap, "create": {"k": wiadomosc}}, "e"],
                [
                    "EmailSubmission/set",
                    {"accountId": konto_jmap, "create": {"w": {"identityId": tozsamosc, "emailId": "#k"}}},
                    "w",
                ],
            ],
        )
        wynik.krok(
            bool(odpowiedz_metody(wyslane, "w").get("created")), "JMAP: wysyłka wiadomości do siebie przyjęta"
        )

        def odebrano() -> bool:
            filtr = {"inMailbox": role["inbox"], "subject": temat}
            szukane = wywolanie_jmap(
                klient, adres_api, poczty, [["Email/query", {"accountId": konto_jmap, "filter": filtr}, "q"]]
            )
            return bool(odpowiedz_metody(szukane, "q").get("ids"))

        wynik.krok(
            czekaj_na(kontekst, odebrano),
            f"JMAP: wiadomość dotarła do Inbox w ciągu {kontekst.limit_oczekiwania_s} s",
        )

        asystent = klient.zadanie(
            "POST",
            f"{poczta}/v1/assistant/improve",
            json_={"text": "to jest próbny tekst do poprawy"},
            naglowki=home,
        )
        tresc = asystent.tresc.decode("utf-8", errors="replace")
        # Przy odmowie treść niesie kod odmowy, na przykład brak_kredytow; bez niego błąd 402 nie mówi, której zasady dotyczy.
        odmowa = "" if asystent.status == 200 else f", treść: {tresc[:200]}"
        wynik.krok(
            asystent.status == 200 and "event: start" in tresc and "event: done" in tresc,
            f"asystent Nexusa w Nexus Mail na planie Premium (strumień start…done) — HTTP {asystent.status}"
            + odmowa,
        )
    except (urllib.error.URLError, TimeoutError, OSError) as blad:
        wynik.krok(False, f"brak połączenia: {getattr(blad, 'reason', blad)}")
    finally:
        # Skrzynkę zdejmuje dobowe uzgadnianie kont po usunięciu konta w Home.
        sprzatnij_konto_platnosci(
            kontekst, klient, wynik, sekret, (konto_id, numer, email, haslo), subskrypcja, False
        )
    return wynik


# --- 7. tabela domen ---------------------------------------------------------------------------


@dataclass(frozen=True)
class WierszDomeny:
    host: str
    sciezka: str
    statusy: tuple[int, ...]
    cel: str = ""  # początek nagłówka Location, sprawdzany, gdy odpowiedź jest przekierowaniem
    naglowek: tuple[str, str] = ("", "")
    haslo_stagingu: bool = False


def tabela_domen() -> list[WierszDomeny]:
    """Tabela domen z umowy planów i `platforma/caddy/README.md` (krok 5.1)."""
    wiersze = [
        WierszDomeny(DOMENA, "/", (200,)),
        WierszDomeny(f"www.{DOMENA}", "/x?y=1", (301,), f"https://{DOMENA}/x?y=1"),
        WierszDomeny(f"nexus.{DOMENA}", "/", (200,)),
        WierszDomeny(f"nexus.{DOMENA}", "/nie-ma", (404,)),
        WierszDomeny(f"app.{DOMENA}", "/portal/blog", (200,), naglowek=("x-robots-tag", "noindex")),
        WierszDomeny(f"one.{DOMENA}", "/", (302,), f"https://{DOMENA}/#nexus-one"),
        # Do uruchomienia Nexus Mail serwer Caddy odsyła na sekcję produktu, potem odpowiada webmail.
        WierszDomeny(f"poczta.{DOMENA}", "/signed-out", (200, 302), f"https://{DOMENA}/#nexus-mail"),
        WierszDomeny(f"api.{DOMENA}", "/x", (301,), f"https://{DOMENA}/x"),
        # Repozytorium apt i dnf Nexus One zamknięte w bramie do wydania Linuksa (ADR-0052).
        WierszDomeny(f"api.{DOMENA}", "/nexus-one2/update/repo/dists/stable/InRelease", (404,)),
        WierszDomeny(f"cloud.{DOMENA}", "/", (302,), f"https://cloud.{DOMENA}/login"),
        WierszDomeny(f"mail.{DOMENA}", "/", (404,)),
        WierszDomeny(f"autoconfig.{DOMENA}", "/mail/config-v1.1.xml", (200,)),
        WierszDomeny(f"mta-sts.{DOMENA}", "/.well-known/mta-sts.txt", (200,)),
    ]
    hosty_stagingu = ("test", "test-app", "test-nexus", "test-one", "test-poczta")
    wiersze += [WierszDomeny(f"{nazwa}.{DOMENA}", "/", (401,)) for nazwa in hosty_stagingu]
    wiersze += [
        WierszDomeny(f"{nazwa}.{DOMENA}", "/", (200,), haslo_stagingu=True)
        for nazwa in ("test", "test-app", "test-nexus")
    ]
    wiersze += [
        WierszDomeny(
            f"test-one.{DOMENA}", "/", (302,), f"https://test.{DOMENA}/#nexus-one", haslo_stagingu=True
        ),
        # Staging Nexus Mail: webmail etapu (stos nexus-mail@staging) za hasłem stagingu.
        WierszDomeny(f"test-poczta.{DOMENA}", "/signed-out", (200,), haslo_stagingu=True),
    ]
    return wiersze


def scenariusz_domeny(kontekst: Kontekst) -> Rezultat:
    wynik = Rezultat("tabela-domen")
    klient = kontekst.nowy_klient()
    for wiersz in tabela_domen():
        if wiersz.haslo_stagingu and not kontekst.naglowki_stagingu:
            continue
        adres = f"https://{wiersz.host}{wiersz.sciezka}"
        try:
            odpowiedz = klient.zadanie(
                "GET", adres, naglowki=dict(kontekst.naglowki_stagingu) if wiersz.haslo_stagingu else {}
            )
        except (urllib.error.URLError, TimeoutError, OSError) as blad:
            wynik.krok(
                False, f"{wiersz.host}{wiersz.sciezka}: brak połączenia ({getattr(blad, 'reason', blad)})"
            )
            continue
        przyczyny = []
        if odpowiedz.status not in wiersz.statusy:
            przyczyny.append(f"HTTP {odpowiedz.status}, oczekiwano {'/'.join(map(str, wiersz.statusy))}")
        if wiersz.cel and 300 <= odpowiedz.status < 400 and not lokalizacja(odpowiedz).startswith(wiersz.cel):
            przyczyny.append(
                f"Location {lokalizacja(odpowiedz).split('?')[0] or '(brak)'}, oczekiwano {wiersz.cel}"
            )
        if wiersz.naglowek[0] and wiersz.naglowek[1] not in naglowek(odpowiedz, wiersz.naglowek[0]).lower():
            przyczyny.append(f"brak {wiersz.naglowek[0]}: {wiersz.naglowek[1]}")
        z_haslem = " (z hasłem stagingu)" if wiersz.haslo_stagingu else ""
        opis = f"{wiersz.host}{wiersz.sciezka}{z_haslem}"
        wynik.krok(
            not przyczyny,
            f"{opis} — HTTP {odpowiedz.status}" + (f"; {'; '.join(przyczyny)}" if przyczyny else ""),
        )
    return wynik


# --- rejestr -----------------------------------------------------------------------------------


@dataclass(frozen=True)
class Scenariusz:
    nazwa: str
    uruchom: Callable[[Kontekst], Rezultat]
    opis: str
    # Niepusty powód: scenariusz czeka na wydanie zmiany; domyślnie nie jest uruchamiany.
    oczekuje: str = ""


SCENARIUSZE: tuple[Scenariusz, ...] = (
    Scenariusz(
        "create-account-z-nexusa",
        scenariusz_zaloz_konto,
        "nexus. → „Załóż konto” → create-account Home z next → logowanie → powrót do aplikacji",
    ),
    Scenariusz(
        "cennik",
        scenariusz_cennik,
        "strona Nexusa i strona platformy pokazują plany i ceny netto z GET /api/account/payments/pricing Home",
    ),
    Scenariusz(
        "konto-bez-asystenta",
        scenariusz_bez_asystenta,
        "konto bez planu z asystentem: w aplikacji 402 wymagany_plan_z_asystentem i odesłanie do planów Home",
    ),
    Scenariusz(
        "wyprobuj-zamkniete",
        scenariusz_wyprobuj,
        "/wyprobuj nie otwiera aplikacji bez konta i nie zakłada sesji",
    ),
    Scenariusz(
        "linki-prawne",
        scenariusz_linki_prawne,
        "linki prawne na stronach platformy i Nexusa oraz w aplikacji prowadzą do danaco-nexus.pl, 200",
    ),
    Scenariusz(
        "platnosc-plan",
        scenariusz_platnosc,
        "konto testowe → podpisane zdarzenie Stripe na webhook Home → plan Personal Premium w /api/access "
        "i dostęp do asystenta w Nexusie; tylko staging, na produkcji pominięty",
        oczekuje=(
            "czeka na wydanie Nexus Home z id_token tylko z tożsamością (D3); przebieg 18.11.2026 06:00 UTC: "
            "Home nr-18 wydaje pola nexus_*, pozostałe kroki (webhook, /api/access, asystent) zielone"
        ),
    ),
    Scenariusz(
        "usuniecie-konta",
        scenariusz_usuniecie_konta,
        "usunięcie konta w Home kończy token Home, odświeżanie, token w Sync i sesję w Nexusie "
        "w ograniczonym czasie; tylko staging",
        oczekuje=(
            "czeka na wydanie Nexus One stagingu, w którym Sync odrzuca token Home usuniętego konta "
            "(przebieg 18.11.2026, Nexus One nr-9: po usunięciu Home daje 401, sesja Nexusa kończy się, "
            "a Sync przez 150 s odpowiada 403 zamiast 401)"
        ),
    ),
    Scenariusz(
        "chmura-sso",
        scenariusz_chmura_sso,
        "konto Professional (plan z synchronizacją plików, z /api/access): sesja aplikacji Nexus wpuszcza "
        "do chmury bez osobnego logowania, bez sesji chmura nie wpuszcza; tylko staging",
        oczekuje=(
            "czeka na wydanie Nexusa stagingu z zakładaniem konta chmury przy pierwszym wejściu (T3); "
            "przebieg 18.11.2026 07:28 UTC, Nexus nr-27: plan professional w /api/access, sesja Nexusa 200, "
            "a test.danaco-nexus.pl/chmura/ odsyła na /chmura/login"
        ),
    ),
    Scenariusz(
        "nexus-mail",
        scenariusz_poczta,
        "Nexus Mail: token Home klienta nexus-mail-mobile, plan z /api/access, skrzynka, token poczty, JMAP "
        "(wysyłka do siebie i odbiór), asystent; tylko staging",
        oczekuje=(
            "czeka na wydanie Nexus Home stagingu z domeną kont nexus.mail.pl (rejestracja zakłada skrzynkę, "
            "ADR-0100); przebieg 18.11.2026 07:28 UTC, Home nr-18: rejestracja nazwą w domenie kont 422; "
            "klient nexus-mail-mobile (302), tokeny i plan z /api/access zielone od zmiany stagingu T1"
        ),
    ),
    Scenariusz(
        "tabela-domen",
        scenariusz_domeny,
        "nexus., app., one., poczta., api. i test-* odpowiadają zgodnie z umową i platforma/caddy/README.md",
    ),
)


def konto_bez_asystenta(srodowisko: Mapping[str, str], nazwa_etapu: str) -> tuple[str, str] | None:
    """Konto testowe bez asystenta: ze zmiennych albo z pliku etapu (jak konto dymne), None gdy go brak."""
    email = srodowisko.get("E2E_EMAIL_BEZ_ASYSTENTA", "")
    haslo = srodowisko.get("E2E_HASLO_BEZ_ASYSTENTA", "")
    if email and haslo:
        return email, haslo
    plik = srodowisko.get("E2E_PLIK_KONTA_BEZ_ASYSTENTA") or PLIK_KONTA_BEZ_ASYSTENTA.format(
        srodowisko=nazwa_etapu
    )
    try:
        tresc = Path(plik).read_text(encoding="utf-8")
    except OSError:
        return None
    wartosci: dict[str, str] = {}
    for wiersz in tresc.splitlines():
        wiersz = wiersz.strip()
        if wiersz and not wiersz.startswith("#") and "=" in wiersz:
            klucz, wartosc = wiersz.split("=", 1)
            wartosci[klucz.strip()] = wartosc.strip().strip("'\"")
    email, haslo = wartosci.get("DANACO_NEXUS_1_SMOKE_LOGIN", ""), wartosci.get("DANACO_NEXUS_1_SMOKE_PASSWORD", "")
    return (email, haslo) if email and haslo else None


def uruchom(
    kontekst: Kontekst,
    *,
    wybrane: tuple[str, ...] = (),
    oczekujace: bool = False,
    rejestr: tuple[Scenariusz, ...] | None = None,
) -> list[Rezultat]:
    wyniki: list[Rezultat] = []
    for scenariusz in rejestr if rejestr is not None else SCENARIUSZE:
        if wybrane and scenariusz.nazwa not in wybrane:
            continue
        if scenariusz.oczekuje and not oczekujace:
            wyniki.append(Rezultat(scenariusz.nazwa, stan="OCZEKUJE", powod=scenariusz.oczekuje))
            continue
        try:
            wyniki.append(scenariusz.uruchom(kontekst))
        except (urllib.error.URLError, TimeoutError, OSError) as blad:
            wynik = Rezultat(scenariusz.nazwa)
            wynik.krok(False, f"brak połączenia: {getattr(blad, 'reason', blad)}")
            wyniki.append(wynik)
    return wyniki

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
