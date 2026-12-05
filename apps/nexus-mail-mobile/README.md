<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           apps/nexus-mail-mobile/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Nexus Mail — aplikacja mobilna

## Cel

Aplikacja Nexus Mail na telefony (Android, iOS): poczta, kalendarz, zadania, kontakty, notatki i asystent Nexus, z kopią lokalną w SQLite.

Expo (React Native, expo-router). Aplikacja jest publicznym klientem OIDC Nexus Home `nexus-mail-mobile`: logowanie
kontem Nexus przez przeglądarkę systemową z PKCE i przekierowaniem na schemat `pl.danaco-core.nexus-mail`
(RFC 8252; adres musi być wpisany w `DANACO_NEXUS_1_HOME_OIDC_ADDRESSES_CLIENTS` etapu Home), tokeny Home w magazynie
systemu (Keychain / Android Keystore przez `expo-secure-store`), wylogowanie unieważnia token odświeżania
w Home. Poczta przez JMAP (`@nexus-mail/jmap-client`) z tokenem serwera poczty, który aplikacja wymienia
za token Home w płaszczyźnie sterowania (`POST /v1/me/mail-token`, ADR-0031) i trzyma tylko w pamięci. Katalogi
natywne (`android/`, `ios/`) generuje `expo prebuild` i nie są w repozytorium.

Wspólna logika (PKCE, konto, poczta, kalendarz, asystent, rejestracja powiadomień) jest w `@nexus-mail/client-core`, ta sama
co w aplikacji desktopowej; teksty w `@nexus-mail/i18n` i `client-core` (polski, angielski); komponenty i cztery
motywy (jasny, ciemny, AMOLED, północ) w `@nexus-mail/design-system/native`.

## Kto korzysta

- osoby używające Nexus Mail na telefonie;
- programiści i agenci Nexus Mail oraz kontrola wydań Nexus Mail (pakiety AAB i APK, projekt iOS).

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | zespół (git) | tak |
| `package.json`, `tsconfig.json`, `.gitignore` | zależności, polecenia i ustawienia typów | zespół (git) | tak |
| `app.config.ts` | konfiguracja Expo: nazwa, identyfikatory, wtyczki, adresy | zespół (git) | tak |
| `eas.json` | profile budowy `eas build` (iOS) | zespół (git) | tak |
| `src/` | kod aplikacji; opis w [src/README.md](src/README.md) | zespół (git) | tak |
| `plugins/` | `android-release-signing.js`: wtyczka podpisu wydania Androida (właściwości Gradle z sekretów maszyny budującej) | zespół (git) | tak |
| `scripts/` | skrypty budowy; opis w [scripts/README.md](scripts/README.md) | zespół (git) | tak |
| `targets/widget/` | widżet iOS nieprzeczytanych: `UnreadMail.swift`, `Info.plist`, `expo-target.config.js` (`@bacons/apple-targets`) | zespół (git) | tak |
| `fastlane/` | `Fastfile` i `Appfile` (budowa i wysyłka AAB, APK, opisy sklepów), `.env.example` (wzór zmiennych podpisu), `metadata/android/{pl-PL,en-US}` i `metadata/ios/{pl,en-US}` (opisy sklepów i dzienniki zmian); plik `fastlane/README.md` tworzy sam fastlane i nie wchodzi do gita | zespół (git) | tak |
| `.maestro/` | scenariusze Maestro; opis w [.maestro/README.md](.maestro/README.md) | zespół (git) | tak |
| `android/`, `ios/` | projekty natywne generowane przez `expo prebuild` | `expo prebuild` | nie, nie wchodzą do gita |
| `assets/brand/` | grafiki marki skopiowane z generatora (`pnpm run brand`) | `sync-brand.mjs` | nie, nie wchodzą do gita |

## Logowanie i rejestracja

Ekran logowania (`src/app/sign-in.tsx`) ma dwa przyciski: „Zaloguj się kontem Nexus” i „Utwórz konto Nexus”. Drugi otwiera w przeglądarce systemowej stronę rejestracji konta Nexus Home (`signIn({ register: true })`, adres z `registrationUrl`, ADR-0108). Po rejestracji Home wraca do żądania logowania, więc aplikacja loguje się na nowe konto bez drugiego logowania. Adres konta `…@nexus.mail.pl` jest jednocześnie skrzynką, którą zakłada Home (decyzje 33 i 34); aplikacja nie zakłada skrzynek. Poczta nie ma limitów wysyłania ani odbioru widocznych w aplikacji (decyzja 37, ADR-0109).

## Zakres

| Obszar                                                                                                                                                          | Gdzie                                                                         |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| zakładki Poczta, Kalendarz, Zadania, Kontakty, Notatki                                                                                                          | `src/app/(tabs)/`                                                             |
| foldery, wątki, stronicowanie (`FlashList`), przeciągnięcie wiersza, wyszukiwanie, zaznaczanie wielu                                                            | `src/app/(tabs)/mail.tsx`, `src/components/`                                  |
| czytnik: HTML w WebView bez JavaScriptu, oczyszczanie tym samym kodem co webmail (`@nexus-mail/domain`) w ukrytym WebView, zdalne obrazy po zgodzie, załączniki | `src/reader/`, `src/app/message/[id].tsx`                                     |
| redaktor z załącznikami, szkicami, cofnięciem wysyłania, odbiorcami z kontaktów                                                                                 | `src/app/compose.tsx`                                                         |
| asystent Nexus (usługa `assistant`, token Home z zakresem `nexus.assistant`)                                                                                    | `src/app/assistant.tsx`                                                       |
| powiadomienia bez treści (FCM, APNs)                                                                                                                            | `src/push/`, `src/runtime/push-service.ts`                                    |
| praca bez połączenia (SQLite): poczta, kalendarz, zadania, kontakty i notatki z kolejką zmian, kolejka wychodząca wiadomości                                    | `src/runtime/account-provider.tsx`, `src/data/`, `client-core/src/offline/`, `client-core/src/collab/` |
| blokada biometryczna, udostępnianie do aplikacji, widżet nieprzeczytanych                                                                                       | `src/security/`, `src/share/`, `src/widgets/`, `targets/widget/`              |
| kategorie, przypinanie, termin do załatwienia i odkładanie wiadomości (pasek narzędzi w czytniku i przy zaznaczeniu)                                           | `src/components/message-tools.tsx`                                            |
| zakładka „Wszystkie skrzynki” (skrzynki z sesji i konta zewnętrzne w jednej liście)                                                                             | `src/app/(tabs)/unified.tsx`                                                  |
| ustawienia: motyw, język, powiadomienia, blokada, dane offline; podekrany Reguły, Odpowiedź automatyczna, Kategorie, Konta zewnętrzne, Dostęp do skrzynki       | `src/app/settings.tsx`, `src/app/settings-*.tsx`                              |
| szyfrowanie wiadomości (OpenPGP, S/MIME): klucze, hasło klucza, wybór ochrony w oknie wiadomości, odszyfrowanie w czytniku; klucz urządzenia i klucz kopii lokalnej w `expo-secure-store`, WebCrypto z `react-native-quick-crypto` (ADR-0096 do 0099) | `src/app/settings-encryption.tsx`, `src/runtime/{crypto,secure-values}.ts`, `src/components/{compose-protection,protected-banner,passphrase-prompt}.tsx` |

### Stan funkcji

Stan opisują ścieżki w kodzie; funkcje zależne od serwera, których nie sprawdzono na działającym serwerze, są oznaczone jako
„niepotwierdzone uruchomieniem”.

- Zmiany z drugiego klienta: w pierwszym planie aplikacja trzyma strumień zmian JMAP (`EventSource` przez `expo/fetch`,
  `packages/nexus-mail-jmap-client/src/push.ts`, `src/runtime/account-provider.tsx`), po zdarzeniu uruchamia rundę synchronizacji,
  a odpytywanie co 30 s zostaje jako rezerwa. Pomiar „widoczne w mniej niż 2 s” robi `tests/e2e/latency.spec.ts` (web);
  pomiar na telefonie — niepotwierdzony uruchomieniem.
- Foldery: zakładanie, podfoldery, przeniesienie, subskrypcja, usunięcie z potwierdzeniem (`src/components/folder-manager.tsx`).
- Poczta: przypięte wiadomości na górze (`client-core/src/pager.ts`), pomoc składni wyszukiwania z `label:`, wysyłka o wybranej
  godzinie, ostrzeżenie o podszywaniu, potwierdzenie odczytu (niepotwierdzone uruchomieniem: `MDN/send`,
  `packages/nexus-mail-jmap-client/src/mail.ts:207`), zapis `.eml`, zadanie i wydarzenie z wiadomości (`createTaskFromMessage`, `createEventFromMessage`), źródło wiadomości (`sourceText` z `client-core`) i druk przez systemowe okno drukowania (`expo-print`) w `src/app/message/[id].tsx`.
- Okno wiadomości (`src/app/compose.tsx`): zwykły tekst z podpisem tożsamości, szablony, opcje (odpowiedzi na, ważność, potwierdzenie odczytu),
  załączniki przesyłane fragmentami z ponawianiem (`uploadFile`, `bytesSource`, `memoryLedger`; przesył wznawialny — niepotwierdzony uruchomieniem:
  `Blob/upload`, `packages/nexus-mail-jmap-client/src/upload.ts`). Wiadomość w HTML powstaje w webmailu i na komputerze (ADR-0120).
- Ustawienia konta jak w webmailu: Ustawienia → „Wysyłanie” (czas na cofnięcie, potwierdzenia odczytu, adres do zgłaszania phishingu) i „Kalendarz”
  (strefa, pierwszy dzień tygodnia, przypomnienie nowego wydarzenia), `src/app/settings-sending.tsx`, `src/app/settings-calendar.tsx` (ADR-0121); „Zgłoś jako phishing”
  w czytniku.
- Przypomnienia wydarzeń i zadań: telefon planuje w systemie (do 50 na tydzień naprzód, `src/push/reminders.ts`, `src/components/reminder-sync.tsx`), więc
  przychodzą także przy zamkniętej aplikacji, o ile powiadomienia są włączone; sprawdzenie na urządzeniu — w rejestrze blokad.
- Pasek „Brak połączenia” jest na każdym ekranie modułu (`src/components/connection-notice.tsx`).
- Obrazy zdalne po zgodzie i kalendarze z adresu idą przez proxy serwera (`client-core/src/server-proxy.ts`, ADR-0077,
  ADR-0086); bez wdrożonych tras kalendarz zostaje przy ostatniej pobranej kopii.
- Kalendarz (widoki dnia, tygodnia, miesiąca i agendy, wiele kalendarzy z nazwą i kolorem, subskrypcje kalendarzy z internetu (`client-core/src/calendar-feeds.ts`), powtarzanie z zakresem serii, goście, sale, wolne
  terminy, udostępnianie, ICS), zadania, kontakty (karta, grupy, katalog, vCard i CSV, duplikaty) i notatki (foldery, etykiety,
  przypięcie, powiązania, formatowanie znacznikami — ADR-0087); wolne terminy i udostępnianie — niepotwierdzone uruchomieniem
  (`Principal/getAvailability`, `packages/nexus-mail-jmap-client/src/principals.ts:89`; `shareWith`, `packages/nexus-mail-jmap-client/src/calendars.ts:247`).
- Asystent Nexus ze wszystkimi zadaniami i pomocą w redaktorze (`src/app/assistant.tsx`, ADR-0085).
- Blokada biometryczna używa też kodu urządzenia; urządzenie bez żadnej blokady dostaje komunikat zamiast cichego odblokowania
  (`src/security/biometric.ts`, `src/security/lock-gate.tsx`).

Kalendarz, zadania, kontakty i notatki czytają i zapisują kopię lokalną SQLite (`CollectionReplica` z `@nexus-mail/sync`) i
wysyłają zmiany po połączeniu; zmiany kalendarzy i książek oraz odpowiedzi na zaproszenia wymagają serwera. Wiadomość
napisana bez połączenia zostaje w kolejce wychodzącej i wychodzi przy najbliższej rundzie synchronizacji (co 30 s, po
powrocie aplikacji na pierwszy plan). Skrzynka udostępniona przez kolegę (przycisk „Skrzynka” w poczcie) ma osobną
bazę SQLite tylko z pocztą; wiadomości z niej nie czekają w kolejce. Odłożone wiadomości wracają do Odebranych w rundzie
synchronizacji po terminie (`wakeDue`), według tej samej reguły co webmail i budzenie po stronie serwera (`wakeChange`).

Konto, którego skrzynka jeszcze powstaje w Home, dostaje komunikat, że skrzynka jest przygotowywana (`errors.noMailbox`). Komunikaty błędów są
tłumaczone przez `describeError` na zwykły język z akcją (ponów, zaloguj się ponownie).

## Konfiguracja

| Zmienna                            | Domyślnie                                                                  |
| ---------------------------------- | -------------------------------------------------------------------------- |
| `EXPO_PUBLIC_NEXUS_URL`            | `https://mail.danaco-nexus.pl` (sesja JMAP: `/.well-known/jmap`)      |
| `EXPO_PUBLIC_NEXUS_ISSUER`         | `https://danaco-nexus.pl` (Nexus Home)                                     |
| `EXPO_PUBLIC_NEXUS_MAIL_TOKEN_URL` | `${EXPO_PUBLIC_NEXUS_URL}/v1/me/mail-token`                                |
| `EXPO_PUBLIC_NEXUS_ASSISTANT_URL`  | adres usługi `assistant`                                                   |
| `DANACO_NEXUS_1_MAIL_VERSION_CODE`          | numer wersji Androida przy `prebuild` (fastlane ustawia z liczby commitów) |
| `DANACO_NEXUS_1_MAIL_APPLE_TEAM_ID`         | zespół Apple projektu iOS                                                  |

Poza HTTPS dopuszczony jest tylko loopback stosu deweloperskiego (`127.0.0.1`, w emulatorze `10.0.2.2`).

## Ikony, ekran startowy, grafiki sklepów

Pochodzą z zatwierdzonego zestawu `dispatch-depth` (`packages/nexus-mail-brand/assets/`, kierunek aktywny w
`packages/nexus-mail-brand/directions/active.txt`). `pnpm run brand` (`scripts/sync-brand.mjs`) kopiuje je do `assets/brand/` i
`fastlane/metadata/*/images/`; kopie nie wchodzą do gita. Ikona Androida ma osobne warstwy (tło, pierwszy plan, warstwa
jednobarwna), ikona iOS trzy warianty (jasny, ciemny, jednobarwny), a ekran startowy ma kolor pierwszego ekranu (tokeny
`theme.bg.canvas`), jasny i ciemny. Kolor powiadomień (`ACCENT` w `app.config.ts`) to akcent motywu jasnego `#0B7378`.
Ekran logowania pokazuje logo poziome 48 px (`assets/brand/logo-horizontal-*`).

## Polecenia

Na serwerze produkcyjnym najpierw `. env.sh` z katalogu obszaru roboczego: wspólne Android SDK serwera
`$DANACO_NEXUS_1_PROGRAMS_DIR/code/android/sdk` (tylko do odczytu; NDK 28.2.13676358 przypięty zmienną
`ORG_GRADLE_PROJECT_ndkVersion`, CMake 3.22.1), JDK 21, Gradle w pamięci konta. Brakującego składnika
Gradle nie doinstaluje (`The SDK directory is not writable`) — instaluje go administrator. Expo zapisuje
stan w `~/.expo`, a dom jest zamknięty do zapisu, więc polecenia `expo` uruchamiaj z
`HOME=$DANACO_NEXUS_1_HOST_CACHE_DIR/accounts/$USER`. Gradle potrzebuje wspólnych zależności z
`GRADLE_RO_DEP_CACHE=$DANACO_NEXUS_1_HOST_CACHE_DIR/packages/gradle/caches` i własnego `GRADLE_USER_HOME` (zapisywalny
katalog w pamięci konta). Z ustawieniami domyślnymi konta budowa admina kończyła się błędem
`Unresolved reference 'KtfmtCheckTask'` we wtyczce Gradle React Native; z czystym `GRADLE_USER_HOME` i tą pamięcią
zależności AAB i APK zbudowały się.

```bash
pnpm run typecheck          # buduje oczyszczacz HTML i sprawdza typy
pnpm run prebuild:android   # pakiety zależne, grafiki marki, oczyszczacz, expo prebuild
pnpm run prebuild:ios       # to samo dla projektu Xcode (budowa wymaga macOS)
pnpm run build:aab          # android/app/build/outputs/bundle/release/app-release.aab
pnpm run build:apk          # android/app/build/outputs/apk/release/app-release.apk
```

Bez zmiennych podpisu `release` podpisuje klucz debug (budowa lokalna działa); sklepy przyjmują tylko pakiety podpisane
kluczem wysyłki, który buduje maszyna z sekretami: `DANACO_NEXUS_1_MAIL_UPLOAD_STORE_FILE`, `DANACO_NEXUS_1_MAIL_UPLOAD_STORE_PASSWORD`,
`DANACO_NEXUS_1_MAIL_UPLOAD_KEY_ALIAS`, `DANACO_NEXUS_1_MAIL_UPLOAD_KEY_PASSWORD` (właściwości Gradle czytane przez
`plugins/android-release-signing.js`; wzór w `fastlane/.env.example`).

## Wydanie

- `fastlane android aab|apk` buduje podpisany pakiet; `fastlane android wewnetrzny` wysyła AAB na tor wewnętrzny Google
  Play jako szkic (klucz konta usługi w `PLAY_JSON_KEY`); `fastlane android metadane` sprawdza opisy i obrazy.
- Opisy sklepów: `fastlane/metadata/android/{pl-PL,en-US}` i `fastlane/metadata/ios/{pl,en-US}`;
  `fastlane ios metadane` wysyła opisy do App Store Connect (klucz API Apple), bez pakietu.
- iOS: projekt z celem widżetu (`targets/widget`, `@bacons/apple-targets`) powstaje z `pnpm run prebuild:ios`; pakiet
  buduje kontrola lokalna wydań na maszynie z macOS (ADR-0038) albo `eas build -p ios` (`eas.json`). Zrzutów ekranu sklepów nie ma w repozytorium: robi się je
  na urządzeniu lub w emulatorze.
- Konta Google Play, App Store Connect, Firebase (`google-services.json`) i certyfikaty Apple zakłada i dostarcza
  właściciel; bez nich powstają tylko pakiety lokalne.

## Testy

Testy jednostkowe: `pnpm exec vitest run --project unit apps/nexus-mail-mobile` z katalogu monorepo.

Scenariusze Maestro (`.maestro/`): `launch.yaml` działa bez konta; pozostałe wymagają konta testowego stosu
deweloperskiego; na emulatorze ze stosem e2e uruchamia je `scripts/maestro-stack.sh` (konto, przekierowania portów,
tryb samolotowy odcinający stos). Pokrywają logowanie przez przeglądarkę, listę i czytnik, wysyłkę z cofnięciem,
zakładki, wyszukiwanie i zaznaczanie, ustawienia i motywy, tryb bez połączenia, szyfrowanie OpenPGP na urządzeniu,
pomiar „zmiana w drugim kliencie < 2 s” oraz asystenta; `new-features.yaml` obejmuje reguły, odpowiedź automatyczną,
kategorie, odkładanie i zakładkę „Wszystkie skrzynki”.

Urządzenie: strefa środowisk `android` (Android 15, sesja jednorazowa, `adb root` w sesji); własnych AVD na serwerze
się nie zakłada:

```bash
android-emulator start
android-emulator przeslij android/app/build/outputs/apk/release
android-emulator instaluj app-release.apk
android-emulator uruchom pl.danacocore.nexusmail
android-emulator stop
```

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium. Zbędny plik usuwa się poleceniem `git rm` razem z wpisem w wykazie. Katalogów `android/`, `ios/` i `assets/brand/` oraz wyników budowy (AAB, APK) nie zatwierdza się.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
