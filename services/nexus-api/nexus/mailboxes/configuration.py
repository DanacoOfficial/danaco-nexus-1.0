# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/mailboxes/configuration.py
# Responsibility:   Implements configuration.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Ustawienia modułu skrzynek (zmienne ``DANACO_NEXUS_1_MAILBOXES_*``).

Moduł działa dopiero wtedy, gdy zna adres API zarządzania Stalwarta i klucz API. Bez nich
(instalacja bez serwera poczty, rozwój, testy) trasy mówią, że skrzynek nie ma, a dobowe
uzgodnienie nic nie robi — aplikacja działa wtedy tak, jakby modułu nie było.

Nexus nie zakłada skrzynek: skrzynkę ma konto od rejestracji w Nexus Home. Moduł
obsługuje skrzynki założone wcześniej. Klucz API leży w pliku o prawach 600
(``DANACO_NEXUS_1_MAILBOXES_STALWART_KEY_FILE``); plik ma pierwszeństwo przed zmienną.
"""

from __future__ import annotations

import logging
from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from nexus.env_names import env_name_for

logger = logging.getLogger(__name__)

# Nazwy zmiennych środowiska: DANACO_NEXUS_1_MAILBOXES_<NAZWA>. Pole bez wpisu w ENV_SUFFIXES ma nazwę
# zmiennej równą nazwie
# pola wielkimi literami; pozostałe mają jawną angielską nazwę (spis: .env.example składnika).
ENV_SUFFIXES = {
    "domena": "DOMAIN",
    "hasla_aplikacji": "PASSWORDS_APP",
    "lista_nowych": "LIST_NEW",
    "serwer_poczty": "SERVER_MAIL",
    "stalwart_klucz": "STALWART_KEY",
    "stalwart_klucz_plik": "STALWART_KEY_FILE",
    "uzgodnienie_co_godzin": "AGREEMENT_CO_HOURS",
}


class UstawieniaSkrzynek(BaseSettings):
    """Ustawienia modułu skrzynek (zmienne ``DANACO_NEXUS_1_MAILBOXES_*``)."""

    model_config = SettingsConfigDict(
        env_file=Path(__file__).with_name("defaults.env"),
        env_file_encoding="utf-8",
        alias_generator=env_name_for("DANACO_NEXUS_1_MAILBOXES_", ENV_SUFFIXES),
        populate_by_name=True,
        extra="ignore",
    )

    # API zarządzania Stalwarta (JMAP po HTTP); nasłuch wyłącznie na pętli zwrotnej.
    stalwart_url: str = ""
    stalwart_klucz: str = ""
    stalwart_klucz_plik: Path | None = None
    timeout_s: int = 20
    domena: str = ""
    # Serwer, z którym łączy się moduł Poczta i programy pocztowe użytkownika. Nazwa z
    # certyfikatu, nie 127.0.0.1: ``nexus.mail`` sprawdza nazwę w certyfikacie.
    serwer_poczty: str = ""
    imap_port: int = 993
    smtp_port: int = 465
    # Dawna lista wyszukiwania Stalwarta ze skrzynkami młodszymi niż 72 godziny (niższy próg wysyłki). Progi
    # zależne od stażu konta zniesiono; uzgodnienie tylko zdejmuje z tej listy
    # adresy.
    lista_nowych: str = "nowe-skrzynki"
    hasla_aplikacji: int = 5
    uzgodnienie_co_godzin: int = 24

    @field_validator("stalwart_klucz_plik", mode="before")
    @classmethod
    def _pusta_sciezka_to_brak(cls, wartosc: object) -> object:
        """Pusta zmienna znaczy „nie ma pliku”, a nie „plik o pustej nazwie”."""
        return None if wartosc in ("", None) else wartosc

    @property
    def klucz(self) -> str:
        """Klucz API zarządzania (pusty = moduł wyłączony)."""
        if self.stalwart_klucz_plik is not None:
            try:
                return self.stalwart_klucz_plik.read_text(encoding="utf-8").strip()
            except OSError as blad:
                logger.warning(
                    "Nie można odczytać klucza API serwera poczty z %s: %s", self.stalwart_klucz_plik, blad
                )
                return ""
        return self.stalwart_klucz.strip()

    @property
    def wlaczone(self) -> bool:
        """Czy moduł może rozmawiać z serwerem poczty (jest adres API i klucz)."""
        return bool(self.stalwart_url.strip()) and bool(self.klucz)


@lru_cache
def ustawienia_skrzynek() -> UstawieniaSkrzynek:
    """Ustawienia modułu odczytane ze środowiska (jednokrotnie)."""
    return UstawieniaSkrzynek()


# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
