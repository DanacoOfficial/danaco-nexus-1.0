# Runnery CI dla budowy Chromium

> Stan 11.10.2026: workflow `przegladarka/.github/workflows/ci.yml` został usunięty 7.10 (commit `8aaa239`), a katalogu
> `infrastruktura/ci` nie ma. Poniższy opis to wymagania dla runnerów, gdy właściciel zdecyduje o modelu CI
> (runner GitHub self-hosted albo bramka na serwerze, jak `zbuduj.sh` dla usług; pytanie P-06 audytu). Obecnie
> Windows buduje się krzyżowo na hoście Linux (ADR-0039), a macOS nie ma maszyny budującej.

Budowa Chromium potrzebuje ~100 GB drzewa źródeł, ciepłej pamięci podręcznej i wielu rdzeni, czego runnery
GitHub nie zapewniają.

## Etykiety
| Etykiety | System | Warianty |
|---|---|---|
| `self-hosted, linux, x64, chromium` | Ubuntu 24.04 x64 | `linux-x64`, `linux-x64-testing`, `linux-arm64` (kompilacja skrośna) |
| `self-hosted, macos, chromium` | macOS 15 (Apple Silicon), Xcode | `mac-x64`, `mac-arm64` |

## Wymagania maszyny
- ≥ 32 rdzenie, ≥ 64 GB RAM, ≥ 500 GB SSD (drzewo, `out/`, pamięć podręczna).
- Zmienna `CHROMIUM_SRC_PARENT` — katalog z checkoutem (`<katalog>/src`), stały między przebiegami, żeby
  `scripts/sync.sh` pobierał tylko różnice.
- Linux: pakiety z `chromium/src/build/install-build-deps.sh`, `xvfb`, `dpkg-dev`; Node 24 i pnpm
  (WebUI, pomiary wydajności).
- Użytkownik runnera bez uprawnień administratora; runner uruchamiany jako usługa systemowa.

## Pierwsze uruchomienie
1. Zainstalować runnera z etykietami z tabeli.
2. Ustawić `CHROMIUM_SRC_PARENT` i wykonać raz ręcznie `przegladarka/scripts/sync.sh`
   (pierwsze pobranie trwa kilka godzin).
3. Odtworzyć workflow bramki przeglądarki: lint, `pnpm -C webui test`, `nexus_unittests`,
   `scripts/export-patches.sh --check`.

## Sekrety podpisu
Podpis Windows (Authenticode) wykonuje `przegladarka/scripts/sign-windows.sh` z certyfikatem w
`/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/`; podpis macOS (Developer ID, notaryzacja) wymaga konta Apple i
maszyny macOS (`BLOCKERS.md`, B-05 i B-09). Do czasu ich otrzymania binarki powstają bez podpisu.
