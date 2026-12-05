<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus/modules/android.md -->
<!-- Responsibility:   Documents android.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Moduł `android` – aplikacja Nexus dla Androida

Natywna aplikacja Android (Capacitor 8 + moduły Kotlin) w katalogu `android/`. Główne okno to ta sama
aplikacja co w przeglądarce (`https://app.danaco-nexus.pl`), a moduły natywne dodają to, czego przeglądarka
nie potrafi: rozmowę głosową w tle, Nexusa jako asystenta systemowego, języczek przy krawędzi ekranu,
szkice odpowiedzi na SMS i lokalne powiadomienia.

## Spis treści

1. [Funkcje](#funkcje)
2. [Architektura](#architektura)
3. [Umowy z innymi modułami](#umowy-z-innymi-modułami)
4. [Uprawnienia i zgody](#uprawnienia-i-zgody)
5. [Budowa APK](#budowa-apk)
6. [Instalacja na telefonie](#instalacja-na-telefonie)
7. [Testy](#testy)
8. [Ograniczenia i znane ryzyka](#ograniczenia-i-znane-ryzyka)

## Funkcje

| Funkcja | Jak działa | Wejście |
|---|---|---|
| Okno aplikacji | WebView Capacitor ładuje `https://app.danaco-nexus.pl`; ekran startowy w barwie `side` z tokenów, ciemne paski systemowe, ikona z pakietu marki (`logo/pwa`). Nexus Home (`danaco-nexus.pl`, logowanie), `cloud.danaco-nexus.pl` i `api.` zostają w oknie, inne adresy otwiera przeglądarka systemowa, pliki pobiera DownloadManager (folder Pobrane). | ikona aplikacji, odnośniki `https://app.danaco-nexus.pl/c/<id>` |
| Połączenie z Nexusem | Po zalogowaniu w oknie mostek JS tworzy klucz urządzenia `POST /api/devices {kind: "android"}` i przekazuje go do magazynu natywnego (AES-256-GCM, klucz w Android Keystore; `config/DeviceKeyStore.kt`). Moduły natywne używają `Authorization: Bearer nxd_…`. Cofnięcie klucza na stronie „Urządzenia” kończy też sesję okna, z której klucz powstał — aplikacja usuwa klucz, a nowy tworzy dopiero po ponownym zalogowaniu w oknie aplikacji (klucze sprzed 24.09.2026 nie mają powiązanej sesji: tworzone są ponownie po wejściu do aplikacji). | automatycznie |
| Rozmowa głosowa w tle | Usługa pierwszoplanowa `microphone|mediaPlayback` z powiadomieniem „Nexus słucha” (Wstrzymaj/Wznów, Zakończ). Natywna pętla jak w `voice-mode.tsx`: VAD energetyczny (te same progi), `/api/voice/transcribe` (WAV 16 kHz), wiadomość `voice=true`, strumień `/api/runs/<id>/events`, `/api/voice/speak` zdanie po zdaniu (2 zdania naprzód), przerywanie głosem, audio focus, wstrzymanie przy rozmowie telefonicznej, auto-koniec po 10 min ciszy. | kafelek szybkich ustawień, skrót ikony, panel, ustawienia, `window.nexusAndroid.startVoice()` |
| Asystent systemowy | `VoiceInteractionService` + sesja z małym panelem (72% wysokości) zamiast pełnego okna. Tekst ekranu (`AssistStructure`, bez pól haseł) i zrzut ekranu trafiają do panelu jako `nexus:context` (`kind: "screen"`). | przytrzymanie przycisku zasilania / gest asystenta |
| Języczek przy krawędzi | Nakładka (SYSTEM_ALERT_WINDOW): dotknięcie lub przeciągnięcie w lewo otwiera panel nad dowolną aplikacją, przeciąganie w pionie przesuwa uchwyt. Przycisk ekranu w panelu: zrzut przez MediaProjection (zgoda za każdym razem, jedna klatka) lub tekst z usługi dostępności. | stały uchwyt przy prawej krawędzi |
| Wstaw / Kopiuj | `nexus:insert` z panelu: panel się chowa, usługa dostępności wpisuje tekst w aktywne pole aplikacji pod spodem (dopisuje do istniejącej treści). Bez usługi – schowek. `nexus:copy` – schowek. | przyciski odpowiedzi w panelu |
| SMS | Na żądanie: lista wątków (READ_SMS), szkic odpowiedzi od Nexusa (rozmowa „SMS: <numer>” w historii), edycja, „Wstaw”, „Kopiuj”, „Otwórz w Wiadomościach” (`SENDTO smsto:` z treścią). Nexus nigdy nie wysyła SMS-ów. | panel, skrót ikony, ustawienia |
| Powiadomienia | WebView nie obsługuje Web Push, więc mostek zgłasza rozpoczęte zadania (`run.started`), a po zejściu aplikacji w tło WorkManager co 30 s sprawdza `/api/runs/<id>` (najdłużej 3 h) i pokazuje lokalne powiadomienie „Gotowe” z przejściem do rozmowy. | automatycznie |
| Ustawienia | Natywny ekran z wyjaśnieniem każdej zgody przed prośbą systemową; wszystkie moduły wymagające uprawnień są domyślnie wyłączone. | skrót ikony, powiadomienie języczka, panel asystenta |

## Architektura

```
android/
├── package.json, capacitor.config.json, www/       projekt Capacitor (server.url = https://app.danaco-nexus.pl)
├── scripts/icons.py                                ikony mipmap z design/brand/nexus/logo/pwa
├── scripts/test-native-api.mjs                         testy skryptów wstrzykiwanych do WebView (Node)
└── android/app/src/main/
    ├── assets/nexus/native-api.js                        mostek okna głównego (klucz, zadania, window.nexusAndroid)
    ├── assets/nexus/panel.js                       mostek panelu (nexus:ready/insert/copy → aplikacja)
    └── java/pl/danaco/nexus/
        ├── MainActivity.kt                         BridgeActivity, wstecz, odnośniki /c/<id>
        ├── web/                                    NexusAndroidPlugin (mostek), NexusWebViewClient, Downloads
        ├── api/                                    NexusApi (OkHttp, Bearer), parser SSE
        ├── voice/                                  VoiceService, MicRecorder, Vad, Sentences, SpeechPlayer, kafelek
        ├── assist/                                 VoiceInteractionService, sesja, RecognitionService, tekst ekranu
        ├── panel/                                  PanelView (pasek + WebView ?widok=panel), PanelProtocol
        ├── overlay/                                EdgeTabService (języczek), MediaProjection
        ├── access/                                 usługa dostępności (odczyt, wstawianie)
        ├── sms/                                    odczyt SMS, wątki, polecenie szkicu, ekran
        ├── notify/                                 kanały powiadomień, RunWatch (WorkManager)
        ├── settings/                               ekran ustawień i zgód
        └── config/                                 adresy, ustawienia, magazyn klucza urządzenia
```

Decyzje:

- **Mostek bez proxy Capacitor.** Capacitor w trybie `server.url` pobiera HTML strony sam i podmienia
  nagłówki odpowiedzi (między innymi CSP), a strony z service workera w ogóle nie dostają jego skryptu.
  Dlatego żądania do Nexusa idą prosto do sieci (`NexusWebViewClient`), a mostek jest wstrzykiwany
  przez `WebViewCompat.addDocumentStartJavaScript` i odbierany przez `addWebMessageListener`
  – oba ograniczone do originu `https://app.danaco-nexus.pl` i ramki głównej.
- **Pętla głosowa natywna, nie w WebView.** Przeglądarka zatrzymuje mikrofon i audio przy wygaszonym
  ekranie; usługa pierwszoplanowa działa dalej. Logika (progi VAD, podział na zdania, synteza z
  wyprzedzeniem, wypełniacz „Chwileczkę…” po 4,5 s) jest przeniesiona 1:1 z `voice-mode.tsx`
  i `sentences.ts`, a testy Kotlin powtarzają przypadki z `sentences.test.ts`.
- **Uruchamianie mikrofonu przez przezroczyste okno** (`VoiceStartActivity`): Android 14+ pozwala
  uruchomić usługę z mikrofonem tylko z widocznego okna; to samo okno prosi o zgody.

## Umowy z innymi modułami

### Tryb osadzony (moduł `start`)

Panel asystenta i języczka ładuje `https://app.danaco-nexus.pl/?widok=panel` i realizuje umowę:

| Kierunek | Wiadomość | Zachowanie aplikacji |
|---|---|---|
| aplikacja prowadzi do panel | `{type: "nexus:auth", token: "nxd_…"}` | wysyłana po `nexus:ready` (ciasteczko sesji i tak jest wspólne z oknem głównym) |
| aplikacja prowadzi do panel | `{type: "nexus:context", context: {kind: "screen", title, url, text, image?}}` | tytuł = nazwa aplikacji na ekranie, `image` = JPEG `data:` (dłuższy bok ≤ 1280 px), `text` ≤ 20 000 znaków |
| aplikacja prowadzi do panel | `{type: "nexus:prompt", text, send}` | dostępne w `PanelView.sendPrompt` |
| panel prowadzi do aplikacja | `nexus:ready`, `nexus:insert {text}`, `nexus:copy {text}` | kolejka wiadomości do panelu jest wysyłana dopiero po `nexus:ready` |

**Ważne dla implementacji panelu:** w WebView panel jest oknem najwyższego poziomu, więc
`window.parent === window`. Aplikacja wysyła wiadomości przez `window.postMessage(msg, location.origin)`
(`event.source === window`), a odbiera wiadomości, które panel wysyła do `window.parent`
(`event.source === window`, `event.origin === location.origin`). Panel nie powinien więc wymagać
`window.parent !== window` ani odrzucać wiadomości od samego siebie dla tych typów.

### Okno główne (moduł `start`, opcjonalnie)

Na Androidzie strona ma obiekt `window.nexusAndroid` (tylko w aplikacji):

| Metoda | Działanie |
|---|---|
| `startVoice(conversationId?)` | rozmowa głosowa w tle w podanej rozmowie (albo nowej) |
| `openSettings()` | ustawienia modułów Androida |
| `openSms()` | szkice odpowiedzi SMS |

Aplikacja dopisuje do User-Agent `NexusAndroid/1` (panel: `NexusAndroid/1 NexusPanel/1`) – interfejs
może po tym ukryć na przykład instalację PWA i pokazać przycisk rozmowy w tle.

### Klucze urządzeń (szkielet)

Nazwa klucza: `Android – <producent> <model>`, `kind: "android"`. Klucz tworzy wyłącznie zalogowana
przeglądarka w oknie aplikacji (wymóg `_require_browser_login`).

## Uprawnienia i zgody

| Uprawnienie | Po co | Kiedy prośba |
|---|---|---|
| `RECORD_AUDIO`, `FOREGROUND_SERVICE_MICROPHONE`, `FOREGROUND_SERVICE_MEDIA_PLAYBACK`, `WAKE_LOCK` | rozmowa głosowa w tle | przy pierwszym uruchomieniu rozmowy |
| `POST_NOTIFICATIONS` | powiadomienie rozmowy i zakończonych zadań | razem z mikrofonem albo w ustawieniach |
| `SYSTEM_ALERT_WINDOW`, `FOREGROUND_SERVICE_SPECIAL_USE`, `RECEIVE_BOOT_COMPLETED` | języczek (przywracany po restarcie telefonu) | po włączeniu języczka – ekran systemowy |
| `FOREGROUND_SERVICE_MEDIA_PROJECTION` + zgoda MediaProjection | zrzut ekranu z języczka | przy każdym zrzucie (dialog systemowy) |
| usługa dostępności | odczyt tekstu aplikacji pod panelem, „Wstaw” | ręcznie w Ustawienia prowadzi do Dostępność |
| `READ_SMS` | szkice odpowiedzi na SMS | po włączeniu modułu SMS |
| rola asystenta | przytrzymanie przycisku zasilania | ręcznie w Ustawienia prowadzi do Aplikacje domyślne prowadzi do Asystent cyfrowy |

Zasady: nic nie jest wysyłane w imieniu użytkownika (SMS tylko jako szkic, „Wstaw” wpisuje tekst,
nie naciska „Wyślij”); zawartość ekranu trafia do Nexusa wyłącznie po działaniu użytkownika; treść
SMS-ów i ekranu jest w poleceniu oznaczona jako dane, a nie polecenia; kopie zapasowe aplikacji są
wyłączone (klucz urządzenia nie opuszcza telefonu).

## Budowa APK

Odtwarzalna budowa na serwerze (instaluje JDK 21 i Android SDK w `$DANACO_NEXUS_1_PROGRAMS_DIR/code` przy pierwszym
uruchomieniu, potem: `npm ci`, `cap sync`, testy, lint, `assembleRelease`, weryfikacja podpisu):

```bash
cd nexus
apps/nexus-android/scripts/build-apk.sh            # wynik: .tmp/android/out/nexus-android.apk
apps/nexus-android/scripts/build-apk.sh --bez-testow
```

| Element | Położenie |
|---|---|
| JDK 21 (Temurin) | `programy/jdk-21` |
| Android SDK (platforma 36, build-tools 36.0.0) | `programy/android-sdk` |
| Gradle, npm, dane narzędzi Android | `.cache/gradle`, `.cache/npm`, `.cache/android-user` |
| Klucz podpisu wydania | katalog `$KLUCZE`, domyślnie `$DANACO_NEXUS_1_SECRETS_DIR/nexus/production/android-keystore/` (`DANACO_NEXUS_1_SECRETS_PRODUCTION` zmienia katalog nadrzędny): `nexus-release.jks` + `keystore.properties` (prawa 600) — jedyna lokalizacja klucza |
| APK i raport lint | `.tmp/android/out/nexus-android.apk`, `.tmp/android/out/lint-results.html` |

Klucz podpisu powstaje raz, wyłącznie z jawnym `--nowy-klucz` (RSA 4096, PKCS12, alias `nexus`, hasło losowe zapisane
tylko w `keystore.properties`). Jedyne miejsce klucza to `$KLUCZE` (w katalogu sekretów, nie w konfiguracji etapu ani w `.tmp`); budowa
bez klucza kończy się błędem, a odcisk certyfikatu porównuje `apps/nexus-android/scripts/compare-fingerprint.sh`.
Kontrola wydań (`tools/nexus/release-checks/clients.sh`) bierze klucz z tego samego miejsca, buduje APK razem z wydaniem
i porównuje jego odcisk z `apps/nexus-android/scripts/fingerprint-certificate.txt` (odcisk opublikowanej aplikacji,
`38ad3104…ca0a`): APK podpisane innym kluczem do wydania nie trafia, a wpis `podpisany` w manifeście
mają tylko APK, które przeszły to porównanie. Bez klucza w katalogu sekretów Android jest pominięty
z powodem w `MANIFEST.json`. Utrata klucza oznacza, że nowej wersji nie da się
zainstalować jako aktualizacji.

Paczka z kontroli wydań dostaje `versionName` i `versionCode` z wydania (właściwości Gradle `nexusVersionName`
i `nexusVersionCode`, wersja `1.0.<liczba commitów>`), więc `versionCode` rośnie sam. Przy budowie ręcznej
(`apps/nexus-android/scripts/build-apk.sh` bez kontroli) w `android/android/app/build.gradle` obowiązują wartości domyślne
(`versionCode 2`, `versionName "1.0.0"`) i przed każdą nową paczką trzeba je podnieść. Telefon odrzuca
instalację aktualizacji o tym samym albo niższym `versionCode`, a komunikat systemu nie mówi o tym wprost —
wygląda to jak zepsuta paczka.

Numer produktu jest od 21 września 2026 wspólny dla wszystkich składników: **1.0.0**
w `services/nexus-api/nexus/__init__.py`, `services/nexus-api/pyproject.toml`, `apps/nexus-web/package.json`,
`desktop/package.json`, `extension/manifest.json` i tutaj. `versionCode` biegnie osobno,
bo Android wymaga liczby rosnącej przy każdej paczce.

Wersje: Capacitor 8.5.2, AGP 8.13.0, Gradle 8.14.3, Kotlin 2.2.21, compileSdk/targetSdk 36, minSdk 29.

## Instalacja na telefonie

1. Pobierz `nexus-android.apk` na telefon i zezwól przeglądarce/menedżerowi plików na instalację aplikacji.
2. Otwórz Nexusa i zaloguj się – aplikacja połączy się sama (komunikat „Aplikacja połączona z Nexusem”).
3. Asystent: Ustawienia prowadzi do Aplikacje prowadzi do Aplikacje domyślne prowadzi do Asystent cyfrowy prowadzi do Nexus; włącz „Użyj tekstu
   z ekranu” i „Użyj zrzutu ekranu”, jeśli panel ma widzieć ekran.
4. Pozostałe moduły włącz w ustawieniach Nexusa (przytrzymaj ikonę prowadzi do Ustawienia).
5. Kafelek „Nexus – rozmowa” dodaj w edycji szybkich ustawień.

## Testy

| Zakres | Narzędzie | Liczba |
|---|---|---|
| VAD, zdania (przypadki z `sentences.test.ts`), odpowiedź strumieniowana, WAV | JUnit | 18 |
| Klient API (Bearer bez CSRF, multipart, błędy FastAPI, SSE z wznowieniem `after`) | JUnit + MockWebServer | 11 |
| Parser SSE, mostek, umowa panelu, tekst ekranu, SMS | JUnit | 8 |
| Okno główne (Capacitor + wtyczka + klient WebView), ustawienia, SMS, start rozmowy bez klucza, języczek, panel, WorkManager | Robolectric | 9 |
| Skrypty `native-api.js` i `panel.js` (klucz, `run.started`, ponowne zgłoszenie po logowaniu, filtr źródeł) | Node | 1 plik |

Uruchamiane przez `apps/nexus-android/scripts/build-apk.sh` (Gradle `testReleaseUnitTest lintRelease`).

## Lista kontrolna na telefonie

Do wykonania ręcznie na fizycznym telefonie po pierwszym wydaniu APK; niczego z niej nie wykonano (emulatora
nie da się uruchomić na serwerze). Zapisz tu wynik: data, model, wersja Androida, wersja aplikacji.

| # | Sprawdzenie | Oczekiwany wynik |
|---|---|---|
| 1 | Pobierz `nexus-android.apk` z `/download`, porównaj sumę SHA-256 z `GET /pobierz`; `apksigner verify --print-certs` | suma równa; odcisk certyfikatu = `apps/nexus-android/scripts/fingerprint-certificate.txt` |
| 2 | Instalacja na telefonie z poprzednią wersją (nad aplikacją z 19.09) | aktualizacja bez odinstalowania — dowód, że klucz jest ten sam; `versionCode` wyższy |
| 3 | Logowanie w oknie aplikacji | komunikat „Aplikacja połączona z Nexusem”, klucz urządzenia `Android – <producent> <model>` na stronie Sprzęt |
| 4 | Rozmowa głosowa: pierwsze uruchomienie, zgoda na mikrofon i powiadomienia | prośby o uprawnienia we właściwej kolejności, rozmowa działa |
| 5 | Rozmowa głosowa w tle przy wygaszonym ekranie, przełączenie na inną aplikację | usługa pierwszoplanowa z powiadomieniem, dźwięk nie urywa się |
| 6 | Echo i przerywanie asystenta w trakcie odpowiedzi (głośnik i słuchawki) | asystent nie słyszy własnego głosu; przerwanie działa |
| 7 | Języczek (nakładka): zgoda `SYSTEM_ALERT_WINDOW`, otwarcie panelu, restart telefonu | języczek wraca po restarcie |
| 8 | Zrzut ekranu z języczka (MediaProjection) | dialog systemowy przy każdym zrzucie, zrzut trafia do panelu |
| 9 | Usługa dostępności: odczyt tekstu aplikacji pod panelem, „Wstaw” do pola tekstowego | tekst wpisany, bez naciśnięcia „Wyślij” |
| 10 | Rola asystenta (przytrzymanie przycisku zasilania) | otwiera panel z kontekstem ekranu po włączeniu „Użyj tekstu z ekranu” |
| 11 | SMS: włączenie modułu, `READ_SMS`, szkic odpowiedzi | tylko szkic, nic nie wysyła się samo |
| 12 | Kafelek „Nexus – rozmowa” w szybkich ustawieniach | dodaje się i uruchamia rozmowę |
| 13 | Zadanie kończące się przy zamkniętej aplikacji | powiadomienie o końcu zadania (mechanizm powiadomień jest osobnym zadaniem, poza tą listą) |
| 14 | Producent z agresywnym usypianiem (Xiaomi, Huawei, Samsung): wyłączona optymalizacja baterii | usługa w tle przeżywa godzinę przy wygaszonym ekranie |
| 15 | `https://app.danaco-nexus.pl/.well-known/assetlinks.json` oraz `adb shell pm get-app-links pl.danaco.nexus` | plik odpowiada 200 z odciskiem aplikacji; stan weryfikacji domeny odczytany (intent-filter ma dziś `autoVerify="false"`) |

## Ograniczenia i znane ryzyka

- Emulatora nie da się uruchomić na serwerze (brak dostępu do `/dev/kvm`), więc zachowanie na urządzeniu
  – mikrofon, echo przy przerywaniu, usługa przy wygaszonym ekranie, sesja asystenta, nakładka,
  MediaProjection, wstawianie przez dostępność, odczyt SMS – wymaga sprawdzenia na telefonie.
- Tryb `?widok=panel` obsługuje moduł `start` ([start.md](start.md)); wiadomości `nexus:*` czekają
  w kolejce na `nexus:ready`.
- Producenci (Xiaomi, Huawei, Samsung) mogą dodatkowo usypiać usługi w tle – wtedy trzeba wyłączyć
  optymalizację baterii dla Nexusa.
- Wybór pliku (`<input type=file>`) działa w oknie głównym; w panelu nakładki i asystenta nie (brak
  aktywności do obsługi wyboru).
- Magazyn klucza urządzenia nie używa już przestarzałej biblioteki `androidx.security:security-crypto`:
  wartości szyfruje AES-256-GCM kluczem z Android Keystore. Stary magazyn nie jest przenoszony — po
  aktualizacji aplikacja usuwa go i prosi o nowy klucz urządzenia, jak przy pierwszym uruchomieniu.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
