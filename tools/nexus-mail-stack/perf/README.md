<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/nexus-mail-stack/perf/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Testy obciążenia

## Cel

Testy obciążenia SMTP i webmaila.

## Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz kontrola wydań Nexus Mail.

## Procedura

1. Stos lokalny w stanie opisanym w raporcie (`docs/architecture/nexus/wydajnosc/`); przed startem zapisać obciążenie hosta (`uptime`, `free -m`).
2. SMTP: `node smtp-load.mjs --host 127.0.0.1 --port 12525 --to postmaster@example.com --count 500 --connections 10 --runs 10` na nasłuchu MX
   stosu lokalnego; opóźnienie liczone od `MAIL FROM` do `250` po `DATA`, wynik to wiersze JSON z przepustowością, medianą i p95.
3. HTTP: `./run-web.sh 10 20s` (k6 w kontenerze `grafana/k6`, 10 powtórzeń po 20 s); każde powtórzenie to jeden wiersz JSON.
4. Wynik każdego pomiaru: liczba powtórzeń, mediana, p95, liczba błędów; mediana i p95 liczone z powtórzeń, nie ze średniej średnich.
5. Wyniki trafiają do `docs/architecture/nexus/wydajnosc/` jako tabela z datą i stanem hosta, nie do tego katalogu.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `run-web.sh` | uruchamia `web.k6.js` zadaną liczbę razy (domyślnie 10) i wypisuje po jednym wierszu JSON na przebieg: przepustowość i błędy | zespół (git) | tak |
| `smtp-load.mjs` | generator obciążenia SMTP dla nasłuchu MX: `count` wiadomości w `connections` równoległych sesjach | zespół (git) | tak |
| `web.k6.js` | k6: czas odpowiedzi publicznych punktów wejścia pod obciążeniem (bez sesji): logowanie webmaila i Account Center | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Wyniki uruchomień (pamięci podręczne, raporty, zrzuty) nie trafiają do repozytorium.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
