# Silnik synchronizacji i protokół

## Klient (przeglądarka)

| Element | Ścieżka | Rola |
|---|---|---|
| Usługa | `components/sync/service/sync_service_impl.cc` | cykl życia, konfiguracja typów, stan |
| Uwierzytelnianie | `components/sync/service/sync_auth_manager.cc` | token dostępu z `IdentityManager` (scope chromesync) |
| Silnik | `components/sync/engine/sync_manager_impl.cc` | kolejka, cykle sync; ścieżka `/command/` doklejana do adresu serwera |
| Commit | `components/sync/engine/commit.cc` | wysyłanie zmian |
| Pobieranie | `components/sync/engine/get_updates_processor.cc` | `GET_UPDATES` z progress markerami |
| Procesor typów | `components/sync/model/client_tag_based_data_type_processor.h` | most model danych ↔ silnik, konflikty |
| Typy danych | `components/sync/base/data_type.h` | lista `DataType` i mapowanie na pola `EntitySpecifics` |
| Szyfrowanie | `components/sync/model/crypto/nigori.cc`, `components/sync/model/crypto/key_derivation_params.h` | klucze Nigori, custom passphrase (scrypt) |
| Adres serwera | `components/sync/base/sync_util.cc` (`GetSyncServiceURL`) | `--sync-url`, `--gaia-config`, domyślne adresy Google |
| Transport HTTP | `components/sync/engine/net/http_bridge.cc`, `components/sync/engine/net/url_translator.cc` | POST protobuf, parametry `client`, `client_id` |
| Serwer testowy | `components/sync/engine/loopback_server/loopback_server.cc` | referencyjna implementacja serwera (tryb lokalny) |

## Protokół

Definicje: `components/sync/protocol/sync.proto` (`ClientToServerMessage`, `ClientToServerResponse`,
`SyncEntity`, `CommitMessage`, `GetUpdatesMessage`), `components/sync/protocol/entity_specifics.proto`.
Żądanie: `POST <sync_url>/command/?client=Chromium&client_id=<cache_guid>`, ciało protobuf,
`Authorization: Bearer <token>`.

| Komenda | Semantyka |
|---|---|
| `COMMIT` | lista `SyncEntity` z `version` klienta; serwer odpowiada `EntryResponse` per element (`SUCCESS`, `CONFLICT`, `TRANSIENT_ERROR`) i nową wersją |
| `GET_UPDATES` | `from_progress_marker` per typ; odpowiedź: elementy z wersją > marker, nowy marker, `changes_remaining` |
| `CLEAR_SERVER_DATA` | usunięcie wszystkich danych konta i zmiana `store_birthday` |
| `store_birthday` | identyfikator „wcielenia” danych; zmiana zmusza klienta do pełnej resynchronizacji |

## Wnioski dla Nexus (ADR-0005, ADR-0013)

- Przekierowanie: łatka w `GetSyncServiceURL` zwraca adres Nexus z konfiguracji buildu (`nexus_sync_url` w GN)
  zamiast `kSyncServerUrl`; `--sync-url` zachowany dla testów.
- Uwierzytelnianie: łatka w `SyncAuthManager` pobiera token z `NexusAccountService` zamiast
  z `IdentityManager`/OAuth2 Google; konto podstawowe (`CoreAccountInfo`) tworzone z konta Nexus.
- Serwer implementuje semantykę `loopback_server.cc` (wersjonowanie, konflikty, birthday) na PostgreSQL.
