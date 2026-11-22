<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Płatności i limity planu w Nexusie

| | |
|---|---|
| **Przeniesienie** | Plany, subskrypcje Stripe, faktury, kupony, grupy i księga kredytów prowadzi Nexus Home: kod `nexus-home/backend/nexus_home/platnosci/`, opis `nexus-home/dokumentacja/platnosci/README.md`. Treść wiążąca cennika (nazwy, zakresy, przydziały kredytów, limity) jest w `KATALOG` w `plany.py` Home. |
| **Zakres tego dokumentu** | To, co zostało w Nexusie: cennik pracy i obciążenie (`backend/nexus/platnosci/kredyty.py`), pułapy przebiegu (`pulapy.py`), egzekwowanie limitów podanych przez Home (`uprawnienia.py`), limit opublikowanych stron (`publikacja.py`) oraz trasy `backend/nexus/api/modules/platnosci.py`. |
| **Kredyty** | [`KREDYTY.md`](KREDYTY.md) — przelicznik pracy na kredyty i zasady naliczania. |
| **Testy** | `backend/tests/test_kredyty.py`, `backend/tests/test_cennik_kredytow.py` |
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
| limity planu konta | Home podaje je Nexusowi (`/api/dostep/konta/{id}/rozliczenie`); dane od klienta nigdy nie są podstawą |
| cennik pracy agenta (ile kredytów kosztuje przebieg) i zgłoszenie obciążenia | Nexus (`kredyty.py`), księgowanie w Home |
| zatrzymanie zlecenia przy pustym saldzie, liczba zadań naraz, przestrzeń konta, limit stron | Nexus |
| dokumenty prawne (regulamin, polityka prywatności, cookies) | Nexus Home |

Nexus nie rozmawia ze Stripe i nie ma tabel płatności.

## 2. Trasy Nexusa

| Trasa | Działanie |
|---|---|
| `GET /api/platnosci/kredyty` | saldo, sumy i ostatnie zmiany konta (z Home) |
| `GET /api/platnosci/subskrypcja` | plan i stan subskrypcji konta (z Home) |
| `GET /api/platnosci/cennik` | publiczny cennik Home dla strony produktu, pamiętany krótko; do limitów dopisany jest `NEXUS_UPLOAD_LIMIT_MB` (rozmiar jednego pliku jest ustawieniem serwera, wspólnym dla planów) |

## 3. Limity planu: kredyty i reszta katalogu

Najważniejszym limitem jest przydział kredytów — rozstrzyga, ile pracy konto wykona między odnowieniami
([`KREDYTY.md`](KREDYTY.md)).

| Gdzie | Co się dzieje |
|---|---|
| `POST /api/conversations/{id}/messages` (`backend/nexus/api/conversations.py`) | `sprawdz_przed_zleceniem` zatrzymuje zlecenie przed rozpoczęciem pracy; puste konto dostaje `402` z powodem |
| zakończony przebieg (`backend/nexus/agent/runner.py`) | `obciaz` zgłasza koszt policzony ze zużycia modelu i dopłat za ciężkie narzędzia |
| `GET /api/platnosci/kredyty` | saldo dla widoku kredytów w interfejsie |

Pozostałe limity rozstrzyga `limity_uzytkownika()` (`backend/nexus/platnosci/uprawnienia.py`) na podstawie
planu z Home:

| Limit | Gdzie egzekwowany |
|---|---|
| `zadania_rownolegle` | przyjęcie wiadomości w rozmowie (`backend/nexus/api/conversations.py`) — ponad limit odpowiedź `409` z nazwą planu |
| `przestrzen_mb` | przyjęcie pliku (`backend/nexus/api/files.py`) i import z chmury do rozmowy (`backend/nexus/api/modules/cloud.py`) — brak miejsca kończy się `413`; zajętość liczy `zajete_miejsce()` |
| `strony` | publikacja strony (sekcja „Limit opublikowanych stron”) |
| `automatyzacje`, `konta` | nigdzie — Nexus nie ma modułu automatyzacji ani kont zespołowych, więc katalog ich nie sprzedaje |

Dla limitów bez wpięcia zostaje `sprawdz_limit(database, rodzaj, wartosc, uzytkownik="")`, która zgłasza
`LimitPrzekroczony` (`status = 402`). Żadna odpowiedź ani komunikat błędu nie zdradza silnika ani kont
usługodawcy; pilnuje tego `backend/tests/test_kredyty.py`.

## 4. Pułapy przebiegu

`NEXUS_PULAP_PRZEBIEGU` (`klucz=wartość` po przecinku: `osobisty`, `probny`, `bez_limitu`, `*`) ogranicza
liczbę kredytów, które może zużyć jedno zadanie, niezależnie od salda. Podstawą jest zakres planu Osobisty,
mnożony przez krotność pracy agenta z planu w Home (`nexus_krotnosc_agenta`). Bez wpisu pułapu nie ma.
Kod: `backend/nexus/platnosci/pulapy.py`.

## 5. Limit opublikowanych stron

Kontrolę włącza `NEXUS_STRONY_LIMITY`; bez wpisu publikacja działa bez limitu. Konto bez opłaconego planu nie
publikuje (klucz `probny`, domyślnie 0) — strona zostaje szkicem z podglądem. Sprawdzenie jest w jednym
miejscu (`sprawdz_publikacje`, `backend/nexus/platnosci/publikacja.py`); woła je trasa publikacji
(odmowa `402`) i narzędzie `site_publish`. Publikacje ponad limit po wygaśnięciu albo zmianie planu wycofuje
pętla procesu roboczego tylko na production (`NEXUS_PETLE_PRODUKCYJNE`), po karencji
`NEXUS_STRONY_KARENCJA_DNI`; zostają strony najstarsze.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `KREDYTY.md` | przelicznik pracy na kredyty | zespół (git) | tak |
| `pomiar-koszyka.md` | pomiar koszyka | zespół (git) | tak |

## Sprzątanie

Dokument poprawia się razem ze zmianą kodu w `backend/nexus/platnosci/`; opis zakupu i planów należy do dokumentacji Nexus Home.
