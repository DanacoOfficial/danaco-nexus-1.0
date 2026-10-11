# Account Center (`@nexus-mail/account-center`)

## Cel

Samoobsługa poczty osoby z kontem Nexus Home: założenie pierwszej skrzynki (z automatycznym przejściem do webmaila), kolejne skrzynki, aliasy, grupy i domeny własne
z kreatorem DNS. Hasło, drugi składnik i urządzenia są w Nexus Home; aplikacja tylko odsyła do jego ustawień konta (ADR-0031). Aplikacja Next.js z warstwą BFF,
działa pod ścieżką `/ustawienia` hosta poczty (`src/base-path.ts`), port deweloperski 13101.

## Kto korzysta

Osoby z aktywnym kontem Nexus Home (logowanie OIDC, klient `nexus-mail-account-center`). Utrzymanie: zespół Nexus Mail.

## Konfiguracja (zmienne środowiska, walidowane przy starcie: `src/server/config.ts`)

| Zmienna | Znaczenie |
|---|---|
| `PUBLIC_URL` | publiczny adres aplikacji ze ścieżką bazową |
| `HOME_ISSUER`, `OIDC_CLIENT_ID` | wystawca tokenów (Nexus Home) i identyfikator klienta |
| `HOME_ACCOUNT_URL` | ustawienia konta w Home (odnośnik „bezpieczeństwo konta”) |
| `CONTROL_PLANE_URL` | płaszczyzna sterowania poczty |
| `WEBMAIL_URL` | webmail, do którego osoba przechodzi po założeniu pierwszej skrzynki |
| `MAIL_DOMAINS` | domeny oferowane w formularzu, po przecinku |
| `VALKEY_URL`, `SESSION_KEY`, `SESSION_TTL_DAYS` | magazyn sesji (klucz 32 bajty base64, szyfrowanie sesji w spoczynku) |
| `CAPTCHA_SITE_KEY` | opcjonalny klucz publiczny widżetu Turnstile; bez niego CAPTCHA jest wyłączona (klucz tajny ma płaszczyzna sterowania, ADR-0042) |

Wartości z plików (`*_FILE`) czyta `withFileSecrets`; sekretów nie wpisuje się do repozytorium.

## Trasy

| Trasa | Rola |
|---|---|
| `/` | interfejs: skrzynki, grupy, domeny, odnośnik do ustawień konta |
| `/auth/login`, `/auth/callback`, `/auth/logout` | logowanie OIDC i wylogowanie |
| `/signed-out` | ekran nieudanego logowania (komunikat z katalogu, bez surowego kodu) |
| `/api/mailboxes`, `/api/availability` | lista i zakładanie skrzynek, sprawdzanie dostępności adresu |
| `/api/mailboxes/{id}/aliases` | aliasy skrzynki |
| `/api/groups`, `/api/groups/{id}` | grupy |
| `/api/domains`, `/api/domains/{nazwa}`, `/api/domains/{nazwa}/verify` | domeny własne, kreator DNS, weryfikacja |
| `/api/me` | tożsamość zalogowanej osoby |

## Bezpieczeństwo

Żądania zmieniające dane odrzuca kontrola żądań z obcej witryny (`crossSiteRejected`); nonce i polityka CSP z `src/proxy.ts`; ciasteczko urządzenia (podpisane, HttpOnly)
służy dziennemu limitowi zakładania skrzynek na przeglądarkę (ADR-0042) obok limitów na adres sieciowy i sesję. Sprawdzanie dostępności adresu
oraz dodawanie i weryfikacja domen mają własne limity prób (odpowiedź 429 z `Retry-After`), a przy ustawionym `CAPTCHA_SITE_KEY` zakładanie skrzynki
i sprawdzanie adresu niosą token `captchaToken` do weryfikacji przez płaszczyznę sterowania. Operacje nieodwracalne wymagają potwierdzenia w oknie (ADR-0090).

## Polecenia

```bash
pnpm --filter @nexus-mail/account-center dev        # synchronizuje zasoby znaku, potem next dev
pnpm --filter @nexus-mail/account-center build      # jw., potem next build
pnpm --filter @nexus-mail/account-center sync-brand # sam znak i ikony karty (ADR-0091)
pnpm --filter @nexus-mail/account-center typecheck
```

Testy: `pnpm test` z korzenia monorepo.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `src/` | kod: strony, komponenty, serwer (BFF), katalog tekstów | zespół (git) | tak |
| `public/icons/`, `public/brand/` | ikony karty i znak aktywnego kierunku | `pnpm sync-brand` | nie (poza git) |
| `public/robots.txt` | zakaz indeksowania | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem; `public/icons/` i `public/brand/` są generowane i nie wchodzą do repozytorium. Plików roboczych i kopii tu się nie zostawia.
