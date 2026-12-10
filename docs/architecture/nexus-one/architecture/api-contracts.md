<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/architecture/api-contracts.md -->
<!-- Responsibility:   Documents api-contracts.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Kontrakty API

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
| **Tytuł** | Kontrakty API |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | deweloper · tester · zespół Nexusa · zespół Nexus Home |
| **Przeznaczenie** | Zbiera zasady wspólne i przegląd punktów API usług Nexus One oraz punktów usług Nexusa i Nexus Home, z których korzysta przeglądarka. |
| **Zakres** | zasady wspólne, fasada konta Gaia, Sync, punkty wewnętrzne, serwer aktualizacji, punkty Nexusa i Nexus Home używane przez Nexus One, mostek WebUI |
| **Poza zakresem** | pola żądań i odpowiedzi — specyfikacja OpenAPI `services/nexus-one-sync/openapi.json` i kontrakty repozytoriów Nexusa oraz Nexus Home |
| **Dokument nadrzędny** | [Dokumentacja Nexus One](../README.md) |
| **Dokumenty powiązane** | [Architektura techniczna](technical-architecture.md) · [Diagramy sekwencji](sequences.md) · [Konta wyłącznie w Nexus Home](../../../adr/nexus-one/0051-accounts-only-in-nexus-home.md) · [Usługi Danaco Nexus dla Nexus One](../integration/nexus-staging.md) |
| **Źródła normatywne** | `services/nexus-one-sync/openapi.json` · `services/nexus-one-sync/src/oauth/oauth.controller.ts` · `services/nexus-one-sync/src/sync/internal.controller.ts` · `services/nexus-one-update-server/src/server.ts` · umowa kont (`contracts/accounts/openapi.yaml`) |
| **Zasada nadrzędna** | Źródłem prawdy są specyfikacje OpenAPI 3.1 generowane z kodu i umowy kont; ten dokument opisuje zasady i przegląd, a nie pola. |

---

## Spis treści

1. [Zasady wspólne](#1-zasady-wspólne)
2. [Fasada konta (`account-api`, port `PORT`)](#2-fasada-konta-account-api-port-port)
3. [Sync (`account-sync`, port `SYNC_PORT`)](#3-sync-account-sync-port-sync_port)
4. [Punkty wewnętrzne (`/internal/*`, wołane przez Nexus Home)](#4-punkty-wewnętrzne-wewnetrzne-wołane-przez-nexus-home)
5. [Serwer aktualizacji (`update-server`)](#5-serwer-aktualizacji-update-server)
6. [Punkty usług zewnętrznych używane przez przeglądarkę](#6-punkty-usług-zewnętrznych-używane-przez-przeglądarkę)
7. [Mostek WebUI i przeglądarki (wiadomości `chrome.send`)](#7-mostek-webui-i-przeglądarki-wiadomości-chromesend)

---

## 1. Zasady wspólne

| Zasada | Reguła |
|---|---|
| Specyfikacja | OpenAPI 3.1 generowane z kodu NestJS (`pnpm openapi`) do `services/nexus-one-sync/openapi.json`; `contract.test.ts` sprawdza zgodność odpowiedzi ze schematami; serwer aktualizacji mówi protokołem Omaha 4 ([Serwer aktualizacji](../../../adr/nexus-one/0029-update-server.md)) |
| Uwierzytelnianie | `Authorization: Bearer <JWT>`; fasada akceptuje `OAuth <token>` w `userinfo` (nagłówek Gaia); tokeny Home (ES256, `aud` `nexus-one-sync`, zakres `nexus.sync`) w Sync |
| Błędy | `application/problem+json` (RFC 9457): `type`, `title`, `status`, `detail`, `instance`, `code`, `traceId`; punkty OAuth odpowiadają błędami RFC 6749 (`error`, `error_description`) |
| Limity | limity żądań na punkt (Valkey), nagłówek `Retry-After` przy 429 |
| Czas | ISO 8601 UTC |
| Trasy wewnętrzne | `/internal/*` dostępne tylko z pętli zwrotnej; serwer Caddy zwraca 404 z zewnątrz |

---

## 2. Fasada konta (`account-api`, port `PORT`)

| Metoda i ścieżka | Opis |
|---|---|
| `GET /.well-known/jwks.json` | klucze publiczne fasady |
| `POST /oauth2/v4/token` | wymiana tokenu Home (RFC 8693: `subject_token`, `actor_token` z `id_token`) i `refresh_token`; odpowiedź w formacie Gaia |
| `GET /oauth2/v1/userinfo` | dane konta dla `IdentityManager` (Bearer i `OAuth`) |
| `GET /oauth2/v2/tokeninfo` | informacje o tokenie dostępu |
| `POST /oauth2/revoke` | unieważnienie tokenu odświeżania |
| `POST /v1/accountcapabilities::batchGet` | możliwości konta dla Chromium (wyłączony z OpenAPI) |
| `POST /oauth2/backchannel-logout` | wylogowanie jednokrotne zgłoszone przez Home ([Odbiorca wylogowania jednokrotnego w Sync](../../../adr/nexus-one/0063-backchannel-logout-receiver-in-sync.md)) |
| `GET /v1/me/sync`, `DELETE /v1/me/sync` | widok i czyszczenie danych Sync konta (zakres `nexus.account`) |
| `POST /v1/me/family/invites`, `POST /v1/me/family/accept`, `PUT /v1/me/family/children/{childId}/filter`, `DELETE /v1/me/family/children/{childId}` | dawny panel rodzica: odpowiedź 410 `family_moved` |
| `GET /v1/me/family/children`, `GET /v1/me/family/parents` | pusty stan |
| `GET /health/live`, `GET /health/ready` | kontrola zdrowia |

---

## 3. Sync (`account-sync`, port `SYNC_PORT`)

| Metoda i ścieżka | Opis |
|---|---|
| `POST /chrome-sync/command/?client=…&client_id=…` | `ClientToServerMessage` i `ClientToServerResponse` (protobuf, `application/octet-stream`); ścieżkę `/command/` dokleja silnik Sync do `sync_url` |
| `GET /health/ready` | kontrola zdrowia (baza i Valkey) |

---

## 4. Punkty wewnętrzne (`/internal/*`, wołane przez Nexus Home)

| Metoda i ścieżka | Nagłówek sekretu | Opis |
|---|---|---|
| `POST /internal/account-events` | `X-Nexus-Sekret` | zdarzenia konta Home: `konto_usuniete` (204) i `dane_ponad_plan_do_usuniecia` (200 `{ "wykonano": false }`) ([Brak opłaty subskrypcji a dane Sync](../../../adr/nexus-one/0071-lapse-of-payment-and-sync-data.md)) |
| `POST /internal/accounts/{sub}/delete` | `X-Nexus-One-Sekret` | natychmiastowe usunięcie konta Nexus One ze wszystkimi danymi (204) ([Natychmiastowe usunięcie konta Nexus One](../../../adr/nexus-one/0070-immediate-account-erasure.md)) |
| `GET /internal/accounts/{sub}/sync` | `X-Nexus-One-Sekret` | liczby elementów według typu i przeglądarki zarejestrowane w Sync (dla panelu konta Home) |
| `DELETE /internal/accounts/{sub}/sync` | `X-Nexus-One-Sekret` | czyszczenie danych Sync na prośbę osoby (204) |

---

## 5. Serwer aktualizacji (`update-server`)

| Metoda i ścieżka | Opis |
|---|---|
| `POST /service/update2/json` | Omaha 4: `updatecheck`, `event`, `ping`; odpowiedź z podpisem CUP (`X-Cup-Server-Proof`, `ETag`) |
| `POST /cr/report` | raporty awarii aktualizatora |
| `POST /log/` | dzienniki zdarzeń aktualizatora |
| `GET /healthz` | stan |
| `GET /protection/hosts.txt` | lista zagrożeń (ETag; 503 bez listy) |
| `POST /protection/report` | zgłoszenie błędnie wpisanego hosta (tylko host zablokowany według bieżącej listy; inny host dostaje 422) |
| `GET /repo/*`, `HEAD /repo/*` | pliki katalogu wydań: repozytoria pakietów apt i dnf, archiwa, instalatory Windows, plik APK Androida, katalog pobrań `wydania.json` (tylko pliki z katalogu repozytorium; pojedynczy zakres bajtów `Range`); do wydania Linuksa serwer Caddy odpowiada 404 na ścieżki Linuksa ([Repozytorium apt i dnf niedostępne publicznie do wydania Linuksa](../../../adr/nexus-one/0078-package-repository-not-public.md)) |

---

## 6. Punkty usług zewnętrznych używane przez przeglądarkę

| Usługa | Punkt | Użycie |
|---|---|---|
| Nexus Home | `/.well-known/openid-configuration`, `/oauth/authorize`, `/oauth/token`, `/oauth/userinfo`, `/oauth/revoke`, `/oauth/end-session` | logowanie OIDC (klient `nexus-one-desktop`, PKCE S256) |
| Nexus Home | `GET /api/access/me`, `GET /api/access/accounts/{sub}` | dostęp i plan konta (fasada i Sync) |
| Nexus | `GET /api/nexus-one/permissions` | plan i uprawnienia konta |
| Nexus | `GET /api/nexus-one/rules-profile` | rodzaj profilu, zasady Chromium i `access_windows` ([Zasady profilu z konta Nexus jako zasady Chromium](../../../adr/nexus-one/0048-nexus-profile-policies.md), [Kontrola czasu u dziecka](../../../adr/nexus-one/0060-child-screen-time-control.md)) |
| Nexus | `GET /api/nexus-one/directory-rules` | katalog zasad organizacji (generator szablonów) |
| Nexus | `GET /api/nexus-one/calendar/next` | następne wydarzenia (karta „Dziś w kalendarzu”) |
| Nexus | `/api/conversations*`, `/api/runs/{id}/events` (SSE) | rozmowy asystenta |
| Nexus | `/api/cloud/*` | pliki: lista, wyszukiwanie, pobieranie, wysyłanie, wersje, kosz, udostępnienia, edycja plików tekstowych |

---

## 7. Mostek WebUI i przeglądarki (wiadomości `chrome.send`)

Strony WebUI wołają proces przeglądarki wiadomościami JSON obsługiwanymi przez `NexusBridgeHandler` (`apps/nexus-one-browser/browser/ui/webui/nexus_bridge_handler.cc`, typy po stronie TypeScript w
`apps/nexus-one-browser/webui/src/browser-bridge.ts`); zakres `kThemeOnly` dostaje tylko motyw i język.

| Wiadomość | Rola |
|---|---|
| `getServiceConfig`, `getAccessToken` | konfiguracja usług i tokeny dostępu na zasób |
| `getActivePageContent`, `getActivePageFile`, `getOpenTabsContent` | treść i plik aktywnej karty, treść otwartych kart (tylko na żądanie użytkownika) |
| `listDownloads`, `readDownload` | pobrania do zapisu w plikach Nexusa |
| `getProfileKind`, `setProfileKind` | rodzaj profilu (tylko z profilu osobistego) |
| `startSignIn`, `signOut`, `getSyncStatus` | logowanie, wylogowanie i stan synchronizacji |
| `getDarkVariant`, `setDarkVariant`, `getLayout`, `setLayout`, `getProtection`, `setProtection`, `setGoogleSafeBrowsing`, `getDefaultBrowser`, `makeDefaultBrowser` | ustawienia wyglądu, układu, ochrony i przeglądarki domyślnej |
| `listCollections`, `createCollection`, `addToCollection`, `removeFromCollection`, `deleteCollection`, `listWorkspaces`, `saveWorkspace`, `openWorkspace`, `renameWorkspace`, `deleteWorkspace` | kolekcje i przestrzenie robocze |
| `topSites`, `search`, `queryHistory`, `deleteHistoryUrl`, `listShortcuts`, `addShortcut`, `removeShortcut`, `openUrl`, `openPanel` | nowa karta, historia, skróty, otwieranie adresów i paneli |
| `showUI` | zgłoszenie gotowości strony panelu bocznego |

---

*Koniec dokumentu. Kontrakty API — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
