---
name: depcruise
description: >
  Mapowanie i wymuszanie granic architektonicznych między modułami JS/TS poleceniami `depcruise`,
  `depcruise-baseline`, `depcruise-fmt` (dependency-cruiser) na serwerze Danaco Nexus. Użyj tego
  skilla, gdy trzeba: sprawdzić, czy kod łamie zamierzone granice warstw (`depcruise src --validate`,
  np. „UI nie może importować bezpośrednio z bazy danych"), wykryć cykliczne zależności między
  modułami (import A→B→A), zwizualizować graf zależności projektu (`-T dot`/`-T mermaid` do obrazka),
  zamrozić obecny stan istniejących naruszeń jako punkt odniesienia przy wprowadzaniu reguł na starym
  projekcie (`depcruise-baseline`), albo sformatować surowy JSON wyniku do czytelnej postaci
  (`depcruise-fmt`). Sięgaj po ten skill, gdy pytanie dotyczy „co WOLNO importować skąd" — to inna
  perspektywa niż `knip` (co jest martwe) i `jscpd` (co jest powielone); `depcruise` jest jedynym
  narzędziem tu opisanym, które rozumie i wymusza **kierunek** zależności między warstwami architektury.
---

# dependency-cruiser (depcruise) na serwerze Danaco Nexus

## 1. Do czego to służy

dependency-cruiser buduje pełny graf importów projektu JS/TS i pozwala zdefiniować **reguły
zabronione** (`forbidden`) na tym grafie: które moduły/warstwy nie mogą importować z których innych.
To narzędzie egzekwowania architektury — pilnuje, żeby warstwa prezentacji (UI) nie sięgała
bezpośrednio do warstwy danych z pominięciem logiki biznesowej, żeby moduł „wspólny"/„utils" nie
importował niczego z konkretnych funkcji domenowych (odwrócona zależność), i żeby nie powstawały
cykle importów utrudniające zrozumienie i testowanie kodu. Trzy powiązane polecenia w tym samym
pakiecie: `depcruise` (główna walidacja/wizualizacja), `depcruise-baseline` (zapisuje obecny stan
naruszeń jako „znane, akceptowane na razie" — do stopniowego wprowadzania reguł na istniejącym
kodzie), `depcruise-fmt` (formatuje już wygenerowany JSON wyniku do innej postaci bez ponownego
skanowania projektu).

**Mocne strony:** reguły definiowane precyzyjnie (wzorce ścieżek regex, nie tylko nazwy plików),
wbudowane wykrywanie cykli (`circular: true`), wiele formatów wyjścia w tym graficzne (`dot` → SVG
przez `graphviz`, `mermaid`), mechanizm „known violations" do bezpiecznego wprowadzania reguł na
dużym, istniejącym projekcie bez blokowania całej pracy od razu.

**Kiedy NIE używać / czym zastąpić:**
- Do wykrywania martwego kodu — to `knip` (depcruise mapuje **dozwolone kierunki** importów, nie
  **czy dany import w ogóle jest używany**).
- Do wykrywania powielonego kodu — to `jscpd`.
- Do sprawdzania błędów logicznych w pojedynczym pliku — to `eslint` (choć `eslint-plugin-import`
  częściowo nakłada się na depcruise dla prostszych reguł ścieżek importu — depcruise jest
  potężniejszy dla reguł całego grafu/architektury, `eslint-plugin-import` wygodniejszy, gdy chcesz
  mieć wszystko w jednym przebiegu lintera).
- Na małym, jednowarstwowym skrypcie bez podziału na moduły/warstwy — narzut definiowania reguł
  architektonicznych nie ma tu zastosowania.

## 2. Wersja i uruchamianie na serwerze Nexusa

Ścieżki na serwerze testowym: `/danaco/programy/kod/node/bin/depcruise`,
`/danaco/programy/kod/node/bin/depcruise-baseline`, `/danaco/programy/kod/node/bin/depcruise-fmt`.
Zweryfikowana wersja (28.09.2026): **18.3.1** dla wszystkich trzech (to jeden pakiet npm
`dependency-cruiser` z trzema poleceniami wiersza poleceń).

**Zweryfikowane ostrzeżenie przy każdym uruchomieniu na tym serwerze** (nieszkodliwe, ale zawsze się
pojawia): „You're running a globally installed dependency-cruiser. We recommend to install and run
it as a local devDependency..." — dependency-cruiser globalny (jak tu, w `node/bin`) działa
poprawnie dla czystego JS, ale **nie ma dostępu** do transpilerów projektu (TypeScript, Vue, Svelte)
zainstalowanych lokalnie w `node_modules` klienta — dla projektów TypeScript/Vue/Svelte zainstaluj
`npm install -D dependency-cruiser` lokalnie i uruchamiaj przez `npx depcruise`/lokalną binarkę,
analogicznie do pułapek opisanych w skillach `vite` i `playwright`.

**Warunki pracy:** bez okna, tylko CPU, praca lokalna na plikach projektu, bez ruchu sieciowego. Do
wizualizacji grafu (`-T dot` → SVG) wymagany jest `dot` (Graphviz, dostępny na serwerze pod
`/usr/bin/dot`).

## 3. Przegląd opcji istotnych w praktyce

| Flaga | Działanie |
|---|---|
| `depcruise ścieżka --validate` | Sprawdza graf zależności wg reguł z pliku configu (domyślnie `.dependency-cruiser.(c\|m)js`) — **wymaga** configu, chyba że `--no-config`. |
| `--no-config` | Analiza bez reguł walidacji — tylko budowa grafu (do wizualizacji/eksportu, bez sprawdzania naruszeń). |
| `-c, --config plik` | Wymusza konkretny plik configu zamiast domyślnej lokalizacji. |
| `-T, --output-type typ` | Format wyjścia: `err` (czytelny raport błędów, domyślny), `err-html`, `dot`/`ddot` (do Graphviz), `archi` (uproszczony graf architektury wysokiego poziomu), `d2`, `mermaid`, `text`, `json`. |
| `-f, --output-to plik` | Zapisuje wynik do pliku (`-` = stdout, domyślne). |
| `-I, --include-only regex` | Ogranicza analizę do modułów pasujących do wzorca. |
| `-F, --focus regex` | Pokazuje tylko wybrane moduły + ich bezpośrednich sąsiadów (czytelniejszy graf dla dużego projektu — zamiast całości, tylko okolica interesującego modułu). |
| `-R, --reaches regex` | Pokazuje moduły pasujące do wzorca + WSZYSTKO co do nich prowadzi (odwrotność `--focus` — „kto zależy od tego modułu, pośrednio też"). |
| `-A, --affected [rewizja]` | Tylko moduły zmienione od danej rewizji gita + wszystko co do nich prowadzi — szybka walidacja tylko realnie zmienionej części dużego repo. |
| `-x, --exclude regex` | Wyklucza moduły pasujące do wzorca (np. `node_modules`, `dist`). |
| `-m, --metrics` | Dolicza metryki stabilności (instability/abstractness) — przydatne przy ocenie jakości architektury, nie tylko naruszeń reguł. |
| `depcruise-baseline ścieżka` | Skanuje projekt i zapisuje WSZYSTKIE obecne naruszenia jako „znane" do `.dependency-cruiser-known-violations.json` — używane potem w `options.knownViolations` configu, żeby `--validate` ignorował istniejący dług, ale łapał NOWE naruszenia. |
| `depcruise-fmt plik.json` | Formatuje istniejący JSON wyniku (z wcześniejszego `-T json`) do innego formatu **bez ponownego skanowania kodu** — szybkie, gdy chcesz kilka różnych widoków tego samego przebiegu analizy. |

## 4. Definicja reguł: `.dependency-cruiser.js`

```js
export default {
  forbidden: [
    {
      name: "ui-nie-moze-ominac-logiki",
      severity: "error",
      comment: "warstwa-ui nie może importować bezpośrednio z warstwa-dane, tylko przez warstwa-logika",
      from: { path: "^src/warstwa-ui" },
      to: { path: "^src/warstwa-dane" },
    },
    {
      name: "no-circular",
      severity: "error",
      comment: "cykliczne importy utrudniają zrozumienie i testowanie kodu",
      from: {},
      to: { circular: true },
    },
  ],
  options: {},
};
```

Wzorcowa konfiguracja `.dependency-cruiser.cjs` dla projektów Danaco leży w
`/danaco/programy/zasoby/wzorce/.dependency-cruiser.cjs` — startuj z niej zamiast pisać reguły od zera.

## 5. Przepisy krok po kroku (przetestowane 28.09.2026)

Katalog prób: `.../skille/depcruise/proby/`, projekt testowy z warstwami
`warstwa-ui`/`warstwa-logika`/`warstwa-dane`, gdzie `warstwa-ui` celowo importuje bezpośrednio z
`warstwa-dane` (naruszenie zamierzonej architektury).

**1. Wersje wszystkich trzech poleceń.**
```bash
depcruise --version; depcruise-baseline --version; depcruise-fmt --version
```
Wynik: `18.3.1` dla wszystkich trzech.

**2. Walidacja bez configu — jawny błąd, nie ciche przepuszczenie.**
```bash
depcruise src --validate
```
Wynik: `ERROR: Can't open a config file (.dependency-cruiser.(c|m)js) at the default location.` —
depcruise **wymaga** configu do `--validate` (w przeciwieństwie do samej analizy/wizualizacji grafu,
która może działać bez reguł przez `--no-config`). Podpowiedź w komunikacie: `--init` (generator
configu interaktywny) albo `--no-config` (analiza bez reguł).

**3. Analiza samego grafu bez reguł (do wizualizacji/eksportu).**
```bash
depcruise src --no-config -T json -f wynik.json
```
Wynik: plik JSON z pełnym grafem (4 moduły w testowym projekcie) — użyteczne jako dane wejściowe do
dalszego przetwarzania (np. przez `depcruise-fmt`) bez konieczności definiowania reguł walidacji.

**4. Wykrycie realnego naruszenia reguły granic warstw.**
```bash
cat > .dependency-cruiser.js << 'EOF'
export default {
  forbidden: [{
    name: "ui-nie-moze-ominac-logiki", severity: "error",
    from: { path: "^src/warstwa-ui" }, to: { path: "^src/warstwa-dane" },
  }],
  options: {},
};
EOF
depcruise src --config .dependency-cruiser.js --validate
echo "kod: $?"
```
Wynik: `error ui-nie-moze-ominac-logiki: src/warstwa-ui/panel.js → src/warstwa-dane/repo.js`, kod
wyjścia **`1`** (sprawdzone bez zanieczyszczenia przez pipe do `tail` — w skrypcie zawsze sprawdzaj
`$?` bezpośrednio po komendzie, nie po pośrednim `| tail`/`| grep`, bo wtedy dostaniesz kod wyjścia
tego pośredniego polecenia, nie depcruise).

**5. Wykrycie cyklu importów.**
```bash
cat > .dependency-cruiser-cycle.js << 'EOF'
export default {
  forbidden: [{ name: "no-circular", severity: "error", from: {}, to: { circular: true } }],
  options: {},
};
EOF
# src/a.js importuje z src/b.js, src/b.js importuje z powrotem z src/a.js
depcruise src --config .dependency-cruiser-cycle.js --validate
```
Wynik: `error no-circular: src/a.js → src/b.js → src/a.js` — czytelna ścieżka cyklu, nie tylko
informacja „gdzieś jest cykl". Cykle importów są szczególnie trudne do wychwycenia ręcznym przeglądem
kodu przy większej liczbie plików — to jedna z najbardziej wartościowych automatycznych kontroli tego
narzędzia.

**6. Wizualizacja grafu jako obraz SVG.**
```bash
depcruise src --no-config -T dot -f graf.dot
dot -Tsvg graf.dot -o graf.svg
```
Wynik: plik `.dot` (format Graphviz) przekonwertowany do SVG przez `dot` — czytelny graf modułów z
katalogami jako klastrami. Przydatne do dołączenia do dokumentacji architektury projektu Danaco albo
do szybkiego zrozumienia struktury nieznanego, przejmowanego projektu klienta.

**7. Zamrożenie obecnego stanu naruszeń jako punkt odniesienia (wprowadzanie reguł na starym
projekcie bez blokowania całej pracy).**
```bash
depcruise-baseline src
```
Wynik: `new: 1 (running in 'full' mode => added to the baseline)` — plik
`.dependency-cruiser-known-violations.json` zapisany z obecnym naruszeniem. Użyj tego **raz**, gdy
wprowadzasz nową regułę architektoniczną na istniejącym, dużym projekcie klienta pełnym już
istniejących naruszeń — zamiast blokować całą pracę od razu, baseline akceptuje dług istniejący, ale
**nowe** naruszenia tego samego typu nadal będą łapane.

**8. Użycie baseline w configu — znane naruszenia przestają blokować, nowe nadal są łapane.**
```js
import baseline from "./.dependency-cruiser-known-violations.json" with { type: "json" };
export default {
  forbidden: [{ name: "ui-nie-moze-ominac-logiki", severity: "error",
    from: { path: "^src/warstwa-ui" }, to: { path: "^src/warstwa-dane" } }],
  options: { knownViolations: baseline },
};
```
Wynik próby: `✔ no dependency violations found` + `‼ 1 known violations ignored. Run with
--no-ignore-known to see them.`, kod wyjścia `0` — istniejące naruszenie przestało blokować bramę,
ale mechanizm jawnie informuje, że coś zostało pominięte (nie chowa tego po cichu), i `--no-ignore-known`
pozwala w każdej chwili zobaczyć pełną listę zignorowanego długu.

**9. Formatowanie istniejącego wyniku JSON bez ponownego skanowania.**
```bash
depcruise-fmt wynik.json
```
Wynik: `✔ no dependency violations found (4 modules, 4 dependencies cruised)` — `depcruise-fmt`
przyjmuje JSON wygenerowany wcześniej (np. w przepisie 3) i formatuje do domyślnego czytelnego
raportu **bez** ponownego przechodzenia po plikach projektu — szybsze, gdy potrzebujesz kilku różnych
widoków (np. `err` do terminala i `dot` do obrazka) tego samego przebiegu analizy dużego projektu.

**10. Ograniczenie analizy do zmienionych plików (szybka walidacja w dużym repo).**
```bash
depcruise src --config .dependency-cruiser.js --validate -A main
```
`-A` (`--affected`) ogranicza analizę do modułów zmienionych względem podanej rewizji gita (domyślnie
`main`) plus wszystkiego, co do nich prowadzi — przydatne w bramce CI dla dużych systemów web
Danaco (200+ podstron), gdzie pełne skanowanie całego repo przy każdej zmianie byłoby marnotrawstwem
czasu.

**11. Skupienie wizualizacji na okolicy jednego modułu (czytelny graf dla dużego projektu).**
```bash
depcruise src --no-config -T dot -F "warstwa-dane" -f graf-fokus.dot
```
Zamiast pełnego, nieczytelnego grafu całego dużego projektu, pokazuje tylko moduł `warstwa-dane` i
jego bezpośrednich sąsiadów — dużo bardziej użyteczne do zrozumienia konkretnego fragmentu
architektury niż graf 200+ modułów naraz.

**12. Metryki stabilności architektury.**
```bash
depcruise src --no-config -m -T json -f metryki.json
```
Dolicza metryki `instability`/`abstractness` per moduł (miary z zasad projektowania „stable
dependencies principle") — bardziej zaawansowana ocena jakości architektury niż tylko binarne
naruszenie/brak naruszenia reguły; przydatne przy głębszym audycie architektonicznym dużego,
dojrzałego projektu.

## 6. Jakość, wydajność, pułapki

**Wydajność:** analiza małego projektu testowego to ułamki sekundy; dla dużych systemów web (200+
podstron, setki modułów) czas rośnie z rozmiarem grafu, ale `-A`/`--affected` (przepis 10) pozwala
ograniczyć koszt w codziennej pracy do tylko realnie zmienionej części.

**Typowe błędy i naprawa:**
- `Can't open a config file` — brak `.dependency-cruiser.(c|m)js`; dodaj config (sekcja 4) albo użyj
  `--no-config` dla samej analizy bez walidacji reguł.
- Kod wyjścia sprawdzany po `| tail`/`| grep` pokazuje `0` mimo naruszeń — klasyczna pułapka pipe w
  bash (`$?` to kod ostatniego polecenia w potoku); sprawdzaj `$?` bezpośrednio po `depcruise`, albo
  użyj `set -o pipefail` w skrypcie.
- Ostrzeżenie o globalnej instalacji przy każdym uruchomieniu — nieszkodliwe dla czystego JS, ale dla
  TypeScript/Vue/Svelte zainstaluj lokalnie (patrz sekcja 2) — bez tego depcruise może nie rozpoznać
  poprawnie typów/aliasów importu specyficznych dla transpilera projektu.
- Reguła nie łapie oczekiwanego naruszenia — sprawdź wzorce `path` w `from`/`to` (to regex, literówka
  w wyrażeniu regularnym cicho nie dopasowuje niczego, nie zgłasza błędu składni w prostych
  przypadkach) — testuj regex osobno (`python3 -c "import re; print(re.search(r'wzorzec', 'sciezka'))"`),
  jeśli reguła „nie działa".
- `knownViolations` z baseline ukrywa naruszenie, którego już dawno nie ma w kodzie (naprawione, ale
  baseline nie odświeżony) — okresowo regeneruj baseline (`depcruise-baseline` ponownie) i porównaj z
  poprzednim, żeby wykryć, co realnie zostało naprawione i usunąć to z pliku wyjątków.

**Poziom jakości:** dla nowych projektów Danaco zdefiniuj reguły granic warstw **od początku**
(przepis 4) — łatwiej utrzymać porządek architektoniczny od startu niż porządkować duży, spleciony
kod później. Dla przejmowanych projektów klienta użyj `depcruise-baseline`, żeby wprowadzić reguły
bez blokowania całej pracy, i planuj stopniowe zmniejszanie baseline w czasie.

## 7. Łączenie z innymi programami i weryfikacja wyniku

`depcruise --validate` to zwykle **dodatkowy** krok w bramce jakości dla projektów Danaco o
zdefiniowanej architekturze warstwowej — obok `eslint`/`tsc`/`knip`. Kolejność: `eslint .` → `tsc
--noEmit` → `depcruise src --validate` (granice architektury) → `knip` (martwy kod, cyklicznie, nie w
każdej bramce) → `jscpd` (duplikacja, cyklicznie). Graf wizualny (`-T dot` → SVG) warto dołączyć do
dokumentacji architektury projektu i odświeżać przy większych refaktoryzacjach. Weryfikacja wyniku:
kod wyjścia `depcruise --validate` (`0` = brak naruszeń poza baseline), liczba `known violations
ignored` w czasie — malejąca tendencja to dobry znak porządkowania długu technicznego.

## 8. Licencja

dependency-cruiser: licencja MIT — wolna do użytku komercyjnego.

## 9. Materiały uzupełniające

`references/wzorce-regul-architektury.md` — pogłębiony przegląd typowych reguł architektonicznych dla
projektów warstwowych/modularnych Danaco (monorepo, wzorzec „feature folders", zakaz importów
cyklicznych na poziomie całego repo), oraz integracja wizualizacji grafu z dokumentacją projektu.

## Polecenie madge

`madge` 8.0.0 (`/danaco/programy/kod/node/bin/madge`) buduje graf zależności modułów JS/TS (CommonJS, ES6, AMD) bez pliku reguł. Reguły architektury (kto komu wolno importować) pilnuje `depcruise`; madge służy do szybkiego rozpoznania i obrazu grafu.

| Opcja | Znaczenie |
|---|---|
| `--circular` (`-c`) | cykliczne importy |
| `--summary` (`-s`) | liczba zależności każdego modułu |
| `--orphans`, `--leaves` | moduły, których nikt nie importuje, oraz bez własnych zależności |
| `--depends PLIK` | które moduły zależą od podanego pliku |
| `--extensions ts,tsx`, `--ts-config tsconfig.json` | obsługa TypeScriptu |
| `--image graf.svg` (`-i`) | obraz grafu przez Graphviz (`dot` jest w PATH) |
| `--json`, `--dot` | wynik maszynowy |

Próba na dwóch plikach importujących się nawzajem: `madge --circular src` wypisuje „Found 1 circular dependency! 1) a.js > b.js”, a `madge --summary src` – po jednej zależności dla każdego pliku. Typowe wywołanie w projekcie TypeScript: `madge --circular --extensions ts,tsx --ts-config tsconfig.json src/`.
