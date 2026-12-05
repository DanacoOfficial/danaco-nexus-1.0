<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-android/scripts/apk-release.md -->
<!-- Responsibility:   Documents apk-release.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Budowa APK

## Cel

Budowa pakietu Android i porównanie odcisku certyfikatu podpisu z wartością zapisaną w repozytorium.

## Kto korzysta

Administrator przy wydaniu aplikacji Android.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `build-apk.sh` | Odtwarzalna budowa podpisanej aplikacji Android Nexusa (APK wydania) | zespół (git) | tak |
| `append-assetlinks.sh` | Dopisuje odciski certyfikatów podpisu (klucz wydania APK, Play App Signing) pakietu do `assetlinks.json` etapu production; waliduje wejście, nie zgaduje wartości | zespół (git) | tak |
| `fingerprint-certificate.txt` | publiczny odcisk SHA-256 certyfikatu podpisu aplikacji Android | zespół (git) | tak |
| `compare-fingerprint.sh` | Czy klucz w magazynie podpisu APK to ten, którym podpisano opublikowaną aplikację | zespół (git) | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
