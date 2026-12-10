<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/research/build-system.md -->
<!-- Responsibility:   Documents build-system.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — System budowy: GN, Ninja, Siso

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
| **Tytuł** | System budowy: GN, Ninja, Siso |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · wydawca przeglądarki |
| **Przeznaczenie** | Zbiera elementy systemu budowy Chromium, na których opiera się nakładka, i warianty budowy Nexus. |
| **Zakres** | elementy systemu budowy, pliki argumentów wariantów Nexus, obserwacje z hosta |
| **Poza zakresem** | procedura wydania — [Kontrola wydań](../../../runbooks/nexus-one/check-releases.md) |
| **Dokument nadrzędny** | [Badania kodu Chromium](README.md) |
| **Dokumenty powiązane** | [Środowisko budujące i przypięta wersja Chromium](environment.md) · [Model nakładki na Chromium](../../../adr/nexus-one/0001-chromium-overlay-model.md) · [Pakowanie](../../../../apps/nexus-one-browser/docs/packaging.md) |
| **Źródła normatywne** | `apps/nexus-one-browser/build/args/` · `apps/nexus-one-browser/scripts/build.sh` · `apps/nexus-one-browser/scripts/env.sh` |
| **Zasada nadrzędna** | Warianty budowy Nexus zmieniają się wyłącznie przez pliki `apps/nexus-one-browser/build/args/`, a nie przez ręczne argumenty GN. |

---

## Spis treści

1. [Elementy systemu budowy Chromium](#1-elementy-systemu-budowy-chromium)
2. [Warianty Nexus (`apps/nexus-one-browser/build/args/`)](#2-warianty-nexus-appsnexus-one-browserbuildargs)
3. [Obserwacje z hosta](#3-obserwacje-z-hosta)

---

## 1. Elementy systemu budowy Chromium

| Element | Ścieżka | Rola |
|---|---|---|
| Główny plik GN | `BUILD.gn` | cele najwyższego poziomu (`chrome`, `browser_tests`) |
| Konfiguracja domyślna | `build/config/BUILDCONFIG.gn` | `is_debug`, `is_official_build`, łańcuchy narzędzi |
| Kompilator | `build/config/compiler/BUILD.gn` | flagi, LTO, CFI, PGO (`chrome_pgo_phase`) |
| Siso | `build/config/siso/` | następca Ninja (Go), lokalnie lub z RBE |
| Wersja | `chrome/VERSION` | MAJOR.MINOR.BUILD.PATCH |
| Marka | `chrome/app/theme/chromium/BRANDING` | nazwy produktu, firma, identyfikator pakietu |
| Klucze Google | `google_apis/BUILD.gn`, `google_apis/google_api_keys.cc` | argumenty `google_api_key`; puste oznaczają brak kluczy |
| depot_tools | `./tools/depot_tools` (obszar roboczy) | `gclient`, `gn`, `autoninja`, `siso` |

---

## 2. Warianty Nexus (`apps/nexus-one-browser/build/args/`)

| Plik | Użycie |
|---|---|
| `common.gni` | brak kluczy Google, brak kodeków własnościowych i Widevine, `use_siso=true`, `use_remoteexec=false` |
| `release.gni` | `is_official_build=true` (ThinLTO, CFI na Linux x64, PGO), `symbol_level=1` |
| `testing.gni` | `is_component_build=true`, `dcheck_always_on=true`: szybkie iteracje testów |
| `staging.gni` | adresy stagingu (budowy testowe) |
| `linux-x64.gn`, `linux-arm64.gn`, `win-x64.gn`, `win-arm64.gn`, `mac-x64.gn`, `mac-arm64.gn`, `android-arm64.gn`, `android-x64.gn` | warianty wydania |
| `linux-x64-testing.gn` | testy `browser_tests`, `unit_tests`, `interactive_ui_tests` |

---

## 3. Obserwacje z hosta

Pełna budowa `chrome` to około 77 600 kroków. Chromium dostarcza własny Go dla generatorów Dawn i Tint, więc zmienna `GOROOT` hosta musi być wyczyszczona (robi to `scripts/env.sh`).

---

*Koniec dokumentu. System budowy: GN, Ninja, Siso — Stan wdrożenia, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
