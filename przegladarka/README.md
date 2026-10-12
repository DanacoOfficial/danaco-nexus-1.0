# Nexus One Browser

Nakładka na Chromium (ADR-0001): repozytorium zawiera wyłącznie kod Nexus, łatki i nadpisania
plików, nakładane na przypiętą wersję Chromium (`CHROMIUM_VERSION`, `CHROMIUM_REVISION`).
Drzewo Chromium leży obok (`../chromium/src`), a to repozytorium jest w nim widoczne jako `//nexus`.

| Katalog | Zawartość |
|---|---|
| `patches/` | łatki `git diff` na drzewo Chromium, po jednej na obszar (`areas.txt`), kolejność w `series` |
| `overrides/` | pliki kopiowane na drzewo (ikony, `BRANDING`) |
| `services/` | wbudowana konfiguracja usług Nexus (Gaia → Nexus Account, Sync → Nexus Sync, ADR-0019) |
| `browser/` | kod przeglądarki Nexus i testy zachowania dodanego łatkami |
| `app/` | zasoby tekstowe GRIT (`strings.json` → `nexus_strings.grd`, tłumaczenia `.xtb`) |
| `build/args/` | argumenty GN wariantów: Linux x64/arm64, Windows x64/arm64, macOS x64/arm64, Android arm64/x64 |
| `build/android/` | `fastlane/Fastfile` wysyłki AAB do Google Play |
| `build/config/` | argumenty GN Nexus (adresy usług) |
| `scripts/` | `sync.sh`, `apply-patches.sh`, `export-patches.sh`, `build.sh`, `package.sh` (Linux), `package-windows.sh`, `package-macos.sh` (na Macu), `package-android.sh`, `publish-play.sh`, `sign-windows.sh`, `update-chromium.py`, `rebrand-strings.py`, `generate-strings.py`, `syntax-check.py` |
| `browser/android/` | konto Nexus na Androidzie: JNI, Keystore, delegat kont tożsamości, aktywności asystenta i plików (`docs/android-plan.md`) |

## Praca z łatkami

```bash
scripts/sync.sh                   # pobranie przypiętej wersji Chromium (gclient)
scripts/apply-patches.sh          # //nexus, nadpisania, łatki, nazwa produktu w tekstach
scripts/build.sh linux-x64-testing chrome nexus_unittests
scripts/export-patches.sh         # zmiany w drzewie Chromium → patches/<obszar>.patch
```

Łatki Windows aktualizacji automatycznych (ADR-0050): 120 (identyfikator aplikacji `app_guid` w trybie instalacji)
i 180 (rejestracja w aktualizatorze: ścieżka `Software\Danaco\Update\Clients`, strona „O programie” przez
`version_updater_win.cc`).

Każda zmiana w plikach Chromium musi należeć do obszaru z `patches/areas.txt`
(`export-patches.sh --check` przy zmianie łatek; CI w chmurze nie ma: wydania przechodzą przez lokalną bramkę skryptów wydań, `infrastruktura/docs/bramka-wydan.md`, wyniki w `docs/validation/gates.md`). Nazwa „Chromium” w tekstach interfejsu jest podmieniana
skryptem przy nakładaniu, nie łatką — pliki tłumaczeń zmieniają się w każdym wydaniu.

## Testy

```bash
out/linux-x64-testing/nexus_unittests          # kod //nexus i zachowanie łatek
python3 scripts/rebrand_strings_test.py
python3 scripts/generate-strings.py ../chromium/src --check
python3 scripts/syntax-check.py browser/x.cc patches/160-profile-policy.patch  # bez budowy
```

`syntax-check.py` kompiluje z `-fsyntax-only` pliki nakładki i pliki Chromium zmienione łatkami
(kopie spoza drzewa), z flagami `out/linux-x64-testing/compile_commands.json`
(`gn gen --export-compile-commands`) — błędy kompilacji widać w minutę, także w trakcie budowy.

Testy UI (`browser_tests`, `interactive_ui_tests`) kodu Nexus: filtr `--gtest_filter='Nexus*'`,
każdy test w osobnym procesie pod `xvfb-run -a`. Filtr stron dziecka to zasady Chromium z Nexusa
(ADR-0059), więc przeglądarka nie ma osobnego testu dostarczania prefów rodzinnych przez Sync.

WebUI (`webui/`, Lit) korzysta z sąsiedniego repozytorium `../system-projektowy` (zbudowany:
`pnpm install && pnpm build`) — bez niego `pnpm -C webui build` nie rozwiąże importów. Asystent,
pliki i kalendarz to API Danaco Nexus (ADR-0043, ADR-0045), konto i Sync — Nexus One Account
(ADR-0046).
`pnpm -C webui test` (Vitest w Chromium, axe, pokrycie ≥ 95%). GRIT pakuje
`webui/dist`, więc po zmianach najpierw `pnpm -C webui build`, potem cel `chrome` (nie tylko
`browser_tests`) — inaczej binarka ma stare strony.

Pakiety Linux i pomiary wydajności: `docs/packaging.md`, `docs/performance.md`.

Test dymny zbudowanej przeglądarki (strona wersji, User-Agent, brak ruchu do Google przy starcie
poza wyjątkami ADR-0010 — z logu sieciowego procesu przeglądarki):

```bash
pnpm -C webui install
pnpm -C webui smoke ../chromium/src/out/linux-x64-testing/chrome
```

## Adresy usług

Domyślnie produkcyjne (`build/config/nexus_services.gni`): wystawca i API Nexusa
`https://danaco-nexus.pl`, usługi Nexus One `https://api.danaco-nexus.pl/nexus-one2/{konto,sync,update}`.
Budowy testowe z `build/args/staging.gni` — przedsionek `https://test.danaco-nexus.pl`. W czasie
działania nadpisują je przełączniki ADR-0034 (tylko `https://` albo `http://` pętli zwrotnej):

```bash
chrome --nexus-issuer=https://test.danaco-nexus.pl \
       --nexus-account-origin=https://test.danaco-nexus.pl/nexus-one2/konto \
       --nexus-sync-url=https://test.danaco-nexus.pl/nexus-one2/sync/chrome-sync
```
