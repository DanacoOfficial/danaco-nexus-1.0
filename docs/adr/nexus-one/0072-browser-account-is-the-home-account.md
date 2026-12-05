<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0072-browser-account-is-the-home-account.md -->
<!-- Responsibility:   Documents 0072-browser-account-is-the-home-account.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Konto przeglądarki to konto Nexus Home z adresem @nexus.mail.pl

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
| **Tytuł** | Konto przeglądarki to konto Nexus Home z adresem @nexus.mail.pl |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (decyzje właściciela z 2026-10-12) |
| **Odbiorcy** | deweloper · projektant · zespół Nexus Home |
| **Przeznaczenie** | Ustala, że konto przeglądarki jest kontem Nexus Home z adresem `@nexus.mail.pl`, a rejestracja odbywa się wyłącznie w Home. |
| **Zakres** | przycisk „Załóż konto”, teksty zachęty do logowania, komunikat profilu zarządzanego, plan wybierany w Home, instrukcja użytkownika |
| **Poza zakresem** | logowanie — [Logowanie przeglądarki kontem Nexus (OIDC)](0045-nexus-oidc-in-the-browser.md); konta w Home — [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Nexus One jako część pakietu połączonych aplikacji Nexus](0043-connected-nexus-suite.md) · [Logowanie przeglądarki kontem Nexus (OIDC)](0045-nexus-oidc-in-the-browser.md) · [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md) · [Instalacja i pierwsze uruchomienie](../../architecture/nexus-one/installation-user.md) |
| **Źródła normatywne** | `przegladarka/webui/src/pages/welcome/` · `przegladarka/webui/src/pages/settings/` · `przegladarka/app/strings.json` · `docs/instalacja-uzytkownik.md` |
| **Zasada nadrzędna** | Przeglądarka nie rejestruje kont; „Załóż konto” otwiera rejestrację w Nexus Home, która tworzy konto, skrzynkę e-mail i konto przeglądarki. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

Konto zaczyna się w Nexus Home: rejestracja tworzy konto z adresem `*@nexus.mail.pl`, które jest jednocześnie kontem użytkownika, skrzynką
e-mail i kontem przeglądarki Nexus One; przy rejestracji wybiera się plan. Rejestracja z aplikacji Nexus Mail to ta sama rejestracja w Home.
Przeglądarka nie ma własnej rejestracji od [Konta wyłącznie w Nexus Home](0051-accounts-only-in-nexus-home.md), ale jej teksty mówiły
o „koncie Nexus” bez wskazania, gdzie je założyć.

---

## 2. Decyzja

- Przeglądarka nie rejestruje kont. Strona powitalna i ustawienia (konto niezalogowane) pokazują obok „Zaloguj się” przycisk „Załóż konto”,
  który otwiera `<wystawca>/create-account` w Nexus Home, oraz zdanie, że adres `@nexus.mail.pl` jest kontem, skrzynką e-mail i kontem przeglądarki.
- Tekst zachęty do logowania mówi o koncie Nexus z adresem `@nexus.mail.pl`; komunikat profilu zarządzanego odsyła do Nexus Home. Zarządzanie
  kontem prowadzi do `/portal/konto` w Home.
- Plan wybierany przy rejestracji jest sprawą Home; przeglądarka pokazuje plan i kredyty w ustawieniach
  ([Asystent w przeglądarce](0054-assistant-models-documents-plan.md)).
- Instrukcja użytkownika ([Instalacja i pierwsze uruchomienie](../../architecture/nexus-one/installation-user.md)) i wymagania produktu opisują ten przebieg.

---

## 3. Konsekwencje

- Nowe teksty: `IDS_NEXUS_WELCOME_ACCOUNT_NOTE` i `IDS_NEXUS_WELCOME_CREATE_ACCOUNT` (polski i angielski), pliki generowane przez `generate-strings.py`.
- Android: ekran logowania (`NexusSignInActivity`) nie ma wejścia do rejestracji; tekst „Zaloguj się na konto Nexus” zostaje, a rejestracja przez
  Home w przeglądarce telefonu czeka na budowę Androida (Blokady).
- Strona `zaloz-konto` i wybór planu należą do repozytorium Nexus Home; jej adres jest stałym elementem kontraktu przeglądarki.

---

*Koniec dokumentu. Konto przeglądarki to konto Nexus Home z adresem @nexus.mail.pl — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
