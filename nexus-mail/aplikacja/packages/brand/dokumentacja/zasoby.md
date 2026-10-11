# Zasoby marki: wykaz i docelowe ścieżki

Generator `scripts/build-assets.py` tworzy `dist/<id>/` (katalog poza repozytorium). Plik `index.json` zawiera rozmiar
i SHA-256 każdego pliku. Tabela mówi, gdzie plik trafia po decyzji właściciela; kopiowanie należy do osobnego, sprawdzonego kroku,
bo `apps/*` prowadzą inne zespoły.

| Grupa w `dist/<id>/` | Pliki | Cel w repozytorium | Zgłoszenie |
|---|---|---|---|
| `svg/` | `mark-{jasny,ciemny,mono-czarny,mono-bialy}`, `logo-horizontal-*`, `logo-vertical-*`, `glyph`, `app-icon` | komponent `Logo` (`packages/design-system`), dokumentacja | MK-007 |
| `web/` | `favicon.svg`, `favicon-dark.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `safari-pinned-tab.svg`, `og-image.png`, `manifest.webmanifest`, `head.html` | `apps/web/public`, `apps/account-center/public`, `apps/admin/public` (ikony w `public/icons`, manifest w korzeniu `public`); `head.html` zawiera znaczniki do `layout.tsx` | MK-008 |
| `desktop/` | `icon.ico`, `icon.icns`, `icon.png`, `32x32.png`, `128x128.png`, `128x128@2x.png`, `Square*Logo.png`, `StoreLogo.png` | `apps/desktop/src-tauri/icons` | MK-004, MK-101 |
| `ios/AppIcon.appiconset/` | wszystkie rozmiary iPhone i iPad, `marketing-1024`, wariant ciemny i jednobarwny (tinted), `Contents.json` | projekt iOS po `expo prebuild` (`Images.xcassets`) | MK-004, MK-112 |
| `android/` | `mipmap-*` (`ic_launcher`, `ic_launcher_round`, `ic_launcher_foreground`, `ic_launcher_background`, `ic_launcher_monochrome`), `mipmap-anydpi-v26/*.xml`, `drawable-*/ic_stat_notification.png`, `values/ic_launcher_background.xml` | `android/app/src/main/res` po `expo prebuild` | MK-005 |
| `expo/` | `icon.png`, `android-icon-background.png`, `android-icon-foreground.png`, `android-icon-monochrome.png`, `splash-icon.png`, `splash-icon-dark.png`, `favicon.png` | `apps/mobile/assets` (nazwy jak dotychczas) | MK-005, MK-006 |
| `splash/` | pełnoekranowe jasne i ciemne (1290 × 2796, 2048 × 2048) i z logo (2400 × 1350) | `app.json` (wtyczka `expo-splash-screen`), okno desktop | MK-006 |
| `store/` | `app-store-1024.png`, `play-store-icon-512.png`, `feature-graphic-{light,dark}-1024x500.png` | metadane sklepów (Fastlane) | MK-004, MK-112 |
| `email/` | `signature-mark@{1,2,3}x.png`, `signature-logo@{1,2,3}x.png`, `avatar-organization-256.png` | stopka wiadomości i awatar domyślny organizacji | MK-004 |
| `bimi/` | `bimi.svg` (SVG Tiny PS, kwadrat, białe tło, bez masek) | hosting pod adresem w rekordzie BIMI; certyfikat VMC jest zasobem zewnętrznym | MK-003 |

## Zasady generowania

- Rysunek dla bardzo małych rozmiarów (16 i 24 px) wybiera `glyphSmall` kierunku, jeżeli istnieje; w przeciwnym razie ten sam rysunek.
- Warstwa pierwszego planu Androida mieści znak w strefie bezpiecznej 66 dp ze 108 dp; warstwa jednobarwna ma biały znak na przezroczystym tle.
- Ikona iOS jest pełnym kwadratem bez maski i bez przezroczystości (system sam zaokrągla narożniki).
- Wariant ciemny ikony iOS ma tło `#0D0F17`, wariant jednobarwny czarne tło i biały znak.
- Stopka wiadomości używa PNG, bo SVG w klientach poczty jest zawodny.
