# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/mail/__init__.py
# Responsibility:   Implements __init__.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Wiadomości systemowe kont Nexus Home: potwierdzenie adresu, odzyskiwanie i zmiana hasła, usunięcie konta.

``wiadomosci`` składa wiadomość z szablonu, ``smtp`` wysyła ją kontem ``noreply`` z pliku
``DANACO_NEXUS_1_HOME_MAIL_FILE``, a ``kolejka`` zapisuje ją w transakcji zdarzenia i wysyła w procesie
roboczym
usługi z ponowieniami. Opis zmiennych: ``deploy/wdrozenie.md`` (sekcja „Poczta systemowa”).
"""

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
