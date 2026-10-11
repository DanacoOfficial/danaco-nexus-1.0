# ADR-0056: Budowa, podpis i notaryzacja Nexus One na macOS

- Status: proponowana (pytanie P-01 audytu do właściciela; kod i skrypty są gotowe, nie zbudowano i nie sprawdzono na Macu)
- Data: 2026-10-11

## Kontekst
ADR-0040 pkt 1 wymienia macOS wśród platform pierwszego wydania i zostawia sposób budowy „do ustalenia”. Chromium nie ma
oficjalnej budowy macOS z Linuksa: potrzebuje Xcode z SDK macOS (wersja z `build/mac_toolchain.py`, dziś SDK 26.5 z Xcode 26.6),
a pliki wynikowe i podpis Apple wymagają narzędzi tego systemu. Serwer `danaco-nexus` nie ma strefy macOS
(`danaco-srodowisko`), a `rcodesign` podpisuje i notaryzuje z Linuksa, ale nie zbuduje przeglądarki.

## Stan repozytorium (11.10.2026)
- `build/args/mac-arm64.gn` i `mac-x64.gn` (wspólne `mac.gni`): wersja docelowa systemu zostaje domyślna dla przypiętego
  Chromium (13.0; wcześniejsze 12.0 było poniżej wymagań kodu), `enable_updater = true`.
- Ikony `.icns`, katalog zasobów `AppIcon` i `BRANDING` (`app.nexus-one.NexusOne`, produkt „Nexus One”) już były w `overrides/`.
- Łatka 210: klucze Keystone w `Info.plist` (`KSProductID` = identyfikator pakietu) dla każdej budowy z `enable_updater`,
  bez dawnego adresu Google (`KSUpdateURL`), oraz schemat `nexus://` w `CFBundleURLTypes`. Obszar `chrome/BUILD.gn` przeszedł
  z łatki 010 do 210 (010 go nie zmieniała).
- `scripts/package-macos.sh <wariant>` (na Macu): podpis Developer ID, notaryzacja i `.dmg` potokiem Chromium
  (`chrome/installer/mac/sign_chrome.py`, który z `BRANDING` i `VERSION` bierze produkt, identyfikator pakietu i wersję oraz
  podpisuje pomocnicze aplikacje z ich uprawnieniami). Sekrety to pliki (`apple-developer-id.p12`, `apple-developer-id-haslo`,
  `apple-notary.p8`, `apple-notary.env` w `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/` albo ścieżki ze zmiennych
  `NEXUS_ONE_APPLE_*`). Bez certyfikatu podpis jest ad hoc (tylko ten Mac), `--require-signature` kończy się kodem 3.
- `sync.sh`, `build.sh` i `apply-patches.sh` działają też na macOS (`getconf`, bez `ionice` i `install -D`). Zmienne
  `NEXUS_CACHE_ROOT`, `DEPOT_TOOLS_DIR` i `CHROMIUM_SRC_PARENT` wskazują katalogi Maca; `export-patches.sh` wymaga bash 4
  (Homebrew), bo systemowy bash 3.2 nie ma `mapfile`.

## Warianty
| Wariant | Zalety | Wady |
|---|---|---|
| A. Własny Mac z Apple silicon (np. Mac mini lub Studio) jako stały runner dostępny z `danaco-nexus` przez SSH | pełna kontrola, jednorazowy koszt, ciepłe pamięci podręczne skracają kolejne budowy | zakup i utrzymanie sprzętu; rozmiar: wolumin APFS na kilkaset GB i dużo pamięci (dokumentacja Chromium nie podaje minimum, pierwsza budowa trwa godziny) |
| B. Dedykowany Mac u dostawcy (runner samohostowany w chmurze) | bez zakupu, wynajem na czas wydań | koszt ciągły; hostowane runnery z limitem czasu zadania i małym dyskiem nie wystarczą na pełną budowę Chromium |
| C. Komputer Mac właściciela, ręcznie | zero kosztów | każde wydanie wymaga właściciela; brak powtarzalności |
| D. macOS po pierwszym wydaniu | brak kosztów teraz | zmiana ADR-0040 pkt 1 |

## Rekomendacja
Wariant A, a do czasu zakupu C dla pierwszego wydania. Podział pracy: budowa, podpis i notaryzacja na Macu
(`build.sh mac-arm64 chrome chrome/installer/mac`, potem `package-macos.sh mac-arm64`); pliki `.dmg` i sumy trafiają na
`danaco-nexus`, gdzie powstaje wpis w katalogu wydań. Dwie architektury (`mac-arm64`, `mac-x64`) budowane osobno,
obraz uniwersalny nie jest potrzebny, bo serwer aktualizacji rozróżnia `arm64` i `x64`.

## Aktualizacje (analogia do ADR-0050)
Przeglądarka rejestruje się w Nexus One Updater przez `KSProductID` (adres serwera wkompilowany w updater przez łatkę 080,
nie z pakietu). Identyfikator aplikacji macOS to identyfikator pakietu, nie GUID Windows. Serwer aktualizacji zna `mac`
i `arm64`/`x64` (`update-server/src/omaha.ts`). **Nie napisano** skryptu publikacji macOS: wymaga wzorca ładunku (format
pliku i operacja instalacji, którą updater macOS wykona) z działającego updatera, którego bez Maca nie ma. Do tego czasu
aktualizacja macOS to ręczne pobranie nowego `.dmg`.

## Czego nie sprawdzono
Budowy, łatek 210 i 090 na drzewie Chromium (poza tym, że nakładają się na pliki wersji 154.0.8037.57), uruchomienia
`sign_chrome.py` z markami Nexus, notaryzacji, działania aktualizatora na macOS, otwarcia `nexus://` z systemu.

## Do właściciela
Wybór wariantu, konto Apple Developer (certyfikat Developer ID Application, klucz App Store Connect do `notarytool`)
i, dla A, zakup Maca. Wpisy `BLOCKERS.md`: B-09.
