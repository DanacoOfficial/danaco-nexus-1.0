<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-android/android/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Projekt Gradle aplikacji Android

## Cel

Projekt Gradle, z którego powstaje APK i AAB Nexusa. Strukturę wyznacza Capacitor i Android Gradle Plugin.

## Kto korzysta

`apps/nexus-android/scripts/build-apk.sh` i zespół Nexusa.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `app/` | moduł aplikacji Android: manifest, zasoby, kod natywny | zespół (git) | tak |
| `gradle/` | Gradle Wrapper: wersja Gradle przypięta do projektu | zespół (git) | tak |
| `.gitignore` | pliki pomijane przez git | zespół (git) | tak |
| `build.gradle` | główny skrypt budowy Gradle projektu Android | zespół (git) | tak |
| `capacitor.settings.gradle` | moduły Capacitor dołączane do budowy (generuje Capacitor) | zespół (git) | tak |
| `gradle.properties` | ustawienia Gradle i JVM | zespół (git) | tak |
| `gradlew` | skrypt startowy Gradle Wrapper (Linux) | zespół (git) | tak |
| `gradlew.bat` | skrypt startowy Gradle Wrapper (Windows) | zespół (git) | tak |
| `settings.gradle` | lista modułów Gradle | zespół (git) | tak |
| `variables.gradle` | wersje SDK i bibliotek Android wspólne dla modułów | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
