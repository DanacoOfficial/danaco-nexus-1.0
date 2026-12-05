<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/adr/0004-sessions-browser-and-log-security.md -->
<!-- Responsibility:   Documents 0004-sessions-browser-and-log-security.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0004: Sesje w przeglądarkach i dziennik bezpieczeństwa konta

- Status: przyjęta w kodzie 11.10.2026; do zatwierdzenia przez właściciela
- Data: 2026-10-11
- Dotyczy: `backend/nexus_home/sesje_przegladarki.py`, `log_security.py`, `api/sessions.py`, `zdarzenia_logowania.py`, panele `panel-sesje` i `panel-dziennik`

## Kontekst

ADR-0031 Mail i zlecenie Nexus Mail (faza „Accounts”: rejestracja, SSO, MFA, sesje) przekazały Home „urządzenia, sesje, unieważnianie” i dziennik bezpieczeństwa. Tabela `portal_sessions` miała adres IP i przeglądarkę, ale nie było listy ani odwołania, a zdarzenia konta nie były nigdzie zapisywane.

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | `GET /api/account/sessions`, `DELETE /api/account/sessions/{id}`, `DELETE /api/account/sessions/others`; publiczny identyfikator to skrót skrótu tokenu | lista nie ujawnia klucza sesji |
| 2 | Zakończenie sesji kończy logowania aplikacji wydane z niej (kolumna `sesja_hash` w `oidc_kody` i `oidc_rodziny`) i wywołuje wylogowanie zaplecza (ADR-0003) | jedna sesja — jedno wylogowanie we wszystkich aplikacjach |
| 3 | Dziennik: tabela `dziennik_bezpieczenstwa` (bez klucza obcego), wpis w transakcji zdarzenia; zdarzenia kończące się odmową zapisuje osobna transakcja; `GET /api/account/log` zwraca 100 ostatnich; wpisy żyją 180 dni | konta znikają razem z wpisami |
| 4 | Powód odmowy logowania do konta zablokowanego trafia tylko do dziennika; klient dostaje wspólny komunikat 401 | rozstrzygnięcie koordynatora nr 11 |
| 5 | Wiadomości o blokadzie i odblokowaniu konta są przygotowane za przełącznikiem `DANACO_NEXUS_1_HOME_MAIL_MESSAGES_ADDITIONAL` (ADR-0002) | decyzja otwarta o wiadomościach kont |

## Konsekwencje

- Dziennik przechowuje adres IP i przeglądarkę 180 dni: nowa kategoria danych, polityka prywatności do zmiany (decyzja otwarta o nowych wersjach dokumentów).
- Eksport danych konta zawiera dziennik (do 1000 wpisów).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
