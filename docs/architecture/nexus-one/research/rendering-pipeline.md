<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/research/rendering-pipeline.md -->
<!-- Responsibility:   Documents rendering-pipeline.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Badanie Chromium: potok renderowania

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
| **Tytuł** | Badanie Chromium: potok renderowania |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · projektant |
| **Przeznaczenie** | Zbiera etapy potoku renderowania Blink, cc i Viz oraz wnioski o animacjach i pomiarze startu. |
| **Zakres** | etapy potoku, wnioski dla animacji stron i ramy, pomiar zimnego startu |
| **Poza zakresem** | pomiary wydajności — [Wydajność](../../../../apps/nexus-one-browser/docs/performance.md) |
| **Dokument nadrzędny** | [Badania kodu Chromium](README.md) |
| **Dokumenty powiązane** | [Wydajność](../../../../apps/nexus-one-browser/docs/performance.md) · [Wzorzec wizualny stron Nexus One: nowa karta](../../../../design/brand/nexus-one/patterns/pattern-new-card.md) |
| **Źródła normatywne** | drzewo Chromium 157.0.8103.78 (`third_party/blink/renderer/`, `cc/`, `components/viz/`, `ui/`; ścieżki sprawdzone 2026-11-15, opis mechanizmów z badania wersji 154.0.8037.57) |
| **Zasada nadrzędna** | Animacje stron i ramy używają wyłącznie `transform` i `opacity`, wykonywanych na wątku kompozytora. |

---

## Spis treści

1. [Etapy](#1-etapy)
2. [Wnioski dla Nexus](#2-wnioski-dla-nexus)

---

## 1. Etapy

| Etap | Opis | Ścieżki |
|---|---|---|
| Parsowanie i DOM | HTML do drzewa DOM | `third_party/blink/renderer/core/html/parser/`, `third_party/blink/renderer/core/dom/` |
| Style | kaskada CSS, obliczone style | `third_party/blink/renderer/core/css/resolver/` |
| Układ (LayoutNG) | fragmenty układu | `third_party/blink/renderer/core/layout/` |
| Pre-paint i paint | drzewa właściwości, elementy wyświetlania | `third_party/blink/renderer/core/paint/` |
| Kompozycja warstw | `PaintArtifact` do warstw cc | `third_party/blink/renderer/platform/graphics/compositing/paint_artifact_compositor.cc` |
| cc (wątek kompozytora) | zatwierdzanie, kafelkowanie, rasteryzacja, animacje kompozytora | `cc/trees/layer_tree_host.cc`, `cc/trees/layer_tree_host_impl.cc`, `cc/animation/` |
| Viz | agregacja ramek (`CompositorFrame`) wszystkich procesów, wyświetlanie | `components/viz/service/frame_sinks/frame_sink_manager_impl.cc`, `components/viz/service/display/display.cc` |
| Rama przeglądarki (Views) | interfejs natywny rysowany przez `ui/compositor` do Viz | `ui/views/`, `ui/compositor/` |

---

## 2. Wnioski dla Nexus

- Animacje wyłącznie `transform` i `opacity` wykonuje `cc/animation/` na wątku kompozytora, więc nie blokują ich skrypty strony WebUI ani układ.
- Animacje ramy (panel boczny) idą przez `views::AnimationBuilder` (`ui/views/animation/animation_builder.h`) na warstwach `ui::Layer`: ten sam mechanizm kompozytora.
- Zimny start i otwarcie nowej karty zależą głównie od startu procesu przeglądarki, inicjalizacji profilu, uruchomienia renderera i pierwszego malowania nowej karty;
  mierzy je `chrome://tracing` (`base/trace_event/`) i metryki `Startup.*`.

---

*Koniec dokumentu. Badanie Chromium: potok renderowania — Stan wdrożenia, wersja 1.0, 2026-11-15.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
