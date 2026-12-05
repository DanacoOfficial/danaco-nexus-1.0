<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-desktop/src-tauri/src/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Kod powłoki Rust

## Cel

Moduły powłoki aplikacji desktopowej. Interfejs wywołuje je przez ściśle ograniczone polecenia: nie dostaje dowolnego wpisu pęku kluczy, ścieżki pliku wybranej przez siebie ani dowolnego adresu sieciowego.

## Kto korzysta

Programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `main.rs` | punkt wejścia programu | zespół (git) | tak |
| `lib.rs` | złożenie powłoki: wtyczki, polecenia, jedna instancja programu | zespół (git) | tak |
| `keyring_store.rs` | tokeny konta w pęku kluczy systemu (Secret Service, Keychain, Menedżer poświadczeń); istnieją tylko stałe nazwy wpisów | zespół (git) | tak |
| `incoming.rs` | to, co system przekazuje z zewnątrz: `mailto:`, adres powrotu logowania w przeglądarce, pliki `.eml` i `.ics` | zespół (git) | tak |
| `files.rs` | pliki, z którymi pracuje interfejs: załączniki do wysłania i do zapisu; odczyt tylko pliku wybranego przez osobę | zespół (git) | tak |
| `windows.rs` | okno główne i okna wiadomości z nasieniem otwarcia przechowywanym do czasu odbioru | zespół (git) | tak |
| `tray.rs` | ikona w zasobniku z licznikiem, menu „otwórz” i „napisz wiadomość”, liczniki na pasku zadań i w doku | zespół (git) | tak |
| `badge.rs` | rysowanie licznika nieprzeczytanych na ikonie | zespół (git) | tak |
| `remote_image.rs` | zdalne obrazy wiadomości pobierane po zgodzie osoby przez powłokę | zespół (git) | tak |
| `directory.rs` | wyszukiwanie kluczy OpenPGP w katalogach innych domen (WKD), tylko publiczne `https` (ADR-0098) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
