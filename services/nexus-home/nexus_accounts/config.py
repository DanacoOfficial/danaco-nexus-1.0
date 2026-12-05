# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/config.py
# Responsibility:   Implements config.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Konfiguracja programu kont ze zmiennych ``DANACO_NEXUS_1_ACCOUNTS_*`` (P1 krok 4e).

Pola są te same co w ``nexus_home.config.Settings`` (logowanie, OIDC, poczta, drugi składnik, SSO);
zmienia się przedrostek zmiennych i baza: program kont ma własną bazę ``nexus_accounts``. Układ katalogów
etapu ``environments/<etap>/nexus-accounts/{data,config}``, sekrety w
``<korzeń sekretów>/nexus-accounts/<etap>/secrets``.
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from pydantic_settings import SettingsConfigDict

from nexus_home.config import ENV_SUFFIXES, Settings
from nexus_home.env_names import env_name_for


class AccountsSettings(Settings):
    model_config = SettingsConfigDict(
        env_file=Path(__file__).with_name("defaults.env"),
        env_file_encoding="utf-8",
        alias_generator=env_name_for("DANACO_NEXUS_1_ACCOUNTS_", ENV_SUFFIXES),
        populate_by_name=True,
        extra="ignore",
    )

    database_url: str = ""
    #: Baza Nexus Home, z której ``nexus-accounts-cli przenies-dane`` jednorazowo kopiuje tabele kont.
    home_database_url: str = ""


@lru_cache(maxsize=1)
def get_accounts_settings() -> AccountsSettings:
    return AccountsSettings()


# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
