"""Konfiguracja Nexus Home ze zmiennych środowiskowych ``NEXUS_HOME_*``."""

from __future__ import annotations

import re
from collections.abc import Callable
from functools import lru_cache
from pathlib import Path
from typing import Any

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from nexus_home.oidc.klienci import APLIKACJE


def _w_konfiguracji(nazwa: str) -> Callable[[dict[str, Any]], Path]:
    return lambda pola: Path(pola["data_dir"]).parent / "konfiguracja" / nazwa


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="NEXUS_HOME_", extra="ignore")

    database_url: str = "postgresql+asyncpg://nexus_home@127.0.0.1:5433/nexus_home"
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
    # Ten sam wystawca i te same klucze co w Nexusie zachowują ważność wydanych tokenów.
    oidc_wystawca: str = ""
    oidc_klucze_dir: Path = Field(default_factory=_w_konfiguracji("oidc-klucze"))

    # Skróty SHA-256 (hex) kluczy, którymi serwery aplikacji pytają o dostęp kont: {"nexus": "<skrót>"}.
    klucze_aplikacji: dict[str, str] = Field(default_factory=dict)

    @field_validator("klucze_aplikacji")
    @classmethod
    def _klucze_aplikacji(cls, wartosc: dict[str, str]) -> dict[str, str]:
        for aplikacja, skrot in wartosc.items():
            if aplikacja not in APLIKACJE:
                raise ValueError(f"NEXUS_HOME_KLUCZE_APLIKACJI: nieznana aplikacja {aplikacja!r}")
            if not re.fullmatch(r"[0-9a-f]{64}", skrot):
                raise ValueError(f"NEXUS_HOME_KLUCZE_APLIKACJI: skrót {aplikacja!r} to nie SHA-256 hex")
        return wartosc

    @field_validator("cookie_name")
    @classmethod
    def _nazwa_ciasteczka(cls, wartosc: str) -> str:
        nazwa = wartosc.strip() or "nexus_home"
        if not re.fullmatch(r"[A-Za-z0-9_-]{1,64}", nazwa):
            raise ValueError(f"NEXUS_HOME_COOKIE_NAME: niedozwolona nazwa ciasteczka {nazwa!r}")
        return nazwa


@lru_cache
def get_settings() -> Settings:
    return Settings()
