# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-api/nexus/mailboxes/__init__.py
# Responsibility:   Implements __init__.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0, 2026-12-05
# License:          see the LICENSE file or https://www.danaco-group.pl
"""Skrzynki w domenie Nexusa (``nexus.mail.pl``) założone wcześniej przez Nexusa, na serwerze Stalwart.

Nexus nie zakłada skrzynek: skrzynkę ma konto od rejestracji w Nexus Home. Moduł
obsługuje skrzynki założone wcześniej — hasła aplikacji, eksport, usuwanie i uzgodnienie z serwerem poczty;
moduł
Poczta widzi je jak każde inne konto IMAP/SMTP, tylko poświadczenia wygenerował Nexus. Poczta nie ma limitów
zależnych od planu ani od stażu konta, więc moduł niczego nie wstrzymuje ani nie ogranicza.

Moduł jest wyłączony, dopóki nie ma ustawień serwera poczty (``DANACO_NEXUS_1_MAILBOXES_*``,
``nexus.mailboxes.configuration``): na serwerze bez Stalwarta nic się wtedy nie zmienia.
"""

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
