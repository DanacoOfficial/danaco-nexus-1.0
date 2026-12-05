<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0029-update-server.md -->
<!-- Responsibility:   Documents 0029-update-server.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Serwer aktualizacji: Omaha 4 z CUP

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
| **Tytuł** | Serwer aktualizacji: Omaha 4 z CUP |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-30) |
| **Odbiorcy** | deweloper · administrator usług · wydawca przeglądarki |
| **Przeznaczenie** | Ustala budowę serwera aktualizacji dla Nexus Updater: lekka usługa Node z podpisem odpowiedzi CUP. |
| **Zakres** | wybór technologii serwera, podpis CUP, wybór klucza po stronie klienta, format pakietów |
| **Poza zakresem** | mechanizm aktualizacji na platformach — [Nexus Updater](0007-updater.md); eksploatacja serwera — [Serwer aktualizacji Nexus One](../../../services/nexus-one-update-server/README.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Nexus Updater](0007-updater.md) · [Warstwa serwerowa: NestJS, PostgreSQL, Valkey](0006-backend-nestjs-postgres-redis.md) · [Serwer aktualizacji Nexus One](../../../services/nexus-one-update-server/README.md) · Blokady |
| **Źródła normatywne** | `infrastruktura/update-server/src/` · `przegladarka/patches/080-updater.patch` · `przegladarka/build/config/nexus_services.gni` |
| **Zasada nadrzędna** | Odpowiedzi serwera aktualizacji są podpisane CUP, a klient wybiera klucz według hosta serwera. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

`//chrome/updater` wymaga serwera Omaha 4 (JSON) z podpisem CUP odpowiedzi. Ten sam kod klienta
(`components/update_client`) sprawdza aktualizacje rozszerzeń ze sklepu Chrome Web Store, podpisane kluczem Google, więc
klucz nie może zostać podmieniony globalnie.

---

## 2. Decyzja

1. `infrastruktura/update-server` to usługa na `node:http` z walidacją `zod`, bez NestJS: kilka tras, brak bazy,
   katalog wydań jako plik JSON przeładowywany sygnałem `SIGHUP`. NestJS zostaje dla usług z kontami, bazą i OpenAPI
   ([Warstwa serwerowa: NestJS, PostgreSQL, Valkey](0006-backend-nestjs-postgres-redis.md)); tu jego koszt nie daje korzyści.
2. CUP: ECDSA P-256, podpis `SHA256(SHA256(żądanie) | SHA256(odpowiedź) | cup2key)` jak w
   `components/client_update_protocol/cup.cc`; serwer trzyma wszystkie wersje kluczy (`CUP_KEYS`).
3. Klient: łatka `request_sender.cc` wybiera klucz według hosta: `nexus_update_check_url` używa klucza Nexus
   (`nexus_cup_public_key`), pozostałe serwery klucza upstream (sklep z rozszerzeniami, komponenty).
4. Pakiety: CRX3 z instalatorem (`crx3.path` i `arguments`), łatki `zucchini` dla wersji w pamięci podręcznej klienta,
   kanały `stable ⊂ beta ⊂ dev`, wycofanie tylko z `rollback_allowed` i prefiksem wersji.

---

## 3. Konsekwencje

- Wydanie publikuje CRX3 i łatki w katalogu wydań serwera i dopisuje wpis do katalogu Omaha
  ([Serwer aktualizacji Nexus One](../../../services/nexus-one-update-server/README.md)).
- Klucz produkcyjny CUP powstał w magazynie sekretów serwera; klucz deweloperski leży lokalnie poza repozytorium
  (Blokady).
- Raporty awarii i dzienniki zdarzeń trafiają na wolumen; dalsze przetwarzanie należy do platformy.

---

*Koniec dokumentu. Serwer aktualizacji: Omaha 4 z CUP — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
