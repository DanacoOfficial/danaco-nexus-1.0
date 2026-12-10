<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/architecture/data-model.md -->
<!-- Responsibility:   Documents data-model.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Model danych usług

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
| **Tytuł** | Model danych usług |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · administrator usług |
| **Przeznaczenie** | Opisuje schemat bazy PostgreSQL usług Nexus One (fasada konta i Sync) z podziałem na tabele używane i nieużywane, oraz dane po stronie przeglądarki. |
| **Zakres** | schemat `account`, schemat `sync`, tabele używane i nieużywane, dane przeglądarki i ich ochrona |
| **Poza zakresem** | dane kont, planów i płatności — Nexus Home; dane plików i rozmów — Nexus; migracje — `services/nexus-one-sync/drizzle/` |
| **Dokument nadrzędny** | [Dokumentacja Nexus One](../README.md) |
| **Dokumenty powiązane** | [Architektura techniczna](technical-architecture.md) · [Konta wyłącznie w Nexus Home](../../../adr/nexus-one/0051-accounts-only-in-nexus-home.md) · [Dostęp do Sync a plan płatny](../../../adr/nexus-one/0062-access-plan-and-leftover-account-tables.md) · [Natychmiastowe usunięcie konta Nexus One](../../../adr/nexus-one/0070-immediate-account-erasure.md) |
| **Źródła normatywne** | `services/nexus-one-sync/src/database/schema.ts` · `services/nexus-one-sync/drizzle/` · `apps/nexus-one-browser/browser/collections/collections_store.cc` · `apps/nexus-one-browser/browser/workspaces/workspaces_store.cc` |
| **Zasada nadrzędna** | Dane przeglądarki są przypięte do konta lokalnego równego identyfikatorowi `sub` konta Nexus Home; usunięcie konta kasuje je kaskadą. |

---

## Spis treści

1. [Zasady ogólne](#1-zasady-ogólne)
2. [Schemat `account`: tabele używane](#2-schemat-account-tabele-używane)
3. [Schemat `account`: tabele nieużywane](#3-schemat-account-tabele-nieużywane)
4. [Schemat `sync`](#4-schemat-sync)
5. [Dane po stronie przeglądarki](#5-dane-po-stronie-przeglądarki)

---

## 1. Zasady ogólne

Jedna instancja PostgreSQL 18 na etap (staging i production), dwa schematy: `account` (fasada konta Gaia) i `sync` (serwer Sync). Identyfikatory to UUID, a znaczniki czasu to `timestamptz`. Sekrety w bazie
(klucze podpisu, klucz keystore) są szyfrowane w aplikacji kluczem `DANACO_NEXUS_1_KEK` (AES-256-GCM). Wszystkie tabele wskazujące na konto mają `ON DELETE CASCADE`, więc usunięcie wiersza `account.accounts` kasuje dane konta
([Natychmiastowe usunięcie konta Nexus One](../../../adr/nexus-one/0070-immediate-account-erasure.md)).

Migracje Drizzle: `0000_extensions`, `0001_initial`, `0002_organization_domain_verification`, `0003_sync_keystore_key`, `0004_family`, `0005_plany_nexus_home`.

---

## 2. Schemat `account`: tabele używane

```mermaid
erDiagram
  accounts ||--o{ external_identities : ma
  accounts ||--o{ devices : ma
  accounts ||--o{ sessions : ma
  sessions ||--o{ refresh_tokens : ma
  devices ||--o{ sessions : obsługuje
  accounts ||--o{ audit_events : dotyczy
  accounts {
    uuid id PK "równy sub konta Nexus Home"
    citext email UK
    text display_name
    text locale
    text status "active, locked, pending_deletion"
    text home_region
  }
  external_identities {
    uuid id PK
    uuid account_id FK
    text provider "serwer produkcyjny"
    text subject
    citext email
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
    text client_id
    text[] amr
    inet ip
    text user_agent
    timestamptz idle_expires_at
    timestamptz absolute_expires_at
    timestamptz revoked_at
  }
  refresh_tokens {
    uuid id PK
    uuid session_id FK
    uuid family_id
    bytea token_hash UK
    timestamptz revoked_at
  }
  audit_events {
    bigint id PK
    uuid account_id FK
    text type
    inet ip
    jsonb details
    timestamptz created_at
  }
```

| Tabela | Rola |
|---|---|
| `accounts` | konto lokalne przypięte do `sub` Home; adres e-mail i nazwa pochodzą z odpowiedzi Home |
| `external_identities` | powiązanie z Home (dostawca serwer produkcyjny); konta sprzed Home zostały powiązane po potwierdzonym adresie e-mail |
| `devices` | przeglądarki konta (nazwa, platforma, wersja klienta, `sync_cache_guid`) |
| `sessions` | sesje przeglądarki: ważność bezczynności 30 dni, bezwzględna 180 dni |
| `refresh_tokens` | tokeny odświeżania przechowywane jako SHA-256 |
| `audit_events` | dziennik audytowy konta (logowania, wylogowania Home, czyszczenie Sync); kasowany razem z kontem |
| `signing_keys` | klucze podpisu tokenów fasady (`kid`, klucz prywatny zaszyfrowany `DANACO_NEXUS_1_KEK`, `public_jwk`, `activates_at`, `retires_at`); bez relacji |

---

## 3. Schemat `account`: tabele nieużywane

Tabele pozostałe po przeniesieniu kont do Nexus Home ([Konta wyłącznie w Nexus Home](../../../adr/nexus-one/0051-accounts-only-in-nexus-home.md)); nic ich nie czyta ani nie zapisuje. Ich usunięcie jest nieodwracalne i należy do właściciela
([Dostęp do Sync a plan płatny](../../../adr/nexus-one/0062-access-plan-and-leftover-account-tables.md)).

| Tabela | Dawna rola |
|---|---|
| `email_tokens` | tokeny weryfikacji adresu i zmiany hasła |
| `organizations`, `organization_members` | organizacje z logowaniem jednokrotnym |
| `totp_credentials`, `backup_codes`, `webauthn_credentials` | drugi składnik i klucze dostępu |
| `subscriptions` | plan konta (kolumna `plan` ma od migracji `0005` kody planów Home: `free`, `standard`, `premium`, `professional`, `ultra`, `bez_limitu`) |
| `data_exports` | eksport danych |
| `authorization_codes` | kody autoryzacji klienta publicznego (jednorazowe, 60 sekund) z dawnego logowania w portalu |
| `family_invites`, `family_links`, `family_filters` | dawny panel rodzica ([Panel rodzica i dostarczanie filtra rodzinnego](../../../adr/nexus-one/0033-family-parent-panel.md)); rodziny prowadzi Nexus, a stare wiersze zostają |

---

## 4. Schemat `sync`

```mermaid
erDiagram
  stores ||--o{ entities : zawiera
  stores {
    uuid account_id PK
    text birthday "zmienia się po CLEAR_SERVER_DATA"
    bigint next_version
    bytea keystore_key "zaszyfrowany DANACO_NEXUS_1_KEK"
  }
  entities {
    uuid account_id PK
    text id_string PK
    int data_type "numer pola EntitySpecifics"
    text client_tag_hash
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

Indeksy: `(account_id, data_type, version)` dla `GET_UPDATES`; unikalny częściowy `(account_id, data_type, client_tag_hash)` tam, gdzie `client_tag_hash` nie jest pusty. Wersje nadaje licznik `next_version` pobierany
pod blokadą wiersza `stores` (`SELECT … FOR UPDATE`). Typy wrażliwe (hasła, sieci Wi-Fi, portfel, dane kontaktowe) serwer przyjmuje wyłącznie jako szyfrogram z polem `encrypted`; egzekwuje to kod
(`EncryptionPolicy`), bo baza nie parsuje protobuf ([Szyfrowanie end-to-end w Sync](../../../adr/nexus-one/0021-sync-end-to-end-passphrase.md)).

---

## 5. Dane po stronie przeglądarki

| Dane | Miejsce | Ochrona |
|---|---|---|
| Token odświeżania konta Nexus | preferencje profilu, pole zaszyfrowane `OSCrypt` | DPAPI, Keychain albo libsecret |
| Zasady profilu i godziny dostępu | `Nexus Profile Policy.json` w katalogu profilu | prawa pliku profilu |
| Kolekcje i przestrzenie robocze | preferencje `nexus.collections` i `nexus.workspaces` ([Synchronizacja kolekcji przez typ PREFERENCES](../../../adr/nexus-one/0027-collections-sync-via-preferences.md)) | szyfrowanie dysku systemu; w Sync tylko przy włączonej synchronizacji historii |
| Lista zagrożeń | `Nexus Protection/hosts.txt` w katalogu danych użytkownika | brak sekretów |
| Rodzaj profilu i organizacja | preferencje `nexus.profile.kind` i `nexus.profile.organization` | prawa pliku profilu |

---

*Koniec dokumentu. Model danych usług — Stan wdrożenia, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
