# Testy obciążenia

## Cel

Testy obciążenia SMTP i webmaila.

## Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz bramka wydań Nexus Mail.

## Procedura

1. Stos lokalny w stanie opisanym w raporcie (`dokumentacja/wydajnosc/`); przed startem zapisać obciążenie hosta (`uptime`, `free -m`).
2. SMTP: `node smtp-load.mjs --host 127.0.0.1 --port 12525 --to postmaster@example.com --count 500 --connections 10 --runs 10` na nasłuchu MX
   stosu lokalnego; opóźnienie liczone od `MAIL FROM` do `250` po `DATA`, wynik to wiersze JSON z przepustowością, medianą i p95.
3. HTTP: `./run-web.sh 10 20s` (k6 w kontenerze `grafana/k6`, 10 powtórzeń po 20 s); każde powtórzenie to jeden wiersz JSON.
4. Wynik każdego pomiaru: liczba powtórzeń, mediana, p95, liczba błędów; mediana i p95 liczone z powtórzeń, nie ze średniej średnich.
5. Wyniki trafiają do `dokumentacja/wydajnosc/` jako tabela z datą i stanem hosta, nie do tego katalogu.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `run-web.sh` | Runs perf/web.k6.js RUNS times (default 10) and prints one JSON line per run: request rate, failures, | zespół (git) | tak |
| `smtp-load.mjs` | SMTP load generator for the MX listener: `count` messages over `connections` parallel sessions | zespół (git) | tak |
| `web.k6.js` | k6: latency of the public entry points under load (no session): webmail and Account Center sign-in | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Wyniki uruchomień (pamięci podręczne, raporty, zrzuty) nie trafiają do repozytorium.
