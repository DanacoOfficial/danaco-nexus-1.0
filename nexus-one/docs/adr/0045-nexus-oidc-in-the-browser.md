# ADR-0045: Logowanie przeglądarki kontem Nexus (OIDC) i dostęp stron do API Nexusa

- Status: zaakceptowana
- Data: 2026-10-01

## Kontekst
ADR-0043: asystent, pliki i konto są usługami Danaco Nexus. Kontrakt Nexusa
(`docs/integracje/nexus-one.md`, PR DanacoGroup/danaco-nexus#54) opisuje przeglądarkę jako publicznego
klienta OIDC `nexus-one-desktop` (PKCE S256, powrót `<wystawca>/oauth/nexus-one/callback`, rotacja
tokenu odświeżania, zasoby `nexus-api` i `nexus-one-sync`). API Nexusa jest API dla klientów
natywnych: nie odpowiada na zapytania wstępne CORS, a na przedsionku zapytanie wstępne (bez nagłówka
`Authorization`) zatrzymuje hasło Basic (sprawdzone 1.10: `OPTIONS /api/conversations` → 401).
Dotychczas strony WebUI brały tokeny z `IdentityManager` (konto Gaia przez `nexus-account`).

## Decyzja
- **Klient OIDC w przeglądarce:** `NexusAccountService` (jeden na profil oryginalny) otwiera stronę
  logowania Nexusa w karcie, `NexusSignInThrottle` przechwytuje powrót i wymienia kod na tokeny.
  Token odświeżania leży w prefach profilu zaszyfrowany kluczem systemu (OSCrypt); odświeżanie
  pojedynczo (rotacja), token dostępu w pamięci per zasób; 401 usługi oddaje odrzucony token, który
  wypada z pamięci; odrzucone odświeżenie wylogowuje konto.
- **Adres:** `nexus_issuer` w GN (domyślnie `https://danaco-nexus.pl`, przedsionek
  `https://test.danaco-nexus.pl`) i przełącznik `--nexus-issuer`; API asystenta i plików to API
  wystawcy (`nexus_assistant_api = nexus_cloud_api = nexus_issuer`).
- **Dostęp stron do API bez CORS:** strony z prawem do sieci (asystent, Cloud, nowa karta) dostają
  listę dostępu CORS na origin API Nexusa (`CorsOriginPatternSetter`, ten sam mechanizm co
  uprawnienia hostów rozszerzeń). Zapytanie idzie bez preflightu; zakres nadal ogranicza CSP
  `connect-src`. Nexus nie musi dodawać CORS dla `chrome://`.
- **Panel Cloud** korzysta z `/api/cloud/*` (lista, szukanie, pobieranie, przesyłanie małych plików
  jednym żądaniem i dużych w kawałkach, udostępnienia linkiem — także z edycją, hasłem i datą
  wygaśnięcia). „Otwórz w Nexusie” prowadzi do modułu Cloud aplikacji Nexus (`/m/cloud`).
- **Nowa karta:** tryb „Szukaj w plikach” i karta „Ostatnie w Cloud” (ADR-0042).
- **Ustawienia:** konto (e-mail), „Zarządzaj kontem” (`/portal/konto` Nexusa), „Wyloguj się”.

## Konsekwencje
- Chromium Sync nadal loguje się osobno, przez fasadę Gaia `nexus-account`. Następny krok:
  fasada przyjmuje token Nexusa (`resource=nexus-one-sync`, weryfikacja JWKS, powiązanie po `sub`),
  a konto główne Chromium ustawia `NexusAccountService` — jedno logowanie. Od ADR-0046 i ADR-0051 stos
  Sync działa na przedsionku i produkcji (`/health/ready` odpowiada 200, 11.10.2026); logowanie Home → Sync
  na żywo nie zostało powtórzone po przejściu na Home.
- Identyfikatory konsumentów OAuth `kNexusAssistant`/`kNexusCloud` (łatka 030) nie są już używane
  przez strony — do usunięcia razem z przejściem Sync na token Nexusa.
- Test przeglądarkowy `NexusAccountBrowserTest` sprawdza cały przepływ na lokalnym wystawcy
  (kod, rotacja, unieważnienie, wylogowanie) i zapytanie strony do API bez CORS.

## Uzupełnienie 2026-10-01 — sprawdzenie na żywo i wymiana tokenu dla Sync
- `infrastruktura/e2e/nexus-staging-smoke.py` odtwarza żądania przeglądarki na przedsionku: logowanie,
  kod, tokeny, rotacja per zasób, rozmowa z kontekstem strony i SSE — zgodne z kontraktem.
  Nexus wydaje `email_verified=false` dla niepotwierdzonych adresów (u niego to nie blokada).
- `nexus-account` przyjmuje wymianę tokenu (RFC 8693) `subject_token` = token Nexusa dla
  `nexus-one-sync` (ES256, `scope` z `nexus.sync`) + `actor_token` = `id_token` tego samego
  logowania; konto Nexus One wiąże `sub` Nexusa (`external_identities`, dostawca `danaco-nexus`).
  Niepotwierdzony adres zakłada nowe konto, ale nie przejmuje istniejącego z tym adresem.
- Kompilacje dla właściciela wskazują przedsionek (`build/args/staging.gni`) do czasu wdrożenia
  endpointów OIDC Nexus One na produkcji Nexusa.

## Uzupełnienie 1.10.2026 — Sync po ponownym uruchomieniu
- Chromium 154 na desktopie trzyma konto Nexus jako „zalogowane, bez zgody Sync” i synchronizuje
  w trybie transportu (dane konta, nie „funkcja Sync”); `SetPrimaryAccount(kSync)` nie zmienia
  tego stanu. Wiersz stanu nowej karty i testy E2E patrzą więc na stan transportu.
- Po starcie przeglądarka pobiera dane konta z `/oauth2/v1/userinfo` z nagłówkiem
  `Authorization: OAuth <token>` (`GaiaOAuthClient`), nie `Bearer`. Nexus One Account przyjmuje oba
  schematy; bez tego Sync przywróconego profilu stał w „Initializing” (wykryte w maszynie Windows).
- `accountcapabilities:batchGet` odpowiada (wcześniej 404): wyświetlanie e-maila, propozycje
  synchronizacji historii bez ograniczeń dla nieletnich i wybór wyszukiwarki — prawda; funkcje
  wyłącznie Google, kontrola rodzicielska i zasady firmowe — fałsz, także dla kont dzieci z rodziny
  (ADR-0033). Filtr rodzinny działa wyłącznie przez zarządzane preferencje z Nexus Sync, nie przez
  mechanizm nadzorowanych użytkowników Chromium; zasady firmowe — ADR-0048 i polityki platformy.
