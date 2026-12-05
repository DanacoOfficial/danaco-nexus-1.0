<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-desktop/scripts/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Skrypty aplikacji desktopowej

## Cel

Skrypty budowy: ikony pakietów z generatora marki i podpis kodu instalatorów Windows.

## Kto korzysta

Polecenia `pnpm run icons`, `build`, `check` i `build:e2e` oraz kontrola wydań Nexus Mail; programiści i agenci Nexus Mail.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `brand-assets.mjs`, `brand-assets.d.mts` | wskazanie wygenerowanych zasobów aktywnego kierunku marki (`@nexus-mail/brand`); generuje je, gdy brak, oraz typy modułu | zespół (git) | tak |
| `sync-icons.mjs` | kopiowanie ikon pakietów do `src-tauri/icons` (polecenie `pnpm run icons`) | zespół (git) | tak |
| `sign-windows.mjs` | podpis Authenticode instalatorów Windows (`signtool`); bez zmiennych `DANACO_NEXUS_1_MAIL_CODESIGN_PFX_FILE` i `DANACO_NEXUS_1_MAIL_CODESIGN_PASSWORD_FILE` zostawia plik niepodpisany i mówi o tym | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium. Zbędny skrypt usuwa się poleceniem `git rm` razem z wpisem w wykazie. Certyfikatów i haseł podpisu nie umieszcza się w repozytorium.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
