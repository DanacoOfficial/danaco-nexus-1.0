# Nexus One na Androida — plan (ADR-0040: „rdzeń + usługi”, Google Play + własny APK)

## Etap A — rdzeń (budowa z serwera)
1. `target_os = ["linux", "win", "android"]` w `chromium/.gclient`, `gclient sync` (SDK/NDK Androida,
   ok. 40 GB), `build/args/android-arm64.gn` (`target_os = "android"`, `target_cpu = "arm64"`,
   `is_official_build`, bez kluczy Google — jak `common.gni`).
2. Cel `chrome_public_apk` / `trichrome` z nakładką: nazwa „Nexus One”, identyfikator pakietu
   `pl.danaco.nexusone`, ikony z pakietu marki (Satelita · Laguna, warianty adaptacyjne),
   wyszukiwarka domyślna i ustawienia bez usług Google jak na desktopie, ochrona z otwartych list
   (`ThreatList` jest niezależny od platformy).
3. Kod Nexus zależny od Views/WebUI paska bocznego (`//nexus/browser/ui`) wyłączony na Androidzie
   w GN (`if (!is_android)`); wspólne części (`//nexus/browser` bez `ui/`, `//nexus/services`)
   budują się na obu.

## Etap B — usługi Nexusa
- Logowanie: klient `nexus-one-android`, powrót `<wystawca>/oauth/nexus-one/android` (kontrakt
  Nexusa), PKCE jak na desktopie (`nexus_oidc` jest wspólny), Custom Tab zamiast karty.
- Sync: wymiana tokenu w Nexus One Account i konto Chromium jak na desktopie (ADR-0046).
- Asystent i Cloud: ekrany Androida (Java/Kotlin) nad tym samym API Nexusa (rozmowy z kontekstem
  strony, incognito, pliki, udostępnianie) — Android nie ma panelu bocznego ani WebUI paska.
- Nowa karta: strona Nexus jako NTP (WebView WebUI działa na Androidzie dla `chrome://` stron
  z listy dozwolonych) albo natywna.

## Etap C — dystrybucja
- Podpis APK/AAB kluczem wydania (generowany na danaco-nexus, jak CUP/OpenPGP), Play App Signing.
- Własny APK do pobrania z serwera aktualizacji (`/repo/android/`), aktualizacje przez Play.

Kolejność po wyborze przeglądarki przez właściciela (budowy równoległe nexus-one1/nexus-one2);
etap A można zacząć wcześniej, bo nie zmienia wersji desktopowej.
