# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
"""Wiadomości systemowe kont Nexus Home: potwierdzenie adresu, odzyskiwanie i zmiana hasła, usunięcie konta.

``wiadomosci`` składa wiadomość z szablonu, ``smtp`` wysyła ją kontem ``noreply`` z pliku
``NEXUS_HOME_POCZTA_PLIK``, a ``kolejka`` zapisuje ją w transakcji zdarzenia i wysyła w procesie roboczym
usługi z ponowieniami. Opis zmiennych: ``deploy/wdrozenie.md`` (sekcja „Poczta systemowa”).
"""
