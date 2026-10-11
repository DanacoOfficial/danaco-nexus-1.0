# Nexus One na Androidzie — stan (ADR-0040: „rdzeń + usługi”, Google Play + własny APK)

Stan z 11.10.2026: etapy B i C są w kodzie i skryptach, **nic nie zbudowano ani nie uruchomiono** (ani budowy Chromium
z Androidem, ani emulatora, ani urządzenia). Etap A wymaga pobrania zależności Androida i budowy; polecenia niżej.
Rejestr luk: NO-002.

## Etap A — rdzeń (budowa z serwera)
Gotowe w repozytorium: `build/args/android.gni` (kanał `stable`, pakiet `pl.danaco.nexusone`), `android-arm64.gn`
i `android-x64.gn`, nazwa „Nexus One” i ikony (`overrides/chrome/android/java/res_chromium_base/`, `scripts/android-icons.py`),
kod Nexus zależny od Views wyłączony poza Androidem (tabela łatek niżej). Cele: `chrome_public_apk` (plik własny) i
`chrome_public_bundle` (AAB do Google Play). Targetów trichrome nie używamy: mają pliki oczekiwań manifestu, które łamią
dopisane aktywności (`chrome_public_apk` i `chrome_public_bundle` ich nie mają).

Do wykonania (admin; NIE uruchomiono — pobranie ok. 40 GB i godziny budowy):

```bash
cd /danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/nexus-one/przegladarka
NEXUS_TARGET_OS=linux,win,android scripts/sync.sh      # gclient sync z zależnościami Androida (SDK, NDK, AFDO)
scripts/apply-patches.sh                                # w tym łatka 200 (cele GN, manifest) i 090
scripts/build.sh android-arm64 chrome_public_apk chrome_public_bundle
scripts/package-android.sh android-arm64 ../dist        # podpis: patrz etap C
```

Drzewo robocze zakładane przez `chromium-drzewo` korzysta ze wspólnych źródeł `kod/chromium/<wersja>`; zależności Androida muszą
być w tych źródłach (ten sam `gclient sync` z `android` w `target_os` w katalogu źródeł). Przy każdej zmianie kodu Java sprawdzić
pierwszy przebieg budowy: patrz „Czego nie sprawdzono”.

### Punkty styku łatek z budową Androida
| Łatka | Plik upstream | Na Androidzie |
|---|---|---|
| 010 | `chrome/browser/ui/BUILD.gn` | źródła `//nexus/browser/ui` dopięte w gałęzi `!is_android` — bez zmian |
| 010 | `browser_prefs.cc` | rejestracja prefów z `//nexus/browser` (wspólne), w tym `nexus.account.browser_session` |
| 090 | `chrome_content_browser_client.cc` | `NexusSignInThrottle` Androida (`//nexus/browser/android`) zamiast desktopowego; `NexusProtectionThrottle` tylko poza Androidem; filtr rodzinny wspólny |
| 160 | `profile_impl.cc` | dostawca zasad profilu Nexus tylko poza Androidem (zasady konta na Androidzie nie działają: `ProfilePolicyProvider::ForProfile` zwraca pustą wartość) |
| 170 | pakiet startowy wyszukiwarek | Android sam wyłącza wpis `@gemini`/`@nexus` (`template_url_service_android.cc`) |
| 045 | `search.cc` | nowa karta Nexus (`chrome://nexus-newtab`) tylko na desktopie; Android ma własną NTP |
| 040, 100, 110, 130, 140, 150 | Views, pasek narzędzi, start | nie budują się na Androidzie |
| 080, 120, 180 | updater, instalator Windows | nie dotyczą Androida (aktualizacje przez Play albo ręcznie) |
| 200 | `chrome/android/BUILD.gn`, `AndroidManifest.xml`, `chrome/browser/android/BUILD.gn` | `//nexus/browser/android:java` w `chrome_java`, `:screens_java` w `chrome_all_java`, cztery aktywności w manifeście, źródła natywne w `//chrome/browser/android` |

## Etap B — usługi Nexusa (w kodzie)

### Rdzeń konta
`NexusAccountCore` (`browser/account/nexus_account_core.{h,cc}`) nie zależy od `//chrome/browser/ui` ani od `Profile`: kolejka
tokenów, rotacja refresh tokenu, wymiana kodu, wymiana na sesję przeglądarki (Nexus One Account), zasady profilu. Platforma
dostarcza: preferencje, fabrykę ładowania adresów, `TokenSealer` (zapieczętowanie tokenów kluczem poza profilem), klienta OIDC
i delegata (`HasBrowserAccount`, `SignInBrowserAccount`, `SignOutBrowserAccount`). Desktop: cienka `NexusAccountService`
(OSCrypt, `IdentityManager`) — interfejs bez zmian, testy `NexusAccountBrowserTest` bez zmian. Android:
`NexusAccountServiceAndroid` (`browser/android/`). Testy jednostkowe rdzenia (`nexus_account_core_unittest.cc`, `TestURLLoaderFactory`)
i klienta OIDC (`nexus_oidc_unittest.cc`) napisane, **nie uruchomione**.

### Logowanie
Klient `nexus-one-android`, powrót `<wystawca>/oauth/nexus-one/android`, PKCE S256; `nonce` jest wysyłany jak na desktopie,
a po wymianie kodu rdzeń odrzuca `id_token` bez zgodnego `nonce` (`nexus_account_core.cc`, `OnCodeExchanged`; kod
wspólny z desktopem, niesprawdzony na urządzeniu) (`nexus_oidc` jest wspólny; klient to parametr `OidcClient`). Serwer Sync już dopuszcza `nexus-one-android`
(`NEXUS_HOME_CLIENT_IDS`); klient musi być zarejestrowany w Nexus Home (zespół Nexusa; sprawdzić zanim ruszy próba na urządzeniu).
1. `NexusSignIn.start` otwiera stronę logowania Home w Custom Tab **tej samej aplikacji** (`setPackage`).
2. Powrót na adres wywołania łapie `NexusSignInThrottle` (łatka 090): oddaje kod rdzeniowi, przerywa nawigację, a Java zamyka kartę.
3. Gdy system przekaże link aplikacji (App Link, `docs/integration/android-assetlinks.md`), `NexusSignInCallbackActivity` przekazuje go do
   przeglądarki aplikacji, więc dalej działa ten sam przechwyt.

### Sync z tokenem Home
Po wymianie kodu rdzeń wymienia token Home na sesję Nexus One Account (RFC 8693, `/oauth2/v4/token`, jak desktop). Android
pobiera tokeny tożsamości od menedżera kont, nie z tokenu odświeżającego w profilu, więc token sesji (stały, nie rotuje) rdzeń
trzyma zapieczętowany (`keep_browser_session`),
a `NexusAccountManagerDelegate` (`@ServiceImpl(AccountManagerDelegate)`) podaje tożsamości Chromium jedno konto i tokeny dostępu
(`GetBrowserAccessToken`). Konto Chromium jest logowane przez `SigninManager.signin`. Tokeny leżą zapieczętowane kluczem
Android Keystore (`NexusKeystore`; OSCrypt nie ma na Androidzie dostawcy klucza).

### Ekrany asystenta i plików
Android nie ma panelu bocznego ani WebUI paska, więc ekrany to aktywności aplikacji nad tym samym API Nexusa
(`/api/conversations`, `/api/runs/{id}/events`, `/api/cloud/*`): `NexusAssistantActivity` (rozmowy, historia, incognito, tekst
udostępniony z innej aplikacji trafia do pola pytania) i `NexusFilesActivity` (foldery, wysyłanie z telefonu w częściach,
zapis do Pobranych, link, kosz, „zapytaj asystenta o plik”). Wejścia: skróty na ikonie aplikacji (po zalogowaniu, `NexusShortcuts`)
i udostępnianie tekstu. Teksty (pl, en) z `app/strings.json` przez `generate-strings.py` (pola `android`). Pozycji w menu
Chromium nie dodano (wymaga łatki menu i plików oczekiwań).

### Czego nie sprawdzono
Jakiejkolwiek budowy Androida; zgodności nazw w `BUILD.gn` i manifeście z drzewem (poza tym, że łatka 200 nakłada się na pliki
154.0.8037.57); rejestracji JNI; działania Custom Tab skierowanego do własnej aplikacji; `SigninManager.signin` z kontem
spoza Google (konto typu `com.google` bez wpisu w systemowym menedżerze kont); włączenia synchronizacji historii i kart po
zalogowaniu (zwykłe ustawienia Sync); odpowiedzi `userinfo` i `accountcapabilities` Nexus One Account dla tokenów tej sesji
(ten sam kod co desktop); skrótów launchera do aktywności niewyeksportowanych; testów Java (są tylko sprawdzone `javac`
z atrapami zależności). Nowa karta: dziś domyślna NTP Chromium bez usług Google; strona Nexus jako NTP — nie zrobiona.

### Ryzyka
- **`MigrateAccountManagerDelegate`.** Chromium 154 ma wyłączoną domyślnie funkcję `kMigrateAccountManagerDelegate`
  (`AccountManagerDelegate.isAccountManagerDelegateMigrationEnabled()`), która przenosi interfejs `AccountManagerDelegate` na nowy
  kształt. `NexusAccountManagerDelegate` implementuje dzisiejszy interfejs; po włączeniu funkcji w kolejnej wersji Chromium
  (albo jej usunięciu razem ze starym interfejsem) klasa przestanie się kompilować lub konta przestaną działać. Przy każdym
  przejściu na nową wersję (`update-chromium.py`) sprawdzić stan tej funkcji i zmiany `AccountManagerDelegate`.
- **`nonce`.** Rdzeń wysyła `nonce` w żądaniu autoryzacji i porównuje go z wartością w `id_token`; brak `id_token` albo
  niezgodny `nonce` kończy się odrzuceniem odpowiedzi bez zapisu tokenów. Sprawdzenie na urządzeniu czeka na budowę (B-10).

## Etap C — dystrybucja (skrypty)
- Dwa klucze, generowane na `danaco-nexus` (`keytool -genkeypair -alias nexusone -keyalg RSA -keysize 4096 -validity 9125
  -storetype PKCS12`), hasła w plikach `root:admin 0640`: **klucz wydania** (`android-apk.p12`, `android-apk-haslo`) podpisuje APK z
  serwera aktualizacji, **klucz wysyłkowy** (`android-upload.p12`, `android-upload-haslo`) podpisuje AAB dla Google Play
  (Play App Signing podpisuje to, co instalują użytkownicy). Katalog: `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/`.
- `scripts/package-android.sh [--require-signature] <wariant> [katalog]`: `apksigner` (APK) i `jarsigner` (AAB), sumy SHA-256;
  bez kluczy pliki kopiuje niepodpisane z ostrzeżeniem (kod 3 z `--require-signature`).
- `scripts/publish-play.sh <aab> [ścieżka] [status]`: `fastlane supply`, domyślnie ścieżka `internal` i wersja robocza;
  na inne ścieżki tylko wersje robocze. Klucz konta usługi API Google Play: `google-play-konto.json` (ścieżka z
  `NEXUS_ONE_PLAY_KEY`). Wydanie użytkownikom to decyzja właściciela w Play Console (`/wydanie`).
- `assetlinks.json`: opis dla repozytorium Nexusa w `docs/integration/android-assetlinks.md` (nie edytowane tu).
- Własny APK z serwera aktualizacji (`/repo/android/`): plik podpisany kluczem wydania; **skrypt publikacji i wpis w
  `wydania.json` nie są napisane** (zależą od układu strony produktu, NO-010). Brak aktualizacji automatycznych poza Play.

Zasoby od właściciela: konto Google Play Developer dla pakietu `pl.danaco.nexusone`, zgoda na wygenerowanie dwóch kluczy,
konto usługi API z uprawnieniem wydawania (`BLOCKERS.md`, B-10).
