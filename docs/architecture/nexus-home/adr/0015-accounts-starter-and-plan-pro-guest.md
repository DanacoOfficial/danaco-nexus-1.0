<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/adr/0015-accounts-starter-and-plan-pro-guest.md -->
<!-- Responsibility:   Documents 0015-accounts-starter-and-plan-pro-guest.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0015: Konta startowe wydania i ukryty plan Pro-gościnny

- Status: przyjęta w kodzie 12.10.2026; do zatwierdzenia przez właściciela
- Data: 2026-10-12
- Dotyczy: `backend/nexus_home/{konta_startowe,plany_reczne,administracja_kont}.py`, `payments/plans.py`, `payments/permissions.py`, `skrzynki_kont.py`, `cli.py`, `deploy/konta-startowe.json.wzor`

## Kontekst

Do wydania mają powstać trzy konta: `dnaharnowicz@nexus.mail.pl` (dostęp bez limitów kredytowych) oraz `tnaharnowicz@nexus.mail.pl` i `lszot@nexus.mail.pl` (uprawnienia i limity planu Professional, bez subskrypcji i płatności).

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Konto właściciela dostaje istniejący plan `bez_limitu`; nie powstaje drugi mechanizm | konto właściciela bez limitów kredytowych |
| 2 | Nowy plan ręczny `pro_goscinny` („Pro-gościnny”): limity, krotność agenta i przestrzeń skopiowane z planu `professional`, `wewnetrzny=True` (poza cennikiem, poza stroną planów, nie do kupienia, bez Stripe); nadaje go wyłącznie administrator (`nexus-home-cli konto plan ADRES --plan pro_goscinny` albo `konta-startowe`) | plan Pro bez obowiązku subskrypcji, niewidoczny w cenniku |
| 3 | Aplikacje widzą plan Pro-gościnny jako **`professional`**: `Limity.plan` (a więc `Dostep.plan`, oświadczenie `nexus_plan` i `nexus_uslugi`) niesie `professional`, bo umowa `konta` (`KodPlanu`) nie zna osobnego kodu, a aplikacje porównują kod planu z Professional; nazwa „Pro-gościnny” zostaje w `nazwa_planu` i w panelu konta. Zmiana umowy nie jest potrzebna | zgodność z umową bez zmian po stronie aplikacji |
| 4 | Plan ręczny nie wygasa: nie ma okresu ani subskrypcji, a przegląd zachowania danych pomija plany ręczne także przy statusie `anulowana` | plan Pro-gościnny nie wymaga płatności |
| 5 | Kredyty planu gościnnego odnawia co miesiąc kalendarzowy `plany_reczne.odnow_przydzialy` (pętla godzinna usługi i polecenia `konta-startowe`/`zachowanie-danych wykonaj`): przydział planu Professional, jeden wpis na konto i miesiąc (klucz `pro_goscinny:<konto>:<RRRR-MM>`), bo plan nie ma faktur | plan bez faktur nie dostałby kredytów |
| 6 | `nexus-home-cli konta-startowe` czyta listę etapu (`Settings.konta_startowe_plik`: adres, plan, opcjonalnie imię; wzór `deploy/konta-startowe.json.wzor`) i zakłada konta **tą samą funkcją co rejestracja** (`skrzynki_kont.zaloz_konto_ze_skrzynka`: rezerwacja nazwy, skrzynka w Nexus Mail przez trasę usługową, zapis konta, kompensacja przy błędzie). Jest idempotentne: istniejące konto zostaje bez zmiany hasła, brakujący plan jest dopisywany | jedna ścieżka zakładania kont |
| 7 | Hasło początkowe jest losowe (32 znaki), zapisywane **wyłącznie** do pliku 0600 `konto-startowe-<nazwa>.haslo` w katalogu sekretów etapu; polecenie nie wypisuje go i nie zapisuje nigdzie indziej. Konto dostaje znacznik `haslo_do_zmiany` | sekrety nie trafiają na ekran ani do repozytorium |
| 8 | Do zmiany hasła API konta odmawia (403) poza `/api/account/password`, `/ja`, `/sesja` i `/wylogowanie`, logowanie zwraca `dalej=/konto#bezpieczenstwo`, a `/oauth/authorize` kieruje na `/konto#bezpieczenstwo`; zmiana albo odzyskanie hasła zdejmuje znacznik | wymuszona zmiana przy pierwszym logowaniu |

## Konsekwencje

- Hasło trafia najpierw do pliku tymczasowego 0600 obok docelowego i dopiero po założeniu konta zastępuje plik docelowy (`os.replace`); nieudane założenie usuwa plik tymczasowy, więc istniejące hasło nigdy nie jest nadpisane. Administrator przekazuje hasło właścicielowi konta bezpiecznym kanałem i nie kopiuje pliku do repozytorium.
- Panel konta nie odróżnia planu gościnnego od Professional poza nazwą; płatności i faktur takie konto nie ma.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
