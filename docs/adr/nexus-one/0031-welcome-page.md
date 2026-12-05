<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0031-welcome-page.md -->
<!-- Responsibility:   Documents 0031-welcome-page.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Strona powitalna i wybór rodzaju profilu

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
| **Tytuł** | Strona powitalna i wybór rodzaju profilu |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-30) |
| **Odbiorcy** | deweloper · projektant |
| **Przeznaczenie** | Ustala stronę powitalną pierwszego uruchomienia: logowanie kontem Nexus i wybór rodzaju profilu, który zmienia wyłącznie profil osobisty. |
| **Zakres** | strona `chrome://nexus-welcome`, wiadomości mostka rodzaju profilu, otwarcie strony przy pierwszym uruchomieniu |
| **Poza zakresem** | znaczenie rodzajów profilu — [Rodzaje profili](0028-profile-kinds-and-family-filter.md); wygląd — [Wzorzec wizualny stron WebUI](0053-webui-visual-pattern.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Rodzaje profili](0028-profile-kinds-and-family-filter.md) · [Budowa stron WebUI i panel boczny](0026-webui-build-and-side-panel.md) · [Konto przeglądarki to konto Nexus Home](0072-browser-account-is-the-home-account.md) |
| **Źródła normatywne** | `przegladarka/webui/src/pages/welcome/` · `przegladarka/patches/045-pages.patch` · `przegladarka/patches/130-first-run.patch` · `przegladarka/browser/ui/nexus_browsertest.cc` |
| **Zasada nadrzędna** | Profil służbowy i rodzinny odrzuca zmianę rodzaju kodem `profile_locked`; zmienia je organizacja albo rodzic. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

Widok „Start” przy pierwszym uruchomieniu ma umożliwić logowanie kontem Nexus i wybór rodzaju profilu
([Rodzaje profili](0028-profile-kinds-and-family-filter.md)). Chromium usunął własne strony powitalne: `chrome://welcome`
jest pomijany w `startup_tab_provider.cc`. Rodzaj profilu wpływa na ograniczenia dziecka, więc strona WebUI nie może ich zdejmować.

---

## 2. Decyzja

- Własna strona `chrome://nexus-welcome` (Lit i system projektowy, mostek opisany w
  [Budowa stron WebUI i panel boczny](0026-webui-build-and-side-panel.md)): stan logowania i przycisk logowania, wybór rodzaju
  profilu (osobisty, służbowy, rodzinny), przejście do nowej karty.
- Mostek: `getProfileKind` i `setProfileKind`. Zmiana jest dozwolona tylko wtedy, gdy profil jest osobisty; profil służbowy
  i rodzinny odrzuca zmianę kodem `profile_locked`, bo zmienia je organizacja lub rodzic przez konto Nexus.
- Pierwsze uruchomienie: `StartupTabProviderImpl::GetDistributionFirstRunTabs` dodaje `chrome://nexus-welcome/`, gdy
  preferencje instalatora nie wskazują własnych kart (łatka `045-pages.patch`).
- Przycisk „Załóż konto” otwiera rejestrację w Nexus Home
  ([Konto przeglądarki to konto Nexus Home](0072-browser-account-is-the-home-account.md)).

---

## 3. Konsekwencje

- Profilu rodzinnego nie da się odblokować ze strony; pilnują tego test jednostkowy mostka i test przeglądarkowy
  `WelcomePageChoosesProfileKind`.
- Testy przeglądarkowe działają z `--no-first-run`, więc otwarcie strony przy pierwszym uruchomieniu sprawdza test dymny na czystym
  katalogu profilu ([Stan weryfikacji](../../architecture/nexus-one/validation/gates.md)).

---

*Koniec dokumentu. Strona powitalna i wybór rodzaju profilu — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
