# Plan fazy F11 — Aplikacje desktopowa i mobilna

Źródło wymagań: `docs/zlecenie.md` (F11). Monorepo ma dziś `apps/web` i `apps/account-center`;
`apps/desktop` (Tauri 2) i `apps/mobile` (Expo) jeszcze nie istnieją.

## Założenia z wcześniejszych faz

- Logika poczty, kalendarza, kontaktów, notatek i synchronizacji jest w pakietach wspólnych
  (`@nexus-mail/jmap-client`, `@nexus-mail/domain`, `@nexus-mail/sync`) i nie zależy od przeglądarki
  poza magazynem repliki (`IndexedDbStore`; na mobile — SQLite przez ten sam interfejs `Store`).
- Uwierzytelnianie: aplikacje natywne to klienci publiczni OIDC (PKCE, przekierowanie
  `nexus-mail://callback`), token w bezpiecznym magazynie systemu; bez BFF (ADR-0021 dotyczy webu).
- ADR-0023: konta innych dostawców (IMAP/SMTP) obsługują tylko aplikacje natywne — moduł IMAP/SMTP
  po stronie Rust (Tauri) / natywnej (mobile), poświadczenia w Keychain / Credential Manager /
  Android Keystore.

## Kolejność

1. `apps/desktop`: Tauri 2 z interfejsem webmaila (te same komponenty React, `@nexus-mail/design-system`),
   logowanie PKCE przez przeglądarkę systemową, replika w WebView (IndexedDB), powiadomienia systemowe
   z push JMAP (WebSocket `urn:ietf:params:jmap:websocket` zamiast Web Push).
2. `apps/mobile`: Expo (React Native), komponenty RN design systemu (zaległe z F3), `Store` na SQLite,
   powiadomienia APNs/FCM przez `PushSubscription` z bramą powiadomień Nexus.
3. Konta IMAP/SMTP w aplikacjach natywnych (ADR-0023).
4. Testy: jednostkowe jak w webie; E2E desktopu przez WebDriver Tauri na stosie E2E; mobile — Maestro
   na emulatorze Androida (KVM dostępne na hoście, `admin` w grupie `kvm`).

## Weryfikacja przed kodem

- Dostępność łańcuchów narzędzi na hoście: Rust + `tauri-cli`, zależności WebKitGTK (`libwebkit2gtk-4.1`),
  Android SDK i emulator dla Expo — instalacja w `/danaco/cache` (dom zamknięty do zapisu).

Sprawdzone 2026-09-30: Rust (`cargo`, `rustc` z `/danaco/programy/kod/rust`) i pakiety WebKitGTK są
zainstalowane — desktop Tauri 2 można budować na hoście. Android SDK nie ma w `/danaco/cache`;
przed pracą nad `apps/mobile` trzeba go zainstalować (tam, nie w domu) albo budować przez EAS.

Android SDK (stan 2026-10-03): wspólne SDK serwera `/danaco/programy/kod/android/sdk`, tylko do
odczytu — `env.sh` ustawia `ANDROID_HOME`/`ANDROID_SDK_ROOT` na nie, a zapisy idą poza SDK
(`GRADLE_USER_HOME` i `ANDROID_USER_HOME` w pamięci konta, wyniki budowy w projekcie). Gradle nie
doinstaluje brakującego składnika, dlatego `env.sh` przypina NDK do wersji z SDK
(`ORG_GRADLE_PROJECT_ndkVersion=28.2.13676358` zamiast domyślnego 27.1 z React Native 0.86), a CMake
3.22.1 doinstalował do SDK administrator. Dawne SDK w `/danaco/cache/android-sdk` zostało usunięte.
Budowa `./gradlew assembleDebug` przeszła 2026-10-03 (APK z czterema ABI). Testy na urządzeniu —
strefa środowisk `android` (`android-emulator`), bez własnych AVD.

## Stan aplikacji mobilnej (2026-09-30)

`apps/mobile` (Expo 57, React Native 0.86): logowanie PKCE (`nexus-mobile`, przekierowanie
`pl.danaco-core.nexus-mail:/callback`), tokeny w `expo-secure-store` z odświeżaniem, skrzynka odbiorcza,
czytnik tekstowy (bez treści zdalnych) z oznaczaniem jako przeczytane, wysyłka wiadomości tekstowej.
Logika w `src/*.ts` z testami vitest (100% linii i gałęzi); `App.tsx` to cienka warstwa widoku.
APK buduje `expo prebuild` + Gradle; emulator `nexus35` (Android 35, x86_64, KVM przez `sg kvm`).

Otwarte: powiadomienia push na telefonie wymagają bramy FCM/APNs po stronie serwera (JMAP
`PushSubscription` → brama → FCM); komponenty RN design systemu; E2E Maestro na emulatorze.

## Powiadomienia desktopu

Bez osobnego klienta WebSocket w Rust: okno ładuje webmail, który ma już strumień push JMAP. Zmiana
typu `Email` przy ukrytym oknie → `tauri-plugin-notification`; uprawnienie ma tylko adres webmaila
(`capabilities/remote-webmail.json`).
