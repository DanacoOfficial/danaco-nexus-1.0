# przegladarka — Przeglądarka Nexus One

## Cel
Nakładka na Chromium ([Model nakładki na Chromium](../docs/adr/0001-chromium-overlay-model.md)): repozytorium zawiera wyłącznie kod Nexus, łatki i nadpisania plików, nakładane na przypiętą wersję Chromium
(`CHROMIUM_VERSION`, `CHROMIUM_REVISION`). Drzewo Chromium leży obok (`../chromium/src`), a ten katalog jest w nim widoczny jako `//nexus`.

## Kto korzysta
Dewelopersi przeglądarki, autorzy wydań i administratorzy IT organizacji. Dokumenty szczegółowe: [Dokumentacja przeglądarki](docs/README.md).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz, praca z łatkami, testy, adresy usług | człowiek | tak |
| `patches/` | łatki `git diff` na drzewo Chromium, po jednej na obszar (`areas.txt`), kolejność w `series` | `export-patches.sh` | tak |
| `overrides/` | pliki kopiowane na drzewo (ikony, `BRANDING`, `VERSION`) | człowiek i generator marki | tak |
| `services/` | wbudowana konfiguracja usług Nexus (Gaia do Nexus Account, Sync do Nexus Sync) | człowiek | tak |
| `browser/` | kod przeglądarki Nexus i testy zachowania dodanego łatkami; `browser/android/` to konto Nexus na Androidzie | człowiek | tak |
| `app/` | zasoby tekstowe GRIT (`strings.json` do `nexus_strings.grd`, tłumaczenia `.xtb`) i ikony wektorowe | człowiek i generator | tak |
| `webui/` | strony WebUI w Lit (Vite), testy i podgląd | człowiek | tak |
| `windows-msi/` | definicja instalatora MSI dla organizacji | człowiek | tak |
| `build/` | argumenty GN wariantów (`args/`), adresy usług (`config/`), pliki pakietów Linux (`linux/`), wysyłka do Google Play (`android/fastlane/`) | człowiek | tak |
| `scripts/` | synchronizacja, nakładanie łatek, budowa, pakowanie, podpis, aktualizacja Chromium, generatory | człowiek | tak |
| `docs/` | pakowanie, wydajność, profile, panel boczny, wdrożenie firmowe | człowiek | tak |
| `.github/` | konfiguracja Dependabot | człowiek | tak |
| `BUILD.gn`, `.clang-format` | korzeń budowy `//nexus` i styl C++ | człowiek | tak |
| `CHROMIUM_VERSION`, `CHROMIUM_REVISION` | przypięta wersja i rewizja Chromium | `update-chromium.py` | tak |
| `CHANGELOG.md`, `CODEOWNERS`, `LICENSE`, `.gitignore` | dziennik zmian, właściciele kodu, licencja produktu, wyłączenia z gita | człowiek | tak |

## 1. Praca z łatkami

```bash
scripts/sync.sh                   # pobranie przypiętej wersji Chromium (gclient)
scripts/apply-patches.sh          # //nexus, nadpisania, łatki, nazwa produktu w tekstach
scripts/build.sh linux-x64-testing chrome nexus_unittests
scripts/export-patches.sh         # zmiany w drzewie Chromium do patches/<obszar>.patch
```

Łatki Windows aktualizacji automatycznych ([Automatyczne aktualizacje na Windows](../docs/adr/0050-windows-auto-update.md)): `120-windows-install-identity.patch` (identyfikator aplikacji `app_guid` w trybie instalacji)
i `180-updater-registration.patch` (rejestracja w aktualizatorze: ścieżka `Software\Danaco\Update\Clients`, strona „O programie” przez `version_updater_win.cc`).

Każda zmiana w plikach Chromium musi należeć do obszaru z `patches/areas.txt` (`export-patches.sh --check` przy zmianie łatek). Chmurowego CI nie ma: wydania przechodzą przez lokalną bramkę skryptów wydań
([Bramka wydań](../infrastruktura/docs/bramka-wydan.md)), wyniki w [Stan weryfikacji](../docs/validation/gates.md). Nazwa „Chromium” w tekstach interfejsu jest podmieniana skryptem przy nakładaniu, nie łatką;
pliki tłumaczeń zmieniają się w każdym wydaniu.

## 2. Testy

```bash
out/linux-x64-testing/nexus_unittests          # kod //nexus i zachowanie łatek
python3 scripts/rebrand_strings_test.py
python3 scripts/generate-strings.py ../chromium/src --check
python3 scripts/syntax-check.py browser/x.cc patches/160-profile-policy.patch  # bez budowy
```

`syntax-check.py` kompiluje z `-fsyntax-only` pliki nakładki i pliki Chromium zmienione łatkami (kopie spoza drzewa), z flagami `out/linux-x64-testing/compile_commands.json` (`gn gen --export-compile-commands`);
błędy kompilacji widać w minutę, także w trakcie budowy.

Testy UI (`browser_tests`, `interactive_ui_tests`) kodu Nexus: filtr `--gtest_filter='Nexus*'`, każdy test w osobnym procesie pod `xvfb-run -a`. Filtr stron dziecka to zasady Chromium z Nexusa
([Rodziny i organizacje w Nexusie](../docs/adr/0059-families-and-organisations-in-nexus.md)), więc przeglądarka nie ma osobnego testu dostarczania prefów rodzinnych przez Sync.

WebUI (`webui/`, Lit) korzysta z sąsiedniego katalogu `../system-projektowy` (zbudowany: `pnpm install && pnpm build`); bez niego `pnpm -C webui build` nie rozwiąże importów. Asystent, pliki i kalendarz to API Danaco Nexus
([Część pakietu połączonych aplikacji Nexus](../docs/adr/0043-connected-nexus-suite.md), [Logowanie przeglądarki kontem Nexus (OIDC) i dostęp stron do API Nexusa](../docs/adr/0045-nexus-oidc-in-the-browser.md)), konto i Sync to Nexus One Account
([Usługi na przedsionku i produkcji Danaco Nexus oraz jedno logowanie](../docs/adr/0046-nexus-one2-staging-services.md)). `pnpm -C webui test` (Vitest w Chromium, axe, pokrycie co najmniej 95%). GRIT pakuje `webui/dist`, więc po zmianach
najpierw `pnpm -C webui build`, potem cel `chrome` (nie tylko `browser_tests`), inaczej binarka ma stare strony.

Pakiety Linux i pomiary wydajności: [Pakowanie przeglądarki](docs/packaging.md), [Pomiary wydajności](docs/performance.md).

Test dymny zbudowanej przeglądarki (strona wersji, User-Agent, brak ruchu do Google przy starcie poza wyjątkami z [Brak kluczy Google API i usług Google](../docs/adr/0010-no-google-services.md), z logu sieciowego procesu przeglądarki):

```bash
pnpm -C webui install
pnpm -C webui smoke ../chromium/src/out/linux-x64-testing/chrome
```

## 3. Adresy usług

Domyślnie produkcyjne (`build/config/nexus_services.gni`): wystawca i API Nexusa `https://danaco-nexus.pl`, usługi Nexus One `https://api.danaco-nexus.pl/nexus-one2/{konto,sync,update}`. Budowy testowe z `build/args/staging.gni` używają
przedsionka `https://test.danaco-nexus.pl`. W czasie działania nadpisują je przełączniki ([Przełączniki adresów usług Nexus w czasie uruchomienia](../docs/adr/0034-service-endpoint-switches.md), tylko `https://` albo `http://` pętli zwrotnej):

```bash
chrome --nexus-issuer=https://test.danaco-nexus.pl \
       --nexus-account-origin=https://test.danaco-nexus.pl/nexus-one2/konto \
       --nexus-sync-url=https://test.danaco-nexus.pl/nexus-one2/sync/chrome-sync
```

## Sprzątanie
Wyniki budowy i pakowania (`out/`, `../dist`, `node_modules/`, `webui/dist`) są poza repozytorium. Katalog `scripts/__pycache__` powstaje przy uruchomieniu skryptów Pythona i jest wyłączony z gita; usuwa się go przez kosz.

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

*Koniec dokumentu. przegladarka — Przeglądarka Nexus One

## Cel
Nakładka na Chromium ([Model nakładki na Chromium](../docs/adr/0001-chromium-overlay-model.md)): repozytorium zawiera wyłącznie kod Nexus, łatki i nadpisania plików, nakładane na przypiętą wersję Chromium
(`CHROMIUM_VERSION`, `CHROMIUM_REVISION`). Drzewo Chromium leży obok (`../chromium/src`), a ten katalog jest w nim widoczny jako `//nexus`.

## Kto korzysta
Dewelopersi przeglądarki, autorzy wydań i administratorzy IT organizacji. Dokumenty szczegółowe: [Dokumentacja przeglądarki](docs/README.md).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz, praca z łatkami, testy, adresy usług | człowiek | tak |
| `patches/` | łatki `git diff` na drzewo Chromium, po jednej na obszar (`areas.txt`), kolejność w `series` | `export-patches.sh` | tak |
| `overrides/` | pliki kopiowane na drzewo (ikony, `BRANDING`, `VERSION`) | człowiek i generator marki | tak |
| `services/` | wbudowana konfiguracja usług Nexus (Gaia do Nexus Account, Sync do Nexus Sync) | człowiek | tak |
| `browser/` | kod przeglądarki Nexus i testy zachowania dodanego łatkami; `browser/android/` to konto Nexus na Androidzie | człowiek | tak |
| `app/` | zasoby tekstowe GRIT (`strings.json` do `nexus_strings.grd`, tłumaczenia `.xtb`) i ikony wektorowe | człowiek i generator | tak |
| `webui/` | strony WebUI w Lit (Vite), testy i podgląd | człowiek | tak |
| `windows-msi/` | definicja instalatora MSI dla organizacji | człowiek | tak |
| `build/` | argumenty GN wariantów (`args/`), adresy usług (`config/`), pliki pakietów Linux (`linux/`), wysyłka do Google Play (`android/fastlane/`) | człowiek | tak |
| `scripts/` | synchronizacja, nakładanie łatek, budowa, pakowanie, podpis, aktualizacja Chromium, generatory | człowiek | tak |
| `docs/` | pakowanie, wydajność, profile, panel boczny, wdrożenie firmowe | człowiek | tak |
| `.github/` | konfiguracja Dependabot | człowiek | tak |
| `BUILD.gn`, `.clang-format` | korzeń budowy `//nexus` i styl C++ | człowiek | tak |
| `CHROMIUM_VERSION`, `CHROMIUM_REVISION` | przypięta wersja i rewizja Chromium | `update-chromium.py` | tak |
| `CHANGELOG.md`, `CODEOWNERS`, `LICENSE`, `.gitignore` | dziennik zmian, właściciele kodu, licencja produktu, wyłączenia z gita | człowiek | tak |

## 1. Praca z łatkami

```bash
scripts/sync.sh                   # pobranie przypiętej wersji Chromium (gclient)
scripts/apply-patches.sh          # //nexus, nadpisania, łatki, nazwa produktu w tekstach
scripts/build.sh linux-x64-testing chrome nexus_unittests
scripts/export-patches.sh         # zmiany w drzewie Chromium do patches/<obszar>.patch
```

Łatki Windows aktualizacji automatycznych ([Automatyczne aktualizacje na Windows](../docs/adr/0050-windows-auto-update.md)): `120-windows-install-identity.patch` (identyfikator aplikacji `app_guid` w trybie instalacji)
i `180-updater-registration.patch` (rejestracja w aktualizatorze: ścieżka `Software\Danaco\Update\Clients`, strona „O programie” przez `version_updater_win.cc`).

Każda zmiana w plikach Chromium musi należeć do obszaru z `patches/areas.txt` (`export-patches.sh --check` przy zmianie łatek). Chmurowego CI nie ma: wydania przechodzą przez lokalną bramkę skryptów wydań
([Bramka wydań](../infrastruktura/docs/bramka-wydan.md)), wyniki w [Stan weryfikacji](../docs/validation/gates.md). Nazwa „Chromium” w tekstach interfejsu jest podmieniana skryptem przy nakładaniu, nie łatką;
pliki tłumaczeń zmieniają się w każdym wydaniu.

## 2. Testy

```bash
out/linux-x64-testing/nexus_unittests          # kod //nexus i zachowanie łatek
python3 scripts/rebrand_strings_test.py
python3 scripts/generate-strings.py ../chromium/src --check
python3 scripts/syntax-check.py browser/x.cc patches/160-profile-policy.patch  # bez budowy
```

`syntax-check.py` kompiluje z `-fsyntax-only` pliki nakładki i pliki Chromium zmienione łatkami (kopie spoza drzewa), z flagami `out/linux-x64-testing/compile_commands.json` (`gn gen --export-compile-commands`);
błędy kompilacji widać w minutę, także w trakcie budowy.

Testy UI (`browser_tests`, `interactive_ui_tests`) kodu Nexus: filtr `--gtest_filter='Nexus*'`, każdy test w osobnym procesie pod `xvfb-run -a`. Filtr stron dziecka to zasady Chromium z Nexusa
([Rodziny i organizacje w Nexusie](../docs/adr/0059-families-and-organisations-in-nexus.md)), więc przeglądarka nie ma osobnego testu dostarczania prefów rodzinnych przez Sync.

WebUI (`webui/`, Lit) korzysta z sąsiedniego katalogu `../system-projektowy` (zbudowany: `pnpm install && pnpm build`); bez niego `pnpm -C webui build` nie rozwiąże importów. Asystent, pliki i kalendarz to API Danaco Nexus
([Część pakietu połączonych aplikacji Nexus](../docs/adr/0043-connected-nexus-suite.md), [Logowanie przeglądarki kontem Nexus (OIDC) i dostęp stron do API Nexusa](../docs/adr/0045-nexus-oidc-in-the-browser.md)), konto i Sync to Nexus One Account
([Usługi na przedsionku i produkcji Danaco Nexus oraz jedno logowanie](../docs/adr/0046-nexus-one2-staging-services.md)). `pnpm -C webui test` (Vitest w Chromium, axe, pokrycie co najmniej 95%). GRIT pakuje `webui/dist`, więc po zmianach
najpierw `pnpm -C webui build`, potem cel `chrome` (nie tylko `browser_tests`), inaczej binarka ma stare strony.

Pakiety Linux i pomiary wydajności: [Pakowanie przeglądarki](docs/packaging.md), [Pomiary wydajności](docs/performance.md).

Test dymny zbudowanej przeglądarki (strona wersji, User-Agent, brak ruchu do Google przy starcie poza wyjątkami z [Brak kluczy Google API i usług Google](../docs/adr/0010-no-google-services.md), z logu sieciowego procesu przeglądarki):

```bash
pnpm -C webui install
pnpm -C webui smoke ../chromium/src/out/linux-x64-testing/chrome
```

## 3. Adresy usług

Domyślnie produkcyjne (`build/config/nexus_services.gni`): wystawca i API Nexusa `https://danaco-nexus.pl`, usługi Nexus One `https://api.danaco-nexus.pl/nexus-one2/{konto,sync,update}`. Budowy testowe z `build/args/staging.gni` używają
przedsionka `https://test.danaco-nexus.pl`. W czasie działania nadpisują je przełączniki ([Przełączniki adresów usług Nexus w czasie uruchomienia](../docs/adr/0034-service-endpoint-switches.md), tylko `https://` albo `http://` pętli zwrotnej):

```bash
chrome --nexus-issuer=https://test.danaco-nexus.pl \
       --nexus-account-origin=https://test.danaco-nexus.pl/nexus-one2/konto \
       --nexus-sync-url=https://test.danaco-nexus.pl/nexus-one2/sync/chrome-sync
```

## Sprzątanie
Wyniki budowy i pakowania (`out/`, `../dist`, `node_modules/`, `webui/dist`) są poza repozytorium. Katalog `scripts/__pycache__` powstaje przy uruchomieniu skryptów Pythona i jest wyłączony z gita; usuwa się go przez kosz. — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../LICENSE). Kontakt: support@danaco-group.pl*
