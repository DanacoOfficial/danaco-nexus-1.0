# Preferencje i polityki

| Element | Ścieżka | Rola |
|---|---|---|
| `PrefService` | `components/prefs/pref_service.h` | odczyt/zapis preferencji, powiadomienia |
| Magazyn JSON | `components/prefs/json_pref_store.cc` | pliki `Preferences`, `Local State` |
| Rejestracja preferencji | `chrome/browser/prefs/browser_prefs.cc` | `RegisterProfilePrefs`, `RegisterLocalState` |
| Warstwy wartości | `components/prefs/pref_value_store.h` | managed (polityka) > supervised > extension > command line > user > recommended > default |
| Definicje polityk | `components/policy/resources/templates/policy_definitions/` | YAML: nazwa, typ, platformy, mapowanie na pref |
| Usługa polityk | `components/policy/core/common/policy_service_impl.cc` | łączenie dostawców |
| Loader Linux | `components/policy/core/common/config_dir_policy_loader.cc` | `/etc/<produkt>/policies/managed/*.json` |
| Mapowanie polityka → pref | `chrome/browser/policy/configuration_policy_handler_list_factory.cc` | tabela handlerów |

## Wnioski dla Nexus

- Katalog polityk Linux: `/etc/nexus-one/policies/{managed,recommended}` (zmiana nazwy produktu w
  `chrome/common/chrome_paths.cc` przez branding).
- Szablony ADMX/ADML (Windows) i profile konfiguracji (macOS) generowane z definicji YAML narzędziem
  `components/policy/tools/template_writers/` — z nazwą Nexus One.
- Nowe polityki Nexus (np. `NexusAssistantEnabled`, `NexusCloudDownloadsEnabled`, `NexusSyncServerUrl`)
  jako nowe pliki YAML w repozytorium `nexus-one-browser` (katalog `./policy/`) dołączane łatką do listy definicji.
