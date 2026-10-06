"""Rejestracja tabel płatności przed ``create_all``.

Subskrypcja konta wchodzi do oświadczeń OIDC (``nexus_home.oidc.roszczenia``), więc tabele
muszą powstać niezależnie od kolejności ładowania modułów.
"""

from __future__ import annotations

from nexus_home.platnosci.model import (  # noqa: F401
    Faktura,
    Kupon,
    Plan,
    Subskrypcja,
    ZdarzenieStripe,
)
