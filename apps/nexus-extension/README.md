<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-extension/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Rozszerzenie przeglądarki Nexusa

## Cel

Rozszerzenie Chrome (Manifest V3) z panelem Nexusa na stronach WWW.

## Kto korzysta

Zespół Nexusa (programiści i agenci) oraz kontrola wydań `tools/nexus/release-checks`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `e2e/` | test end-to-end panelu w przeglądarce | zespół (git) | tak |
| `src/` | kod rozszerzenia | zespół (git) | tak |
| `tests/` | testy jednostkowe Vitest | zespół (git) | tak |
| `build.mjs` | budowa rozszerzenia (esbuild) | zespół (git) | tak |
| `buduj.sh` | budowa i spakowanie rozszerzenia | zespół (git) | tak |
| `manifest.json` | manifest rozszerzenia (Manifest V3) | zespół (git) | tak |
| `package-lock.json` | zamrożone wersje zależności npm (generuje npm) | zespół (git) | tak |
| `package.json` | manifest pakietu npm: zależności i skrypty | zespół (git) | tak |
| `tsconfig.json` | ustawienia kompilatora TypeScript | zespół (git) | tak |
| `vitest.config.ts` | ustawienia testów Vitest | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
