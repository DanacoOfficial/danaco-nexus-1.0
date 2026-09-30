---
name: eslint
description: >
  Statyczna analiza i lintowanie kodu JavaScript/TypeScript poleceniem `eslint` na serwerze Danaco
  Nexus (ESLint 10, konfiguracja płaska `eslint.config.mjs`). Użyj tego skilla, gdy trzeba: sprawdzić
  kod pod kątem błędów logicznych i niebezpiecznych wzorców przed commitem albo w bramce jakości
  (`eslint .`), automatycznie naprawić proste problemy (`eslint --fix`), skonfigurować lub
  zdiagnozować `eslint.config.mjs` (w tym linting TypeScriptu przez `typescript-eslint`), ustawić
  próg ostrzeżeń jako blokadę CI (`--max-warnings`), wygenerować raport w formacie JSON/SARIF do
  dalszego przetwarzania, albo wyjaśnić komunikat błędu ESLint (`no-unused-vars`, `ERESOLVE` w
  konfiguracji, `ERR_MODULE_NOT_FOUND` przy configu). Sięgaj po ten skill przy każdej zmianie w
  projekcie JS/TS na serwerze Nexusa — eslint jest jednym z narzędzi „w bramce" (`w_bramce: true`
  w rejestrze), czyli oczekiwaną, obowiązkową kontrolą jakości przed uznaniem zmiany za gotową, obok
  `tsc` i `prettier`.
---

# ESLint na serwerze Danaco Nexus

## 1. Do czego to służy

ESLint analizuje kod JavaScript/TypeScript **statycznie** (bez uruchamiania) i wykrywa: zmienne
zadeklarowane i nieużywane, odwołania do niezdefiniowanych identyfikatorów, podejrzane porównania
(`==` zamiast `===`), nieosiągalny kod, złe użycie Promise/async, niebezpieczne wzorce (np. `eval`),
niespójny styl (gdy reguły stylu są włączone) i wiele więcej — reguły są w pełni konfigurowalne i
rozszerzalne wtyczkami. To narzędzie **jakości kodu**, nie formater (to rola `prettier`) i nie
sprawdzanie typów (to rola `tsc`) — te trzy narzędzia się uzupełniają i typowo idą w jednej bramce.

**Mocne strony:** łapie błędy logiczne, których `tsc` nie widzi (np. nieużywana zmienna to nadal
poprawny typ, ale zły kod), konfigurowalność na poziomie pojedynczej reguły i pliku, autonaprawa
(`--fix`) dla dużej klasy problemów, ekosystem wtyczek (React, importy, dostępność, bezpieczeństwo,
TypeScript przez `typescript-eslint`).

**Kiedy NIE używać / czym zastąpić:**
- Do sprawdzania **typów** (np. „czy do zmiennej `number` przypisano `string`") — to nie jest robota
  ESLint nawet z `typescript-eslint`; użyj `tsc --noEmit` (skill `tsc`). Zweryfikowano na tym
  serwerze: `typescript-eslint` w trybie `recommended` (bez wariantu type-checked) **nie wykrywa**
  błędu `const x: number = "napis"` — to złapie dopiero `tsc`.
  Reguły `recommendedTypeChecked` z `typescript-eslint` potrafią złapać część błędów typowych, ale są
  wolniejsze (wymagają programu TS w tle) i i tak nie zastępują pełnej kontroli `tsc`.
- Do samego formatowania (spacje, cudzysłowy, długość linii) — deleguj to do `prettier` i wyłącz w
  ESLint reguły stylistyczne kolidujące z prettierem (albo w ogóle nie włączaj `stylistic` w ESLint),
  żeby oba narzędzia się nie kłóciły.
- Do wykrywania duplikacji kodu między plikami — to robi `jscpd`.
- Do wykrywania martwych eksportów/nieużywanych zależności całego projektu — to robi `knip`
  (ESLint `no-unused-vars` widzi tylko pojedynczy plik, nie graf importów całego repo).
- Do audytu granic modułów/architektury — to robi `depcruise`.

## 2. Wersja i uruchamianie na serwerze Nexusa

Ścieżka na serwerze testowym: `/danaco/programy/kod/node/bin/eslint`. Zweryfikowana wersja (28.09.2026):
**10.10.0** (`eslint --version`). ESLint 10 domyślnie używa **płaskiej konfiguracji**
(`eslint.config.js`/`.mjs`/`.cjs`) — stary format `.eslintrc*` nie jest już obsługiwany bez migracji;
jeśli projekt klienta ma tylko `.eslintrc.json`, trzeba go przepisać na `eslint.config.mjs` (patrz
przepis 3 poniżej) albo poprosić klienta o aktualizację configu.

`typescript-eslint` **nie jest**
zainstalowany globalnie w tej dystrybucji (sprawdzone: `ls node/lib/node_modules` pokazuje tylko
`eslint`, `typescript`, `typescript-language-server` — nie `typescript-eslint`) — do lintowania
TypeScriptu trzeba go doinstalować **w projekcie** (`npm install -D typescript-eslint`), nie polegać
na globalnej instalacji.

**Warunki pracy:** bez okna (ESLint zawsze działa w terminalu), tylko CPU, praca lokalna na plikach
w katalogu zadania — jedyny ruch sieciowy to ewentualna instalacja `typescript-eslint`/wtyczek przez
npm (zweryfikowano: 95 pakietów `typescript-eslint` z zależnościami zainstalowało się w 2,6 s przez
pośrednika sieciowego).

## 3. Przegląd opcji istotnych w praktyce

| Flaga | Działanie |
|---|---|
| `eslint .` | Lintuje bieżący katalog rekursywnie wg configu. |
| `eslint plik.js dir/` | Lintuje wybrane pliki/katalogi. |
| `--fix` | Automatycznie poprawia to, co da się bezpiecznie poprawić (np. brakujące średniki, kolejność importów przy odpowiedniej wtyczce) i **zapisuje pliki**. |
| `--fix-dry-run` | Liczy, co dałoby się naprawić, ale nie zapisuje — do podglądu przed zgodą na zmianę. |
| `--max-warnings N` | Kod wyjścia ≠ 0, gdy liczba ostrzeżeń przekroczy N — świetne jako twarda brama w automatyzacji (`--max-warnings 0` = zero tolerancji na ostrzeżenia). |
| `-f json` / `-f json-with-metadata` | Wynik jako JSON do dalszego przetwarzania skryptem. |
| `--stdin --stdin-filename nazwa.js` | Lintuje kod z stdin (przydatne do sprawdzania fragmentu bez zapisu pliku tymczasowego). |
| `-c plik.mjs` | Wymusza konkretny plik konfiguracji zamiast szukania `eslint.config.*`. |
| `--no-config-lookup` | Ignoruje szukanie configu — działa tylko na regułach podanych inline (`--rule`) — dobre do szybkiego testu pojedynczej reguły na pliku bez tworzenia configu. |
| `--rule '{"regula":"error"}'` | Nadpisuje/dodaje pojedynczą regułę z wiersza poleceń — szybkie sprawdzenie bez edycji pliku configu. |
| `--print-config plik.js` | Wypisuje efektywną, w pełni rozwiniętą konfigurację dla danego pliku (po scaleniu wszystkich `extends`/nakładek) — najlepsze narzędzie diagnostyczne, gdy nie wiadomo, „która reguła skąd się wzięła". |
| `--report-unused-disable-directives` | Zgłasza błąd, gdy komentarz `// eslint-disable-line` jest zbędny (reguła i tak by nie zgłosiła błędu) — trzyma komentarze wyłączające w porządku. |
| `--quiet` | Pokazuje tylko błędy, ukrywa ostrzeżenia. |
| `--ignore-pattern 'wzorzec'` | Dodatkowy wzorzec ignorowania z wiersza poleceń (obok `ignores` w configu). |
| `--inspect-config` | Otwiera interaktywny inspektor konfiguracji w przeglądarce — na serwerze bez okna praktycznie bezużyteczne; zamiast tego używaj `--print-config`. |

## 4. Konfiguracja: `eslint.config.mjs` (płaska, ESLint ≥ 9)

Minimalny szkielet, tablica obiektów scalanych po kolei (późniejszy wpis nadpisuje wcześniejszy dla
tych samych plików):

```js
export default [
  { ignores: ["dist/**", "*.min.js", "node_modules/**"] }, // globalne ignorowanie
  {
    languageOptions: { ecmaVersion: 2023, sourceType: "module" },
    rules: {
      "no-unused-vars": "error",
      "no-undef": "error",
      eqeqeq: "warn",
    },
  },
];
```

Dla TypeScriptu (po `npm install -D typescript-eslint` w projekcie):

```js
import tseslint from "typescript-eslint";
export default tseslint.config(tseslint.configs.recommended);
```

**Ważna pułapka zweryfikowana na tym serwerze:** ESLint w trybie płaskiej konfiguracji szuka pliku
`eslint.config.*` **osobno dla każdego podkatalogu** — jeśli w podkatalogu monorepo zostanie
zapomniany `eslint.config.mjs` odwołujący się do pakietu, którego nie ma (np. po usunięciu
`node_modules` w katalogu prób), `eslint .` uruchomiony z katalogu nadrzędnego **wysypie się z
`ERR_MODULE_NOT_FOUND`**, mimo że główny config jest poprawny. Sprzątaj/sprawdzaj osierocone pliki
`eslint.config.*` w podkatalogach testowych, zanim odpalisz lint na całym drzewie.

## 5. Przepisy krok po kroku (przetestowane 28.09.2026)

Katalog prób: `.../skille/eslint/proby/`.

**1. Wersja i szybkie sprawdzenie dostępności.**
```bash
eslint --version
```
Wynik: `v10.10.0`, natychmiast.

**2. Lint pliku z typowymi błędami, odczyt raportu.**
```bash
cat > zly.js << 'EOF'
const x = 1;
function f() {
  if (x == 1) {
    console.log(niezdefiniowana);
  }
}
EOF
eslint zly.js
```
Wynik próby (85 ms): 3 błędy (`no-unused-vars` na `f`, `no-undef` na `console` i `niezdefiniowana`),
1 ostrzeżenie (`eqeqeq`), kod wyjścia `1`. Sprawdzaj zawsze kod wyjścia, nie tylko obecność tekstu w
wyjściu — pusty raport przy błędzie configu też bywa mylący.

**3. Autonaprawa bezpiecznych problemów.**
```bash
printf 'const a = 1\nconst b = 2;\n' > dofix.js
eslint --fix --rule '{"semi":"error"}' dofix.js
```
Wynik: ESLint dopisał brakujący średnik w pierwszej linii, zostawił błędy `no-unused-vars`
nienaprawialne automatycznie (usunięcie nieużywanej zmiennej mogłoby zmienić zachowanie programu —
ESLint naprawia tylko to, co uznaje za bezpieczne). Zawsze przejrzyj `git diff` po `--fix` przed
commitem — autonaprawa bywa poprawna składniowo, ale warto zobaczyć, co faktycznie się zmieniło.

**4. Podgląd, co `--fix` by zrobił, bez zapisu (przed zgodą klienta na automatyczną zmianę).**
```bash
eslint --fix-dry-run -f json dofix.js
```
Zwraca JSON z polem `output` zawierającym proponowaną treść pliku, bez modyfikacji dysku — bezpieczne
do pokazania „co by się zmieniło" przed wykonaniem właściwego `--fix`.

**5. Brama jakości: zero tolerancji na ostrzeżenia.**
```bash
eslint --rule '{"eqeqeq":"warn"}' zly.js --max-warnings 0
echo "kod wyjścia: $?"
```
Wynik: kod wyjścia `1` mimo że błąd był tylko ostrzeżeniem (`eqeqeq`) — `--max-warnings 0` traktuje
jedno ostrzeżenie jako niedopuszczalne. Używaj tego w automatycznej bramce jakości Nexusa zamiast
polegać wyłącznie na rozróżnieniu error/warning.

**6. Raport JSON do dalszego przetwarzania (np. zliczenie błędów per plik skryptem).**
```bash
eslint zly.js -f json > raport.json
python3 -c "import json;d=json.load(open('raport.json'));print(sum(len(f['messages']) for f in d))"
```
Format `json` jest stabilny między wersjami i najlepszy do integracji z własnymi skryptami agenta —
unikaj parsowania tekstowego formatu `stylish` (domyślnego), bo jego układ bywa różny zależnie od
liczby problemów.

**7. Lintowanie z stdin — sprawdzenie fragmentu bez zapisu pliku.**
```bash
echo 'const a=1' | eslint --stdin --stdin-filename test.js --rule '{"semi":"error"}'
```
Wynik: wykrywa `no-unused-vars` i `semi` mimo braku realnego pliku na dysku — przydatne, gdy agent
chce sprawdzić fragment kodu wygenerowany „w locie", zanim go zapisze.

**8. Ignorowanie katalogów wynikowych (żeby nie lintować zbudowanych paczek).**
```js
export default [
  { ignores: ["dist/**", "*.min.js"] },
  { rules: { "no-unused-vars": "error" } },
];
```
Zweryfikowano: plik `dist/bundle.min.js` z celowym błędem (`var z=1` bez `let/const`, gdyby była
reguła `no-var`) **nie pojawił się** w raporcie po dodaniu `ignores` — pierwszy obiekt w tablicy
configu z samym polem `ignores` działa globalnie dla całego przebiegu (odpowiednik dawnego
`.eslintignore`).

**9. Inline wyłączenie pojedynczej reguły w jednej linii (z uzasadnieniem w komentarzu).**
```js
// eslint-disable-next-line no-unused-vars
const nieuzywana = 1;
```
Zweryfikowano: kod wyjścia `0`, reguła nie zgłasza błędu dla tej linii. Używaj oszczędnie i zawsze z
komentarzem **dlaczego** — gołe `eslint-disable` bez uzasadnienia utrudnia przyszły przegląd kodu.
Dodaj `--report-unused-disable-directives` do bramki jakości, żeby wyłapywać zbędne wyłączenia.

**10. Lintowanie TypeScriptu — instalacja i konfiguracja `typescript-eslint`.**
```bash
npm init -y
npm install -D typescript-eslint
cat > eslint.config.mjs << 'EOF'
import tseslint from "typescript-eslint";
export default tseslint.config(tseslint.configs.recommended);
EOF
cat > zly.ts << 'EOF'
const x: number = "napis";
function f(a: any) { return a; }
EOF
eslint zly.ts
```
Wynik próby: instalacja `typescript-eslint` (95 pakietów) w **2,6 s**; lint złapał
`@typescript-eslint/no-unused-vars` (×2) i `@typescript-eslint/no-explicit-any`, ale **nie złapał**
niezgodności typu `number`/`string` w przypisaniu `x` — to potwierdza granicę opisaną w sekcji 1:
ESLint (nawet z presetem TS) nie zastępuje `tsc`. Uruchamiaj oba narzędzia w bramce, nigdy tylko
jedno zamiast drugiego.

**11. Diagnostyka efektywnej konfiguracji dla konkretnego pliku.**
```bash
eslint --print-config zly.js | head -30
```
Wypisuje pełną, rozwiniętą konfigurację (wszystkie reguły, `languageOptions`, `linterOptions`) po
scaleniu — nieoceniony pierwszy krok, gdy projekt klienta zgłasza „dziwną" regułę, a nie wiadomo,
skąd się wzięła (z `extends`, z nadpisania w podkatalogu, z presetu wtyczki).

**12. Format wyjścia dla starszych integracji CI (uwaga: część formaterów usunięta z rdzenia).**
```bash
eslint zly.js -f compact
```
Zweryfikowano: w ESLint 10 formatter `compact` **nie jest już wbudowany** — komunikat: „The compact
formatter is no longer part of core ESLint. Install it manually with `npm install -D
eslint-formatter-compact`.” Jeśli projekt klienta ma stary skrypt CI zakładający `-f compact`, `-f
checkstyle` itp., doinstaluj odpowiedni pakiet `eslint-formatter-*` albo przejdź na wbudowany `-f json`
i sformatuj wynik własnym skryptem — to prostsze i nie dokłada zależności.

## 6. Jakość, wydajność, pułapki

**Wydajność:** lint pojedynczego małego pliku to rząd 80–100 ms (głównie narzut startu Node +
parsowanie configu); przy dużych repo (tysiące plików) czas rośnie w przybliżeniu liniowo — dla
projektów Danaco (systemy web 200+ podstron) licz się z lintowaniem trwającym od kilku do
kilkudziesięciu sekund; ESLint domyślnie cache'uje wyniki między uruchomieniami przy fladze
`--cache` (nie testowanej tu wprost, ale standardowej) — warto włączyć w powtarzalnych bramkach CI,
żeby nie lintować niezmienionych plików od nowa za każdym razem.

**Typowe błędy i naprawa:**
- `ERR_MODULE_NOT_FOUND` przy starcie — brakujący pakiet importowany w `eslint.config.mjs` (np.
  `typescript-eslint` nie zainstalowany) **albo** osierocony config w podkatalogu bez własnego
  `node_modules` (patrz sekcja 4). Sprawdź `eslint --print-config <plik>` i `npm ls <pakiet>`.
  Sprawdzaj też podkatalogi katalogu docelowego, nie tylko katalog główny.
  Traktuj to jako pierwszy podejrzany trop.
- `No files matching the pattern were found` — wzorzec ignoruje wszystko (np. zbyt szeroki
  `ignores`) albo katalog nie istnieje. Sprawdź `ignores` w configu przez `--print-config`.
  Jeśli klient używa `.eslintrc.json` (stary format) — ESLint 10 go zignoruje bez błędu w niektórych
  konfiguracjach; upewnij się, że rzeczywiście istnieje `eslint.config.*` przed zgłoszeniem „lint nic
  nie znalazł" jako błędu w kodzie.
- Konflikt z `prettier` (reguły stylistyczne ESLint i formatowanie prettiera się kłócą, każde
  uruchomienie zmienia to, co drugie właśnie poprawiło) — nie włączaj w ESLint reguł czysto
  formatujących (spacing, quotes, indent), zostaw to całkowicie `prettier`; jeśli projekt ma stary
  `eslint-config-prettier`, sprawdź, czy faktycznie wyłącza kolidujące reguły.
- Reguła zgłasza błąd, którego nie widać w edytorze klienta — zwykle różnica wersji `eslint.config.*`
  między repo a lokalnym ustawieniem edytora; `--print-config` na serwerze jest źródłem prawdy dla
  automatyzacji Nexusa, nie ustawienia edytora klienta.

**Poziom jakości:** dla projektów Danaco (systemy web, nie jednorazowe skrypty) trzymaj co najmniej
`no-unused-vars`, `no-undef`, `eqeqeq` jako `"error"` (nie `"warn"`) w bramce — to łapie realne błędy,
nie tylko styl. Dla TypeScriptu zawsze dokładaj `tsc --noEmit` obok ESLint, nigdy zamiast niego.

## 7. Łączenie z innymi programami i weryfikacja wyniku

Kolejność w typowej bramce jakości Danaco: `eslint . --max-warnings 0` → `tsc --noEmit` →
`prettier --check .` → (dla projektów web) `stylelint` na CSS → `playwright test` na zbudowanej
aplikacji. Weryfikacja wyniku to przede wszystkim **kod wyjścia** (`$?` == 0 dla wszystkich czterech)
— dla raportowania zbiorczego zbieraj `-f json` z każdego narzędzia i licz błędy skryptem, zamiast
polegać na parsowaniu tekstu. `depcruise` i `knip` uzupełniają ESLint o analizę **między plikami**
(granice modułów, martwe eksporty), której ESLint (patrzący na jeden plik naraz) nie widzi.

## 8. Licencja

ESLint: licencja MIT (OpenJS Foundation) — wolna do użytku komercyjnego. `typescript-eslint`:
licencja MIT. Wtyczki dodatkowe (np. `eslint-plugin-react`, `eslint-plugin-jsx-a11y`) instalowane per
projekt mają zwykle też MIT, ale **sprawdzaj licencję każdej wtyczki** dodawanej do projektu klienta
(`npm view <pakiet> license`) przed użyciem w projekcie komercyjnym.

## 9. Materiały uzupełniające

`references/reguly-i-wtyczki.md` — przegląd najważniejszych wbudowanych reguł ESLint po kategoriach,
popularne wtyczki (React, importy, dostępność) i wzorzec współdzielonej konfiguracji dla wielu
projektów Danaco (`eslint.config.mjs` importujący wspólny plik bazowy).

## Polecenia oxlint i biome – szybkie lintery w Rust

Oba działają jako zapas albo zamiennik ESLinta tam, gdzie liczy się czas. Bramka jakości (`bramka`) używa `oxlint` w trybie szybkim.

| Polecenie | Wersja | Zastosowanie |
|---|---|---|
| `oxlint` (`/danaco/programy/bin/oxlint`) | 1.86.0 | lint JS/TS (reguły correctness) w dużych repozytoriach; konfiguracja `-c .oxlintrc.json` |
| `biome` (`/danaco/programy/bin/biome`) | 2.5.14 | lint i formatowanie JS/TS/JSON w jednym narzędziu; konfiguracja `biome.json` |

Przykłady: `oxlint .` (raport z liczbą ostrzeżeń i błędów), `biome check .` (lint i sprawdzenie formatu), `biome check --write .` (poprawki bezpieczne), `biome format --write .`. Próba na pliku z instrukcją `debugger;`: oxlint zgłosił `no-debugger` i `no-unused-vars` jako ostrzeżenia, biome – błąd i kod wyjścia różny od zera. Biome uruchamiany bez `biome.json` używa ustawień domyślnych, więc wynik może się różnić od wyniku ESLinta z konfiguracją projektu. Reguł projektu nie należy zastępować tymi narzędziami bez zgody właściciela repozytorium.
