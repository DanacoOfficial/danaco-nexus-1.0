<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus-one/integration/android-assetlinks.md -->
<!-- Responsibility:   Documents android-assetlinks.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Nexus One — Android App Links: plik assetlinks.json dla Nexusa

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-10-12 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Android App Links: plik assetlinks.json dla Nexusa |
| **Klasa dokumentu** | Specyfikacja docelowa |
| **Odbiorcy** | zespół Nexusa i Nexus Home · właściciel produktu |
| **Przeznaczenie** | Opisuje plik Digital Asset Links, który domena wystawcy musi publikować, żeby powrót logowania aplikacji Android trafiał do aplikacji Nexus One. |
| **Zakres** | cel pliku, adres, zawartość, uwagi, sprawdzenie po wdrożeniu |
| **Poza zakresem** | budowa i dystrybucja aplikacji Android — Android — plan; edycja pliku w repozytorium Nexus Home — wykonuje ją zespół tego repozytorium |
| **Dokument nadrzędny** | [Integracje Nexus One z innymi aplikacjami](README.md) |
| **Dokumenty powiązane** | Android — plan · [Usługi Danaco Nexus dla Nexus One](nexus-staging.md) · Blokady |
| **Źródła normatywne** | `apps/nexus-one-browser/browser/android/` (`NexusSignInCallbackActivity`) · `apps/nexus-one-browser/patches/200-android-account.patch` · kontrakt Nexusa (`docs/architecture/nexus/integrations/nexus-one.md`) |
| **Zasada nadrzędna** | Plik zawiera wyłącznie odciski certyfikatów podpisu aplikacji, nigdy klucze, i jest publiczny. |

---

## Spis treści

1. [Cel pliku](#1-cel-pliku)
2. [Plik](#2-plik)
3. [Uwagi i sprawdzenie](#3-uwagi-i-sprawdzenie)

---

## 1. Cel pliku

Powrót logowania aplikacji Android to `https://danaco-nexus.pl/oauth/nexus-one/android?code=…&state=…` (klient `nexus-one-android`, kontrakt Nexusa).
Przeglądarka przechwytuje ten adres sama, gdy logowanie otworzyła we własnym Custom Tab. Android przekazuje link aplikacji (zamiast otwierać go
gdzie indziej) tylko wtedy, gdy domena potwierdzi aplikację plikiem Digital Asset Links; wtedy `NexusSignInCallbackActivity` (filtr `autoVerify`
na serwerze produkcyjnym.pl` i ścieżce `/oauth/nexus-one/android`) oddaje link przeglądarce.

---

## 2. Plik

Adres: `https://danaco-nexus.pl/.well-known/assetlinks.json`; nagłówek `Content-Type: application/json`; bez przekierowań; dostępny bez logowania.

```json
[
  {
    "relation": ["delegate_permission/common.handle_all_urls"],
    "target": {
      "namespace": "android_app",
      "package_name": "pl.danaco.nexusone",
      "sha256_cert_fingerprints": [
        "<SHA-256 certyfikatu podpisu aplikacji z Google Play (Play Console › Integralność aplikacji)>",
        "<SHA-256 klucza wydania APK: keytool -list -v -keystore android-apk.p12 -alias nexusone>"
      ]
    }
  }
]
```

Odciski dostarcza właściciel po założeniu konta Google Play i wygenerowaniu kluczy (Android — plan, etap dystrybucji).
Plik jest publiczny; zawiera tylko odciski certyfikatów.

---

## 3. Uwagi i sprawdzenie

| Temat | Zasada |
|---|---|
| Istniejący plik | jeśli plik już istnieje dla innej aplikacji Nexusa (aplikacji Nexus na telefon), dopisać drugi obiekt, a nie zastępować |
| Staging | etap stagingu (`test.danaco-nexus.pl`) nie jest w filtrze aplikacji; próby na stagingu opierają się na przechwycie przeglądarki |
| Sprawdzenie po wdrożeniu | `adb shell pm get-app-links pl.danaco.nexusone` powinno pokazać `danaco-nexus.pl: verified` |

---

*Koniec dokumentu. Android App Links: plik assetlinks.json dla Nexusa — Specyfikacja docelowa, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../../LICENSE). Kontakt: support@danaco-group.pl*

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
