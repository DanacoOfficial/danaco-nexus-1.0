# Środowisko wykonawcze — Faza 0

Data weryfikacji: 2026-09-29. Host: `danaco-nexus`.

## Sprzęt i system

| Parametr | Wartość | Wymaganie budowy Chromium | Ocena |
|---|---|---|---|
| CPU | AMD Ryzen 9 9950X, 16 rdzeni / 32 wątki (`nproc` = 32) | min. 16 rdzeni | spełnione |
| RAM | 125 GiB (+15 GiB swap) | 64 GB zalecane | spełnione |
| Dysk `/danaco` | 1,7 TB RAID (2× Samsung PM9A3 NVMe), 797 GB wolne | 250 GB SSD | spełnione |
| System | Ubuntu 26.04.1 LTS, jądro 7.0.0-34, glibc 2.43 | Linux x86_64 | spełnione |

Uwaga operacyjna: na tym samym hoście w tym samym czasie działa niezależna sesja budująca drzewo Chromium
w `/danaco/nexus-one1` (ten sam dysk i procesor). Kompilacja Nexus One uruchamiana jest z `nice`/`ionice`,
a czasy kompilacji w raportach nie są porównywane między sesjami.

## Narzędzia

| Narzędzie | Wersja | Uwagi |
|---|---|---|
| git | 2.53.0 | |
| python3 | 3.13.15 | |
| node | 26.8.2 | |
| pnpm | 12.4.2 | |
| npm | 11.19.1 | |
| go | 1.26.0 | |
| clang (systemowy) | 21.1.8 | Chromium używa własnego clang z `third_party/llvm-build` |
| ninja | 1.13.2 | Chromium używa siso/ninja z `third_party` |
| gn | brak w PATH | dostarczany przez `buildtools/linux64/gn` po `gclient runhooks` |
| depot_tools | klon HEAD, `./tools/depot_tools` | `DEPOT_TOOLS_UPDATE=0`, cache w `/danaco/cache/konta/admin/xdg/nexus-one` |
| actionlint | 1.7.12 | bramka F12 |
| trivy | 0.74.0 | skan kontenerów i systemu plików |
| gitleaks | 8.30.1 | |
| osv-scanner | 2.6.0 | |
| semgrep, codeql, zap | `/danaco/programy/bin` | SAST / DAST |
| PostgreSQL | 18.6 (`postgres`, `pg_ctl`) | stos natywny testów integracyjnych |
| Valkey | 9.1.2 | zgodny z protokołem Redis |
| Chrome for Testing | 153.0.8010.36 | przeglądarka referencyjna testów WebUI/portali |
| llama-server | 0.5.0-dev | serwer modeli z API zgodnym z OpenAI |
| Inkscape 1.4.3, rsvg-convert 2.61.3, ImageMagick 7.1.2 | | generowanie assetów z SVG |
| docker / podman | **brak** | patrz `BLOCKERS.md` (B-01) |
| act | brak | kroki workflowów uruchamiane lokalnie skryptem równoważnym (F12) |
| Ollama | brak | patrz `BLOCKERS.md`; binarium użytkownika lub llama-server |
| Microsoft Edge | brak | porównanie wydajności w F11 — `BLOCKERS.md` |
| ClamAV | brak | patrz `BLOCKERS.md` |

## Chromium

| Pole | Wartość |
|---|---|
| Kanał | Stable (Linux) |
| Wersja | 154.0.8037.57 |
| Commit | `73c14f6228d7cd537c855007e8f88678969cc0eb` |
| Pozycja gałęzi main | 1689415 |
| Źródło | `https://chromiumdash.appspot.com/fetch_releases?channel=Stable&platform=Linux` |

Wersja przypięta w `nexus-one-browser/CHROMIUM_VERSION`, commit w `nexus-one-browser/CHROMIUM_REVISION`
(tag może zostać przesunięty, skrót commitu nie; `scripts/sync.sh` porównuje oba po pobraniu).

Drzewo: `/danaco/nexus-one2/chromium/src` (poza repozytoriami, w `.gitignore`), pobierane bez historii.
Szacowane zajęcie: ok. 60 GB źródeł + 80–120 GB katalogu `out/` dla wariantu oficjalnego.

## Wniosek

Host spełnia wymagania budowy Chromium dla Linux x64. Brakuje środowiska kontenerowego (docker),
które wymaga instalacji systemowej — decyzja właściciela serwera (`BLOCKERS.md`, B-01). Do czasu instalacji
testy integracyjne korzystają z natywnych binariów PostgreSQL, Valkey i MinIO uruchamianych przez
`nexus-infra/scripts/native-stack.sh`.
