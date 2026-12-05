# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-home/nexus_accounts/__init__.py
# Responsibility:   Implements __init__.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Program kont Nexus Home: konta, logowanie, sesje, OIDC, SSO i SAML (plan wykonawczy, P1 krok 4).

Działa jako osobny proces (konto systemowe ``danaco-nexus-auth``): punkt wejścia ASGI ``nexus_accounts.app``,
polecenie ``nexus-accounts-cli``. Nie importuje planów ani płatności Nexus Home; te rejestrują obsługę
zdarzeń konta w ``nexus_home.account_events``, gdy działają w tym samym procesie (aplikacja Nexus Home).
"""

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
