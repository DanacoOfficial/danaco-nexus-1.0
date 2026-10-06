"""Konfiguracja sprzedaży: klucze Stripe, identyfikatory cen i kwoty planów.

Wszystkie sekrety pochodzą ze zmiennych środowiskowych ``NEXUS_HOME_PLATNOSCI_*`` albo
z plików wskazanych tymi zmiennymi. W repozytorium nie ma żadnego klucza, sekretu
webhooka ani identyfikatora ceny – cennik wiąże kod planu z ceną Stripe dopiero
w środowisku uruchomieniowym.

Zapis zmiennych zbiorczych: ``CENY`` to „pro:miesiac=price_…;pro:rok=price_…”, a ``KWOTY``
to kwoty brutto w groszach, np. „pro:miesiac=4900;pro:rok=49000”. Cena miejsca planu z opłatą
za użytkownika (Grupa) idzie w ``CENY`` pod kluczem „miejsca:<okres>”. Klucz „pakiet:<kod>”
jest pomijany z ostrzeżeniem w dzienniku — pakietów kredytów nie ma w sprzedaży.
Klucz tajny konta
(``sk_…``) i sekret podpisu webhooka (``whsec_…``) podaje się wprost albo w pliku
o uprawnieniach 600, wskazanym zmienną ``*_PLIK``; plik ma pierwszeństwo. Pusta
``WERSJA_API`` oznacza wersję API przypisaną do konta Stripe, a ``ADRES_POWROTU``
zastępuje ``NEXUS_HOME_PUBLIC_URL`` w adresach, na które Stripe odsyła po zakupie.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

logger = logging.getLogger(__name__)

OKRESY = ("miesiac", "rok")
#: Pierwszy człon klucza cennika dla ceny miejsca (użytkownika) w planie Grupa. Nie jest planem,
#: więc ``plan_dla_ceny`` go pomija.
RODZAJ_MIEJSC = "miejsca"
#: Pierwszy człon klucza wycofanych pakietów kredytów. Parser cennika pomija takie
#: pozycje z ostrzeżeniem, więc stary wpis w środowisku nie wystawi już żadnej ceny.
RODZAJ_WYCOFANYCH_PAKIETOW = "pakiet"
API_URL = "https://api.stripe.com/v1"
#: Ekran planów konta na stronie Nexus Home: powrót z kasy i portalu Stripe, przyjęcie zaproszenia do grupy.
EKRAN_PLANOW = "/konto/plany"


def _wczytaj_sekret(wartosc: str, plik: Path | None) -> str:
    """Sekret z zmiennej środowiskowej albo z pliku (plik ma pierwszeństwo)."""
    if plik is not None:
        try:
            return plik.read_text(encoding="utf-8").strip()
        except OSError as blad:
            logger.warning("Nie można odczytać sekretu płatności z pliku %s: %s", plik, blad)
            return ""
    return wartosc.strip()


def _mapa(zapis: str) -> dict[str, str]:
    """Rozbiera zapis ``plan:okres=wartosc;miejsca:okres=wartosc`` na słownik.

    Pierwszy człon klucza to kod planu albo ``miejsca`` (cena miejsca w planie Grupa), drugi —
    okres rozliczeniowy z ``OKRESY``. Pozycja z innym okresem i klucz wycofanych pakietów
    kredytów (``pakiet:<kod>``) są pomijane z ostrzeżeniem w dzienniku.
    """
    wynik: dict[str, str] = {}
    for pozycja in zapis.replace("\n", ";").split(";"):
        pozycja = pozycja.strip()
        if not pozycja or "=" not in pozycja:
            continue
        klucz, wartosc = pozycja.split("=", 1)
        klucz, wartosc = klucz.strip().lower(), wartosc.strip()
        if ":" not in klucz or not wartosc:
            continue
        rodzaj, druga_czesc = klucz.split(":", 1)
        if rodzaj == RODZAJ_WYCOFANYCH_PAKIETOW:
            logger.warning(
                "Pominięto pozycję cennika %r: pakiety kredytów wycofane 28.09.2026, dostęp przedłuża "
                "się kwotami z cennika. Usuń ją z NEXUS_HOME_PLATNOSCI_CENY i NEXUS_HOME_PLATNOSCI_KWOTY.",
                klucz,
            )
            continue
        if druga_czesc not in OKRESY:
            logger.warning("Pominięto pozycję cennika %r: nieznany okres rozliczeniowy.", klucz)
            continue
        wynik[f"{rodzaj}:{druga_czesc}"] = wartosc
    return wynik


class UstawieniaPlatnosci(BaseSettings):
    """Ustawienia modułu płatności (zmienne ``NEXUS_HOME_PLATNOSCI_*``)."""

    model_config = SettingsConfigDict(env_prefix="NEXUS_HOME_PLATNOSCI_", extra="ignore")

    stripe_klucz: str = ""
    stripe_klucz_plik: Path | None = None
    webhook_sekret: str = ""
    webhook_sekret_plik: Path | None = None
    ceny: str = ""
    kwoty: str = ""
    waluta: str = "pln"
    api_url: str = API_URL
    wersja_api: str = ""
    timeout_s: int = 20
    adres_powrotu: str = ""
    # Zmiana planu na Grupę i z Grupy w aplikacji, z proporcjonalnym rozliczeniem (S52). Domyślnie
    # wyłączona — sposób rozliczenia zmiany czeka na decyzję właściciela, a do tego czasu kasa
    # odpowiada na takie przejście jak dotąd (409 z prośbą o kontakt).
    zmiana_grupy: bool = False
    # Okres próbny z kartą (S26). ``probny_uzupelnienie``: faktura otwierająca okres próbny uzupełnia
    # saldo do zakresu próbnego (saldo := max(saldo, zakres)), raz na konto — także po wykorzystanym
    # starcie konta; ``probny_zakres_kredyty`` 0 = zakres z katalogu planów (``probny_kredyty``).
    # ``probny_jeden_raz``: kasa bez okresu próbnego, gdy konto albo klient Stripe miał już subskrypcję.
    probny_uzupelnienie: bool = False
    probny_zakres_kredyty: int = 0
    probny_jeden_raz: bool = False

    @field_validator("stripe_klucz_plik", "webhook_sekret_plik", mode="before")
    @classmethod
    def _pusta_sciezka_to_brak(cls, wartosc: object) -> object:
        """Pusta zmienna znaczy „nie ma pliku”, a nie „plik o pustej nazwie”.

        Tak wyłącza się sprzedaż w środowisku próbnym: `NEXUS_HOME_PLATNOSCI_STRIPE_KLUCZ_PLIK=`
        w pliku etapu ma przykryć wartość z `.env`. Bez tego powstawała ścieżka `Path("")`,
        odczyt kończył się błędem i ostrzeżeniem w dzienniku przy każdym pytaniu o cennik.
        """
        return None if wartosc in ("", None) else wartosc

    @property
    def klucz(self) -> str:
        """Klucz tajny Stripe (pusty = sprzedaż nieskonfigurowana)."""
        return _wczytaj_sekret(self.stripe_klucz, self.stripe_klucz_plik)

    @property
    def sekret_webhooka(self) -> str:
        """Sekret podpisu webhooka (pusty = webhook odrzuca wszystkie żądania)."""
        return _wczytaj_sekret(self.webhook_sekret, self.webhook_sekret_plik)

    @property
    def cennik(self) -> dict[str, str]:
        """Mapa ``plan:okres`` (i ``miejsca:okres``) → identyfikator ceny Stripe."""
        return _mapa(self.ceny)

    @property
    def kwoty_groszy(self) -> dict[str, int]:
        """Mapa ``plan:okres`` → kwota w groszach (wartości niepoprawne pomijane)."""
        wynik: dict[str, int] = {}
        for klucz, wartosc in _mapa(self.kwoty).items():
            if wartosc.isdigit():
                wynik[klucz] = int(wartosc)
            else:
                logger.warning("Pominięto kwotę %r dla %r: oczekiwano liczby groszy.", wartosc, klucz)
        return wynik

    def cena_stripe(self, plan: str, okres: str) -> str:
        """Identyfikator ceny Stripe dla planu i okresu (pusty, gdy nie skonfigurowano)."""
        return self.cennik.get(f"{plan}:{okres}", "")

    def cena_miejsca(self, okres: str) -> str:
        """Identyfikator ceny Stripe za jedno miejsce (użytkownika) w planie Grupa."""
        return self.cennik.get(f"{RODZAJ_MIEJSC}:{okres}", "")

    def ceny_miejsc(self) -> set[str]:
        """Identyfikatory cen miejsc we wszystkich okresach — rozpoznanie pozycji subskrypcji."""
        return {cena for klucz, cena in self.cennik.items() if klucz.startswith(f"{RODZAJ_MIEJSC}:")}

    def plan_dla_ceny(self, cena: str) -> tuple[str, str] | None:
        """Odwrotność cennika: plan i okres dla identyfikatora ceny Stripe.

        Pozycje miejsc są pomijane: cena miejsca w planie Grupa nie jest ceną planu, więc nie
        może przestawić konta na plan o nazwie „miejsca”.
        """
        for klucz, wartosc in self.cennik.items():
            if wartosc != cena:
                continue
            plan, okres = klucz.split(":", 1)
            if plan == RODZAJ_MIEJSC:
                continue
            return plan, okres
        return None

    @property
    def skonfigurowane(self) -> bool:
        """Czy można w ogóle rozmawiać ze Stripe (jest klucz tajny)."""
        return bool(self.klucz)

    @property
    def tryb_probny(self) -> bool:
        """Czy sprzedaż chodzi na kluczu **testowym** Stripe.

        Klucz testowy (``sk_test_…``) nie przyjmuje prawdziwych pieniędzy: obsługuje karty
        próbne i służy do sprawdzenia przebiegu zakupu.
        """
        return self.klucz.startswith(("sk_test_", "rk_test_"))


@dataclass(frozen=True)
class AdresyPowrotu:
    """Adresy, na które Stripe odsyła użytkownika po zakupie i z portalu."""

    sukces: str
    anulowanie: str
    portal: str


def adresy_powrotu(ustawienia: UstawieniaPlatnosci, adres_publiczny: str) -> AdresyPowrotu:
    """Buduje adresy powrotu z adresu publicznego Nexus Home (albo z ustawień modułu)."""
    baza = (ustawienia.adres_powrotu or adres_publiczny or "").rstrip("/")
    ekran = f"{baza}{EKRAN_PLANOW}"
    return AdresyPowrotu(
        sukces=f"{ekran}?zakup=udany&sesja={{CHECKOUT_SESSION_ID}}",
        anulowanie=f"{ekran}?zakup=anulowany",
        portal=f"{ekran}?powrot=rozliczenia",
    )


@lru_cache
def ustawienia_platnosci() -> UstawieniaPlatnosci:
    """Ustawienia modułu odczytane ze środowiska (jednokrotnie)."""
    return UstawieniaPlatnosci()
