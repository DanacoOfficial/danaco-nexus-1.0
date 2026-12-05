<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0048-nexus-profile-policies.md -->
<!-- Responsibility:   Documents 0048-nexus-profile-policies.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Zasady profilu z konta Nexus jako zasady Chromium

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
| **Tytuł** | Zasady profilu z konta Nexus jako zasady Chromium |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-10-01) |
| **Odbiorcy** | deweloper · administrator IT |
| **Przeznaczenie** | Ustala, że zasady profilu służbowego i rodzinnego pochodzą z konta Nexus i działają w przeglądarce jako zasady Chromium. |
| **Zakres** | odpowiedź `zasady-profilu`, dostawca zasad, przechowywanie ostatniej odpowiedzi, odświeżanie, rodzaj profilu |
| **Poza zakresem** | Rodziny i organizacje po stronie Nexusa — [Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](0059-families-and-organisations-in-nexus.md); godziny dostępu dziecka — [Kontrola czasu u dziecka](0060-child-screen-time-control.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Rodzaje profili](0028-profile-kinds-and-family-filter.md) · [Rodziny i organizacje w Nexusie, zasady jako zasady Chromium](0059-families-and-organisations-in-nexus.md) · [Kontrola czasu u dziecka](0060-child-screen-time-control.md) · [Zasady profilu](../../../apps/nexus-one-browser/docs/profiles.md) |
| **Źródła normatywne** | `przegladarka/browser/profiles/profile_policy_provider.cc` · `przegladarka/patches/160-profile-policy.patch` · `przegladarka/browser/account/nexus_account_core.cc` · kontrakt `GET /api/nexus-one/zasady-profilu` w repozytorium Nexus |
| **Zasada nadrzędna** | Odpowiedź inna niż 200 zostawia dotychczasowe zasady; wylogowanie ich nie zdejmuje. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

Wymagania obejmują profile osobiste, służbowe (zasady organizacji) i rodzinne (ochrona rodzicielska). Kontrakt Nexusa ma
`GET /api/nexus-one/zasady-profilu` (zakres `nexus.browser_policy`, odpowiedź `{kind, organization, policies}`): `policies` to zasady
Chromium o nazwach jeden do jednego (`URLBlocklist`, `ExtensionInstallForcelist`, `IncognitoModeAvailability`), stosowane jako
zasady obowiązkowe profilu. Konto bez organizacji i bez nadzoru dostaje profil zwykły z pustymi zasadami. Odpowiedź inna niż 200
zostawia poprzednie zasady, a punkt nie zwraca kodu 402.

---

## 2. Decyzja

| Obszar | Rozstrzygnięcie |
|---|---|
| Zakres | przeglądarka prosi o zakres `nexus.browser_policy` przy logowaniu |
| Dostawca | `nexus::ProfilePolicyProvider` (`//nexus/browser/profiles`) dostarcza zasady obowiązkowe, zakres użytkownika, źródło „chmura” (Chromium pokazuje „Zarządzane przez organizację”); zajmuje miejsce zasad chmurowych Google (`UserCloudPolicyManager`), które wymagają konta Google, przez łatkę `160-profile-policy.patch` w `ProfileImpl` (poza Androidem i ChromeOS; profil z tokenem rejestracji Chrome Enterprise zostaje przy Google) |
| Przechowywanie | ostatnia odpowiedź leży w katalogu profilu (`Nexus Profile Policy.json`), więc zasady działają od pierwszej nawigacji przy następnym starcie, także bez sieci |
| Odświeżanie | `NexusAccountService` pobiera zasady po zalogowaniu, przy starcie i co 3 godziny |
| Rodzaj profilu | tylko odpowiedź „zarządzana” (rodzaj inny niż osobisty, organizacja albo niepuste zasady) ustawia `nexus.profile.kind` i `nexus.profile.organization`; odpowiedź „osobisty, bez zasad” nie nadpisuje rodzaju zsynchronizowanego z innego źródła; rodzaj ustawiony przez zasady wraca do osobistego, gdy organizacja lub rodzic zwolni profil; ustawienia Nexus pokazują „Zarządzany przez: <organizacja>” |
| Wylogowanie | nie zdejmuje zasad (dziecko ani pracownik nie wyłączy ich wylogowaniem); zmienia je dopiero odpowiedź Nexusa dla kolejnego konta |

---

## 3. Konsekwencje

- Zasady organizacji i rodzica działają w przeglądarce bez własnego serwera zasad (DM Server).
- Zasady inne niż puste wymagają sprawdzenia na żywo po stronie Nexusa; stan tej zależności opisują Blokady.
- Do odpowiedzi dołączono pole `access_windows` z godzinami dostępu dziecka ([Kontrola czasu u dziecka](0060-child-screen-time-control.md)).

---

*Koniec dokumentu. Zasady profilu z konta Nexus jako zasady Chromium — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
