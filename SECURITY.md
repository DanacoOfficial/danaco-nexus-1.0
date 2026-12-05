<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           SECURITY.md -->
<!-- Responsibility:   Documents SECURITY.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Zasady bezpieczeństwa

## Zgłaszanie podatności
Podejrzenie podatności zgłasza się e-mailem na support@danaco-group.pl z tematem zaczynającym się od
`[security] danaco-nexus-1.0`, nie w publicznym zgłoszeniu, pull requeście ani dyskusji.

Zgłoszenie zawiera, w miarę możliwości:
- wersję, commit albo plik wydania, którego dotyczy;
- składnik (na przykład `services/nexus-api`, `apps/nexus-mail-web`) i platformę (Android, Windows, macOS, Linux, przeglądarka, serwer);
- opis problemu i jego skutków;
- kroki odtworzenia albo dowód koncepcji;
- znane sposoby ograniczenia skutków.

## Zakres
- usługi: `services/` (Nexus, Nexus Home i program kont, Nexus Mail, serwer synchronizacji i aktualizacji Nexus One);
- aplikacje: `apps/` (klient webowy, desktop, Android, rozszerzenie, przeglądarka Nexus One, Nexus Mail);
- umowy i schematy: `contracts/`; migracje i konfiguracja wdrożenia: `deploy/`;
- konfiguracja ciągłej integracji tego repozytorium.

## Obsługa zgłoszenia
Potwierdzenie odbioru w ciągu 3 dni roboczych. Poprawka trafia do nowego wydania; zgłaszający dostaje informację o
wydaniu z poprawką.

## Sekrety
Repozytorium nie zawiera wartości sekretów; wzory zmiennych są w plikach `.env.example`. Hooki `pre-commit`
i `pre-push` oraz kontrola pull requesta uruchamiają gitleaks. Wykryty sekret w historii wymaga rotacji wartości.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
