<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-home/0021-program-accounts.md -->
<!-- Responsibility:   Documents 0021-program-accounts.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0021: Program kont jako osobny element Nexus Home

- Status: przyjęta 15.11.2026 (decyzje Danaco Official planu wykonawczego Danaco Nexus 1.0); wykonana w kodzie częściowo (kroki 1–5), wdrożenie na etapach w osobnym planie
- Data: 2026-11-15
- Dotyczy: `services/nexus-api/nexus_accounts/`, `services/nexus-api/nexus_home/account_directory.py`, `services/nexus-api/nexus_home/account_events.py`, `services/nexus-api/nexus_home/message_format.py`, `tools/nexus-home/nexus-accounts-cli.sh`, `tools/nexus/release-checks/nexus-accounts.sh`, `deploy/program-kont.md`; uzupełnia ADR-0051 Nexus One (ADR-0081 Nexus One)

## Kontekst

Nexus Home prowadził w jednym procesie i jednej bazie konta klientów, logowanie, dostawcę OpenID Connect, plany, płatności Stripe i stronę. Token logowania niósł plan i listę aplikacji, więc każda zmiana planu wymagała nowego tokenu, a kod kont importował płatności. Danaco Official zdecydował 15.11.2026: token służy wyłącznie uwierzytelnieniu, konta prowadzi osobny program na koncie systemowym `danaco-nexus-auth` (UID 1070) z własną bazą, sekretami i jednostką; klientów jeszcze nie ma, więc zmiany niezgodne wstecz są dopuszczalne.

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | `id_token` i `userinfo` niosą `sub`, `email`, `email_verified`, `name`, `locale`; plan, rozliczenie, limity i dostęp do aplikacji aplikacje czytają z `/api/access` Nexus Home | zmiana planu działa bez nowego tokenu; jedno źródło decyzji o dostępie |
| 2 | Pakiet `services/nexus-api/nexus_accounts` w repozytorium `nexus-home`: konta, sesje, drugi składnik, OIDC, SSO, SAML, zgody, dziennik bezpieczeństwa, limity prób, captcha, eksport danych, zdarzenia konta, usunięcia w Sync, poczta systemowa | jeden kod, osobny punkt wejścia (`nexus_accounts.app:create_app`, `nexus-accounts-cli`) i osobne wydanie |
| 3 | Pakiet kont nie importuje planów ani płatności (test `tests/test_account_boundary.py`); płatności rejestrują obsługi zdarzeń konta w `account_events`, a konta czytają przez `account_directory`; formatowanie wiadomości płatności w `message_format.py` | granica sprawdzana maszynowo; płatności nie zależą od modułów kont |
| 4 | Własna baza `nexus_accounts` z migracjami Alembic (`nexus_accounts/migrations`, rewizja `0001`), konfiguracja `DANACO_NEXUS_1_ACCOUNTS_*`, jednorazowe przeniesienie danych `nexus-accounts-cli przenies-dane` | osobne kopie zapasowe, uprawnienia i cykl wydań programu kont |
| 5 | Usługi `danaco-nexus-accounts` (127.0.0.1:8922) i `danaco-nexus-accounts-staging` (127.0.0.1:8923) na koncie `danaco-nexus-auth`, element wydania `nexus-accounts`, trasy Caddy we fragmencie `danaco-nexus-accounts-trasy` | wzór usługi Nexus Home; ten sam wystawca OIDC (`https://danaco-nexus.pl`) |
| 6 | Wystawca, klucze OIDC i adresy publiczne nie zmieniają się dla aplikacji; zmienia się tylko proces obsługujący trasy | aplikacje (Nexus, Nexus Mail, Nexus One) nie wymagają zmian |

## Konsekwencje

- Do uruchomienia programu kont jako jedynej usługi kont potrzebne jest wewnętrzne API między programami (dane konta dla płatności, zakończenie subskrypcji przed usunięciem konta, zdarzenia lejka, organizacja konta dla SAML) i usunięcie tabel kont z bazy `nexus_home`; do tego czasu etapy obsługuje `nexus_home.api.app` z wszystkimi trasami.
- Kopia zapasowa i odtworzenie obejmują dwie bazy (`nexus_home`, `nexus_accounts`); procedura: `deploy/program-kont.md`.
- Decyzja o ADR-0051 Nexus One: konto klienta pozostaje kontem Nexus Home; ADR-0081 Nexus One opisuje, że jego dostawcą tożsamości jest program kont.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
