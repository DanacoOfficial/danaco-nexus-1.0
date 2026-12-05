<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0012-sync-module-placement.md -->
<!-- Responsibility:   Documents 0012-sync-module-placement.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Serwer Sync jako moduł konta w osobnym procesie

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Serwer Sync jako moduł konta w osobnym procesie |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-29) |
| **Odbiorcy** | deweloper · administrator usług |
| **Przeznaczenie** | Ustala miejsce serwera Sync w kodzie: moduł wspólnego projektu z fasadą konta, uruchamiany jako osobny proces. |
| **Zakres** | porównanie wariantów umiejscowienia, punkty wejścia, wspólna baza |
| **Poza zakresem** | protokół Sync — [Serwer protokołu Chromium Sync](0005-sync-protocol-server.md); wdrożenie kontenerów — [Stos etapu i wydania](../../../tools/nexus-one-stack/README.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Serwer protokołu Chromium Sync](0005-sync-protocol-server.md) · [Nexus Sync](../../architecture/nexus-one/sync.md) · [Stos etapu i wydania](../../../tools/nexus-one-stack/README.md) |
| **Źródła normatywne** | `sync/apps/api/src/main.ts` · `sync/apps/api/src/sync-main.ts` · `sync/apps/api/src/sync/` · `infrastruktura/deploy/stos/compose.yaml` |
| **Zasada nadrzędna** | Sync i fasada konta dzielą kod, bazę i klucze, a działają w osobnych procesach. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Rozważane warianty](#2-rozważane-warianty)
3. [Decyzja](#3-decyzja)
4. [Konsekwencje](#4-konsekwencje)

---

## 1. Kontekst i problem

Serwer Sync ([Serwer protokołu Chromium Sync](0005-sync-protocol-server.md)) potrzebuje tożsamości konta i urządzeń
oraz ma inny profil obciążenia niż fasada konta: częste, małe żądania protobuf i długie odpytywanie `GET_UPDATES`.

---

## 2. Rozważane warianty

| Kryterium | Moduł fasady konta, jeden proces | Moduł fasady konta, osobny punkt wejścia | Osobne repozytorium i usługa |
|---|---|---|---|
| Dostęp do kont i urządzeń | bezpośredni | bezpośredni (wspólny kod, osobny proces) | przez interfejs sieciowy |
| Niezależne skalowanie | nie | tak | tak |
| Transakcja „usuń konto i dane Sync” | jedna | jedna (ta sama baza, schemat `sync`) | rozproszona |
| Liczba repozytoriów | bez zmian | bez zmian | o jedno więcej |

---

## 3. Decyzja

Wybrano wariant środkowy: kod w `sync/apps/api/src/sync/` (schemat bazy `sync`) i dwa punkty wejścia:
`main.ts` (fasada konta Gaia, port `PORT`) oraz `sync-main.ts` (punkt `/chrome-sync/command`, port `SYNC_PORT`).
Oba procesy działają w osobnych kontenerach stosu Docker Compose (`account-api` i `account-sync`).
Tokeny dostępu są weryfikowane lokalnie przez JWKS, bez wywołań sieciowych.

---

## 4. Konsekwencje

- Skalowanie Sync jest niezależne od fasady konta, a usunięcie konta kasuje dane Sync w jednej transakcji
  ([Natychmiastowe usunięcie konta Nexus One](0070-immediate-account-erasure.md)).
- Wspólna baza oznacza, że obciążenie Sync wpływa na fasadę konta; łagodzi to osobna pula połączeń.

---

*Koniec dokumentu. Serwer Sync jako moduł konta w osobnym procesie — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
