<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/research/site-isolation.md -->
<!-- Responsibility:   Documents site-isolation.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Badanie Chromium: izolacja witryn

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
| **Tytuł** | Badanie Chromium: izolacja witryn |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · osoba odpowiedzialna za bezpieczeństwo |
| **Przeznaczenie** | Zbiera elementy modelu bezpieczeństwa izolacji witryn i wnioski o bezpieczeństwie stron WebUI Nexus. |
| **Zakres** | elementy izolacji witryn, wnioski dla stron `nexus://`, dostęp mostka, treść karty dla asystenta |
| **Poza zakresem** | sandbox — [Badanie Chromium: sandbox](sandbox.md); model zagrożeń produktu — [Model zagrożeń](../security/threat-model.md) |
| **Dokument nadrzędny** | [Badania kodu Chromium](README.md) |
| **Dokumenty powiązane** | [Schemat nexus://](../../../adr/nexus-one/0011-nexus-url-scheme.md) · [Dostęp paneli WebUI Nexus do sieci](../../../adr/nexus-one/0035-webui-network-access.md) · [Model zagrożeń](../security/threat-model.md) |
| **Źródła normatywne** | drzewo Chromium 157.0.8103.78 (`content/browser/`, `services/network/public/cpp/orb/`; ścieżki sprawdzone 2026-11-15, opis mechanizmów z badania wersji 154.0.8037.57) · `apps/nexus-one-browser/browser/ui/webui/nexus_bridge_handler.cc` |
| **Zasada nadrzędna** | Strony `nexus://` dziedziczą izolację WebUI i nie dostają uprawnień spoza mostka. |

---

## Spis treści

1. [Elementy](#1-elementy)
2. [Wnioski dla Nexus](#2-wnioski-dla-nexus)

---

## 1. Elementy

| Element | Ścieżka | Rola |
|---|---|---|
| Informacje o witrynie | `content/browser/site_info.cc` | klucz izolacji (schemat i eTLD+1, izolacja originów) |
| `SiteInstance` | `content/browser/site_instance_impl.cc` | przypisanie ramek do procesów |
| Polityka bezpieczeństwa procesów | `content/browser/security/cpsp/child_process_security_policy_impl.cc` | co proces może czytać (originy, pliki, schematy) |
| Nawigacja | `content/browser/renderer_host/navigation_request.cc`, `content/browser/renderer_host/render_frame_host_impl.cc` | wybór procesu, walidacja zatwierdzeń |
| ORB | `services/network/public/cpp/orb/orb_impl.cc` (w wersji 154 katalog services/network/orb) | blokowanie odpowiedzi między originami do niewłaściwego renderera |
| WebUI | `content/public/browser/web_ui_controller.h`, `chrome/browser/ui/webui/chrome_web_ui_configs.cc` | strony `chrome://` w osobnych procesach z uprawnieniami WebUI |

---

## 2. Wnioski dla Nexus

- Strony `nexus://` to `chrome://` ([Schemat nexus://](../../../adr/nexus-one/0011-nexus-url-scheme.md)), więc dziedziczą izolację WebUI: osobny proces, brak dostępu do stron www,
  domyślne CSP WebUI i Trusted Types.
- Wiadomości mostka obsługuje tylko kontroler konkretnej strony `chrome://nexus-*` z włączonym `IsJavascriptAllowed()`; strona o zakresie motywu nie dostaje
  wiadomości usług ([Budowa stron WebUI i panel boczny](../../../adr/nexus-one/0026-webui-build-and-side-panel.md)).
- Treść bieżącej karty dla asystenta pobiera proces przeglądarki z renderera karty (`content::RenderFrameHost`), nigdy renderer WebUI bezpośrednio.
- Sieć dla stron WebUI jest ograniczona listą wyjątków i CSP ([Dostęp paneli WebUI Nexus do sieci](../../../adr/nexus-one/0035-webui-network-access.md)).

---

*Koniec dokumentu. Badanie Chromium: izolacja witryn — Stan wdrożenia, wersja 1.0, 2026-11-15.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
