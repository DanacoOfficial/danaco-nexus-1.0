"""Ustawienia modułu skrzynek (zmienne ``NEXUS_SKRZYNKI_*``).

Moduł działa dopiero wtedy, gdy zna adres API zarządzania Stalwarta i klucz API. Bez nich
(instalacja bez serwera poczty, rozwój, testy) trasy mówią, że skrzynek nie ma, a dobowe
uzgodnienie nic nie robi — aplikacja działa wtedy tak, jakby modułu nie było.

Zakładanie skrzynek otwiera osobno ``NEXUS_SKRZYNKI_KONTA``: pusta wartość zamyka je dla
wszystkich, wykaz adresów kont albo ich identyfikatorów otwiera je tylko tym kontom (konta
testowe przed bramką G5), a ``*`` — każdemu kontu z opłaconym planem. Klucz API leży w pliku
o prawach 600 (``NEXUS_SKRZYNKI_STALWART_KLUCZ_PLIK``); plik ma pierwszeństwo przed zmienną.
"""

from __future__ import annotations

import logging
import uuid
from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

logger = logging.getLogger(__name__)

#: Wartość ``NEXUS_SKRZYNKI_KONTA`` otwierająca zakładanie skrzynek wszystkim kontom.
WSZYSTKIE_KONTA = "*"


class UstawieniaSkrzynek(BaseSettings):
    """Ustawienia modułu skrzynek (zmienne ``NEXUS_SKRZYNKI_*``)."""

    model_config = SettingsConfigDict(env_prefix="NEXUS_SKRZYNKI_", extra="ignore")

    # API zarządzania Stalwarta (JMAP po HTTP); nasłuch wyłącznie na pętli zwrotnej.
    stalwart_url: str = ""
    stalwart_klucz: str = ""
    stalwart_klucz_plik: Path | None = None
    timeout_s: int = 20
    domena: str = "nexus.mail.pl"
    # Serwer, z którym łączy się moduł Poczta i programy pocztowe użytkownika. Nazwa z
    # certyfikatu, nie 127.0.0.1: ``nexus.mail`` sprawdza nazwę w certyfikacie.
    serwer_poczty: str = "mail.danaco-nexus.pl"
    imap_port: int = 993
    smtp_port: int = 465
    # Kto może zakładać skrzynki: puste = nikt, wykaz adresów albo identyfikatorów kont, „*” = wszyscy.
    konta: str = ""
    # Dni w stanie wstrzymanym przed eksportem i skasowaniem oraz zapas na nieudany eksport.
    karencja_dni: int = 30
    zapas_eksportu_dni: int = 7
    # Lista wyszukiwania Stalwarta z adresami skrzynek młodszymi niż ``nowe_godzin``
    # (osobny, niższy próg wysyłki — Załącznik C planu przeprowadzki).
    lista_nowych: str = "nowe-skrzynki"
    nowe_godzin: int = 72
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

    def otwarte_dla(self, owner: uuid.UUID, email: str = "") -> bool:
        """Czy konto może zakładać skrzynki (bramka otwarcia usługi, niezależna od planu)."""
        wpisy = {wpis.strip().lower() for wpis in self.konta.split(",") if wpis.strip()}
        if WSZYSTKIE_KONTA in wpisy:
            return True
        return str(owner).lower() in wpisy or (bool(email) and email.strip().lower() in wpisy)


@lru_cache
def ustawienia_skrzynek() -> UstawieniaSkrzynek:
    """Ustawienia modułu odczytane ze środowiska (jednokrotnie)."""
    return UstawieniaSkrzynek()
