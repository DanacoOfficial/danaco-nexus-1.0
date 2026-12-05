# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/models/mailboxes.py
# Responsibility:   Implements mailboxes.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Rejestracja tabel modułu skrzynek w metadanych modeli (rewizja Alembic zakłada tabele).

Tabele skrzynek czyta także proces roboczy (dobowe uzgodnienie) i ``nexus.api.files``
(zajętość przestrzeni konta), które routerów API nie importują — dlatego wciąga je ten
plik, jak ``nexus/models/payments.py`` tabele sprzedaży. Wyłącznie nowe tabele: żadna
kolumna nie dochodzi do tabel, które już istnieją.
"""

from __future__ import annotations

from nexus.mailboxes.model import HasloAplikacji, NagrobekAdresu, Skrzynka  # noqa: F401

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
