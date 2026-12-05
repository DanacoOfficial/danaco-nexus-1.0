<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/adr/nexus-one/0035-webui-network-access.md -->
<!-- Responsibility:   Documents 0035-webui-network-access.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Dostęp paneli WebUI Nexus do sieci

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
| **Tytuł** | Dostęp paneli WebUI Nexus do sieci |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Status decyzji** | Przyjęta (2026-09-30), uzupełniona 2026-10-01 o nową kartę i ustawienia |
| **Odbiorcy** | deweloper · osoba odpowiedzialna za bezpieczeństwo |
| **Przeznaczenie** | Ustala, które strony WebUI Nexus mogą wysyłać żądania sieciowe do usług Nexus, i jak ogranicza je CSP. |
| **Zakres** | lista wyjątków `IsWebUIAllowedToMakeNetworkRequests`, zakres żądań, test pilnujący listy |
| **Poza zakresem** | przełączniki adresów — [Przełączniki adresów usług Nexus w czasie uruchomienia](0034-service-endpoint-switches.md) |
| **Dokument nadrzędny** | [Rejestr decyzji](decisions.md) |
| **Dokumenty powiązane** | [Budowa stron WebUI i panel boczny](0026-webui-build-and-side-panel.md) · [Przełączniki adresów usług Nexus w czasie uruchomienia](0034-service-endpoint-switches.md) · [Model zagrożeń](../../architecture/nexus-one/security/threat-model.md) |
| **Źródła normatywne** | `przegladarka/browser/ui/webui/nexus_panel_ui.cc` (`IsNexusWebUIAllowedToMakeNetworkRequests`) · `przegladarka/patches/040-side-panel.patch` · `przegladarka/browser/ui/nexus_browsertest.cc` |
| **Zasada nadrzędna** | Żądania sieciowe mogą wysyłać wyłącznie strony asystenta, plików w chmurze, nowej karty i ustawień; cel żądań ogranicza CSP. |

---

## Spis treści

1. [Kontekst](#1-kontekst)
2. [Decyzja](#2-decyzja)
3. [Konsekwencje](#3-konsekwencje)

---

## 1. Kontekst

Panele plików i asystenta wołają usługi Nexus przez `fetch` ze strony `chrome://…`. Chromium domyślnie nie pozwala procesom
WebUI na żądania sieciowe: żądanie `http(s)` trafia do fabryki `chrome://` (`WebUIURLLoaderFactory`), która zgłasza „bad Mojo
message: Incorrect scheme”, a przeglądarka zamyka renderer panelu. Testy przeglądarkowe tego nie wykryły, bo panele nie wysyłały
w nich żądań; wykrył to test end-to-end z prawdziwą przeglądarką: panel asystenta ginął po wysłaniu pytania. Chromium ma na takie
przypadki listę wyjątków `ChromeWebUIControllerFactory::IsWebUIAllowedToMakeNetworkRequests`.

---

## 2. Decyzja

Wyjątek (`nexus::IsNexusWebUIAllowedToMakeNetworkRequests`, łatka `040-side-panel.patch`) dostają wyłącznie:

| Host | Powód |
|---|---|
| `nexus-cloud.top-chrome` | panel plików woła API plików Nexusa |
| `nexus-assistant.top-chrome` | panel asystenta woła rozmowy Nexusa |
| `nexus-newtab` | nowa karta odpowiada na pytania przez API asystenta bez otwierania panelu |
| `nexus-settings` | ustawienia czytają plan konta |

Pozostałe strony Nexus (kolekcje, notatki, historia, powitalna, ostrzeżenie ochrony, godziny dostępu) korzystają tylko z mostka
i nie mają dostępu do sieci. Zakres żądań ogranicza CSP stron: `connect-src 'self'` i adresy usług z konfiguracji
([Przełączniki adresów usług Nexus w czasie uruchomienia](0034-service-endpoint-switches.md)); tokeny strony dostają z mostka dla
każdej usługi osobno (`nexus.cloud`, `nexus.assistant`).

---

## 3. Konsekwencje

- Panele działają w przeglądarce z prawdziwymi usługami.
- Proces panelu może łączyć się z siecią: przejęcie renderera panelu daje dostęp do tego, na co pozwalają CSP i token usługi,
  tak samo jak w osobnej aplikacji tej usługi; fakt ten opisuje [Model zagrożeń](../../architecture/nexus-one/security/threat-model.md).
- Test przeglądarkowy `OnlyServicePagesMayUseTheNetwork` pilnuje, by lista się nie rozrosła.

---

*Koniec dokumentu. Dostęp paneli WebUI Nexus do sieci — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
