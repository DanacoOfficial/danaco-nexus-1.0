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
| `build/args/` | argumenty GN wariantów: Linux x64/arm64, Windows x64/arm64, macOS x64/arm64 |
| `build/config/` | argumenty GN Nexus (adresy usług) |
| `scripts/` | `sync.sh`, `apply-patches.sh`, `export-patches.sh`, `build.sh`, `rebrand-strings.py`, `generate-strings.py` |

## Praca z łatkami

```bash
scripts/sync.sh                   # pobranie przypiętej wersji Chromium (gclient)
scripts/apply-patches.sh          # //nexus, nadpisania, łatki, nazwa produktu w tekstach
scripts/build.sh linux-x64-testing chrome nexus_unittests
scripts/export-patches.sh         # zmiany w drzewie Chromium → patches/<obszar>.patch
```

Każda zmiana w plikach Chromium musi należeć do obszaru z `patches/areas.txt`
(`export-patches.sh --check` w CI). Nazwa „Chromium” w tekstach interfejsu jest podmieniana
skryptem przy nakładaniu, nie łatką — pliki tłumaczeń zmieniają się w każdym wydaniu.

## Testy

```bash
out/linux-x64-testing/nexus_unittests          # kod //nexus i zachowanie łatek
python3 scripts/rebrand_strings_test.py
python3 scripts/generate-strings.py ../chromium/src --check
```

Testy UI (`browser_tests`, `interactive_ui_tests`) kodu Nexus: filtr `--gtest_filter='Nexus*'`.

Test dymny zbudowanej przeglądarki (strona wersji, User-Agent, brak ruchu do Google przy starcie
poza wyjątkami ADR-0010 — z logu sieciowego procesu przeglądarki):

```bash
pnpm -C webui install
pnpm -C webui smoke ../chromium/src/out/linux-x64-testing/chrome
```

## Adresy usług

Domyślnie produkcyjne (`build/config/nexus_services.gni`). Budowa na lokalny stos:

```gn
nexus_account_origin = "http://localhost:8080"
nexus_sync_url = "http://localhost:8081/chrome-sync"
```

W czasie działania nadpisują je `--gaia-config` i `--sync-url`.
