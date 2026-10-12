# Panel administratora (`@nexus-mail/admin`)

## Cel

Administracja organizacji i platformy Nexus Mail: domeny z kreatorem DNS, użytkownicy (wyszukiwanie kont i zarządzanie ich istniejącymi skrzynkami: wstrzymanie wysyłki, aliasy,
legal hold, usunięcie), grupy, skrzynki współdzielone, role (właściciel, administrator, helpdesk, audytor), kwarantanna, retencja, ślad wiadomości, audyt z eksportem,
monitoring (kondycja, kolejka, certyfikaty, raporty DMARC i TLS-RPT). Osobiste konto i jego skrzynka `@nexus.mail.pl` powstają przy rejestracji w Nexus Home, więc portal ich nie zakłada
(ADR-0106); poczta nie ma limitów wysyłania, odbierania ani miejsca ustawianych w portalu, bo rozmiar wynika z planu konta (ADR-0107). Niezależne od planu ustawienie organizacji,
które zostaje, to retencja poczty.
Role rozstrzyga `admin-api` (ADR-0025); portal pokazuje wszystkie sekcje i wyjaśnia odmowę. Hasła, drugi składnik i zasady logowania należą do Nexus Home. Aplikacja Next.js
z warstwą BFF, działa pod ścieżką `/admin` hosta poczty (`src/base-path.ts`), port deweloperski 13102.

## Kto korzysta

Administratorzy organizacji i platformy (logowanie OIDC, klient `nexus-mail-admin`). Utrzymanie: zespół Nexus Mail.

## Konfiguracja (zmienne środowiska, walidowane przy starcie: `src/server/config.ts`)

| Zmienna | Znaczenie |
|---|---|
| `PUBLIC_URL` | publiczny adres portalu |
| `HOME_ISSUER`, `OIDC_CLIENT_ID`, `HOME_ACCOUNT_URL` | wystawca tokenów, identyfikator klienta, odnośnik do ustawień konta w Home |
| `ADMIN_API_URL` | adres `admin-api` |
| `VALKEY_URL`, `SESSION_KEY`, `SESSION_TTL_DAYS` | magazyn sesji; sesje administratorów są krótkie (domyślnie dobę, najwyżej 7 dni) |

Wartości z plików czyta `withFileSecrets`; sekretów nie wpisuje się do repozytorium.

## Trasy

| Trasa | Rola |
|---|---|
| `/` | interfejs portalu |
| `/auth/login`, `/auth/callback`, `/auth/logout` | logowanie OIDC i wylogowanie |
| `/signed-out` | ekran nieudanego logowania (komunikat z katalogu, bez surowego kodu) |
| `/api/admin/{ścieżka}` | pośrednik do `admin-api`, tylko trasy z listy dozwolonych (`src/server/admin-proxy.ts`) |
| `/api/me` | tożsamość zalogowanej osoby |

## Bezpieczeństwo

Pośrednik przepuszcza wyłącznie wymienione metody i ścieżki, odrzuca żądania zmieniające dane z obcej witryny i dokłada token sesji; nie podejmuje decyzji o rolach.
Nonce i polityka CSP z `src/proxy.ts`. Eksport CSV neutralizuje komórki zaczynające się od znaku formuły. Operacje nieodwracalne wymagają potwierdzenia w oknie (ADR-0090).

## Polecenia

```bash
pnpm --filter @nexus-mail/admin dev        # synchronizuje zasoby znaku, potem next dev
pnpm --filter @nexus-mail/admin build      # jw., potem next build
pnpm --filter @nexus-mail/admin sync-brand # sam znak i ikony karty (ADR-0091)
pnpm --filter @nexus-mail/admin typecheck
```

Testy: `pnpm test` z korzenia monorepo.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `src/` | kod: strony, sekcje portalu, klient `admin-api`, serwer (BFF), katalog tekstów | zespół (git) | tak |
| `public/icons/`, `public/brand/` | ikony karty i znak aktywnego kierunku | `pnpm sync-brand` | nie (poza git) |
| `public/robots.txt` | zakaz indeksowania | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem; `public/icons/` i `public/brand/` są generowane i nie wchodzą do repozytorium. Plików roboczych i kopii tu się nie zostawia.
