# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/env_names.py
# Responsibility:   Implements env_names.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl

"""Nazwy zmiennych środowiska pól ustawień: ``DANACO_NEXUS_1_<NAZWA>``."""

from __future__ import annotations

from collections.abc import Callable, Mapping


def env_name_for(prefix: str, suffixes: Mapping[str, str]) -> Callable[[str], str]:
    """Nazwy zmiennych pól: przedrostek i człon z ``suffixes`` albo nazwa pola wielkimi literami."""

    def env_name(field: str) -> str:
        return prefix + suffixes.get(field, field.upper())

    return env_name

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
