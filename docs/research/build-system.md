# System budowy: GN, Ninja, Siso

| Element | Ścieżka | Rola |
|---|---|---|
| Główny plik GN | `BUILD.gn` | cele najwyższego poziomu (`chrome`, `browser_tests`) |
| Konfiguracja domyślna | `build/config/BUILDCONFIG.gn` | `is_debug`, `is_official_build`, toolchainy |
| Kompilator | `build/config/compiler/BUILD.gn` | flagi, LTO, CFI, PGO (`chrome_pgo_phase`) |
| Siso | `build/config/siso/` | następca Ninja (Go), lokalnie lub z RBE |
| Wersja | `chrome/VERSION` | MAJOR.MINOR.BUILD.PATCH |
| Branding | `chrome/app/theme/chromium/BRANDING` | nazwy produktu, firma, bundle ID |
| Klucze Google | `google_apis/BUILD.gn`, `google_apis/google_api_keys.cc` | argumenty `google_api_key`, puste = brak kluczy |
| depot_tools | `./tools/depot_tools` (obszar roboczy) | `gclient`, `gn`, `autoninja`, `siso` |

## Warianty Nexus (`nexus-one-browser/build/args/`)

| Plik | Użycie |
|---|---|
| `common.gni` | brak kluczy Google, brak kodeków własnościowych i Widevine, `use_siso=true`, `use_remoteexec=false` |
| `release.gni` | `is_official_build=true` (ThinLTO, CFI na Linux x64, PGO), `symbol_level=1` |
| `testing.gni` | `is_component_build=true`, `dcheck_always_on=true` — szybkie iteracje testów |
| `linux-x64.gn`, `linux-arm64.gn`, `win-x64.gn`, `win-arm64.gn`, `mac-x64.gn`, `mac-arm64.gn` | warianty wydania |
| `linux-x64-testing.gn` | testy `browser_tests`, `unit_tests`, `interactive_ui_tests` |

Obserwacje z hosta: pełna budowa `chrome` = ok. 77 600 kroków; Chromium dostarcza własny Go dla
generatorów Dawn/Tint — zmienna `GOROOT` hosta musi być wyczyszczona (`scripts/env.sh`).
