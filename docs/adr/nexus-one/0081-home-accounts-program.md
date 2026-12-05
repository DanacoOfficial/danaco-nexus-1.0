<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0081-home-accounts-program.md -->
<!-- Responsibility:   Documents 0081-home-accounts-program.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Program kont Nexus Home jako dostawca tożsamości

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (łatki i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-11-15 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Program kont Nexus Home jako dostawca tożsamości |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-11-15, decyzje D3–D5 planu wykonawczego Danaco Nexus 1.0); uzupełnia [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md), nie zastępuje jej |
| **Odbiorcy** | deweloper · administrator usług · zespół Nexus Home |
| **Przeznaczenie** | Ustala, że logowanie, tokeny OIDC i wylogowanie jednokrotne dla Nexus One obsługuje program kont Nexus Home, a plan i dostęp Sync odczytuje z `/api/dostep` Nexus Home. |
| **Zakres** | dostawca tożsamości, zawartość tokenów, odczyt dostępu, adresy, wylogowanie zaplecza, skutki dla Sync |
| **Poza zakresem** | rejestracja i usunięcie konta — [Konto przeglądarki to konto Nexus Home](0072-browser-account-is-the-home-account.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) · [Odbiorca wylogowania jednokrotnego w Sync](0063-backchannel-logout-receiver-in-sync.md) · ADR-0021 Nexus Home (`internal-repositories/nexus-home/dokumentacja/adr/0021-program-accounts.md`) |
| **Źródła normatywne** | `sync/apps/api/src/home/` · `sync/apps/api/src/sync/home-token.verifier.ts` · `sync/apps/api/test/support/home.ts` · umowa kont `umowy/konta/openapi.yaml` |
| **Zasada nadrzędna** | Konto klienta pozostaje kontem Nexus Home; tożsamość wydaje program kont, decyzję o dostępie — Nexus Home. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

[Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) ustaliła, że konta, hasła i logowanie prowadzi Nexus Home. Danaco Official zdecydował 15.11.2026, że w Nexus Home konta prowadzi osobny program kont (pakiet `nexus_accounts`, usługa `danaco-nexus-accounts` na koncie `danaco-nexus-auth`, własna baza `nexus_accounts`), a token logowania służy wyłącznie uwierzytelnieniu (D3).

## 2. Decyzja

| Nr | Decyzja | Uzasadnienie |
|---|---|---|
| 1 | Wystawcą tokenów dla Nexus One pozostaje `https://danaco-nexus.pl` (staging `https://test.danaco-nexus.pl`); obsługuje go program kont pod tymi samymi adresami `/.well-known/*`, `/oauth/*` | Sync i przeglądarka nie zmieniają konfiguracji wystawcy ani kluczy |
| 2 | `id_token` i `userinfo` niosą wyłącznie `sub`, `email`, `email_verified`, `name`, `locale` (oraz `sid` w `id_token`); pola `nexus_plan`, `nexus_apps` i pokrewne nie występują | plan i dostęp zmieniają się bez nowego tokenu |
| 3 | Plan, dostęp do Sync i limity Nexus One odczytuje z `/api/dostep` Nexus Home (klucz aplikacji) | jedno źródło decyzji o dostępie |
| 4 | Wylogowanie jednokrotne (`POST /oauth2/backchannel-logout` w Sync) wysyła program kont | program kont prowadzi sesje i rodziny tokenów |
| 5 | Usunięcie konta i zdarzenia konta do Sync wysyła program kont (kolejka usunięć Sync, zdarzenia aplikacji) | dane konta i kolejki są w bazie programu kont |

## 3. Konsekwencje

- Kod Sync nie czyta usuniętych oświadczeń planu; mock Home w testach (`sync/apps/api/test/support/home.ts`) wstawia tylko oświadczenia tożsamości.
- Przełączenie ruchu z Nexus Home na program kont nie zmienia adresów ani kluczy widzianych przez Nexus One; procedura: `deploy/program-kont.md` repozytorium Nexus Home.
- [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) obowiązuje bez zmian w zakresie danych przeglądarki i fasady Gaia.

---

*Koniec dokumentu. Program kont Nexus Home jako dostawca tożsamości — Specyfikacja docelowa, wersja 1.0, 2026-11-15.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
