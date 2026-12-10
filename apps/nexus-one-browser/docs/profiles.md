<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-one-browser/docs/profiles.md -->
<!-- Responsibility:   Documents profiles.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Profile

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
| **Tytuł** | Profile |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper przeglądarki · administrator IT |
| **Przeznaczenie** | Opisuje rodzaje profili Nexus One, filtr profilu rodzinnego jako zasady Chromium, polityki profilu biznesowego i zasady pobierane z konta Nexus. |
| **Zakres** | rodzaje profili, filtr profilu rodzinnego, polityki profilu biznesowego, zasady z konta Nexus |
| **Poza zakresem** | wdrożenie w organizacji — [Wdrożenie Nexus One w organizacji](deployment-letterhead.md); panel rodzica — usługi Nexusa |
| **Dokument nadrzędny** | [Przeglądarka Nexus One](../README.md) |
| **Dokumenty powiązane** | [Rodzaje profili](../../../docs/adr/nexus-one/0028-profile-kinds-and-family-filter.md) · [Rodziny i organizacje w Nexusie](../../../docs/adr/nexus-one/0059-families-and-organisations-in-nexus.md) · [Zasady profilu z konta Nexus jako zasady Chromium](../../../docs/adr/nexus-one/0048-nexus-profile-policies.md) · [Kontrola czasu u dziecka](../../../docs/adr/nexus-one/0060-child-screen-time-control.md) |
| **Źródła normatywne** | `apps/nexus-one-browser/browser/profiles/` · `apps/nexus-one-browser/patches/090-profiles.patch` · `apps/nexus-one-browser/patches/160-profile-policy.patch` |
| **Zasada nadrzędna** | Przeglądarka nie ma własnego filtra stron dziecka; filtr to zasady Chromium składane przez Nexus. |

---

## Spis treści

1. [Rodzaje](#1-rodzaje)
2. [Filtr profilu rodzinnego](#2-filtr-profilu-rodzinnego)
3. [Polityki profilu biznesowego](#3-polityki-profilu-biznesowego)
4. [Zasady z konta Nexus](#4-zasady-z-konta-nexus)

---

## 1. Rodzaje

Kod: `browser/profiles/` ([Rodzaje profili](../../../docs/adr/nexus-one/0028-profile-kinds-and-family-filter.md)).

| Rodzaj | Pref `nexus.profile.kind` | Zachowanie |
|---|---|---|
| Prywatny | `personal` (domyślny) | bez ograniczeń |
| Biznesowy | `business` | polityki Chromium (platformowe, chmurowe), logowanie SSO przez Nexus Account |
| Rodzinny | `family` | filtr treści z zasad Chromium dostarczanych przez Nexusa |

Pref rodzaju nie synchronizuje się przez Sync: rodzaj profilu i zasady przychodzą na każde urządzenie z Nexusa (`GET /api/nexus-one/rules-profile`).

---

## 2. Filtr profilu rodzinnego

Przeglądarka nie ma własnego filtra stron dziecka. Filtr to wyłącznie zasady Chromium `URLBlocklist` i `URLAllowlist`, które Nexus składa z ustawień rodzica, a `ProfilePolicyProvider` stosuje jako zasady obowiązkowe
profilu ([Rodziny i organizacje w Nexusie](../../../docs/adr/nexus-one/0059-families-and-organisations-in-nexus.md)).

- Tryb blokady: `URLBlocklist` ze wskazanych stron. Tryb „tylko wskazane strony”: `URLBlocklist: ["*"]` i `URLAllowlist` ze wskazanych stron oraz ze stron Nexus One (`chrome://nexus-newtab`,
  `chrome://nexus-settings`, `chrome://nexus-welcome`), żeby nowa karta i ustawienia działały.
- Wpis obejmuje host i jego subdomeny. Hosty z polskimi znakami Nexus zapisuje w postaci punycode.
- Zablokowana nawigacja kończy się stroną błędu `ERR_BLOCKED_BY_ADMINISTRATOR`.
- Prefy `nexus.family.*`, `FamilyNavigationThrottle` i dostarczanie filtra przez Sync zostały usunięte; starych danych rodzin w bazie Sync nikt nie czyta.

---

## 3. Polityki profilu biznesowego

Linux: `/etc/nexus-one/policies/managed/*.json` i `/etc/nexus-one/policies/recommended/*.json` (łatka `090-profiles.patch`, osobny katalog niż Chromium). Hosty natywne rozszerzeń:
`/etc/nexus-one/native-messaging-hosts`. Windows: rejestr `HKLM\Software\Policies\Danaco\NexusOne` ([Własny klucz zasad Windows](../../../docs/adr/nexus-one/0075-own-windows-policy-key.md)); macOS: profil konfiguracyjny z domeną
`app.nexus-one.NexusOne`.

Godziny dostępu dziecka (`access_windows`, [Kontrola czasu u dziecka](../../../docs/adr/nexus-one/0060-child-screen-time-control.md)) to osobne pole odpowiedzi `zasady-profilu`, nie zasada Chromium; poza oknem nawigacje kończą się stroną
`nexus://access-blocked`. Szablony ADMX/ADML, `.reg`, `.mobileconfig` i JSON generuje `scripts/generate-policy-templates.py` z katalogu zasad Nexusa; wdrożenie opisuje [Wdrożenie Nexus One w organizacji](deployment-letterhead.md).

---

## 4. Zasady z konta Nexus

Zalogowany członek organizacji albo dziecko w rodzinie dostaje z `GET /api/nexus-one/rules-profile` rodzaj profilu (`business`, `family`) i zasady Chromium, które `ProfilePolicyProvider` stosuje jako zasady obowiązkowe
użytkownika ([Zasady profilu z konta Nexus jako zasady Chromium](../../../docs/adr/nexus-one/0048-nexus-profile-policies.md)). Dla dziecka filtr stron to `URLBlocklist` i `URLAllowlist` Chromium (jedyna ścieżka). Zasady odświeżają się
przy starcie, po logowaniu i co 3 godziny.

---

*Koniec dokumentu. Profile — Stan wdrożenia, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
