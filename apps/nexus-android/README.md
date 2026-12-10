<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-android/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Aplikacja Android Nexusa

## Cel

Aplikacja Android Danaco Nexus zbudowana w Capacitor: projekt Gradle, strona startowa wbudowana w APK i skrypty pomocnicze.

## Kto korzysta

Zespół Nexusa (programiści i agenci) oraz kontrola wydań `tools/nexus/release-checks`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `android/` | projekt Gradle aplikacji Android (generuje Capacitor, poprawki ręczne) | zespół (git) | tak |
| `scripts/` | skrypty pomocnicze aplikacji Android | zespół (git) | tak |
| `www/` | strona wbudowana w APK: start i ekran błędu połączenia (serwowana z aplikacji, bez README) | zespół (git) | tak |
| `capacitor.config.json` | ustawienia Capacitor: identyfikator `pl.danaco.nexus`, adres serwera | zespół (git) | tak |
| `package-lock.json` | zamrożone wersje zależności npm (generuje npm) | zespół (git) | tak |
| `osv-scanner.toml` | wyjątki skanera podatności zależności, każdy z terminem i powodem | zespół (git) | tak |
| `package.json` | manifest pakietu npm: zależności i skrypty | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
