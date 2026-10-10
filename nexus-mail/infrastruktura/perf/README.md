# Testy obciążenia

## Cel

Testy obciążenia SMTP i webmaila.

## Kto korzysta

Zespół Nexus Mail (programiści i agenci) oraz bramka wydań Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `run-web.sh` | Runs perf/web.k6.js RUNS times (default 10) and prints one JSON line per run: request rate, failures, | zespół (git) | tak |
| `smtp-load.mjs` | SMTP load generator for the MX listener: `count` messages over `connections` parallel sessions | zespół (git) | tak |
| `web.k6.js` | k6: latency of the public entry points under load (no session): webmail and Account Center sign-in | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Wyniki uruchomień (pamięci podręczne, raporty, zrzuty) nie trafiają do repozytorium.
