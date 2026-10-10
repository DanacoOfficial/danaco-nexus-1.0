# Nexus Mail — aplikacja mobilna

Expo (React Native). Aplikacja jest publicznym klientem OIDC Nexus Home `nexus-mail-mobile`: logowanie
kontem Nexus przez przeglądarkę systemową z PKCE i przekierowaniem na schemat `pl.danaco-core.nexus-mail`
(RFC 8252; adres musi być wpisany w `NEXUS_HOME_OIDC_ADRESY_KLIENTOW` etapu Home), tokeny Home w magazynie
systemu (Keychain / Android Keystore przez `expo-secure-store`), wylogowanie unieważnia token odświeżania
w Home. Poczta przez JMAP (`@nexus-mail/jmap-client`) z tokenem serwera poczty, który aplikacja wymienia
za token Home w płaszczyźnie sterowania (`POST /v1/me/mail-token`, ADR-0031) i trzyma tylko w pamięci. Katalogi natywne (`android/`, `ios/`) generuje
`expo prebuild` i nie są w repozytorium.

## Konfiguracja

| Zmienna                            | Domyślnie                                                             |
| ---------------------------------- | --------------------------------------------------------------------- |
| `EXPO_PUBLIC_NEXUS_URL`            | `https://mail.nexus.danaco-core.pl` (sesja JMAP: `/.well-known/jmap`) |
| `EXPO_PUBLIC_NEXUS_ISSUER`         | `https://danaco-nexus.pl` (Nexus Home)                                |
| `EXPO_PUBLIC_NEXUS_MAIL_TOKEN_URL` | `${EXPO_PUBLIC_NEXUS_URL}/v1/me/mail-token`                           |

Konto bez skrzynki dostaje komunikat, żeby założyć skrzynkę w Nexus Mail w przeglądarce.

Poza HTTPS dopuszczony jest tylko loopback stosu deweloperskiego (`127.0.0.1`, w emulatorze `10.0.2.2`).

## Polecenia

Na `danaco-nexus` najpierw `. env.sh` z katalogu obszaru roboczego: wspólne Android SDK serwera
`/danaco-nexus/danaco-programs/kod/android/sdk` (tylko do odczytu; NDK 28.2.13676358 przypięty zmienną
`ORG_GRADLE_PROJECT_ndkVersion`, CMake 3.22.1), JDK 21, Gradle w pamięci konta. Brakującego składnika
Gradle nie doinstaluje (`The SDK directory is not writable`) — instaluje go administrator. Expo zapisuje
stan w `~/.expo`, a dom jest zamknięty do zapisu, więc polecenia `expo` uruchamiaj z
`HOME=/danaco-nexus/danaco-cache/konta/$USER`.

```bash
pnpm exec vitest run --project unit apps/mobile   # z katalogu monorepo
HOME=/danaco-nexus/danaco-cache/konta/$USER npx expo prebuild --platform android --no-install
(cd android && ./gradlew assembleDebug)          # APK debug (JS z serwera Metro)
(cd android && ./gradlew assembleRelease)        # JS wbudowany, bez serwera Metro
```

Testy na urządzeniu — strefa środowisk `android` (Android 15, sesja jednorazowa, `adb root` w sesji);
własnych AVD na serwerze się nie zakłada:

```bash
android-emulator start
android-emulator przeslij android/app/build/outputs/apk/release
android-emulator instaluj app-release.apk
android-emulator uruchom pl.danacocore.nexusmail
android-emulator stop
```
