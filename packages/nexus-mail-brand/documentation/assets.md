<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           packages/nexus-mail-brand/documentation/assets.md -->
<!-- Responsibility:   Documents assets.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus Mail — Zasoby marki: wykaz i docelowe ścieżki

| | |
|---|---|
| **Produkt** | Nexus Mail |
| **Rodzaj** | Poczta elektroniczna w ekosystemie Danaco Nexus |
| **Opis** | Nexus Mail jest systemem poczty elektronicznej z kalendarzem, kontaktami i notatkami, obsługiwanym przez klienta web, aplikację desktopową i mobilną oraz panele konta i administratora, zintegrowanym z kontem Nexus Home i asystentem Nexus. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | v0.1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Zasoby marki: wykaz i docelowe ścieżki |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | deweloper zasobów znaku, deweloper aplikacji web, desktop i mobile |
| **Przeznaczenie** | Wykazuje zasoby tworzone przez generator znaku i miejsca, do których trafiają po decyzji właściciela, a deweloper na tej podstawie przenosi je do aplikacji. |
| **Zakres** | grupy zasobów w `dist/<id>/`, ich cele w repozytorium, pobieranie zasobów przez aplikacje web, zasady generowania |
| **Poza zakresem** | wybór znaku ([Kierunki znaku](../../../design/brand/nexus-mail/design-system/mark-directions.md)), reguły użycia znaku ([Księga znaku](../../../design/brand/nexus-mail/design-system/brand-book.md)), polecenia generatora ([Pakiet brand](../README.md)) |
| **Dokument nadrzędny** | [Pakiet brand](../README.md) |
| **Dokumenty powiązane** | [Pakiet brand](../README.md) · [Pięć kierunków do wyboru](../../../design/brand/nexus-mail/directions/round-1/README.md) · [Ikonografia](../../../design/brand/nexus-mail/design-system/iconography.md) · [Zasoby znaku w aplikacjach web](../../../docs/adr/nexus-mail/0091-assets-mark-in-apps-web.md) |
| **Źródła normatywne** | `aplikacja/packages/nexus-mail-brand/scripts/build-assets.py` · `aplikacja/packages/nexus-mail-brand/scripts/sync-web.mjs` |
| **Zasada nadrzędna** | Gdy wykaz i wyjście generatora różnią się, obowiązuje `dist/<id>/index.json`. |

## Spis treści

1. [Wykaz zasobów](#1-wykaz-zasobów)
2. [Pobieranie przez aplikacje web](#2-pobieranie-przez-aplikacje-web)
3. [Zasady generowania](#3-zasady-generowania)
4. [Kryteria odbioru](#4-kryteria-odbioru)

---

## 1. Wykaz zasobów

Generator `scripts/build-assets.py` tworzy `dist/<id>/` (katalog poza repozytorium); kopia kompletu zatwierdzonego kierunku leży w git w `assets/dispatch-depth/`. Plik
`index.json` zawiera rozmiar i SHA-256 każdego pliku. Tabela mówi, gdzie plik trafia po decyzji
właściciela; kopiowanie należy do osobnego, sprawdzonego kroku, bo `apps/*` prowadzą inne zespoły.

| Grupa w `dist/<id>/` | Pliki | Cel w repozytorium |
|---|---|---|
| `svg/` | `mark-{jasny,ciemny,mono-czarny,mono-bialy}`, `logo-horizontal-*`, `logo-vertical-*`, `glyph`, `app-icon` | komponent `Logo` (`packages/nexus-mail-design-system`), dokumentacja |
| `web/` | `favicon.svg`, `favicon-dark.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `safari-pinned-tab.svg`, `og-image.png`, `manifest.webmanifest`, `head.html` | `apps/nexus-mail-web/public`, `apps/nexus-mail-account-center/public`, `apps/nexus-mail-admin/public` (ikony w `public/icons`, manifest w korzeniu `public`); `head.html` zawiera znaczniki do `layout.tsx` |
| `desktop/` | `icon.ico`, `icon.icns`, `icon.png`, `32x32.png`, `128x128.png`, `128x128@2x.png`, `Square*Logo.png`, `StoreLogo.png` | `apps/nexus-mail-desktop/src-tauri/icons` |
| `ios/AppIcon.appiconset/` | wszystkie rozmiary iPhone i iPad, `marketing-1024`, wariant ciemny i jednobarwny (tinted), `Contents.json` | projekt iOS po `expo prebuild` (`Images.xcassets`) |
| `android/` | `mipmap-*` (`ic_launcher`, `ic_launcher_round`, `ic_launcher_foreground`, `ic_launcher_background`, `ic_launcher_monochrome`), `mipmap-anydpi-v26/*.xml`, `drawable-*/ic_stat_notification.png`, `values/ic_launcher_background.xml` | `android/app/src/main/res` po `expo prebuild` |
| `expo/` | `icon.png`, `android-icon-background.png`, `android-icon-foreground.png`, `android-icon-monochrome.png`, `splash-icon.png`, `splash-icon-dark.png`, `favicon.png`, `logo-signet-*@{1,2,3}x.png`, `logo-horizontal-*@{1,2,3}x.png` (do komponentu `Logo` React Native) | `apps/nexus-mail-mobile/assets` (nazwy jak dotychczas) |
| `svg/logo-mark.json` | markup znaku i logo poziomego w wariantach jasnym i ciemnym | `Logo` web: parametr `mark` |
| `splash/` | pełnoekranowe jasne i ciemne (1290 × 2796, 2048 × 2048) i z logo (2400 × 1350) | `app.json` (wtyczka `expo-splash-screen`), okno desktop |
| `store/` | `app-store-1024.png`, `play-store-icon-512.png`, `feature-graphic-{light,dark}-1024x500.png` | metadane sklepów (Fastlane) |
| `email/` | `signature-mark@{1,2,3}x.png`, `signature-logo@{1,2,3}x.png`, `avatar-organization-256.png` | stopka wiadomości i awatar domyślny organizacji |
| `bimi/` | `bimi.svg` (SVG Tiny PS, kwadrat, białe tło, bez masek) | hosting pod adresem w rekordzie BIMI; certyfikat VMC jest zasobem zewnętrznym |

---

## 2. Pobieranie przez aplikacje web

Account Center i panel administratora nie są aplikacjami instalowanymi, więc biorą z grupy `web/`
tylko `favicon.svg`, `favicon-dark.svg`, `favicon.ico` i `apple-touch-icon.png` (do `public/icons/`),
a z `svg/` plik `logo-mark.json` (do `public/brand/`); manifest dotyczy webmaila. Robi to
`pnpm sync-brand` (`scripts/sync-web.mjs`) przed `dev` i `build`; pobrane pliki są w `.gitignore`
aplikacji. Bez python3 i rsvg-convert skrypt ostrzega i zostawia aplikację bez znaku, a strony nie
pokazują wtedy logo ani ikon.

---

## 3. Zasady generowania

| Zasada | Wymóg |
|---|---|
| Rysunek małych rozmiarów | dla 16 i 24 px generator wybiera `glyphSmall` kierunku, jeżeli istnieje; w przeciwnym razie ten sam rysunek |
| Android, warstwa pierwszego planu | znak mieści się w strefie bezpiecznej 66 dp ze 108 dp; warstwa jednobarwna ma biały znak na przezroczystym tle |
| iOS | ikona jest pełnym kwadratem bez maski i bez przezroczystości (system sam zaokrągla narożniki) |
| iOS, warianty | wariant ciemny ma tło `#0D0F17`, wariant jednobarwny czarne tło i biały znak |
| Stopka wiadomości | PNG, bo SVG w klientach poczty jest zawodny |

---

## 4. Kryteria odbioru

| Warunek | Sposób sprawdzenia |
|---|---|
| Generator tworzy wszystkie grupy z rozdziału „Wykaz zasobów” | `pnpm --filter @nexus-mail/brand build` i porównanie `dist/<id>/` z tabelą |
| `index.json` zawiera rozmiar i SHA-256 każdego pliku | otwarcie `dist/<id>/index.json` |
| Account Center i panel administratora pobierają pliki z rozdziału „Pobieranie przez aplikacje web” | `pnpm sync-brand` i obecność plików w `public/icons/` oraz `public/brand/` |
| `bimi.svg` nie zawiera masek | komunikat generatora |

---

*Koniec dokumentu. Zasoby marki: wykaz i docelowe ścieżki — Specyfikacja docelowa, wersja 0.1.0, 2026-10-12.*

---
*Nexus Mail — Poczta elektroniczna w ekosystemie Danaco Nexus · v0.1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
