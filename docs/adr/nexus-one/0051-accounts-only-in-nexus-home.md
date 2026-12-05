<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0051-accounts-only-in-nexus-home.md -->
<!-- Responsibility:   Documents 0051-accounts-only-in-nexus-home.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Konta wyłącznie w Nexus Home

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
| **Tytuł** | Konta wyłącznie w Nexus Home |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-10-07) |
| **Odbiorcy** | deweloper · administrator usług |
| **Przeznaczenie** | Ustala, że konta, hasła, logowanie i dostęp do aplikacji prowadzi wyłącznie Nexus Home, a Nexus One zachowuje tylko fasadę Gaia, Sync i dane przeglądarki. |
| **Zakres** | zakres usuniętych funkcji kont, zakres pozostawiony, powiązanie danych przeglądarki z kontem Home, weryfikacja tokenów, odświeżanie sesji, unieważnianie, konfiguracja, tabele |
| **Poza zakresem** | rejestracja i usunięcie konta — [Konto przeglądarki to konto Nexus Home](0072-browser-account-is-the-home-account.md) i [Natychmiastowe usunięcie konta Nexus One](0070-immediate-account-erasure.md); dostęp a plan — [Dostęp do Sync a plan płatny](0062-access-plan-and-leftover-account-tables.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md) · [Odbiorca wylogowania jednokrotnego w Sync](0063-backchannel-logout-receiver-in-sync.md) · [Natychmiastowe usunięcie konta Nexus One](0070-immediate-account-erasure.md) · [Nexus Sync](../../architecture/nexus-one/sync.md) |
| **Źródła normatywne** | `sync/apps/api/src/home/` · `sync/apps/api/src/oauth/` · `sync/apps/api/src/sync/home-token.verifier.ts` · `sync/apps/api/src/config.ts` · `sync/apps/api/test/integration/home-contract.test.ts` · umowa kont w repozytorium głównym (`umowy/konta/openapi.yaml`) |
| **Zasada nadrzędna** | Konto prowadzi wyłącznie Nexus Home; Nexus One przechowuje tylko dane przeglądarki przypięte do identyfikatora `sub` konta Home. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

Konta, hasła, logowanie i dostęp do aplikacji prowadzi Nexus Home (umowa kont w repozytorium głównym, `umowy/konta`). Home jest
dostawcą OIDC pod tymi samymi adresami i z tymi samymi kluczami, pod którymi działał dawniej Nexus (odkrywanie, JWKS,
`/oauth/token`, `/oauth/userinfo`), i odpowiada, kto to jest i czy konto ma dostęp do aplikacji: `GET /api/access/me` (token użytkownika)
oraz `GET /api/access/accounts/{id}` (klucz aplikacji). Każde aktywne konto ma dostęp do wszystkich aplikacji. Decyzja
[Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md) zostawiała w fasadzie własne konta „o ile
Nexus ich nie przejmie”.

---

## 2. Decyzja

| Obszar | Rozstrzygnięcie |
|---|---|
| Jedno źródło kont | fasada Nexus One nie przyjmuje rejestracji ani haseł, drugiego składnika, kluczy dostępu, logowania zewnętrznymi dostawcami i SSO organizacji, nie ma planów i płatności, poczty, profilu i listy sesji konta, eksportu i usunięcia konta, awatarów ani portalu webowego; usunięty kod: `auth`, `mfa`, `passkeys`, `identity`, `billing`, `mail`, `me`, `privacy`, `avatars`, `jobs`, `internal`, `apps/portal` |
| Co zostaje | to, co wynika z protokołów Chromium i z danych przeglądarki: fasada Gaia (wymiana tokenu Home, odświeżenie, `userinfo`, `tokeninfo`, `accountcapabilities`, `revoke`), serwer Sync, widok danych Sync (`/v1/me/sync`), urządzenia i sesje przeglądarki, zaślepka dawnych filtrów rodzinnych (`/v1/me/family/*`) |
| Dane przeglądarki | wiszą na koncie lokalnym przypiętym do `sub` Home: nowe konto dostaje `id` równe `sub`; konta sprzed Home zostają powiązane przez `external_identities` (dostawca serwer produkcyjny, wartość zachowana, bo tak zapisano powiązania) po potwierdzonym adresie e-mail przy pierwszym logowaniu |
| Weryfikacja tokenów | podpis, wystawca, odbiorca i ważność z JWKS Home (ES256, biblioteka `jose`); wymiana tokenu wymaga `aud=nexus-one-sync`, zakresu `nexus.sync` i `id_token` tego samego logowania, a potem pytania `GET /api/access/me?aplikacja=nexus-one` tokenem użytkownika (kod 401: token wylogowany lub konto zablokowane; `dostep=false`: brak dostępu, kod 403 `access_denied`) |
| Odświeżenie sesji Chromium | fasada pyta Home kluczem aplikacji (`GET /api/access/accounts/{sub}`); brak dostępu, konto zablokowane lub usunięte albo sesja konta nigdy niepowiązanego z Home kończy sesję na stałe (token dostępu przez listę odrzuceń w Valkey), a osoba loguje się ponownie w Home; przy niedostępnym Home odpowiedź to 503 `temporarily_unavailable`, a sesja zostaje; imię i adres fasada bierze z odpowiedzi Home |
| Sync i tokeny Home | Sync przyjmuje też tokeny Home (`aud=nexus-one-sync`, zakres `nexus.sync`): konto lokalne to to powiązane z `sub`, a osoba bez wcześniejszego logowania w Nexus One dostaje 403 `account_not_linked`; token odrzucony przez Home (wylogowanie, zmiana hasła, blokada, usunięcie konta) dostaje w Sync 401 `token_revoked` przy najbliższym odczycie planu (około minuty), także przed sprawdzeniem powiązania (401, nie 403); wywołanie back-channel logout i usunięcie konta (`/internal/accounts/{sub}/delete`, zdarzenie `konto_usuniete`) kończą go od razu ([Odbiorca wylogowania jednokrotnego w Sync](0063-backchannel-logout-receiver-in-sync.md)) |
| Konfiguracja | `DANACO_NEXUS_1_HOME_ISSUER`, `DANACO_NEXUS_1_HOME_JWKS_URL`, `DANACO_NEXUS_1_HOME_API_URL` (domyślnie wystawca), `DANACO_NEXUS_1_HOME_APP_KEY` albo `DANACO_NEXUS_1_HOME_APP_KEY_FILE`, `DANACO_NEXUS_1_HOME_CLIENT_IDS`; fasada nie startuje z wystawcą bez klucza aplikacji |
| Tabele | schemat i migracje Drizzle bez zmian (hasła, TOTP, klucze dostępu, organizacje, płatności leżą nieużywane): ich usunięcie jest nieodwracalne i należy do decyzji właściciela |

---

## 3. Konsekwencje

- Zgodność z umową kont sprawdza `home-contract.test.ts` (schematy odpowiedzi, operacje, poświadczenia oraz nazwy aplikacji,
  zakresów i klientów względem `openapi.yaml`; ścieżka umowy z `DANACO_NEXUS_1_HOME_CONTRACT`).
- Usunięcie konta w Home dochodzi do Sync przez `POST /internal/accounts/{sub}/delete` (sekret `X-Nexus-One-Sekret`): Home kolejkuje
  i wysyła to wywołanie przy usunięciu konta, a Sync kasuje całe konto Nexus One z danymi i dziennikiem audytowym natychmiast
  ([Natychmiastowe usunięcie konta Nexus One](0070-immediate-account-erasure.md)). Przebieg na stagingu nie został sprawdzony na żywo.
- Lokalny stos z portalami konta, plików i asystenta oraz testami end-to-end opartymi na logowaniu hasłem w portalu został usunięty
  razem z usługami plików i asystenta; obecny test end-to-end to `infrastruktura/e2e/nexus-one.spec.ts`.
- Sync nie sprawdza planu płatnego; tabela `account.subscriptions` i typ `plan` nie są czytane
  ([Dostęp do Sync a plan płatny](0062-access-plan-and-leftover-account-tables.md)).
- Filtry rodzinne i widok danych Sync nie mają klienta po usunięciu portalu; zarządzanie rodzinami przejmuje Nexus Home i Nexus
  ([Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](0059-families-and-organisations-in-nexus.md)).

---

*Koniec dokumentu. Konta wyłącznie w Nexus Home — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
