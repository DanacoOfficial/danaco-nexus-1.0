<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-web/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Warstwa kliencka Nexusa (`frontend/`)

## Cel

Aplikacja WWW Nexusa i strona produktu (React, Vite) z prerenderem stron publicznych.

## Kto korzysta

Zespół Nexusa (programiści i agenci) oraz kontrola wydań `tools/nexus/release-checks`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `public/` | pliki statyczne kopiowane bez zmian do budowy (serwowane, bez README) | zespół (git) | tak |
| `scripts/` | skrypty budowy: prerender, wzorzec strony, zasoby | zespół (git) | tak |
| `src/` | kod aplikacji i strony produktu | zespół (git) | tak |
| `index.html` | szablon strony aplikacji | zespół (git) | tak |
| `osv-scanner.toml` | wyjątki skanera podatności zależności | zespół (git) | tak |
| `package-lock.json` | zamrożone wersje zależności npm (generuje npm) | zespół (git) | tak |
| `package.json` | manifest pakietu npm: zależności i skrypty | zespół (git) | tak |
| `tsconfig.json` | ustawienia kompilatora TypeScript | zespół (git) | tak |
| `vite.config.ts` | ustawienia budowy Vite | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
