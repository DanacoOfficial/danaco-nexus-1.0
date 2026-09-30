---
name: tlumaczenia-i-i18n
description: Paczka dwóch narzędzi zarządzania tłumaczeniami — i18next-cli (wyciąganie kluczy tłumaczeń z kodu JS/TS/React, status pokrycia, synchronizacja języków, wykrywanie tekstu na sztywno) oraz translate-toolkit (konwersje i kontrola jakości plików tłumaczeń PO/XLIFF/JSON/YAML w dowolnym ekosystemie, nie tylko JS). Sięgaj po tę paczkę przy internacjonalizacji strony/aplikacji klienta — wyciągnięcie kluczy do przetłumaczenia, sprawdzenie kompletności tłumaczeń, konwersja między formatami plików tłumaczeń.
license: i18next-cli — MIT; translate-toolkit — GPL-2.0-or-later. Oba bez ograniczeń użycia komercyjnego (translate-toolkit jako narzędzie wiersza poleceń przetwarzające pliki tłumaczeń klienta, nie biblioteka wbudowywana w jego kod).
---

# tlumaczenia-i-i18n — i18next-cli i translate-toolkit

## 1. Do czego służy i kiedy sięgać

Dwa narzędzia pokrywające dwa różne ekosystemy tego samego problemu: **i18next-cli** to nowoczesny,
zunifikowany CLI dla bibliotek `i18next`/`react-i18next` (najpopularniejszy stos i18n w JS/React) —
wyciąga klucze wywołań `t('klucz')` z kodu źródłowego, aktualizuje pliki zasobów JSON, pokazuje status
tłumaczenia (ile % kluczy przetłumaczonych w każdym języku), synchronizuje strukturę między językami.
**translate-toolkit** to dojrzały, wieloletni zestaw konwerterów i kontroli jakości dla klasycznego
formatu gettext (`.po`) i pokrewnych (XLIFF, JSON, YAML, właściwości Java) — niezależny od
konkretnego frameworka, używany w tłumaczeniu dokumentacji, aplikacji desktopowych, stron opartych o
gettext.

**Mocne strony:**
- `i18next-cli extract` automatycznie rozpoznaje wywołania `t()` w kodzie (w tym z pluralizacją —
  `{count}` generuje automatycznie klucze `_one`/`_other`) — nie trzeba ręcznie utrzymywać listy
  kluczy w miarę rozwoju kodu.
- `i18next-cli status` daje natychmiastowy, wizualny raport pokrycia tłumaczeń per język.
- `translate-toolkit` ma **dziesiątki konwerterów** (`csv2po`, `json2po`, `po2html`, `html2po`,
  `po2csv` i wiele innych) — uniwersalny "scyzoryk" do przenoszenia tłumaczeń między formatami.
- `pofilter` (część translate-toolkit) to gotowa kontrola jakości lingwistycznej (nieprzetłumaczone
  ciągi, niespójna interpunkcja, niedopasowane zmienne) bez pisania własnych reguł.

**Kiedy NIE używać i czym zastąpić:**
- Projekt bez i18next (inny framework i18n JS, np. `next-intl`, `lingui`) — `i18next-cli` rozumie
  wyłącznie konwencje i18next; sprawdź, czy projekt klienta faktycznie używa tej biblioteki przed
  założeniem, że `extract` znajdzie cokolwiek.
- Tłumaczenie MASZYNOWE (automatyczne wygenerowanie przekładu) — żadne z tych narzędzi nie tłumaczy
  samodzielnie; `i18next-cli localize`/`locize-*` łączy się z zewnętrzną usługą Locize (poza zakresem
  bez klucza API), `translate-toolkit` operuje na już istniejących tłumaczeniach człowieka.
- Zarządzanie tłumaczeniami w dużym zespole z workflow redakcyjnym (recenzja, komentarze) — to zadanie
  dla platformy TMS (Translation Management System, np. Locize/Crowdin), te narzędzia to CLI do
  plików lokalnych, nie platforma współpracy.

## 2. Uruchamianie na serwerze Nexusa i warunki pracy agenta

Oba polecenia są w `PATH` przez `/danaco/programy/bin/`. Agent Nexusa uruchamia je przez
`run_program` w piaskownicy zadania — kod źródłowy i pliki tłumaczeń klienta leżą w katalogu roboczym
zadania. Oba pracują **w pełni offline**, bez sieci (poza opcjonalnymi podkomendami `i18next-cli
locize-*`, które łączą się z zewnętrzną usługą Locize — wymagają klucza API, patrz sekcja 3), bez
okna, wyłącznie na CPU.

**Krytyczna, potwierdzona pułapka `i18next-cli extract`:** bez pliku konfiguracyjnego w katalogu
projektu, polecenie **próbuje interaktywnie zapytać** "Configuration file not found. Would you like
to create one now?" — w piaskownicy bez terminala interaktywnego to kończy się błędem
`ExitPromptError: User force closed the prompt` (stdin nie jest TTY, więc monit nie dostaje
odpowiedzi i pęka). **Zawsze przygotuj plik konfiguracyjny (`i18next.config.ts`/`.js`) RĘCZNIE przed
uruchomieniem `extract`** — patrz przepis 4.2.

## 3. Przegląd poleceń i opcji istotnych w praktyce

### i18next-cli
| Podkomenda | Działanie |
|---|---|
| `extract` | skanuje kod wg `input` z configu, wyciąga klucze `t()`, aktualizuje pliki zasobów |
| `status [LOKALIZACJA]` | procent przetłumaczonych kluczy per język; z argumentem — szczegóły dla jednego języka |
| `sync` | synchronizuje STRUKTURĘ kluczy języka drugorzędnego z językiem głównym (dodaje brakujące, usuwa nadmiarowe) |
| `types` | generuje definicje TypeScript z plików zasobów (autouzupełnianie kluczy w edytorze) |
| `lint` | wykrywa teksty "na sztywno" w kodzie zamiast wywołań `t()` |
| `rename-key STARY NOWY` | zmienia nazwę klucza we WSZYSTKICH plikach źródłowych i zasobów naraz |
| `init` | interaktywny kreator configu (w piaskownicy przygotuj config ręcznie zamiast tego) |

### translate-toolkit
**Wywoływane jako dyspozytor: `translate-toolkit <podpolecenie> <argumenty>`** — bez argumentu
wypisuje pełną listę dziesiątek dostępnych konwerterów (`csv2po`, `json2po`, `po2json`, `html2po`,
`po2html`, `moz2po`, `idml2po` i inne, wg wzorca `FORMAT2po`/`po2FORMAT`), plus narzędzia kontroli
jakości nieopisane tym wzorcem: `pocount` (statystyki tłumaczenia), `pofilter` (kontrola
lingwistyczna), `pomerge`/`posplit` (łączenie/dzielenie plików `.po`).

## 4. Przepisy krok po kroku (przetestowane na ns341156)

Próby w `~/tmp/skille-proby/tlumaczenia-i-i18n/`.

### 4.1 i18next-cli — wersja i pomoc
```
i18next-cli --version
i18next-cli --help
```
**Wynik próby:** **1.74.2**, 0,2–0,3 s; pełna lista jedenastu podkomend potwierdzona (tabela w
sekcji 3), w tym zaawansowane `instrument`/`localize` (automatyczna instrumentacja kodu tekstem na
sztywno → wywołania `t()`) i integracja z platformą Locize.

### 4.2 i18next-cli — konfiguracja i ekstrakcja kluczy (z pluralizacją)
```javascript
// i18next.config.ts
export default {
  locales: ["en", "pl"],
  extract: {
    input: ["src/**/*.{js,jsx,ts,tsx}"],
    output: "locales/{{language}}/{{namespace}}.json"
  }
};
```
```javascript
// src/app.js
const { t } = useTranslation();
t('powitanie.tytul');
t('powitanie.opis', {count: 3});
```
```
i18next-cli extract
```
**Wynik próby:** 0,2 s, `✔ Extraction complete!`, pliki `locales/en/translation.json` i
`locales/pl/translation.json` utworzone automatycznie z zagnieżdżonym kluczem `powitanie.tytul` ORAZ
**dwiema formami pluralizacji** `powitanie.opis_one`/`powitanie.opis_other` — automatycznie
rozpoznane z obecności parametru `{count}` w wywołaniu `t()`, zgodnie z regułami liczby mnogiej
i18next, bez ręcznego dopisywania wariantów.

### 4.3 i18next-cli — status pokrycia tłumaczeń
```
i18next-cli status
```
**Wynik próby:** 0,2 s, czytelny raport z paskiem postępu (linie oznaczone w konsoli małymi ikonami
klucza/globusa, tu pominiętymi): `Keys Found: 5`, `Locales: en, pl`,
`pl: [□□□□□□□□□□□□□□□□□□□□] 0% (0/5 keys) — 5 untranslated`, zakończony błędem **`Error: Incomplete
translations detected`** (kod wyjścia niezerowy) — gotowa bramka CI: dopóki tłumaczenie polskie nie
jest kompletne, polecenie kończy się błędem.

### 4.4 i18next-cli — synchronizacja struktury między językami
```bash
# po recznej edycji locales/en/translation.json (dodanie tlumaczenia "tytul": "Witaj")
i18next-cli sync
```
**Wynik próby:** 0,2 s, `✔ Synchronization complete!`, `✓ Synchronized: locales/pl/translation.json`
— struktura kluczy pliku polskiego dopasowana do angielskiego (języka głównego wg `locales[0]` w
konfiguracji), bez nadpisania już istniejących tłumaczeń polskich, tylko uzupełnienie/uporządkowanie
struktury.

### 4.5 translate-toolkit — statystyki tłumaczenia pliku PO
```
translate-toolkit pocount przyklad.po
```
**Wynik próby:** natychmiastowe, czytelna tabela: `Translated: 1 (50%)`, `Untranslated: 1 (50%)`,
liczba słów źródłowych i przetłumaczonych osobno — szybki przegląd stanu tłumaczenia klasycznego
pliku gettext bez otwierania go w edytorze.

### 4.6 translate-toolkit — kontrola jakości lingwistycznej
```
translate-toolkit pofilter -i przyklad.po -o wyniki-pofilter.po
```
**Wynik próby:** natychmiastowe, wynikowy plik zawiera oryginalne wpisy PLUS automatyczny komentarz
przy problematycznym wpisie: `# (pofilter) untranslated: Checks whether a string has been translated
at all.` nad kluczem `"Zapisz"` (który rzeczywiście nie miał tłumaczenia w pliku wejściowym) —
`pofilter` dorzuca DIAGNOSTYCZNE komentarze bezpośrednio do kopii pliku `.po`, czytelne dla tłumacza
otwierającego plik w dowolnym edytorze PO, nie tylko w raporcie osobnym.

### 4.7 Potwierdzona pułapka: `translate-toolkit` jako dyspozytor, nie samodzielne polecenie
```
translate-toolkit --version
```
**Wynik próby:** `Nieznane polecenie translate-toolkit: --version`, kod 2 — **`translate-toolkit`
samo w sobie NIE MA własnych flag `--version`/`--help`**, zawsze wymaga nazwy konkretnego
podpolecenia jako pierwszego argumentu (`pocount`, `po2json`, `pofilter` itd.) — wywołanie BEZ
argumentów wypisuje pełną listę dostępnych podpoleceń zamiast pomocy ogólnej.

### 4.8 translate-toolkit `pofilter --gnome` — dokładna lokalizacja problemów jakościowych
```bash
translate-toolkit pofilter --gnome przyklad.po wynik-filter.po
```
**Wynik próby:** plik wynikowy z komentarzami `# (pofilter) endwhitespace: Different whitespace at
the end` i `# (pofilter) doublespacing: Different use of double spaces` dokładnie przy wpisie z
CELOWO wprowadzonymi nadmiarowymi spacjami na końcu tłumaczenia, oraz `# (pofilter) unchanged:
Consider translating` przy wpisie, gdzie tłumaczenie jest IDENTYCZNE ze źródłem (`"Zapisz"` →
`"Zapisz"`) — narzędzie trafnie zlokalizowało DOKŁADNIE te dwa celowo wprowadzone problemy, żadnych
fałszywych alarmów na poprawnym wpisie — potwierdza precyzję zestawu reguł `--gnome` (jeden z kilku
gotowych profili obok `--openoffice`/`--mozilla`, dobranych pod konwencje konkretnego projektu).

### 4.9 translate-toolkit `pocount` — statystyki tłumaczenia z podziałem słów
```bash
translate-toolkit pocount przyklad.po
```
**Wynik próby:** tabela: `Translated: 2 (100%) 3 (100%) 9` (liczba wpisów, słowa źródłowe, słowa
tłumaczenia), `Fuzzy: 0 (0%)`, `Untranslated: 0 (0%)` — trzy niezależne, kolorowane kategorie w
JEDNYM poleceniu; przy dużym pliku PO prawdziwego projektu klienta to szybki sposób oszacowania
zakresu pozostałej pracy tłumacza (ile wpisów/słów jeszcze nieprzetłumaczonych/oznaczonych fuzzy)
bez ręcznego liczenia wpisów `msgstr ""`.

### 4.10 translate-toolkit `json2po` — przygotowanie pliku do tłumaczenia z JSON źródłowego
```bash
translate-toolkit json2po dane.json wynik.po
```
**Wynik próby:** poprawny plik `.po` z `msgid` ustawionym na WARTOŚCI z JSON (np. `"Witaj swiecie"`),
`msgstr ""` (puste — gotowe do wypełnienia przez tłumacza), oraz komentarzem lokalizacyjnym `#: .klucz`
wskazującym DOKŁADNY klucz JSON źródłowy (`#: .witaj`) — ten komentarz lokalizacyjny jest kluczowy:
to on pozwala późniejszemu `po2json` (przepis 4.11) odtworzyć strukturę z powrotem we właściwych
miejscach, nie samo dopasowanie treści.

### 4.11 translate-toolkit `po2json` — potwierdzona pułapka: ręcznie pisany PO bez lokalizacji się nie scala
```bash
translate-toolkit po2json -t szablon.json przyklad-recznie-pisany.po wynik.json
```
**Wynik próby:** polecenie zakończyło się bez błędu, ale plik wynikowy zawierał WARTOŚCI Z SZABLONU
(źródłowe, angielskie), NIE tłumaczenia z pliku `.po` — **potwierdzona pułapka:** `po2json` dopasowuje
wpisy PO do kluczy szablonu JSON przez komentarz lokalizacyjny `#: .klucz` (dokładnie ten, który
generuje `json2po`, przepis 4.10), NIE przez samo dopasowanie treści `msgid` do wartości w szablonie
— plik `.po` napisany ręcznie, bez przejścia przez `json2po` najpierw, nie ma tych komentarzy, więc
`po2json` nie wie, GDZIE wstawić które tłumaczenie, i po cichu zostawia wartości szablonu bez zmian.
**Właściwy przepływ:** zawsze `json2po` → tłumaczenie → `po2json` z TYM SAMYM plikiem (zachowanymi
komentarzami `#:`), nigdy ręcznie tworzony PO wprost do `po2json` z osobnym szablonem.

### 4.12 translate-toolkit `pomerge --help` — scalanie wycinków PO/XLIFF z powrotem
```bash
translate-toolkit pomerge --help
```
**Wynik próby:** opis: "Merges XLIFF and Gettext PO localization files. Snippet file produced by
e.g. pogrep and updated by a translator can be merged back into the original files" — flagi
`-i/--input`, `-o/--output`, `-t/--template`, `--mergeblanks`, `--mergefuzzy`, `--mergecomments` —
narzędzie uzupełniające wzorzec z przepisów 4.10/4.11: dla WYCINKA plików (np. tylko brakujące
tłumaczenia wyłowione przez `pogrep`), `pomerge` scala poprawki z powrotem do pełnego zbioru plików
projektu, zamiast pracować na całości za każdym razem.

## 5. Jakość, wydajność, limity, pułapki

- **`i18next-cli extract` bez configu próbuje interaktywnego promptu i pęka w piaskownicy** (sekcja
  2) — zawsze przygotuj `i18next.config.ts`/`.js` ręcznie przed pierwszym `extract`.
- **`translate-toolkit` to dyspozytor bez własnych flag** (przepis 4.7) — zawsze `translate-toolkit
  PODPOLECENIE ...`, nigdy `translate-toolkit --flaga` bezpośrednio.
- **Niektóre konwertery translate-toolkit oczekują konkretnego kierunku/szablonu** — np. `po2json`
  bez dodatkowego `--template` może zgłosić `don't know what to do with input format .po` (nie
  testowane do pełnego sukcesu w tej sesji, zanotowane jako pułapka do sprawdzenia `--help` danego
  konwertera przed założeniem domyślnego zachowania) — zawsze sprawdzaj `translate-toolkit
  PODPOLECENIE --help` dla konkretnego kierunku konwersji zamiast zakładać symetrię z odpowiednikiem
  `FORMAT2po`.
- **`i18next-cli sync` NIE nadpisuje istniejących tłumaczeń** (przepis 4.4) — tylko struktura kluczy
  jest synchronizowana, bezpieczne do uruchamiania regularnie bez ryzyka utraty pracy tłumacza.
- **Wydajność:** wszystkie testy (mały projekt, kilka kluczy) to ułamki sekund — dla dużego,
  realnego projektu z tysiącami wywołań `t()` czas `extract`/`lint` rośnie z liczbą plików kodu
  źródłowego do przeskanowania.

## 6. Łączenie z innymi programami i weryfikacja wyniku

- **`i18next-cli types`** — po ustabilizowaniu kluczy, generowanie typów TypeScript daje
  autouzupełnianie i błąd kompilacji przy literówce w kluczu (`t('zla.sciezka')`) zamiast cichego
  braku tłumaczenia wykrywanego dopiero w runtime.
- **`spectral`** (skill osobny) — analogiczny wzorzec lintu deklaratywnego dla API; `i18next-cli
  lint` pełni podobną rolę dla tekstu w kodzie UI.
- **CI/CD** — `i18next-cli status` z niezerowym kodem wyjścia przy niepełnym tłumaczeniu (przepis
  4.3) jako gotowa bramka jakości przed wdrożeniem wersji językowej.
- **Weryfikacja wyniku:** `i18next-cli status` (kod wyjścia + procent pokrycia), `translate-toolkit
  pocount` (te same metryki dla świata gettext), porównanie struktury kluczy między językami przez
  `jq 'keys' locales/*/translation.json` jako niezależna, ręczna kontrola po `sync`.

Dla klienta pracującego jednocześnie w obu ekosystemach (np. frontend React z i18next ORAZ
dokumentacja/CMS oparte o gettext) — te dwa narzędzia nie konkurują, tylko pokrywają odrębne
warstwy tego samego produktu; nie ma potrzeby wyboru jednego kosztem drugiego — agent dobiera narzędzie do konkretnego pliku, nie do całego projektu naraz.

## 7. Licencja

`i18next-cli` jest na licencji **MIT** — bez ograniczeń użycia komercyjnego. `translate-toolkit` jest
na licencji **GPL-2.0-or-later** — jako samodzielne narzędzie wiersza poleceń przetwarzające pliki
tłumaczeń klienta (nie biblioteka wbudowywana w jego aplikację), użycie do konwersji/kontroli jakości
plików `.po`/`.json`/innych nie nakłada zobowiązań licencyjnych na same tłumaczenia ani na aplikację
klienta korzystającą z tych plików.

## Polecenie pybabel

`pybabel` (Babel 2.18, `/danaco/programy/dzwiek/glos/srodowisko/bin/pybabel`) obsługuje tłumaczenia gettext w aplikacjach Pythona: wyciąga teksty do `.pot`, zakłada i aktualizuje katalogi `.po`, kompiluje `.mo`. Do tłumaczeń w kodzie JS służy `i18next-cli`, do plików `.po` – `translate-toolkit`.

| Krok | Polecenie |
|---|---|
| wyciągnięcie tekstów | `pybabel extract -o messages.pot app/` |
| nowy język | `pybabel init -i messages.pot -d locale -l pl` |
| aktualizacja po zmianie kodu | `pybabel update -i messages.pot -d locale` |
| kompilacja | `pybabel compile -d locale` |
| lista locale CLDR | `pybabel --list-locales` |

Próba na pliku z jednym wywołaniem `_("Witaj")`: powstały `messages.pot`, `locale/pl/LC_MESSAGES/messages.po` i po kompilacji `messages.mo`. Teksty w kodzie trzeba oznaczać funkcją `gettext` (zwykle `_`). Wyniki zapisuje się w katalogu projektu, a nie w katalogu domowym konta.
