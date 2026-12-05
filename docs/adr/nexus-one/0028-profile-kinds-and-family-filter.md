<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0028-profile-kinds-and-family-filter.md -->
<!-- Responsibility:   Documents 0028-profile-kinds-and-family-filter.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Rodzaje profili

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
| **Tytuł** | Rodzaje profili |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta w części (2026-09-30): rodzaje profili obowiązują; filtr rodzinny w przeglądarce zastąpiły zasady Chromium z Nexusa ([Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](0059-families-and-organisations-in-nexus.md), [Zasady profilu z konta Nexus jako zasady Chromium](0048-nexus-profile-policies.md)) |
| **Odbiorcy** | deweloper · administrator IT |
| **Przeznaczenie** | Ustala rodzaje profili przeglądarki (osobisty, służbowy, rodzinny) i wskazuje, skąd pochodzą ich ograniczenia. |
| **Zakres** | rodzaje profili, pierwotne warianty filtra rodzinnego, profil służbowy |
| **Poza zakresem** | obecne zasady profilu — [Zasady profilu z konta Nexus jako zasady Chromium](0048-nexus-profile-policies.md); panel rodzica — [Panel rodzica i dostarczanie filtra rodzinnego](0033-family-parent-panel.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Strona powitalna i wybór rodzaju profilu](0031-welcome-page.md) · [Panel rodzica i dostarczanie filtra rodzinnego](0033-family-parent-panel.md) · [Zasady profilu z konta Nexus jako zasady Chromium](0048-nexus-profile-policies.md) · [Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](0059-families-and-organisations-in-nexus.md) |
| **Źródła normatywne** | `przegladarka/browser/profiles/profile_kind.h` · `przegladarka/browser/profiles/profile_policy_provider.h` · `przegladarka/patches/090-profiles.patch` · `przegladarka/patches/160-profile-policy.patch` |
| **Zasada nadrzędna** | Rodzaj profilu jest znacznikiem dla interfejsu; ograniczenia profili służbowych i rodzinnych wynikają z zasad Chromium dostarczanych przez konto Nexus. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Pierwotne opcje filtra rodzinnego](#2-pierwotne-opcje-filtra-rodzinnego)
3. [Decyzja](#3-decyzja)
4. [Konsekwencje](#4-konsekwencje)

---

## 1. Kontekst

Wymagania produktu obejmują profile prywatne, służbowe (zasady, logowanie jednokrotne) i rodzinne (ochrona rodzicielska,
filtrowanie). Chromium ma nadzór rodzicielski `supervised_user`, który zależy od Family Link i usług Google
(klasyfikacja treści, zatwierdzanie przez rodzica), więc w przeglądarce bez usług Google nie działa.

---

## 2. Pierwotne opcje filtra rodzinnego

| Opcja | Ocena |
|---|---|
| `supervised_user` upstream | odrzucona: wymaga serwerów Google |
| Zasady `URLBlocklist` i `URLAllowlist` ustawiane na komputerze | odrzucona w pierwotnej wersji: zarządzane na maszynę, a nie na profil konta rodzica |
| Własny rodzaj profilu i `NavigationThrottle` | wybrana pierwotnie: preferencja `nexus.profile.kind` (`personal`, `business`, `family`), listy hostów ustawiane przez rodzica |

---

## 3. Decyzja

Rodzaj profilu (`personal`, `business`, `family`) jest przechowywany w preferencji profilu i opisany w
`przegladarka/browser/profiles/profile_kind.{h,cc}`. Rodzaj służy interfejsowi i raportowaniu; nie nadaje uprawnień.

Filtr stron dziecka nie jest już preferencją z `NavigationThrottle`: filtr treści dostarcza Nexus jako zasady Chromium
(`URLBlocklist`, `URLAllowlist`, `ForceGoogleSafeSearch` i pokrewne) przez `ProfilePolicyProvider`
([Zasady profilu z konta Nexus jako zasady Chromium](0048-nexus-profile-policies.md),
[Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](0059-families-and-organisations-in-nexus.md)). Strona zablokowana
filtrem kończy się błędem `ERR_BLOCKED_BY_ADMINISTRATOR`.

Profil służbowy korzysta ze stosu zasad Chromium: zasady platformowe z `/etc/nexus-one/policies` (Linux), rejestru
(Windows) i profili MDM (macOS) oraz zasad z konta organizacji w Nexusie. Szablony dla administratorów opisuje
[Szablony zasad i instalator MSI dla administratorów IT](0061-enterprise-deployment-templates.md). Chmurowe zarządzanie
zasadami bez konta (odpowiednik Chrome Enterprise Core) jest poza zakresem wersji 1.0.

---

## 4. Konsekwencje

- Blokadę zmiany rodzaju profilu przez dziecko zapewnia [Strona powitalna i wybór rodzaju profilu](0031-welcome-page.md): rodzaj
  zmienia tylko profil osobisty.
- Filtr działa na poziomie hostów; klasyfikacja treści według kategorii nie jest częścią tej decyzji.
- Kontrolę czasu dziecka opisuje [Kontrola czasu u dziecka](0060-child-screen-time-control.md).

---

*Koniec dokumentu. Rodzaje profili — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
