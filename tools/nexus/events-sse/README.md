<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/nexus/events-sse/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Schemat zdarzeń SSE

## Cel

Jedno źródło typów zdarzeń strumienia zadania (`GET /api/runs/{id}/events`). Schemat `events-sse.json` opisuje każde
zdarzenie (typ, pola, czy kończy strumień, czy zostaje po okresie przechowywania), a generator tworzy z niego typy dla
serwera (Python), interfejsu WWW (TypeScript) i aplikacji na Androida (Kotlin).

## Kto korzysta

Zespół Nexusa i test `services/nexus-api/tests/test_events_sse.py` (krok `api` kontroli `tools/run-tests.sh`), który sprawdza zgodność `events-sse.json` z generatorem.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `events-sse.json` | schemat zdarzeń: typy, pola, zdarzenia końcowe i kluczowe | zespół (git) | tak |
| `generuj.py` | generator `services/nexus-api/nexus/events_sse.py`, `apps/nexus-web/src/events-sse.ts` i `android/…/api/EventsSse.kt`; `--sprawdz` porównuje bez zapisu | zespół (git) | tak |

## Zmiana zdarzenia

1. Zmień `events-sse.json` (nowe zdarzenie albo pole).
2. Uruchom `python3 tools/nexus/events-sse/generate.py` i zatwierdź wygenerowane pliki razem ze schematem.
3. Serwer odrzuca w `emit` typ spoza schematu (`ValueError`), więc zdarzenie bez wpisu w schemacie nie wyjdzie z serwera.
4. Tabela zdarzeń w `docs/architecture/nexus/integrations/nexus-one.md` (sekcja „Strumień zdarzeń zadania (SSE)”) opisuje je dla integratorów; aktualizuj ją razem ze schematem.

## Sprzątanie

Wygenerowanych plików nie edytuje się ręcznie; zbędne zdarzenie usuwa się ze schematu i ponownie uruchamia generator.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
