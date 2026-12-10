# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/config.py
# Responsibility:   Implements config.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Konfiguracja Nexus Home ze zmiennych środowiskowych ``DANACO_NEXUS_1_HOME_*``."""

from __future__ import annotations

import os
import re
from collections.abc import Callable
from functools import lru_cache
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

from pydantic import Field, ValidationInfo, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from nexus_accounts.oidc.clients import APLIKACJE, KLIENCI, AdresyKlienta
from nexus_home.env_names import env_name_for


def _adres_klienta(adres: str) -> bool:
    """Adres powrotu klienta publicznego: HTTPS, HTTP tylko na pętli zwrotnej (także nazwy ``*.localhost``,
    RFC 6761) albo schemat własny aplikacji w odwróconej domenie (RFC 8252 §7); bez fragmentu."""
    try:
        czesci = urlsplit(adres)
    except ValueError:
        return False
    if czesci.fragment or adres != adres.strip():
        return False
    if czesci.scheme == "https":
        return bool(czesci.hostname)
    if czesci.scheme == "http":
        host = czesci.hostname or ""
        return host in ("127.0.0.1", "localhost", "::1") or host.endswith(".localhost")
    return "." in czesci.scheme and bool(czesci.netloc or czesci.path)


#: Korzeń sekretów: ``DANACO_NEXUS_1_HOME_ROOT_SECRETS``, a bez niej wspólny
#: ``DANACO_NEXUS_1_SECRETS_DIR`` (wartość zmiennej, nie jej nazwa — dosłowny napis ``$DANACO_…``
#: dawał ścieżkę względną do nieistniejącego katalogu).
KORZEN_SEKRETOW = Path(
    os.environ.get("DANACO_NEXUS_1_HOME_ROOT_SECRETS") or os.environ.get("DANACO_NEXUS_1_SECRETS_DIR") or "."
)
ETAPY_SRODOWISK = ("production", "staging")
#: Podkatalog sekretów elementu w ``KORZEN_SEKRETOW`` (nazwa katalogu na serwerze, nie nazwa wydania).
KATALOG_SEKRETOW = "nexus-home"


def _w_konfiguracji(nazwa: str) -> Callable[[dict[str, Any]], Path]:
    """Układ ``data/<etap>/home/{.,config}`` z sekretami w ``KORZEN_SEKRETOW/nexus-home/<etap>``;
    wstecz zgodnie: ``environments/<etap>/nexus-home/{data,config}`` i ``<etap>/{dane,konfiguracja}``."""

    def domyslna(pola: dict[str, Any]) -> Path:
        dane = Path(pola["data_dir"])
        if dane.parent.name in ETAPY_SRODOWISK and dane.parent.parent.name == "data":
            if nazwa.startswith("secrets/"):
                return KORZEN_SEKRETOW / KATALOG_SEKRETOW / dane.parent.name / nazwa
            return dane / "config" / nazwa
        if dane.name != "data":
            return dane.parent / "konfiguracja" / nazwa
        if nazwa.startswith("secrets/") and dane.parent.parent.name in ETAPY_SRODOWISK:
            return KORZEN_SEKRETOW / dane.parent.name / dane.parent.parent.name / nazwa
        return dane.parent / "config" / nazwa

    return domyslna


# Nazwy zmiennych środowiska: DANACO_NEXUS_1_HOME_<NAZWA>. Pole bez wpisu w ENV_SUFFIXES ma nazwę zmiennej
# równą nazwie
# pola wielkimi literami; pozostałe mają jawną angielską nazwę (spis: .env.example składnika).
ENV_SUFFIXES = {
    "adresy_aplikacji": "ADDRESSES_APP",
    "aplikacje_wejscia": "APPS_INPUTS",
    "klucze_aplikacji": "KEYS_APP",
    "konta_startowe_plik": "ACCOUNTS_STARTUP_FILE",
    "mail_sekret_plik": "MAIL_SECRET_FILE",
    "mfa_klucz_plik": "MFA_KEY_FILE",
    "mfa_wyzwanie_minuty": "MFA_CHALLENGE_MINUTES",
    "nexus_sekret_plik": "NEXUS_SECRET_FILE",
    "odzyskiwanie_minuty": "RECOVERY_MINUTES",
    "oidc_adresy_klientow": "OIDC_ADDRESSES_CLIENTS",
    "oidc_klucze_dir": "OIDC_KEYS_DIR",
    "oidc_wylogowanie_zaplecza": "OIDC_LOGOUT_BACKEND",
    "oidc_wystawca": "OIDC_ISSUER",
    "poczta_adres_dokumentow": "MAIL_ADDRESS_DOCUMENTS",
    "poczta_adres_witryny": "MAIL_ADDRESS_SITES",
    "poczta_czas_polaczenia_s": "MAIL_TIME_CONNECTIONS_S",
    "poczta_domena_kont": "MAIL_DOMAIN_ACCOUNTS",
    "poczta_firma_adres": "MAIL_COMPANY_ADDRESS",
    "poczta_firma_nazwa": "MAIL_COMPANY_NAME",
    "poczta_firma_rejestr": "MAIL_COMPANY_REGISTRY",
    "poczta_nadawca": "MAIL_SENDER",
    "poczta_odpowiedz_do": "MAIL_REPLY_DO",
    "poczta_odstep_s": "MAIL_INTERVAL_S",
    "poczta_plik": "MAIL_FILE",
    "poczta_wiadomosci_dodatkowe": "MAIL_MESSAGES_ADDITIONAL",
    "powrot_dozwolone": "RETURN_ALLOWED",
    "raport_marzy_do": "REPORT_MARGIN_DO",
    "sso_google_sekret_plik": "SSO_GOOGLE_SECRET_FILE",
    "sso_microsoft_dzierzawa": "SSO_MICROSOFT_LEASE",
    "sso_microsoft_sekret_plik": "SSO_MICROSOFT_SECRET_FILE",
    "sync_odstep_s": "SYNC_INTERVAL_S",
    "sync_sekret_plik": "SYNC_SECRET_FILE",
    "turnstile_klucz_witryny": "TURNSTILE_KEY_SITES",
    "turnstile_sekret_plik": "TURNSTILE_SECRET_FILE",
    "wylogowanie_odstep_s": "LOGOUT_INTERVAL_S",
    "zachowanie_danych_dni": "RETENTION_DATA_DAYS",
    "zdarzenia_mail_sekret_plik": "EVENTS_MAIL_SECRET_FILE",
    "zdarzenia_nexus_sekret_plik": "EVENTS_NEXUS_SECRET_FILE",
    "zdarzenia_odstep_s": "EVENTS_INTERVAL_S",
    "zdarzenia_sync_sekret_plik": "EVENTS_SYNC_SECRET_FILE",
}


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).with_name("defaults.env"),
        env_file_encoding="utf-8",
        alias_generator=env_name_for("DANACO_NEXUS_1_HOME_", ENV_SUFFIXES),
        populate_by_name=True,
        extra="ignore",
    )

    database_url: str = ""
    data_dir: Path = Path("dane/app")

    session_days: int = 14
    cookie_secure: bool = True
    cookie_domain: str = ""
    # Własna nazwa: na wspólnej domenie ciasteczka Nexusa nie mogą uchodzić za sesję Nexus Home.
    cookie_name: str = "nexus_home"
    registration_open: bool = True
    login_attempts_per_15_min: int = 8
    login_attempts_per_account_15_min: int = 10

    public_url: str = ""
    # Początki adresów aplikacji, do których wolno wrócić po logowaniu i założeniu konta (parametr
    # ``next`` z pełnym adresem), JSON: ["https://app.danaco-nexus.pl"]. Ścieżki tej witryny zawsze wolno.
    powrot_dozwolone: list[str] = Field(default_factory=list)

    @field_validator("powrot_dozwolone")
    @classmethod
    def _powrot_dozwolone(cls, wartosc: list[str]) -> list[str]:
        wynik: list[str] = []
        for adres in wartosc:
            poczatek = adres.strip().rstrip("/").lower()
            if not re.fullmatch(
                r"https://[a-z0-9.-]+(:\d+)?|http://(127\.0\.0\.1|localhost)(:\d+)?", poczatek
            ):
                raise ValueError(
                    f"DANACO_NEXUS_1_HOME_RETURN_ALLOWED: {adres!r} — początek adresu https bez ścieżki"
                )
            wynik.append(poczatek)
        return wynik

    # Ten sam wystawca i te same klucze co w Nexusie zachowują ważność wydanych tokenów.
    oidc_wystawca: str = ""
    oidc_klucze_dir: Path = Field(default_factory=_w_konfiguracji("oidc-klucze"))

    # Skróty SHA-256 (hex) kluczy, którymi serwery aplikacji pytają o dostęp kont: {"nexus": "<skrót>"}.
    klucze_aplikacji: dict[str, str] = Field(default_factory=dict)
    # Adresy aplikacji na własnych hostach (klient OIDC witryny Nexusa): {"nexus": "https://nexus.example"}.
    adresy_aplikacji: dict[str, str] = Field(default_factory=dict)

    @field_validator("adresy_aplikacji")
    @classmethod
    def _adresy_aplikacji(cls, wartosc: dict[str, str]) -> dict[str, str]:
        wynik: dict[str, str] = {}
        for aplikacja, adres in wartosc.items():
            if aplikacja not in APLIKACJE:
                raise ValueError(f"DANACO_NEXUS_1_HOME_ADDRESSES_APP: nieznana aplikacja {aplikacja!r}")
            if not re.fullmatch(r"https://[a-z0-9.-]+(:\d+)?|http://(127\.0\.0\.1|localhost)(:\d+)?", adres):
                raise ValueError(
                    f"DANACO_NEXUS_1_HOME_ADDRESSES_APP: {aplikacja!r} — adres https bez ścieżki"
                )
            wynik[aplikacja] = adres
        return wynik

    # Adresy wejścia do wydanych aplikacji: {"nexus-mail": "https://…"}. Bez wpisu aplikacja jest niedostępna.
    aplikacje_wejscia: dict[str, str] = Field(default_factory=dict)

    @field_validator("aplikacje_wejscia")
    @classmethod
    def _aplikacje_wejscia(cls, wartosc: dict[str, str]) -> dict[str, str]:
        wynik: dict[str, str] = {}
        for aplikacja, adres in wartosc.items():
            if aplikacja not in APLIKACJE:
                raise ValueError(f"DANACO_NEXUS_1_HOME_APPS_INPUTS: nieznana aplikacja {aplikacja!r}")
            czesci = urlsplit(adres)
            if czesci.scheme != "https" or not czesci.hostname or czesci.query or czesci.fragment:
                raise ValueError(
                    f"DANACO_NEXUS_1_HOME_APPS_INPUTS: {aplikacja!r} — adres https bez zapytania"
                )
            wynik[aplikacja] = adres
        return wynik

    # Serwer Sync Nexus One, któremu Home zgłasza usunięcia kont (``nexus_accounts.sync_deletion``);
    # pusty adres albo brak pliku sekretu wyłącza wysyłkę, a usunięcia czekają w kolejce.
    sync_url: str = ""
    sync_sekret_plik: Path = Field(default_factory=_w_konfiguracji("secrets/nexus-one-sync-secret"))
    sync_odstep_s: float = Field(default=60.0, gt=0)

    # Nexus Mail (płaszczyzna sterowania): Home zleca tam założenie skrzynki nowego konta
    # (``nexus_accounts.mailboxes``) i zgłasza usunięcie konta oraz koniec planu (``zdarzenia_aplikacji``).
    # Sekret to token usługowy płaszczyzny sterowania (nagłówek ``Authorization: Bearer``).
    mail_url: str = ""
    mail_sekret_plik: Path = Field(default_factory=_w_konfiguracji("secrets/nexus-mail-sekret-usluga"))
    # Domena adresów kont. Niepusta — rejestracja zakłada konto ``<nazwa>@<domena>`` ze skrzynką w Nexus Mail
    # (konto Home jest skrzynką Nexus Mail); pusta — rejestracja przyjmuje dowolny adres e-mail
    # (etap bez Nexus Mail, testy).
    poczta_domena_kont: str = ""
    # Lista kont zakładanych poleceniem ``nexus-home-cli konta-startowe`` (adres i plan, bez haseł; wzór:
    # ``deploy/konta-startowe.json.wzor``). Hasła początkowe trafiają wyłącznie do plików 0600
    # w katalogu sekretów.
    konta_startowe_plik: Path = Field(default_factory=_w_konfiguracji("konta-startowe.json"))
    # Osobne sekrety odbioru zdarzeń konta w aplikacjach (nagłówek ``X-Nexus-Sekret``, umowa ``konta``):
    # każda aplikacja ma własny plik, inny niż sekrety pozostałych tras (``zdarzenia_aplikacji``).
    zdarzenia_nexus_sekret_plik: Path = Field(default_factory=_w_konfiguracji("secrets/zdarzenia-nexus"))
    zdarzenia_sync_sekret_plik: Path = Field(default_factory=_w_konfiguracji("secrets/zdarzenia-sync"))
    zdarzenia_mail_sekret_plik: Path = Field(default_factory=_w_konfiguracji("secrets/zdarzenia-mail"))
    # Ile dni po utracie płatnego planu (brak opłaty) Home zachowuje dane konta, zanim aplikacje usuną dane
    # ponad plan bezpłatny.
    zachowanie_danych_dni: int = Field(default=30, ge=1)
    zdarzenia_odstep_s: float = Field(default=60.0, gt=0)

    # API Nexusa (pętla zwrotna) dla rodzin i organizacji w panelu (``nexus_home.family_company``).
    nexus_url: str = ""
    nexus_sekret_plik: Path = Field(default_factory=_w_konfiguracji("secrets/nexus-sekret-wewnetrzny"))

    # Wewnętrzne API Home ↔ program kont (``nexus_home.service_auth``); pusty adres: jeden proces.
    accounts_url: str = ""
    home_url: str = ""
    internal_key_file: Path = Field(default_factory=_w_konfiguracji("secrets/internal-api-key"))

    # Wiadomości systemowe kont (``nexus_accounts.mail``): plik konta SMTP w formacie pliku
    # ``poczta-systemowa.json`` Nexusa, czytany przy każdej wysyłce. Bez pliku wiadomości czekają w kolejce.
    poczta_plik: Path = Field(default_factory=_w_konfiguracji("secrets/system-mail.json"))
    # Pole From; pusty — adres konta SMTP z nazwą „Danaco Nexus”.
    poczta_nadawca: str = ""
    poczta_odpowiedz_do: str = ""
    # Witryna z obrazami wiadomości (``/brand/e-mail``) i z dokumentami (strony Nexus Home) — te same na obu
    # etapach; odsyłacze z tokenami prowadzą zawsze do ``public_url`` etapu.
    poczta_adres_witryny: str = ""
    poczta_adres_dokumentow: str = ""
    poczta_firma_nazwa: str = "Danaco Holding Group Sp. z o.o."
    poczta_firma_adres: str = ""
    poczta_firma_rejestr: str = ""
    poczta_odstep_s: float = Field(default=15.0, gt=0)
    poczta_czas_polaczenia_s: float = Field(default=20.0, gt=0)
    # Wiadomości „plan wznowiony” i „nowe logowanie” wychodzą domyślnie; przełącznik
    # zostaje dla etapów testowych. Włączony zapisuje też odciski urządzeń kont (``poczta.nowe_logowanie``).
    poczta_wiadomosci_dodatkowe: bool = True
    # Drugi składnik logowania (``nexus_accounts.two_factor``). Klucz szyfrujący sekrety TOTP (32 bajty,
    # base64url) tworzy ``nexus-home-cli mfa-klucz utworz``; bez pliku aplikacja uwierzytelniająca nie działa.
    mfa_klucz_plik: Path = Field(default_factory=_w_konfiguracji("secrets/mfa-klucz"))
    # Ważność kroku drugiego składnika po haśle i wyzwania klucza dostępu (minuty).
    mfa_wyzwanie_minuty: int = Field(default=5, ge=1, le=30)
    # Klucze dostępu (WebAuthn): identyfikator strony (domena) i dozwolone początki adresów.
    # Puste — z ``public_url``.
    webauthn_rp_id: str = ""
    webauthn_origins: list[str] = Field(default_factory=list)
    # Captcha Cloudflare Turnstile przy zakładaniu konta. Pusty klucz witryny wyłącza kontrolę.
    turnstile_klucz_witryny: str = ""
    turnstile_sekret_plik: Path = Field(default_factory=_w_konfiguracji("secrets/turnstile-sekret"))
    # Odbiorca cotygodniowego raportu marży (``nexus-home-cli marza --wyslij``).
    raport_marzy_do: str = ""
    # Konta administratorów platformy (adresy e-mail oddzielone przecinkami): tylko one widzą panel
    # administracji ``/administration`` z zestawieniem lejka. Pusta lista wyłącza panel.
    administratorzy: str = ""
    # Ważność odsyłacza odzyskiwania hasła (minuty).
    odzyskiwanie_minuty: int = Field(default=60, ge=5, le=24 * 60)

    @property
    def adresy_administratorow(self) -> frozenset[str]:
        """Adresy kont administratorów małymi literami."""
        return frozenset(adres.strip().lower() for adres in self.administratorzy.split(",") if adres.strip())

    @field_validator("poczta_adres_witryny", "poczta_adres_dokumentow")
    @classmethod
    def _adres_witryny(cls, wartosc: str) -> str:
        adres = wartosc.strip().rstrip("/")
        if not re.fullmatch(r"https://[a-z0-9.-]+(:\d+)?|http://(127\.0\.0\.1|localhost)(:\d+)?", adres):
            raise ValueError(f"DANACO_NEXUS_1_HOME_MAIL_ADDRESS_*: {wartosc!r} — adres https bez ścieżki")
        return adres

    @field_validator("klucze_aplikacji")
    @classmethod
    def _klucze_aplikacji(cls, wartosc: dict[str, str]) -> dict[str, str]:
        for aplikacja, skrot in wartosc.items():
            if aplikacja not in APLIKACJE:
                raise ValueError(f"DANACO_NEXUS_1_HOME_KEYS_APP: nieznana aplikacja {aplikacja!r}")
            if not re.fullmatch(r"[0-9a-f]{64}", skrot):
                raise ValueError(f"DANACO_NEXUS_1_HOME_KEYS_APP: skrót {aplikacja!r} to nie SHA-256 hex")
        return wartosc

    # Adresy klientów bez ścieżki powrotu w wykazie (Nexus Mail), JSON:
    # {"nexus-mail-web": {"powrot": ["https://…/auth/callback"], "wylogowanie": ["https://…/"]}}.
    oidc_adresy_klientow: dict[str, AdresyKlienta] = Field(default_factory=dict)

    @field_validator("oidc_adresy_klientow")
    @classmethod
    def _adresy_klientow(cls, wartosc: dict[str, AdresyKlienta]) -> dict[str, AdresyKlienta]:
        for klient_id, adresy in wartosc.items():
            klient = KLIENCI.get(klient_id)
            if klient is None or klient.sciezka_powrotu is not None:
                raise ValueError(
                    f"DANACO_NEXUS_1_HOME_OIDC_ADDRESSES_CLIENTS: {klient_id!r} nie przyjmuje adresów"
                )
            if not adresy.powrot:
                raise ValueError(
                    f"DANACO_NEXUS_1_HOME_OIDC_ADDRESSES_CLIENTS: {klient_id!r} bez adresu powrotu"
                )
            for adres in (*adresy.powrot, *adresy.wylogowanie):
                if not _adres_klienta(adres):
                    raise ValueError(
                        f"DANACO_NEXUS_1_HOME_OIDC_ADDRESSES_CLIENTS: niedozwolony adres {adres!r}"
                    )
        return wartosc

    # Adresy wylogowania zaplecza klientów (``backchannel_logout_uri``): {"nexus-mail-web": "https://…"}.
    # Klient bez wpisu nie dostaje wywołań; wpis ma jego identyfikator z wykazu ``KLIENCI``.
    oidc_wylogowanie_zaplecza: dict[str, str] = Field(default_factory=dict)
    wylogowanie_odstep_s: float = Field(default=15.0, gt=0)

    @field_validator("oidc_wylogowanie_zaplecza")
    @classmethod
    def _wylogowanie_zaplecza(cls, wartosc: dict[str, str]) -> dict[str, str]:
        for klient_id, adres in wartosc.items():
            if klient_id not in KLIENCI:
                raise ValueError(f"DANACO_NEXUS_1_HOME_OIDC_LOGOUT_BACKEND: nieznany klient {klient_id!r}")
            if urlsplit(adres).scheme not in ("http", "https") or not _adres_klienta(adres):
                raise ValueError(f"DANACO_NEXUS_1_HOME_OIDC_LOGOUT_BACKEND: niedozwolony adres {adres!r}")
        return wartosc

    # Logowanie zewnętrzne (``nexus_accounts.sso``): identyfikator aplikacji OAuth i plik z jej sekretem.
    # Dostawca bez identyfikatora albo sekretu jest wyłączony.
    sso_google_client_id: str = ""
    sso_google_sekret_plik: Path = Field(default_factory=_w_konfiguracji("secrets/sso-google-sekret"))
    sso_microsoft_client_id: str = ""
    sso_microsoft_sekret_plik: Path = Field(default_factory=_w_konfiguracji("secrets/sso-microsoft-sekret"))
    # ``common`` (konta osobiste i firmowe), ``organizations``, ``consumers`` albo identyfikator dzierżawy.
    sso_microsoft_dzierzawa: str = "common"

    @field_validator("sso_microsoft_dzierzawa")
    @classmethod
    def _dzierzawa(cls, wartosc: str) -> str:
        if not re.fullmatch(r"common|organizations|consumers|[0-9a-f]{8}-[0-9a-f-]{27}", wartosc):
            raise ValueError(f"DANACO_NEXUS_1_HOME_SSO_MICROSOFT_LEASE: niedozwolona wartość {wartosc!r}")
        return wartosc

    @property
    def katalog_sekretow(self) -> Path:
        """Katalog sekretów etapu: ten, w którym leży klucz usługi Nexus Mail (``mail_sekret_plik``)."""
        return self.mail_sekret_plik.parent

    @field_validator("poczta_domena_kont")
    @classmethod
    def _domena_kont(cls, wartosc: str) -> str:
        domena = wartosc.strip().lower().lstrip("@")
        if domena and not re.fullmatch(r"[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9-]+)+", domena):
            raise ValueError(f"DANACO_NEXUS_1_HOME_MAIL_DOMAIN_ACCOUNTS: niedozwolona domena {wartosc!r}")
        return domena

    @field_validator("sync_url", "nexus_url", "mail_url", "accounts_url", "home_url")
    @classmethod
    def _adres_uslugi(cls, wartosc: str, informacje: ValidationInfo) -> str:
        adres = wartosc.strip().rstrip("/")
        if adres:
            czesci = urlsplit(adres)
            if czesci.scheme not in ("http", "https") or not czesci.hostname or czesci.query:
                raise ValueError(
                    f"DANACO_NEXUS_1_HOME_{informacje.field_name.upper()}: niedozwolony adres {adres!r}"
                )
        return adres

    @field_validator("cookie_name")
    @classmethod
    def _nazwa_ciasteczka(cls, wartosc: str) -> str:
        nazwa = wartosc.strip() or "nexus_home"
        if not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", nazwa):
            raise ValueError(f"DANACO_NEXUS_1_HOME_COOKIE_NAME: niedozwolona nazwa ciasteczka {nazwa!r}")
        return nazwa


@lru_cache
def get_settings() -> Settings:
    return Settings()


# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
