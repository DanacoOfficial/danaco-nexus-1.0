<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/architecture/technical-architecture.md -->
<!-- Responsibility:   Documents technical-architecture.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Architektura techniczna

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
| **Tytuł** | Architektura techniczna |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | deweloper · architekt · administrator usług |
| **Przeznaczenie** | Opisuje architekturę Nexus One: kontekst systemu, kontenery, komponenty fasady konta, serwera Sync i przeglądarki, przekroje bezpieczeństwa, obserwowalności i wdrożenia. |
| **Zakres** | kontekst systemu, kontenery, komponenty usług i przeglądarki, przekroje (bezpieczeństwo, obserwowalność, wdrożenie, wersjonowanie API) |
| **Poza zakresem** | model danych — [Model danych usług](data-model.md); kontrakty API — [Kontrakty API](api-contracts.md); przebiegi — [Diagramy sekwencji](sequences.md) |
| **Dokument nadrzędny** | [Dokumentacja Nexus One](../README.md) |
| **Dokumenty powiązane** | [Wymagania produktu](prd.md) · [Model danych usług](data-model.md) · [Kontrakty API](api-contracts.md) · [Diagramy sekwencji](sequences.md) · [Nexus One jako część pakietu połączonych aplikacji Nexus](../../../adr/nexus-one/0043-connected-nexus-suite.md) |
| **Źródła normatywne** | `services/nexus-one-sync/src/` · `infrastruktura/deploy/stos/compose.yaml` · `services/nexus-one-update-server/src/` · `apps/nexus-one-browser/browser/` · `apps/nexus-one-browser/services/` |
| **Zasada nadrzędna** | Nexus One jest klientem usług Nexusa i Nexus Home; własne usługi obejmują tylko Sync, punkty OAuth dla Chromium i serwer aktualizacji. |

---

## Spis treści

1. [Kontekst systemu](#1-kontekst-systemu)
2. [Kontenery](#2-kontenery)
3. [Komponenty fasady konta i Sync (`services/nexus-one-sync/src/`)](#3-komponenty-fasady-konta-i-sync-servicesnexus-one-syncsrc)
4. [Komponenty serwera aktualizacji (`services/nexus-one-update-server/src/`)](#4-komponenty-serwera-aktualizacji-servicesnexus-one-update-serversrc)
5. [Komponenty przeglądarki (`przegladarka/`)](#5-komponenty-przeglądarki-przegladarka)
6. [Przekroje](#6-przekroje)
   - [6.1 Bezpieczeństwo](#61-bezpieczeństwo)
   - [6.2 Obserwowalność](#62-obserwowalność)
   - [6.3 Wdrożenie](#63-wdrożenie)
   - [6.4 Wersjonowanie API](#64-wersjonowanie-api)

---

## 1. Kontekst systemu

Nexus One należy do pakietu Danaco Nexus: konto, asystent, pliki i kalendarz to usługi Nexusa i Nexus Home, a Nexus One wdraża tylko usługi wynikające z protokołów Chromium: fasadę konta Gaia z wymianą
tokenu Nexus Home na sesję Sync, serwer Sync i serwer aktualizacji (Omaha 4 z CUP, lista zagrożeń, pliki wydań: instalatory Windows, plik APK, repozytoria apt i dnf niepubliczne do wydania Linuksa) na serwerze produkcyjnym przez systemd i Docker Compose
([Usługi na stagingu i production Danaco Nexus oraz jedno logowanie](../../../adr/nexus-one/0046-nexus-one2-staging-services.md)).

```mermaid
flowchart LR
  user([Użytkownik]) --> browser[Nexus One<br/>Chromium 157 + nakładka]
  admin([Administrator IT]) -- "zasady GPO, plist, JSON; MSI" --> browser
  browser -- "OIDC PKCE, tokeny na zasób" --> home[Nexus Home<br/>OIDC, dostęp, plany]
  browser -- "Bearer: rozmowy, SSE, pliki,<br/>kalendarz, zasady profilu" --> api[Nexus<br/>API]
  browser -- "RFC 8693: token Home → sesja Sync" --> facade[Nexus One<br/>fasada Gaia]
  facade -- "JWKS, GET /api/access" --> home
  browser -- "protokół Chromium Sync" --> sync[Nexus One Sync]
  browser -- "Omaha 4 + CUP, lista zagrożeń" --> update[Serwer aktualizacji]
  update --> repo[(Repozytoria apt i dnf<br/>podpis OpenPGP)]
  home -- "usunięcie konta, zdarzenia konta,<br/>back-channel logout" --> sync
  facade --> pg[(PostgreSQL 18)]
  sync --> pg
  facade --> vk[(Valkey)]
  sync --> vk
  api --> cloud[(Pliki konta)]
```

Legenda: ramki to usługi, nawiasy okrągłe to magazyny, strzałki opisują protokoły. Szczegóły kontraktów: [Kontrakty API](api-contracts.md) oraz kontrakt `docs/architecture/nexus/integrations/nexus-one.md` w repozytorium Nexusa;
przepływy przeglądarki: [Logowanie przeglądarki kontem Nexus (OIDC)](../../../adr/nexus-one/0045-nexus-oidc-in-the-browser.md), [Zasady profilu z konta Nexus jako zasady Chromium](../../../adr/nexus-one/0048-nexus-profile-policies.md),
[„@nexus” w pasku adresu zamiast „@gemini”](../../../adr/nexus-one/0049-nexus-keyword-in-address-bar.md).

---

## 2. Kontenery

Stos Docker Compose etapu (`infrastruktura/deploy/stos/compose.yaml`, projekt `nexus-one-<staging|production>`):

| Kontener | Obraz | Rola | Port etapu production |
|---|---|---|---|
| `postgres` | `postgres:18-alpine` | baza schematów `account` i `sync` | wewnętrzny |
| `valkey` | `valkey/valkey:8-alpine` | limity żądań, listy odrzuceń sesji, jednorazowość `jti` | wewnętrzny |
| `account-api` | `nexus-account-api:<znacznik>` | fasada Gaia, punkty OAuth, JWKS | 8990 |
| `account-sync` | `nexus-account-api:<znacznik>` | serwer Sync (osobny punkt wejścia `sync-main.ts`) | 8991 |
| `update-server` | `nexus-update-server:<znacznik>` | Omaha 4 z CUP, lista zagrożeń, repozytoria pakietów | 8992 |

Serwer Caddy platformy zdejmuje prefiks `/nexus-one2` i zwraca 404 na trasy `/internal/*`; kontenery `account-api`, `account-sync`, `postgres`, `valkey` i `update-server` mają kontrolę zdrowia.

---

## 3. Komponenty fasady konta i Sync (`services/nexus-one-sync/src/`)

```mermaid
flowchart LR
  subgraph facade["account-api (main.ts)"]
    oauth["oauth/<br/>token, userinfo, tokeninfo, revoke,<br/>accountcapabilities, back-channel logout"]
    tokens["tokens/<br/>sesje, tokeny dostępu i odświeżania"]
    keys["keys/<br/>klucze podpisu, JWKS"]
    homec["home/<br/>klient Home, tożsamość, powiązania"]
    syncdata["sync/sync-data.controller<br/>widok i czyszczenie danych"]
    family["family/<br/>zaślepka: 410 i pusty stan"]
    accounts["accounts/<br/>usunięcie konta"]
    audit["audit/<br/>dziennik audytowy"]
  end
  subgraph syncp["account-sync (sync-main.ts)"]
    ctrl["sync/sync.controller<br/>POST /chrome-sync/command"]
    verifier["sync/home-token.verifier<br/>tokeny Home, plan"]
    service["sync/sync.service<br/>COMMIT, GET_UPDATES, CLEAR_SERVER_DATA"]
    internal["sync/internal.controller<br/>/internal/*"]
  end
  oauth --> tokens
  oauth --> homec
  tokens --> keys
  ctrl --> verifier
  ctrl --> service
  internal --> accounts
  accounts --> audit
```

Wspólny pakiet `packages/nexus-one-service-kit` dostarcza konfigurację, błędy RFC 9457, logi `pino`, telemetrię, weryfikację JWT, limity, kontrolę zdrowia, OpenAPI i plany
([Wspólny pakiet usług](../../../adr/nexus-one/0022-shared-service-kit.md)).

---

## 4. Komponenty serwera aktualizacji (`services/nexus-one-update-server/src/`)

| Plik | Rola |
|---|---|
| `server.ts`, `main.ts` | trasy: `POST /service/update2/json`, `POST /cr/report`, `POST /log/`, `GET /healthz`, `GET /protection/hosts.txt`, `POST /protection/report`, `GET /repo/*` |
| `omaha.ts` | wybór wydania i odpowiedź Omaha 4 |
| `cup.ts` | podpis CUP (`X-Cup-Server-Proof`, `ETag`) |
| `threats.ts`, `update-threats.ts` | lista zagrożeń z otwartych źródeł i wyjątki |
| `intake.ts` | przyjmowanie raportów awarii, dzienników i zgłoszeń listy zagrożeń |
| `config.ts` | konfiguracja walidowana przy starcie |

---

## 5. Komponenty przeglądarki (`przegladarka/`)

```mermaid
flowchart TB
  subgraph browser_process["Proces przeglądarki"]
    account["browser/account<br/>NexusAccountCore, klient OIDC, pieczętowanie tokenów"]
    profiles["browser/profiles<br/>rodzaj profilu, ProfilePolicyProvider, godziny dostępu"]
    protection["browser/protection<br/>lista zagrożeń, preferencje ochrony"]
    collections["browser/collections i workspaces<br/>kolekcje i przestrzenie robocze (preferencje)"]
    ui["browser/ui<br/>account, access, color, layout, protection,<br/>side_panel, signin, views, webui"]
    services["services<br/>adresy usług, konfiguracja Gaia"]
  end
  subgraph renderer["Proces renderera (WebUI)"]
    pages["webui/src/pages<br/>Lit i TypeScript"]
  end
  pages -- "chrome.send (mostek)" --> ui
  ui --> account
  ui --> profiles
  ui --> protection
  ui --> collections
  account --> services
  profiles --> account
```

Legenda: `browser/android` zawiera rdzeń konta, aktywności i skróty Androida (Android — plan); `app/` zawiera teksty i ikony wektorowe; `overrides/` i `patches/` zmieniają drzewo Chromium
([Model nakładki na Chromium](../../../adr/nexus-one/0001-chromium-overlay-model.md)).

---

## 6. Przekroje

### 6.1 Bezpieczeństwo

TLS 1.3 na serwerze Caddy, JWT ES256 Nexus Home weryfikowane przez JWKS, JWT EdDSA fasady ([Tokeny dostępu i sesje fasady konta](../../../adr/nexus-one/0015-auth-tokens.md)), CSP stron WebUI z Trusted Types, szyfrowanie sekretów w bazie
kluczem `DANACO_NEXUS_1_KEK`, szyfrowanie end-to-end danych wrażliwych Sync ([Szyfrowanie end-to-end w Sync](../../../adr/nexus-one/0021-sync-end-to-end-passphrase.md)). Szczegóły: [Model zagrożeń](../security/threat-model.md).

### 6.2 Obserwowalność

OpenTelemetry w każdej usłudze: ślady (HTTP, SQL, Valkey), metryki RED (liczba, błędy, czas) i biznesowe (logowania, zatwierdzenia Sync). Logi `pino` w formacie JSON z `trace_id`. Alarmy o niedziałających
adresach wysyła platforma (`danaco-sondy`); alarmy awarii trafiają na adres `support@danaco-nexus.pl`.

### 6.3 Wdrożenie

Systemd i Docker Compose na serwerze produkcyjnym, po jednym stosie na etap, za serwerem Caddy platformy; wersje i promocje przez wspólne skrypty wydań ([Stos etapu i wydania](../../../../tools/nexus-one-stack/README.md),
[Wydania Nexus One przez lokalną kontrolę skryptów wydań](../../../adr/nexus-one/0074-releases-through-the-local-gate.md)). Dawny wariant Kubernetes z Helm i Terraform oraz serwer nginx usunięto 2026-10-11; historia zostaje w git.

### 6.4 Wersjonowanie API

Punkty konta mają prefiks `/v1` tam, gdzie wymaga tego protokół; punkty OAuth zachowują ścieżki Gaia (`/oauth2/...`). OpenAPI 3.1 generuje `pnpm openapi` do `services/nexus-one-sync/openapi.json`, a test kontraktu pilnuje zgodności
([Kontrakty API](api-contracts.md)).

---

*Koniec dokumentu. Architektura techniczna — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
