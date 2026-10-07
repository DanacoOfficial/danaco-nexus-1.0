"""Rejestracja tabel płatności i kredytów przed ``create_all``.

Subskrypcja konta wchodzi do oświadczeń OIDC (``nexus_home.oidc.roszczenia``), a saldo kredytów
czyta też ``nexus-home-cli``, który routerów API nie importuje — tabele muszą powstać niezależnie
od kolejności ładowania modułów.
"""

from __future__ import annotations

from nexus_home.platnosci.kredyty import COLUMNS, RuchKredytow, SaldoKredytow  # noqa: F401
from nexus_home.platnosci.model import (  # noqa: F401
    Faktura,
    Kupon,
    Plan,
    Subskrypcja,
    ZdarzenieStripe,
)
