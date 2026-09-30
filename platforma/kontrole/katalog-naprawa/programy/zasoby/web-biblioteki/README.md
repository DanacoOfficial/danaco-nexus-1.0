# web-biblioteki - polka bibliotek do stron i aplikacji

Stan: 2026-09-24. 1044 bezposrednich zaleznosci npm (1035 roznych pakietow) w 7 projektach pnpm.
Pliki pakietow leza we wspolnym magazynie pnpm `/danaco/programy/zasoby/pnpm/store/v11`, wiec nowe projekty dostaja te wersje
bez pobierania; pliki w `node_modules` polki to twarde dowiazania do magazynu (poza plikami polecen bin).

| Projekt | Zawartosc | Pakietow |
|---|---|---|
| react/ | React 19, Next.js, React Router, TanStack, shadcn/Radix, Base UI, Mantine, MUI, Chakra, Ant Design, HeroUI, wykresy, tabele, edytory, ikony | 228 |
| vue/ | Vue 3, Nuxt 4, Pinia, PrimeVue, Vuetify, Element Plus, Naive UI, Nuxt UI, Reka UI, VueUse | 75 |
| svelte/ | Svelte 5, SvelteKit, Bits UI, Skeleton, shadcn-svelte, Superforms, Threlte | 37 |
| solid/ | SolidJS, SolidStart, Kobalte, Ark UI, TanStack | 17 |
| angular/ | Angular 22, Angular Material i CDK, PrimeNG, NG-ZORRO, NgRx, Analog | 19 |
| mobilne/ | Expo 57 (wersje z SDK), React Native, NativeWind, Tamagui, Tauri 2, Capacitor 8, Ionic, Electron | 94 |
| inne/ | bez frameworka: Astro, Qwik, Lit, htmx, Tailwind 4, CSS, animacje, 3D, wykresy, mapy, backend, AI, testy, budowanie | 574 |

## Nowy projekt z pakietow polki

    mkdir -p ~/projekty/strona && cd ~/projekty/strona && pnpm init
    pnpm add next react react-dom --prefer-offline

albo przepisz potrzebne pozycje z `<projekt>/package.json` do wlasnego `package.json` i:

    pnpm install --prefer-offline   # metadane i pliki z pamieci podrecznej i magazynu, siec tylko dla brakow
    pnpm install --offline          # bez sieci, gdy wszystkie wersje sa w magazynie

Dokladne wersje: `manifest.json` albo `<projekt>/pnpm-lock.yaml`. Uruchamiacz `/danaco/programy/bin/pnpm` wskazuje wspolny
magazyn. pnpm 12 czyta ustawienia (autoInstallPeers, minimumReleaseAge, allowBuilds) z `pnpm-workspace.yaml`, nie z `.npmrc`,
i domyslnie pomija wersje mlodsze niz 1 dzien; polka ma ten prog wylaczony (wersje sprawdzone recznie).

## Dokumentacja

    manifest.json                     # nazwa, wersja, licencja, kategoria, opis, strona, sciezka
    <projekt>/node_modules/<pakiet>/  # README, CHANGELOG, typy .d.ts, przyklady
    jq -r '.pozycje[] | select(.kategoria=="wykresy") | "\(.nazwa) \(.wersja) - \(.opis)"' manifest.json

## Uwagi

- Instalacja z `--ignore-scripts`. Binarki z optionalDependencies dzialaja (esbuild, SWC, sharp, Lightning CSS,
  Tailwind oxide, Rolldown, Biome, Tauri CLI). Pakiety, ktore przy instalacji pobieraja lub buduja kod natywny
  (better-sqlite3, prisma, electron, canvas): w projekcie dopisz je do `allowBuilds` w `pnpm-workspace.yaml` albo uruchom
  `pnpm approve-builds`, potem `pnpm rebuild <pakiet>`.
- Electron: `export ELECTRON_OVERRIDE_DIST_PATH=/danaco/programy/web/electron/program/aktualna` - pakiet electron uzyje gotowej binarki.
- Expo: wersje w `mobilne/` pochodza z `bundledNativeModules.json` Expo SDK 57; EAS: `pnpm dlx eas-cli` albo `npx eas`.
- TypeScript: projekty maja 6.0 (API wymagane przez typescript-eslint, Angular, svelte-check, vue-tsc); globalny `tsc` to natywny 7.0.
- Nie edytuj plikow w `<projekt>/node_modules` polki i nie uzywaj tam `pnpm patch`: to twarde dowiazania do wspolnego
  magazynu, wiec zmiana trafilaby do kazdego przyszlego projektu. Do prob zainstaluj pakiet we wlasnym projekcie.
- Zmiana polki: skryptu instalacji z 24.09.2026 (`14b-biblioteki-programy.sh` z lista `14b-lista.txt`) nie ma juz
  na serwerze - zmiane polki zleca sie administratorowi. Skrypt instalowal kopiami (pliki magazynu naleza glownie do
  roota, a pnpm robi chmod na plikach bin) i zamienial kopie na twarde dowiazania do magazynu; samo `pnpm install`
  w polce zostawiloby pelne kopie.
- Licencje: pole `licencja` w manifest.json; `uwagi_licencyjne` i `licencje_spoza_permisywnych` wymieniaja GPL, LGPL, MPL,
  AGPL i licencje wlasne.

## Programy (w /danaco/programy/bin)

bun, bunx, deno, biome, flutter, dart, godot, drawio, electron, tauri.
