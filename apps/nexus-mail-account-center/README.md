<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-account-center/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Account Center (`@nexus-mail/account-center`)

| | |
|---|---|
| **Produkt** | Nexus Mail |
| **Rodzaj** | Poczta elektroniczna w ekosystemie Danaco Nexus |
| **Opis** | Nexus Mail jest systemem poczty elektronicznej z kalendarzem, kontaktami i notatkami, obsługiwanym przez klienta web, aplikację desktopową i mobilną oraz panele konta i administratora, zintegrowanym z kontem Nexus Home i asystentem Nexus. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | v0.1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Account Center (`@nexus-mail/account-center`) |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper aplikacji Account Center, osoba utrzymująca wdrożenie aplikacji, kontrola wydań Nexus Mail |
| **Przeznaczenie** | Opisuje przeznaczenie, konfigurację, trasy, zabezpieczenia i polecenia aplikacji Account Center, aby deweloper mógł ją uruchomić i rozwijać. |
| **Zakres** | przeznaczenie aplikacji, konfiguracja, trasy, zabezpieczenia, polecenia, wykaz plików, sprzątanie |
| **Poza zakresem** | zakładanie konta i hasło (Nexus Home), skrzynki i limity poczty (płaszczyzna sterowania poczty), portal administratora ([Panel administratora](../nexus-mail-admin/README.md)) |
| **Dokument nadrzędny** | Aplikacje klienckie |
| **Dokumenty powiązane** | [Panel administratora](../nexus-mail-admin/README.md) · [Pakiet design-system](../../packages/nexus-mail-design-system/README.md) · [Pakiet i18n](../../packages/nexus-mail-i18n/README.md) · [Pakiet brand](../../packages/nexus-mail-brand/README.md) |
| **Źródła normatywne** | `aplikacja/apps/nexus-mail-account-center/src/server/config.ts` · `aplikacja/apps/nexus-mail-account-center/src/proxy.ts` · [Account Center bez zakładania skrzynki](../../docs/adr/nexus-mail/0105-account-center-without-creation-mailboxes.md) |
| **Zasada nadrzędna** | Gdy opis w tym dokumencie i kod aplikacji różnią się, rozstrzyga kod aplikacji. |

## Spis treści

1. [Cel](#1-cel)
2. [Kto korzysta](#2-kto-korzysta)
3. [Konfiguracja](#3-konfiguracja)
4. [Trasy](#4-trasy)
5. [Bezpieczeństwo](#5-bezpieczeństwo)
6. [Polecenia](#6-polecenia)
7. [Wykaz](#7-wykaz)
8. [Sprzątanie](#8-sprzątanie)
9. [Kryteria odbioru](#9-kryteria-odbioru)

---

## 1. Cel

Samoobsługa poczty osoby z kontem Nexus Home: widok jej skrzynki (adres, zajęte miejsce, przejście
do poczty), aliasy, grupy i domeny własne z kreatorem DNS.

Aplikacja **nie zakłada skrzynki**: konto Nexus zakłada się w Nexus Home, a przy rejestracji
powstaje konto z adresem `@nexus.mail.pl`, które jest jednocześnie skrzynką
([decyzja: Account Center bez zakładania skrzynki](../../docs/adr/nexus-mail/0105-account-center-without-creation-mailboxes.md)).
Osoba bez skrzynki dostaje odnośnik do rejestracji w Home (`<host konta Home>/create-account`).

Rozmiar skrzynki wynika z planu konta, więc nie ma tu limitu miejsca
([decyzja: panele bez limitów wysyłki, odbioru i przydziału](../../docs/adr/nexus-mail/0107-panels-without-limits-sending-acceptance-and-allocation.md)).
Hasło, drugi składnik i urządzenia są w Nexus Home; aplikacja tylko odsyła do jego ustawień konta
([decyzja: konta Nexus Home](../../docs/adr/nexus-mail/0031-accounts-nexus-home.md)).

Aplikacja Next.js z warstwą BFF działa pod ścieżką `/ustawienia` hosta poczty
(`src/base-path.ts`), port deweloperski 13101.

---

## 2. Kto korzysta

Osoby z aktywnym kontem Nexus Home (logowanie OIDC, klient `nexus-mail-account-center`).
Utrzymanie: zespół Nexus Mail.

---

## 3. Konfiguracja

Zmienne środowiska są walidowane przy starcie w `src/server/config.ts`.

| Zmienna | Znaczenie |
|---|---|
| `PUBLIC_URL` | publiczny adres aplikacji ze ścieżką bazową |
| `HOME_ISSUER`, `OIDC_CLIENT_ID` | wystawca tokenów (Nexus Home) i identyfikator klienta |
| `HOME_ACCOUNT_URL` | ustawienia konta w Home (odnośnik „bezpieczeństwo konta”); z jego hosta powstaje też odnośnik do rejestracji `/create-account` |
| `CONTROL_PLANE_URL` | płaszczyzna sterowania poczty |
| `WEBMAIL_URL` | webmail, do którego prowadzi odnośnik „Przejdź do poczty” |
| `MAIL_DOMAINS` | domeny platformy oferowane przy zakładaniu grup, po przecinku |
| `VALKEY_URL`, `SESSION_KEY`, `SESSION_TTL_DAYS` | magazyn sesji (klucz 32 bajty base64, szyfrowanie sesji w spoczynku) |

Wartości z plików (`*_FILE`) czyta `withFileSecrets`; sekretów nie wpisuje się do repozytorium.

---

## 4. Trasy

| Trasa | Rola |
|---|---|
| `/` | interfejs: skrzynki, grupy, domeny, odnośnik do ustawień konta |
| `/auth/login`, `/auth/callback`, `/auth/logout` | logowanie OIDC i wylogowanie |
| `/signed-out` | ekran nieudanego logowania (komunikat z katalogu, bez surowego kodu) |
| `/api/mailboxes` | przegląd: skrzynka, domeny, odnośniki do poczty, ustawień konta i rejestracji w Home (tylko odczyt; skrzynek się tu nie zakłada) |
| `/api/mailboxes/{id}/aliases` | aliasy skrzynki |
| `/api/groups`, `/api/groups/{id}` | grupy |
| `/api/domains`, `/api/domains/{nazwa}`, `/api/domains/{nazwa}/verify` | domeny własne, kreator DNS, weryfikacja |
| `/api/me` | tożsamość zalogowanej osoby |

---

## 5. Bezpieczeństwo

| Zabezpieczenie | Zachowanie |
|---|---|
| Żądania z obcej witryny | żądania zmieniające dane odrzuca kontrola `crossSiteRejected` |
| Polityka treści | nonce i ścisła polityka CSP z `src/proxy.ts`; strona nie ładuje nic z innych źródeł |
| Limit prób | dodawanie i weryfikacja domen mają limit prób na sesję (odpowiedź 429 z `Retry-After`); to ochrona platformy, nie limit korzystania z poczty |
| Brak zakładania skrzynek | w aplikacji nie ma CAPTCHA, sprawdzania dostępności adresu ani ciasteczka urządzenia ([decyzja: Account Center bez zakładania skrzynki](../../docs/adr/nexus-mail/0105-account-center-without-creation-mailboxes.md)); CAPTCHA jest przy rejestracji w Nexus Home |
| Operacje nieodwracalne | wymagają potwierdzenia w oknie ([decyzja: potwierdzenia operacji nieodwracalnych](../../docs/adr/nexus-mail/0090-confirmation-operations-irreversible.md)) |

---

## 6. Polecenia

```bash
pnpm --filter @nexus-mail/account-center dev        # synchronizuje zasoby znaku, potem next dev
pnpm --filter @nexus-mail/account-center build      # synchronizuje zasoby znaku, potem next build
pnpm --filter @nexus-mail/account-center sync-brand # sam znak i ikony karty
pnpm --filter @nexus-mail/account-center typecheck
```

Zasoby znaku w aplikacjach web opisuje
[decyzja: zasoby znaku w aplikacjach web](../../docs/adr/nexus-mail/0091-assets-mark-in-apps-web.md).
Testy: `pnpm test` z korzenia monorepo.

---

## 7. Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `src/` | kod: strony, komponenty, serwer (BFF), katalog tekstów | zespół (git) | tak |
| `public/icons/`, `public/brand/` | ikony karty i znak aktywnego kierunku | `pnpm sync-brand` | nie (poza git) |
| `public/robots.txt` | zakaz indeksowania | zespół (git) | tak |

---

## 8. Sprzątanie

Zmiany wyłącznie commitem; `public/icons/` i `public/brand/` są generowane i nie wchodzą do
repozytorium. Plików roboczych i kopii tu się nie zostawia.

---

## 9. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Konfiguracja opisana w rozdziale „Konfiguracja” odpowiada walidacji w kodzie | porównanie tabeli z `src/server/config.ts` |
| Trasy z rozdziału „Trasy” istnieją | porównanie tabeli z katalogiem `src/app` |
| Aplikacja się buduje | `pnpm --filter @nexus-mail/account-center build` |
| Typy są poprawne | `pnpm --filter @nexus-mail/account-center typecheck` |
| Testy przechodzą | `pnpm test` w korzeniu `aplikacja` |

---

*Koniec dokumentu. Account Center — Stan wdrożenia, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
