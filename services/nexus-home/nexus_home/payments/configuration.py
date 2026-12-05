# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/payments/configuration.py
# Responsibility:   Implements configuration.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Konfiguracja sprzedaży: klucze Stripe i klucze wyszukiwania cen planów.

Sekrety pochodzą ze zmiennych ``DANACO_NEXUS_1_HOME_PAYMENTS_*`` albo z plików 600 wskazanych zmiennymi
``*_PLIK`` (plik ma pierwszeństwo). Kwoty planów stoją w katalogu (``plans.py``); cenę w Stripe
wskazuje klucz wyszukiwania jak w Nexus 2.0 (``KLUCZE_CEN``), który ``DANACO_NEXUS_1_HOME_PAYMENTS_PRICES``
może zastąpić zapisem „premium:miesiac=nexus_premium_month;…”.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from nexus_home.env_names import env_name_for

logger = logging.getLogger(__name__)

OKRESY = ("miesiac", "rok")
#: Wycofane pakiety kredytów: stary wpis w środowisku nie może wystawić ceny.
RODZAJ_WYCOFANYCH_PAKIETOW = "pakiet"
API_URL = "https://api.stripe.com/v1"
#: Ekran planów konta na stronie Nexus Home: powrót z kasy i portalu Stripe.
EKRAN_PLANOW = "/account/plans"
#: Klucze wyszukiwania cen Stripe planów płatnych. Ceny są brutto (Stripe Tax wyłączony,
#: do Stripe idzie kwota z VAT), więc mają własny przyrostek ``_brutto`` i nie kolidują z cenami netto
#: Nexus 2.0 na wspólnym koncie Stripe (``nexus_<plan>_month``, ``nexus_<plan>_year``).
KLUCZE_CEN: dict[str, str] = {
    f"{plan}:{okres}": f"nexus_{plan}_{'month' if okres == 'miesiac' else 'year'}_brutto"
    for plan in ("standard", "premium", "professional", "ultra")
    for okres in OKRESY
}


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
    """Rozbiera zapis ``plan:okres=wartosc;…``; pozycje z nieznanym okresem i pakiety pomija."""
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
                "się kwotami z cennika. Usuń ją z DANACO_NEXUS_1_HOME_PAYMENTS_PRICES.",
                klucz,
            )
            continue
        if druga_czesc not in OKRESY:
            logger.warning("Pominięto pozycję cennika %r: nieznany okres rozliczeniowy.", klucz)
            continue
        wynik[f"{rodzaj}:{druga_czesc}"] = wartosc
    return wynik


# Nazwy zmiennych środowiska: DANACO_NEXUS_1_HOME_PAYMENTS_<NAZWA>. Pole bez wpisu w ENV_SUFFIXES ma nazwę
# zmiennej równą nazwie
# pola wielkimi literami; pozostałe mają jawną angielską nazwę (spis: .env.example składnika).
ENV_SUFFIXES = {
    "adres_powrotu": "ADDRESS_RETURN",
    "ceny": "PRICES",
    "stawka_vat": "RATE_VAT",
    "stripe_klucz": "STRIPE_KEY",
    "stripe_klucz_plik": "STRIPE_KEY_FILE",
    "waluta": "CURRENCY",
    "webhook_sekret": "WEBHOOK_SECRET",
    "webhook_sekret_plik": "WEBHOOK_SECRET_FILE",
    "wersja_api": "VERSION_API",
}


class UstawieniaPlatnosci(BaseSettings):
    """Ustawienia modułu płatności (zmienne ``DANACO_NEXUS_1_HOME_PAYMENTS_*``)."""

    model_config = SettingsConfigDict(
        alias_generator=env_name_for("DANACO_NEXUS_1_HOME_PAYMENTS_", ENV_SUFFIXES),
        populate_by_name=True,
        extra="ignore",
    )

    stripe_klucz: str = ""
    stripe_klucz_plik: Path | None = None
    webhook_sekret: str = ""
    webhook_sekret_plik: Path | None = None
    ceny: str = ""
    waluta: str = "pln"
    # Stawka VAT w procentach doliczana do cen netto z katalogu; Stripe niczego nie nalicza.
    stawka_vat: int = Field(default=23, ge=0, le=100)
    api_url: str = API_URL
    wersja_api: str = ""
    timeout_s: int = 20
    adres_powrotu: str = ""

    @field_validator("stripe_klucz_plik", "webhook_sekret_plik", mode="before")
    @classmethod
    def _pusta_sciezka_to_brak(cls, wartosc: object) -> object:
        """Pusta zmienna znaczy „nie ma pliku”: tak plik etapu wyłącza sprzedaż ustawioną w `.env`."""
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
        """Mapa ``plan:okres`` → klucz wyszukiwania ceny Stripe (domyślne klucze z nadpisaniami)."""
        return KLUCZE_CEN | _mapa(self.ceny)

    def klucz_ceny(self, plan: str, okres: str) -> str:
        """Klucz wyszukiwania ceny Stripe dla planu i okresu (pusty, gdy plan nie ma ceny w Stripe)."""
        return self.cennik.get(f"{plan}:{okres}", "")

    def plan_dla_klucza(self, klucz: str) -> tuple[str, str] | None:
        """Odwrotność cennika: plan i okres dla klucza wyszukiwania ceny Stripe."""
        for pozycja, wartosc in self.cennik.items():
            if wartosc == klucz:
                plan, okres = pozycja.split(":", 1)
                return plan, okres
        return None

    @property
    def skonfigurowane(self) -> bool:
        """Czy można w ogóle rozmawiać ze Stripe (jest klucz tajny)."""
        return bool(self.klucz)

    @property
    def tryb_probny(self) -> bool:
        """Czy sprzedaż chodzi na kluczu testowym Stripe (bez prawdziwych pieniędzy)."""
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


# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
