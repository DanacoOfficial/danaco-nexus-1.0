# System rozszerzeń (MV3)

| Element | Ścieżka | Rola |
|---|---|---|
| Rejestr | `extensions/browser/extension_registry.h` | zbiory rozszerzeń włączonych/wyłączonych/zablokowanych |
| Usługa | `chrome/browser/extensions/extension_service.cc` | instalacja, aktualizacja, włączanie |
| Manifest | `extensions/common/manifest_handlers/` | parsowanie kluczy manifestu (MV3: `background.service_worker`, `host_permissions`) |
| Service workery MV3 | `extensions/browser/service_worker/` | tło rozszerzeń MV3 |
| DNR | `extensions/browser/api/declarative_net_request/` | blokowanie treści w MV3 |
| Instalacja z CWS | `extensions/browser/webstore_installer.cc`, `extensions/browser/api/webstore_private/webstore_private_api.cc` | przepływ instalacji ze strony sklepu |
| Adresy sklepu i aktualizacji | `extensions/common/extension_urls.cc` | `chromewebstore.google.com`, `clients2.google.com/service/update2/crx` |
| Polityki | `chrome/browser/extensions/extension_management.cc` | `ExtensionSettings`, `ExtensionInstallForcelist` |

## Wnioski dla Nexus

- Rozszerzenia działają per profil natywnie — brak zmian.
- CWS pozostaje (ADR-0008); w buildzie bez kluczy Google instalacja ze sklepu działa, bo nie wymaga API key.
- Test E2E (F8): instalacja CRX MV3 z CWS przez `webstorePrivate` i sprawdzenie service workera.
