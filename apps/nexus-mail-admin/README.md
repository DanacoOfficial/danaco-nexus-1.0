<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-admin/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Panel administratora (`@nexus-mail/admin`)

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
| **Tytuł** | Panel administratora (`@nexus-mail/admin`) |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper portalu administratora, osoba utrzymująca wdrożenie aplikacji, kontrola wydań Nexus Mail |
| **Przeznaczenie** | Opisuje przeznaczenie, konfigurację, trasy, zabezpieczenia i polecenia portalu administratora, aby deweloper mógł go uruchomić i rozwijać. |
| **Zakres** | przeznaczenie portalu, konfiguracja, trasy, zabezpieczenia, polecenia, wykaz plików, sprzątanie |
| **Poza zakresem** | role i operacje po stronie `admin-api`, hasła i zasady logowania (Nexus Home), konta osobiste ([Account Center](../nexus-mail-account-center/README.md)) |
| **Dokument nadrzędny** | Aplikacje klienckie |
| **Dokumenty powiązane** | [Account Center](../nexus-mail-account-center/README.md) · [Pakiet design-system](../../packages/nexus-mail-design-system/README.md) · [Pakiet i18n](../../packages/nexus-mail-i18n/README.md) · [Pakiet brand](../../packages/nexus-mail-brand/README.md) |
| **Źródła normatywne** | `aplikacja/apps/nexus-mail-admin/src/server/config.ts` · `aplikacja/apps/nexus-mail-admin/src/server/admin-proxy.ts` · `aplikacja/apps/nexus-mail-admin/src/proxy.ts` · [Role portalu administratora](../../docs/adr/nexus-mail/0025-panel-admin-rbac.md) |
| **Zasada nadrzędna** | Gdy opis w tym dokumencie i kod portalu różnią się, rozstrzyga kod portalu. |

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

Administracja organizacji i platformy Nexus Mail:

| Obszar | Zakres |
|---|---|
| Domeny | kreator DNS |
| Użytkownicy | wyszukiwanie kont i zarządzanie ich istniejącymi skrzynkami: wstrzymanie wysyłki, aliasy, legal hold, usunięcie |
| Grupy i skrzynki współdzielone | zarządzanie |
| Role | właściciel, administrator, helpdesk, audytor |
| Poczta | kwarantanna, retencja, ślad wiadomości |
| Audyt | audyt operacji organizacji, audyt usług i dziennik bezpieczeństwa serwera poczty (dwa ostatnie dla ról platformy), z filtrami i eksportem CSV ([decyzja: dziennik bezpieczeństwa w panelu](../../docs/adr/nexus-mail/0131-log-security-in-panel-admin.md)) |
| Monitoring | kondycja, kolejka, certyfikaty, raporty DMARC i TLS-RPT |

Osobiste konto i jego skrzynka `@nexus.mail.pl` powstają przy rejestracji w Nexus Home, więc portal
ich nie zakłada
([decyzja: konta osobiste w panelu administratora](../../docs/adr/nexus-mail/0106-panel-admin-accounts-personal-only-management.md)).
Poczta nie ma limitów wysyłania, odbierania ani miejsca ustawianych w portalu, bo rozmiar wynika
z planu konta
([decyzja: panele bez limitów wysyłki, odbioru i przydziału](../../docs/adr/nexus-mail/0107-panels-without-limits-sending-acceptance-and-allocation.md)).
Niezależne od planu ustawienie organizacji, które zostaje, to retencja poczty.

Role rozstrzyga `admin-api`
([decyzja: role portalu administratora](../../docs/adr/nexus-mail/0025-panel-admin-rbac.md));
portal pokazuje wszystkie sekcje i wyjaśnia odmowę. Hasła, drugi składnik i zasady logowania należą
do Nexus Home.

Aplikacja Next.js z warstwą BFF działa pod ścieżką `/admin` hosta poczty (`src/base-path.ts`), port
deweloperski 13102.

---

## 2. Kto korzysta

Administratorzy organizacji i platformy (logowanie OIDC, klient `nexus-mail-admin`). Utrzymanie:
zespół Nexus Mail.

---

## 3. Konfiguracja

Zmienne środowiska są walidowane przy starcie w `src/server/config.ts`.

| Zmienna | Znaczenie |
|---|---|
| `PUBLIC_URL` | publiczny adres portalu |
| `HOME_ISSUER`, `OIDC_CLIENT_ID`, `HOME_ACCOUNT_URL` | wystawca tokenów, identyfikator klienta, odnośnik do ustawień konta w Home |
| `ADMIN_API_URL` | adres `admin-api` |
| `VALKEY_URL`, `SESSION_KEY`, `SESSION_TTL_DAYS` | magazyn sesji; sesje administratorów są krótkie (domyślnie dobę, najwyżej 7 dni) |

Wartości z plików czyta `withFileSecrets`; sekretów nie wpisuje się do repozytorium.

---

## 4. Trasy

| Trasa | Rola |
|---|---|
| `/` | interfejs portalu |
| `/auth/login`, `/auth/callback`, `/auth/logout` | logowanie OIDC i wylogowanie |
| `/signed-out` | ekran nieudanego logowania (komunikat z katalogu, bez surowego kodu) |
| `/api/admin/{ścieżka}` | proxy do `admin-api`, tylko trasy z listy dozwolonych (`src/server/admin-proxy.ts`) |
| `/api/me` | tożsamość zalogowanej osoby |

---

## 5. Bezpieczeństwo

| Zabezpieczenie | Zachowanie |
|---|---|
| Proxy | przepuszcza wyłącznie wymienione metody i ścieżki, odrzuca żądania zmieniające dane z obcej witryny i dokłada token sesji; nie podejmuje decyzji o rolach |
| Polityka treści | nonce i polityka CSP z `src/proxy.ts` |
| Eksport CSV | neutralizuje komórki zaczynające się od znaku formuły |
| Operacje nieodwracalne | wymagają potwierdzenia w oknie ([decyzja: potwierdzenia operacji nieodwracalnych](../../docs/adr/nexus-mail/0090-confirmation-operations-irreversible.md)) |

---

## 6. Polecenia

```bash
pnpm --filter @nexus-mail/admin dev        # synchronizuje zasoby znaku, potem next dev
pnpm --filter @nexus-mail/admin build      # synchronizuje zasoby znaku, potem next build
pnpm --filter @nexus-mail/admin sync-brand # sam znak i ikony karty
pnpm --filter @nexus-mail/admin typecheck
```

Zasoby znaku w aplikacjach web opisuje
[decyzja: zasoby znaku w aplikacjach web](../../docs/adr/nexus-mail/0091-assets-mark-in-apps-web.md).
Testy: `pnpm test` z korzenia monorepo.

---

## 7. Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `src/` | kod: strony, sekcje portalu, klient `admin-api`, serwer (BFF), katalog tekstów | zespół (git) | tak |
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
| Proxy przepuszcza wyłącznie trasy z listy dozwolonych | porównanie rozdziału „Trasy” z `src/server/admin-proxy.ts` |
| Strony składają się z komponentów systemu projektowego ([decyzja: strony paneli z komponentów](../../docs/adr/nexus-mail/0132-pages-panels-with-components-system.md)) | przegląd `src`: brak `<button`, `<input`, `<select`, `<table` i klas ramek wpisanych wprost |
| Aplikacja się buduje | `pnpm --filter @nexus-mail/admin build` |
| Typy są poprawne | `pnpm --filter @nexus-mail/admin typecheck` |
| Testy przechodzą | `pnpm test` w korzeniu `aplikacja` |

---

*Koniec dokumentu. Panel administratora — Stan wdrożenia, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
