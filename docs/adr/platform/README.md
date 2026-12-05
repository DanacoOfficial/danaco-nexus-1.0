<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/platform/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Danaco Nexus 1.0 — Decyzje architektoniczne platformy

| | |
|---|---|
| **Produkt** | Danaco Nexus 1.0 |
| **Rodzaj** | Platforma aplikacji: Nexus, Nexus Home, Nexus One, Nexus Mail i usługi wspólne |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-11-15 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Decyzje architektoniczne platformy |
| **Klasa dokumentu** | Zapis decyzji |
| **Odbiorcy** | deweloper platformy · koordynator wdrożeń |
| **Przeznaczenie** | Zbiera zapisy decyzji warstwy wspólnej: bramy Caddy, umów między aplikacjami i wydań |
| **Katalog** | `docs/architecture/nexus/adr` |
| **Poza zakresem** | decyzje Nexusa, Nexus Home, Nexus One i Nexus Mail — prowadzą je własne serie w katalogach tych aplikacji |
| **Zasada nadrzędna** | Zapis decyzji nie zmienia decyzji Danaco Official: opisuje, jak została wykonana |

---

## Spis treści

1. [Cel](#1-cel)
2. [Wykaz](#2-wykaz)
3. [Zasady prowadzenia](#3-zasady-prowadzenia)
4. [Kryteria odbioru](#4-kryteria-odbioru)

---

## 1. Cel

Jedno miejsce dla zapisów decyzji warstwy wspólnej platformy. Numeracja zaczyna się od 0052 (rezerwacja dla repozytorium głównego;
repozytoria aplikacji prowadzą własne serie, więc ten sam numer w `nexus-one/docs/adr` albo `nexus-mail/dokumentacja/adr` oznacza
inną decyzję). Zapisy przeniesiono 15.11.2026 z gałęzi `realizacja-caddy` (łatki 43 i 52) ze ścieżkami zgodnymi z gałęzią `main`.

---

## 2. Wykaz

| Plik | Decyzja | Status |
|---|---|---|
| `0052-linux-package-repository-not-public.md` | repozytorium apt i dnf Nexus One zamknięte w bramie (404) do wydania Linuksa; instalatory Windows bez odmowy; strona Nexus One: ADR-0078 Nexus One | przyjęta |
| `0053-one-assistant-per-user.md` | umowa asystenta: wspólna pamięć per `sub`, pole `zrodlo`, izolacja między kontami, rozmowy z Nexus Mail zapisywane na koncie | przyjęta |
| `README.md` | ten opis | — |

---

## 3. Zasady prowadzenia

| Zasada | Treść |
|---|---|
| Nazwa pliku | `NNNN-<opis-po-angielsku>.md`, numer kolejny po najwyższym w katalogu |
| Nagłówek zapisu | `Status`, `Data`, `Dotyczy` (ścieżki bezwzględne plików, których decyzja dotyczy) |
| Zapis nieaktualny | zmienia się pole `Status` (na przykład „zastąpiona przez ADR-NNNN”); pliku się nie usuwa |
| Nowy zapis | dopisuje się wiersz w rozdz. 2 w tej samej zmianie |

---

## 4. Kryteria odbioru

| Warunek | Sprawdzenie |
|---|---|
| Każdy plik `NNNN-*.md` ma wiersz w wykazie | `for f in docs/architecture/nexus/adr/[0-9]*.md; do grep -q "$(basename "$f")" docs/architecture/nexus/adr/README.md \|\| echo "$f"; done` prowadzi do brak wyjścia |
| Numery nie powtarzają się | `ls docs/architecture/nexus/adr \| grep -oE '^[0-9]{4}' \| sort \| uniq -d` prowadzi do brak wyjścia |

---

*Danaco Nexus 1.0 — platforma aplikacji · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
