---
name: flutter
description: Flutter 3.47 (Dart 3.13) — buduje aplikacje mobilne (Android) i web z jednego kodu źródłowego Dart, z podpiętym Android SDK i JDK. Sięgaj po ten skill, gdy zadanie dotyczy budowy/analizy/testowania aplikacji Flutter Danaco (klient mobilny albo wersja web z tego samego kodu), sprawdzenia jakości kodu Dart (`flutter analyze`), uruchomienia testów widżetów, albo zbudowania statycznej wersji web do wdrożenia. NA TYM SERWERZE `flutter build web` jest lekki i szybki (sprawdzone: ~22 s, wynik 40 MB) — bezpieczny do rutynowego uruchamiania; `flutter build apk`/`flutter run` na urządzeniu Android to znacznie cięższe operacje (pełny Gradle + kompilacja natywna) — traktuj je jak każdy ciężki proces serwera (`nice`/`ionice`/`timeout`, jeden naraz) i ZAWSZE sprzątaj `build/`/`.dart_tool/` (dziesiątki–setki MB) po zakończeniu na dysku zajętym w 91–92%.
---

# flutter — aplikacje mobilne i web z jednego kodu Dart

> **Aktualizacja 30.09.2026.** Plik blokady SDK `/danaco/programy/kod/flutter/bin/cache/lockfile` jest zapisywalny dla każdego konta (prawa o+rw), więc `flutter --version` działa także dla procesów bez grupy `programy-zapis`. Opis błędu blokady niżej jest historyczny.

## 1. Do czego służy, mocne strony, kiedy NIE używać

Flutter to framework Google do budowy aplikacji z jednej bazy kodu w języku Dart, kompilowanej do
natywnego kodu na Androidzie/iOS oraz do JavaScript/Wasm na web — UI renderowany własnym silnikiem
(Skia/Impeller), nie systemowymi widżetami, co daje identyczny wygląd na każdej platformie. Wersja na
serwerze: **Flutter 3.47.5** (kanał stable), **Dart 3.13.4**, **DevTools 2.60.0**.

**Mocne strony potwierdzone na tym serwerze:**
- **Android SDK w pełni podpięty i gotowy** — sprawdzone `flutter doctor -v`: `[✓] Android toolchain
  (Android SDK version 36.0.0)`, „All Android licenses accepted” — budowa/analiza projektów z modułem
  Android działa bez dodatkowej konfiguracji.
- **`flutter create --platforms=web`** — szkielet nowego projektu gotowy w **0,68 s** (sprawdzone),
  z automatycznym pobraniem zależności Dart (`pub get`).
- **`flutter build web` jest lekki na tym serwerze** — sprawdzone: **21,9 s** dla domyślnego szablonu
  aplikacji (licznik kliknięć), wynik **40 MB** w `build/web/` — obejmuje automatyczne „tree-shaking”
  ikon (sprawdzone: font Material Icons zmniejszony z 1,6 MB do 7,8 KB, redukcja 99,5%, bo build
  wycina nieużywane glify) — realistyczny czas do rutynowej weryfikacji „czy projekt się buduje”.
- **`flutter analyze`** — statyczna analiza kodu Dart (odpowiednik lintera/kontroli typów) — sprawdzone:
  3,9 s dla świeżego projektu, `No issues found!`.
- **`flutter test`** — uruchamia testy widżetów (framework testowy wbudowany, styl podobny do testów
  jednostkowych) — sprawdzone: domyślny test smoke (licznik) przeszedł w 5,2 s łącznie ze startem.

**Kiedy NIE używać / czym zastąpić:**
- **Do prostej strony statycznej bez potrzeby wspólnej bazy kodu z aplikacją mobilną** — `flutter build
  web` daje ciężki bundle JS/Wasm (40 MB dla trywialnej aplikacji w tej próbie) zoptymalizowany pod
  interaktywną aplikację, nie pod lekką stronę treściową — dla zwykłej strony marketingowej/treściowej
  właściwym wyborem jest system web Danaco (`vite`/szablony `web/kolekcja`), nie Flutter.
- **Do aplikacji desktopowej lekkiej** — Flutter wspiera desktop (`enable-linux-desktop` widoczne w
  `flutter doctor`), ale na tym serwerze brakuje `clang++` (wymagany do kompilacji natywnej Linux —
  sprawdzone: `[✗] Linux toolchain... clang++ is required`) — dla klienta desktopowego Danaco właściwym
  wyborem pozostaje **`tauri`** (osobny skill, zgodnie z modelem wdrożenia Danaco), nie Flutter Linux
  desktop w obecnym stanie środowiska.
- **`flutter build apk`/`flutter run` bez wyraźnej potrzeby** — znacznie cięższe niż build web (pełny
  Gradle, kompilacja natywna ARM/x86, może trwać minuty i zająć setki MB–GB w `build/`/`.gradle/`) —
  na dysku zajętym w 91–92% traktuj to jako operację do wykonania świadomie, nie rutynowo (nie
  przeprowadzono pełnego builda APK w tej sesji testowej z tego właśnie powodu — patrz sekcja 5).
- **Bez `CHROME_EXECUTABLE`** dla `flutter run -d chrome`/testów integracyjnych web w przeglądarce —
  sprawdzone: `flutter doctor` domyślnie NIE znajduje przeglądarki (`Cannot find Chrome executable at
  google-chrome`), bo szuka standardowej nazwy pakietu Chrome, której na tym serwerze nie ma (jest
  `chrome-for-testing` pod inną ścieżką) — patrz przepis 6.

## 2. Uruchamianie na serwerze Nexusa

```
/danaco/programy/bin/flutter --version
# Flutter 3.47.5 • channel stable • Dart 3.13.4 • DevTools 2.60.0
```
Polecenie jest w PATH jako `flutter` (i `dart` osobno dla samego języka/narzędzi Dart bez frameworka
UI) — `/danaco/programy/bin/flutter` to dowiązanie symboliczne do
`/danaco/programy/kod/flutter/bin/flutter`.

**`flutter doctor -v`** — zawsze pierwszy krok diagnostyczny przy problemach z budową; sprawdzone
sekcje na tym serwerze:
- `[✓] Flutter` — kanał, wersje frameworka/silnika/Dart.
- `[✓] Android toolchain` — SDK 36.0.0, `/danaco/programy/kod/android/sdk`, JDK wykryty przez `JAVA_HOME`.
  Sprawdzone w piaskownicy `run_program`: `flutter doctor -v` zgłasza `Java binary at:
  /danaco/programy/kod/java/jdk-21/bin/java` z dopiskiem „This JDK is specified by the JAVA_HOME
  environment variable" i `Java version OpenJDK Runtime Environment Temurin-21.0.12.1+1` — czyli
  **JDK 21 Temurin**, ten sam, który wskazuje `/danaco/programy/INDEKS.md` jako docelowy dla Gradle/Androida.
  Nie ma tu niezgodności do naprawiania; jeśli w jakiejś przyszłej sesji `flutter doctor` pokaże inną
  wersję Javy, sprawdź `echo $JAVA_HOME` i `flutter config --jdk-dir` w tym konkretnym wywołaniu, ale
  domyślny stan na tym serwerze jest poprawny.
- `[✗] Chrome` — patrz przepis 6.
- `[✗] Linux toolchain` — brak `clang++` (patrz sekcja 1).

**Praca bez okna, tylko CPU, piaskownica:** `flutter create`/`pub get` łączą się z `pub.dev` przez
pośrednika sieciowego przy pierwszym pobraniu zależności (sprawdzone jako działające bez dodatkowej
konfiguracji). `flutter build web`/`flutter analyze`/`flutter test` nie wymagają wyświetlacza. Do
budowy Androida/testów na urządzeniu — patrz skill `sdk` (adb) dla instalacji/diagnostyki na realnym
sprzęcie, którego na tym serwerze nie ma podłączonego.

## 3. Przegląd poleceń istotnych w praktyce

| Polecenie | Działanie |
|---|---|
| `flutter doctor -v` | Pełna diagnostyka środowiska (Android/iOS/web/desktop toolchain) — zawsze pierwszy krok. |
| `flutter create --platforms=web,android NAZWA` | Zakłada nowy projekt z wybranymi celami budowania (ogranicz do faktycznie potrzebnych, żeby nie generować zbędnych szkieletów platform). |
| `flutter pub get` | Pobiera/aktualizuje zależności z `pubspec.yaml` (odpowiednik `npm install`). |
| `flutter analyze` | Statyczna analiza kodu Dart — błędy typów, nieużywane importy, styl. |
| `flutter test [ŚCIEŻKA]` | Uruchamia testy widżetów/jednostkowe z katalogu `test/`. |
| `flutter build web [--release/--wasm]` | Buduje statyczną wersję web do `build/web/` — `--release` (domyślny dla `build`) optymalizuje/minifikuje; `--wasm` kompiluje do WebAssembly zamiast JS (eksperymentalne w tej wersji, sprawdzone: „Wasm dry run succeeded” w logu builda zwykłego). |
| `flutter build apk [--debug/--release]` | Buduje pakiet Android — ciężka operacja, patrz sekcja 1/5. |
| `flutter run -d chrome` | Uruchamia aplikację w trybie deweloperskim w przeglądarce (wymaga `CHROME_EXECUTABLE`, przepis 6, i realnego wyświetlacza/Xvfb dla samej przeglądarki). |
| `flutter clean` | Usuwa `build/`, `.dart_tool/` i pliki wygenerowane — czyszczenie przed commitem/po zakończeniu próby. |
| `flutter config --jdk-dir=ŚCIEŻKA` | Jawne wskazanie JDK dla Fluttera, niezależnie od globalnego `JAVA_HOME` — na tym serwerze niepotrzebne w typowym przypadku, `flutter doctor` już wykrywa JDK 21 poprawnie (sekcja 2). |
| `dart format .` | Formatowanie kodu Dart (osobne polecenie `dart`, nie `flutter`, ale ten sam pakiet). |
| `dart fix --apply` | Automatyczne naprawy sugerowane przez analizator (importy, przestarzałe API). |

## 4. Przepisy krok po kroku (przetestowane na serwerze, projekt szablonowy)

Przepisy niżej przetestowano na tym serwerze.

### Przepis 1 — nowy projekt web (szkielet, bez budowania)

```bash
flutter create --platforms=web proba_web
```
Wynik próby: `real 0m0.679s`, `Wrote 19 files`, zależności pobrane automatycznie (`pub get`
uruchomiony w tle przez `create`). Ograniczenie `--platforms=web` (zamiast domyślnego wszystkich
platform) unika generowania zbędnych szkieletów Android/iOS/Linux/macOS/Windows, gdy projekt faktycznie
celuje tylko w jedną platformę — mniej plików, szybszy start.

### Przepis 2 — statyczna analiza kodu (szybka bramka jakości)

```bash
cd proba_web && flutter analyze
```
Wynik próby: `No issues found! (ran in 3.9s)`. Zawsze pierwszy krok w bramce jakości — szybszy niż
pełny build, łapie błędy typów/styl przed próbą kompilacji.

### Przepis 3 — testy widżetów

```bash
flutter test
```
Wynik próby: `+1: All tests passed!`, `real 0m5.206s` (start silnika testowego + wykonanie). Domyślny
szablon zawiera test smoke sprawdzający podstawową interakcję (licznik kliknięć) — wzorzec do
rozbudowy o testy realnej logiki UI projektu klienta.

### Przepis 4 — build web (lekka, szybka operacja na tym serwerze)

```bash
nice -n 19 ionice -c3 timeout 300 flutter build web
du -sh build/web
```
Wynik próby: `Compiling lib/main.dart for the Web... 21.7s`, `✓ Built build/web`, **40 MB** wynikowo.
Automatyczne tree-shaking czcionek ikon (Material Icons: 1,6 MB → 7,8 KB, 99,5% redukcji; Cupertino:
257 KB → 1,5 KB, 99,4%) — dzieje się bez dodatkowej flagi, chyba że projekt ładuje ikony dynamicznie w
sposób niewykrywalny statycznie (wtedy `--no-tree-shake-icons` jako obejście, kosztem rozmiaru).
**Zawsze sprzątaj `build/web/` po próbie testowej** (`/bin/rm -rf build .dart_tool` — 40 MB na dysku
zajętym w 91–92% to niebagatelna ilość przy wielu takich próbach).

### Przepis 5 — sprzątanie po zakończonej pracy

```bash
flutter clean
# albo bezpośrednio, jeśli tylko chwilowa próba:
/bin/rm -rf build .dart_tool
```
`flutter clean` to oficjalny sposób (usuwa też pamięć podręczną narzędzia), ale na tym serwerze `rm`
(nakładka) przenosi do kosza zamiast zwalniać miejsce od razu — do faktycznego, natychmiastowego
zwolnienia przestrzeni dyskowej po próbie testowej użyj `/bin/rm -rf` bezpośrednio na katalogach
`build`/`.dart_tool`, zgodnie z ogólną zasadą serwera.

### Przepis 6 — naprawić wykrywanie przeglądarki dla trybu deweloperskiego web

```bash
CHROME_EXECUTABLE=/danaco/programy/bin/chrome flutter doctor
```
Wynik próby: sekcja `Chrome` zmienia się z `[✗] Cannot find Chrome executable at google-chrome` na
`[✓] Chrome - develop for the web`. **Ustaw tę zmienną w środowisku PRZED `flutter run -d chrome`**
(uruchomienie aplikacji web w trybie deweloperskim z hot-reload w rzeczywistej przeglądarce) — bez niej
Flutter szuka standardowej instalacji Chrome pod nazwą `google-chrome`, której na tym serwerze nie ma
(zainstalowana jest `chrome-for-testing` pod inną ścieżką, skill osobny).

### Przepis 7 — sprawdzić pełną diagnostykę przed zgłoszeniem problemu ze środowiskiem

```bash
flutter doctor -v
```
Zawsze pierwszy krok przy jakimkolwiek niepowodzeniu budowy — sekcje `[✗]` (w tej sesji: Chrome bez
zmiennej środowiskowej, Linux toolchain bez `clang++`) wskazują DOKŁADNIE brakujący składnik zamiast
zgadywania z komunikatu błędu głębiej w procesie budowania.

### Przepis 8 — ograniczenie generowanych platform przy istniejącym projekcie

```bash
flutter create --platforms=web .    # dodaje wsparcie web do istniejącego projektu bez platformy web
```
Jeśli projekt klienta powstał bez wsparcia dla konkretnej platformy (np. tylko Android, potrzeba dodać
web), `flutter create --platforms=X .` w katalogu istniejącego projektu DODAJE brakujące pliki
platformy bez nadpisywania istniejącego kodu `lib/` — bezpieczny sposób rozszerzenia zasięgu platform
istniejącej aplikacji.

## 5. Jakość, wydajność, limity i pułapki

- **Wydajność na CPU (z prób):** `create` — 0,68 s; `analyze` — 3,9 s; `test` — 5,2 s; `build web` —
  21,9 s dla trywialnego szablonu. Realny projekt Danaco z większą ilością kodu/zależności będzie
  wolniejszy proporcjonalnie, ale rząd wielkości (sekundy–niecała minuta dla build web) pozostaje
  rozsądny do rutynowego uruchamiania w bramce jakości/CI.
- **`flutter build apk` NIE zostało przetestowane w tej sesji** — świadoma decyzja: pełny build Android
  wymaga uruchomienia Gradle (osobna maszyna JVM, pobranie zależności Gradle/AGP przy pierwszym
  uruchomieniu, kompilacja natywna) — na dysku zajętym w 91–92% i przy zasadzie „jeden ciężki proces
  naraz” to operacja do wykonania świadomie, z `nice -n 19 ionice -c3 timeout 900`, po sprawdzeniu
  wolnego miejsca, NIE jako rutynowa weryfikacja przy każdej zmianie kodu — `flutter analyze` +
  `flutter test` + `flutter build web` (przepisy 2–4) dają szybką, tanią bramkę jakości bez tego kosztu.
- **PUŁAPKA — `CHROME_EXECUTABLE`** — patrz przepis 6; bez tego `flutter run -d chrome` i testy
  integracyjne web w przeglądarce zawiodą.
- **PUŁAPKA — brak `clang++`** blokuje cel Linux desktop — jeśli zadanie kiedykolwiek wymaga natywnej
  aplikacji desktopowej Linux przez Flutter (rzadkie w Danaco, gdzie desktop to domena `tauri`), ten
  brak trzeba zgłosić jako wymaganie infrastrukturalne (instalacja pakietu systemowego wykracza poza
  zwykłą sesję roboczą — bez `sudo`/zmian w `/etc`).
- **Limit dysku:** `build/web/` — dziesiątki MB nawet dla trywialnej aplikacji (40 MB w próbie);
  `build/app/` dla Androida — zwykle znacznie więcej. Zawsze sprzątaj po próbach testowych (przepis 5).

## 6. Łączenie z innymi programami serwera

- **`sdk`/`adb`** (skill Android SDK) — Flutter wewnętrznie korzysta z tego samego SDK do budowy
  Androida; diagnostyka na realnym urządzeniu (instalacja, logi) przez `adb`, poza samym Fluttterem.
- **`chrome-for-testing`** — patrz przepis 6; potrzebny do trybu deweloperskiego web i testów w
  przeglądarce.
- **`jdk-21`** — docelowy JDK dla budowy Android (sekcja 5, pułapka).
- **`caddy`/`frankenphp`** — wdrożenie zbudowanej wersji web (`build/web/`) jako statycznych plików za
  serwerem WWW Danaco.
- **`dart`** — narzędzia samego języka (format, fix, pub) używane niezależnie od pełnego frameworka UI.

## 7. Weryfikacja wyniku

1. **`flutter doctor -v`** — potwierdź `[✓]` dla wszystkich sekcji faktycznie potrzebnych do zadania
   (Android I/albo web) PRZED rozpoczęciem pracy.
2. **`flutter analyze`** → `No issues found!` — bramka jakości kodu przed budowaniem.
3. **`flutter test`** → `All tests passed!` — bramka poprawności logiki przed budowaniem.
4. **`flutter build web`** → `✓ Built build/web` i sensowny rozmiar (`du -sh build/web`) — potwierdzenie
   udanej kompilacji; sprawdź dodatkowo `build/web/index.html` istnieje i `main.dart.js` ma niezerowy
   rozmiar.
5. **Podgląd wizualny** — dla materiałów/UI klienta zawsze faktyczne otwarcie zbudowanej wersji web
   (np. `chrome --headless=new --screenshot` na `build/web/index.html` lokalnie serwowanym) przed
   uznaniem builda za gotowy do dostarczenia — sama udana kompilacja nie gwarantuje poprawnego wyglądu.

## 8. Licencja

Flutter i Dart są udostępnione na licencji **BSD-3-Clause** (wolna, permisywna, bez ograniczeń
komercyjnych) przez Google. Bezpieczne do pełnego użycia produkcyjnego w Danaco. Pakiety zależności
dodane przez `flutter pub add` mają własne, niezależne licencje (ekosystem `pub.dev`) — sprawdzaj
osobno przy dodawaniu nowych zależności do projektu klienta.
