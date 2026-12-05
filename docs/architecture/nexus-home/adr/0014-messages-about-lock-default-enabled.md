<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/adr/0014-messages-about-lock-default-enabled.md -->
<!-- Responsibility:   Documents 0014-messages-about-lock-default-enabled.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0014: Wiadomości o blokadzie i odblokowaniu konta są włączone domyślnie

- Status: przyjęta w kodzie 12.10.2026; do zatwierdzenia przez właściciela
- Data: 2026-10-12
- Dotyczy: `backend/nexus_home/administracja_kont.py` (`_powiadom`); zmienia ADR-0002 i punkt 5 ADR-0004

## Decyzja

Wiadomości „konto zablokowane” i „konto odblokowane” wychodzą zawsze, bez przełącznika `DANACO_NEXUS_1_HOME_MAIL_MESSAGES_ADDITIONAL`; nie zawierają powodu czynności (powód jest tylko w dzienniku administratora). Przełącznik (domyślnie `false`) dotyczy już wyłącznie wiadomości „plan wznowiony” i „nowe logowanie”. Wiadomość idzie na adres kontaktowy konta, gdy jest ustawiony, inaczej na adres konta.

## Konsekwencje

Użytkownik zablokowanego konta w domenie kont bez adresu kontaktowego dostaje wiadomość do skrzynki, do której nie może się zalogować; adres kontaktowy rozwiązuje ten przypadek (ADR-0010).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
