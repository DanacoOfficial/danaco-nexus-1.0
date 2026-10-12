# przegladarka/scripts — Skrypty budowy i wydań

## Cel
Skrypty synchronizacji drzewa Chromium, nakładania i eksportu łatek, budowy, pakowania, podpisu, aktualizacji wersji Chromium oraz generatory zasobów.

## Kto korzysta
Dewelopersi przeglądarki i autorzy wydań. Opis użycia: [Przeglądarka Nexus One](../README.md) i [Pakowanie przeglądarki](../docs/packaging.md).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `env.sh` | środowisko narzędzi Chromium (przekierowane pamięci podręczne) wczytywane przez pozostałe skrypty | człowiek | tak |
| `sync.sh` | pobranie przypiętej wersji Chromium (gclient) | człowiek | tak |
| `apply-patches.sh` | nakładanie `//nexus`, nadpisań, łatek i nazwy produktu w tekstach | człowiek | tak |
| `export-patches.sh` | eksport zmian w drzewie Chromium do łatek; kontrola `--check` | człowiek | tak |
| `build.sh` | budowa wariantu (`linux-x64`, `win-x64`, `mac-arm64`, `android-arm64` i inne) | człowiek | tak |
| `package.sh` | pakiety Linux (`.deb`, `.rpm`, `.tar.xz`) | człowiek | tak |
| `package-windows.sh` | instalator i metainstalator Windows, sumy | człowiek | tak |
| `package-macos.sh` | obraz `.dmg` na macOS | człowiek | tak |
| `package-android.sh` | APK i AAB, podpis | człowiek | tak |
| `publish-play.sh` | wysyłka AAB do Google Play (fastlane) | człowiek | tak |
| `sign-windows.sh` | podpis Authenticode (osslsigncode) | człowiek | tak |
| `update-chromium.py` | kontrola, konflikty i podniesienie wersji Chromium | człowiek | tak |
| `syntax-check.py` | kontrola składni plików nakładki bez budowy | człowiek | tak |
| `rebrand-strings.py`, `rebrand_strings_test.py` | podmiana nazwy produktu w tekstach interfejsu i jej test | człowiek | tak |
| `generate-strings.py` | generowanie zasobów GRIT z `app/strings.json` | człowiek | tak |
| `generate-policy-templates.py`, `generate_policy_templates_test.py` | szablony zasad ADMX, `.reg`, profil macOS, JSON i test | człowiek | tak |
| `android-icons.py` | ikony aplikacji Android ze znaku Nexus One | człowiek | tak |
| `sync-design-tokens.sh` | kopia nagłówka tokenów do `browser/ui/color/`; `--check` w bramce wydań | człowiek | tak |

## Sprzątanie
Skrypty piszą do `out/`, `../dist` i katalogów tymczasowych. Katalog `__pycache__` powstaje przy uruchomieniu skryptów Pythona i jest wyłączony z gita; usuwa się go przez kosz.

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



---

*Koniec dokumentu. przegladarka/scripts — Skrypty budowy i wydań

## Cel
Skrypty synchronizacji drzewa Chromium, nakładania i eksportu łatek, budowy, pakowania, podpisu, aktualizacji wersji Chromium oraz generatory zasobów.

## Kto korzysta
Dewelopersi przeglądarki i autorzy wydań. Opis użycia: [Przeglądarka Nexus One](../README.md) i [Pakowanie przeglądarki](../docs/packaging.md).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz | człowiek | tak |
| `env.sh` | środowisko narzędzi Chromium (przekierowane pamięci podręczne) wczytywane przez pozostałe skrypty | człowiek | tak |
| `sync.sh` | pobranie przypiętej wersji Chromium (gclient) | człowiek | tak |
| `apply-patches.sh` | nakładanie `//nexus`, nadpisań, łatek i nazwy produktu w tekstach | człowiek | tak |
| `export-patches.sh` | eksport zmian w drzewie Chromium do łatek; kontrola `--check` | człowiek | tak |
| `build.sh` | budowa wariantu (`linux-x64`, `win-x64`, `mac-arm64`, `android-arm64` i inne) | człowiek | tak |
| `package.sh` | pakiety Linux (`.deb`, `.rpm`, `.tar.xz`) | człowiek | tak |
| `package-windows.sh` | instalator i metainstalator Windows, sumy | człowiek | tak |
| `package-macos.sh` | obraz `.dmg` na macOS | człowiek | tak |
| `package-android.sh` | APK i AAB, podpis | człowiek | tak |
| `publish-play.sh` | wysyłka AAB do Google Play (fastlane) | człowiek | tak |
| `sign-windows.sh` | podpis Authenticode (osslsigncode) | człowiek | tak |
| `update-chromium.py` | kontrola, konflikty i podniesienie wersji Chromium | człowiek | tak |
| `syntax-check.py` | kontrola składni plików nakładki bez budowy | człowiek | tak |
| `rebrand-strings.py`, `rebrand_strings_test.py` | podmiana nazwy produktu w tekstach interfejsu i jej test | człowiek | tak |
| `generate-strings.py` | generowanie zasobów GRIT z `app/strings.json` | człowiek | tak |
| `generate-policy-templates.py`, `generate_policy_templates_test.py` | szablony zasad ADMX, `.reg`, profil macOS, JSON i test | człowiek | tak |
| `android-icons.py` | ikony aplikacji Android ze znaku Nexus One | człowiek | tak |
| `sync-design-tokens.sh` | kopia nagłówka tokenów do `browser/ui/color/`; `--check` w bramce wydań | człowiek | tak |

## Sprzątanie
Skrypty piszą do `out/`, `../dist` i katalogów tymczasowych. Katalog `__pycache__` powstaje przy uruchomieniu skryptów Pythona i jest wyłączony z gita; usuwa się go przez kosz. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../LICENSE). Kontakt: support@danaco-group.pl*
