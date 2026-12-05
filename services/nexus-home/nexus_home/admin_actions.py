# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_home/admin_actions.py
# Responsibility:   Implements admin_actions.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wspólne elementy czynności administratora: wykonawca, wpis w ``administracja_czynnosci``, błąd czynności.

Moduł nie należy ani do kont, ani do płatności: korzystają z niego ``administracja_kont`` (blokada, drugi
składnik) i ``plany_reczne`` (plan nadawany ręcznie), a ``platnosci.ceny_stripe`` — z nazwy wykonawcy.
"""

from __future__ import annotations

import getpass
import os
import uuid
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from nexus_home.models.administration import CzynnoscAdministratora


class BladAdministracji(ValueError):
    """Czynność niemożliwa albo bez sensu dla wskazanego konta."""


def wykonawca() -> str:
    """Konto systemowe, które uruchomiło polecenie (przed ``sudo`` — to, które sudo wywołało)."""
    return os.environ.get("SUDO_USER") or getpass.getuser()


def zapisz_czynnosc(
    session: AsyncSession, konto: uuid.UUID, czynnosc: str, szczegoly: dict[str, Any]
) -> None:
    session.add(
        CzynnoscAdministratora(
            konto_id=konto, czynnosc=czynnosc, wykonawca=wykonawca()[:80], szczegoly=szczegoly
        )
    )

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
