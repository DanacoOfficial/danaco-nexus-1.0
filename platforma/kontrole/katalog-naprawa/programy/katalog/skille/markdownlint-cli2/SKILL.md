---
name: markdownlint-cli2
description: >-
  markdownlint-cli2 0.23.3 (silnik markdownlint 0.41.1) — linter Markdown: nagłówki i odstępy wokół
  nich, listy, bloki kodu z językiem, długość linii, puste i nieopisowe linki, gołe adresy, kotwice spisu
  treści, tabele, spacje na końcu. Poprawianie automatyczne (--fix, --format ze stdin), konfiguracja
  .markdownlint-cli2.jsonc z globami i wykluczeniami, wyłączenia w komentarzach, kody wyjścia 0/1/2.
  Użyj do kontroli README i dokumentacji przed publikacją oraz jako bramki stylu w CI. Poprawność
  językowa — copy-sprawdz, languagetool, vale; formatowanie całego pliku — prettier.
---

# markdownlint-cli2 — linter plików Markdown

## 1. Do czego służy i kiedy sięgać

markdownlint-cli2 przepuszcza pliki `.md` przez reguły **MD001–MD060** biblioteki markdownlint. Pilnuje
struktury i spójności: pusta linia wokół nagłówków, list i bloków kodu, jeden nagłówek pierwszego
poziomu, jednolity znacznik list, język bloku kodu, brak gołych adresów i pustych linków, poprawne
odnośniki do nagłówków (kotwice), długość linii, wyrównanie tabel. Część reguł naprawia sam (`--fix`).

Przykład z serwera — README z typowymi błędami: `Summary: 22 issues in 1 file` w 0,17 s, m.in.
```
README.md:1 error MD022/blanks-around-headings Headings should be surrounded by blank lines
README.md:5:1 error MD004/ul-style Unordered list style [Expected: asterisk; Actual: dash]
README.md:8:8 error MD034/no-bare-urls Bare URL used
README.md:8:42 error MD042/no-empty-links No empty links
README.md:8:43 error MD059/descriptive-link-text Link text should be descriptive
README.md:10 error MD040/fenced-code-language Fenced code blocks should have a language specified
README.md:13:81 error MD013/line-length Line length [Expected: 80; Actual: 125]
README.md:14 error MD025/single-title/single-h1 Multiple top-level headings in the same document
README.md:15:27 error MD009/no-trailing-spaces Trailing spaces [Expected: 0 or 2; Actual: 3]
```
Kiedy sięgać: README i dokumentacja projektu przed publikacją, pliki zmian, dokumentacja API w Markdown,
bramka stylu w CI, porządkowanie dokumentacji po wielu autorach.

### Czym różni się od podobnych narzędzi na serwerze

| Narzędzie | Co sprawdza | Kiedy wybrać |
|---|---|---|
| `markdownlint-cli2` | **struktura i styl Markdown** (reguły MD…), naprawy mechaniczne | forma dokumentu |
| `prettier` | **formatuje** Markdown (odstępy, tabele, listy) bez raportu; po `prettier --write` tabela z błędem MD060 przeszła bez uwag | automatyczne formatowanie całych plików |
| `vale` | styl i terminologia według reguł (np. słownik firmowy) | jakość tekstu, spójność nazw |
| `copy-sprawdz`, `languagetool`, `aspell -l pl` | pisownia i gramatyka po polsku | poprawność języka |
| `codespell`, `typos` | literówki (angielskie) | README/komentarze po angielsku |
| `lychee` | martwe odnośniki (sieć) | czy linki działają |
| `pandoc` | konwersja Markdown ↔ inne formaty | publikacja, PDF, DOCX |

### Współpraca z `bramka`

`bramka` nie sprawdza dokumentacji (testy i lintery kodu), a `.bramka.toml` nie przyjmuje własnych
poleceń. markdownlint-cli2 działa obok: w haku `lefthook`/`pre-commit` dla zmienionych `.md` i w CI.
Dokumentacja skilli i standardów Danaco też jest w Markdown — tam szczególnie przydaje się konfiguracja
z przepisu 5 (długość linii dopasowana do polskiego tekstu).

## 2. Instalacja i ścieżki na serwerze

| Element | Wartość |
|---|---|
| Polecenie | `markdownlint-cli2` → dowiązanie `/danaco/programy/bin/markdownlint-cli2` → `/danaco/programy/kod/narzedzia/node-jakosc/node_modules/.bin/markdownlint-cli2` |
| Wersja | `markdownlint-cli2 v0.23.3 (markdownlint v0.41.1)` |
| Pakiety obok | `markdownlint`, `markdownlint-cli2-formatter-default`; w tym samym `node_modules/.bin`: `commitlint`, `newman`, `bats`, `markdown-it`, `js-yaml` |
| Rejestr | `/danaco/programy/katalog/rejestr/kod.json`, wpis `"polecenie": "markdownlint-cli2"`, wywołanie `markdownlint-cli2 'docs/**/*.md' README.md` |
| Konfiguracja | `.markdownlint-cli2.jsonc`/`.yaml`/`.cjs`/`.mjs` (pełne opcje) albo `.markdownlint.jsonc`/`.json`/`.yaml`/`.yml`/`.cjs`/`.mjs` (tylko reguły) |

## 3. Pliki tymczasowe i cache

Narzędzie nie ma cache. `--fix` **zmienia pliki w miejscu** — uruchamiaj na czystym drzewie git i
przeglądaj `git diff`. Pliki próbne twórz w `$TMPDIR` = `/danaco/cache/konta/$USER/tmp`; raporty
(przekierowanie wyjścia) w katalogu CI, nie w repozytorium.

## 4. Wywołanie i opcje

| Element | Znaczenie |
|---|---|
| `markdownlint-cli2 GLOB…` | wzorce globby: `*`, `?`, `**`, `{a,b}`; `!` lub `#` na początku — wykluczenie; `:` — dosłowna ścieżka |
| `.` | **nie** oznacza całego drzewa — jest zamieniane na `*.{md,markdown}` w bieżącym katalogu; całe drzewo: `"**/*.md"` |
| `-` | stdin (w wyniku plik nazywa się `stdin`) |
| `--config PLIK`, `--configPointer WSKAŹNIK` | plik konfiguracji bazowej, wskaźnik JSON do fragmentu |
| `--fix` | naprawia, co się da |
| `--format` | stdin → poprawiony tekst na stdout (filtr) |
| `--no-globs` | ignoruje `globs` z konfiguracji |
| `--help` | pomoc |

Wzorce zawsze w cudzysłowie (powłoka nie może ich rozwinąć, a `!` w bashu ma znaczenie specjalne —
dlatego pomoc zaleca `#` do wykluczeń: `markdownlint-cli2 "**/*.md" "#node_modules"`).

**Kody wyjścia (sprawdzone):** 0 — brak uwag; 1 — są uwagi; 2 — błąd (np. nieczytelna konfiguracja:
`Error: Unable to parse '…/.markdownlint.jsonc'; Parser 0: Unable to parse JSONC content …`).

## 5. Konfiguracja projektu (sprawdzona)

```jsonc
// .markdownlint-cli2.jsonc
{
  "config": {
    "default": true,
    "MD013": { "line_length": 120, "code_blocks": false, "tables": false },
    "MD004": { "style": "dash" },
    "MD025": true,
    "MD059": { "prohibited_texts": ["link", "tutaj", "kliknij", "więcej"] }
  },
  "globs": ["**/*.md"],
  "ignores": ["node_modules/**", "docs/archiwum/**", "CHANGELOG.md"]
}
```
Efekt w katalogu próbnym: samo `markdownlint-cli2` (bez argumentów) sprawdziło 3 pliki — `docs/archiwum/`
i `CHANGELOG.md` pominięte; wymuszony znacznik `-` zamienił ocenę MD004 (teraz zgłaszane `*`); polski
tekst linku `[tutaj](…)` zgłoszony przez MD059. Inne ważne opcje pliku `-cli2`: `"fix": true`,
`"noInlineConfig": true` (zakaz wyłączeń w komentarzach), `"frontMatter"` (wzorzec nagłówka YAML),
`"customRules"` (własne reguły JS), `"outputFormatters"`.

Wyłączenia w dokumencie:
```markdown
<!-- markdownlint-disable-next-line MD013 -->
Bardzo długa linia, celowo — cytat z umowy.
<!-- markdownlint-disable MD033 -->  … <!-- markdownlint-enable MD033 -->
<!-- markdownlint-disable-file MD041 -->
```
Sprawdzone: `disable-next-line MD013` usunęło zgłoszenie długości dla cytatu.

## 6. Przepisy krok po kroku (sprawdzone 29.09.2026)

### Przepis 1. Przegląd pojedynczego pliku
```bash
markdownlint-cli2 README.md; echo $?
# markdownlint-cli2 v0.23.3 (markdownlint v0.41.1)
# Finding: README.md / Linting: 1 file / Summary: 22 issues in 1 file
# README.md:1 error MD022/blanks-around-headings …   (kod 1)
```
Format linii: `plik:linia[:kolumna] error MDxxx/nazwa Opis [Expected; Actual] [Context: "…"]`.

### Przepis 2. Poprawki automatyczne
```bash
cp README.md R2.md && markdownlint-cli2 --fix R2.md
markdownlint-cli2 R2.md | grep '^R2'
# zostało 5 z 22: MD025 (dwa h1), MD042 (pusty link), MD059 (tekst linku), MD040 (język kodu), MD013 (długa linia)
diff README.md R2.md
# dodane puste linie wokół nagłówków, list i bloków kodu; `-` → `*`;
# http://example.com/dokumentacja → <http://example.com/dokumentacja>; usunięte spacje na końcu
```
Naprawy mechaniczne robi sam; decyzje treściowe (który nagłówek jest tytułem, jaki język kodu, jaki
tekst linku) zostawia człowiekowi.

### Przepis 3. Całe repozytorium z wykluczeniami
```bash
markdownlint-cli2 "**/*.md" "#node_modules" "#vendor" "#docs/archiwum"
```
Bez konfiguracji `globs` samo `markdownlint-cli2` nie sprawdzi niczego (`Linting: 0 files`) — trzeba
podać wzorce albo plik `.markdownlint-cli2.jsonc` (sekcja 5).

### Przepis 4. Filtr stdin → stdout (np. w edytorze albo generatorze)
```bash
printf '# A\ntekst\n*  x\n' | markdownlint-cli2 --format
# # A
#
# tekst
#
# * x
printf '# A\ntekst\n' | markdownlint-cli2 -
# stdin:1 error MD022/blanks-around-headings …
```
`--format` przydaje się do poprawiania Markdown generowanego skryptem (np. raportu) przed zapisem.

### Przepis 5. Dokumentacja po polsku — skala problemu i rozsądne ustawienia
```bash
markdownlint-cli2 "/danaco/programy/katalog/skille/**/*.md" | grep Summary
# Summary: 93181 issues in 692 files        (6,7 s)
markdownlint-cli2 "/danaco/programy/katalog/skille/**/*.md" 2>&1 | grep -o -E 'MD[0-9]+/[a-z-]+' | sort | uniq -c | sort -rn | head -5
# 68120 MD013/line-length   11884 MD031/blanks-around-fences   4937 MD060/table-column-style
#  3432 MD040/fenced-code-language   1673 MD036/no-emphasis-as-heading
```
Trzy czwarte uwag to długość linii 80 znaków — w polskich tekstach i tabelach nierealna. Praktyczny
zestaw: `MD013` z `line_length` 120 i `tables: false` (albo wyłączone), reszta reguł domyślnie. Bloki
kodu bez pustych linii wokół (MD031) i bez języka (MD040) to realne problemy czytelności.

### Przepis 6. Kotwice spisu treści z polskimi znakami
```markdown
- [Zależności](#zależności)
- [Instalacja krok po kroku](#instalacja-krok-po-kroku)
- [Brak](#nie-ma-takiego)
## Zależności
## Instalacja krok po kroku
```
```bash
markdownlint-cli2 spis.md
# spis.md:9:3 error MD051/link-fragments Link fragments should be valid [Context: "[Brak](#nie-ma-takiego)"]
```
Kotwice z polskimi literami (`#zależności`) są uznawane za poprawne — zgłoszony został tylko odnośnik
do nieistniejącego nagłówka. Nagłówek YAML (front matter `---`) na początku pliku nie przeszkadza.

### Przepis 7. Tabele — styl kolumn (MD060)
```markdown
| a | b |
|---|---|
| 1 | 22 |
```
```bash
markdownlint-cli2 tab.md
# tab.md:5:10 error MD060/table-column-style Table column style [Table pipe does not align with header for style "aligned"]
prettier --write tab.md && markdownlint-cli2 tab.md      # 0 uwag — prettier wyrównał kolumny
```
Tabele najłatwiej utrzymać formaterem (`prettier`), a regułę MD060 zostawić jako strażnika.

### Przepis 8. Nieopisowe linki (dostępność)
```bash
# docs/poradnik.md: Szczegóły [tutaj](https://example.com).
markdownlint-cli2 docs/poradnik.md
# docs/poradnik.md:3:12 error MD059/descriptive-link-text Link text should be descriptive
```
Domyślna lista zabronionych tekstów jest angielska — według schematu konfiguracji w pakiecie to dokładnie
`click here`, `here`, `link`, `more`; polskie odpowiedniki (`tutaj`, `kliknij`, `więcej`, `link`) dopisz w
`MD059.prohibited_texts` (sekcja 5). Podanie własnej listy **zastępuje** domyślną — sprawdzone: z listą `["tutaj"]` zgłoszone zostało tylko
`[tutaj](…)`, a `[link](…)` przeszedł. Dopisuj więc także angielskie słowa. Czytniki ekranu czytają listę linków bez kontekstu — „tutaj”
nic nie mówi.

### Przepis 9. Hak `lefthook` dla zmienionych plików
```yaml
# lefthook.yml
pre-commit:
  commands:
    markdownlint:
      glob: "*.md"
      run: markdownlint-cli2 {staged_files}
      stage_fixed: true         # przy wersji z --fix: dodaj poprawione pliki do indeksu
```
Sprawdzony wariant naprawiający: `run: markdownlint-cli2 --fix {staged_files}` ze `stage_fixed: true` —
`lefthook run pre-commit` zakończył się `✔️ markdownlint (0.10 seconds)`, a w indeksie (`git diff --cached`)
był już poprawiony plik z pustą linią pod nagłówkiem. Bez `stage_fixed` poprawka zostałaby tylko w
katalogu roboczym, a commit zawierałby wersję sprzed naprawy.

### Przepis 10. Kod wyjścia w skryptach i CI
```bash
markdownlint-cli2 ok.md >/dev/null 2>&1; echo $?       # 0
markdownlint-cli2 spis.md >/dev/null 2>&1; echo $?     # 1
printf '{ zly json' > .markdownlint.jsonc
markdownlint-cli2 ok.md >/dev/null 2>&1; echo $?       # 2 — błąd konfiguracji, a nie „brak uwag”
```
W CI traktuj 2 jako błąd infrastruktury (konfiguracja), 1 jako porażkę jakości.

### Przepis 11. Wiele konfiguracji w repozytorium
```bash
# README.md i docs/pl/opis.md — ta sama linia 101 znaków; docs/pl/.markdownlint.jsonc: { "MD013": { "line_length": 120 } }
markdownlint-cli2 "**/*.md"
# README.md:3:81 error MD013/line-length Line length [Expected: 80; Actual: 101]     ← tylko README
```
Plik `.markdownlint.jsonc` w podkatalogu nadpisuje reguły dla plików w nim (sprawdzone) — łagodniejsza
długość linii w polskiej dokumentacji, surowsza w angielskim README. `--config baza.jsonc` ustala
konfigurację bazową dla wszystkich.

### Przepis 12. Długie adresy i identyfikatory nie są zgłaszane
```bash
python3 -c "print('# T\n\n'+'a'*100)" > dlugie_bez_spacji.md
markdownlint-cli2 dlugie_bez_spacji.md | grep -c MD013       # 0
```
MD013 (domyślnie `strict: false`) nie zgłasza linii, w której za limitem nie ma już spacji — długie
adresy URL, skróty commitów czy ścieżki nie wymagają wyjątków. `"strict": true` zgłasza wszystko,
`"stern": true` — linie, które da się złamać.

### Przepis 13. Własna reguła firmowa (np. zakazane nazwy)
```js
// zakazane-slowa.mjs
const ZAKAZANE = [/\bNexus\b/g, /\bTODO\b/g];
export default {
  names: ["DANACO001", "zakazane-slowa"],
  description: "Zakazane słowa w dokumentacji",
  tags: ["danaco"],
  parser: "none",
  function: (params, onError) => {
    params.lines.forEach((linia, i) => {
      for (const wz of ZAKAZANE)
        for (const m of linia.matchAll(wz))
          onError({ lineNumber: i + 1, detail: `Słowo „${m[0]}”`, range: [m.index + 1, m[0].length] });
    });
  }
};
```
```jsonc
// .markdownlint-cli2.jsonc
{ "customRules": ["./zakazane-slowa.mjs"],
  "config": { "default": true,
              "MD033": { "allowed_elements": ["details", "summary", "br"] },
              "MD024": { "siblings_only": true } } }
```
```bash
markdownlint-cli2 doc.md
# doc.md:7:10 error DANACO001/zakazane-slowa Zakazane słowa w dokumentacji [Słowo „Nexus”]
# doc.md:13:3 error DANACO001/zakazane-slowa Zakazane słowa w dokumentacji [Słowo „TODO”]
# doc.md:17:1 error MD033/no-inline-html Inline HTML [Element: span]
```
Sprawdzone w jednym przebiegu: reguła własna zgłasza nazwy i numer kolumny; `<details>`, `<summary>` i
`<br>` są dozwolone, a `<span style=…>` nie; powtórzone nagłówki `### Dodane` w różnych wersjach
dziennika zmian nie są zgłaszane dzięki `siblings_only` (MD024 porównuje tylko nagłówki rodzeństwa).
Reguły własne to zwykłe moduły JS — można w nich sprawdzać słownik terminów, wymagane sekcje dokumentu
albo format dat.

### Przepis 14. Kontrola skilli katalogu Danaco z konfiguracją dopasowaną do polskiego tekstu
```bash
printf '{ "config": { "default": true, "MD013": { "line_length": 120, "tables": false, "code_blocks": false }, "MD060": false } }\n' > "$TMPDIR/konf.jsonc"
markdownlint-cli2 --config "$TMPDIR/konf.jsonc" /danaco/programy/katalog/skille/gron/SKILL.md | grep -o -E 'MD[0-9]+/[a-z-]+' | sort | uniq -c
#  40 MD031/blanks-around-fences      ← „### Przepis …” i od razu ```bash — bez pustej linii
#  19 MD022/blanks-around-headings
#   1 MD032/blanks-around-lists  1 MD038/no-space-in-code  1 MD040/fenced-code-language
```
Z tą konfiguracją świeżo napisane skille narzędzi jakości mają po 40–80 uwag, prawie wyłącznie
brak pustych linii wokół bloków kodu i nagłówków — to rzeczy, które `--fix` naprawia mechanicznie, a
większość przeglądarek Markdown i tak renderuje poprawnie. Do nowych dokumentów: pusta linia przed i po
każdym bloku ```` ``` ```` oraz pod każdym nagłówkiem; przy poprawianiu istniejących — `--fix` z
konfiguracją włączającą tylko `MD022`, `MD031`, `MD032` (`"default": false`), żeby nie zmieniać niczego
poza odstępami. Sprawdzone na kopii w `$TMPDIR`:
```bash
printf '{ "config": { "default": false, "MD022": true, "MD031": true, "MD032": true } }\n' > odstepy.jsonc
cp /danaco/programy/katalog/skille/gron/SKILL.md gron-kopia.md
markdownlint-cli2 --config odstepy.jsonc --fix gron-kopia.md
diff <(grep -v '^$' /danaco/programy/katalog/skille/gron/SKILL.md) <(grep -v '^$' gron-kopia.md) | wc -l   # 0
wc -l …/gron/SKILL.md gron-kopia.md                     # 388 → 429 (tylko puste linie)
markdownlint-cli2 --config "$TMPDIR/konf.jsonc" gron-kopia.md   # Summary: 2 issues (MD038, MD040) — do ręcznej decyzji
```
Porównanie bez pustych linii potwierdza, że treść nie zmieniła się ani o znak.

## 7. Najczęstsze reguły — ściąga

| Reguła | Co oznacza | Naprawa |
|---|---|---|
| MD001 | poziomy nagłówków przeskakują (h1 → h3) | kolejne poziomy |
| MD004 | różne znaczniki list | jeden styl (`-`) |
| MD009 | spacje na końcu | usuń (`--fix`) |
| MD010 | tabulatory | spacje |
| MD012 | wiele pustych linii | jedna |
| MD013 | długość linii | łam tekst lub zmień limit |
| MD022, MD031, MD032 | brak pustej linii wokół nagłówka / bloku kodu / listy | `--fix` |
| MD024 | powtórzony nagłówek | unikalne nazwy (albo `siblings_only`) |
| MD025, MD041 | wiele h1 / plik nie zaczyna się h1 | jeden tytuł na początku |
| MD033 | wstawki HTML | Markdown albo wyjątek |
| MD034 | goły adres | `<https://…>` lub `[opis](https://…)` |
| MD036 | pogrubienie zamiast nagłówka | prawdziwy nagłówek |
| MD040 | blok kodu bez języka | ```` ```bash ```` itd. |
| MD042, MD051, MD059 | pusty link / zła kotwica / nieopisowy tekst | poprawny cel i opis |
| MD060 | niewyrównana tabela | `prettier` |

## 8. Integracja z innymi programami serwera

- **`prettier`** — formatowanie (tabele, listy), potem markdownlint jako kontrola.
- **`vale`**, **`copy-sprawdz`**, **`languagetool`** — język i styl tekstu.
- **`lychee`** — sprawdzanie, czy odnośniki działają (markdownlint sprawdza tylko kotwice w pliku).
- **`pandoc`** — konwersja do PDF/DOCX po lintowaniu.
- **`lefthook`**/**`pre-commit`** — haki (przepis 9).
- **`codespell`** — literówki w angielskich README.

## 9. Wydajność

- Jeden plik: 0,17 s (start Node.js); 692 pliki katalogu skilli: 6,7 s (10 s CPU).
- W hakach sprawdzaj tylko zmienione pliki; pełny przebieg w CI.
- Wzorzec `**` bez wykluczeń wchodzi do `node_modules` — zawsze `#node_modules` lub `ignores`.

## 10. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `Linting: 0 files` | brak wzorców i `globs` w konfiguracji | podaj `"**/*.md"` lub `globs` |
| `markdownlint-cli2 .` sprawdza tylko bieżący katalog | `.` = `*.{md,markdown}` | `"**/*.md"` |
| Wykluczenie `!node_modules` nie działa | powłoka zinterpretowała `!` | `"#node_modules"` w cudzysłowie |
| Tysiące MD013 w polskiej dokumentacji | limit 80 znaków | `line_length` 120, `tables: false` |
| Kod 2 | nieczytelna konfiguracja | popraw JSONC/YAML (komunikat wskazuje plik i pozycję) |
| `--fix` nie usunął wszystkiego | reguły wymagające decyzji | ręcznie (przepis 2) |
| Komentarze `markdownlint-disable` ignorowane | `noInlineConfig: true` | zmień konfigurację albo popraw tekst |
| Tabela zgłaszana mimo poprawności treści | styl kolumn MD060 | `prettier --write` |

## 11. Checklista

- [ ] `.markdownlint-cli2.jsonc` w repozytorium: `globs`, `ignores`, dopasowane `MD013`, polskie `MD059`.
- [ ] `--fix` na czystym drzewie + `git diff`; decyzje treściowe ręcznie.
- [ ] Każdy blok kodu z językiem, jeden h1, poprawne kotwice spisu treści.
- [ ] Hak na zmienionych `.md`, pełny przebieg w CI; kod 2 = błąd konfiguracji.
- [ ] Tekst sprawdzony też językowo (`copy-sprawdz`) i linki (`lychee`).
- [ ] Własne zasady firmy (zakazane nazwy, wymagane sekcje) jako `customRules`, a nie ręczne przeglądy.
- [ ] Hurtowe poprawki istniejących plików tylko z konfiguracją ograniczoną do odstępów i z porównaniem treści (przepis 14).

## 12. Ścieżka nauki

1. **Start:** przepis 1 i ściąga reguł (sekcja 7).
2. **Naprawy:** przepisy 2 i 4 — `--fix`, `--format`.
3. **Projekt:** sekcja 5, przepisy 3, 5, 11 — konfiguracja, wzorce, skala dokumentacji polskiej.
4. **Treść:** przepisy 6, 8 — kotwice, opisowe linki.
5. **Automatyzacja:** przepisy 9, 10 — hak, kody wyjścia.
6. **Zaawansowane:** tabele z `prettier` (przepis 7), własne reguły `customRules`, formatery wyników
   `outputFormatters`, osobne konfiguracje dla podkatalogów.

## 13. Licencja

markdownlint-cli2 i markdownlint — licencja **MIT**; swobodne użycie komercyjne.
