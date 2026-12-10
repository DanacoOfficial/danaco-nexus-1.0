<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           contracts/family-organization/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Danaco Nexus 1.0 — Umowa rodzin, organizacji i zasad profilu Nexus One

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
| **Tytuł** | Umowa rodzin, organizacji i zasad profilu Nexus One |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | deweloper · zespoły Nexusa, Nexus Home i Nexus One |
| **Przeznaczenie** | Opisuje zasady profilu, które przeglądarka Nexus One bierze z Nexusa, oraz punkty wewnętrzne, którymi panel konta Nexus Home zarządza rodzinami i organizacjami |
| **Zakres** | `zasady-profilu`, `katalog-zasad`, punkty `/api/internal/accounts/{sub}/…` |
| **Poza zakresem** | dane synchronizacji (widok i czyszczenie) — [Umowa usuwania i widoku danych Sync](../sync/README.md) |
| **Dokument nadrzędny** | [Umowy między aplikacjami](../README.md) |
| **Dokumenty powiązane** | [Umowa usuwania i widoku danych Sync](../sync/README.md) · [Umowa Nexus z aplikacjami](../nexus-one/README.md) · [Umowa kont Nexus Home](../accounts/README.md) |
| **Źródła normatywne** | `contracts/family-organization/openapi.yaml` · `contracts/family-organization/testy/` · kod Nexusa (`DANACO_NEXUS_1_CODE`) i Nexus Home (`DANACO_NEXUS_1_HOME_CODE`) |
| **Zasada nadrzędna** | Panel konta woła wyłącznie Nexus Home; zaplecze Home woła Nexusa i serwer Sync przez pętlę zwrotną |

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

Opis (OpenAPI 3.1) trzech rzeczy: zasad profilu, które przeglądarka Nexus One bierze z Nexusa (`zasady-profilu`,
`katalog-zasad`), oraz punktów wewnętrznych `/api/internal/accounts/{sub}/…`, którymi panel konta Nexus Home zarządza
rodzinami i organizacjami w Nexusie. Dane synchronizacji (widok i czyszczenie) opisuje
[Umowa usuwania i widoku danych Sync](../sync/README.md).

Droga panelu (decyzja o zachowaniu zasady jednego konta w Home): panel konta jest stroną statyczną na sesji Home, więc
woła wyłącznie Home (`/api/account/family…`, `/api/account/organization…`, `/api/account/sync`), a zaplecze Home woła Nexusa
(rodziny, organizacje) i serwer Sync (dane synchronizacji) przez pętlę zwrotną z sekretami współdzielonymi.

```
przeglądarka (panel konta) ──► Nexus Home /api/account/* ──► Nexus /api/internal/accounts/{sub}/… (rodziny, organizacje)
                                        └─────────────────► serwer Sync /wewnetrzne/konta/{sub}/sync (dane synchronizacji)
```

Legenda: strzałki wskazują wywołania; przeglądarka klienta nie rozmawia z Nexusem ani z Sync w sprawie rodziny i
organizacji.

---

## 2. Kto korzysta

| Odbiorca | Rola |
|---|---|
| Nexus | udostępnia |
| Nexus Home | klient |
| Nexus One | przeglądarka i generator szablonów zasad dla administratorów IT |

---

## 3. Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `openapi.yaml` | specyfikacja umowy | ręcznie, razem ze zmianą w Nexusie i Home | tak |
| `.spectral.yaml` | reguły lintu specyfikacji (spectral) | ręcznie | tak |
| `pyproject.toml` | zależności testów zgodności | ręcznie | tak |
| `testy/` | testy specyfikacji i zgodności źródeł obu stron | ręcznie | tak |
| `.venv/` | środowisko testów | polecenie z rozdz. „Testy” | nie (w `.gitignore`) |
| `README.md` | ten opis | ręcznie | tak |

---

## 4. Testy

Testy czytają źródła Nexusa i Nexus Home (nie uruchamiają ich): zgodność tras, nagłówka sekretu, kształtu katalogu
zasad i nazw zasad składanych dla dziecka.

```bash
cd contracts/family-organization
uv venv .venv
uv pip install --python .venv/bin/python -r pyproject.toml
.venv/bin/pytest   # domyślnie nexus/ i nexus-home/ z korzenia monorepo; nadpisania: DANACO_NEXUS_1_CODE, DANACO_NEXUS_1_HOME_CODE
spectral lint openapi.yaml --fail-severity=warn
```

---

## 5. Sprzątanie

Środowisko `.venv/` można usunąć i odtworzyć. Zmiana umowy idzie razem ze zmianą w Nexusie i Home; zmianę łamiącą
sprawdza `oasdiff breaking <stara> openapi.yaml --fail-on ERR`.

---

## 6. Kryteria odbioru

| Warunek sprawdzalny | Sposób sprawdzenia |
|---|---|
| Trasy i nagłówek sekretu zgadzają się w Nexusie i Home | testy w `testy/` |
| Specyfikacja przechodzi lint | `spectral lint openapi.yaml --fail-severity=warn` |

---

*Koniec dokumentu. Umowa rodzin, organizacji i zasad profilu Nexus One — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Danaco Nexus 1.0 — platforma aplikacji · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
