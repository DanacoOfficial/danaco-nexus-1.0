# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/funnel/settings.py
# Responsibility:   Implements settings.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Ustawienia pomiaru lejka (zmienne ``DANACO_NEXUS_1_FUNNEL_*``)."""

from __future__ import annotations

from pydantic_settings import BaseSettings, SettingsConfigDict


class UstawieniaLejka(BaseSettings):
    """Pomiar lejka: zapis źródła wejścia."""

    model_config = SettingsConfigDict(env_prefix="DANACO_NEXUS_1_FUNNEL_", extra="ignore")

    #: Zapis źródła pierwszego wejścia przy koncie. Wyłączony, dopóki nie wejdzie w życie
    #: polityka prywatności 1.4, która go opisuje.
    zrodlo_wejscia: bool = False

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
