<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus/payments/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Płatności i limity planu w Nexusie

| | |
|---|---|
| **Przeniesienie** | Plany, subskrypcje Stripe, faktury, kupony, grupy i księga kredytów prowadzi Nexus Home: kod `nexus-home/backend/nexus_home/payments/`, opis `nexus-home/dokumentacja/payments/README.md`. Treść wiążąca cennika (nazwy, zakresy, przydziały kredytów, limity) jest w `KATALOG` w `plans.py` Home. |
| **Zakres tego dokumentu** | To, co zostało w Nexusie: cennik pracy i obciążenie (`services/nexus-api/nexus/payments/credits.py`), pułapy przebiegu (`pulapy.py`), egzekwowanie limitów podanych przez Home (`uprawnienia.py`), limit opublikowanych stron (`publishing.py`) oraz trasy `services/nexus-api/nexus/api/modules/payments.py`. |
| **Kredyty** | [`KREDYTY.md`](credits.md) — przelicznik pracy na kredyty i zasady naliczania. |
| **Testy** | `services/nexus-api/tests/test_credits.py`, `services/nexus-api/tests/test_pricing_credits.py` |
| **Data** | 2026-10-11 |

## Cel

Co zostało w Nexusie po przeniesieniu płatności do Nexus Home: obciążenie kredytami za pracę agenta, egzekwowanie limitów planu (zadania naraz, przestrzeń plików, publikacja stron) i trasy kredytów.

## Kto korzysta

Zespół Nexusa; plany, subskrypcje, faktury i kupony prowadzi Nexus Home.

## Spis treści

1. [Podział między Nexusem a Home](#1-podział-między-nexusem-a-home)
2. [Trasy Nexusa](#2-trasy-nexusa)
3. [Limity planu: kredyty i reszta katalogu](#3-limity-planu-kredyty-i-reszta-katalogu)
4. [Pułapy przebiegu](#4-pułapy-przebiegu)
5. [Limit opublikowanych stron](#5-limit-opublikowanych-stron)

## 1. Podział między Nexusem a Home

| Sprawa | Gdzie |
|---|---|
| plany, ceny, zakup, webhooki Stripe, faktury, kupony, grupy, zaproszenia | Nexus Home |
| księga kredytów (saldo, przydział, historia zmian) | Nexus Home |
| limity planu konta | Home podaje je Nexusowi (`/api/access/accounts/{id}/settlement`); dane od klienta nigdy nie są podstawą |
| cennik pracy agenta (ile kredytów kosztuje przebieg) i zgłoszenie obciążenia | Nexus (`kredyty.py`), księgowanie w Home |
| zatrzymanie zlecenia przy pustym saldzie, liczba zadań naraz, przestrzeń konta, limit stron | Nexus |
| dokumenty prawne (regulamin, polityka prywatności, cookies) | Nexus Home |

Nexus nie rozmawia ze Stripe i nie ma tabel płatności.

## 2. Trasy Nexusa

| Trasa | Działanie |
|---|---|
| `GET /api/payments/credits` | saldo, sumy i ostatnie zmiany konta (z Home) |
| `GET /api/payments/subscription` | plan i stan subskrypcji konta (z Home) |
| `GET /api/payments/pricing` | publiczny cennik Home dla strony produktu, pamiętany krótko; do limitów dopisany jest `DANACO_NEXUS_1_UPLOAD_LIMIT_MB` (rozmiar jednego pliku jest ustawieniem serwera, wspólnym dla planów) |

## 3. Limity planu: kredyty i reszta katalogu

Najważniejszym limitem jest przydział kredytów — rozstrzyga, ile pracy konto wykona między odnowieniami
([`KREDYTY.md`](credits.md)).

| Gdzie | Co się dzieje |
|---|---|
| `POST /api/conversations/{id}/messages` (`services/nexus-api/nexus/api/conversations.py`) | `sprawdz_przed_zleceniem` zatrzymuje zlecenie przed rozpoczęciem pracy; puste konto dostaje `402` z powodem |
| zakończony przebieg (`services/nexus-api/nexus/agent/runner.py`) | `obciaz` zgłasza koszt policzony ze zużycia modelu i dopłat za ciężkie narzędzia |
| `GET /api/payments/credits` | saldo dla widoku kredytów w interfejsie |

Pozostałe limity rozstrzyga `limity_uzytkownika()` (`services/nexus-api/nexus/payments/permissions.py`) na podstawie
planu z Home:

| Limit | Gdzie egzekwowany |
|---|---|
| `zadania_rownolegle` | przyjęcie wiadomości w rozmowie (`services/nexus-api/nexus/api/conversations.py`) — ponad limit odpowiedź `409` z nazwą planu |
| `przestrzen_mb` | przyjęcie pliku (`services/nexus-api/nexus/api/files.py`) i import z chmury do rozmowy (`services/nexus-api/nexus/api/modules/cloud.py`) — brak miejsca kończy się `413`; zajętość liczy `zajete_miejsce()` |
| `strony` | publikacja strony (sekcja „Limit opublikowanych stron”) |
| `automatyzacje`, `konta` | nigdzie — Nexus nie ma modułu automatyzacji ani kont zespołowych, więc katalog ich nie sprzedaje |

Dla limitów bez wpięcia zostaje `sprawdz_limit(database, rodzaj, wartosc, uzytkownik="")`, która zgłasza
`LimitPrzekroczony` (`status = 402`). Żadna odpowiedź ani komunikat błędu nie zdradza silnika ani kont
usługodawcy; pilnuje tego `services/nexus-api/tests/test_credits.py`.

## 4. Pułapy przebiegu

`DANACO_NEXUS_1_CEILING_RUN` (`klucz=wartość` po przecinku: `osobisty`, `probny`, `bez_limitu`, `*`) ogranicza
liczbę kredytów, które może zużyć jedno zadanie, niezależnie od salda. Podstawą jest zakres planu Osobisty,
mnożony przez krotność pracy agenta z planu w Home (`nexus_krotnosc_agenta`). Bez wpisu pułapu nie ma.
Kod: `services/nexus-api/nexus/payments/pitfalls.py`.

## 5. Limit opublikowanych stron

Kontrolę włącza `DANACO_NEXUS_1_PAGES_LIMITS`; bez wpisu publikacja działa bez limitu. Konto bez opłaconego planu nie
publikuje (klucz `probny`, domyślnie 0) — strona zostaje szkicem z podglądem. Sprawdzenie jest w jednym
miejscu (`sprawdz_publikacje`, `services/nexus-api/nexus/payments/publishing.py`); woła je trasa publikacji
(odmowa `402`) i narzędzie `site_publish`. Publikacje ponad limit po wygaśnięciu albo zmianie planu wycofuje
pętla procesu roboczego tylko na production (`DANACO_NEXUS_1_LOOPS_PRODUCTION`), po karencji
`DANACO_NEXUS_1_PAGES_GRACE_DAYS`; zostają strony najstarsze.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `KREDYTY.md` | przelicznik pracy na kredyty | zespół (git) | tak |
| `measurement-cart.md` | pomiar koszyka | zespół (git) | tak |

## Sprzątanie

Dokument poprawia się razem ze zmianą kodu w `services/nexus-api/nexus/payments/`; opis zakupu i planów należy do dokumentacji Nexus Home.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
