# Model bezpieczeństwa: Site Isolation

| Element | Ścieżka | Rola |
|---|---|---|
| Informacje o witrynie | `content/browser/site_info.cc` | klucz izolacji (schemat + eTLD+1, izolacja originów) |
| `SiteInstance` | `content/browser/site_instance_impl.cc` | przypisanie ramek do procesów |
| Polityka bezpieczeństwa procesów | `content/browser/security/cpsp/child_process_security_policy_impl.cc` | co proces może czytać (originy, pliki, schematy) |
| Nawigacja | `content/browser/renderer_host/navigation_request.cc`, `content/browser/renderer_host/render_frame_host_impl.cc` | wybór procesu, walidacja commitów |
| ORB | `services/network/orb/orb_impl.cc` | blokowanie odpowiedzi cross-origin do niewłaściwego renderera |
| WebUI | `content/public/browser/web_ui_controller.h`, `chrome/browser/ui/webui/chrome_web_ui_configs.cc` | strony `chrome://` w osobnych procesach z uprawnieniami WebUI |

## Wnioski dla Nexus

- Strony `nexus://` = `chrome://` (ADR-0011) → dziedziczą izolację WebUI: osobny proces, brak dostępu
  do stron www, CSP domyślna WebUI (`script-src chrome://resources 'self'`, Trusted Types).
- Interfejsy Mojo stron Nexus rejestrowane tylko dla konkretnego `WebUIController` (sprawdzanie w
  `chrome_browser_interface_binders.cc`) — inna strona nie uzyska `AssistantPageHandler`.
- Treść bieżącej karty dla asystenta: pobierana przez proces browser z renderera karty
  (`content::RenderFrameHost`), nigdy przez renderer WebUI bezpośrednio.
