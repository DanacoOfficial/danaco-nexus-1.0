# Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
"""Konfiguracja programu kont ze zmiennych ``NEXUS_ACCOUNTS_*`` (P1 krok 4e).

Pola są te same co w ``nexus_home.config.Settings`` (logowanie, OIDC, poczta, drugi składnik, SSO);
zmienia się przedrostek zmiennych i baza: program kont ma własną bazę ``nexus_accounts``. Układ katalogów
etapu ``environments/<etap>/nexus-accounts/{data,config}``, sekrety w
``<korzeń sekretów>/nexus-accounts/<etap>/secrets``.
"""

from __future__ import annotations

from functools import lru_cache

from pydantic_settings import SettingsConfigDict

from nexus_home.config import Settings


class AccountsSettings(Settings):
    model_config = SettingsConfigDict(env_prefix="NEXUS_ACCOUNTS_", extra="ignore")

    database_url: str = "postgresql+asyncpg://nexus_accounts@127.0.0.1:5433/nexus_accounts"
    #: Baza Nexus Home, z której ``nexus-accounts-cli przenies-dane`` jednorazowo kopiuje tabele kont.
    home_database_url: str = ""


@lru_cache(maxsize=1)
def get_accounts_settings() -> AccountsSettings:
    return AccountsSettings()
