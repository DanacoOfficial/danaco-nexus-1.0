<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-home/adr/0013-missing-fees-30-days-behavior-data.md -->
<!-- Responsibility:   Documents 0013-missing-fees-30-days-behavior-data.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# ADR-0013: Brak opłaty — 30 dni zachowania danych, potem usunięcie danych ponad plan bezpłatny

- Status: przyjęta w kodzie 12.10.2026; do zatwierdzenia przez właściciela
- Data: 2026-10-12
- Dotyczy: `backend/nexus_home/behavior_data.py`, `payments/model.py` (`wygasla_at`, `dane_usuniete_at`), `payments/states.py`, `cli.py`

## Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Subskrypcja ze statusem `anulowana` (Stripe wyczerpał ponowienia płatności albo minął okres po rezygnacji), której plan nie jest `free`, uruchamia odliczanie: pierwszy przegląd zapisuje `wygasla_at` | brak opłaty |
| 2 | Okres zachowania to `DANACO_NEXUS_1_HOME_RETENTION_DATA_DAYS` (30). Do jego końca opłacenie planu (status `aktywna` z webhooka Stripe) zeruje odliczanie przy najbliższym przeglądzie | „do 30. dnia można opłacić zaległość” |
| 3 | Po okresie Home zapisuje `dane_usuniete_at` i zgłasza Nexusowi, Sync i Mail zdarzenie `dane_ponad_plan_do_usuniecia` z `plan_docelowy: free` i `limity` planu `free` (ADR-0011); konto zostaje na planie bezpłatnym, bez usuwania konta | po 30 dniach konto przechodzi na plan bezpłatny, nie jest usuwane |
| 4 | Skrzynka i poczta zostają — plan bezpłatny obejmuje pocztę bez limitów; aplikacje usuwają dane funkcji płatnych: chmurę ponad przydział, historię asystenta, dane Sync/Nexusa ponad plan | wykładnia koordynatora: poczta bez limitów w każdym planie, konto jest skrzynką |
| 5 | Przegląd działa co godzinę w usłudze (pierwszy 60 s po starcie) oraz jako `nexus-home-cli zachowanie-danych wykonaj`; kontrola (`kontrola`, kod 1) zgłasza konta po terminie bez zgłoszenia | idempotentny przegląd |
| 6 | Strona planów mówi o terminie: „Dane planu zachowamy do <data>” | użytkownik wie, ile ma czasu |

## Konsekwencje

- Odliczanie liczy się od chwili, w której Home zobaczył status `anulowana` (najwyżej godzinę po zdarzeniu), a nie od pierwszej nieudanej płatności; okres „zalegla” (ponowienia Stripe) jest więc dodatkowym czasem dla użytkownika.
- Rezygnacja złożona przez użytkownika (plan kończy się z końcem okresu) uruchamia to samo odliczanie: dane ponad plan bezpłatny znikają 30 dni po końcu planu.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
