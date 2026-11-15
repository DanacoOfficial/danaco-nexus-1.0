<!-- Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official -->
# Nexus One — Android: plan i stan

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-11-15 |

**Informacje szczegółowe dokumentu:**

| | |
|---|---|
| **Tytuł** | Android: plan i stan |
| **Klasa dokumentu** | Stan wdrożenia |
| **Odbiorcy** | deweloper · wydawca przeglądarki · właściciel produktu |
| **Przeznaczenie** | Opisuje zakres Androida „rdzeń i usługi”, stan kodu i skryptów budowy, logowania, Sync, ekranów i dystrybucji oraz listę tego, czego bez budowy nie sprawdzono. |
| **Zakres** | budowa rdzenia, punkty styku łatek z Androidem, usługi Nexusa w aplikacji, dystrybucja przez Google Play i własny APK, elementy niesprawdzone, ryzyka |
| **Poza zakresem** | pozostałe platformy — [Stan weryfikacji](validation/gates.md); plik `assetlinks.json` — [Android App Links](integration/android-assetlinks.md) |
| **Dokument nadrzędny** | [Dokumentacja Nexus One](README.md) |
| **Dokumenty powiązane** | [Decyzje właściciela z 30.09.2026](adr/0040-owner-decisions-2026-09-30.md) · [Android App Links](integration/android-assetlinks.md) · [Raport konfliktów łatek: Chromium 157.0.8103.78](wydania/chromium-157.0.8103.78-konflikty.md) · [Blokady](../BLOCKERS.md) |
| **Źródła normatywne** | `przegladarka/build/args/android.gni` · `przegladarka/browser/android/` · `przegladarka/patches/200-android-account.patch` · `przegladarka/scripts/package-android.sh` · `przegladarka/scripts/publish-play.sh` · `infrastruktura/deploy/publish-android.sh` |
| **Zasada nadrzędna** | Rdzeń konta, logowanie, ekrany i skrypty dystrybucji (podpis, Google Play, publikacja APK na serwer) są w kodzie i skryptach; nic nie zbudowano ani nie uruchomiono (żadnej budowy Androida, emulatora ani urządzenia). |

---

## Spis treści

1. [Stan](#1-stan)
2. [Budowa rdzenia](#2-budowa-rdzenia)
   - [2.1 Punkty styku łatek z budową Androida](#21-punkty-styku-łatek-z-budową-androida)
3. [Usługi Nexusa w aplikacji](#3-usługi-nexusa-w-aplikacji)
   - [3.1 Rdzeń konta](#31-rdzeń-konta)
   - [3.2 Logowanie](#32-logowanie)
   - [3.3 Sync z tokenem Home](#33-sync-z-tokenem-home)
   - [3.4 Ekrany asystenta i plików](#34-ekrany-asystenta-i-plików)
4. [Dystrybucja (skrypty)](#4-dystrybucja-skrypty)
5. [Czego nie sprawdzono](#5-czego-nie-sprawdzono)
6. [Ryzyka](#6-ryzyka)

---

## 1. Stan

Stan z 2026-10-11: usługi Nexusa (rdzeń konta, logowanie, Sync, ekrany) i dystrybucja (skrypty) są w kodzie i skryptach; nic nie zbudowano ani nie uruchomiono. Budowa rdzenia wymaga
pobrania zależności Androida i budowy; polecenia opisuje rozdział „Budowa rdzenia”. Zakres Androida: „rdzeń i usługi”, dystrybucja przez Google Play i własny APK
([Decyzje właściciela z 30.09.2026](adr/0040-owner-decisions-2026-09-30.md)).

---

## 2. Budowa rdzenia

Gotowe w repozytorium: `build/args/android.gni` (kanał `stable`, pakiet `pl.danaco.nexusone`), `android-arm64.gn` i `android-x64.gn`, nazwa „Nexus One” i ikony
(`overrides/chrome/android/java/res_chromium_base/`, `scripts/android-icons.py`), kod Nexus zależny od Views wyłączony poza Androidem (tabela w podrozdziale „Punkty styku łatek z budową Androida”). Cele: `chrome_public_apk` (plik własny) i
`chrome_public_bundle` (AAB do Google Play). Celów trichrome nie używa się: mają pliki oczekiwań manifestu, które łamią dopisane aktywności (`chrome_public_apk` i `chrome_public_bundle` ich nie mają).

Budowa jest zadaniem administratora (pobranie około 40 GB i godziny budowy; nie była uruchomiana):

```bash
cd /danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/internal-repositories/nexus-one/przegladarka
NEXUS_TARGET_OS=linux,win,android scripts/sync.sh      # gclient sync z zależnościami Androida (SDK, NDK, AFDO)
scripts/apply-patches.sh                                # w tym łatka 200 (cele GN, manifest) i 090
scripts/build.sh android-arm64 chrome_public_apk chrome_public_bundle
scripts/package-android.sh android-arm64 ../dist        # podpis: rozdział „Dystrybucja (skrypty)”
```

Drzewo robocze zakładane przez `chromium-drzewo` korzysta ze wspólnych źródeł `kod/chromium/<wersja>`; zależności Androida muszą być w tych źródłach (ten sam `gclient sync` z `android` w
`target_os` w katalogu źródeł).

### 2.1 Punkty styku łatek z budową Androida

| Łatka | Plik upstream | Na Androidzie |
|---|---|---|
| `010` | `chrome/browser/ui/BUILD.gn` | źródła `//nexus/browser/ui` dopięte w gałęzi `!is_android`, bez zmian |
| `010` | `browser_prefs.cc` | rejestracja preferencji z `//nexus/browser` (wspólna), w tym `nexus.account.browser_session` |
| `090` | `chrome_content_browser_client.cc` | `NexusSignInThrottle` Androida (`//nexus/browser/android`) zamiast komputerowego; `NexusProtectionThrottle` i filtr godzin dostępu tylko poza Androidem |
| `160` | `profile_impl.cc` | dostawca zasad profilu Nexus tylko poza Androidem (zasady konta na Androidzie nie działają: `ProfilePolicyProvider::ForProfile` zwraca pustą wartość) |
| `170` | pakiet startowy wyszukiwarek | Android sam wyłącza wpis `@gemini` i `@nexus` (`template_url_service_android.cc`) |
| `045` | `search.cc` | nowa karta Nexus (`chrome://nexus-newtab`) tylko na komputerze; Android ma własną stronę nowej karty |
| `040`, `100`, `110`, `130`, `140`, `150` | Views, pasek narzędzi, start | nie budują się na Androidzie |
| `080`, `120`, `180` | aktualizator, instalator Windows | nie dotyczą Androida (aktualizacje przez Google Play albo ręcznie) |
| `200` | `chrome/android/BUILD.gn`, `AndroidManifest.xml`, `chrome/browser/android/BUILD.gn` | `//nexus/browser/android:java` w `chrome_java`, `:screens_java` w `chrome_all_java`, cztery aktywności w manifeście, źródła natywne w `//chrome/browser/android` |

---

## 3. Usługi Nexusa w aplikacji

### 3.1 Rdzeń konta

`NexusAccountCore` (`browser/account/nexus_account_core.{h,cc}`) nie zależy od `//chrome/browser/ui` ani od `Profile`: kolejka tokenów, rotacja tokenu odświeżania, wymiana kodu, wymiana na sesję
przeglądarki (fasada konta Nexus One), zasady profilu. Platforma dostarcza: preferencje, fabrykę ładowania adresów, `TokenSealer` (zapieczętowanie tokenów kluczem poza profilem), klienta OIDC i delegata
(`HasBrowserAccount`, `SignInBrowserAccount`, `SignOutBrowserAccount`). Komputer: cienka `NexusAccountService` (`OSCrypt`, `IdentityManager`) z interfejsem bez zmian i testami `NexusAccountBrowserTest` bez zmian.
Android: `NexusAccountServiceAndroid` (`browser/android/`). Testy jednostkowe rdzenia (`nexus_account_core_unittest.cc`, `TestURLLoaderFactory`) i klienta OIDC (`nexus_oidc_unittest.cc`) są napisane i nieuruchomione.

### 3.2 Logowanie

Klient `nexus-one-android`, powrót `<wystawca>/oauth/nexus-one/android`, PKCE S256; `nonce` jest wysyłany jak na komputerze, a po wymianie kodu rdzeń odrzuca `id_token` bez zgodnego `nonce`
(`nexus_account_core.cc`, `OnCodeExchanged`; kod wspólny z komputerem, niesprawdzony na urządzeniu; `nexus_oidc` jest wspólny, a klient to parametr `OidcClient`). Fasada Sync już dopuszcza `nexus-one-android`
(`NEXUS_HOME_CLIENT_IDS`); klient musi być zarejestrowany w Nexus Home (zespół Nexus Home; sprawdzić, zanim ruszy próba na urządzeniu).

| Krok | Działanie |
|---|---|
| 1 | `NexusSignIn.start` otwiera stronę logowania Home w Custom Tab tej samej aplikacji (`setPackage`) |
| 2 | powrót na adres wywołania łapie `NexusSignInThrottle` (łatka `090`): oddaje kod rdzeniowi, przerywa nawigację, a kod Java zamyka kartę |
| 3 | gdy system przekaże link aplikacji (App Link, [Android App Links](integration/android-assetlinks.md)), `NexusSignInCallbackActivity` przekazuje go do przeglądarki aplikacji, więc dalej działa ten sam przechwyt |

### 3.3 Sync z tokenem Home

Po wymianie kodu rdzeń wymienia token Home na sesję fasady konta Nexus One (RFC 8693, `/oauth2/v4/token`, jak na komputerze). Android pobiera tokeny tożsamości od menedżera kont, a nie z tokenu odświeżania
w profilu, więc token sesji (stały, bez rotacji) rdzeń trzyma zapieczętowany (`keep_browser_session`), a `NexusAccountManagerDelegate` (`@ServiceImpl(AccountManagerDelegate)`) podaje tożsamości Chromium jedno konto
i tokeny dostępu (`GetBrowserAccessToken`). Konto Chromium jest logowane przez `SigninManager.signin`. Tokeny leżą zapieczętowane kluczem Android Keystore (`NexusKeystore`; `OSCrypt` nie ma na Androidzie
dostawcy klucza).

### 3.4 Ekrany asystenta i plików

Android nie ma panelu bocznego ani WebUI paska, więc ekrany to aktywności aplikacji nad tym samym API Nexusa (`/api/conversations`, `/api/runs/{id}/events`, `/api/cloud/*`): `NexusAssistantActivity`
(rozmowy, historia, incognito, tekst udostępniony z innej aplikacji trafia do pola pytania) i `NexusFilesActivity` (foldery, wysyłanie z telefonu w częściach, zapis do Pobranych, link, kosz, „zapytaj asystenta o plik”).
Wejścia: skróty na ikonie aplikacji (po zalogowaniu, `NexusShortcuts`) i udostępnianie tekstu. Teksty (polski, angielski) pochodzą z `app/strings.json` przez `generate-strings.py` (pola `android`).
Pozycji w menu Chromium nie dodano (wymaga łatki menu i plików oczekiwań). Rejestracja przez Home w przeglądarce telefonu czeka na budowę Androida
([Konto przeglądarki to konto Nexus Home](adr/0072-browser-account-is-the-home-account.md)).

---

## 4. Dystrybucja (skrypty)

| Element | Zasada |
|---|---|
| Klucze | dwa klucze generowane na `danaco-nexus` (`keytool -genkeypair -alias nexusone -keyalg RSA -keysize 4096 -validity 9125 -storetype PKCS12`), hasła w plikach `root:danaco-official 0640` w katalogu sekretów `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/`: klucz wydania (`android-apk.p12`, `android-apk-haslo`) podpisuje APK z serwera aktualizacji, klucz wysyłkowy (`android-upload.p12`, `android-upload-haslo`) podpisuje AAB dla Google Play (Play App Signing podpisuje to, co instalują użytkownicy) |
| Pakowanie | `scripts/package-android.sh [--require-signature] <wariant> [katalog]`: `apksigner` (APK) i `jarsigner` (AAB), sumy SHA-256; bez kluczy kopiuje pliki niepodpisane z ostrzeżeniem (kod 3 z `--require-signature`) |
| Publikacja w Google Play | `scripts/publish-play.sh <aab> [ścieżka] [status]`: `fastlane supply`, domyślnie ścieżka `internal` i wersja robocza; na inne ścieżki tylko wersje robocze; klucz konta usługi API Google Play: `google-play-konto.json` (ścieżka z `NEXUS_ONE_PLAY_KEY`); wydanie użytkownikom to decyzja właściciela w Play Console |
| App Links | opis pliku `assetlinks.json` dla zespołu Nexusa w [Android App Links](integration/android-assetlinks.md) |
| Własny APK | `infrastruktura/deploy/publish-android.sh [--sklep] <przedsionek\|produkcja> <katalog>`: plik podpisany kluczem wydania trafia do `/repo/android/<etap>/` serwera aktualizacji; produkcja przyjmuje tylko certyfikat klucza wydania; wpis `apk` (z sumą) i, po jawnym `--sklep`, wpis `sklep` (adres Google Play) w `wydania.json` na produkcji ([Publikacja pliku APK Androida na serwer i wpis w wykazie pobrań](adr/0077-android-apk-publication.md)); aktualizacji automatycznych poza Google Play nie ma |

Zasoby od właściciela: konto Google Play Developer dla pakietu `pl.danaco.nexusone`, zgoda na wygenerowanie dwóch kluczy, konto usługi API z uprawnieniem wydawania ([Blokady](../BLOCKERS.md)).

---

## 5. Czego nie sprawdzono

Jakiejkolwiek budowy Androida; zgodności nazw w `BUILD.gn` i manifeście z drzewem (poza tym, że łatka `200` nakłada się na pliki 154.0.8037.57, 156.0.8078.25 i 157.0.8103.78, a `gn gen out/android-arm64` przechodzi na 157.0.8103.78); rejestracji JNI; działania Custom Tab
skierowanego do własnej aplikacji; `SigninManager.signin` z kontem spoza Google (konto typu `com.google` bez wpisu w systemowym menedżerze kont); włączenia synchronizacji historii i kart po zalogowaniu;
odpowiedzi `userinfo` i `accountcapabilities` fasady dla tokenów tej sesji (ten sam kod co komputer); skrótów launchera do aktywności niewyeksportowanych; testów Java (sprawdzone tylko `javac` z atrapami zależności).
Strona nowej karty: domyślna strona Chromium bez usług Google; własnej nowej karty Androida nie ma i nie należy do zakresu „rdzeń i usługi” ([Decyzje właściciela z 30.09.2026](adr/0040-owner-decisions-2026-09-30.md)).
Skryptu publikacji APK `publish-android.sh` nie uruchomiono: brak zbudowanego pliku i kluczy.

---

## 6. Ryzyka

- `MigrateAccountManagerDelegate`: Chromium 154, 156 i 157 (157.0.8103.78, raport `update-chromium.py conflicts` z 2026-11-15) mają funkcję `kMigrateAccountManagerDelegate` wyłączoną domyślnie (`AccountManagerDelegate.isAccountManagerDelegateMigrationEnabled()`); przenosi
  ona interfejs `AccountManagerDelegate` na nowy kształt. `NexusAccountManagerDelegate` implementuje dzisiejszy interfejs; po włączeniu funkcji w kolejnej wersji Chromium (albo jej usunięciu razem ze starym interfejsem)
  klasa przestanie się kompilować albo konta przestaną działać. Przy każdym przejściu na nową wersję (`update-chromium.py`) trzeba sprawdzić stan tej funkcji i zmiany `AccountManagerDelegate`.
- `nonce`: rdzeń wysyła `nonce` w żądaniu autoryzacji i porównuje go z wartością w `id_token`; brak `id_token` albo niezgodny `nonce` kończy się odrzuceniem odpowiedzi bez zapisu tokenów. Sprawdzenie na urządzeniu
  czeka na budowę Androida ([Blokady](../BLOCKERS.md)).

---

*Koniec dokumentu. Android: plan i stan — Stan wdrożenia, wersja 1.0, 2026-11-15.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../LICENSE). Kontakt: support@danaco-group.pl*
