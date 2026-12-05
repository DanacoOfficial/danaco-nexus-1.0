<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-extension/e2e/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Test E2E rozszerzenia

## Cel

Test end-to-end panelu rozszerzenia z atrapą panelu i stroną testową.

## Kto korzysta

Zespół Nexusa (programiści i agenci) oraz kontrola wydań `tools/nexus/release-checks`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `mock-panel.html` | atrapa panelu Nexusa do testu | zespół (git) | tak |
| `key_test.py` | Klucz urządzenia dla testowej bazy SQLite (testy e2e rozszerzenia) | zespół (git) | tak |
| `panel.e2e.mjs` | Test end-to-end rozszerzenia w Chromium (Playwright, rozpakowane rozszerzenie) | zespół (git) | tak |
| `page-reviews.html` | strona testowa z opiniami | zespół (git) | tak |
| `uruchom.sh` | Testy e2e rozszerzenia na serwerze: budowa, serwer testowy Nexusa (SQLite, 127.0.0.1), | zespół (git) | tak |

## Sprzątanie

Test usuwa się razem z kodem, który sprawdza. Wyniki uruchomień (pamięci podręczne, raporty, zrzuty) nie trafiają do repozytorium.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
