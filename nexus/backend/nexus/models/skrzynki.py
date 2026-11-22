# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Rejestracja tabel modułu skrzynek w metadanych modeli (rewizja Alembic zakłada tabele).

Tabele skrzynek czyta także proces roboczy (dobowe uzgodnienie) i ``nexus.api.files``
(zajętość przestrzeni konta), które routerów API nie importują — dlatego wciąga je ten
plik, jak ``nexus/models/platnosci.py`` tabele sprzedaży. Wyłącznie nowe tabele: żadna
kolumna nie dochodzi do tabel, które już istnieją.
"""

from __future__ import annotations

from nexus.skrzynki.model import HasloAplikacji, NagrobekAdresu, Skrzynka  # noqa: F401
