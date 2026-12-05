<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus/compliance/isolation-accounts.md -->
<!-- Responsibility:   Documents isolation-accounts.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Izolacja kont

Konta, plany i konta próbne prowadzi Nexus Home. Nexus kasuje dane konta natychmiast po zdarzeniu Home o usunięciu konta.

Nexus obsługuje w jednej instalacji konto właściciela, konta klientów portalu i konta próbne.
Wszystkie mają tę samą sesję aplikacji i ten sam zestaw narzędzi agenta, więc rozdział danych
robi wyłącznie kod: warunek na `owner_id` w zapytaniu, przedrostek konta w ścieżce albo osobne
konto w usłudze zewnętrznej. Poniższa tabela wskazuje każde takie miejsce.

## Rozdział danych kont

| Obszar | Mechanizm rozdziału |
|---|---|
| Rozmowy, przebiegi, zdarzenia, zadania w toku | `owner_id` rozmowy |
| Pliki (API, moduł Pliki) | `owner_id` pliku |
| Pliki widziane przez narzędzia (`FileService`) | `owner_id` pliku sprawdzany przy każdym otwarciu; wyniki narzędzi zapisują się na konto wywołującego |
| Chmura — moduł Pliki | `/Konta/<owner>` w koncie technicznym |
| Chmura — kosz | kosz ograniczony do plików konta |
| Chmura — narzędzia agenta (`cloud_*`) | korzeń ograniczony do katalogu konta |
| Chmura — synchronizacja i SSO | własne konto `nexus-<owner>` dla planów z synchronizacją |
| Kalendarz — wydarzenia | przedrostek `konto-<owner>-` |
| Kalendarz — CalDAV | plany Pro i Grupa: kalendarze w koncie `nexus-<owner>` z własnym loginem; pozostałe: konto techniczne |
| Baza wiedzy i badania — API modułu | `owner_id` kolekcji (źródła, notatki) i `owner_id` rozmowy (badania); warunek konta na każdej trasie `api/modules/research.py`, cudzy zasób daje 404 |
| Baza wiedzy — narzędzia agenta | kolekcje, źródła i notatki tylko konta wywołującego |
| Baza wiedzy — indeks wektorowy | `owner_id` w ładunku wpisu; wpisy bez właściciela odbudowuje `nexus-cli.sh przeindeksuj-wiedze` |
| Poczta — skrzynki | plik konfiguracji konta |
| Działania oczekujące (szkice maili, usunięcia wydarzeń) | kolumna `owner_id`; kontrola w liście, odczycie i zatwierdzeniu |
| Powiadomienia push | subskrypcje konta; tytuł rozmowy trafia wyłącznie na urządzenia jej właściciela |
| Tryb Kod — projekty | wykaz właścicieli projektów |
| Strony | właściciel w metadanych |
| Zadania modułów twórczych | właściciel zadania; stan i anulowanie tylko dla konta zlecającego |
| Usunięcie konta | kasuje logowanie, dane i sesję aplikacji |
| Konta próbne | znikają po dwóch dniach, zgodnie z obietnicą portalu |

## Zasada

Każde nowe narzędzie agenta, tabela i punkt API, które dotykają danych, dostają konto
w tym samym kroku, w którym powstają: `ctx.owner_id` w narzędziu, `owner_id` w modelu
(z rewizją Alembic w `services/nexus-api/nexus/migrations/versions`), `require_session(...).owner_id` w API. Test
izolacji zakłada dwa konta i sprawdza, że drugie nie widzi niczego z pierwszego —
wzór w `services/nexus-api/tests/test_isolation_accounts.py`, `test_cloud.py`, `test_research.py`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
