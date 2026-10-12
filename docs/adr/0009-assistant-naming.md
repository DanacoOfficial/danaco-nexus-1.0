---
status: partially superseded by ADR-0043 (the name "Nexus Copilot" is dropped; the assistant is "Asystent Nexus", technical identifiers stay `assistant`)
date: 2026-09-29
decision-makers: Nexus One Engineering
---

# ADR-0009. Nazwa „Nexus Copilot” — identyfikatory techniczne `assistant`

## Kontekst i problem

„Copilot” jest zarejestrowanym znakiem towarowym Microsoft (m.in. dla asystenta AI w Edge i Windows)
oraz GitHub (GitHub Copilot). Nexus One jest przeglądarką konkurującą bezpośrednio z Microsoft Edge,
w tej samej klasie towarów (oprogramowanie, usługi AI).

## Analiza ryzyka

| Czynnik | Ocena |
|---|---|
| Identyczność/podobieństwo znaku | wysoka — „Copilot” jest elementem dominującym nazwy |
| Podobieństwo towarów | identyczne (asystent AI w przeglądarce) |
| Renoma znaku | wysoka (kampanie Microsoft od 2023) |
| Prawdopodobieństwo sprzeciwu przy rejestracji znaku „Nexus Copilot” | wysokie |
| Koszt zmiany nazwy po wydaniu | wysoki, jeśli nazwa jest w kodzie, URL-ach, API |

Ryzyko jest istotne.

## Decyzja

- Kod, API, schematy bazy, URL-e wewnętrzne, nazwy pakietów i repozytoriów używają nazwy technicznej
  `assistant` (np. `nexus://assistant`, `/v1/assistant/chat`, tabela `assistant_conversations`).
  Wyjątek: nazwa repozytorium `nexus-copilot` pozostaje zgodna ze strukturą wymaganą w zleceniu —
  nie jest częścią produktu dostarczanego użytkownikowi.
- Nazwa marketingowa występuje wyłącznie w zasobach tekstowych (GRIT `.grd`/`.xtb`, pliki tłumaczeń portali)
  pod kluczem `IDS_NEXUS_ASSISTANT_PRODUCT_NAME` / `assistant.productName`. Zmiana nazwy = zmiana jednej
  wartości w tłumaczeniach.
- Przed publicznym wydaniem wymagana opinia rzecznika patentowego (wpis w `BLOCKERS.md`).

## Konsekwencje

- Dobre: zmiana nazwy nie wymaga refaktoryzacji ani migracji danych.
- Złe: rozbieżność nazwy repozytorium i identyfikatorów — udokumentowana w README repozytorium.
