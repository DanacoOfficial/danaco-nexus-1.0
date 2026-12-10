<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           contracts/sync/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Danaco Nexus 1.0 — Umowa usuwania i widoku danych Sync Nexus One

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
| **Tytuł** | Umowa usuwania i widoku danych Sync Nexus One |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | deweloper · zespoły Nexus Home i Nexus One |
| **Przeznaczenie** | Opisuje trasy wewnętrzne serwera Sync, które woła Nexus Home przez pętlę zwrotną ze współdzielonymi sekretami |
| **Zakres** | usunięcie danych konta usuniętego w Home, widok i czyszczenie danych Sync w panelu konta, odbiornik zdarzeń konta Home |
| **Poza zakresem** | zdarzenia konta w pełnym brzmieniu — [Umowa kont Nexus Home](../accounts/README.md); wylogowanie jednokrotne — odbiorcą jest konto Nexus One, opis w umowie kont |
| **Dokument nadrzędny** | [Umowy między aplikacjami](../README.md) |
| **Dokumenty powiązane** | [Umowa kont Nexus Home](../accounts/README.md) · [Umowa rodzin i organizacji](../family-organization/README.md) |
| **Źródła normatywne** | `contracts/sync/openapi.yaml` · `contracts/sync/testy/` · `nexus_accounts/sync_deletion.py` · `nexus_accounts/app_events.py` · `services/nexus-one-sync/src/sync/internal.controller.ts` |
| **Zasada nadrzędna** | Pola `x-stan`, `x-potwierdzenia` i `x-limit-czasu-s` przy operacjach są wiążące dla klienta |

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

Opis (OpenAPI 3.1) tras wewnętrznych serwera Sync Nexus One, które woła Nexus Home przez pętlę zwrotną ze
współdzielonym sekretem. Pliki sekretów obu stron i adresy etapów są w opisie specyfikacji.

| Trasa | Do czego | Nagłówek sekretu |
|---|---|---|
| `POST /wewnetrzne/konta/{sub}/usun` | usunięcie konta i wszystkich danych konta usuniętego w Home, razem z dziennikiem audytowym; 204 także przy powtórzeniu | `X-Nexus-One-Sekret` |
| `GET` i `DELETE /wewnetrzne/konta/{sub}/sync` | widok i czyszczenie danych Sync w panelu konta | `X-Nexus-One-Sekret` |
| `POST /wewnetrzne/zdarzenia-konta` | odbiornik zdarzeń konta Home: `konto_usuniete` prowadzi do 204; `dane_ponad_plan_do_usuniecia` prowadzi do 200 `{wykonano: false}`, bo dane Sync nie wymagają płatnego planu | `X-Nexus-Sekret` (osobny sekret zdarzeń) |

---

## 2. Kto korzysta

| Odbiorca | Rola |
|---|---|
| Nexus Home | klient |
| Serwer Sync Nexus One | udostępnia trasy |
| Publiczny serwer Caddy | odpowiada 404 na `/nexus-one2/sync/wewnetrzne/*` |

---

## 3. Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `openapi.yaml` | specyfikacja umowy | ręcznie, razem ze zmianą w Home i Sync | tak |
| `.spectral.yaml` | reguły lintu specyfikacji (spectral) | ręcznie | tak |
| `pyproject.toml` | zależności testów zgodności | ręcznie | tak |
| `testy/` | testy specyfikacji i zgodności źródeł obu stron | ręcznie | tak |
| `.venv/` | środowisko testów | polecenie z rozdz. „Testy” | nie (w `.gitignore`) |
| `README.md` | ten opis | ręcznie | tak |

---

## 4. Testy

Testy czytają źródła Nexus Home (`DANACO_NEXUS_1_HOME_CODE`) i serwera Sync (`DANACO_NEXUS_1_ONE_CODE`), nie uruchamiają ich.

```bash
cd contracts/sync
uv venv .venv
uv pip install --python .venv/bin/python -r pyproject.toml
.venv/bin/pytest
spectral lint openapi.yaml --fail-severity=warn
```

---

## 5. Sprzątanie

Środowisko `.venv/` można usunąć i odtworzyć. Zmianę łamiącą sprawdza `oasdiff breaking <stara> openapi.yaml --fail-on ERR`.

---

## 6. Kryteria odbioru

| Warunek sprawdzalny | Sposób sprawdzenia |
|---|---|
| Nagłówki sekretów są zgodne po obu stronach | `testy/test_umowa_sync.py` |
| Odbiornik zdarzeń sprawdza sekret przed treścią | `testy/test_umowa_sync.py` (kolejność w kontrolerze) |
| Specyfikacja przechodzi lint | `spectral lint openapi.yaml --fail-severity=warn` |

---

*Koniec dokumentu. Umowa usuwania i widoku danych Sync Nexus One — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Danaco Nexus 1.0 — platforma aplikacji · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
