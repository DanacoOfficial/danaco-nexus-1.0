<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-mobile/scripts/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Skrypty aplikacji mobilnej

## Cel

Skrypty budowy: kopiowanie zasobów marki i budowa oczyszczacza HTML czytnika; uruchomienie scenariuszy Maestro na emulatorze ze stosem e2e.

## Kto korzysta

Polecenia `pnpm run brand`, `typecheck` i `prebuild:*` oraz kontrola wydań Nexus Mail; programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `sync-brand.mjs` | kopiuje zasoby aktywnego kierunku marki (ikony, ekran startowy, ikona powiadomień, grafiki sklepów) do `assets/brand/` i `fastlane/metadata/*/images/`; pliki są generowane i nie wchodzą do gita | zespół (git) | tak |
| `build-sanitizer.mjs` | buduje oczyszczacz HTML czytnika do `src/reader/sanitizer-script.generated.ts` (plik nie wchodzi do gita) | zespół (git) | tak |
| `sanitizer-entry.mjs` | punkt wejścia pakietu oczyszczacza (kod `@nexus-mail/domain` uruchamiany w ukrytym WebView) | zespół (git) | tak |
| `maestro-stack.sh` | `maestro test` na emulatorze ze stosem `tests/e2e/stack.sh`: konto z `.run/e2e/native.env`, `adb reverse` portów 13002, 13200, 12080 i 13003, proxy `socat` na `127.0.0.1:5037`, tryb samolotowy odcinający porty stosu w `iptables` urządzenia (opis w `../.maestro/README.md`) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium. Zbędny skrypt usuwa się poleceniem `git rm` razem z wpisem w wykazie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
