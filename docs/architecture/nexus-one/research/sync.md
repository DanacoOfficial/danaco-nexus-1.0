<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/research/sync.md -->
<!-- Responsibility:   Documents sync.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Badanie Chromium: synchronizacja i protokół

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-11-15 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Badanie Chromium: synchronizacja i protokół |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper |
| **Przeznaczenie** | Zbiera elementy klienta Sync Chromium i protokół, który implementuje serwer Nexus Sync, oraz wnioski dla nakładki. |
| **Zakres** | elementy klienta, komendy protokołu, wnioski dla Nexus |
| **Poza zakresem** | implementacja serwera — [Nexus Sync](../sync.md); decyzje — [Serwer protokołu Chromium Sync](../../../adr/nexus-one/0005-sync-protocol-server.md) |
| **Dokument nadrzędny** | [Badania kodu Chromium](README.md) |
| **Dokumenty powiązane** | [Serwer protokołu Chromium Sync](../../../adr/nexus-one/0005-sync-protocol-server.md) · [Uwierzytelnianie przeglądarki przez punkty zgodne z Gaia](../../../adr/nexus-one/0019-browser-authentication.md) · [Nexus Sync](../sync.md) |
| **Źródła normatywne** | drzewo Chromium 157.0.8103.78 (`components/sync/`; ścieżki sprawdzone 2026-11-15, opis mechanizmów z badania wersji 154.0.8037.57) · `services/nexus-one-sync/proto/chromium/REVISION` |
| **Zasada nadrzędna** | Serwer implementuje semantykę referencyjnego serwera `loopback_server.cc`: wersjonowanie, konflikty i `store_birthday`. |

---

## Spis treści

1. [Klient (przeglądarka)](#1-klient-przeglądarka)
2. [Protokół](#2-protokół)
3. [Wnioski dla Nexus](#3-wnioski-dla-nexus)

---

## 1. Klient (przeglądarka)

| Element | Ścieżka | Rola |
|---|---|---|
| Usługa | `components/sync/service/sync_service_impl.cc` | cykl życia, konfiguracja typów, stan |
| Uwierzytelnianie | `components/sync/service/sync_auth_manager.cc` | token dostępu z `IdentityManager` (zakres chromesync) |
| Moduł synchronizacji (engine) | `components/sync/engine/sync_manager_impl.cc` | kolejka, cykle synchronizacji; ścieżka `/command/` doklejana do adresu serwera |
| Zatwierdzanie | `components/sync/engine/commit.cc` | wysyłanie zmian |
| Pobieranie | `components/sync/engine/get_updates_processor.cc` | `GET_UPDATES` ze znacznikami postępu |
| Procesor typów | `components/sync/model/client_tag_based_data_type_processor.h` | most między modelem danych a modułem synchronizacji, konflikty |
| Typy danych | `components/sync/base/data_type.h` | lista `DataType` i mapowanie na pola `EntitySpecifics` |
| Szyfrowanie | `components/sync/model/crypto/nigori.cc`, `components/sync/model/crypto/key_derivation_params.h` | klucze Nigori, hasło synchronizacji (scrypt) |
| Adres serwera | `components/sync/base/sync_util.cc` (`GetSyncServiceURL`) | `--sync-url`, `--gaia-config`, domyślne adresy Google |
| Transport HTTP | `components/sync/engine/net/http_bridge.cc`, `components/sync/engine/net/url_translator.cc` | POST protobuf, parametry `client` i `client_id` |
| Serwer referencyjny | `components/sync/engine/loopback_server/loopback_server.cc` | referencyjna implementacja serwera (tryb lokalny) |

---

## 2. Protokół

Definicje: `components/sync/protocol/sync.proto` (`ClientToServerMessage`, `ClientToServerResponse`, `SyncEntity`, `CommitMessage`, `GetUpdatesMessage`) i
`components/sync/protocol/entity_specifics.proto`. Żądanie: `POST <sync_url>/command/?client=Chromium&client_id=<cache_guid>`, ciało protobuf,
`Authorization: Bearer <token>`.

| Komenda | Semantyka |
|---|---|
| `COMMIT` | lista `SyncEntity` z `version` klienta; serwer odpowiada `EntryResponse` na element (`SUCCESS`, `CONFLICT`, `TRANSIENT_ERROR`) i nową wersją |
| `GET_UPDATES` | `from_progress_marker` na typ; odpowiedź: elementy z wersją większą niż znacznik, nowy znacznik, `changes_remaining` |
| `CLEAR_SERVER_DATA` | usunięcie wszystkich danych konta i zmiana `store_birthday` |
| `store_birthday` | identyfikator „wcielenia” danych; zmiana zmusza klienta do pełnej ponownej synchronizacji |

---

## 3. Wnioski dla Nexus

- Przekierowanie: łatka `GetSyncServiceURL` zwraca adres Nexus z konfiguracji budowy (`nexus_sync_url` w GN) zamiast adresu Google; `--sync-url` zostaje dla testów
  ([Przełączniki adresów usług Nexus w czasie uruchomienia](../../../adr/nexus-one/0034-service-endpoint-switches.md)).
- Uwierzytelnianie: moduł synchronizacji pobiera token z `IdentityManager`, a konto trafia tam przez punkty zgodne z Gaia i wymianę tokenu Nexus Home
  ([Uwierzytelnianie przeglądarki przez punkty zgodne z Gaia](../../../adr/nexus-one/0019-browser-authentication.md)); `SyncAuthManager` nie jest zmieniany.
- Serwer implementuje semantykę `loopback_server.cc` (wersjonowanie, konflikty, `store_birthday`) na PostgreSQL.
- Definicje protokołu w `services/nexus-one-sync/proto/chromium/` pochodzą z Chromium 157.0.8103.78 (`proto/chromium/REVISION`, odświeżone
  2026-11-15 skryptem `services/nexus-one-sync/scripts/sync-proto.sh`); ścieżki tego dokumentu sprawdzono na drzewie 157.0.8103.78, opis mechanizmów pochodzi z badania wersji 154.0.8037.57.

---

*Koniec dokumentu. Badanie Chromium: synchronizacja i protokół — Stan wdrożenia, wersja 1.0, 2026-11-15.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
