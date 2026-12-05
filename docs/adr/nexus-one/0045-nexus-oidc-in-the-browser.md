<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0045-nexus-oidc-in-the-browser.md -->
<!-- Responsibility:   Documents 0045-nexus-oidc-in-the-browser.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Logowanie przeglądarki kontem Nexus (OIDC) i dostęp stron do API Nexusa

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
| **Tytuł** | Logowanie przeglądarki kontem Nexus (OIDC) i dostęp stron do API Nexusa |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-10-01); od 2026-10-11 wystawcą OIDC jest Nexus Home ([Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md)) |
| **Odbiorcy** | deweloper · tester |
| **Przeznaczenie** | Ustala klienta OIDC w przeglądarce, dostęp stron WebUI do API Nexusa bez CORS i wymianę tokenu dla Sync. |
| **Zakres** | klient OIDC, adresy, dostęp stron do API, panel plików, ustawienia konta, wymiana tokenu dla Sync, stan Sync po ponownym uruchomieniu |
| **Poza zakresem** | konta w Nexus Home — [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md); punkty Gaia — [Uwierzytelnianie przeglądarki przez punkty zgodne z Gaia](0019-browser-authentication.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md) · [Uwierzytelnianie przeglądarki przez punkty zgodne z Gaia](0019-browser-authentication.md) · [Usługi na stagingu Danaco Nexus](0046-nexus-one2-staging-services.md) · [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) |
| **Źródła normatywne** | `przegladarka/browser/account/nexus_account_core.cc` · `przegladarka/browser/account/nexus_oidc.cc` · `przegladarka/browser/ui/nexus_browsertest.cc` · `sync/apps/api/src/oauth/oauth.service.ts` · `infrastruktura/e2e/nexus-staging-smoke.py` |
| **Zasada nadrzędna** | Przeglądarka jest publicznym klientem OIDC `nexus-one-desktop` (PKCE), a tokeny odświeżania przechowuje zaszyfrowane kluczem systemu. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)
4. [Uzupełnienie z 2026-10-01: wymiana tokenu dla Sync](#4-uzupełnienie-z-2026-10-01-wymiana-tokenu-dla-sync)
5. [Uzupełnienie: Sync po ponownym uruchomieniu](#5-uzupełnienie-sync-po-ponownym-uruchomieniu)

---

## 1. Kontekst

Asystent, pliki i konto są usługami Danaco Nexus ([Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md)).
Kontrakt Nexusa (`docs/integrations/nexus-one.md`) opisuje przeglądarkę jako publicznego klienta OIDC `nexus-one-desktop`
(PKCE S256, powrót `<wystawca>/oauth/nexus-one/callback`, rotacja tokenu odświeżania, zasoby `nexus-api` i `nexus-one-sync`).
API Nexusa jest przeznaczone dla klientów natywnych: nie odpowiada na zapytania wstępne CORS, a na stagingu zapytanie
wstępne (bez nagłówka `Authorization`) zatrzymuje hasło Basic (`OPTIONS /api/conversations` kończył się kodem 401). Dotychczas
strony WebUI brały tokeny z `IdentityManager` (konto Gaia przez fasadę).

---

## 2. Decyzja

| Obszar | Rozstrzygnięcie |
|---|---|
| Klient OIDC | `NexusAccountService` (jeden na profil oryginalny) otwiera stronę logowania w karcie, `NexusSignInThrottle` przechwytuje powrót i wymienia kod na tokeny; token odświeżania leży w preferencjach profilu zaszyfrowany kluczem systemu (`OSCrypt`); odświeżanie pojedynczo (rotacja), token dostępu w pamięci na zasób; kod 401 usługi oddaje odrzucony token, który wypada z pamięci; odrzucone odświeżenie wylogowuje konto |
| Adres | `nexus_issuer` w GN (domyślnie `https://danaco-nexus.pl`, staging `https://test.danaco-nexus.pl`) i przełącznik `--nexus-issuer`; API asystenta i plików to API wystawcy (`nexus_assistant_api = nexus_cloud_api = nexus_issuer`) |
| Dostęp stron do API bez CORS | strony z prawem do sieci (asystent, Cloud, nowa karta) dostają listę dostępu na origin API Nexusa (`CorsOriginPatternSetter`, mechanizm uprawnień hostów rozszerzeń); zapytanie idzie bez zapytania wstępnego, a zakres ogranicza CSP `connect-src`; Nexus nie dodaje CORS dla `chrome://` |
| Panel plików | `/api/cloud/*`: lista, wyszukiwanie, pobieranie, wysyłanie małych plików jednym żądaniem i dużych w kawałkach, udostępnienia linkiem (także z edycją, hasłem i datą wygaśnięcia); „Otwórz w Nexusie” prowadzi do modułu plików aplikacji Nexus (`/m/cloud`) |
| Nowa karta | tryb „Szukaj w plikach” i karta „Ostatnie w Cloud” ([Strona startowa z rozmową z Nexus i pasek narzędzi Nexus](0042-start-page-and-toolbar-design.md)) |
| Ustawienia | konto (adres e-mail), „Zarządzaj kontem” (`/portal/konto` Nexusa), „Wyloguj się” |

---

## 3. Konsekwencje

- Chromium Sync loguje się przez fasadę Gaia, która przyjmuje token wystawcy (RFC 8693: `resource=nexus-one-sync`, weryfikacja JWKS,
  powiązanie po `sub`), a konto główne Chromium ustawia `NexusAccountService`: jedno logowanie
  ([Usługi na stagingu Danaco Nexus](0046-nexus-one2-staging-services.md)).
- Test przeglądarkowy `NexusAccountBrowserTest` sprawdza cały przepływ na lokalnym wystawcy (kod, rotacja, unieważnienie,
  wylogowanie) i zapytanie strony do API bez CORS.

---

## 4. Uzupełnienie z 2026-10-01: wymiana tokenu dla Sync

- `infrastruktura/e2e/nexus-staging-smoke.py` odtwarza żądania przeglądarki na stagingu (logowanie, kod, tokeny, rotacja
  na zasób, rozmowa z kontekstem strony i SSE) i potwierdza zgodność z kontraktem.
- Fasada przyjmuje wymianę tokenu (RFC 8693): `subject_token` to token wystawcy dla `nexus-one-sync` (zakres `nexus.sync`),
  a `actor_token` to `id_token` tego samego logowania; konto Nexus One wiąże `sub` wystawcy (`external_identities`).
  Niepotwierdzony adres zakłada nowe konto, ale nie przejmuje istniejącego z tym adresem.

---

## 5. Uzupełnienie: Sync po ponownym uruchomieniu

- Chromium na komputerze trzyma konto Nexus jako zalogowane bez zgody Sync i synchronizuje w trybie transportu (dane konta, a nie
  „funkcja Sync”); `SetPrimaryAccount(kSync)` nie zmienia tego stanu, więc wiersz stanu nowej karty i testy patrzą na stan transportu.
- Po starcie przeglądarka pobiera dane konta z `/oauth2/v1/userinfo` z nagłówkiem `Authorization: OAuth <token>`
  (`GaiaOAuthClient`), a nie `Bearer`; fasada przyjmuje oba schematy (bez tego Sync przywróconego profilu stał w stanie
  „Initializing”, co wykryto w maszynie Windows).
- `accountcapabilities:batchGet` odpowiada: wyświetlanie adresu e-mail, propozycje synchronizacji historii bez ograniczeń dla
  nieletnich i wybór wyszukiwarki są prawdziwe; funkcje wyłącznie Google, kontrola rodzicielska Chromium i zasady firmowe Google
  są fałszywe, także dla kont dzieci. Filtr rodzinny działa przez zasady Chromium z Nexusa
  ([Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](0059-families-and-organisations-in-nexus.md)).

---

*Koniec dokumentu. Logowanie przeglądarki kontem Nexus (OIDC) i dostęp stron do API Nexusa — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
