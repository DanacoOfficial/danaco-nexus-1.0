<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Schemat zdarzeń SSE

## Cel

Jedno źródło typów zdarzeń strumienia zadania (`GET /api/runs/{id}/events`). Schemat `zdarzenia-sse.json` opisuje każde
zdarzenie (typ, pola, czy kończy strumień, czy zostaje po okresie przechowywania), a generator tworzy z niego typy dla
serwera (Python), interfejsu WWW (TypeScript) i aplikacji na Androida (Kotlin).

## Kto korzysta

Zespół Nexusa i kontrola wydań (`deploy/wydania/aplikacja.sh`, krok „schemat zdarzeń SSE”).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `zdarzenia-sse.json` | schemat zdarzeń: typy, pola, zdarzenia końcowe i kluczowe | zespół (git) | tak |
| `generuj.py` | generator `backend/nexus/zdarzenia_sse.py`, `frontend/src/zdarzeniaSse.ts` i `android/…/api/ZdarzeniaSse.kt`; `--sprawdz` porównuje bez zapisu | zespół (git) | tak |

## Zmiana zdarzenia

1. Zmień `zdarzenia-sse.json` (nowe zdarzenie albo pole).
2. Uruchom `python3 narzedzia/zdarzenia-sse/generuj.py` i zatwierdź wygenerowane pliki razem ze schematem.
3. Serwer odrzuca w `emit` typ spoza schematu (`ValueError`), więc zdarzenie bez wpisu w schemacie nie wyjdzie z serwera.
4. Tabela zdarzeń w `dokumentacja/integracje/nexus-one.md` (sekcja „Strumień zdarzeń zadania (SSE)”) opisuje je dla integratorów; aktualizuj ją razem ze schematem.

## Sprzątanie

Wygenerowanych plików nie edytuje się ręcznie; zbędne zdarzenie usuwa się ze schematu i ponownie uruchamia generator.
