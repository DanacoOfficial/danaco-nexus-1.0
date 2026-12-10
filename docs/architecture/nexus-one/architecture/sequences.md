<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/architecture/sequences.md -->
<!-- Responsibility:   Documents sequences.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Diagramy sekwencji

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
| **Tytuł** | Diagramy sekwencji |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | deweloper · tester · architekt |
| **Przeznaczenie** | Pokazuje diagramami sekwencji najważniejsze przebiegi Nexus One: logowanie, synchronizację, pobranie zasad profilu, filtr godzin dostępu, wylogowanie jednokrotne, usunięcie konta i aktualizację. |
| **Zakres** | sześć przebiegów między przeglądarką, Nexus Home, fasadą konta, Sync, Nexusem i serwerem aktualizacji |
| **Poza zakresem** | pola komunikatów — [Kontrakty API](api-contracts.md); model danych — [Model danych usług](data-model.md) |
| **Dokument nadrzędny** | [Dokumentacja Nexus One](../README.md) |
| **Dokumenty powiązane** | [Architektura techniczna](technical-architecture.md) · [Kontrakty API](api-contracts.md) · [Logowanie przeglądarki kontem Nexus (OIDC)](../../../adr/nexus-one/0045-nexus-oidc-in-the-browser.md) · [Konta wyłącznie w Nexus Home](../../../adr/nexus-one/0051-accounts-only-in-nexus-home.md) |
| **Źródła normatywne** | `apps/nexus-one-browser/browser/account/nexus_account_core.cc` · `services/nexus-one-sync/src/oauth/oauth.service.ts` · `services/nexus-one-sync/src/sync/sync.service.ts` · `apps/nexus-one-browser/browser/ui/access/nexus_access_window.cc` · `services/nexus-one-update-server/src/omaha.ts` |
| **Zasada nadrzędna** | Diagramy opisują przebiegi zgodne z kodem; nazwy uczestników odpowiadają usługom z architektury technicznej. |

---

## Spis treści

1. [Logowanie przeglądarki i sesja Sync](#1-logowanie-przeglądarki-i-sesja-sync)
2. [Synchronizacja (zatwierdzanie i pobranie zmian)](#2-synchronizacja-zatwierdzanie-i-pobranie-zmian)
3. [Zasady profilu i godziny dostępu](#3-zasady-profilu-i-godziny-dostępu)
4. [Wylogowanie jednokrotne zgłoszone przez Home](#4-wylogowanie-jednokrotne-zgłoszone-przez-home)
5. [Usunięcie konta w Nexus Home](#5-usunięcie-konta-w-nexus-home)
6. [Aktualizacja przeglądarki (Omaha 4)](#6-aktualizacja-przeglądarki-omaha-4)

---

## 1. Logowanie przeglądarki i sesja Sync

```mermaid
sequenceDiagram
  autonumber
  actor U as Użytkownik
  participant B as Przeglądarka
  participant H as Nexus Home (OIDC)
  participant F as Fasada konta
  participant DB as PostgreSQL
  U->>B: „Zaloguj się”
  B->>H: GET /oauth/authorize (PKCE S256, state, nonce, resource nexus-one-sync)
  H-->>B: powrót z kodem na /oauth/nexus-one/callback
  B->>H: POST /oauth/token (code, code_verifier)
  H-->>B: access_token (aud nexus-api, nexus-one-sync), id_token, refresh_token
  B->>B: sprawdzenie nonce w id_token, zapis tokenu odświeżania (OSCrypt)
  B->>F: POST /oauth2/v4/token (RFC 8693: subject_token, actor_token = id_token)
  F->>H: GET /api/access/me?aplikacja=nexus-one (token użytkownika)
  alt brak dostępu
    F-->>B: 403 access_denied
  else dostęp jest
    F->>DB: konto lokalne dla sub (utworzenie albo powiązanie), sesja, token odświeżania
    F-->>B: access_token (aud sync), refresh_token sesji
    B->>B: konto główne Chromium z Sync
  end
```

---

## 2. Synchronizacja (zatwierdzanie i pobranie zmian)

```mermaid
sequenceDiagram
  autonumber
  participant B1 as Przeglądarka A
  participant S as Sync
  participant DB as PostgreSQL
  participant B2 as Przeglądarka B
  B1->>B1: zapis hasła i szyfrowanie kluczem Nigori
  B1->>S: POST /chrome-sync/command COMMIT (EntitySpecifics.encrypted)
  S->>S: weryfikacja tokenu (Home albo fasady), polityka szyfrowania
  S->>DB: BEGIN, blokada wiersza stores
  alt wersja klienta równa wersji serwera
    S->>DB: UPDATE entity, version równa next_version
    S-->>B1: EntryResponse SUCCESS (version)
  else konflikt
    S-->>B1: EntryResponse CONFLICT
    B1->>S: GET_UPDATES, rozwiązanie po stronie klienta
  end
  B2->>S: GET_UPDATES (progress_marker)
  S->>DB: wpisy z version większą niż marker, w porządku wersji
  S-->>B2: SyncEntity[] i nowy progress_marker
  B2->>B2: odszyfrowanie kluczem Nigori
```

---

## 3. Zasady profilu i godziny dostępu

```mermaid
sequenceDiagram
  autonumber
  participant B as Przeglądarka
  participant N as Nexus
  participant P as ProfilePolicyProvider
  participant T as NexusAccessWindowThrottle
  B->>N: GET /api/nexus-one/rules-profile (start, logowanie, co 3 godziny)
  alt odpowiedź 200 o poprawnym kształcie
    N-->>B: {kind, organization, policies, access_windows?}
    B->>P: Apply: zasady Chromium, godziny dostępu, zapis w katalogu profilu
  else inna odpowiedź albo uszkodzone pole
    N-->>B: błąd
    B->>B: poprzednie zasady i godziny zostają
  end
  B->>T: nawigacja do adresu spoza Nexus
  T->>P: czy są godziny dostępu i czy okno jest otwarte (czas urządzenia)
  alt poza oknem
    T-->>B: anulowanie nawigacji i otwarcie chrome://access-blocked/?next=<ms>
  else w oknie albo bez limitu
    T-->>B: PROCEED
  end
```

---

## 4. Wylogowanie jednokrotne zgłoszone przez Home

```mermaid
sequenceDiagram
  autonumber
  participant H as Nexus Home
  participant F as Fasada konta
  participant V as Valkey
  participant DB as PostgreSQL
  participant S as Sync
  H->>F: POST /oauth2/backchannel-logout (logout_token)
  F->>F: podpis JWKS Home, typ, iss, aud, events, brak nonce
  F->>V: jednorazowość jti (24 godziny)
  alt token z sid
    F->>V: koniec sesji Home sid (16 minut)
  else token z samym sub
    F->>DB: unieważnienie sesji konta
    F->>V: odrzucenie tokenów wydanych do chwili wylogowania
  end
  F-->>H: 200
  Note over S,V: przy każdym tokenie Home Sync sprawdza zapisy w Valkey i odpowiada 401 token_revoked
```

---

## 5. Usunięcie konta w Nexus Home

```mermaid
sequenceDiagram
  autonumber
  participant H as Nexus Home
  participant S as Sync (pętla zwrotna)
  participant V as Valkey
  participant DB as PostgreSQL
  H->>S: POST /internal/account-events {zdarzenie: konto_usuniete, sub} z X-Nexus-Sekret
  S->>S: sprawdzenie sekretu, potem treści
  S->>V: odrzucenie otwartych sesji konta
  S->>DB: DELETE account.accounts (kaskada: Sync, urządzenia, sesje, powiązanie, audyt)
  S-->>H: 204 (także przy powtórzeniu i dla nieznanego sub)
```

---

## 6. Aktualizacja przeglądarki (Omaha 4)

```mermaid
sequenceDiagram
  autonumber
  participant UP as Nexus Updater (klient)
  participant US as Serwer aktualizacji
  participant R as Katalog pakietów
  UP->>US: POST /service/update2/json (appid, wersja, ap, cup2key)
  US->>US: wybór wydania dla platformy, architektury i kanału
  US-->>UP: updatecheck z pakietami (pełny, różnicowy) i podpisem CUP
  UP->>UP: weryfikacja podpisu CUP (ECDSA P-256)
  UP->>R: pobranie pakietu CRX3
  UP->>UP: weryfikacja SHA-256 i instalacja
  UP->>US: event (instalacja zakończona)
```

---

*Koniec dokumentu. Diagramy sekwencji — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
