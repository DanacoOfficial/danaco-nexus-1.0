<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/research/extensions.md -->
<!-- Responsibility:   Documents extensions.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Badanie Chromium: system rozszerzeń Manifest V3

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-11-15 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Badanie Chromium: system rozszerzeń Manifest V3 |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper |
| **Przeznaczenie** | Zbiera elementy systemu rozszerzeń Chromium i wnioski dla Nexus One. |
| **Zakres** | rejestr, usługa, manifest, service workery, blokowanie treści, instalacja ze sklepu, adresy sklepu, zasady |
| **Poza zakresem** | decyzja o rozszerzeniach — [Rozszerzenia Manifest V3 z Chrome Web Store](../../../adr/nexus-one/0008-extensions-mv3-cws.md) |
| **Dokument nadrzędny** | [Badania kodu Chromium](README.md) |
| **Dokumenty powiązane** | [Rozszerzenia Manifest V3 z Chrome Web Store](../../../adr/nexus-one/0008-extensions-mv3-cws.md) · [Zasady i preferencje](prefs-and-policy.md) |
| **Źródła normatywne** | drzewo Chromium 157.0.8103.78 (`extensions/`, `chrome/browser/extensions/`; ścieżki sprawdzone 2026-11-15, opis mechanizmów z badania wersji 154.0.8037.57) |
| **Zasada nadrzędna** | System rozszerzeń Chromium pozostaje bez zmian funkcjonalnych. |

---

## Spis treści

1. [Elementy systemu](#1-elementy-systemu)
2. [Wnioski dla Nexus](#2-wnioski-dla-nexus)

---

## 1. Elementy systemu

| Element | Ścieżka | Rola |
|---|---|---|
| Rejestr | `extensions/browser/extension_registry.h` | zbiory rozszerzeń włączonych, wyłączonych i zablokowanych |
| Usługa | `chrome/browser/extensions/extension_service.cc` | instalacja, aktualizacja, włączanie |
| Manifest | `extensions/common/manifest_handlers/` | parsowanie kluczy manifestu (Manifest V3: `background.service_worker`, `host_permissions`) |
| Service workery Manifest V3 | `extensions/browser/service_worker/` | tło rozszerzeń Manifest V3 |
| Blokowanie treści | `extensions/browser/api/declarative_net_request/` | blokowanie treści w Manifest V3 |
| Instalacja ze sklepu | `extensions/browser/webstore_installer.cc`, `extensions/browser/api/webstore_private/webstore_private_api.cc` | przepływ instalacji ze strony sklepu |
| Adresy sklepu i aktualizacji | `extensions/common/extension_urls.cc` | `chromewebstore.google.com`, `clients2.google.com/service/update2/crx` |
| Zasady | `chrome/browser/extensions/extension_management.cc` | `ExtensionSettings`, `ExtensionInstallForcelist` |

---

## 2. Wnioski dla Nexus

- Rozszerzenia działają na profil natywnie, więc zmian nie ma.
- Sklep pozostaje ([Rozszerzenia Manifest V3 z Chrome Web Store](../../../adr/nexus-one/0008-extensions-mv3-cws.md)); w budowie bez kluczy Google instalacja ze sklepu działa, bo nie wymaga klucza API.
- Test przeglądarkowy instaluje rozszerzenie Manifest V3 przez `webstorePrivate` i sprawdza service worker.

---

*Koniec dokumentu. Badanie Chromium: system rozszerzeń Manifest V3 — Stan wdrożenia, wersja 1.0, 2026-11-15.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
