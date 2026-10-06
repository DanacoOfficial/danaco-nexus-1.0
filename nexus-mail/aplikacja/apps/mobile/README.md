# Nexus Mail — aplikacja mobilna

Expo (React Native). Aplikacja jest publicznym klientem OIDC `nexus-mobile`: logowanie przez
przeglądarkę systemową z PKCE i przekierowaniem `pl.danaco-core.nexus-mail:/callback` (RFC 8252),
tokeny w magazynie systemu (Keychain / Android Keystore przez `expo-secure-store`), poczta przez
JMAP z tokenem Bearer (`@nexus-mail/jmap-client`). Katalogi natywne (`android/`, `ios/`) generuje
`expo prebuild` i nie są w repozytorium.

## Konfiguracja

| Zmienna                    | Domyślnie                                                             |
| -------------------------- | --------------------------------------------------------------------- |
| `EXPO_PUBLIC_NEXUS_URL`    | `https://mail.nexus.danaco-core.pl` (sesja JMAP: `/.well-known/jmap`) |
| `EXPO_PUBLIC_NEXUS_ISSUER` | `https://konto.nexus.danaco-core.pl`                                  |

Token poczty jest wydawany dla wskaźnika zasobu `urn:nexus:mail` (RFC 8707), jak w webmailu.

Poza HTTPS dopuszczony jest tylko loopback stosu deweloperskiego (`127.0.0.1`, w emulatorze `10.0.2.2`).

## Polecenia

Na `danaco-nexus` najpierw `. env.sh` z katalogu obszaru roboczego: wspólne Android SDK serwera
`/danaco/programy/kod/android/sdk` (tylko do odczytu; NDK 28.2.13676358 przypięty zmienną
`ORG_GRADLE_PROJECT_ndkVersion`, CMake 3.22.1), JDK 21, Gradle w pamięci konta. Brakującego składnika
Gradle nie doinstaluje (`The SDK directory is not writable`) — instaluje go administrator. Expo zapisuje
stan w `~/.expo`, a dom jest zamknięty do zapisu, więc polecenia `expo` uruchamiaj z
`HOME=/danaco/cache/konta/$USER`.

```bash
pnpm exec vitest run --project unit apps/mobile   # z katalogu monorepo
HOME=/danaco/cache/konta/$USER npx expo prebuild --platform android --no-install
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
