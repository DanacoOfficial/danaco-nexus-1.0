# ADR-0012. Nazwa „Copilot” — identyfikator techniczny `assistant`

| | |
|---|---|
| **Status** | przyjęta |
| **Data** | 2026-09-29 |

## Kontekst

„Copilot” jest znakiem towarowym Microsoft (Microsoft Copilot, GitHub Copilot) zarejestrowanym
m.in. w klasach 9 i 42 (oprogramowanie, SaaS). Użycie w nazwie produktu pocztowego — tej samej
kategorii co Outlook — niesie ryzyko sprzeciwu i konieczności zmiany nazwy.

## Rozważone warianty

| Kryterium | „Nexus Mail Copilot” w kodzie i UI | Identyfikator `assistant` w kodzie, nazwa marketingowa w jednym miejscu |
|---|---|---|
| Koszt zmiany nazwy | refaktoryzacja, migracje, API | zmiana jednego klucza i18n i dokumentów |

## Decyzja

W kodzie, API, nazwach pakietów, tabelach i zdarzeniach: `assistant`. Nazwa wyświetlana pochodzi
wyłącznie z klucza i18n `product.assistantName` (obecnie „Nexus Mail Copilot”). Repozytorium
`nexus-mail-copilot` zachowuje nazwę ze zlecenia; pakiet npm i usługa nazywają się `assistant`.
Przed publicznym startem: badanie zdolności rejestrowej znaku (EUIPO, UPRP) — `dokumentacja/blokady.md`.
