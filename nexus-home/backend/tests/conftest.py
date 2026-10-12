"""Wspólne ustawienia testów Nexus Home."""

from __future__ import annotations

import os

# Decyzja 62: wiadomości „plan wznowiony” i „nowe logowanie” wychodzą domyślnie. Testy, które nie dotyczą tych
# wiadomości, liczą wiadomości w kolejce i nie zapisują odcisków urządzeń, więc zaczynają od wyłączonego
# przełącznika; test poczty włącza go jawnie (``poczta_wiadomosci_dodatkowe=True``).
os.environ.setdefault("NEXUS_HOME_POCZTA_WIADOMOSCI_DODATKOWE", "false")
