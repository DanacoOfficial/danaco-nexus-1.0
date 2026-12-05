<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0010-no-google-services.md -->
<!-- Responsibility:   Documents 0010-no-google-services.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Brak kluczy Google API i usług Google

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
| **Tytuł** | Brak kluczy Google API i usług Google |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-29); wiersz o Safe Browsing uzupełniony zgodnie z [Ochrona przed niebezpiecznymi stronami z otwartych list zagrożeń](0044-protection-open-threat-lists.md) i [Domknięcie luk z decyzji właściciela](0047-closing-owner-gaps.md) |
| **Odbiorcy** | deweloper · administrator IT · osoba odpowiedzialna za prywatność |
| **Przeznaczenie** | Ustala, które usługi Google przeglądarka wyłącza lub zastępuje, i jakie połączenia z Google zostają. |
| **Zakres** | klucze API, Sync, logowanie, metryki, Safe Browsing, wyszukiwarka, tłumaczenie, powiadomienia push, aktualizacje komponentów, sklep z rozszerzeniami |
| **Poza zakresem** | ochrona z otwartych list — [Ochrona przed niebezpiecznymi stronami z otwartych list zagrożeń](0044-protection-open-threat-lists.md); opcjonalny klucz Google dla Safe Browsing — Blokady |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Rozszerzenia Manifest V3 z Chrome Web Store](0008-extensions-mv3-cws.md) · [Serwer protokołu Chromium Sync](0005-sync-protocol-server.md) · [Ochrona przed niebezpiecznymi stronami z otwartych list zagrożeń](0044-protection-open-threat-lists.md) · [Domknięcie luk z decyzji właściciela](0047-closing-owner-gaps.md) |
| **Źródła normatywne** | `przegladarka/patches/030-services.patch` · `przegladarka/patches/060-privacy-defaults.patch` · `przegladarka/patches/110-no-api-keys-infobar.patch` · `przegladarka/build/args/` |
| **Zasada nadrzędna** | Dane użytkownika nie trafiają do Google poza jawnie wybranymi funkcjami: sklepem z rozszerzeniami i listą unieważnionych certyfikatów. |

---

## Spis treści

1. [Kontekst i problem](#1-kontekst-i-problem)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst i problem

Chromium domyślnie komunikuje się z usługami Google: Sync, Safe Browsing, geolokalizacja, podpowiedzi wyszukiwania,
tłumaczenie, raporty awarii, metryki UMA, GCM, aktualizacje komponentów i wyszukiwarka domyślna. Nexus nie posiada
kluczy Google API i nie przekazuje danych użytkowników Google poza jawnie wybranymi funkcjami.

---

## 2. Decyzja

| Obszar | Działanie | Mechanizm |
|---|---|---|
| Klucze API | brak: `google_api_key`, `google_default_client_id` i `google_default_client_secret` są puste w argumentach budowy; ostrzeżenie o brakujących kluczach wyłączone łatką | `google_apis/BUILD.gn`, `chrome/browser/ui/startup/infobar_utils.cc` (łatki `030` i `110`) |
| Sync | przekierowany na serwer Nexus | [Serwer protokołu Chromium Sync](0005-sync-protocol-server.md) |
| Logowanie Google w przeglądarce | zastąpione kontem Nexus Home | [Logowanie przeglądarki kontem Nexus](0045-nexus-oidc-in-the-browser.md) |
| Metryki UMA i raporty awarii | zgoda domyślnie wyłączona; adres serwera metryk pusty, więc po zgodzie nic nie jest wysyłane; raporty awarii zapisują się lokalnie | łatka `060-privacy-defaults.patch` |
| Safe Browsing | domyślnie wyłączony (`safebrowsing.enabled=false`); ochronę zapewnia lista z otwartych źródeł; przełącznik Google Safe Browsing jest nieaktywny bez klucza Google API | [Ochrona przed niebezpiecznymi stronami z otwartych list zagrożeń](0044-protection-open-threat-lists.md), Blokady |
| Podpowiedzi wyszukiwania i wyszukiwarka domyślna | lista wyszukiwarek bez Google jako domyślnej, Google dostępny do wyboru | łatka `060-privacy-defaults.patch` (`template_url_prepopulate_data.cc`) |
| Tłumaczenie stron | wyłączone domyślnie (usługa Google) | preferencja `translate.enabled` |
| Powiadomienia push | działają przez FCM tylko na żądanie strony i wymagają Google, więc są wyłączone | `components/gcm_driver` (łatka `060`) |
| Aktualizacje komponentów | działają dla komponentów bezpieczeństwa (lista unieważnionych certyfikatów, certyfikaty); źródło Google opisuje polityka prywatności | `components/component_updater` |
| Chrome Web Store | zachowany | [Rozszerzenia Manifest V3 z Chrome Web Store](0008-extensions-mv3-cws.md) |

---

## 3. Konsekwencje

- Dane nie płyną do Google poza jawnie wybranymi funkcjami: sklepem z rozszerzeniami i listą unieważnionych certyfikatów.
- Powiadomienia push są niedostępne.
- Ochrona przed niebezpiecznymi stronami opiera się na własnej liście z otwartych źródeł, a Google Safe Browsing wymaga
  decyzji właściciela i klucza.

---

*Koniec dokumentu. Brak kluczy Google API i usług Google — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
