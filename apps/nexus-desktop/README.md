<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-desktop/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Aplikacja Windows Nexusa

## Cel

Aplikacja okienkowa Nexusa dla Windows (Electron) z agentem PowerShell.

## Kto korzysta

Zespół Nexusa (programiści i agenci) oraz kontrola wydań `tools/nexus/release-checks`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `assets/` | ikony i kroje pisma pakowane do aplikacji | zespół (git) | tak |
| `src/` | kod aplikacji: proces główny, okna, agent | zespół (git) | tak |
| `test/` | testy jednostkowe aplikacji | zespół (git) | tak |
| `.gitignore` | pliki pomijane przez git | zespół (git) | tak |
| `buduj.sh` | budowa instalatora i `latest.yml` kanału aktualizacji (nazwa wydawcy: `DANACO_NEXUS_1_SIGNATURE_PUBLISHER`) | zespół (git) | tak |
| `latest-yml.js` | `latest.yml` kanału aktualizacji z sumą SHA-512 podpisanego instalatora | zespół (git) | tak |
| `osv-scanner.toml` | wyjątki skanera podatności zależności | zespół (git) | tak |
| `package-lock.json` | zamrożone wersje zależności npm (generuje npm) | zespół (git) | tak |
| `package.json` | manifest pakietu npm: zależności i skrypty | zespół (git) | tak |
| `signature-hook.js` | hak electron-builder `win.signtoolOptions.sign`: podpis aplikacji, elevate.exe, deinstalatora i instalatora | zespół (git) | tak |
| `sign.sh` | podpis pliku PE osslsigncode (Authenticode) | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
