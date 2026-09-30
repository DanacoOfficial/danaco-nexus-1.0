---
name: sdk
description: Android SDK — build-tools (aapt2, d8, apksigner, zipalign, aidl), platform-tools (adb, fastboot) i cmdline-tools. Sięgaj po ten skill zawsze, gdy trzeba zdiagnozować/zainstalować APK na urządzeniu Android (`adb`), podpisać albo zweryfikować podpis APK (`apksigner`), sprawdzić wyrównanie/metadane APK (`zipalign`, `aapt2 dump badging`), albo gdy zadanie dotyczy budowy/dystrybucji aplikacji Android Danaco (np. `nexus-android.apk`). NIE uruchamiaj `sdkmanager` na tym serwerze — jest przestarzały i przy pierwszym wywołaniu automatycznie pobiera z sieci NOWE narzędzie „Android CLI” z własnym JRE (ok. 250 MB do `~/.android/`), czego nie da się uniknąć samą flagą; sprawdzaj zainstalowane pakiety bezpośrednio przez `ls` w katalogach SDK (patrz sekcja 2) zamiast przez `sdkmanager --list_installed`.
---

# sdk (Android SDK) — build-tools, platform-tools, cmdline-tools

## 1. Do czego służy, mocne strony, kiedy NIE używać

Android SDK to zestaw narzędzi Google do budowy, podpisywania, pakowania i diagnostyki aplikacji
Android — nie jedno polecenie, tylko katalog z kilkunastoma niezależnymi programami. Na tym serwerze
zainstalowane komponenty: **platform-tools** (`adb` 1.0.41 / silnik 37.0.1, `fastboot` 37.0.1),
**build-tools** w wersjach **35.0.0** i **36.0.0** (`aapt`, `aapt2`, `d8`, `apksigner`, `zipalign`,
`aidl`), **platforms/android-36**, **cmdline-tools/latest** (`sdkmanager` — PRZESTARZAŁY, patrz sekcja 2).

**Mocne strony konkretnie istotne dla pracy agenta na Danaco:**
- **`adb`** — most do fizycznego/emulowanego urządzenia Android: instalacja APK, logi na żywo (`logcat`),
  diagnostyka (`shell`, `dumpsys`), zrzuty ekranu urządzenia — niezastąpione przy testowaniu aplikacji
  klienckiej Danaco na realnym telefonie.
- **`apksigner`** — jedyny wspierany sposób podpisywania/weryfikacji APK zgodnie z aktualnymi schematami
  Androida (v2/v3/v3.1/v4); sprawdzone na realnym pliku produkcyjnym Danaco
  (`nexus-android.apk`, 12,5 MB) — podpis v2 zweryfikowany poprawnie, potem APK przepisany nowym kluczem
  testowym i zweryfikowany ponownie ze schematem v3 (przy resign apksigner sam dobiera najwyższy
  wspierany schemat dla podanego klucza/algorytmu).
- **`zipalign`** — sprawdza/wymusza wyrównanie danych wewnątrz archiwum APK do granic 4 bajtów (wymóg
  wydajnościowy systemu Android przy mapowaniu zasobów do pamięci) — sprawdzone: istniejący APK Danaco
  przeszedł kontrolę `-c` bez zastrzeżeń (`Verification successful`).
- **`aapt2 dump badging`** — czyta metadane APK bez instalowania go na urządzeniu: nazwa pakietu, wersja,
  minimalna/docelowa wersja SDK, lista uprawnień — sprawdzone na `nexus-android.apk`: `pl.danaco.nexus`,
  `minSdkVersion 29`, `targetSdkVersion 36`, lista uprawnień (INTERNET, RECORD_AUDIO, FOREGROUND_SERVICE...).
- **`keytool`** (JDK, nie sam Android SDK, ale nierozłącznie z nim używany) — generowanie magazynu kluczy
  (`.keystore`) do podpisywania APK — sprawdzone: klucz RSA 2048-bit wygenerowany lokalnie bez sieci.

**Kiedy NIE używać / czym zastąpić:**
- **Do budowy pełnej aplikacji Flutter/natywnej od zera** — ten skill dotyczy narzędzi SDK niskiego
  poziomu (podpisywanie, diagnostyka, metadane); do budowy aplikacji z kodu Dart/Flutter użyj **`flutter`**
  (osobny skill), które samo wywołuje potrzebne narzędzia SDK w tle.
- **`sdkmanager` do sprawdzenia/instalacji pakietów** — patrz ostrzeżenie we frontmatterze; automatyczny,
  niekontrolowany pobór ok. 250 MB przy pierwszym wywołaniu na tym serwerze (sprawdzone w próbie:
  katalog `~/.android/cli/bundles/.../main.jar` + wbudowane JRE). Na serwerze produkcyjnym z dyskiem
  zajętym w 91–92% i piaskownicą ograniczającą sieć to niepożądany, trudny do przewidzenia efekt uboczny
  pojedynczego polecenia diagnostycznego.
- **Do testów bez fizycznego/emulowanego urządzenia** — `adb`/`fastboot` wymagają realnego celu
  (urządzenie USB albo emulator uruchomiony osobno); na tym serwerze (sprawdzone: `adb devices` zwraca
  pustą listę) nie ma podłączonego urządzenia — polecenia instalacji/logcat można tylko przygotować i
  udokumentować składnię, nie wykonać end-to-end bez fizycznego telefonu podłączonego do tej maszyny.

## 2. Uruchamianie na serwerze Nexusa

```
/danaco/programy/kod/android/sdk/platform-tools/adb version
# Android Debug Bridge version 1.0.41, Version 37.0.1-15733141
```
`adb` jest w PATH bezpośrednio. Pozostałe narzędzia SDK wymagają pełnej ścieżki (nie są dodane do PATH
z automatu) — cały SDK leży pod `/danaco/programy/kod/android/sdk/`:

| Narzędzie | Ścieżka |
|---|---|
| `adb` | `/danaco/programy/kod/android/sdk/platform-tools/adb` |
| `fastboot` | `/danaco/programy/kod/android/sdk/platform-tools/fastboot` |
| `aapt2` | `/danaco/programy/kod/android/sdk/build-tools/36.0.0/aapt2` |
| `apksigner` | `/danaco/programy/kod/android/sdk/build-tools/36.0.0/apksigner` |
| `zipalign` | `/danaco/programy/kod/android/sdk/build-tools/36.0.0/zipalign` |
| `d8` | `/danaco/programy/kod/android/sdk/build-tools/36.0.0/d8` |
| `aidl` | `/danaco/programy/kod/android/sdk/build-tools/36.0.0/aidl` |
| `keytool` (JDK) | `/danaco/programy/kod/java/jdk-21/bin/keytool` |

**Zmienna `ANDROID_HOME`/`ANDROID_SDK_ROOT`** — ustaw na `/danaco/programy/kod/android/sdk`
przy narzędziach spoza samego SDK, które go oczekują (np. Gradle, Flutter): `export
ANDROID_HOME=/danaco/programy/kod/android/sdk`. Narzędzia `apksigner`/`aapt2`/`zipalign` używane bezpośrednio
NIE wymagają tej zmiennej — działają samodzielnie po podaniu pełnej ścieżki.

**`apksigner` (napisany w Javie) wymaga `JAVA_HOME` wskazującego JDK 21** (zgodnie z `/danaco/programy/INDEKS.md`:
„JDK 17 odpada jako dubel, wymagany przez Gradle/Android”):
```bash
JAVA_HOME=/danaco/programy/kod/java/jdk-21 /danaco/programy/kod/android/sdk/build-tools/36.0.0/apksigner ...
```

**Sprawdzenie zainstalowanych komponentów BEZ `sdkmanager`:**
```bash
ls /danaco/programy/kod/android/sdk/build-tools/    # 35.0.0, 36.0.0
ls /danaco/programy/kod/android/sdk/platforms/      # android-36
```
Bezpieczna, w pełni offline metoda — zero ryzyka przypadkowego pobrania narzędzi z sieci.

## 3. Przegląd poleceń istotnych w praktyce

| Polecenie | Działanie |
|---|---|
| `adb devices` | Lista podłączonych urządzeń/emulatorów — pusta lista, jeśli nic nie jest podłączone (stan na tym serwerze). |
| `adb install [-r] APK` | Instaluje APK na podłączonym urządzeniu (`-r` = zastąp istniejącą instalację, zachowując dane). |
| `adb uninstall PAKIET` | Odinstalowuje aplikację po nazwie pakietu (np. `pl.danaco.nexus`). |
| `adb logcat` | Strumień logów systemowych urządzenia na żywo — filtrowanie: `adb logcat -s TAG` albo `adb logcat *:E` (tylko błędy). |
| `adb shell` | Powłoka na urządzeniu (albo pojedyncze polecenie: `adb shell dumpsys battery`). |
| `adb push`/`adb pull` | Kopiowanie plików między maszyną a urządzeniem. |
| `fastboot devices` | Lista urządzeń w trybie fastboot (bootloader) — inny tryb niż zwykły `adb` (urządzenie musi być uruchomione w tym trybie). |
| `apksigner sign --ks KEYSTORE --ks-pass pass:HASŁO APK` | Podpisuje APK podanym magazynem kluczy. |
| `apksigner verify --verbose APK` | Sprawdza, którymi schematami (v1–v4) APK jest podpisany i czy podpis jest poprawny. |
| `zipalign -c -v 4 APK` | Sprawdza wyrównanie (bez modyfikacji) — `4` to standardowe wyrównanie 4-bajtowe wymagane przez Android. |
| `zipalign -f 4 WEJŚCIE.apk WYJŚCIE.apk` | Wymusza wyrównanie, zapisując nowy plik (potrzebne PRZED podpisaniem finalnym kluczem — kolejność: zbuduj → zwyrównaj → podpisz). |
| `aapt2 dump badging APK` | Metadane pakietu: nazwa, wersja, min/target SDK, uprawnienia, ikona, orientacja. |
| `aapt2 version` | Wersja narzędzia. |
| `d8 --output KATALOG plik.class...` | Kompiluje bajtkod Java (`.class`) do formatu DEX (Dalvik Executable) używanego przez Androida. |
| `keytool -genkeypair -keystore PLIK.keystore ...` | Generuje nowy magazyn kluczy do podpisywania (JDK, nie sam SDK). |
| `keytool -list -v -keystore PLIK.keystore` | Wypisuje szczegóły certyfikatu w magazynie kluczy (odcisk SHA-256 do rejestracji w konsolach deweloperskich). |

## 4. Przepisy krok po kroku (przetestowane na serwerze)

Do testów użyto
**realnego, istniejącego pliku produkcyjnego Danaco** (APK pakietu `pl.danaco.nexus`, 12,5 MB) —
bez modyfikacji oryginału (praca na kopii).

Przepisy z linią „Wynik próby" zostały faktycznie uruchomione na tym serwerze w tej sesji; pozostałe
(9–12) to udokumentowane wzorce poleceń, nieprzetestowane osobnym uruchomieniem — rozróżniaj je po
obecności tej linii.

### Przepis 1 — sprawdzić wersje narzędzi przed diagnozowaniem problemu ze zgodnością

```bash
adb version
fastboot --version
aapt2 version
JAVA_HOME=/danaco/programy/kod/java/jdk-21 apksigner --version   # (pełna ścieżka do binarium)
```
Wynik próby: `adb` 1.0.41 (silnik 37.0.1), `fastboot` 37.0.1, `aapt2` 2.20-13193326, `apksigner` 0.9.
Zawsze pierwszy krok przy podejrzeniu niezgodności wersji (np. APK zbudowany nowszym `targetSdkVersion`
niż wspiera zainstalowany `build-tools`).

### Przepis 2 — sprawdzić metadane istniejącego APK bez instalowania go

```bash
aapt2 dump badging nexus-android.apk
```
Wynik próby (na realnym APK Danaco):
```
package: name='pl.danaco.nexus' versionCode='1' versionName='1.0.0' ...
minSdkVersion:'29'
targetSdkVersion:'36'
uses-permission: name='android.permission.INTERNET'
uses-permission: name='android.permission.RECORD_AUDIO'
... (11 uprawnień łącznie)
```
Pierwszy krok przy każdej pracy z gotowym plikiem APK (od klienta, z poprzedniej wersji projektu) —
potwierdza nazwę pakietu, docelowe wersje Androida i pełną listę żądanych uprawnień bez instalowania
na urządzeniu.

### Przepis 3 — sprawdzić wyrównanie APK (wymóg wydajnościowy Androida)

```bash
zipalign -c -v 4 nexus-android.apk
```
Wynik próby: lista wszystkich wpisów archiwum z adnotacją `(OK)`/`(OK - compressed)`, zakończona
`Verification successful` — potwierdza, że plik jest gotowy do dystrybucji pod względem wyrównania,
bez potrzeby przetwarzania. Jeśli plik NIE przechodzi tej kontroli (typowo po ręcznej edycji archiwum
ZIP narzędziami spoza łańcucha budowania Android), napraw przez `zipalign -f 4 wejście.apk wyjście.apk`
PRZED podpisaniem — modyfikacja archiwum po podpisaniu unieważnia podpis.

### Przepis 4 — zweryfikować, jakimi schematami APK jest podpisany

```bash
JAVA_HOME=/danaco/programy/kod/java/jdk-21 apksigner verify --verbose nexus-android.apk
```
Wynik próby: `Verifies`, `Verified using v2 scheme: true`, pozostałe schematy (v1, v3, v3.1, v4) —
`false`, `Number of signers: 1`. Do publikacji w Google Play wymagany jest co najmniej schemat v2;
brak żadnego `true` w wyniku oznacza plik niepodpisany albo z uszkodzonym podpisem — nie nadaje się do
instalacji na urządzeniach z nowszym Androidem bez ponownego podpisania.

### Przepis 5 — wygenerować klucz testowy do podpisywania (bez sieci)

```bash
keytool -genkeypair -v -keystore debug.keystore -storepass android \
  -alias androiddebugkey -keypass android -keyalg RSA -keysize 2048 \
  -validity 10000 -dname "CN=Danaco Debug,O=Danaco,C=PL"
```
Wynik próby: magazyn kluczy 2666 bajtów wygenerowany lokalnie w ułamku sekundy, bez kontaktu z siecią.
**Ten konkretny klucz (hasło `android`, alias `androiddebugkey`) to standardowy klucz debug Android
Studio** — dobry do testów lokalnych, NIGDY do publikacji produkcyjnej (hasło jest publicznie znane,
powtórzone w każdej instalacji Android Studio na świecie). Do klucza produkcyjnego Danaco użyj silnego,
unikalnego hasła i przechowuj magazyn kluczy poza repozytorium kodu (nigdy nie commituj `.keystore` do gita).

### Przepis 6 — podpisać (przepisać) istniejący APK nowym kluczem

```bash
cp nexus-android.apk test.apk
JAVA_HOME=/danaco/programy/kod/java/jdk-21 apksigner sign \
  --ks debug.keystore --ks-pass pass:android --key-pass pass:android \
  --ks-key-alias androiddebugkey test.apk
apksigner verify test.apk
```
Wynik próby: podpisywanie zakończone bez błędu (brak wyjścia = sukces dla `sign`), weryfikacja
potwierdziła `Verifies`, tym razem `Verified using v3 scheme: true` (apksigner sam dobrał wyższy
schemat dopasowany do algorytmu/rozmiaru nowego klucza), plus dodatkowy plik `test.apk.idsig`
(sygnatura schematu v4, osobny plik towarzyszący APK — wymagany przy niektórych metodach instalacji
przyrostowej). **Uwaga:** przepisanie APK cudzym/testowym kluczem unieważnia oryginalny podpis produkcyjny
— rób to WYŁĄCZNIE na kopii do celów testowych, nigdy na pliku przeznaczonym do dystrybucji pod
oryginalną tożsamością wydawcy.

### Przepis 7 — sprawdzić odcisk certyfikatu (do rejestracji w konsoli deweloperskiej/Firebase)

```bash
keytool -list -v -keystore debug.keystore -storepass android -alias androiddebugkey | grep -A1 "SHA256:"
```
Odcisk SHA-256 certyfikatu podpisującego jest wymagany przy konfiguracji usług powiązanych z
konkretnym podpisem aplikacji (Firebase Cloud Messaging, Google Sign-In, App Links/Digital Asset Links)
— zawsze z magazynu kluczy faktycznie użytego do podpisania publikowanej wersji, nie z klucza debug.

### Przepis 8 — spróbować zainstalować APK na urządzeniu (składnia, bez fizycznego urządzenia)

```bash
adb devices                       # sprawdź, czy cokolwiek jest podłączone
adb install -r nexus-android.apk  # -r: zastąp istniejącą instalację
```
Wynik próby: `adb devices` zwróciło pustą listę (brak podłączonego sprzętu na tym serwerze), próba
`install` zakończyła się `adb: no devices/emulators found`. **To oczekiwany wynik na serwerze bez
fizycznego Androida** — pełne przetestowanie instalacji wymaga podłączenia realnego urządzenia przez
USB (z włączonym debugowaniem USB) albo uruchomienia emulatora (na tym serwerze bez GPU/KVM emulator
Android byłby bardzo wolny albo niedostępny — nie testowane w tym skillu).

### Przepis 9 — logi urządzenia z filtrem (diagnostyka awarii aplikacji)

```bash
adb logcat -s "pl.danaco.nexus:*" "AndroidRuntime:E"
```
Wzorzec do przechwycenia logów TYLKO z danej aplikacji i błędów krytycznych czasu wykonania
(`AndroidRuntime:E` łapie nieprzechwycone wyjątki kończące aplikację) — bez filtra `logcat` zalewa
terminal logami wszystkich procesów systemu jednocześnie, praktycznie nieczytelnie.

### Przepis 10 — diagnostyka stanu urządzenia (bateria, pamięć, wersja systemu)

```bash
adb shell getprop ro.build.version.release   # wersja Androida na urządzeniu
adb shell dumpsys battery                    # stan baterii
adb shell dumpsys meminfo pl.danaco.nexus    # zużycie pamięci przez konkretną aplikację
```
Podstawowy zestaw poleceń diagnostycznych przy zgłoszeniu „aplikacja się zawiesza/zużywa dużo baterii”
na konkretnym urządzeniu klienta.

### Przepis 11 — porównanie wersji APK przed i po zmianie (regresja rozmiaru/uprawnień)

```bash
aapt2 dump badging stara-wersja.apk > stare-metadane.txt
aapt2 dump badging nowa-wersja.apk > nowe-metadane.txt
diff stare-metadane.txt nowe-metadane.txt
```
Szybki sposób sprawdzenia, czy nowa wersja aplikacji przypadkiem nie zyskała nowego uprawnienia
(wymaga świadomej zgody) albo nie zmieniła `minSdkVersion`/`targetSdkVersion` w sposób wykluczający
starsze urządzenia klientów bez wyraźnej decyzji.

### Przepis 12 — bezpieczne sprawdzenie zainstalowanych komponentów SDK (bez `sdkmanager`)

```bash
ls /danaco/programy/kod/android/sdk/build-tools/
ls /danaco/programy/kod/android/sdk/platforms/
ls /danaco/programy/kod/android/sdk/cmdline-tools/
```
Wynik próby: `build-tools/` → `35.0.0`, `36.0.0`; `platforms/` → `android-36`. Zero ryzyka sieciowego/
dyskowego efektu ubocznego — patrz sekcja 5, kluczowa pułapka `sdkmanager`.

## 5. Jakość, wydajność, limity i pułapki

- **KLUCZOWA PUŁAPKA — `sdkmanager` automatycznie pobiera nowe narzędzie z sieci.** Sprawdzone w tej
  sesji: samo wywołanie `sdkmanager --list_installed` wypisało ostrzeżenie o przestarzałości i —
  BEZ pytania o potwierdzenie — pobrało i rozpakowało „Android CLI” (nowe narzędzie zastępujące
  `sdkmanager`, z własnym wbudowanym JRE) do `~/.android/cli/` i `~/.android/bin/`, zajmując **ok.
  250 MB** na dysku serwera zajętym w 91–92%. Nie ma znanej flagi wyłączającej to zachowanie przy
  pierwszym użyciu. **Nie uruchamiaj `sdkmanager` na tym serwerze** — do sprawdzenia zainstalowanych
  komponentów użyj bezpośredniego `ls` (przepis 12); do zarządzania pakietami SDK (instalacja nowych
  wersji build-tools/platform) skonsultuj się z operatorem serwera przed jakimkolwiek wywołaniem tego
  narzędzia, bo zmienia stan poza katalogiem projektu w sposób trudny do przewidzenia z góry.
- **Wydajność:** wszystkie narzędzia CLI (aapt2, apksigner, zipalign, adb) działają na pojedynczym
  pliku APK (12,5 MB w próbach) w czasie poniżej kilku sekund — lekkie operacje, `nice`/`timeout`
  niepotrzebne dla pojedynczych plików tej wielkości.
- **Pułapka — kolejność operacji przy budowaniu APK ręcznie:** zbuduj → **`zipalign` PRZED**
  `apksigner sign` (nie po) — modyfikacja archiwum (w tym samo wyrównanie) PO podpisaniu unieważnia
  podpis. Jeśli oba kroki są potrzebne na już podpisanym pliku, kolejność musi być: rozpakuj/przebuduj →
  zwyrównaj → podpisz od nowa (dokładnie tak, jak w przepisie 6, gdzie resign nastąpił na już
  wyrównanym pliku bez ponownego `zipalign`, bo modyfikacja dotyczyła tylko podpisu, nie zawartości).
- **Pułapka — `JAVA_HOME` dla `apksigner`/`keytool`.** Bez wskazania JDK 21 narzędzia oparte na Javie
  mogą sięgnąć po niewłaściwą/domyślną instalację Javy w systemie — zawsze jawnie `JAVA_HOME=/danaco/
  programy/jdk-21`.
- **Limit — brak fizycznego/emulowanego urządzenia na tym serwerze** — przepisy `adb install`/`logcat`/
  `shell` udokumentowane składniowo, ale nie w pełni przetestowane end-to-end (sprawdzone tylko, że
  `adb` poprawnie rozpoznaje brak urządzenia, nie zawiesza się i nie fałszuje sukcesu).
- **Klucz debug Android Studio (hasło `android`) nigdy do produkcji** — patrz przepis 5.
- **Nigdy nie commituj magazynu kluczy produkcyjnego do repozytorium** — przechowuj poza gitem, z
  ograniczonym dostępem, zgodnie z ogólnymi zasadami bezpieczeństwa sekretów Danaco.

## 6. Łączenie z innymi programami serwera

- **`flutter`/`dart`** — budowa aplikacji Android z kodu Flutter; wewnętrznie wywołuje `aapt2`/`d8`/
  `apksigner`/`zipalign` z tego samego SDK — ten skill dotyczy bezpośredniego, niskopoziomowego użycia
  tych samych narzędzi poza pełnym potokiem budowania Fluttera.
- **`java`/`jdk-21`** — `apksigner`/`keytool` (część JDK) wymagają jawnego `JAVA_HOME` wskazującego
  na `/danaco/programy/kod/java/jdk-21`.
- **`gradle`** (jeśli obecny w projekcie klienta) — typowy system budowania aplikacji Android natywnych,
  konfiguruje się przez `ANDROID_HOME` wskazujący na ten sam SDK.
- **`exiftool`/`unzip`** — inspekcja zawartości archiwum APK (to zwykły ZIP) narzędziami ogólnego
  przeznaczenia, gdy `aapt2 dump` nie wystarcza (np. podgląd konkretnego zasobu binarnego wewnątrz).

## 7. Weryfikacja wyniku

1. **`aapt2 dump badging`** — potwierdza nazwę pakietu, wersję i uprawnienia PRZED dystrybucją.
2. **`zipalign -c -v 4`** → `Verification successful` — plik gotowy strukturalnie.
3. **`apksigner verify --verbose`** → `Verifies` i co najmniej jeden schemat `true` (najlepiej v2 lub
   wyżej) — plik gotowy do instalacji na urządzeniach docelowych.
4. **Instalacja na realnym/emulowanym urządzeniu** (poza zasięgiem tego serwera bez podłączonego
   sprzętu) — ostateczne potwierdzenie działania przed przekazaniem klientowi.
5. **`keytool -list -v`** na finalnym magazynie kluczy — potwierdzenie, że odcisk certyfikatu zgadza
   się z tym zarejestrowanym w usługach powiązanych (Firebase, Google Play Console).

## 8. Licencja

Android SDK (platform-tools, build-tools, cmdline-tools) jest udostępniany przez Google na warunkach
**Android Software Development Kit License Agreement** — bezpłatna licencja pozwalająca na budowę i
dystrybucję aplikacji komercyjnych, ale to NIE licencja open source w klasycznym sensie (ograniczenia
dotyczące modyfikacji/redystrybucji samego SDK) — pełny tekst: https://developer.android.com/studio/terms.
Bezpieczne w typowym użyciu (budowa i podpisywanie własnych aplikacji), bez potrzeby dodatkowych opłat.

## Polecenie fastboot

`fastboot` 37.0.1 (`/danaco/programy/kod/android/sdk/platform-tools/fastboot`, nakładka w `/danaco/programy/bin/fastboot`) rozmawia z telefonem uruchomionym w trybie bootloadera przez USB albo sieć. Na serwerze nie ma podłączonego urządzenia, więc `fastboot devices` zwraca pustą listę (kod 0), a `fastboot --version` wypisuje wersję i ścieżkę instalacji.

| Grupa | Polecenia |
|---|---|
| odczyt (bezpieczne) | `devices`, `getvar all`, `getvar NAZWA`, `--version` |
| flashowanie (zmienia urządzenie) | `flash PARTYCJA PLIK`, `flashall`, `update ZIP` |
| bootloader (może wymazać dane) | `flashing unlock`, `flashing lock`, `erase PARTYCJA`, `-w` |
| restart | `reboot`, `reboot bootloader` |

Polecenia z drugiej i trzeciej grupy zmieniają telefon nieodwracalnie – wolno je uruchamiać wyłącznie na wyraźne polecenie właściciela urządzenia, po sprawdzeniu `getvar product` i kopii danych. Bez urządzenia można je tylko opisać, nie sprawdzić.
