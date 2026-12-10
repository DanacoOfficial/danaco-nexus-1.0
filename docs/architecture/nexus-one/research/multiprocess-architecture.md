<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/research/multiprocess-architecture.md -->
<!-- Responsibility:   Documents multiprocess-architecture.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Badanie Chromium: architektura wieloprocesowa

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
| **Tytuł** | Badanie Chromium: architektura wieloprocesowa |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper |
| **Przeznaczenie** | Zbiera procesy Chromium i mechanizm Mojo oraz wnioski o miejscu kodu Nexus. |
| **Zakres** | procesy, IPC przez Mojo, wnioski dla kodu Nexus |
| **Poza zakresem** | model bezpieczeństwa stron — [Badanie Chromium: izolacja witryn](site-isolation.md); sandbox — [Badanie Chromium: sandbox](sandbox.md) |
| **Dokument nadrzędny** | [Badania kodu Chromium](README.md) |
| **Dokumenty powiązane** | [Badanie Chromium: izolacja witryn](site-isolation.md) · [Badanie Chromium: sandbox](sandbox.md) · [Budowa stron WebUI i panel boczny](../../../adr/nexus-one/0026-webui-build-and-side-panel.md) |
| **Źródła normatywne** | drzewo Chromium 157.0.8103.78 (`content/browser/`, `content/renderer/`, `services/`, `mojo/`; ścieżki sprawdzone 2026-11-15, opis mechanizmów z badania wersji 154.0.8037.57) · `apps/nexus-one-browser/browser/ui/webui/nexus_bridge_handler.cc` |
| **Zasada nadrzędna** | Logika konta, Sync i przestrzeni roboczych działa w procesie przeglądarki; strony WebUI komunikują się z nim wyłącznie wiadomościami mostka. |

---

## Spis treści

1. [Procesy](#1-procesy)
2. [IPC: Mojo](#2-ipc-mojo)
3. [Wnioski dla Nexus](#3-wnioski-dla-nexus)

---

## 1. Procesy

| Proces | Rola | Kluczowe ścieżki |
|---|---|---|
| Przeglądarka (browser) | interfejs, nawigacja, sieć (przez Network Service), profile, uprawnienia, zarządzanie procesami | `content/browser/`, `chrome/browser/`, `content/browser/renderer_host/render_process_host_impl.cc` |
| Renderer | Blink i V8 dla jednej lub wielu stron tej samej witryny (izolacja witryn), sandbox | `content/renderer/`, `third_party/blink/renderer/` |
| GPU (Viz) | kompozycja, rasteryzacja, wyświetlanie | `content/browser/gpu/gpu_process_host.cc`, `components/viz/service/` |
| Network Service | cały ruch HTTP(S), ciasteczka, pamięć podręczna | `services/network/network_service.cc` |
| Utility | izolowane usługi: dekodowanie, dźwięk, magazyn, drukowanie | `content/browser/service_host/utility_process_host.cc`, `services/` |
| Zygote (Linux) | szybkie forkowanie rendererów z załadowanym kodem | `content/zygote/` |
| Crashpad | zbieranie zrzutów awarii | `components/crash/core/app/` |

Uruchamianie procesów potomnych: `content/browser/child_process_launcher.cc`; sandbox nakłada `sandbox/policy/`.

---

## 2. IPC: Mojo

- Interfejsy leżą w plikach `*.mojom` z generowanymi wiązaniami C++, TypeScript i Java (`mojo/public/tools/bindings/`).
- Połączenia typowane: `mojo::Remote<T>` i `mojo::Receiver<T>` (`mojo/public/cpp/bindings/`).
- Rejestrację interfejsów dostępnych z ramki prowadzi `BinderMap` w `chrome/browser/chrome_browser_interface_binders.cc`.

---

## 3. Wnioski dla Nexus

| Decyzja | Uzasadnienie |
|---|---|
| Logika konta, Sync, przestrzeni roboczych i kolekcji działa w procesie przeglądarki jako usługa na profil | dostęp do sieci, `OSCrypt` i profilu wyłącznie z procesu przeglądarki |
| Strony `nexus://` są stronami WebUI; zamiast interfejsów Mojo używają wiadomości `chrome.send` obsługiwanych przez `NexusBridgeHandler` ([Budowa stron WebUI i panel boczny](../../../adr/nexus-one/0026-webui-build-and-side-panel.md)) | renderer WebUI nie ma dostępu do plików ani sieci poza mostkiem, a wiązania Mojo powstawałyby po budowie Vite |
| Ekstrakcja treści strony dla asystenta w rendererze karty, przekazywana przez proces przeglądarki | treść strony nigdy nie trafia bezpośrednio do renderera WebUI innej witryny |
| Brak nowych typów procesów | każdy nowy proces to nowa polityka sandboxu do utrzymania |

---

*Koniec dokumentu. Badanie Chromium: architektura wieloprocesowa — Stan wdrożenia, wersja 1.0, 2026-11-15.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
