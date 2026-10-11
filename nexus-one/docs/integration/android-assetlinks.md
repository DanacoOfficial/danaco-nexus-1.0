# Android App Links Nexus One: `assetlinks.json` dla Nexusa

Dokument dla zespołu repozytorium Nexusa (wystawca `danaco-nexus.pl`, Nexus Home). To repozytorium nie edytuje tego pliku.

## Po co
Powrót logowania aplikacji Android to `https://danaco-nexus.pl/oauth/nexus-one/android?code=…&state=…` (klient `nexus-one-android`,
kontrakt Nexusa). Przeglądarka przechwytuje ten adres sama, gdy logowanie otworzyła w swoim Custom Tab. Android przekazuje link
aplikacji (zamiast otwierać go gdzie indziej) tylko wtedy, gdy domena potwierdzi aplikację plikiem Digital Asset Links; wtedy
`NexusSignInCallbackActivity` (filtr `autoVerify` na hoście `danaco-nexus.pl` i ścieżce `/oauth/nexus-one/android`) oddaje link
przeglądarce.

## Plik
`https://danaco-nexus.pl/.well-known/assetlinks.json`, `Content-Type: application/json`, bez przekierowań, dostępny bez logowania:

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

Odciski dostarcza właściciel po założeniu konta Google Play i wygenerowaniu kluczy (`docs/android-plan.md`, etap C). Plik jest
publiczny; zawiera tylko odciski certyfikatów, nie klucze.

## Uwagi
- Jeśli plik już istnieje dla innej aplikacji Nexusa (np. aplikacji Nexus na telefon), dopisać drugi obiekt, nie zastępować.
- Etap przedsionka (`test.danaco-nexus.pl`) nie jest w filtrze aplikacji; próby na przedsionku opierają się na przechwycie przeglądarki.
- Sprawdzenie po wdrożeniu: `adb shell pm get-app-links pl.danaco.nexusone` powinno pokazać `danaco-nexus.pl: verified`.
