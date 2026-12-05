<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0023-portal-origin-and-service-tokens.md -->
<!-- Responsibility:   Documents 0023-portal-origin-and-service-tokens.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Wspólny origin portali i tokeny usług (zastąpione)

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
| **Tytuł** | Wspólny origin portali i tokeny usług (zastąpione) |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Zastąpiona przez [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) (2026-10-11): portale nie istnieją |
| **Odbiorcy** | deweloper · architekt |
| **Przeznaczenie** | Zachowuje pierwotną decyzję o wspólnym originie portali i wymianie tokenów usług oraz wskazuje, co ją zastąpiło. |
| **Zakres** | warianty originów portali, pierwotna decyzja, uzupełnienie o logowanie przeglądarki, stan obecny |
| **Poza zakresem** | obecne logowanie — [Logowanie przeglądarki kontem Nexus (OIDC)](0045-nexus-oidc-in-the-browser.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Portale webowe w React i Tailwind](0004-web-portals-react-tailwind.md) · [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) · [Logowanie przeglądarki kontem Nexus (OIDC)](0045-nexus-oidc-in-the-browser.md) |
| **Źródła normatywne** | `sync/apps/api/src/oauth/oauth.controller.ts` · `sync/apps/api/src/tokens/tokens.service.ts` |
| **Zasada nadrzędna** | Nexus One nie ma portali; tokeny usług wydaje Nexus Home, a fasada wymienia token Home na sesję Sync. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Pierwotna decyzja](#2-pierwotna-decyzja)
3. [Stan obecny](#3-stan-obecny)

---

## 1. Kontekst i problem

Portale plików i asystenta (osobne aplikacje jednostronicowe) wywoływały API z odbiorcami `cloud` i `assistant`. Sesja
portalu była ciasteczkiem odświeżania konta dostępnym tylko na originie konta. Trzeba było ustalić, jak portal usługi
uzyskuje token dla swojego API bez długotrwałych sekretów w przeglądarce.

---

## 2. Pierwotna decyzja

| Kryterium | Osobne originy i PKCE w każdym portalu | Wspólny origin portali i wymiana tokenu w koncie | Jedna aplikacja dla wszystkich portali |
|---|---|---|---|
| Długotrwały sekret w JavaScript | tak (token odświeżania w pamięci lub magazynie) | nie (ciasteczko HttpOnly, tokeny 10 minut w pamięci) | nie |
| Jedno logowanie dla wszystkich portali | wymaga przekierowań | tak | tak |
| Niezależne wdrażanie portali | tak | tak | nie |

Wybrano wspólny origin portali z wymianą tokenu usługi w koncie (`POST /v1/auth/service-token`) oraz logowanie
przeglądarki przez origin portalu.

---

## 3. Stan obecny

- Portale i punkt wymiany tokenu usług nie istnieją; konta prowadzi Nexus Home
  ([Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md)).
- Przeglądarka loguje się w Nexus Home ([Logowanie przeglądarki kontem Nexus (OIDC)](0045-nexus-oidc-in-the-browser.md)),
  a fasada wymienia token Home na sesję Sync.
- Tokeny dla pozostałych zasobów przeglądarka uzyskuje od Nexus Home według zakresów `nexus.cloud` i `nexus.assistant`.

---

*Koniec dokumentu. Wspólny origin portali i tokeny usług (zastąpione) — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
