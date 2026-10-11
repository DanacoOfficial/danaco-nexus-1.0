# Model danych usług

> **Stan od 11.10.2026 (ADR-0041, ADR-0043, ADR-0051, ADR-0062):** schematy `cloud` i `assistant` opisują usługi wycofane
> (opis historyczny). W schemacie `account` żyją: powiązania z kontem Home, urządzenia i sesje Gaia, klucze, sesje
> Sync (`sync`); tabele haseł, MFA, passkeys, organizacji, płatności i rodzin leżą nieużywane (nieodwracalne
> usunięcie to decyzja właściciela, pozycja 31). Rodziny i organizacje prowadzi Nexus (ADR-0059).

Jedna instancja PostgreSQL na region, osobny schemat na usługę (`account`, `sync`, `cloud`, `assistant`,
`updates`), osobna rola bazodanowa per usługa z uprawnieniami wyłącznie do własnego schematu.
Identyfikatory: UUIDv7 (sortowalne w czasie). Znaczniki czasu: `timestamptz`. Kolumny oznaczone `🔒` są
szyfrowane w aplikacji AES-256-GCM kluczem danych wyprowadzonym z KEK (`NEXUS_KEK`), z AAD = nazwa tabeli + id.

## 1. Account (`account`)

```mermaid
erDiagram
  accounts ||--o{ email_tokens : ma
  accounts ||--o{ external_identities : ma
  accounts ||--o| totp_credentials : ma
  accounts ||--o{ backup_codes : ma
  accounts ||--o{ webauthn_credentials : ma
  accounts ||--o{ devices : ma
  accounts ||--o{ sessions : ma
  sessions ||--o{ refresh_tokens : ma
  devices ||--o{ sessions : obsługuje
  accounts ||--o| subscriptions : ma
  accounts ||--o{ audit_events : dotyczy
  accounts ||--o{ organization_members : należy
  organizations ||--o{ organization_members : zawiera
  accounts ||--o{ data_exports : zleca
  accounts {
    uuid id PK
    citext email UK
    timestamptz email_verified_at
    text password_hash "Argon2id, NULL dla kont tylko SSO/passkey"
    text display_name
    uuid avatar_file_id
    text locale
    text status "active|locked|pending_deletion"
    int failed_login_count
    timestamptz locked_until
    timestamptz deletion_scheduled_at
    text home_region
  }
  email_tokens {
    uuid id PK
    uuid account_id FK
    bytea token_hash UK "SHA-256"
    text purpose "verify_email|reset_password|change_email"
    text new_email
    timestamptz expires_at
    timestamptz consumed_at
  }
  external_identities {
    uuid id PK
    uuid account_id FK
    text provider "google|microsoft|apple|github|org:<id>"
    text subject
    text email
  }
  organizations {
    uuid id PK
    text name
    citext domain UK
    text sso_protocol "oidc|saml"
    bytea sso_config "🔒 JSON"
  }
  organization_members {
    uuid organization_id FK
    uuid account_id FK
    text role "owner|admin|member"
  }
  totp_credentials {
    uuid account_id PK
    bytea secret "🔒"
    timestamptz confirmed_at
  }
  backup_codes {
    uuid id PK
    uuid account_id FK
    bytea code_hash
    timestamptz used_at
  }
  webauthn_credentials {
    bytea credential_id PK
    uuid account_id FK
    bytea public_key "COSE"
    bigint sign_count
    text[] transports
    boolean backup_eligible
    boolean backup_state
    text name
    timestamptz last_used_at
  }
  devices {
    uuid id PK
    uuid account_id FK
    text name
    text platform
    text client_version
    text sync_cache_guid
    timestamptz last_seen_at
    timestamptz revoked_at
  }
  sessions {
    uuid id PK
    uuid account_id FK
    uuid device_id FK
    text[] amr
    inet ip
    text user_agent
    timestamptz last_used_at
    timestamptz idle_expires_at
    timestamptz absolute_expires_at
    timestamptz revoked_at
  }
  refresh_tokens {
    uuid id PK
    uuid session_id FK
    uuid family_id
    bytea token_hash UK
    timestamptz used_at
    timestamptz revoked_at
  }
  subscriptions {
    uuid account_id PK
    text plan "free|plus|pro|business"
    text status "active|past_due|canceled"
    text provider
    text provider_customer_id
    text provider_subscription_id
    timestamptz current_period_end
  }
  audit_events {
    bigint id PK
    uuid account_id FK
    text type
    inet ip
    text user_agent
    jsonb details
    timestamptz created_at
  }
  data_exports {
    uuid id PK
    uuid account_id FK
    text status "pending|ready|expired"
    text object_key
    timestamptz expires_at
  }
```

Tabela `signing_keys` (`kid` PK, `private_key` 🔒, `public_jwk` jsonb, `activates_at`, `retires_at`) nie ma relacji.

## 2. Sync (`sync`)

```mermaid
erDiagram
  stores ||--o{ entities : zawiera
  stores {
    uuid account_id PK
    text birthday "zmienia się po CLEAR_SERVER_DATA"
    bigint next_version
  }
  entities {
    uuid account_id PK
    text id_string PK "identyfikator serwerowy"
    int data_type "numer pola EntitySpecifics"
    text client_tag_hash "unikalny w (account, data_type)"
    text parent_id_string
    text server_defined_unique_tag
    bigint version
    bigint ctime
    bigint mtime
    text name
    boolean deleted
    boolean folder
    bytea unique_position
    bytea specifics "EntitySpecifics (protobuf)"
    text originator_cache_guid
    text originator_client_item_id
  }
```

Indeksy: `(account_id, data_type, version)` dla `GET_UPDATES`; unikalny częściowy
`(account_id, data_type, client_tag_hash) WHERE client_tag_hash IS NOT NULL`.
Ograniczenie `CHECK`: dla `data_type` z listy wrażliwych (hasła, WiFi, wallet) `specifics` musi zawierać
pole `encrypted` — egzekwowane w `EncryptionPolicy`, bo baza nie parsuje protobuf.

## 3. Cloud (`cloud`)

```mermaid
erDiagram
  nodes ||--o{ nodes : rodzic
  nodes ||--o{ file_versions : wersje
  nodes ||--o{ shares : udostępnienia
  uploads }o--|| nodes : "docelowy folder"
  nodes {
    uuid id PK
    uuid account_id
    uuid parent_id FK
    text kind "folder|file"
    text name
    uuid current_version_id
    text mime_type
    bigint size
    timestamptz trashed_at
    uuid trash_root_id "węzeł, którego usunięcie przeniosło ten do kosza"
  }
  file_versions {
    uuid id PK
    uuid node_id FK
    int version_no
    text object_key
    bigint size
    bytea sha256
    text scan_status "pending|clean|infected|failed"
  }
  uploads {
    uuid id PK
    uuid account_id
    uuid parent_id
    text name
    bigint length
    bigint offset
    text s3_upload_id
    text object_key
    jsonb parts
    timestamptz expires_at
  }
  shares {
    uuid id PK
    uuid node_id FK
    bytea token_hash UK
    text permission "view|download"
    text password_hash
    timestamptz expires_at
    timestamptz revoked_at
  }
  account_keys {
    uuid account_id PK
    bytea wrapped_dek "DEK zaszyfrowany KEK"
    text kek_id
  }
  usage {
    uuid account_id PK
    bigint bytes_used
    bigint bytes_reserved
    bigint quota_bytes
  }
  backups {
    uuid id PK
    uuid account_id
    text device_name
    text profile_name
    text object_key
    bigint size
    timestamptz created_at
  }
```

Nazwy w folderze unikalne wśród elementów nie w koszu: indeks częściowy
`(account_id, parent_id, lower(name)) WHERE trashed_at IS NULL`.

## 4. Asystent (`assistant`)

```mermaid
erDiagram
  conversations ||--o{ messages : zawiera
  conversations {
    uuid id PK
    uuid account_id
    text title
    timestamptz updated_at
    timestamptz deleted_at
  }
  messages {
    uuid id PK
    uuid conversation_id FK
    text role "user|assistant|system"
    text content
    text provider
    text model
    int input_tokens
    int output_tokens
    text finish_reason
  }
  provider_keys {
    uuid id PK
    uuid account_id
    text provider
    bytea secret "🔒"
    text label
    text last_four
  }
  usage_counters {
    uuid account_id PK
    date period PK
    bigint tokens
    int requests
  }
```

## 5. Aktualizacje (`updates`)

```mermaid
erDiagram
  releases ||--o{ packages : zawiera
  releases {
    uuid id PK
    text app_id
    text version
    text channel "stable|beta|dev"
    text platform "win|mac|linux"
    text arch "x64|arm64"
    int rollout_percent
    text status "active|paused|withdrawn"
    timestamptz published_at
  }
  packages {
    uuid id PK
    uuid release_id FK
    text kind "full|diff"
    text from_version
    text name
    text url
    bytea sha256
    bigint size
  }
```

## 6. Dane po stronie przeglądarki

| Dane | Miejsce | Ochrona |
|---|---|---|
| Refresh token konta Nexus | `Local State`/profil, pole zaszyfrowane `OSCrypt` | DPAPI / Keychain / libsecret |
| Workspace'y, kolekcje, notatki | baza `Nexus Workspaces`/`Nexus Collections` (SQLite w profilu) + Sync | szyfrowanie dysku systemu; w Sync — Nigori przy haśle synchronizacji |
| Klucze dostawców AI w trybie lokalnym | preferencja zaszyfrowana `OSCrypt` | jw. |
