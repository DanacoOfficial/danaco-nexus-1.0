<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           contracts/nexus-one/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Danaco Nexus 1.0 — Umowa Nexus z aplikacjami (Nexus One)

| | |
|---|---|
| **Produkt** | Danaco Nexus 1.0 |
| **Rodzaj** | Platforma aplikacji: Nexus, Nexus Home, Nexus One, Nexus Mail i usługi wspólne |
| **Opis** | Platforma łączy asystenta pracy z agentem AI (Nexus), konta, plany i płatności (Nexus Home), przeglądarkę (Nexus One) oraz pocztę (Nexus Mail) w jednym koncie. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Umowa Nexus z aplikacjami (Nexus One) |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | deweloper · zespoły Nexusa i Nexus One |
| **Przeznaczenie** | Opisuje trasy API Nexusa, które przeglądarka Nexus One wywołuje tokenem dostępu Nexus Home |
| **Zakres** | uprawnienia konta, zasady profilu, dostęp WebDAV urządzenia do chmury, wydarzenia kalendarza, rozmowy i przebiegi asystenta (strumień SSE), pliki konta, kolejność sprawdzeń, kody odmów 402, tabela zakresów |
| **Poza zakresem** | asystent w Nexus Mail — [Umowa asystenta](../assistant/README.md); logowanie i tokeny — [Umowa kont Nexus Home](../accounts/README.md); zasady rodzin i organizacji — [Umowa rodzin i organizacji](../family-organization/README.md) |
| **Dokument nadrzędny** | [Umowy między aplikacjami](../README.md) |
| **Dokumenty powiązane** | [Umowa asystenta](../assistant/README.md) · [Umowa kont Nexus Home](../accounts/README.md) · [Umowa rodzin i organizacji](../family-organization/README.md) |
| **Źródła normatywne** | `contracts/nexus-one/openapi.yaml` · `contracts/nexus-one/testy/` · routery Nexusa (`DANACO_NEXUS_1_CODE`) · kod Nexus Home (`DANACO_NEXUS_1_HOME_CODE`) · kod przeglądarki (`DANACO_NEXUS_1_ONE_CODE`) |
| **Zasada nadrzędna** | Pole `x-stan` oddziela to, co działa w Nexusie, od propozycji; `x-klient` mówi, czy przeglądarka już wywołuje punkt |

---

## Spis treści

1. [Cel](#1-cel)
2. [Kto korzysta](#2-kto-korzysta)
3. [Wykaz](#3-wykaz)
4. [Testy](#4-testy)
5. [Sprzątanie](#5-sprzątanie)
6. [Kryteria odbioru](#6-kryteria-odbioru)

---

## 1. Cel

Opis (OpenAPI 3.1) tras API Nexusa, które przeglądarka Nexus One wywołuje tokenem dostępu Nexus Home
(`Authorization: Bearer`, odbiorca `nexus-api`).

| Obszar | Trasy |
|---|---|
| uprawnienia konta | `/api/nexus-one/permissions` |
| zasady profilu | zasady profilu przeglądarki |
| dostęp WebDAV urządzenia do chmury | WebDAV urządzenia |
| kalendarz | następne wydarzenia i dodanie wydarzenia (zakres `nexus.calendar`) |
| asystent | rozmowy i przebiegi (`/api/conversations`, `/api/runs`, strumień SSE) |
| pliki konta | `/api/cloud/*` |

Specyfikacja zawiera też kolejność sprawdzeń (token, zakres, plan, zasób), kody odmów 402 i tabelę zakresów. Pole
`x-stan` oddziela to, co działa w Nexusie, od propozycji, a `x-klient` mówi, czy przeglądarka już wywołuje punkt
(`przeglądarka`), czy punkt czeka na klienta (`brak`). Kształty odpowiedzi `/api/cloud/*` poza wpisem, listą, miejscem,
koszem, wersjami i linkami są opisane ogólnie (obiekt dowolny).

---

## 2. Kto korzysta

| Odbiorca | Rola |
|---|---|
| Nexus | udostępnia |
| Nexus One (przeglądarka) | klient |
| Nexus Mail | rozmowy z asystentem prowadzi też Nexus Mail; jego użycie opisuje [Umowa asystenta](../assistant/README.md) |

Logowanie i tokeny: [Umowa kont Nexus Home](../accounts/README.md); zasady organizacji i rodzin składane do
`zasady-profilu`: [Umowa rodzin i organizacji](../family-organization/README.md).

---

## 3. Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `openapi.yaml` | specyfikacja umowy | ręcznie, razem ze zmianą w Nexusie i przeglądarce | tak |
| `.spectral.yaml` | reguły lintu specyfikacji (spectral) | ręcznie | tak |
| `pyproject.toml` | zależności testów zgodności | ręcznie | tak |
| `testy/` | testy specyfikacji i zgodności źródeł obu stron | ręcznie | tak |
| `.venv/` | środowisko testów | polecenie z rozdz. „Testy” | nie (w `.gitignore`) |
| `README.md` | ten opis | ręcznie | tak |

---

## 4. Testy

Testy czytają źródła Nexusa (`nexus/`), Nexus Home (`nexus-home/`) i Nexus One (`nexus-one/`) z korzenia monorepo (opcjonalne
nadpisania: `DANACO_NEXUS_1_CODE`, `DANACO_NEXUS_1_HOME_CODE`, `DANACO_NEXUS_1_ONE_CODE`), nie uruchamiają ich: zgodność tras i zakresów z routerami, kody odmów, ograniczenia pól, zdarzenia strumienia i obecność wywołań w
kodzie przeglądarki.

Trasa `GET /api/nexus-one/directory-rules` leży w routerze Nexus One, ale jej właścicielem jest umowa `rodzina-firma/`
(`pobierzKatalogZasad`): tej umowy nie duplikuje, a test tras odejmuje od tras kodu operacje umowy `rodzina-firma`.

```bash
cd contracts/nexus-one
uv venv .venv
uv pip install --python .venv/bin/python -r pyproject.toml
.venv/bin/pytest
spectral lint openapi.yaml --fail-severity=warn
```

---

## 5. Sprzątanie

Środowisko `.venv/` można usunąć i odtworzyć. Zmiana umowy idzie razem ze zmianą w Nexusie i przeglądarce; zmianę
łamiącą sprawdza `oasdiff breaking <stara> openapi.yaml --fail-on ERR`.

---

## 6. Kryteria odbioru

| Warunek sprawdzalny | Sposób sprawdzenia |
|---|---|
| Trasy i zakresy zgadzają się z routerami Nexusa | testy w `testy/` |
| Wywołania z kodu przeglądarki są w specyfikacji | testy w `testy/` |
| Specyfikacja przechodzi lint | `spectral lint openapi.yaml --fail-severity=warn` |

---

*Koniec dokumentu. Umowa Nexus z aplikacjami (Nexus One) — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Danaco Nexus 1.0 — platforma aplikacji · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
