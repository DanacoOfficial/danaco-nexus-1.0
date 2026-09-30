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

Na `danaco-nexus` najpierw `. env.sh` z katalogu obszaru roboczego (Android SDK w
`/danaco/cache/android-sdk`, JDK 21). Expo zapisuje stan w `~/.expo`, a dom jest zamknięty do zapisu,
więc polecenia `expo` uruchamiaj z `HOME=/danaco/cache/konta/$USER`.

```bash
pnpm exec vitest run --project unit apps/mobile   # z katalogu monorepo
HOME=/danaco/cache/konta/$USER npx expo prebuild --platform android --no-install
(cd android && ./gradlew assembleRelease)        # JS wbudowany, bez serwera Metro
```

Emulator (AVD w `$ANDROID_AVD_HOME`; sesja bez grupy `kvm` uruchamia go przez `sg kvm`):

```bash
$ANDROID_HOME/cmdline-tools/latest/bin/avdmanager create avd -n nexus35 -k "system-images;android-35;google_apis;x86_64"
sg kvm -c "$ANDROID_HOME/emulator/emulator -avd nexus35 -no-window -no-audio -port 5584"
$ANDROID_HOME/platform-tools/adb -s emulator-5584 install -r android/app/build/outputs/apk/release/app-release.apk
```
