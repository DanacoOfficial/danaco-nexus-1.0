<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/adr/0011-events-accounts-to-app.md -->
<!-- Responsibility:   Documents 0011-events-accounts-to-app.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0011: Zdarzenia konta do aplikacji (webhook `zdarzeniaKonta`) z trwałą kolejką

- Status: przyjęta w kodzie 12.10.2026; do zatwierdzenia przez właściciela
- Data: 2026-10-12
- Dotyczy: `backend/nexus_home/zdarzenia_aplikacji.py`, `models/events_app.py`; umowa `umowy/konta` (`zdarzeniaKonta`)

## Kontekst

Usunięcie konta i koniec zachowania danych po braku opłaty muszą dojść do Nexusa, Sync i Nexus Mail; usunięcie danych jest obowiązkiem, więc nie może zginąć przy awarii aplikacji (inaczej niż back-channel logout, ADR-0003).

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Home wysyła `POST <adres wewnętrzny aplikacji>/internal/account-events` (Nexus: `/api/internal/account-events`; adresy: `DANACO_NEXUS_1_HOME_NEXUS_URL`, `…_SYNC_URL`, `…_MAIL_URL` — pętla zwrotna, bo publiczny serwer Caddy tych tras nie wystawia) z nagłówkiem `X-Nexus-Sekret` (osobny sekret aplikacji, pliki `DANACO_NEXUS_1_HOME_EVENTS_{NEXUS,SYNC,MAIL}_SEKRET_PLIK`) i treścią `{id, zdarzenie, sub, czas, plan_docelowy?, limity?}` | umowa `konta` |
| 2 | Zdarzenia: `konto_usuniete` (Nexus, Mail) i `dane_ponad_plan_do_usuniecia` (Nexus, Sync, Mail); dla Sync wykonaniem `konto_usuniete` zostaje `POST /internal/accounts/{sub}/delete` (`sync_usuwanie`, ADR-poprzednie) | umowa `sync` |
| 3 | Wpis zdarzenia powstaje w tej samej transakcji co zdarzenie konta (tabela `zdarzenia_aplikacji`, bez klucza obcego do konta); `id` wpisu jest `id` zdarzenia i nie zmienia się przy ponowieniach | idempotencja po stronie aplikacji |
| 4 | Odpowiedź 200/202/204 kończy wpis; każda inna i błąd połączenia to ponowienie po 1, 10 i 60 minutach, potem co godzinę do skutku; po 20 próbach dziennik dostaje błąd, a `nexus-home-cli zdarzenia-aplikacji kontrola` (kod 1) i `nexus-home-cli kontrola` zgłaszają zaległość (ponad 48 godzin) | usunięcie danych jest obowiązkiem |
| 5 | Aplikacja bez adresu lub sekretu w konfiguracji etapu nie dostaje wysyłki; zdarzenia czekają w kolejce | etapy częściowe |

## Sekrety i odpowiedzi

- Każda aplikacja ma **osobny sekret odbioru zdarzeń** (nagłówek `X-Nexus-Sekret`), inny niż sekrety pozostałych tras: pliki `DANACO_NEXUS_1_HOME_EVENTS_NEXUS_SECRET_FILE`, `…_SYNC_SEKRET_PLIK`, `…_MAIL_SEKRET_PLIK` (domyślnie `sekrety/zdarzenia-nexus`, `zdarzenia-sync`, `zdarzenia-mail`, 0600). Odbiorca porównuje nagłówek z własnym plikiem o tej samej treści.
- Odpowiedź 200 z `wykonano: false` (konto właściciela instalacji w Nexusie) jest dostarczeniem; Home przyjmuje także 202 i 204.
- **Odmowa trwała** (400, 404, 410, 422) kończy ponawianie: wpis dostaje `odrzucone`, błąd trafia do dziennika aplikacji, a `nexus-home-cli zdarzenia-aplikacji kontrola` (i `kontrola`) zwraca kod 1. `zdarzenia-aplikacji ponow` próbuje także odrzucone (na przykład po wdrożeniu odbiorcy).
- **Blokada prawna:** Mail przy `konto_usuniete` usuwa całe konto poza skrzynką pod blokadą i odpowiada 409 `legal-hold`, dopóki blokada trwa. Home usuwa konto u siebie od razu, a 409 traktuje jako **ponawialne wstrzymanie** (nie odmowę trwałą i nie „nic nie zrobiono”): zdarzenie wraca raz na dobę, bez zwiększania licznika prób i bez alarmu, wyłącznie do zdjęcia blokady, po której Mail usuwa skrzynkę i potwierdza.
- Zdarzenie `dane_ponad_plan_do_usuniecia` niesie pełną mapę `limity` planu `free` (`przestrzen_mb`, `zadania_rownolegle` i pozostałe pola `LimityPlanu`).

## Konsekwencje

- Aplikacje muszą wystawić `/internal/account-events` (serwer Caddy nie wystawia jej na zewnątrz) i odpowiadać 200 po wykonaniu; zmiana nazw w umowie wymaga zmiany w `events_app.py`.
- Tabela zachowuje wykonane wpisy 30 dni (bez danych osobowych poza `sub`).

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
