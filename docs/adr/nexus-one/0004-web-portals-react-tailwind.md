<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0004-web-portals-react-tailwind.md -->
<!-- Responsibility:   Documents 0004-web-portals-react-tailwind.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Portale webowe w React i Tailwind (zastąpione)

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
| **Tytuł** | Portale webowe w React i Tailwind (zastąpione) |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Zastąpiona (2026-10-01 i 2026-10-11) przez [Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md) i [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) |
| **Odbiorcy** | deweloper · architekt |
| **Przeznaczenie** | Zachowuje pierwotną decyzję o portalach webowych Nexus One i wskazuje, które decyzje ją zastąpiły. |
| **Zakres** | pierwotny wybór React 19, Vite i Tailwind CSS 4 dla portali Account, Cloud i asystenta |
| **Poza zakresem** | obecny podział usług — [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md); strona produktu z pobieraniem należy do Nexus Home |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md) · [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) · [Narzędzia frontendowe](0018-frontend-toolchain.md) |
| **Źródła normatywne** | `system-projektowy/packages/react/` · `system-projektowy/packages/lit/` |
| **Zasada nadrzędna** | Nexus One nie ma własnych portali; konta, pliki i rozmowy z asystentem obsługują aplikacje Nexus i Nexus Home. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Pierwotna decyzja](#2-pierwotna-decyzja)
3. [Co zastąpiło decyzję](#3-co-zastąpiło-decyzję)
4. [Konsekwencje](#4-konsekwencje)

---

## 1. Kontekst i problem

Pierwotny projekt przewidywał portale działające w dowolnej przeglądarce: Nexus Account, Nexus Cloud, asystenta
AI i dokumentację systemu projektowego. Portale miały wyglądać jak strony WebUI przeglądarki, które używają Lit.

---

## 2. Pierwotna decyzja

| Wariant | Ocena |
|---|---|
| React 19, Vite i Tailwind CSS 4 z komponentami React systemu projektowego | wybrany |
| Lit także w portalach | odrzucony: gorsza ergonomia formularzy i routingu |
| Next.js z renderowaniem po stronie serwera | odrzucony: serwer Node w production |

Tailwind miał być konfigurowany wyłącznie zmiennymi CSS z tokenów (`@theme` odwołujące się do `var(--nx-…)`),
a komponenty React (`@nexus/react`) i Lit (`@nexus/lit`) miały to samo API wizualne. Portale miały być
statycznymi aplikacjami jednostronicowymi z nagłówkiem CSP z nonce.

---

## 3. Co zastąpiło decyzję

- Konta, hasła, drugi składnik, płatności i poczta są w Nexus Home; Nexus One nie ma portalu konta
  ([Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md)).
- Pliki i rozmowy z asystentem to API aplikacji Nexus, a przeglądarka ma własne panele boczne
  ([Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md)).
- W repozytorium zostaje pakiet `@nexus/react` systemu projektowego do użycia poza przeglądarką.

---

## 4. Konsekwencje

- Portale usunięto z repozytorium; ich historia jest w gałęziach git.
- Komponenty React i Lit pozostają w systemie projektowym z tym samym API wizualnym i wspólnymi testami wizualnymi.

---

*Koniec dokumentu. Portale webowe w React i Tailwind (zastąpione) — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
