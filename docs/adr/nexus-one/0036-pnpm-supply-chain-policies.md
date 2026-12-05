<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0036-pnpm-supply-chain-policies.md -->
<!-- Responsibility:   Documents 0036-pnpm-supply-chain-policies.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Polityki łańcucha dostaw pnpm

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
| **Tytuł** | Polityki łańcucha dostaw pnpm |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-30) |
| **Odbiorcy** | deweloper · osoba odpowiedzialna za bezpieczeństwo |
| **Przeznaczenie** | Ustala jawne polityki instalacji zależności pnpm ograniczające ryzyko przejętego wydania pakietu. |
| **Zakres** | polityki `blockExoticSubdeps`, `minimumReleaseAge` i `trustPolicy`, wyjątki, sprawdzenie zmian |
| **Poza zakresem** | skany bezpieczeństwa — [Stan weryfikacji](../../architecture/nexus-one/validation/gates.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Narzędzia warstwy klienckiej: TypeScript, Vitest, pnpm](0018-frontend-toolchain.md) · [Stan weryfikacji](../../architecture/nexus-one/validation/gates.md) |
| **Źródła normatywne** | `sync/pnpm-workspace.yaml` · `przegladarka/webui/pnpm-workspace.yaml` · `infrastruktura/update-server/pnpm-workspace.yaml` · `infrastruktura/e2e/pnpm-workspace.yaml` · `system-projektowy/pnpm-workspace.yaml` |
| **Zasada nadrzędna** | Zależności przechodnie pochodzą tylko z rejestru, a nowe wydanie pakietu trafia do pliku blokady najwcześniej po dobie. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

Skan Semgrep (reguły `pnpm-*`) wskazał brak jawnych polityk instalacji w `pnpm-workspace.yaml`. Zalecana wartość
`minimumReleaseAge: 10080` łamała `pnpm install --frozen-lockfile`: plik blokady zawiera świeże wydania (na przykład
`@img/sharp-*` 0.35.5 z 27.09) wprowadzone poprawkami bezpieczeństwa. Polityka `trustPolicy: no-downgrade` odrzucała
`semver@6.3.1` i `why-is-node-running@3.2.2`, starsze wydania bez atestacji, podczas gdy nowsze wersje tych pakietów ją mają.

---

## 2. Decyzja

| Polityka | Wartość | Skutek |
|---|---|---|
| `blockExoticSubdeps` | `true` | zależności przechodnie tylko z rejestru |
| `minimumReleaseAge` | `1440` (doba) | kompromis między ochroną przed przejętym wydaniem a szybkim wdrażaniem poprawek; wyjątki punktowe w `minimumReleaseAgeExclude` |
| `trustPolicy` | `no-downgrade` z `trustPolicyExclude: [semver, why-is-node-running]` | wyjątki dla wydań sprzed atestacji |

Każda zmiana polityki jest sprawdzana poleceniem `pnpm install --frozen-lockfile` we wszystkich obszarach roboczych
(`sync/`, `przegladarka/webui/`, `infrastruktura/update-server/`, `infrastruktura/e2e/`, `system-projektowy/`).

---

## 3. Konsekwencje

- Nowe wydanie zależności trafia do pliku blokady najwcześniej po dobie.
- Wyjątki dotyczące zaufania obejmują całe pakiety, więc wymagają przeglądu przy każdej aktualizacji głównej wersji.

---

*Koniec dokumentu. Polityki łańcucha dostaw pnpm — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
