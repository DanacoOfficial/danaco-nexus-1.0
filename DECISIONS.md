# Indeks decyzji architektonicznych (ADR)

Pełne ADR w formacie MADR: `docs/adr/`.

| ADR | Tytuł | Streszczenie | Status |
|---|---|---|---|
| [0001](docs/adr/0001-chromium-overlay-model.md) | Model forka Chromium: nakładka (łatki + nadpisania) na przypiętą wersję | Przeglądarka jako nakładka (łatki, nadpisania, `//nexus`) na przypiętą wersję Chromium zamiast kopii drzewa. | zaakceptowana |
| [0002](docs/adr/0002-browser-ui-views-and-webui-lit.md) | Interfejs przeglądarki: rama natywna w Views, strony wewnętrzne jako WebUI (Lit + Mojo) | Rama natywna w Views (C++), strony wewnętrzne jako WebUI Lit + Mojo, kolory z tokenów przez mikser. | zaakceptowana |
| [0003](docs/adr/0003-no-electron.md) | Electron nie jest używany | Electron nie jest używany — każda funkcja ma odpowiednik w Chromium. | zaakceptowana |
| [0004](docs/adr/0004-web-portals-react-tailwind.md) | Portale webowe: React + Tailwind CSS na wspólnych tokenach | Portale jako statyczne SPA React + Tailwind na zmiennych CSS z tokenów. | zaakceptowana |
| [0005](docs/adr/0005-sync-protocol-server.md) | Synchronizacja: serwer protokołu Chromium Sync z szyfrowaniem E2E danych wrażliwych | Serwer protokołu Chromium Sync; hasła i dane wrażliwe szyfrowane E2E kluczem Nigori klienta. | zaakceptowana |
| [0006](docs/adr/0006-backend-nestjs-postgres-redis.md) | Backend: NestJS, PostgreSQL, Redis (Valkey), bezstanowe kontenery, gotowość multi-region | NestJS/Fastify, Drizzle, PostgreSQL 18, Valkey 9, zod, pino, OpenTelemetry; region jako parametr. | zaakceptowana |
| [0007](docs/adr/0007-updater.md) | Nexus Updater: Omaha 4 (`//chrome/updater`) na Windows i macOS, repozytoria APT/RPM na Linux | `//chrome/updater` (Omaha 4, CUP) na Windows i macOS, APT/RPM z GPG na Linux. | zaakceptowana |
| [0008](docs/adr/0008-extensions-mv3-cws.md) | Rozszerzenia: pełna zgodność z Manifest V3 i instalacja z Chrome Web Store | Pełna zgodność MV3 i instalacja z Chrome Web Store (jedyny zachowany kontakt z Google obok CRLSet). | zaakceptowana |
| [0009](docs/adr/0009-assistant-naming.md) | Nazwa „Nexus Copilot” — identyfikatory techniczne `assistant` | Identyfikatory techniczne `assistant`; nazwa „Nexus Copilot” tylko w zasobach tekstowych. | zaakceptowana |
| [0010](docs/adr/0010-no-google-services.md) | Brak kluczy Google API i usług Google | Brak kluczy Google API; Sync, metryki, tłumaczenie, Safe Browsing, wyszukiwarka domyślna zastąpione lub wyłączone. | zaakceptowana |
| [0011](docs/adr/0011-nexus-url-scheme.md) | Schemat `nexus://` dla stron wewnętrznych | `nexus://` jako alias wyświetlania `chrome://` (wzorzec Edge/Brave). | zaakceptowana |
| [0012](docs/adr/0012-sync-module-placement.md) | Serwer Sync jako moduł `nexus-account`, wdrażany jako osobny proces | Serwer Sync jako moduł `nexus-account` z osobnym punktem wejścia i Deploymentem. | zaakceptowana |
| [0013](docs/adr/0013-custom-sync-types.md) | Własne typy synchronizacji: kolekcje i workspace'y | Kolekcje i workspace'y jako własne typy Sync w polach `EntitySpecifics` 500000001/500000002. | zastąpiona przez 0027 |
| [0014](docs/adr/0014-proprietary-codecs-widevine.md) | Widevine i kodeki własnościowe: domyślnie wyłączone, włączane flagami GN | Kodeki własnościowe i Widevine wyłączone domyślnie; flagi GN i procedura włączenia. | zaakceptowana |
| [0015](docs/adr/0015-auth-tokens.md) | Tokeny: JWT EdDSA z JWKS, refresh token z rotacją i wykrywaniem ponownego użycia | JWT EdDSA z JWKS i rotacją kluczy; refresh token z rotacją i wykrywaniem ponownego użycia. | zaakceptowana |
| [0016](docs/adr/0016-local-stack-without-containers.md) | Testy integracyjne: Testcontainers z natywnym zapleczem zastępczym | Testcontainers dla testów integracyjnych (natywne zaplecze wycofane po instalacji Dockera). | zastąpiona (aktualizacja w treści) |
| [0017](docs/adr/0017-logo-direction.md) | Znak Nexus One: kierunek „Ciągła N” (złożona wstęga) | Wybrany na podstawie ważonej oceny 4 kierunków (16 px, monochrom, unikalność, skalowalność). | zastąpiona przez 0020 |
| [0018](docs/adr/0018-frontend-toolchain.md) | Narzędzia frontendowe: TypeScript 6.0, Vitest 5 w trybie przeglądarkowym, pnpm | TS 6 ze względu na typescript-eslint; komponenty testowane w prawdziwym Chromium. | zaakceptowana |
| [0019](docs/adr/0019-browser-authentication.md) | Uwierzytelnianie przeglądarki: endpointy OAuth2 zgodne z Gaia i wbudowana konfiguracja Gaia | Account jako serwer OAuth 2.1 dla klienta przeglądarki; Sync i tokeny obsługuje kod upstream. | zaakceptowana |
| [0021](docs/adr/0021-sync-end-to-end-passphrase.md) | Szyfrowanie E2E w Sync: obowiązkowe hasło synchronizacji dla danych wrażliwych | Serwer wydaje klucze keystore, ale typy wrażliwe przyjmuje tylko przy `CUSTOM_PASSPHRASE` i polu `encrypted`. | zaakceptowana |
| [0022](docs/adr/0022-shared-service-kit.md) | Wspólny `@nexus/service-kit` dla usług w osobnych repozytoriach | Zależność od źródła (`link:`) w pracy i CI; wersja z GitHub Packages w wydaniach. | zaakceptowana |
| [0023](docs/adr/0023-portal-origin-and-service-tokens.md) | Portale na wspólnym originie i tokeny usług wydawane przez Account | `my.<domena>` z `/`, `/cloud/`, `/assistant/`; `POST /v1/auth/service-token` wymienia token portalu na `aud` usługi. | zaakceptowana |
| [0024](docs/adr/0024-cloud-storage-encryption-and-scanning.md) | Nexus Cloud: szyfrowanie segmentowe, tus na S3 multipart, ClamAV | Segmenty 64 KiB AES-256-GCM kluczem konta (odczyt zakresów), tus 1.0, skan INSTREAM przed udostępnieniem pobrania. | zaakceptowana |
| [0025](docs/adr/0025-assistant-gateway.md) | Brama modeli asystenta: adaptery, fallback, SSE, klucze użytkowników | Izomorficzne adaptery `fetch`, fallback tylko przed pierwszą deltą, zdarzenia `meta/delta/error/done`, limity i kolejka w Valkey, klucze szyfrowane KEK. | zaakceptowana |
| [0026](docs/adr/0026-webui-build-and-side-panel.md) | Strony WebUI Nexus i sidebar | Lit + DS budowane Vite w `webui/`, pakowane GRIT; `WebUIMessageHandler` do przeglądarki; sidebar na `SidePanelRegistry` upstream z wpisami Nexus. | zaakceptowana |
| [0027](docs/adr/0027-collections-sync-via-preferences.md) | Synchronizacja kolekcji przez PREFERENCES | Pref `nexus.collections` na allowliście syncable (id 190000, wymaga historii), bez zmian serwera Sync. | zaakceptowana |
| [0028](docs/adr/0028-profile-kinds-and-family-filter.md) | Rodzaje profili i filtr rodzinny | `nexus.profile.kind`; profil rodzinny filtrowany `NavigationThrottle` (blocklist/allowlist hostów), biznesowy przez polityki Chromium + SSO. | zaakceptowana |
| [0020](docs/adr/0020-logo-danaco-nexus-family.md) | Znak Nexus One w rodzinie Danaco Nexus: kierunek „Brama” | Kafel, Aurora, grubość, punkt i Figtree z Danaco Nexus; łuk rodzica domknięty podstawą; geometria w `draw.ts`. | zaakceptowana |
