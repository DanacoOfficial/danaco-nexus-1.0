# Runnery CI dla budowy Chromium

Joby `build` w `nexus-one-browser/.github/workflows/ci.yml` wymagają runnerów self-hosted: budowa
Chromium potrzebuje ~100 GB drzewa źródeł, ciepłej pamięci podręcznej i wielu rdzeni, czego runnery
GitHub nie zapewniają.

## Etykiety
| Etykiety | System | Warianty |
|---|---|---|
| `self-hosted, linux, x64, chromium` | Ubuntu 24.04 x64 | `linux-x64`, `linux-x64-testing`, `linux-arm64` (kompilacja skrośna) |
| `self-hosted, windows, x64, chromium` | Windows Server 2025, Visual Studio 2022 + Windows SDK | `win-x64`, `win-arm64` |
| `self-hosted, macos, chromium` | macOS 15 (Apple Silicon), Xcode | `mac-x64`, `mac-arm64` |

## Wymagania maszyny
- ≥ 32 rdzenie, ≥ 64 GB RAM, ≥ 500 GB SSD (drzewo, `out/`, pamięć podręczna).
- Zmienna repozytorium `CHROMIUM_SRC_PARENT` — katalog z checkoutem (`<katalog>/src`), stały między
  przebiegami, żeby `scripts/sync.sh` pobierał tylko różnice.
- Linux: pakiety z `chromium/src/build/install-build-deps.sh`, `xvfb`, `dpkg-dev`; Node 24 i pnpm
  (WebUI, pomiary wydajności).
- Użytkownik runnera bez uprawnień administratora; runner uruchamiany jako usługa systemowa.

## Pierwsze uruchomienie
1. Zainstalować runnera GitHub Actions z etykietami z tabeli.
2. Ustawić `CHROMIUM_SRC_PARENT` i wykonać raz ręcznie `nexus-one-browser/scripts/sync.sh`
   (pierwsze pobranie trwa kilka godzin).
3. Uruchomić workflow `ci` na gałęzi `main` i sprawdzić artefakt `nexus-one-linux-x64`
   (pakiety `.deb`/`.tar.xz`, `performance.json`).

## Sekrety podpisu
Podpis Windows (Authenticode) i macOS (Developer ID, notaryzacja) — BLOCKERS B-05; do czasu ich
otrzymania joby Windows/macOS budują binarki bez podpisu.
