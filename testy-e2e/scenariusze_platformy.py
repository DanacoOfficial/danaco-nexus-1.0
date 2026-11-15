# Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
"""Scenariusze E2E platformy zgodne z umową planów i dostępu: jedno konto Nexus Home, wejście do aplikacji.

Moduł nie zna klasy Klient ani Wynik z e2e_platformy.py: dostaje fabrykę klienta HTTP bez przekierowań
(`zadanie(metoda, adres, naglowki=…)` → obiekt z `status`, `naglowki`, `tresc`, `json()`) i zwraca
`Rezultat`. Dzięki temu testy jednostkowe podstawiają mock, a e2e_platformy.py nie importuje się w kółko.

Scenariusz zależny od zmian jeszcze niewydanych ma w rejestrze powód w polu `oczekuje`. Taki scenariusz
jest w pełni napisany, ale domyślnie nie jest uruchamiany (stan OCZEKUJE z powodem); `--oczekujace` albo
E2E_OCZEKUJACE=1 uruchamia go mimo to, a po wydaniu zmiany wystarczy usunąć powód z rejestru.
"""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import re
import secrets
import subprocess
import time
import urllib.error
import urllib.parse
import uuid
from collections.abc import Callable, Mapping
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

KATALOG = Path(__file__).resolve().parent
TEST_PRZEGLADARKI = KATALOG / "platforma_przegladarka.mjs"
LIMIT_S = 60
DOMENA = "danaco-nexus.pl"
SEKRETY_HOME = "/etc/danaco/secrets/danaco-nexus-1.0/nexus-home/{srodowisko}"
SRODOWISKA_HOME = {"produkcja": "production", "przedsionek": "staging"}


def srodowisko_home(nazwa_etapu: str) -> str:
    """Katalog sekretów Nexus Home etapu (production, staging); nieznana nazwa przechodzi bez zmian."""
    return SRODOWISKA_HOME.get(nazwa_etapu, nazwa_etapu)


PLIK_KONTA_BEZ_ASYSTENTA = SEKRETY_HOME + "/smoke-account-without-assistant.env"
PLIK_SEKRETU_WEBHOOKA = SEKRETY_HOME + "/secrets/stripe-webhook-secret"
KLIENT_HOME = "nexus-one-desktop"
ZAKRESY_HOME = "openid email profile offline_access nexus.sync"
# Klucz wyszukiwania ceny planu Personal Premium (miesiąc) z konfiguracji płatności Home.
KLUCZ_CENY_PREMIUM = "nexus_premium_month"
POTWIERDZENIE_USUNIECIA = "USUWAM"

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
DOKUMENTY_PRAWNE = ("/regulamin", "/prywatnosc", "/cookies", "/kontakt")
WZORZEC_LINKU_PRAWNEGO = re.compile(r"regulamin|prywatno|cookies|kontakt", re.IGNORECASE)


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
    naglowki_przedsionka: Mapping[str, str]
    polecenie_node: tuple[str, ...]
    konto_bez_asystenta: tuple[str, str] | None = None
    plik_sekretu_webhooka: str = ""

    def na_etap(self, adres: str) -> str:
        """Adres kanoniczny (produkcja) przepisany na host sprawdzanego etapu."""
        czesci = urllib.parse.urlsplit(adres)
        if self.nazwa_etapu == "produkcja" or czesci.hostname != DOMENA:
            return adres
        podstawa = urllib.parse.urlsplit(self.home)
        return urllib.parse.urlunsplit(czesci._replace(scheme=podstawa.scheme, netloc=podstawa.netloc))


# --- pomocnicze --------------------------------------------------------------------------------


def pobierz(kontekst: Kontekst, klient: Any, adres: str, *, z_haslem: bool = True) -> Any:
    naglowki = dict(kontekst.naglowki_przedsionka) if z_haslem else {}
    return klient.zadanie("GET", adres, naglowki=naglowki)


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
    adres_api = f"{kontekst.home}/api/konto/platnosci/cennik"
    odpowiedz = pobierz(kontekst, klient, adres_api)
    if not wynik.krok(odpowiedz.status == 200, f"GET /api/konto/platnosci/cennik — HTTP {odpowiedz.status}"):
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
    """Odsyłacz do sekcji tej samej strony (np. ``#prywatnosc``; przeglądarka podaje go jako pełny adres)."""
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
            kontekst.nazwa_etapu != "produkcja"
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
        ("formularz zakładania konta", f"{kontekst.home}/zaloz-konto", 2),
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
    wynik = Rezultat("zaloz-konto-z-nexusa")
    kroki_z_wyjscia(
        wynik, uruchom_przegladarke(kontekst, "zaloz-konto", kontekst.strona_nexus, kontekst.nexus)
    )
    return wynik


# --- 4. konto bez asystenta: 402 w aplikacji ---------------------------------------------------


def przejdz_logowanie_aplikacji(
    kontekst: Kontekst, klient: Any, wynik: Rezultat, email: str, haslo: str
) -> bool:
    """Logowanie w Home i powrót do aplikacji tą drogą, którą idzie przeglądarka (przekierowania ręcznie)."""
    naglowki = {"x-nexus-request": "1", **kontekst.naglowki_przedsionka}
    odpowiedz = klient.zadanie(
        "POST",
        f"{kontekst.home}/api/konto/logowanie",
        json_={"email": email, "password": haslo},
        naglowki=naglowki,
    )
    if not wynik.krok(
        odpowiedz.status == 200, f"logowanie kontem testowym w Nexus Home — HTTP {odpowiedz.status}"
    ):
        return False
    adres = f"{kontekst.nexus}/api/auth/home/zaloguj?next=/"
    for _ in range(8):
        odpowiedz = pobierz(kontekst, klient, adres)
        cel = lokalizacja(odpowiedz)
        if odpowiedz.status not in (301, 302, 303, 307, 308) or not cel:
            break
        adres = urllib.parse.urljoin(adres, cel)
    stan = klient.zadanie(
        "GET", f"{kontekst.nexus}/api/auth/me", naglowki=dict(kontekst.naglowki_przedsionka)
    )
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
    naglowki = {"x-nexus-request": "1", **kontekst.naglowki_przedsionka}
    zalogowano_w_home = False
    try:
        zalogowano_w_home = przejdz_logowanie_aplikacji(kontekst, klient, wynik, email, haslo)
        if not zalogowano_w_home:
            return wynik
        odpowiedz = klient.zadanie(
            "GET", f"{kontekst.nexus}/api/conversations", naglowki=dict(kontekst.naglowki_przedsionka)
        )
        tresc = odpowiedz.tresc.decode("utf-8", errors="replace")
        wynik.krok(
            odpowiedz.status == 402, f"asystent na koncie bez planu z asystentem — HTTP {odpowiedz.status}"
        )
        wynik.krok("wymagany_plan_z_asystentem" in tresc, "odpowiedź z kodem wymagany_plan_z_asystentem")
        wynik.krok(
            f"{DOMENA}/konto/plany" in tresc.replace("\\/", "/"),
            f"odpowiedź odsyła do wyboru planu w Home ({DOMENA}/konto/plany)",
        )
        zlecenia = klient.zadanie(
            "GET",
            f"{kontekst.nexus}/api/runs/{uuid.UUID(int=0)}",
            naglowki=dict(kontekst.naglowki_przedsionka),
        )
        wynik.krok(zlecenia.status == 402, f"zlecenia agenta też zamknięte — HTTP {zlecenia.status}")
    except (urllib.error.URLError, TimeoutError, OSError) as blad:
        wynik.krok(False, f"brak połączenia: {getattr(blad, 'reason', blad)}")
    finally:
        for opis, adres in (
            ("wylogowanie z aplikacji", f"{kontekst.nexus}/api/auth/logout"),
            ("wylogowanie z Nexus Home", f"{kontekst.home}/api/konto/wylogowanie"),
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


def zdarzenie_subskrypcji(typ: str, konto: str, numer: str, status: str, czas: int) -> dict[str, Any]:
    """Zdarzenie Stripe o subskrypcji planu Personal Premium, w postaci, jaką przyjmuje webhook Home.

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
                "metadata": {"uzytkownik": konto, "plan": "premium", "okres": "miesiac"},
                "items": {
                    "data": [
                        {
                            "id": f"si_e2e_{numer}",
                            "price": {"id": f"price_e2e_{numer}", "lookup_key": KLUCZ_CENY_PREMIUM},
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
    return srodowisko.get("E2E_PLIK_SEKRETU_WEBHOOKA") or PLIK_SEKRETU_WEBHOOKA.format(
        srodowisko=srodowisko_home(nazwa_etapu)
    )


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
    """Kod z PKCE dla zalogowanego w Home klienta i jego wymiana na tokeny; pusty słownik przy błędzie.

    Adresy ``/oauth/*`` i ``/api/dostep/*`` przedsionka są poza hasłem przedsionka, więc nagłówek
    hasła nie jest tu wysyłany (``/api/dostep/ja`` potrzebuje Authorization: Bearer).
    """
    weryfikator = _b64url(secrets.token_bytes(48))
    stan = _b64url(secrets.token_bytes(16))
    powrot = f"{kontekst.home}/oauth/nexus-one/callback"
    parametry = {
        "response_type": "code",
        "client_id": KLIENT_HOME,
        "redirect_uri": powrot,
        "scope": ZAKRESY_HOME,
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
        f"{etykieta}: autoryzacja klienta {KLIENT_HOME} — HTTP {odpowiedz.status}",
    ):
        return {}
    odpowiedz = klient.zadanie(
        "POST",
        f"{kontekst.home}/oauth/token",
        formularz={
            "grant_type": "authorization_code",
            "code": zapytanie["code"][0],
            "redirect_uri": powrot,
            "client_id": KLIENT_HOME,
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
    """Plan konta w ``/api/dostep/ja`` według umowy; ``id_token`` tylko z tożsamością (D3)."""
    umowa = next((p for p in PLANY_UMOWY if p.kod == plan), None)
    krotnosc = umowa.krotnosc_agenta if umowa else 0
    uslugi = ["agent"] if umowa and umowa.asystent else []
    odpowiedz = klient.zadanie(
        "GET",
        f"{kontekst.home}/api/dostep/ja?aplikacja=nexus",
        naglowki={"authorization": f"Bearer {tokeny['access_token']}"},
    )
    dostep = odpowiedz.json()
    wynik.krok(
        odpowiedz.status == 200
        and dostep.get("plan") == plan
        and dostep.get("nexus_uslugi") == uslugi
        and dostep.get("nexus_krotnosc_agenta") == krotnosc
        and dostep.get("nexus_active") is bool(uslugi),
        f"{etykieta}: /api/dostep/ja — HTTP {odpowiedz.status}, plan {dostep.get('plan')}, "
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
    """Wysyła podpisane zdarzenie Stripe na webhook Home (za hasłem przedsionka)."""
    ladunek = json.dumps(zdarzenie, separators=(",", ":")).encode()
    naglowki = {
        **kontekst.naglowki_przedsionka,
        "content-type": "application/json",
        "stripe-signature": podpisz_zdarzenie(ladunek, sekret, int(time.time())),
    }
    return klient.zadanie(
        "POST", f"{kontekst.home}/api/konto/platnosci/webhook", dane=ladunek, naglowki=naglowki
    )


def przyjete(odpowiedz: Any) -> bool:
    """Webhook odpowiedział 200 i zdarzenie zostało obsłużone (a nie pominięte jako obce)."""
    tresc = odpowiedz.json()
    return odpowiedz.status == 200 and tresc.get("obsluzone") is True and not tresc.get("duplikat")


def scenariusz_platnosc(kontekst: Kontekst) -> Rezultat:
    wynik = Rezultat("platnosc-plan")
    if kontekst.nazwa_etapu == "produkcja":
        wynik.stan = "POMINIĘTY"
        wynik.powod = (
            "scenariusz podpisuje zdarzenia Stripe sekretem webhooka i zakłada konto testowe; "
            "na produkcji nie wolno symulować płatności, uruchamia się go wyłącznie na przedsionku"
        )
        return wynik
    try:
        sekret = Path(kontekst.plik_sekretu_webhooka).read_text(encoding="utf-8").strip()
    except OSError as blad:
        wynik.krok(False, f"nie można odczytać sekretu webhooka przedsionka: {blad.strerror}")
        return wynik
    if not wynik.krok(sekret.startswith("whsec_"), "sekret webhooka przedsionka ma postać whsec_…"):
        return wynik

    numer = secrets.token_hex(6)
    email = f"e2e-platnosc-{numer}@test.invalid"
    haslo = secrets.token_urlsafe(24)
    klient = kontekst.nowy_klient()
    naglowki = {"x-nexus-request": "1", **kontekst.naglowki_przedsionka}
    konto = ""
    czas = int(time.time())
    subskrypcja_aktywna = False
    tokeny: dict[str, Any] = {}
    zalogowano_w_nexusie = False
    try:
        odpowiedz = klient.zadanie(
            "POST",
            f"{kontekst.home}/api/konto/rejestracja",
            json_={"email": email, "password": haslo, "name": "Test E2E płatności", "zgoda": True},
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
            f"{kontekst.home}/api/konto/platnosci/webhook",
            dane=b"{}",
            naglowki={**kontekst.naglowki_przedsionka, "stripe-signature": "t=1,v1=00"},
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
                "GET", f"{kontekst.nexus}/api/conversations", naglowki=dict(kontekst.naglowki_przedsionka)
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
) -> None:
    """Kończy symulowaną subskrypcję, zamyka sesje i usuwa konto testowe; każdy krok niezależnie."""
    konto, numer, email, haslo = dane
    naglowki = {"x-nexus-request": "1", **kontekst.naglowki_przedsionka}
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
            "customer.subscription.deleted", konto, numer, "canceled", int(time.time()) + 1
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
            f"{kontekst.home}/api/konto",
            json_={"password": haslo, "potwierdzenie": POTWIERDZENIE_USUNIECIA},
            naglowki=naglowki,
        ),
        lambda odpowiedz: odpowiedz.status == 200,
    )


# --- 7. tabela domen ---------------------------------------------------------------------------


@dataclass(frozen=True)
class WierszDomeny:
    host: str
    sciezka: str
    statusy: tuple[int, ...]
    cel: str = ""  # początek nagłówka Location, sprawdzany, gdy odpowiedź jest przekierowaniem
    naglowek: tuple[str, str] = ("", "")
    haslo_przedsionka: bool = False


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
        WierszDomeny(f"cloud.{DOMENA}", "/", (302,), f"https://cloud.{DOMENA}/login"),
        WierszDomeny(f"mail.{DOMENA}", "/", (404,)),
        WierszDomeny(f"autoconfig.{DOMENA}", "/mail/config-v1.1.xml", (200,)),
        WierszDomeny(f"mta-sts.{DOMENA}", "/.well-known/mta-sts.txt", (200,)),
    ]
    przedsionki = ("test", "test-app", "test-nexus", "test-one", "test-poczta")
    wiersze += [WierszDomeny(f"{nazwa}.{DOMENA}", "/", (401,)) for nazwa in przedsionki]
    wiersze += [
        WierszDomeny(f"{nazwa}.{DOMENA}", "/", (200,), haslo_przedsionka=True)
        for nazwa in ("test", "test-app", "test-nexus")
    ]
    wiersze += [
        WierszDomeny(
            f"test-one.{DOMENA}", "/", (302,), f"https://test.{DOMENA}/#nexus-one", haslo_przedsionka=True
        ),
        # Staging Nexus Mail: webmail etapu (stos nexus-mail@staging) za hasłem stagingu.
        WierszDomeny(f"test-poczta.{DOMENA}", "/signed-out", (200,), haslo_przedsionka=True),
    ]
    return wiersze


def scenariusz_domeny(kontekst: Kontekst) -> Rezultat:
    wynik = Rezultat("tabela-domen")
    klient = kontekst.nowy_klient()
    for wiersz in tabela_domen():
        if wiersz.haslo_przedsionka and not kontekst.naglowki_przedsionka:
            continue
        adres = f"https://{wiersz.host}{wiersz.sciezka}"
        try:
            odpowiedz = klient.zadanie(
                "GET", adres, naglowki=dict(kontekst.naglowki_przedsionka) if wiersz.haslo_przedsionka else {}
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
        z_haslem = " (z hasłem przedsionka)" if wiersz.haslo_przedsionka else ""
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
        "zaloz-konto-z-nexusa",
        scenariusz_zaloz_konto,
        "nexus. → „Załóż konto” → zaloz-konto Home z next → logowanie → powrót do aplikacji",
    ),
    Scenariusz(
        "cennik",
        scenariusz_cennik,
        "strona Nexusa i strona platformy pokazują plany i ceny netto z GET /api/konto/platnosci/cennik Home",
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
        "konto testowe → podpisane zdarzenie Stripe na webhook Home → plan Personal Premium w /api/dostep "
        "i dostęp do asystenta w Nexusie; tylko staging, na produkcji pominięty",
        oczekuje=(
            "czeka na wydanie Nexus Home z id_token tylko z tożsamością (D3) oraz Nexusa stagingu "
            "ze schematem konta zgodnym z kodem (konta_home.konto_probne NOT NULL blokuje zapis nowego "
            "konta, HTTP 500)"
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
        srodowisko=srodowisko_home(nazwa_etapu)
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
    email, haslo = wartosci.get("NEXUS_SMOKE_LOGIN", ""), wartosci.get("NEXUS_SMOKE_PASSWORD", "")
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
