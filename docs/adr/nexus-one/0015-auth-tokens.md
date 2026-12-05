<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0015-auth-tokens.md -->
<!-- Responsibility:   Documents 0015-auth-tokens.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Tokeny dostępu i sesje fasady konta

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
| **Tytuł** | Tokeny dostępu i sesje fasady konta |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta w części (2026-09-29); rotacja tokenu odświeżania i obsługa portali zastąpione w kodzie fasady zgodnie z opisem w rozdziale „Zmiany względem pierwotnego projektu” |
| **Odbiorcy** | deweloper · administrator usług |
| **Przeznaczenie** | Ustala rodzaje i czas życia tokenów wystawianych przez fasadę konta Nexus One oraz zasady podpisywania i unieważniania. |
| **Zakres** | token dostępu, publikacja kluczy, przechowywanie kluczy prywatnych, token odświeżania, ważność sesji |
| **Poza zakresem** | logowanie kontem Nexus Home — [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md); protokół fasady — [Uwierzytelnianie przeglądarki](0019-browser-authentication.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Uwierzytelnianie przeglądarki](0019-browser-authentication.md) · [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) · [Odbiorca wylogowania jednokrotnego w Sync](0063-backchannel-logout-receiver-in-sync.md) |
| **Źródła normatywne** | `sync/apps/api/src/tokens/tokens.service.ts` · `sync/apps/api/src/keys/signing-keys.service.ts` · `sync/apps/api/src/keys/jwks.controller.ts` |
| **Zasada nadrzędna** | Usługi weryfikują tokeny lokalnie przez JWKS, a kradzież tokenu odświeżania ogranicza unieważnienie sesji. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Decyzja](#2-decyzja)
3. [Zmiany względem pierwotnego projektu](#3-zmiany-względem-pierwotnego-projektu)
4. [Konsekwencje](#4-konsekwencje)

---

## 1. Kontekst i problem

Fasada konta i serwer Sync oraz przeglądarka potrzebują uwierzytelniania bez współdzielonego sekretu, z możliwością
unieważnienia sesji i rotacji kluczy.

---

## 2. Decyzja

| Element | Wybór |
|---|---|
| Token dostępu | JWT z podpisem EdDSA (Ed25519), ważność 10 minut (`ACCESS_TOKEN_TTL_SECONDS`), `kid` w nagłówku, `aud` według zasobu (`account`, `sync`, `cloud`, `assistant`), `sid` (sesja), `amr` (metody uwierzytelnienia) |
| Publikacja kluczy | `GET /.well-known/jwks.json`; klucz podpisuje przez 30 dni (`KEY_LIFETIME_MS`), następca jest publikowany dzień przed przejęciem podpisu |
| Przechowywanie kluczy prywatnych | tabela `signing_keys` zaszyfrowana kluczem `DANACO_NEXUS_1_KEK` (AES-256-GCM); każda instancja czyta tę samą tabelę, więc rotacja nie wymaga restartu |
| Token odświeżania | 256-bitowa wartość losowa przechowywana jako SHA-256 w tabeli `refresh_tokens` |
| Ważność sesji | 30 dni bezczynności i 180 dni łącznie (`SESSION_ABSOLUTE_MS`) |
| Przechowywanie w przeglądarce | token odświeżania w `OSCrypt` (DPAPI, Keychain, libsecret) |
| Unieważnienie | sesja unieważniona: token odświeżania przestaje działać od razu, a tokeny dostępu odrzuca lista unieważnionych sesji w Valkey z czasem życia równym pozostałej ważności tokenu |

---

## 3. Zmiany względem pierwotnego projektu

- Pierwotny projekt zakładał rotację tokenu odświeżania z wykrywaniem ponownego użycia całej rodziny tokenów. Chromium
  przechowuje jeden token odświeżania na czas życia sesji i nie zapisuje zrotowanego tokenu, więc fasada go nie rotuje;
  kradzież ogranicza unieważnienie sesji, które następuje także wtedy, gdy Nexus Home przestaje poświadczać za konto.
- Ciasteczko `__Host-nx_rt` portalu nie istnieje: portale usunięto
  ([Portale webowe w React i Tailwind](0004-web-portals-react-tailwind.md)).
- Logowanie użytkownika prowadzi Nexus Home ([Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md)), a fasada
  wymienia token Home na sesję Sync.

---

## 4. Konsekwencje

- Usługi weryfikują tokeny lokalnie, a Ed25519 daje krótkie podpisy i szybką weryfikację.
- Unieważnienie tokenu dostępu działa z opóźnieniem do 10 minut, chyba że usługa sprawdza `sid` w liście unieważnionych sesji.

---

*Koniec dokumentu. Tokeny dostępu i sesje fasady konta — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
