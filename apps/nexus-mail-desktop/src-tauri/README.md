<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-desktop/src-tauri/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Powłoka aplikacji desktopowej (Tauri 2)

## Cel

Powłoka Rust, która uruchamia lokalny interfejs (`../src`, zbudowany do `../dist`) w oknie systemowym i daje mu to, czego strona sama nie zrobi: tokeny w pęku kluczy systemu, ikonę w zasobniku z licznikiem nieprzeczytanych, obsługę `mailto:`, plików `.eml` i `.ics`, okna wiadomości, zdalne obrazy bez ujawniania adresu czytającego, aktualizacje i jedną instancję programu.

## Kto korzysta

Programiści i agenci Nexus Mail oraz kontrola wydań Nexus Mail (pakiety `deb`, `appimage`, `msi`, `dmg`).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `Cargo.toml`, `Cargo.lock`, `build.rs` | pakiet Rust, zależności i krok budowy | zespół (git) | tak |
| `tauri.conf.json` | konfiguracja produkcyjna: okna, pakiety, aktualizacje (`createUpdaterArtifacts`), skojarzenia plików, schematy `mailto` i `pl.danaco-core.nexus-mail` | zespół (git) | tak |
| `tauri.dev.conf.json` | dodatek dla stosu deweloperskiego i testów end-to-end: włącza dodatkowo uprawnienia `interface-dev` | zespół (git) | tak |
| `capabilities/` | uprawnienia interfejsu: `interface.json` (wyłącznie adresy produkcyjne) i `interface-dev.json` (stos deweloperski) | zespół (git) | tak |
| `src/` | kod Rust; opis w [src/README.md](src/README.md) | zespół (git) | tak |
| `gen/schemas/` | schematy uprawnień wygenerowane przez Tauri | `tauri` | tak, zatwierdzane |
| `nexus-mail.desktop` | wpis programu w menu systemów Linux | zespół (git) | tak |
| `icons/` | ikony pakietów z generatora marki (`pnpm run icons`) | `sync-icons.mjs` | nie, nie wchodzą do gita |
| `target/` | wynik budowy Cargo i pakiety w `target/release/bundle/` | `cargo`, `tauri build` | nie, nie wchodzi do gita |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie. Katalogi `icons/` i `target/` odtwarza się budową; stare pakiety w `target/` zawierają poprzedni znak i przy kolejnej budowie trafiają do kosza.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
