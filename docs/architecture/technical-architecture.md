# Technical Architecture Document — Nexus One

| Pole | Wartość |
|---|---|
| Wersja | 1.0 |
| Data | 2026-09-29 |
| Powiązane | `prd.md`, `data-model.md`, `api-contracts.md`, `sequences.md`, `../adr/` |

## 0. Stan od 2026-10-01: Nexus One w pakiecie Danaco Nexus

Decyzje właściciela (ADR-0041, ADR-0043) zmieniły podział usług: konto, asystent, pliki i
kalendarz to usługi **Danaco Nexus** (jedno konto we wszystkich produktach), a nexus-one2 wdraża
tylko usługi samej przeglądarki: fasadę konta Chromium (Gaia) z wymianą tokenu Nexusa na sesję
Sync, serwer Sync i serwer aktualizacji (Omaha 4 + CUP, lista zagrożeń, repozytoria apt/dnf) —
na `danaco-nexus` przez systemd + compose (ADR-0046). Usługi `nexus-cloud` i `nexus-copilot`
oraz tryb lokalny asystenta są wycofane; rozdziały 1–2 opisują pierwotny projekt.

```mermaid
flowchart LR
  user([Użytkownik]) --> browser[Nexus One<br/>Chromium 154 + nakładka]
  browser -- "OIDC PKCE, tokeny per zasób" --> oidc[Danaco Nexus<br/>OIDC]
  browser -- "Bearer: rozmowy, SSE, pliki,<br/>kalendarz, zasady profilu" --> api[Danaco Nexus<br/>API]
  browser -- "RFC 8693: token Nexusa → sesja Sync" --> facade[Nexus One Account<br/>fasada Gaia]
  facade -- "JWKS" --> oidc
  browser -- "protokół Chromium Sync" --> sync[Nexus One Sync]
  browser -- "Omaha 4 + CUP, lista zagrożeń" --> update[Serwer aktualizacji]
  update --> repo[(Repozytoria apt / dnf<br/>podpis OpenPGP)]
  api --> cloud[(Nextcloud konta)]
```

Szczegóły kontraktu: `docs/integration/nexus-przedsionek.md` i kontrakt w repozytorium Nexusa
(`docs/integracje/nexus-one.md`); przepływy przeglądarki: ADR-0045 (logowanie, dostęp stron
WebUI do API), ADR-0046 (jedno logowanie z Sync), ADR-0047 (edycja plików, kalendarz),
ADR-0048 (zasady profilu), ADR-0049 (`@nexus` w pasku adresu).

## 1. Kontekst systemu (C4 poziom 1)

```mermaid
C4Context
  title Nexus One — kontekst systemu
  Person(user, "Użytkownik", "Przegląda sieć, synchronizuje dane, korzysta z asystenta AI")
  Person(admin, "Administrator IT", "Wdraża przeglądarkę i polityki w firmie")
  System(nexus, "Nexus One", "Przeglądarka + usługi Account, Sync, Cloud, asystent AI")
  System_Ext(idp, "Dostawcy tożsamości", "Google, Microsoft, Apple, GitHub, firmowe OIDC/SAML")
  System_Ext(llm, "Dostawcy modeli AI", "OpenAI, Anthropic, Google Gemini, OpenRouter")
  System_Ext(cws, "Chrome Web Store", "Rozszerzenia MV3")
  System_Ext(pay, "Dostawca płatności", "Subskrypcje")
  System_Ext(mail, "Serwer SMTP", "Wiadomości weryfikacyjne")
  Rel(user, nexus, "Używa")
  Rel(admin, nexus, "Konfiguruje polityki")
  Rel(nexus, idp, "OIDC / SAML 2.0")
  Rel(nexus, llm, "HTTPS, streaming")
  Rel(nexus, cws, "Instalacja i aktualizacja rozszerzeń")
  Rel(nexus, pay, "Webhooki, sesje płatności")
  Rel(nexus, mail, "SMTP + STARTTLS")
```

## 2. Kontenery (C4 poziom 2)

```mermaid
C4Container
  title Nexus One — kontenery
  Person(user, "Użytkownik")
  System_Boundary(client, "Urządzenie użytkownika") {
    Container(browser, "Nexus One Browser", "Chromium 154 + nakładka C++/TS", "Rama Views, WebUI Lit, silnik Sync, updater")
    Container(ollama, "Ollama (opcjonalnie)", "Lokalny serwer modeli", "Tryb lokalny asystenta")
  }
  System_Boundary(cloud, "Nexus Cloud Platform (Kubernetes)") {
    Container(edge, "Nginx Ingress", "Nginx", "TLS 1.3, CSP, limity, routing")
    Container(portal, "Portale", "React + Tailwind (statyczne)", "Account, Cloud, asystent")
    Container(account, "Account API", "NestJS", "Konta, auth, MFA, passkeys, SSO, sesje, subskrypcje")
    Container(sync, "Sync API", "NestJS (nexus-account, osobny proces)", "Protokół Chromium Sync")
    Container(files, "Cloud API", "NestJS", "Pliki, wersje, kosz, udostępnianie, backup")
    Container(assistant, "Assistant API", "NestJS", "Brama modeli, SSE, historia rozmów")
    Container(updates, "Update Server", "NestJS", "Omaha 4, CUP, kanały")
    ContainerDb(pg, "PostgreSQL 18", "Baza", "Schematy: account, sync, cloud, assistant, updates")
    ContainerDb(valkey, "Valkey 9", "Cache", "Limity, wyzwania WebAuthn, kolejki")
    ContainerDb(s3, "Magazyn S3", "MinIO / S3", "Obiekty Cloud, avatary, paczki aktualizacji")
    Container(clam, "ClamAV", "clamd", "Skanowanie uploadów")
    Container(otel, "OpenTelemetry Collector", "OTLP", "Traces, metrics → Prometheus/Tempo")
  }
  Rel(user, browser, "Używa")
  Rel(browser, edge, "HTTPS")
  Rel(browser, ollama, "HTTP localhost")
  Rel(edge, portal, "HTTP")
  Rel(edge, account, "HTTP")
  Rel(edge, sync, "HTTP (protobuf)")
  Rel(edge, files, "HTTP")
  Rel(edge, assistant, "HTTP (SSE)")
  Rel(edge, updates, "HTTP")
  Rel(account, pg, "SQL")
  Rel(sync, pg, "SQL")
  Rel(files, pg, "SQL")
  Rel(assistant, pg, "SQL")
  Rel(updates, pg, "SQL")
  Rel(account, valkey, "RESP")
  Rel(files, valkey, "RESP")
  Rel(assistant, valkey, "RESP")
  Rel(files, s3, "S3 API")
  Rel(account, files, "Upload avatara (token usługowy)")
  Rel(files, clam, "INSTREAM")
```

## 3. Komponenty (C4 poziom 3)

### 3.1. Account API

```mermaid
flowchart LR
  subgraph account["nexus-account (proces Account API)"]
    auth["AuthModule<br/>hasło, OIDC, SAML, sesje"]
    mfa["MfaModule<br/>TOTP, kody zapasowe"]
    passkeys["PasskeysModule<br/>WebAuthn L3"]
    tokens["TokensModule<br/>JWT EdDSA, JWKS, refresh"]
    users["UsersModule<br/>profil, avatar, RODO"]
    devices["DevicesModule<br/>urządzenia, sesje"]
    billing["SubscriptionsModule<br/>plany, limity, dostawca płatności"]
    audit["AuditModule<br/>zdarzenia bezpieczeństwa"]
    rl["RateLimitModule<br/>Valkey, blokady"]
    mail["MailModule<br/>SMTP"]
  end
  auth --> tokens
  auth --> mfa
  auth --> passkeys
  auth --> audit
  auth --> rl
  users --> mail
  users --> audit
  devices --> tokens
  billing --> users
```

### 3.2. Sync API

```mermaid
flowchart LR
  req["POST /chrome-sync/command<br/>ClientToServerMessage"] --> guard["JwtGuard<br/>(JWKS lokalnie)"]
  guard --> dispatcher["CommandDispatcher"]
  dispatcher --> commit["CommitHandler<br/>wersje, konflikty"]
  dispatcher --> updates["GetUpdatesHandler<br/>progress markers"]
  dispatcher --> clear["ClearServerDataHandler"]
  commit --> policy["EncryptionPolicy<br/>odrzuca jawne hasła"]
  commit --> store["SyncEntityRepository<br/>PostgreSQL schemat sync"]
  updates --> store
  clear --> store
```

### 3.3. Cloud API

```mermaid
flowchart LR
  upload["UploadsModule<br/>tus 1.0, multipart"] --> scan["ScanModule<br/>clamd INSTREAM"]
  upload --> quota["QuotaModule<br/>limity planów"]
  upload --> storage["StorageModule<br/>S3, SSE-C klucz konta"]
  files["FilesModule<br/>drzewo, wersje, kosz"] --> storage
  shares["SharesModule<br/>linki, uprawnienia, wygaśnięcie"] --> files
  backups["BackupsModule<br/>kopie profilu"] --> storage
  keys["KeysModule<br/>koperta KEK/DEK"] --> storage
```

### 3.4. Assistant API

```mermaid
flowchart LR
  chat["ChatController<br/>SSE"] --> orchestrator["ChatOrchestrator<br/>kolejka, fallback, timeout"]
  orchestrator --> registry["ProviderRegistry"]
  registry --> openai["OpenAiProvider"]
  registry --> anthropic["AnthropicProvider"]
  registry --> gemini["GeminiProvider"]
  registry --> ollama["OllamaProvider"]
  registry --> openrouter["OpenRouterProvider"]
  orchestrator --> keys["ProviderKeysService<br/>klucze użytkownika AES-GCM"]
  orchestrator --> conv["ConversationsService<br/>historia"]
  docs["DocumentsController<br/>PDF, DOCX, TXT"] --> extract["DocumentExtractor"]
  extract --> orchestrator
```

### 3.5. Przeglądarka — komponenty Nexus w drzewie Chromium

```mermaid
flowchart TB
  subgraph browser_process["Proces przeglądarki"]
    branding["//nexus/branding<br/>BRANDING, ikony, strings"]
    account_svc["//nexus/browser/account<br/>NexusAccountService (KeyedService)"]
    sync_cfg["//nexus/browser/sync<br/>przekierowanie Sync, logowanie"]
    sidebar["//nexus/browser/ui/views/sidebar<br/>panele boczne"]
    workspaces["//nexus/browser/workspaces<br/>WorkspaceService"]
    assistant_b["//nexus/browser/assistant<br/>ekstrakcja treści, Mojo"]
    cloud_b["//nexus/browser/cloud<br/>pobrania do Cloud, backup"]
    color["//nexus/browser/ui/color<br/>mikser kolorów z tokenów"]
    profiles["//nexus/browser/profiles<br/>typy profili"]
    webui["//nexus/browser/ui/webui<br/>kontrolery WebUI"]
  end
  subgraph renderer["Proces renderera (WebUI)"]
    pages["//nexus/webui/*<br/>Lit + TypeScript"]
  end
  pages -- Mojo --> webui
  webui --> account_svc
  webui --> workspaces
  webui --> assistant_b
  webui --> cloud_b
  sync_cfg --> account_svc
  sidebar --> webui
```

## 4. Przekroje

### 4.1. Bezpieczeństwo

TLS 1.3 na Ingress, mTLS między usługami w klastrze (siatka usług opcjonalna — Linkerd), JWT EdDSA
(ADR-0015), CSP (4.3a), szyfrowanie at rest: PostgreSQL (szyfrowanie wolumenów + kolumny wrażliwe
AES-256-GCM kluczem z KEK), S3 SSE. Szczegóły: `docs/security/` (F10).

### 4.2. Obserwowalność

OpenTelemetry SDK w każdej usłudze: traces (HTTP, SQL, Valkey, S3, dostawcy AI), metryki RED (rate, errors,
duration) i biznesowe (logowania, commity sync, bajty uploadu, tokeny AI). Logi `pino` JSON z `trace_id`.
Prometheus + Grafana + Tempo + Loki; alerty w `infrastruktura/monitoring/alerts.yaml`, kolektor
`infrastruktura/monitoring/otel-collector.yaml`.

### 4.3. Wdrożenie

Kubernetes (Helm chart `infrastruktura/helm/nexus`, instalowany przez Terraform), jeden Deployment na
proces, HPA na CPU, PodDisruptionBudget, NetworkPolicy „deny all” z wyjątkami (ingress
controller, DNS, porty zależności), migracje bazy jako Job przed wdrożeniem, przestrzeń nazw z
Pod Security `restricted`.
Lokalnie: Docker Compose albo stos natywny (ADR-0016). Przewodnik: `infrastruktura/docs/deployment.md`.

Stan wobec projektu (30.09.2026): HPA skaluje tylko po CPU (bez opóźnienia p95 — wymaga adaptera
metryk), chart nie serwuje portali. Walidacja: `helm lint` + `kubeconform -strict` (30/30).

### 4.3a. Nagłówki portali

Portale to statyczne paczki (Vite) bez renderowania po stronie serwera, więc CSP jest stała:
`script-src 'self'` bez nonce, `style-src 'self' 'unsafe-inline'` (style komponentów), `frame-ancestors
'none'` (`infrastruktura/compose/portal-headers.conf`). API mają własną restrykcyjną CSP. Nonce dotyczy
stron renderowanych przez serwer, których obecnie nie ma.

### 4.4. Wersjonowanie API

Ścieżka `/v1/…`; zmiany łamiące → `/v2`. OpenAPI 3.1 generowane z kodu (`pnpm openapi`), publikowane jako
artefakt CI; klienci TypeScript generowani (`openapi-typescript` + `openapi-fetch`).
