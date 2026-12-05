# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/models/payments.py
# Responsibility:   Implements payments.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Rejestracja tabel płatności i kredytów przed ``create_all``.

Subskrypcja konta wchodzi do oświadczeń OIDC (``nexus_accounts.oidc.claims``), a saldo kredytów
czyta też ``nexus-home-cli``, który routerów API nie importuje — tabele muszą powstać niezależnie
od kolejności ładowania modułów.
"""

from __future__ import annotations

from nexus_home.payments.credits import COLUMNS as KOLUMNY_KREDYTOW
from nexus_home.payments.credits import RuchKredytow, SaldoKredytow  # noqa: F401
from nexus_home.payments.model import COLUMNS as KOLUMNY_PLANOW
from nexus_home.payments.model import (  # noqa: F401
    Faktura,
    Kupon,
    Plan,
    Subskrypcja,
    ZdarzenieStripe,
)

COLUMNS = [*KOLUMNY_KREDYTOW, *KOLUMNY_PLANOW]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
