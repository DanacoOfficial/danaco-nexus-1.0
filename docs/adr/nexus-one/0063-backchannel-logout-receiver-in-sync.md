<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0063-backchannel-logout-receiver-in-sync.md -->
<!-- Responsibility:   Documents 0063-backchannel-logout-receiver-in-sync.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Odbiorca wylogowania jednokrotnego (back-channel logout) w Sync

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
| **Tytuł** | Odbiorca wylogowania jednokrotnego (back-channel logout) w Sync |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Proponowana; nadawca w Nexus Home jeszcze nie istnieje, a odbiorca w Sync jest zgodny z umową kont (stan „zaproponowane”) |
| **Odbiorcy** | deweloper · zespół Nexus Home · administrator usług |
| **Przeznaczenie** | Ustala punkt `POST /oauth2/backchannel-logout` w fasadzie konta, który kończy sesje Nexus One po wylogowaniu zgłoszonym przez Nexus Home. |
| **Zakres** | punkt odbiorcy, sprawdzanie `logout_token`, jednorazowość, skutki dla sesji i tokenów, wymagania wobec Nexus Home i serwera Caddy |
| **Poza zakresem** | sprawdzanie planu — [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) · [Tokeny dostępu i sesje fasady konta](0015-auth-tokens.md) · [Natychmiastowe usunięcie konta Nexus One](0070-immediate-account-erasure.md) · [Nexus Sync](../../architecture/nexus-one/sync.md) |
| **Źródła normatywne** | `sync/apps/api/src/oauth/backchannel-logout.service.ts` · `sync/apps/api/src/home/home-logout.ts` · `sync/apps/api/src/sync/home-token.verifier.ts` · umowa kont w repozytorium głównym (`umowy/konta`, operacja `przyjmijWylogowanieZaplecza`) |
| **Zasada nadrzędna** | `logout_token` jest sprawdzany jak w umowie kont i działa jednokrotnie; skutek obejmuje sesję Home (`sid`) albo wszystkie sesje konta (`sub`). |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

Token dostępu Home żyje 15 minut, a sam podpis nie pokazuje jego unieważnienia. Po stronie Sync było tylko sprawdzenie planu (kod 401
`token_revoked` po odpowiedzi 401 Home). Umowa kont przewiduje wywołanie `logout_token` (JWT `typ=logout+jwt`, ES256), którym Home zgłasza
koniec sesji aplikacjom; odbiorca istniał tylko w Nexus Mail.

---

## 2. Decyzja

| Obszar | Rozstrzygnięcie |
|---|---|
| Punkt | fasada konta Nexus One przyjmuje `POST /oauth2/backchannel-logout` (`application/x-www-form-urlencoded`, pole `logout_token`); adres rejestruje Home jako `backchannel_logout_uri` klientów `nexus-one-desktop` i `nexus-one-android` |
| Sprawdzenie tokenu | jak w umowie: podpis kluczami JWKS Home, `typ`, `iss`, `aud` (jeden z klientów Nexus One), claim `events` ze zdarzeniem back-channel, brak `nonce`, obecność `iat` i `jti` |
| Jednorazowość | po `jti` (Valkey, 24 godziny); nieudana próba zwalnia `jti`, żeby Home mógł ponowić; odpowiedź 200 albo 400 (Home nie ponawia przy 400) |
| Skutek | `sid` zapisuje w Valkey koniec tej sesji Home na 16 minut; samo `sub` kończy wszystkie sesje konta w Nexus One (odrzucenie tokenów odświeżania, lista odrzuceń tokenów dostępu) i zapisuje czas wylogowania, po którym Sync odrzuca tokeny Home wydane do tej chwili; Sync sprawdza oba zapisy przy każdym tokenie Home (kod 401 `token_revoked`) |
| Audyt | zdarzenie `home_backchannel_logout` w dzienniku audytowym konta |

---

## 3. Konsekwencje

- Wylogowanie z Home kończy Sync od razu, gdy Home zacznie wysyłać zdarzenia; do tego czasu działa sprawdzenie planu (do minuty) i odświeżenie
  sesji (około 10 minut).
- Wymagania wobec innych zakresów: Nexus Home musi nadawać zdarzenie i rejestrować `backchannel_logout_uri`; serwer Caddy musi udostępnić trasę
  `/nexus-one2/konto/oauth2/backchannel-logout`, a umowa kont musi zmienić stan odbiorcy Sync z „brak” na „jest”.
- Testy `backchannel-logout.test.ts` są napisane i nieuruchomione.

---

*Koniec dokumentu. Odbiorca wylogowania jednokrotnego (back-channel logout) w Sync — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
