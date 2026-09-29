# Pipeline renderowania: Blink → cc → Viz

| Etap | Opis | Ścieżki |
|---|---|---|
| Parsowanie i DOM | HTML → drzewo DOM | `third_party/blink/renderer/core/html/parser/`, `third_party/blink/renderer/core/dom/` |
| Style | kaskada CSS, obliczone style | `third_party/blink/renderer/core/css/resolver/` |
| Layout (LayoutNG) | fragmenty układu | `third_party/blink/renderer/core/layout/` |
| Pre-paint / Paint | drzewa właściwości, display items | `third_party/blink/renderer/core/paint/` |
| Kompozycja warstw | PaintArtifact → warstwy cc | `third_party/blink/renderer/platform/graphics/compositing/paint_artifact_compositor.cc` |
| cc (wątek kompozytora) | commit, kafelkowanie, rasteryzacja, animacje kompozytora | `cc/trees/layer_tree_host.cc`, `cc/trees/layer_tree_host_impl.cc`, `cc/animation/` |
| Viz | agregacja ramek (CompositorFrame) wszystkich procesów, wyświetlanie | `components/viz/service/frame_sinks/frame_sink_manager_impl.cc`, `components/viz/service/display/display.cc` |
| Rama przeglądarki (Views) | UI natywne rysowane przez `ui/compositor` do Viz | `ui/views/`, `ui/compositor/` |

## Wnioski dla Nexus

- Animacje wyłącznie `transform`/`opacity` (motion system) są wykonywane przez `cc/animation/` na wątku
  kompozytora — nie blokują ich skrypty strony WebUI ani layout.
- Animacje ramy (sidebar) przez `views::AnimationBuilder` (`ui/views/animation/animation_builder.h`) na
  warstwach `ui::Layer` — ten sam mechanizm kompozytora.
- Zimny start i otwarcie nowej karty (F11) zależą głównie od: startu procesu browser, inicjalizacji profilu,
  uruchomienia renderera i pierwszego malowania NTP — mierzone śladami `chrome://tracing`
  (`base/trace_event/`) i metrykami `Startup.*`.
