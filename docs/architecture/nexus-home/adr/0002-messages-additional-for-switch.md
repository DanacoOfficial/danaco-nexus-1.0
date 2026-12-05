<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/adr/0002-messages-additional-for-switch.md -->
<!-- Responsibility:   Documents 0002-messages-additional-for-switch.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0002: Wiadomości „plan wznowiony” i „nowe logowanie” za przełącznikiem

- Status: przyjęta; decyzja właściciela z 12.10.2026 włączyła wiadomości domyślnie — `DANACO_NEXUS_1_HOME_MAIL_MESSAGES_ADDITIONAL` ma teraz wartość domyślną `true` i służy do wyłączenia na etapie testowym
- Data: 2026-10-11
- Dotyczy: `backend/nexus_home/poczta/nowe_logowanie.py`, `payments/notifications.py`, `payments/events.py`, `models/known_devices.py`

## Kontekst

Lista 14 wiadomości kont i płatności (przekazanie 10.10, pkt 2) nie ma rozstrzygnięcia, czy wysyła je Home, czy poczta Stripe. Home wysyła już 11 z nich. Brakowały „plan wznowiony” i „nowe logowanie” (pozycja „pierwsze zadanie” wyzwala Nexus).

## Rozważone warianty

| Wariant | Ocena |
|---|---|
| nie przygotowywać nic do decyzji | element nie jest gotowy, gdy decyzja zapadnie |
| wdrożyć od razu | zmienia stan sprawy otwartej (plan 3.3), zapisuje dane urządzeń bez decyzji |
| przygotować za przełącznikiem, domyślnie wyłączonym | element gotowy, zero skutków do decyzji |

## Decyzja

Szablony, wyzwalacze i testy są w kodzie; `DANACO_NEXUS_1_HOME_MAIL_MESSAGES_ADDITIONAL` (domyślnie `false`) włącza oba wyzwalacze. „Nowe logowanie” porównuje skrót (przeglądarka z systemem, sieć adresu IP) z tabelą `portal_znane_urzadzenia`; odcisk starszy niż 90 dni albo nieznany po pierwszym logowaniu konta wysyła wiadomość. Przy wyłączonym przełączniku tabela nie jest zapisywana.

## Konsekwencje

- Włączenie wymaga decyzji właściciela i aktualizacji polityki prywatności (nowa kategoria danych: skróty urządzeń).
- Usunięcie konta kasuje odciski (`konta.usun_konto`).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
