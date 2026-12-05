<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-desktop/test/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Testy aplikacji Windows

## Cel

Testy jednostkowe aplikacji Electron.

## Kto korzysta

Zespół Nexusa (programiści i agenci) oraz kontrola wydań `tools/nexus/release-checks`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `updates.test.js` | test automatycznej aktualizacji i sprawdzenia wersji minimalnej | zespół (git) | tak |
| `config.test.js` | test ustawień | zespół (git) | tak |
| `latest-yml.test.js` | test generatora `latest.yml` kanału aktualizacji | zespół (git) | tak |
| `paths.test.js` | test ścieżek agenta | zespół (git) | tak |
| `downloaded.test.js` | test pobranych plików | zespół (git) | tak |
| `signature-hook.test.js` | test haka podpisu Authenticode | zespół (git) | tak |
| `powershell-policy.test.js` | test zasad PowerShell | zespół (git) | tak |
| `tools.test.js` | test narzędzi agenta | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Wyniki uruchomień (pamięci podręczne, raporty, zrzuty) nie trafiają do repozytorium.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
