<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-mail/0103-data-over-plan-free.md -->
<!-- Responsibility:   Documents 0103-data-over-plan-free.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0103: Dane ponad plan bezpłatny — poczta zostaje

- Status: przyjęta (decyzje właściciela z 12.10.2026: dane po braku opłaty, poczta bez limitów)
- Data: 2026-10-12
- Dotyczy: `serwer/apps/control-plane/src/service-accounts/service-accounts.controller.ts` (zdarzenie `dane_ponad_plan_do_usuniecia`)

## Kontekst

Decyzja właściciela z 12.10.2026: po nieudanej opłacie subskrypcji dane konta zostają 30 dni; po 30 dniach są usuwane, a konto zostaje i przechodzi na plan bezpłatny. Umowa `umowy/konta` każe Home wysłać
w tym momencie zdarzenie `dane_ponad_plan_do_usuniecia` (z `plan_docelowy` i `limity` planu `free`), a aplikacja usuwa dane ponad te limity, nie usuwając konta ani skrzynki.
Decyzja właściciela: poczta nie ma limitów także w planie bezpłatnym. Cennik Home (`docs/architecture/nexus/platnosci`): Free 0, Standard 100 MB, Premium 1 GB, Professional i Ultra 2 GB przestrzeni
chmury; asystent AI od Premium (kredyty). Aplikacje niczego nie sprzedają, a plan dają przez Home.

## Rozważone warianty

| Kryterium | Nic nie usuwać w Mail, przyjąć zdarzenie (wybrany) | Usunąć pocztę ponad 0 MB planu Free | Nie przyjmować zdarzenia |
|---|---|---|---|
| Zgodność z decyzją 37 (poczta bez limitów w Free) | tak | nie | tak |
| Zgodność z umową `konta` (200 po wykonaniu) | tak | tak | nie, Home ponawiałby zdarzenie bez końca |
| Utrata danych użytkownika | brak | tak, nieodwracalna | brak |

## Decyzja

1. Przegląd danych Nexus Mail pod kątem cennika: skrzynka, wiadomości, aliasy, listy, własne domeny, klucze OpenPGP/WKD, konta zewnętrzne i zgoda na strony rezerwacji nie są pozycjami cennika,
   a przestrzeń chmury planów (100 MB do 2 GB) dotyczy plików konta w Nexusie, nie poczty. Funkcja płatna w Mail jest jedna: asystent (od Premium), ale jest bezstanowy — Mail nie przechowuje
   rozmów ani wyników (ADR-0073), a historię rozmów trzyma asystent Nexusa, który sam odpowiada na to zdarzenie.
2. Zdarzenie `dane_ponad_plan_do_usuniecia` jest więc przyjmowane (`POST /internal/account-events`, ten sam sekret co `konto_usuniete`, ADR-0102), zapisuje neutralny wpis audytu
   `account.over-plan-data` (bez `sub`) i odpowiada `200`. Skrzynka, poczta, aliasy, klucze i konta zewnętrzne zostają. Pola `plan_docelowy` i `limity` są przyjmowane i nie czytane.
3. Brak opłaty nie wyłącza dostępu do poczty (Free obejmuje pocztę). Konto Home zablokowane z innych powodów ma nadal odrzucane tokeny (ADR-0031).

## Konsekwencje

- Gdy cennik Home doda płatną funkcję Mail przechowującą dane (na przykład większe miejsce na pocztę), obsługa zdarzenia dostaje własny ADR; do tego czasu operacja jest zamierzonym brakiem skutku.
- Wpis audytu nie ma `sub` ani adresu, więc przetrwa usunięcie konta bez danych osobowych.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
