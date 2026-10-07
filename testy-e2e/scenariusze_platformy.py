"""Scenariusze E2E platformy zgodne z umową planów i dostępu: jedno konto Nexus Home, wejście do aplikacji.

Moduł nie zna klasy Klient ani Wynik z e2e_platformy.py: dostaje fabrykę klienta HTTP bez przekierowań
(`zadanie(metoda, adres, naglowki=…)` → obiekt z `status`, `naglowki`, `tresc`, `json()`) i zwraca
`Rezultat`. Dzięki temu testy jednostkowe podstawiają atrapę, a e2e_platformy.py nie importuje się w kółko.

Scenariusz zależny od zmian jeszcze niewydanych ma w rejestrze powód w polu `oczekuje`. Taki scenariusz
jest w pełni napisany, ale domyślnie nie jest uruchamiany (stan OCZEKUJE z powodem); `--oczekujace` albo
E2E_OCZEKUJACE=1 uruchamia go mimo to, a po wydaniu zmiany wystarczy usunąć powód z rejestru.
"""

from __future__ import annotations

import json
import re
import subprocess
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
PLIK_KONTA_BEZ_ASYSTENTA = (
    "/danaco-projects/danaco-nexus-1.0/nexus-home/{etap}/konfiguracja/dym-konto-bez-asystenta.env"
)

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
    naglowki_bramy: Mapping[str, str]
    polecenie_node: tuple[str, ...]
    konto_bez_asystenta: tuple[str, str] | None = None

    def na_etap(self, adres: str) -> str:
        """Adres kanoniczny (produkcja) przepisany na host sprawdzanego etapu."""
        czesci = urllib.parse.urlsplit(adres)
        if self.nazwa_etapu == "produkcja" or czesci.hostname != DOMENA:
            return adres
        podstawa = urllib.parse.urlsplit(self.home)
        return urllib.parse.urlunsplit(czesci._replace(scheme=podstawa.scheme, netloc=podstawa.netloc))


# --- pomocnicze --------------------------------------------------------------------------------


def pobierz(kontekst: Kontekst, klient: Any, adres: str, *, bramka: bool = True) -> Any:
    naglowki = dict(kontekst.naglowki_bramy) if bramka else {}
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
    wynik.krok(cennik.get("waluta") == "PLN", f"waluta cennika: {cennik.get('waluta')}")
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
        brak = [
            opis
            for opis, grosze in (
                ("brutto/miesiąc", plan.get("cena_miesiac_brutto_gr")),
                ("netto/miesiąc", plan.get("cena_miesiac_gr")),
                ("brutto/rok", plan.get("cena_rok_brutto_gr")),
                ("netto/rok", plan.get("cena_rok_gr")),
            )
            if isinstance(grosze, int) and not kwota_na_stronie(tekst, grosze)
        ]
        wynik.krok(not brak, f"{etykieta}: kwoty planu „{nazwa}” jak w Home (brak: {', '.join(brak) or '-'})")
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


def linki_prawne(strona: dict[str, Any]) -> list[str]:
    return sorted(
        {
            link["href"]
            for link in strona.get("linki", [])
            if WZORZEC_LINKU_PRAWNEGO.search(link.get("href", ""))
            or WZORZEC_LINKU_PRAWNEGO.search(link.get("tekst", ""))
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
    naglowki = {"x-nexus-request": "1", **kontekst.naglowki_bramy}
    odpowiedz = klient.zadanie(
        "POST",
        f"{kontekst.home}/api/konto/logowanie",
        json_={"email": email, "password": haslo},
        naglowki=naglowki,
    )
    if not wynik.krok(
        odpowiedz.status == 200, f"logowanie kontem bez asystenta w Nexus Home — HTTP {odpowiedz.status}"
    ):
        return False
    adres = f"{kontekst.nexus}/api/auth/home/zaloguj?next=/"
    for _ in range(8):
        odpowiedz = pobierz(kontekst, klient, adres)
        cel = lokalizacja(odpowiedz)
        if odpowiedz.status not in (301, 302, 303, 307, 308) or not cel:
            break
        adres = urllib.parse.urljoin(adres, cel)
    stan = klient.zadanie("GET", f"{kontekst.nexus}/api/auth/me", naglowki=dict(kontekst.naglowki_bramy))
    return wynik.krok(
        stan.status == 200, f"konto bez asystenta wchodzi do aplikacji — /api/auth/me {stan.status}"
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
    naglowki = {"x-nexus-request": "1", **kontekst.naglowki_bramy}
    zalogowano_w_home = False
    try:
        zalogowano_w_home = przejdz_logowanie_aplikacji(kontekst, klient, wynik, email, haslo)
        if not zalogowano_w_home:
            return wynik
        odpowiedz = klient.zadanie(
            "GET", f"{kontekst.nexus}/api/conversations", naglowki=dict(kontekst.naglowki_bramy)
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
            "GET", f"{kontekst.nexus}/api/runs/{uuid.UUID(int=0)}", naglowki=dict(kontekst.naglowki_bramy)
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
    strona = pobierz(kontekst, klient, f"{kontekst.strona_nexus}/wyprobuj")
    wynik.krok(
        strona.status in (404, 410) or (300 <= strona.status < 400 and "wyprobuj" not in lokalizacja(strona)),
        f"strona Nexusa: /wyprobuj — HTTP {strona.status}",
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
    haslo_bramy: bool = False


def tabela_domen() -> list[WierszDomeny]:
    """Tabela domen z umowy planów i `platforma/caddy/README.md` (krok 5.1)."""
    wiersze = [
        WierszDomeny(DOMENA, "/", (200,)),
        WierszDomeny(f"www.{DOMENA}", "/x?y=1", (301,), f"https://{DOMENA}/x?y=1"),
        WierszDomeny(f"nexus.{DOMENA}", "/", (200,)),
        WierszDomeny(f"nexus.{DOMENA}", "/nie-ma", (404,)),
        WierszDomeny(f"app.{DOMENA}", "/portal/blog", (200,), naglowek=("x-robots-tag", "noindex")),
        WierszDomeny(f"one.{DOMENA}", "/", (302,), f"https://{DOMENA}/#nexus-one"),
        # Do uruchomienia Nexus Mail brama odsyła na sekcję produktu; po uruchomieniu odpowiada webmail.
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
        WierszDomeny(f"{nazwa}.{DOMENA}", "/", (200,), haslo_bramy=True)
        for nazwa in ("test", "test-app", "test-nexus")
    ]
    wiersze += [
        WierszDomeny(f"{nazwa}.{DOMENA}", "/", (302,), f"https://test.{DOMENA}/#nexus-", haslo_bramy=True)
        for nazwa in ("test-one", "test-poczta")
    ]
    return wiersze


def scenariusz_domeny(kontekst: Kontekst) -> Rezultat:
    wynik = Rezultat("tabela-domen")
    klient = kontekst.nowy_klient()
    for wiersz in tabela_domen():
        if wiersz.haslo_bramy and not kontekst.naglowki_bramy:
            continue
        adres = f"https://{wiersz.host}{wiersz.sciezka}"
        try:
            odpowiedz = klient.zadanie(
                "GET", adres, naglowki=dict(kontekst.naglowki_bramy) if wiersz.haslo_bramy else {}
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
        opis = f"{wiersz.host}{wiersz.sciezka}" + (" (z hasłem bramy)" if wiersz.haslo_bramy else "")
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
        oczekuje=(
            "czeka na wydanie strony Nexusa z odsyłaczem „Załóż konto” i strony Home z parametrem next"
        ),
    ),
    Scenariusz(
        "cennik",
        scenariusz_cennik,
        "strona Nexusa i strona platformy pokazują plany i kwoty z GET /api/konto/platnosci/cennik Home",
        oczekuje=(
            "czeka na wydanie katalogu planów z umowy w Home oraz cennika opartego o niego "
            "na stronie Nexusa i stronie platformy"
        ),
    ),
    Scenariusz(
        "konto-bez-asystenta",
        scenariusz_bez_asystenta,
        "konto bez planu z asystentem: w aplikacji 402 wymagany_plan_z_asystentem i odesłanie do planów Home",
        oczekuje=(
            "czeka na wydanie dostępu z usługą agent w Home i kodu 402 w aplikacji Nexus; "
            "potrzebne konto testowe na planie Nexus Free (dym-konto-bez-asystenta.env)"
        ),
    ),
    Scenariusz(
        "wyprobuj-zamkniete",
        scenariusz_wyprobuj,
        "/wyprobuj nie otwiera aplikacji bez konta i nie zakłada sesji",
        oczekuje="czeka na wydanie aplikacji Nexus bez wejścia /wyprobuj i konta próbnego",
    ),
    Scenariusz(
        "linki-prawne",
        scenariusz_linki_prawne,
        "linki prawne na stronach platformy i Nexusa oraz w aplikacji prowadzą do danaco-nexus.pl, 200",
        oczekuje="czeka na wydanie dokumentów platformy w Home i odsyłaczy do nich w Nexusie",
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
    plik = srodowisko.get("E2E_PLIK_KONTA_BEZ_ASYSTENTA") or PLIK_KONTA_BEZ_ASYSTENTA.format(etap=nazwa_etapu)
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
    email, haslo = wartosci.get("NEXUS_DYM_LOGIN", ""), wartosci.get("NEXUS_DYM_HASLO", "")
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
