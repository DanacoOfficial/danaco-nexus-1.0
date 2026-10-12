# ADR-0051: Konta wyłącznie w Nexus Home

- Status: zaakceptowana
- Data: 2026-10-07

## Kontekst
Konta, hasła, logowanie i dostęp do aplikacji prowadzi Nexus Home (umowa kont: repozytorium główne,
`umowy/konta`). Home jest dostawcą OIDC pod tymi samymi adresami i z tymi samymi kluczami, pod którymi
działał dawniej Nexus (odkrywanie, JWKS, `/oauth/token`, `/oauth/userinfo`), i odpowiada, kto to jest
i czy konto ma dostęp do aplikacji: `GET /api/dostep/ja` (token użytkownika) oraz
`GET /api/dostep/konta/{id}` (klucz aplikacji). Każde aktywne konto ma dostęp do wszystkich aplikacji.
ADR-0043 zostawiał w Nexus One Account własne konta „o ile Nexus ich nie przejmie”.

## Decyzja
- **Jedno źródło kont.** Nexus One Account nie przyjmuje rejestracji ani haseł, MFA, passkeys, logowania
  zewnętrznymi dostawcami i SSO organizacji, nie ma planów i płatności, poczty, profilu i listy sesji
  konta, eksportu i usunięcia konta, awatarów ani portalu webowego. Usunięty kod: `auth`, `mfa`,
  `passkeys`, `identity`, `billing`, `mail`, `me`, `privacy`, `avatars`, `jobs`, `internal`, `apps/portal`.
- **Zostaje to, co wynika z protokołów Chromium i z danych przeglądarki:** fasada Gaia (wymiana tokenu Home,
  odświeżenie, `userinfo`, `tokeninfo`, `accountcapabilities`, `revoke`), serwer Sync, filtry rodzinne
  i widok danych Sync (`/v1/me/family/*`, `/v1/me/sync`), urządzenia i sesje przeglądarki.
- **Dane przeglądarki wiszą na koncie lokalnym przypiętym do `sub` Home.** Nowe konto dostaje `id` równe
  `sub`; konta sprzed Home zostają powiązane przez `external_identities` (dostawca `danaco-nexus`, wartość
  zachowana, bo tak zapisano powiązania) po potwierdzonym adresie e-mail przy pierwszym logowaniu.
- **Weryfikacja tokenów:** podpis, wystawca, odbiorca i ważność z JWKS Home (ES256, `jose`). Wymiana
  tokenu wymaga `aud=nexus-one-sync`, zakresu `nexus.sync` i `id_token` tego samego logowania, a potem pytania
  `GET /api/dostep/ja?aplikacja=nexus-one` tokenem użytkownika (401 = token wylogowany lub konto zablokowane;
  `dostep=false` = brak dostępu, 403 `access_denied`).
- **Odświeżenie sesji Chromium** pyta Home kluczem aplikacji (`GET /api/dostep/konta/{sub}`). Brak dostępu,
  konto zablokowane lub usunięte albo sesja konta nigdy niepowiązanego z Home kończy sesję na stałe (token
  dostępu przez listę odrzuceń w Valkey); osoba loguje się ponownie w Home. Przy niedostępnym Home odpowiedź
  to 503 `temporarily_unavailable`, a sesja zostaje. Imię i adres bierze z odpowiedzi Home.
- **Sync przyjmuje też tokeny Home** (`aud=nexus-one-sync`, zakres `nexus.sync`): konto lokalne to to
  powiązane z `sub`; osoba bez wcześniejszego logowania w Nexus One dostaje 403 `account_not_linked`.
  Token odrzucony przez Home (wylogowanie, zmiana hasła, blokada) dostaje w Sync 401 `token_revoked` przy najbliższym
  odczycie planu (do minuty), nie dopiero po wygaśnięciu; wywołanie back-channel logout Home (`POST /oauth2/backchannel-logout`)
  kończy go od razu (`sid`: tokeny tej sesji Home; samo `sub`: sesje konta tutaj i tokeny wydane do chwili wylogowania).
  W sesji Chromium unieważnienie widać przy odświeżeniu.
- **Adresy i klucz z konfiguracji etapu:** `NEXUS_HOME_ISSUER`, `NEXUS_HOME_JWKS_URL`, `NEXUS_HOME_API_URL`
  (domyślnie wystawca), `NEXUS_HOME_APP_KEY` / `NEXUS_HOME_APP_KEY_FILE`, `NEXUS_HOME_CLIENT_IDS`. API konta
  nie startuje z wystawcą bez klucza aplikacji.
- **Tabele zostają.** Schemat i migracje Drizzle bez zmian (hasła, TOTP, passkeys, organizacje, płatności
  leżą nieużywane): ich usunięcie jest nieodwracalne i należy do decyzji właściciela.

## Konsekwencje
- Zgodność z umową kont sprawdza `apps/api/test/integration/home-contract.test.ts` (schematy odpowiedzi,
  operacje, poświadczenia i nazwy aplikacji, zakresów, klientów względem `openapi.yaml`; ścieżka z
  `NEXUS_HOME_CONTRACT`, domyślnie kopia na serwerze).
- (Od 12.10.2026, ADR-0070: to wywołanie kasuje całe konto Nexus One z danymi i dziennikiem audytowym, natychmiast.)
  Usunięcie konta w Home dochodzi do Sync przez `POST /wewnetrzne/konta/{sub}/usun` (sekret
  `X-Nexus-One-Sekret`) — Home kolejkuje i wysyła je przy usunięciu konta (`nexus_home/konta.py`,
  `sync_usuwanie.py`); przebieg na przedsionku nie został sprawdzony na żywo. Back-channel logout jest w umowie
  jako zaproponowany i Home go nie wysyła: sesja usuniętego konta kończy się przy odświeżeniu tokenu.
- Lokalny stos `infrastruktura/compose` (portale Account, Cloud, asystent i E2E F14) opierał się na logowaniu
  hasłem w portalu Account; usunięty 11.10.2026 razem z `chmura/` i `asystent/` (Cloud i Copilot są
  wycofane, ADR-0043). E2E na obecną architekturę: `infrastruktura/e2e/nexus-one.spec.ts`.
- Uzupełnienie 11.10.2026 (ADR-0062): Sync nie sprawdza planu płatnego; tabela `account.subscriptions` i typ `plan` nie są
  czytane (migracja `0005` jest jedyną zmianą); `PLAN_LIMITS` w `plans.ts` to zapas na wypadek odpowiedzi Home bez `limity`.
- Filtry rodzinne i widok danych Sync nie miały klienta po usunięciu portalu: panel w Nexus Home przejmuje je
  w ADR-0059 (rodzina i organizacje w Nexusie, dane Sync przez wewnętrzne punkty Sync).
