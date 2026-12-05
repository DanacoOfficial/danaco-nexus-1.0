<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0059-families-and-organisations-in-nexus.md -->
<!-- Responsibility:   Documents 0059-families-and-organisations-in-nexus.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Rodziny i organizacje w Nexusie, zasady jako zasady Chromium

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
| **Tytuł** | Rodziny i organizacje w Nexusie, zasady jako zasady Chromium |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta w części „dane starych rodzin w Sync zostają” (decyzja właściciela); reszta proponowana, wykonana w kodzie, do sprawdzenia na żywo po wydaniu i po scaleniu etapu rodzin i organizacji w Nexusie |
| **Odbiorcy** | deweloper · architekt · administrator usług |
| **Przeznaczenie** | Ustala, że rodziny i organizacje prowadzi Nexus, a zasady dziecka i organizacji docierają do przeglądarki wyłącznie jako zasady Chromium. |
| **Zakres** | zarządzanie rodzinami i organizacjami, zasady jako zasady Chromium, usunięcie dawnego filtra z preferencji, panel w Nexus Home, dane Sync, usunięcie konta |
| **Poza zakresem** | godziny dostępu dziecka — [Kontrola czasu u dziecka](0060-child-screen-time-control.md); dostarczanie zasad do przeglądarki — [Zasady profilu z konta Nexus jako zasady Chromium](0048-nexus-profile-policies.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Rodzaje profili](0028-profile-kinds-and-family-filter.md) · [Panel rodzica i dostarczanie filtra rodzinnego](0033-family-parent-panel.md) · [Zasady profilu z konta Nexus jako zasady Chromium](0048-nexus-profile-policies.md) · [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) · [Kontrola czasu u dziecka](0060-child-screen-time-control.md) |
| **Źródła normatywne** | `przegladarka/browser/profiles/profile_policy_provider.cc` · `sync/apps/api/src/family/family.controller.ts` · `sync/apps/api/src/sync/internal.controller.ts` · umowa rodzin i organizacji w repozytorium głównym (`umowy/rodzina-firma`) |
| **Zasada nadrzędna** | Zasady dziecka i organizacji docierają do przeglądarki wyłącznie jako zasady Chromium z `zasady-profilu`; dane starych rodzin w Sync zostają, a nic ich nie czyta. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

Po [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) konta prowadzi Nexus Home, a panel webowy Nexus One zniknął.
Filtry rodzinne ([Panel rodzica i dostarczanie filtra rodzinnego](0033-family-parent-panel.md)) miały interfejs w usłudze konta
(`/v1/me/family/*`) i dostarczanie przez Sync (preferencje `nexus.family.*`), ale nie miały klienta, a tokeny, które by je otwierały
(`aud=account`, zakres `nexus.account`), wydawał już usunięty portal. Nexus ma punkt `GET /api/nexus-one/rules-profile`
([Zasady profilu z konta Nexus jako zasady Chromium](0048-nexus-profile-policies.md)), który przeglądarka stosuje jako zasady
obowiązkowe profilu, ale zwracał zawsze profil zwykły. Persony Rodzic i Administrator IT nie miały żadnego miejsca zarządzania.

---

## 2. Decyzja

| Numer | Obszar | Rozstrzygnięcie |
|---|---|---|
| 1 | Zarządzanie | organizacje i rodziny prowadzi Nexus (tabele `rodziny*` i `organizacje*`, etap rodzin i organizacji kontraktu); konto to `sub` Home; rodzic zakłada rodzinę i zaprasza kodem (dziecko albo drugi rodzic), administrator zakłada organizację i zaprasza kodem; dziecko nie opuszcza rodziny i nie zmienia ustawień; ostatni rodzic i ostatni administrator nie odchodzą, dopóki są od nich zależni członkowie; organizacja ma pierwszeństwo przed rodziną, więc dziecko pod nadzorem nie zakłada organizacji ani do niej nie dołącza (byłaby to droga ucieczki) |
| 2 | Zasady jako zasady Chromium | zasady dziecka i organizacji docierają do przeglądarki wyłącznie z `GET /api/nexus-one/rules-profile` (`ProfilePolicyProvider`); dla dziecka: `URLBlocklist` (tryb blokady) albo `URLBlocklist: ["*"]` z `URLAllowlist` (tryb listy dozwolonych), `ForceGoogleSafeSearch`, `ForceYouTubeRestrict: 2`, `IncognitoModeAvailability: 1` i zawsze `DeveloperToolsAvailability: 2`; dla organizacji: zasady z katalogu `GET /api/nexus-one/directory-rules`, wyłącznie zasady Chromium działające w profilu (`per_profile`); zasady ustawione na komputerze (rejestr, plist, JSON) mają pierwszeństwo |
| 3 | Usunięcie dawnego filtra | filtr stron dziecka pochodzi wyłącznie z zasad od Nexusa; usunięto `FamilyNavigationThrottle`, `FamilyFilter`, `NormalizeFilterHost`, preferencje `nexus.family.*` (identyfikatory 190003–190005 w łatce `070-sync-prefs.patch`), test synchronizacji `family_prefs_sync_test.cc` i synchronizację preferencji `nexus.profile.kind` (identyfikator 190002), bo druga niezależna ścieżka tylko rozchodziłaby się z zasadami; stare API `/v1/me/family/*` w Sync zostaje zaślepką: zapisy odpowiadają kodem 410 Gone w formacie Problem Details (`family_moved`), odczyty zwracają pusty stan; dane starych rodzin w bazie Sync zostają (decyzja właściciela), a ich usunięcie wymaga osobnej decyzji |
| 4 | Panel zarządzania | w panelu konta Nexus Home, nie w przeglądarce ani w Nexusie; panel działa na sesji Home (ciasteczko), więc Home woła Nexusa i Sync po stronie serwera przez pętlę zwrotną z sekretami współdzielonymi: `/api/internal/accounts/{sub}/…` w Nexusie (sekret `X-Nexus-Home-Sekret`) i `/internal/accounts/{sub}/sync` w Sync (`X-Nexus-One-Sekret`); serwer Caddy zwraca 404 na te trasy z zewnątrz; umowa w `umowy/rodzina-firma` repozytorium głównego |
| 5 | Dane Sync | panel czyta z Sync przez wewnętrzne punkty liczby elementów według typu i listę przeglądarek zarejestrowanych w Sync oraz czyści dane; „Zalogowane aplikacje” (urządzenia Nexus One) zostają w Home, który już je ma |
| 6 | Usunięcie konta | usuwa członkostwa i wpisy dziennika; po odejściu ostatniego rodzica nadzór nad dziećmi kończy się, bo nikt nie mógłby go zdjąć; właściciel potwierdza ten punkt |

---

## 3. Konsekwencje

- Zmiana zasad przez rodzica albo administratora dociera do przeglądarki przy następnym odświeżeniu: start, logowanie i co trzy godziny
  (`NexusAccountService`); panel informuje o tym użytkownika.
- Zasady Chromium blokują nawigację stron, ale nie blokują zawartości osadzonej przez JavaScript ani adresów w historii; przeglądarka bez
  konta (gość, nowy profil, inna przeglądarka) omija nadzór. Zasady `BrowserGuestModeEnabled` i `BrowserAddPersonEnabled` mają zakres
  komputera (`per_profile: false`), więc nie wchodzą w katalog zasad z konta; dziecko może utworzyć nowy profil, jeśli komputer go nie
  zablokuje zasadami komputera.
- W trybie listy dozwolonych lista zablokowanych jest pomijana (otwiera się tylko to, co na liście dozwolonych), a w trybie blokady pomijana
  jest lista dozwolonych. Dotychczasowy `FamilyFilter` z preferencji dawał blokadzie pierwszeństwo także w trybie listy dozwolonych.
- W trybie listy dozwolonych Nexus dopisuje do `URLAllowlist` strony Nexus One otwierane w karcie (`chrome://nexus-newtab`,
  `chrome://nexus-settings`, `chrome://nexus-welcome`), bo `URLBlocklist: ["*"]` blokowałby też nową kartę. Hosty z polskimi znakami Nexus
  zapisuje jako punycode, bo przeglądarka porównuje hosty w ASCII.
- Klucz rejestru zasad Windows: własny `Software\Policies\Danaco\NexusOne`
  ([Własny klucz zasad Windows](0075-own-windows-policy-key.md)).
- Decyzja zastępuje [Panel rodzica i dostarczanie filtra rodzinnego](0033-family-parent-panel.md) w części panelu i dostarczania filtra;
  kod zaproszenia (15 minut), jedno powiązanie rodzic–dziecko w obie strony i audyt przeniesiono do Nexusa.

---

*Koniec dokumentu. Rodziny i organizacje w Nexusie, zasady jako zasady Chromium — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
