---
name: dekompilacja-android
description: >
  Dekompilacja i inspekcja artefaktów Androida/JVM dwoma narzędziami o różnej głębi: `apktool`
  (APK ↔ zasoby/AndroidManifest.xml/smali — do modyfikacji i ponownego złożenia APK) oraz `jadx`
  (APK/DEX/JAR/.class → czytelny kod źródłowy Java). Sięgaj po ten skill, gdy zadanie brzmi
  „rozpakuj ten APK i pokaż manifest/zasoby", „podmień zasób w aplikacji i złóż ją ponownie",
  „zdekompiluj ten JAR/APK do czytelnej Javy", „co robi ta biblioteka bez źródeł", „sprawdź, czy w
  aplikacji klienta jest ślad konkretnej funkcji/uprawnienia" — czyli inżynieria odwrotna kodu
  Java/Kotlin/Android, różna od dekompilacji binarek natywnych C/C++/Rust (do tego
  `ghidra-headless`, skill osobny).
license: >
  apktool — Apache License 2.0 (potwierdzone banerem `apktool --version`). jadx — Apache License
  2.0 (potwierdzone plikiem LICENSE w katalogu instalacji). Obie wolne, komercyjne bez ograniczeń.
---

# dekompilacja-android — apktool i jadx

## 1. Do czego służą i kiedy sięgać

Oba programy dekompilują artefakty Androida/JVM, ale na **innym poziomie**:

- **`apktool`** działa na poziomie **całego pakietu APK**: rozpakowuje binarny
  `AndroidManifest.xml` i skompilowane zasoby (`resources.arsc`, XML-e w `res/`) z powrotem do
  czytelnej, edytowalnej postaci źródłowej oraz kod DEX do asemblera pośredniego **smali**
  (czytelny, ale nie Java) — i najważniejsze: potrafi złożyć to wszystko **z powrotem** w
  działający APK (`apktool b`). To narzędzie do modyfikacji i ponownego budowania, nie tylko do
  czytania.
- **`jadx`** działa na poziomie **kodu**: bierze DEX/APK/JAR/`.class` i odtwarza **czytelny kod
  źródłowy Java** (prawdziwe pętle, warunki, nazwy klas/pól — nie asembler) — najlepsze narzędzie,
  gdy trzeba **zrozumieć logikę**, ale nie umie złożyć niczego z powrotem w działającą aplikację.

**Mocne strony:**
- `apktool`: jedyne z dwóch, które **odtwarza i ponownie składa** APK (manifest + zasoby + smali);
  dekoduje `resources.arsc` do czytelnych plików `res/values/*.xml`; działa w pełni offline (patrz
  sekcja 3 — framework Androida ma wbudowany we własnym pliku JAR).
- `jadx`: dekompilacja do prawdziwego, czytelnego kodu Java (nie asemblera) — działa też na
  pojedynczym pliku `.class` albo `.dex` bez potrzeby całego APK; potrafi eksportować od razu jako
  projekt Gradle (`--export-gradle`) gotowy do otwarcia w środowisku programistycznym.
- Razem tworzą naturalny łańcuch: `apktool d` do podejrzenia/zmiany zasobów i manifestu,
  `jadx -d` do zrozumienia logiki w tym samym APK.

**Kiedy NIE używać i czym zastąpić:**
- Plik to natywna biblioteka `.so`/binarka ELF (kod C/C++/Rust skompilowany, nie bytecode
  Javy/Dalvik) → skill `ghidra-headless` — `jadx` potrafi otworzyć `.so` tylko jako listę
  symboli, nie zdekompiluje kodu natywnego do C.
- Wystarczy szybki podgląd samej struktury archiwum (lista plików, rozmiary) bez dekodowania
  binarnego manifestu/zasobów → `unzip -l plik.apk` — szybsze niż pełny `apktool d`, gdy nie
  potrzeba czytelnego manifestu ani smali.
- Instalacja/diagnostyka APK na fizycznym urządzeniu/emulatorze (nie sama dekompilacja) → `adb`
  (Android Debug Bridge, rejestr programu).
- Analiza pod kątem podatności/wzorców w kodzie źródłowym Javy **po** dekompilacji jadx-em →
  `semgrep` z regułami dla Javy, albo zwykłe `rg`/`grep` na wyeksportowanych źródłach.
- Budowa pełnej aplikacji Android od zera (nie inżynieria odwrotna gotowego APK) → `gradle`/
  `flutter`/natywne SDK — poza zakresem tego skilla.

## 2. Uruchamianie na serwerze Nexusa

```
apktool --version   # 3.0.3
jadx --version      # 1.5.6
```

Oba w `PATH` (`/danaco/programy/bin/apktool`, `/danaco/programy/bin/jadx`) jako skrypty
powłoki wskazujące na dedykowane JDK 21 (`/danaco/programy/kod/java/jdk-21`) i właściwe pliki:
- `apktool` → `java -jar /danaco/programy/kod/apktool/program/apktool_3.0.3.jar`
- `jadx` → `/danaco/programy/kod/jadx/program/bin/jadx` (JDK 21 ustawiany przez `JAVA_HOME`/`PATH`
  w skrypcie wrappera).

Do **przygotowania materiału testowego** (sekcja 5) przydatne jest też Android SDK:
`/danaco/programy/kod/android/sdk` — `build-tools/36.0.0/{aapt2,d8}`, `platforms/android-36/android.jar`,
`platform-tools/adb`. Dedykowane JDK do kompilacji Javy: `/danaco/programy/kod/java/jdk-21/bin/{javac,jar,java}`.

## 3. Warunki pracy agenta

Dokładny tekst z instrukcji Nexusa (`_zrodla/srodowisko-pracy-agenta.txt`, sekcja „Środowisko
pracy"):

> run_program uruchamia program w piaskownicy. Widzi: katalog roboczy zadania (bieżący katalog,
> do zapisu; znika po zadaniu, a nowe pliki wracają jako wyniki), /danaco/programy z programami,
> modelami i materiałami, /usr i /etc — te trzy tylko do odczytu — oraz własny /tmp. Z parametrem
> `strona` dochodzi szkic strony w `strona/`, z `projekt` projekt modułu Kod w `projekt/` (tylko do
> odczytu). Nie widzi plików innych kont, danych i usług Nexusa (baza, chmura, poczta), kodu
> serwera ani kluczy — nie szukasz ich.
> Sieć tylko przez pośrednika: adresy publiczne na portach 80 i 443 (pakiety, dane, API). Sieci
> prywatne, usługi i adresy serwera oraz inne porty dostają odmowę. Przeglądarce podajesz
> `--proxy-server=http://127.0.0.1:3128`.
> Liczy tylko procesor (wątków: {rdzenie}), bez karty graficznej: w programach z modelami
> wybierasz CPU (`--device cpu`), a liczbę wątków ustawiasz według tej liczby. Ciężkie modele
> serwer uruchamia po jednym, reszta czeka w kolejce; pamięć serwera jest wspólna, więc duże dane
> dzielisz na części.
> Limity run_program: czas `limit_s` domyślnie 600 s, najwyżej 3600 s; wyników najwyżej 40 plików
> (więcej — `jako_zip`) i razem 1,5 GB; `pliki_tekstowe` razem do 200 000 znaków; z wyjścia
> programu wraca ostatnie 6000 znaków — długie dzienniki zapisuj do pliku.
> Modele AI leżą w {modele} (według dziedzin: obraz, wideo, lektor, muzyka…) i programy biorą je
> z dysku, bez pobierania. Materiały do projektów (kroje, ikony, szablony, grafika, dźwięki, 3D)
> leżą w {zasoby}.
> Ekranu serwera w piaskownicy nie ma: program z oknem uruchamiasz przez `xvfb-run -a`, który daje
> mu własny ekran na czas wywołania.
> Kosza też nie ma: `rm` kasuje od razu, ale tylko w katalogu roboczym. Pliki użytkownika
> dostajesz jako kopie, więc oryginałów w rozmowie i w chmurze nie zmienisz ani nie usuniesz.

(`{rdzenie}` = liczba wątków CPU faktycznie dostępnych zadaniu; `{modele}` = `/danaco/programy/modele`;
`{zasoby}` = `/danaco/programy/zasoby` — oba katalogi są na ns341156; dla `apktool`/`jadx` żadne z nich
nie są potrzebne, obie prace są
samowystarczalne.)

**Co to znaczy konkretnie dla `apktool`/`jadx` — sprawdzone testem:**

1. **Oba działają w 100% offline, bez potrzeby pośrednika sieciowego.** `jadx` nie łączy się z
   siecią w ogóle. `apktool decode` **wymaga** tzw. frameworka zasobów Androida (tabeli
   publicznych ID `android:` potrzebnej do zrozumienia atrybutów manifestu/zasobów) — z pozoru
   wygląda to na zależność sieciową (wiele poradników w sieci opisuje pobieranie
   `framework-res.apk`), ale **na tej instalacji nie jest** potrzebne pobieranie: `apktool` ma
   wbudowany, lekki framework zastępczy (`prebuilt/android-framework.jar`, dokładnie **4 488 013
   bajtów**) wewnątrz własnego pliku `apktool_3.0.3.jar` i **samodzielnie go rozpakowuje** przy
   pierwszym użyciu do katalogu frameworków — potwierdzone testem: uruchomienie `apktool d -p
   <pusty_katalog>` (świeży, dotąd nieużywany katalog frameworków) utworzyło tam plik `1.apk`
   dokładnie **4 488 013 bajtów** — identyczny rozmiar co plik `prebuilt/android-framework.jar`
   wewnątrz jara `apktool` (zweryfikowane `unzip -l`) — czyli to lokalna ekstrakcja z własnego
   archiwum, nie pobieranie z sieci. Bezpiecznie zakładaj pełną pracę offline.
2. **Katalog frameworków `apktool` NIE zależy od zmiennej `HOME`, tylko od realnego konta
   systemowego uruchamiającego proces.** Domyślnie `apktool` trzyma rozpakowany framework w
   `<katalog_domowy_konta>/.local/share/apktool/framework/` — ale JVM na tym serwerze ustala
   „katalog domowy" (`user.home`) z bazy `passwd` dla uruchamiającego UID, **nie** z
   nadpisania zmiennej środowiskowej `HOME` w powłoce (potwierdzone testem: nadpisanie `HOME=` nie
   zmieniło ścieżki użytej przez `apktool`). W piaskownicy agenta ten katalog może więc wskazywać
   poza widoczny, zapisywalny obszar (katalog roboczy zadania / `/tmp`). **Rozwiązanie: zawsze
   podawaj `-p <katalog_w_zadaniu>` jawnie** przy `apktool d`/`apktool b`, np.:
   ```
   mkdir -p ./ramki-apktool
   apktool d -p ./ramki-apktool -o rozpakowany plik.apk
   ```
   Pierwsze użycie z pustym `-p` samo rozpakuje potrzebny framework (patrz punkt 1) — bez żadnego
   ruchu sieciowego, jedynie zapis do wskazanego, zapisywalnego katalogu.
3. **`jadx` też domyślnie pisze poza katalog roboczy** (potwierdzone `jadx --print-files`): plik
   konfiguracji w `<katalog_domowy_konta>/.config/jadx/cli.json`, pamięć podręczna pod
   `XDG_CACHE_HOME` (albo `~/.cache/jadx`, jeśli `XDG_CACHE_HOME` nie ustawiony), katalog
   tymczasowy w `/tmp` (ten ostatni bezpieczny — piaskownica ma „własny /tmp"). Dla pełnego
   bezpieczeństwa w nieznanym środowisku ustaw jawnie przed wywołaniem:
   ```
   export JADX_CONFIG_DIR=./jadx-config JADX_CACHE_DIR=./jadx-cache
   mkdir -p "$JADX_CONFIG_DIR" "$JADX_CACHE_DIR"
   ```
   Potwierdzone testem, że obie zmienne są honorowane (`jadx --print-files` po ich ustawieniu
   pokazuje ścieżki w katalogu roboczym zamiast domyślnych). W praktyce we wszystkich przepisach
   tego skilla `jadx` działał poprawnie i bez błędu również bez tego przekierowania (katalog domowy
   konta testowego był zapisywalny) — traktuj to jako zabezpieczenie prewencyjne, nie jako obejście
   zaobserwowanej awarii.
4. **`apktool b` (budowanie) też nie potrzebuje osobno zainstalowanego Android SDK** — `aapt2`
   (kompilator zasobów) jest wbudowany wewnątrz `apktool_3.0.3.jar` (`prebuilt/linux/aapt2`,
   ok. 6,4 MB) i wypakowywany automatycznie w razie potrzeby; SDK z sekcji 2 jest potrzebne tylko
   do **budowy materiału testowego od zera** (sekcja 5), nie do samej pracy `apktool`/`jadx` na
   gotowym APK.
5. **Limit wyjścia 6000 znaków** dotyczy głównie `apktool` przy dużych APK (dziesiątki linii `I:`
   na etapie dekodowania zasobów) — przekierowuj do pliku przy większych plikach; dla małych
   plików testowych (patrz sekcja 5) cały log mieści się bez problemu.

## 4. Przegląd opcji istotnych w praktyce

### `apktool`

| Polecenie/opcja | Działanie |
|---|---|
| `apktool d\|decode [opcje] plik.apk` | Rozpakowuje APK do katalogu (`-o`, domyślnie `<nazwa>.out`). |
| `-o, --output <katalog>` | Katalog docelowy dekodowania. |
| `-f, --force` | Nadpisuje istniejący katalog docelowy (bez tego — błąd, patrz przepis 11). |
| `-p, --frame-path <katalog>` | Katalog z frameworkiem zasobów — **ustawiaj zawsze jawnie w piaskownicy** (sekcja 3, punkt 2). |
| `-s, --no-src` | Pomija dekodowanie DEX do smali (tylko manifest + zasoby) — szybciej. |
| `-r, --no-res` | Pomija dekodowanie zasobów (tylko smali) — odwrotność powyższego. |
| `--only-manifest` | Dekoduje wyłącznie `AndroidManifest.xml`, bez reszty zasobów — najszybszy podgląd, ale referencje do **własnych** zasobów aplikacji (np. `@string/nazwa`) zostają nierozwiązane (ostrzeżenie w logu, wartość jako surowy hex) — patrz przepis 9. |
| `--keep-broken-res` | Dekoduje mimo błędów w niektórych zasobach (zamiast przerwać). |
| `-a, --all-src` | Dekoduje też nieznane/dodatkowe pliki DEX (multidex nietypowy). |
| `-j, --jobs <N>` | Liczba wątków równoległych. |
| `apktool b\|build [opcje] katalog` | Składa APK z powrotem z rozpakowanego katalogu. |
| `--aapt <plik>` | Wymusza konkretny binarny `aapt2` zamiast wbudowanego. |
| `--no-apk` | Buduje pliki pośrednie, ale nie pakuje ich do `.apk` (do dalszej ręcznej obróbki). |
| `--debuggable` | Ustawia `android:debuggable="true"` w zbudowanym APK. |
| `apktool list-frameworks` | Wypisuje frameworki obecnie rozpakowane w katalogu `-p`/domyślnym. |
| `apktool if\|install-framework plik.apk` | Instaluje framework producenta (np. do dekodowania APK systemowego z zasobami OEM) — nieużywane w naszych przepisach (nie mamy takiego APK), ale realny scenariusz dla APK vendorskich. |

### `jadx`

| Polecenie/opcja | Działanie |
|---|---|
| `jadx -d <katalog> plik` | Dekompiluje do katalogu (`sources/` + `resources/`). Wejście: `.apk .dex .jar .class .aar .aab .zip` i inne. |
| `-r, --no-res` | Pomija dekodowanie zasobów (nadal tworzy pusty katalog `resources/`, ale nic do niego nie kopiuje — potwierdzone testem). |
| `-s, --no-src` | Pomija dekompilację kodu (tylko zasoby). |
| `--single-class <nazwa>` | Dekompiluje tylko jedną, wskazaną klasę (pełna nazwa) — z `--single-class-output <plik>` zapisuje ją do konkretnego pliku zamiast całego drzewa. |
| `-e, --export-gradle` | Eksportuje jako gotowy projekt Gradle (`build.gradle`, `settings.gradle`, `app/src/...`) do otwarcia w IDE. |
| `-j, --threads-count <N>` | Liczba wątków (domyślnie 16 — warto obniżyć na współdzielonym serwerze). |
| `--deobf` | Włącza deobfuskację (czytelniejsze nazwy dla kodu z krótkimi/losowymi identyfikatorami). |
| `--show-bad-code` | Pokazuje niespójny/błędnie zdekompilowany kod zamiast go pomijać (do diagnostyki trudnych przypadków). |
| `-m, --decompilation-mode <tryb>` | `auto` (domyślny, najlepsze dopasowanie) / `restructure` / `simple` (liniowy z `goto`) / `fallback` (surowe instrukcje) — obniżaj przy błędach dekompilacji trudnego kodu. |
| `--output-format java\|json` | Format wyjścia (domyślnie `java`). |
| `--no-imports` | Pełne nazwy pakietów zamiast `import` — czytelniejsze przy konfliktach nazw. |

## 5. Przygotowanie materiału testowego (bez własnego APK/JAR klienta)

**Dla `jadx` — najprościej: mały `.jar` z `javac`+`jar`.** Nie trzeba żadnego SDK Androida —
zwykły bytecode JVM wystarcza, bo `jadx` dekompiluje DEX **i** zwykłe klasy Javy:
```bash
cat > Powitanie.java << 'EOF'
public class Powitanie {
    private String imie;
    public Powitanie(String imie) { this.imie = imie; }
    public String przywitaj() {
        return (imie == null || imie.isEmpty()) ? "Witaj, nieznajomy!" : "Witaj, " + imie + "!";
    }
    public static void main(String[] args) {
        System.out.println(new Powitanie(args.length > 0 ? args[0] : null).przywitaj());
    }
}
EOF
javac Powitanie.java
jar cfe powitanie.jar Powitanie Powitanie.class
```

**Dla `apktool` — potrzebny prawdziwy `.apk`.** Na serwerze testowym `find ... -iname "*.apk"` pod
`/danaco/programy` znalazło tylko APK-i pomocnicze innych narzędzi (np. `uiautomator2/app-uiautomator.apk`
w środowisku automatyzacji przeglądarki, APK-i testowe Appium) — **można ich użyć jako materiału
testowego, jeśli są dostępne**, ale najbezpieczniej i najbardziej przenośnie jest **zbudować
własny, minimalny APK ręcznie** z Android SDK, bez Gradle. Nie musi być podpisany ani instalowalny
na urządzeniu — wystarczy, żeby `apktool` potrafił go zdekodować i ponownie złożyć:
```bash
SDK=/danaco/programy/kod/android/sdk
BT="$SDK/build-tools/36.0.0"
ANDROID_JAR="$SDK/platforms/android-36/android.jar"
mkdir -p res/values

cat > AndroidManifest.xml << 'EOF'
<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    package="pl.danaco.testowy" android:versionCode="1" android:versionName="1.0">
    <uses-sdk android:minSdkVersion="21" android:targetSdkVersion="34" />
    <application android:label="@string/nazwa_aplikacji">
        <activity android:name=".GlownaAktywnosc" android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
EOF
cat > res/values/strings.xml << 'EOF'
<?xml version="1.0" encoding="utf-8"?>
<resources><string name="nazwa_aplikacji">Testowy Nexus</string></resources>
EOF
cat > GlownaAktywnosc.java << 'EOF'
package pl.danaco.testowy;
public class GlownaAktywnosc {
    private int licznik = 0;
    public int zwiekszLicznik() { return ++licznik; }
}
EOF

javac -d klasy GlownaAktywnosc.java
"$BT/d8" --output . klasy/pl/danaco/testowy/GlownaAktywnosc.class      # .class -> classes.dex
mkdir -p skompilowane && "$BT/aapt2" compile --dir res -o skompilowane # zasoby -> .flat
"$BT/aapt2" link -o niepodpisany.apk --manifest AndroidManifest.xml \
  -I "$ANDROID_JAR" skompilowane/*.flat --auto-add-overlay            # manifest+zasoby -> APK
cp niepodpisany.apk test-android.apk && zip -j test-android.apk classes.dex  # dolóż kod
```
**Wynik potwierdzony testem:** `test-android.apk` — 2202 B, trzy wpisy (`AndroidManifest.xml`,
`resources.arsc`, `classes.dex`), gotowy dla `apktool d`. Ten sam schemat przyda się też, gdy
**klient nie ma własnego APK**, a chce zobaczyć na przykładzie, jak wygląda proces dekompilacji.

## 6. Przepisy krok po kroku (przetestowane na ns341156)

Próby w `dekompilacja-android/proby/`. Materiał: `powitanie.jar` i `test-android.apk` z sekcji 5.

**1. Dekompilacja zwykłego `.jar` do czytelnej Javy**
```
jadx -d wynik powitanie.jar
cat wynik/sources/defpackage/Powitanie.java
```
**Wynik próby:** 1,6 s, kod wyjścia 0, plik z pełną, czytelną implementacją (`private String
imie;`, konstruktor, metoda `przywitaj()`, `main`). **Pułapka:** klasa bez zadeklarowanego pakietu
ląduje w katalogu `defpackage/`, nie bezpośrednio w `sources/` — szukaj tam, jeśli oczekiwany plik
„zniknął".

**2. Dekompilacja pełnego APK (kod + zasoby + `R.java`)**
```
jadx -d wynik-apk test-android.apk
```
**Wynik próby:** `wynik-apk/sources/pl/danaco/testowy/GlownaAktywnosc.java` (czytelna klasa) oraz
`R.java` wygenerowany przez jadx z mapowaniem `string.nazwa_aplikacji = 0x7f010000` — potwierdza
poprawne powiązanie kodu ze zdekodowanymi zasobami.

**3. Dekompilacja bezpośrednio pojedynczego pliku `.class`**
```
jadx -d z-class Powitanie.class
```
**Wynik próby:** identyczny czytelny wynik jak z całego `.jar` — `jadx` nie wymaga archiwum,
działa też na pojedynczej, „gołej" klasie skompilowanej.

**4. Dekompilacja bezpośrednio pliku `classes.dex` (bez całego APK)**
```
jadx -d z-dex classes.dex
```
**Wynik próby:** `z-dex/sources/pl/danaco/testowy/GlownaAktywnosc.java` — przydatne, gdy ma się
tylko wyciągnięty plik DEX (np. po ręcznej ekstrakcji z APK inną drogą), bez potrzeby całego
archiwum APK.

**5. Pojedyncza klasa z dużego APK, zapis do konkretnego pliku**
```
jadx --single-class pl.danaco.testowy.GlownaAktywnosc --single-class-output jedna.java test-android.apk
```
**Wynik próby:** plik `jedna.java` z dokładnie jedną klasą — użyteczne przy dużych APK, gdy
interesuje tylko jedna, konkretna klasa (np. wskazana wcześniej analizą `apktool`/`grep` po
smali), bez dekompilowania całej aplikacji.

**6. Eksport jako gotowy projekt Gradle**
```
jadx -e -d projekt-gradle test-android.apk
```
**Wynik próby:** `projekt-gradle/{build.gradle,settings.gradle,app/build.gradle,app/src/...}` —
struktura gotowa do otwarcia w środowisku programistycznym zamiast pojedynczych plików `.java`.

**7. Rozpakowanie APK — manifest, zasoby i smali**
```
apktool d -p ./ramki-apktool -f -o rozpakowany test-android.apk
cat rozpakowany/AndroidManifest.xml
cat rozpakowany/smali/pl/danaco/testowy/GlownaAktywnosc.smali
```
**Wynik próby:** 1,9 s. Manifest w czytelnym XML (z odzyskanym `android:label="@string/nazwa_aplikacji"`);
smali z pełną strukturą pól/metod (`.field private licznik:I`, `.method public zwiekszLicznik()I`).
`-p ./ramki-apktool` (katalog w zadaniu) — patrz pułapka w sekcji 3, punkt 2.

**8. Ponowne złożenie APK po rozpakowaniu**
```
apktool b -p ./ramki-apktool -o zlozony.apk rozpakowany
jadx -d kontrola zlozony.apk   # kontrola krzyżowa: czy jadx nadal poprawnie dekompiluje wynik
```
**Wynik próby:** 0,34 s budowania, `zlozony.apk` (2029 B, trzy wpisy archiwum) — `jadx` na wyniku
`apktool b` dekompiluje identyczny, poprawny kod co na oryginale — potwierdza pełną poprawność
rundy dekoduj→złóż bez utraty ani zmiany logiki.

**9. Szybki podgląd samego manifestu (bez pełnego dekodowania zasobów)**
```
apktool d -p ./ramki-apktool -f --only-manifest -o tylko-manifest test-android.apk
```
**Wynik próby:** 1,9 s (podobny czas jak pełne `d` — nadal baksmali się wykonuje), ale w logu
ostrzeżenie: `W: Could not decode attribute value: ns=android, name=label, type=0x01,
value=0x7f010000` — referencja do **własnego** zasobu aplikacji (`@string/nazwa_aplikacji`) nie
została rozwiązana, bo `--only-manifest` dekoduje manifest wyłącznie w oparciu o framework
systemowy, bez tabeli zasobów własnej aplikacji. Używaj tego trybu, gdy interesują Cię tylko
uprawnienia/komponenty/nazwa pakietu — nie, gdy potrzebna jest czytelna wartość `android:label`.

**10. Pomiń dekompilację kodu — tylko zasoby (`--no-src`)**
```
apktool d -p ./ramki-apktool -f --no-src -o bez-smali test-android.apk
find bez-smali -maxdepth 1
```
**Wynik próby:** katalog wynikowy zawiera `res/`, `AndroidManifest.xml` i **surowy** `classes.dex`
skopiowany bez rozkodowania (`I: Copying raw classes.dex...` w logu) — szybszy wybór, gdy interesują
tylko zasoby/manifest, nie logika kodu.

**11. Błąd typowy: istniejący katalog docelowy bez `-f`**
```
apktool d -p ./ramki-apktool -o rozpakowany test-android.apk
```
**Wynik próby:** `Destination directory (rozpakowany) already exists. Use -f option if you want
to overwrite it.`, kod wyjścia 1 — w przeciwieństwie do `ghidra-headless` (gdzie podobny konflikt
kończy się kodem 0 mimo błędu, skill `ghidra-headless`), `apktool` **poprawnie** sygnalizuje ten
błąd niezerowym kodem wyjścia — sprawdzanie `$?` tutaj wystarcza.

**12. Lista rozpakowanych frameworków**
```
apktool list-frameworks -p ./ramki-apktool
```
**Wynik próby:** `1.apk` — potwierdza, że framework zastępczy (sekcja 3, punkt 1) został raz
rozpakowany do wskazanego katalogu i będzie reużyty przy kolejnych wywołaniach z tym samym `-p`
(bez ponownej ekstrakcji).

## 7. Jakość, wydajność, limity, pułapki

- **Framework `apktool` jest w pełni offline** (sekcja 3, punkt 1) — nie planuj kroku „pobierz
  framework z sieci", nie jest potrzebny na tej instalacji.
- **Zawsze `-p <katalog_w_zadaniu>`** dla `apktool d`/`b`/`list-frameworks` — inaczej zależność od
  katalogu domowego konta systemowego (nie od `$HOME`!) może się nie powieść w piaskownicy
  (sekcja 3, punkt 2). Ta sama klasa problemu (JVM ignoruje nadpisanie `HOME`) dotyczy też
  `ghidra-headless` — patrz ten skill.
- **`defpackage/`** — klasy bez zadeklarowanego pakietu Javy trafiają tam po dekompilacji `jadx`,
  nie bezpośrednio do `sources/` (przepis 1).
- **`--only-manifest` nie rozwiązuje własnych zasobów aplikacji** (przepis 9) — dobre do
  uprawnień/nazwy pakietu, złe do czytelnej wartości `android:label` i podobnych.
- **`apktool b --no-apk`** buduje pliki pośrednie (m.in. `build/apk/`) bez finalnego spakowania do
  `.apk` — łatwo pominąć ten szczegół i szukać potem nieistniejącego pliku wynikowego; czytaj
  uważnie, które flagi zmieniają domyślny produkt końcowy, zanim założysz gotowy plik `.apk`.
- **Wydajność:** dekodowanie/składanie małych APK (kilka KB) to 0,3–2 s; dla realnych aplikacji
  (dziesiątki MB, tysiące plików zasobów) spodziewaj się dziesiątek sekund do kilku minut —
  używaj `-j N` (oba narzędzia obsługują liczbę wątków) i rozważ `--no-src`/`-r`, gdy nie
  potrzebujesz jednej z dwóch części (kod vs zasoby).
- **Jakość dekompilacji `jadx`:** dla kodu niezaciemnionego (typowe aplikacje wewnętrzne/narzędziowe)
  wynik jest praktycznie identyczny z oryginałem strukturalnie (potwierdzone przepisem 8 — runda
  dekoduj→złóż→zdekompiluj ponownie daje ten sam kod). Dla kodu **zaciemnionego** (ProGuard/R8 z
  agresywną obfuskacją) włącz `--deobf` i rozważ `-m simple`/`fallback`, jeśli `auto` generuje
  niespójny kod (`--show-bad-code` pokaże dokładnie, gdzie).
- **`apktool` a wersje SDK:** dekodowanie APK kompilowanych pod bardzo nowe/bardzo stare API może
  wymagać dopasowanego frameworka (`apktool if` z prawdziwym `framework-res.apk` producenta) —
  nasz wbudowany framework zastępczy wystarcza do typowych, nie-systemowych aplikacji.

## 8. Łączenie z innymi programami i weryfikacja wyniku

- **Łańcuch pełnej inspekcji APK:** `unzip -l plik.apk` (szybki przegląd zawartości) →
  `apktool d -p ramki -o rozp plik.apk` (czytelny manifest + zasoby + smali) → `jadx -d src
  plik.apk` (czytelny kod Java tej samej aplikacji) → `grep -r "wzorzec" rozp/smali src/sources`
  (szukanie konkretnego fragmentu logiki/stringa obiema drogami naraz).
- **Weryfikacja rundy dekoduj→złóż:** `apktool d` → `apktool b` → porównaj `unzip -l` obu APK
  (te same wpisy archiwum) i zdekompiluj wynik `jadx`-em ponownie (przepis 8) — jeśli kod się
  zgadza z oryginałem, modyfikacja pośrednia (np. podmiana zasobu) była bezpieczna.
- **Podmiana zasobu i ponowne złożenie:** `apktool d`, edytuj plik pod `res/`/`smali/`, `apktool
  b` — typowy przepływ przy łataniu/lokalizacji APK bez dostępu do oryginalnych źródeł (poza
  zakresem testów tego skilla, ale bezpośrednia konsekwencja przepisów 7–8).
- **Weryfikacja, że wynik jadx jest kompletny:** policz klasy (`find src/sources -name "*.java" |
  wc -l`) i porównaj z liczbą klas w oryginale (`unzip -l plik.apk | grep -c '\.dex$'` dla liczby
  plików DEX jako przybliżenie skali) — wyraźna rozbieżność sugeruje błąd dekompilacji części
  kodu (sprawdź log jadx pod kątem `ERROR`/`WARN`).
- **Kontrola sumy kontrolnej** przed/po operacjach: `sha256sum plik.apk` — przydatne przy
  potwierdzaniu klientowi, że oryginalny plik nie został zmieniony podczas samej inspekcji
  (`apktool d`/`jadx -d` nie modyfikują pliku wejściowego).

## 9. Licencja

- **apktool**: Apache License 2.0 (baner `apktool --version`: „Apache License 2.0
  (https://www.apache.org/licenses/LICENSE-2.0)"), autorzy Ryszard Wiśniewski i Connor Tumbleson.
- **jadx**: Apache License 2.0 (plik `LICENSE` w `/danaco/programy/kod/jadx/program/`).

Obie wolne, komercyjne bez ograniczeń. Żadne modele AI ani dane zewnętrzne z osobną licencją nie
są zaangażowane — framework zastępczy `apktool` (sekcja 3) jest częścią tego samego pliku JAR na
tej samej licencji Apache 2.0.

## 10. Materiały uzupełniające

- `scripts/buduj-apk.sh` — gotowy skrypt budujący minimalny, testowy APK narzędziami
  `aapt2`/`d8`/`zip` z Android SDK, dokładnie wg przepisu w sekcji 5 — gotowy do uruchomienia wprost
  (`bash scripts/buduj-apk.sh`), gdy agent potrzebuje materiału testowego, a klient nie dostarczył
  własnego APK.
- `references/przygotowanie-i-flagi.md` — pełna tabela pozostałych flag obu narzędzi (spoza
  przeglądu w sekcji 4), rozszerzony przepis budowy APK z wieloma zasobami/aktywnościami oraz
  przykład podstaw czytania smali (typowe instrukcje, adresowanie rejestrów) dla agentów, które
  muszą interpretować kod na tym poziomie, gdy `jadx` nie poradzi sobie z fragmentem.
- `proby/Powitanie.java`, `proby/przyklady-wynikow.txt` — materiał źródłowy i fragmenty
  rzeczywistych wyników z sekcji 6 (dowód przebiegu testów).
