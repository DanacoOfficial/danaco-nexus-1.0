# Bramka wydań Nexus One (bez GitHub Actions)

Decyzja właściciela z 12.10.2026 (pozycja 47 rejestru, ADR-0074): Nexus One nie używa GitHub Actions ani innego CI w chmurze.
Wydania przechodzą przez lokalną bramkę skryptów wydań repozytorium głównego projektu (`repozytorium/wydania`,
konfiguracja `wydania/nexus-one.conf`, polecenie `zbuduj.sh nexus-one`). Workflowy usunięto 7.10.2026 (commit `8aaa239`);
w repozytorium nie ma katalogów `.github/workflows`, a Dependabot pilnuje tylko pakietów npm.

## Co sprawdza bramka
Kroki w `infrastruktura/deploy/wydania/aplikacja.sh` (`zbuduj_aplikacji`), bez pomijania kroku przy braku programu:
- `system-projektowy`: `pnpm install --frozen-lockfile` (WebUI przeglądarki linkuje Design System po ścieżce);
- `sync/`, `infrastruktura/update-server/`, `przegladarka/webui/`: `pnpm install --frozen-lockfile`, lint, typy, testy z progami pokrycia;
- skrypty wdrożenia: `shellcheck`, `shfmt`; składnia testu dymnego; `docker compose config` obu etapów;
- obrazy `nexus-account-api` i `nexus-update-server` oznaczone nazwą wydania.

Bramka nie buduje i nie testuje Chromium: `nexus_unittests`, `browser_tests`, `interactive_ui_tests`, kontrola łatek
(`przegladarka/scripts/export-patches.sh --check`, `update-chromium.py conflicts`) i pakowanie (`package.sh`,
`package-windows.sh`) wykonuje się na maszynach budujących (poniżej), a wynik trafia do `docs/validation/gates.md`.

## Maszyny budujące Chromium
Budowa Chromium potrzebuje ~100 GB drzewa źródeł, ciepłej pamięci podręcznej i wielu rdzeni.
| Maszyna | System | Warianty |
|---|---|---|
| host `danaco-nexus` | Linux x64 | `linux-x64`, `linux-x64-testing`, `linux-arm64` (kompilacja skrośna), `win-x64` i `win-arm64` (kompilacja skrośna, ADR-0039) |
| Mac z Apple Silicon (brak, B-09) | macOS 15, Xcode | `mac-x64`, `mac-arm64` |
| maszyna `windows` (KVM) | Windows 11 | próby instalatora i MSI (WiX 4 z podpisem, B-05) |

Wymagania maszyny Linux: ≥ 32 rdzenie, ≥ 64 GB RAM, ≥ 500 GB SSD; zmienna `CHROMIUM_SRC_PARENT` stała między przebiegami,
żeby `scripts/sync.sh` pobierał tylko różnice; pakiety z `install-build-deps.sh`, `xvfb`, `dpkg-dev`, Node 24 i pnpm.

## Sekrety podpisu
Podpis Windows (Authenticode) wykonuje `przegladarka/scripts/sign-windows.sh` z certyfikatem w
`/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/`; podpis macOS (Developer ID, notaryzacja) wymaga konta Apple i
maszyny macOS (`BLOCKERS.md`, B-05 i B-09). Do czasu ich otrzymania binarki powstają bez podpisu.
