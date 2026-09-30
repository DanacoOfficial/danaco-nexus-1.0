---
name: typst
description: Składa dokumenty i PDF z własnego, nowoczesnego języka znaczników — znacznie szybszy niż LaTeX (kompilacja liczona w dziesiątych sekundy nawet dla dziesiątek stron), z natywnym wsparciem dla tabel, matematyki, własnych krojów pisma i eksportu do PDF/PNG/SVG. Użyj tego skilla ZAWSZE, gdy trzeba złożyć dokument PDF wysokiej jakości od zera (raport, oferta, dokumentacja, certyfikat, materiał z identyfikacją wizualną Danaco), gdy pandoc potrzebuje silnika PDF (--pdf-engine=typst — patrz skill pandoc), albo gdy dokument ma wymagania typograficzne (numeracja stron, nagłówki/stopki, wzory matematyczne, tabele) wykraczające poza prosty Markdown. Dla PDF z gotowego HTML/CSS z dokładnym układem — raczej weasyprint; dla pełnej zgodności z istniejącymi szablonami LaTeX klienta — tectonic.
license: Typst — Apache 2.0 (kompilator i CLI), swoboda użycia komercyjnego. Pakiety `@preview/…` mają własne licencje deklarowane w metadanych pakietu.
---

# Typst — skład dokumentów i PDF

## 1. Do czego służy, kiedy sięgać, a kiedy nie

Typst to język znaczników do składu dokumentów (następca koncepcyjny LaTeX, zaprojektowany od zera
pod kątem szybkości kompilacji i prostszej, przewidywalnej składni) z własnym kompilatorem napisanym
w Rust. Dokument pisze się w plikach `.typ` — mieszance tekstu, znaczników (`=` nagłówek, `-` lista,
`#funkcja(...)` wywołanie) i pełnego języka programowania (zmienne, pętle, funkcje) do treści
dynamicznej. Wynik to gotowy PDF, PNG albo SVG bez pośredniego kroku i bez instalowania osobnych
pakietów na każdą funkcję.

**Mocne strony (potwierdzone testem na tym serwerze 29.09.2026, `typst 0.15.1`):**
- **Prędkość** — sam skład 51-stronicowego dokumentu zajął **129 ms** (`--ignore-system-fonts`),
  a jednostronicowego raportu z tabelą i wzorem **29 ms**. To rząd wielkości szybciej niż typowy
  LaTeX i szybciej niż `tectonic` uruchamiany przez pandoc. Uwaga: pełne wywołanie CLI ze skanowaniem
  816 rodzin fontów systemowych trwa ~300 ms — patrz sekcja 7, to najważniejszy regulator wydajności.
- **Wbudowana obsługa tabel, matematyki, list, siatek, spisu treści** bez pakietów zewnętrznych
  (w LaTeX każda z tych rzeczy to zwykle osobny pakiet z własną składnią).
- **Natywna typografia matematyczna** — wzory `$ ... $` składają się bez żadnego LaTeX-a (przepis 1
  i 13). Wygenerowany wzór można wyeksportować do SVG/PNG z przezroczystym tłem dla `manim`
  (przepis 13, powiązanie ze skillem `manim`, przepis 15).
- **Własne kroje pisma przez `--font-path`** — bezpośrednie użycie krojów z biblioteki Danaco
  (`/danaco/programy/zasoby/kroje`) bez instalowania ich systemowo (przepis 4).
- **Dwa tryby pakietów `@preview/...`:** offline z lokalnej kopii 58 pakietów przez nakładkę
  `typst-offline` (przepis 15) albo pobieranie z sieci przez zwykły `typst` do trwałego cache
  (przepis 16).
- **Eksport wielu formatów z jednego źródła:** PDF (w tym zgodny z PDF/A do archiwizacji — przepis
  17, zweryfikowany `verapdf`), PNG (podgląd rastrowy), SVG (wektor), eksperymentalnie HTML.
- **PDF domyślnie znakowany (tagged)** dla dostępności (przepis 21) — bez dodatkowej konfiguracji.
- **Komunikaty błędów z dokładną lokalizacją** (`plik:linia:kolumna` + karetka) — łatwe do
  automatycznego sparsowania przez agenta przy naprawianiu błędu składni (przepis 25).

**Kiedy NIE używać / czym zastąpić:**

| Sytuacja | Zamiast Typst | Dlaczego |
|---|---|---|
| Gotowy Markdown/Word bez zaawansowanego składu | `pandoc` (może użyć typst jako silnika PDF) | konwersja bez pisania `.typ` |
| Dokument musi być plikiem `.docx` (edycja u klienta) | skill `docx` | typst produkuje PDF/HTML, nie natywny Word |
| Dokładne odwzorowanie gotowego HTML/CSS jako PDF | `weasyprint` | typst nie renderuje CSS |
| Bit-identyczność z istniejącym szablonem LaTeX (`.cls` czasopisma, formularz urzędowy) | `tectonic` | ekosystem pakietów LaTeX jest nieporównanie większy niż Typst Universe |
| Bardzo wymagający skład naukowy z istniejącą bazą `.tex` | `tectonic`/LaTeX | migracja do typst kosztuje więcej niż daje |

## 2. Ścieżki na serwerze

| Element | Wartość (sprawdzone 29.09.2026) |
|---|---|
| Polecenie | `typst` → `/danaco/programy/dokumenty/typst/program/typst` (ten katalog jest **wprost w `PATH`**) |
| Nakładka offline | `typst-offline` → `/danaco/programy/bin/typst-offline` (skrypt `sh`, ustawia `TYPST_PACKAGE_CACHE_PATH` na lokalny bundel pakietów, przepis 15) |
| Wersja | `typst --version` → `typst 0.15.1 (9dfd3a08)` |
| Wpis w rejestrze | `/danaco/programy/katalog/rejestr/dokumenty.json`, `"skill": "typst"`, dział `dokumenty` |
| Wywołanie z rejestru | `typst compile oferta.typ oferta.pdf` |
| Próba z rejestru | `echo '= Test' \| typst compile - - --format pdf 2>/dev/null \| head -c 4 \| grep -q PDF` → **OK** |
| Kroje marki Danaco | `/danaco/programy/zasoby/kroje` (Archivo, Bricolage Grotesque, Figtree, Fira Code, IBM Plex Mono, Source Serif 4, Space Grotesk) |
| Lokalny bundel pakietów | `/danaco/programy/dokumenty/typst-pakiety/pakiety` (58 pakietów, tylko do odczytu) |
| Cache pakietów z sieci | `~/.cache/typst/packages/preview` (przez dowiązanie `~/.cache` → `/danaco/cache/konta/admin/xdg` — **trwały i zapisywalny**) |

**Korekta względem wcześniejszych notatek:** `typst` NIE ma nakładki w `/danaco/programy/bin`
(`ls /danaco/programy/bin/typst` → brak pliku). Polecenie jest widoczne, bo jego katalog programu
`/danaco/programy/dokumenty/typst/program` znajduje się bezpośrednio w `PATH`. Nakładką jest natomiast
`typst-offline` (przepis 15) — to jedyny plik `typst*` w `/danaco/programy/bin`.

## 3. Pliki tymczasowe, cache i czcionki

- **Pliki robocze i wyniki prób** — w katalogu projektu albo `$TMPDIR`
  (`/danaco/cache/konta/admin/tmp`, czyszczony po 2 dniach). Nie zapisuj `.typ`, PDF-ów ani cache do
  `~` — katalog domowy jest zamknięty do zapisu (patrz instrukcja serwera w `/danaco`).
- **Czcionki systemowe** — `typst fonts` wykrywa **816 rodzin** przez fontconfig; skanowanie tej
  listy dokłada ~270–300 ms do każdego wywołania (sekcja 7). Kroje z `/danaco/programy/zasoby/kroje`
  są już zindeksowane systemowo (liczba rodzin z `--font-path` i bez jest identyczna: 816), ale dla
  przenośności między środowiskami warto podawać `--font-path` jawnie.
- **Cache pakietów z sieci** — zwykły `typst` odkłada pobrane pakiety `@preview` do
  `~/.cache/typst`, które przez dowiązanie prowadzi do zapisywalnego `/danaco/cache/konta/admin/xdg`.
  Cache jest **trwały** (przetrwa między zadaniami) — pierwsze użycie pakietu pobiera go z sieci,
  kolejne kompilacje są offline. To zmienia wcześniejsze założenie o „nietrwałym cache piaskownicy".
- **Bundel offline** — `typst-offline` kieruje cache na `/danaco/programy/dokumenty/typst-pakiety/pakiety`
  (58 pakietów, tylko do odczytu). Działa bez sieci, ale **wyłącznie dla wersji obecnych w bundlu**
  (przepis 15 — pułapka wersji).
- **Podglądy PNG** — traktuj jak śmieci robocze; kasuj po pokazaniu użytkownikowi. Do trwałego
  wyniku idzie PDF albo SVG.

## 4. Podkomendy, opcje i podstawy składni

**Podkomendy** (`typst <komenda>`):

| Podkomenda | Do czego |
|---|---|
| `compile` (`c`) | kompiluje raz; format z rozszerzenia albo `-f/--format` |
| `watch` (`w`) | przekompilowuje przy każdej zmianie pliku — do pracy z człowiekiem, **niepotrzebne i zawieszające w zadaniu agenta** |
| `init SZABLON [katalog]` | zakłada projekt z szablonu Typst Universe (przepis 26) |
| `eval 'WYRAŻENIE' --in plik.typ` | ewaluuje wyrażenie Typst w kontekście dokumentu — następca `query` (przepis 6) |
| `fonts` | lista wykrytych rodzin (systemowych + z `--font-path`) |
| `info`, `completions`, `update` | diagnostyka / uzupełnianie powłoki / samoaktualizacja (na serwerze nie aktualizuj) |

**Najważniejsze flagi `compile`/`watch`:**

| Flaga | Znaczenie |
|---|---|
| `-f, --format pdf\|png\|svg\|html\|bundle` | wymuszenie formatu niezależnie od rozszerzenia |
| `--font-path DIR` | dodatkowy katalog krojów (przeszukiwany rekurencyjnie, powtarzalny) |
| `--ignore-system-fonts` | pomija 816 fontów systemowych — **najważniejszy regulator prędkości** (sekcja 7) |
| `--input klucz=wartość` | zmienna dostępna jako `sys.inputs.klucz` (przepis 7) |
| `--root DIR` | korzeń projektu dla ścieżek bezwzględnych (`/…`) (przepis 27) |
| `--pages 2,3-6,8-` | eksport wybranych stron (przepis 19) |
| `--pdf-standard a-2b\|a-3b\|1.7\|ua-1…` | zgodność ze standardem PDF/A lub PDF/UA (przepis 17) |
| `--no-pdf-tags` | wyłącza znakowanie PDF (mniejszy plik, mniejsza dostępność — przepis 21) |
| `--ppi N` | rozdzielczość PNG (domyślnie **144**) |
| `-j, --jobs N` | liczba wątków (domyślnie liczba CPU; `1` wyłącza równoległość) |
| `--creation-timestamp` / `SOURCE_DATE_EPOCH` | reprodukowalny build (przepis 18) |
| `--diagnostic-format human\|short` | format błędów; `short` = jedna linia `plik:l:k:` (przepis 25) |
| `--timings out.json` | profil wydajności do perfetto.dev (przepis 24) |
| `--features html\|bundle\|a11y-extras` | włącza funkcje w rozwoju (m.in. eksport HTML — przepis 22) |

**Podstawy składni Typst (tryb znaczników vs tryb kodu):**
- Tekst pisze się wprost. `= Nagłówek 1`, `== Nagłówek 2`; `- punkt`, `+ punkt numerowany`;
  `*pogrubienie*`, `_kursywa_`, `` `kod` ``.
- `#` przełącza w tryb kodu: `#let x = 5`, `#image("logo.svg")`, `#table(...)`, `#for i in range(3) [...]`.
- `#set funkcja(...)` ustawia domyślne parametry (np. `#set text(font: "Archivo", lang: "pl")`);
  `#show wzorzec: it => ...` przechwytuje i przekształca elementy (np. styl nagłówków — przepis 9).
- Matematyka: `$ a^2 + b^2 = c^2 $` (inline z otaczającymi spacjami → blok wyśrodkowany).
- Etykiety i odwołania: `<etykieta>`, `@etykieta`; metadane: `#metadata(...) <klucz>` (przepis 6).

## 5. Przepisy (przetestowane na tym serwerze 29.09.2026, `typst 0.15.1`)

Katalog prób użyty do pomiarów: `/danaco/cache/konta/admin/tmp/skille-proby/typst`. Czasy zawierają
narzut wywołania CLI wraz ze skanowaniem fontów (patrz sekcja 7); „czysty" czas składu jest znacznie
niższy.

### Przepis 1. Podstawowy dokument: strona, tabela, matematyka, polskie znaki

```typst
#set page(width: 15cm, height: 20cm, margin: 1.5cm)
#set text(lang: "pl", font: "DejaVu Sans", size: 11pt)
= Raport Danaco
Test polskich znaków: ąćęłńóśźż ĄĆĘŁŃÓŚŹŻ. Żółć gęślą jaźń.
#table(columns: 2, [*Miasto*], [*Ludność*], [Łódź], [650 000], [Żagań], [20 000])
$ integral_0^1 x^2 dif x = 1/3 $
```
```
typst compile p1.typ p1.pdf
```
Wynik: **296 ms**, plik **28,7 KB**, `pdfinfo` pokazuje `PDF version: 1.7`, `Tagged: yes`. Tabela
i wzór całkowy złożyły się poprawnie, polskie znaki renderują się bezbłędnie — typst ma natywne
wsparcie Unicode i nie wymaga pakietów `fontenc`/`inputenc` jak klasyczny LaTeX. `#set text(lang:
"pl")` włącza polskie reguły dzielenia wyrazów i typografii. To jest szkielet startowy dla każdego
raportu Danaco.

### Przepis 2. Eksport PNG (podgląd rastrowy) i rozdzielczość

```
typst compile p1.typ p1.png              # domyślnie 144 PPI
typst compile p1.typ p1_300.png --ppi 300
```
Wynik: 144 PPI → **314 ms, 34,2 KB**; 300 PPI → **355 ms, 86,0 KB**. PNG w 144 PPI to dobry balans
jakości i rozmiaru do szybkiego podglądu w rozmowie z użytkownikiem bez wysyłania pełnego PDF. Wyższy
`--ppi` podnosi ostrość i rozmiar liniowo do zapotrzebowania (druk, powiększenie). Traktuj PNG jako
plik roboczy — do trwałego wyniku idzie PDF.

### Przepis 3. Eksport SVG (wektor do dalszej edycji)

```
typst compile p1.typ p1.svg --format svg
```
Wynik: **308 ms, 70,8 KB** poprawnego SVG (`<svg viewBox=... xmlns=...>`). SVG przydaje się, gdy
złożony dokument (plakat, dyplom, wzór) ma trafić dalej do `resvg`/`svgo`/Inkscape na dopracowanie
graficzne poza możliwościami samego składu tekstu. Zachowuje ostrość przy dowolnym skalowaniu.
Dla dokumentu wielostronicowego SVG wymaga szablonu numeru strony w nazwie (przepis 20).

### Przepis 4. Kroje pisma marki Danaco (`--font-path`)

```typst
#set text(font: "Archivo", size: 14pt, lang: "pl")
= Danaco — krój marki
Żółć gęślą jaźń. ĄĆĘŁŃÓŚŹŻ.
```
```
typst compile font.typ font.pdf --font-path /danaco/programy/zasoby/kroje
```
Wynik: **531 ms** (rekurencyjne skanowanie katalogu krojów dokłada czas), krój `Archivo` poprawnie
osadzony. `typst fonts --font-path /danaco/programy/zasoby/kroje | grep -i '^Archivo$'` potwierdza
nazwę rodziny — **sprawdzaj nazwę tam, nie zgaduj z nazwy pliku** (`Archivo[wdth,wght].ttf` →
rodzina `"Archivo"`). Dostępne rodziny marki: Archivo, Bricolage Grotesque, Figtree, Fira Code,
IBM Plex Mono, Source Serif 4, Space Grotesk. Dla polskiego tekstu z klasycznym charakterem serwer
ma też `Antykwa Poltawskiego` i `Antykwa Torunska`.

### Przepis 5. Przyspieszenie: pominięcie fontów systemowych (`--ignore-system-fonts`)

```
typst compile p1.typ p1c.pdf --ignore-system-fonts
```
Wynik: **29 ms** zamiast ~300 ms przy pełnym skanowaniu — **10× szybciej**. Skanowanie 816 rodzin
fontów systemowych dominuje czas wywołania CLI, więc gdy dokument używa tylko fontów wbudowanych
w typst (albo podanych jawnie), warto tę flagę włączyć. Dla dokumentów marki łącz ją z jawnym
`--font-path` (wtedy skanowany jest tylko wskazany katalog). To najtańszy zysk wydajności przy
masowej generacji (certyfikaty, faktury seryjne — przepis 7).

### Przepis 6. Metadane dokumentu: `eval` (dawniej `query`)

```typst
#metadata((tytul: "Raport", autor: "Danaco")) <meta>
```
```
typst eval 'query(<meta>).map(it => it.value)' --in meta.typ
```
Wynik: `[{"tytul":"Raport","autor":"Danaco"}]`. Podkomenda `typst query` nadal działa, ale zwraca
ostrzeżenie `the typst query subcommand is deprecated` i podpowiada dokładnie tę składnię `eval` —
**używaj `eval` w nowych skryptach**. Pozwala agentowi wyciągnąć strukturalne dane z dokumentu
(np. tytuł do nazwy pliku) bez parsowania PDF. Wyjście jest w JSON, więc łączy się wprost z `jq`.

### Przepis 7. Jeden szablon, wiele danych (`--input`)

```typst
#let nazwa = sys.inputs.at("nazwa", default: "brak")
= Witaj, #nazwa
```
```
typst compile wej.typ wej.pdf --input nazwa="Zespół Danaco"
```
Wynik (po `pdftotext wej.pdf -`): `Witaj, Zespół Danaco` — polskie znaki przechodzą przez `--input`
bez problemu. To wzorzec **jeden `.typ` + wiele wywołań z różnymi danymi** (spersonalizowane oferty,
certyfikaty, faktury) bez generowania osobnego pliku źródłowego na każdy wariant. Przy generacji
seryjnej łącz z `--ignore-system-fonts` (przepis 5), żeby każde wywołanie było szybkie.

### Przepis 8. Numeracja stron, nagłówek i stopka

```typst
#set page(
  numbering: "1 / 1",
  header: [Danaco #h(1fr) Raport testowy],
  footer: context [Strona #counter(page).display() z #counter(page).final().first()],
)
#lorem(300)
```
Dokument wielostronicowy z automatyczną numeracją „n / N" i powtarzalnym nagłówkiem. `#h(1fr)` to
elastyczna spacja wypychająca tekst do prawej krawędzi — typowy wzorzec wyrównania w linii. `context`
daje dostęp do liczników w chwili składu (numer bieżącej i ostatniej strony). To gotowy szkielet
firmowego raportu Danaco z paginacją.

### Przepis 9. Reguły stylu (`#show`, `#set`) i kolory marki

```typst
#show heading: it => text(fill: rgb("#1a5fb4"), weight: "bold")[#it.body]
#let uwaga(tresc) = block(fill: rgb("#fff3cd"), inset: 8pt, radius: 4pt)[⚠ #tresc]
= Wstęp
#uwaga[To jest ramka informacyjna Danaco.]
```
```
typst compile styl.typ styl.pdf
```
Wynik: **309 ms**, nagłówki w kolorze marki, własna ramka informacyjna (`#let` definiuje funkcję
przyjmującą treść). `#show` przechwytuje każdy element danego typu i przekształca go globalnie — to
sposób na spójną identyfikację wizualną bez powtarzania stylu przy każdym nagłówku. `rgb("#...")`
przyjmuje kolory z systemu projektowego Danaco. Blok z `fill`/`inset`/`radius` to podstawowy budulec
kart, ostrzeżeń i wyróżnień.

### Przepis 10. Spis treści (`#outline`)

```typst
#outline(title: "Spis treści")
= Wstęp
= Rozdział drugi
```
Wynik: automatyczny spis treści z numerami stron generowany z nagłówków dokumentu (w teście
dokument urósł do właściwej liczby stron z działającym spisem). Nie trzeba nic ręcznie numerować ani
utrzymywać — `#outline` czyta strukturę `=`/`==`/`===` przy każdej kompilacji. To odróżnia typst od
ręcznego składu: dodanie rozdziału automatycznie aktualizuje spis. Parametr `title` ustawia nagłówek
spisu (domyślnie po angielsku — dla polskiego podaj jawnie).

### Przepis 11. Osadzanie grafiki (`#image`)

```typst
= Dokument z grafiką
#image("wzor.svg", width: 60%)
```
```
typst compile img.typ img.pdf
```
Wynik: **350 ms**, SVG osadzony i przeskalowany do 60% szerokości kolumny. `#image` przyjmuje PNG,
JPEG i SVG; `width`/`height` można podać w procentach kolumny albo jednostkach bezwzględnych
(`cm`, `pt`). To droga wstawienia logo Danaco (jako SVG — ostre przy każdej skali) albo wykresu
przygotowanego osobno (`matplotlib`, `gnuplot`). Ścieżki obrazów są względne do pliku `.typ`
(albo do `--root`, przepis 27).

### Przepis 12. Tabela z danych CSV (integracja z `python-narzedzia`)

```typst
#let dane = csv("dane.csv")
#table(columns: 2, ..dane.flatten())
```
```
printf 'miasto,ludnosc\nŁódź,650000\nŻagań,20000\n' > dane.csv
typst compile csv.typ csv.pdf
```
Wynik: **324 ms**, tabela zbudowana wprost z pliku CSV. `csv()` wczytuje plik jako listę wierszy,
`.flatten()` spłaszcza do pojedynczej listy komórek, `..` rozwija ją jako argumenty `#table`. To
naturalny szew z `python-narzedzia`/`jq`: skrypt Pythona liczy dane i zapisuje CSV/JSON, a typst je
składa w tabelę. Analogicznie `json("plik.json")` wczytuje dane strukturalne — bez ręcznego
przepisywania liczb do źródła dokumentu.

### Przepis 13. Wzór matematyczny → SVG/PNG dla `manim` (obejście braku LaTeX)

```typst
#set page(width: auto, height: auto, margin: 4pt, fill: none)
#set text(size: 24pt)
$ f(x) = integral_(-oo)^oo hat(f)(xi) e^(2 pi i xi x) dif xi $
```
```
typst compile wzor.typ wzor.svg          # 19,7 KB, przezroczyste tło
typst compile wzor.typ wzor.png --ppi 300 # 24,5 KB
```
Wynik: **327 ms** (SVG) / **394 ms** (PNG). `page(width: auto, height: auto, fill: none)` przycina
stronę do wzoru i daje przezroczyste tło — dokładnie to, czego potrzebuje `manim` do nałożenia wzoru
na scenę (`SVGMobject("wzor.svg")` / `ImageMobject("wzor.png")`, patrz skill `manim`, przepis 15).
Ponieważ `MathTex` w manim na tym serwerze nie działa (brak `standalone.cls`), typst jest realnym
sposobem na poprawną typografię matematyczną w animacji. **Matematyka typst działa natywnie** —
całki, granice `-oo`/`oo`, akcenty `hat()`, indeksy górne/dolne złożyły się poprawnie.

### Przepis 14. Matematyka w składni LaTeX (`mitex`, offline)

```typst
#import "@preview/mitex:0.2.6": mitex
#mitex(`\int_0^1 x^2 \, dx = \frac{1}{3}`)
```
```
typst-offline compile mitex.typ mitex.pdf
```
Wynik: **346 ms**, wzór zapisany w składni LaTeX złożony przez typst. Pakiet `mitex` (w bundlu
offline w wersji `0.2.6`) pozwala wkleić istniejące wzory LaTeX bez przepisywania na składnię typst —
przydatne przy migracji dokumentów albo gdy autor zna tylko LaTeX. **Wersję trzeba podać dokładnie
tę z bundla** (`@preview/mitex:0.2.6`), inaczej `typst-offline` próbuje pobrać ją do katalogu tylko
do odczytu i kończy błędem `Permission denied` (patrz przepis 15, pułapka wersji).

### Przepis 15. Pakiety `@preview` offline (`typst-offline`, 58 pakietów)

```typst
#import "@preview/cetz:0.3.4"
#cetz.canvas({ import cetz.draw: *; circle((0,0), radius: 1); line((-1,0),(1,0)) })
```
```
typst-offline compile pkg.typ pkg.pdf
```
Wynik: **69 ms** — bez sieci, z lokalnego bundla `/danaco/programy/dokumenty/typst-pakiety/pakiety`
(58 pakietów: `cetz`, `cetz-plot`, `fletcher` — diagramy; `touying` — slajdy; `mitex` — LaTeX;
`invoice-maker`, `invoice-pro`, `letter-pro`, `brilliant-cv` — szablony; `codly`, `showybox`,
`glossarium`, `tidy` i inne). **Pułapka wersji:** bundel ma konkretne wersje (np. `cetz` w 0.2.2,
0.3.4, 0.4.1, 0.5.2; `mitex` tylko 0.2.6); import wersji spoza bundla kończy się `Permission denied`,
bo katalog jest tylko do odczytu. Sprawdzaj dostępne wersje:
`ls /danaco/programy/dokumenty/typst-pakiety/pakiety/preview/<pakiet>/`.

### Przepis 16. Pakiety `@preview` z sieci (zwykły `typst`, trwały cache)

```typst
#import "@preview/polylux:0.4.0"
```
```
typst compile sieciowy.typ siec.pdf
```
Wynik: pierwsze użycie pobiera pakiet z sieci — w teście `polylux:0.4.0` (6,4 KiB) pobrał się w
**442 ms** z paskiem postępu, po czym trafił do `~/.cache/typst/packages/preview/polylux/0.4.0`.
Sieć **działa** (przez pośrednika), a cache jest **trwały** (dowiązanie `~/.cache` →
`/danaco/cache/konta/admin/xdg`), więc kolejne kompilacje tego samego pakietu są offline. Używaj
zwykłego `typst`, gdy potrzebujesz wersji albo pakietu spoza bundla offline; `typst-offline` — gdy
zależy Ci na pewności działania bez sieci i wersja jest w bundlu (przepis 15).

### Przepis 17. Zgodność PDF/A (archiwizacja) + weryfikacja `verapdf`

```
typst compile p1.typ p1_a2b.pdf --pdf-standard a-2b
verapdf -f 2b --format text p1_a2b.pdf
```
Wynik: **463 ms**, plik **32,4 KB** (vs 28,7 KB zwykłego PDF — profil PDF/A dokłada metadane i profil
koloru), a `verapdf` orzekł `PASS ... 2b` — **zgodność zweryfikowana niezależnym walidatorem**.
Dostępne standardy to m.in. `a-1b`, `a-2b`, `a-2u`, `a-3b`, `a-4` oraz `ua-1` (PDF/UA — dostępność).
Używaj dla dokumentów, które muszą być czytelne za lata (umowy, faktury archiwalne, dokumentacja
prawna Danaco); zwykły PDF tego nie gwarantuje, bo może polegać na fontach niedostępnych w
przyszłości, a PDF/A wymusza pełne osadzenie zasobów.

### Przepis 18. Reprodukowalny build (`SOURCE_DATE_EPOCH`)

```
SOURCE_DATE_EPOCH=1700000000 typst compile p1.typ r1.pdf
SOURCE_DATE_EPOCH=1700000000 typst compile p1.typ r2.pdf
md5sum r1.pdf r2.pdf   # identyczne sumy
```
Wynik: obie kompilacje dały **bit-identyczny PDF** (jedna suma MD5). Ustawienie `SOURCE_DATE_EPOCH`
(albo `--creation-timestamp`) zeruje wpływ zegara na osadzoną datę utworzenia, więc ten sam dokument
zawsze daje ten sam plik. Przydaje się w CI i przy podpisywaniu/weryfikacji (porównanie sum
kontrolnych, `git` bez fałszywych zmian). Bez tej zmiennej data też bywa stabilna w obrębie sekundy,
ale gwarancję daje dopiero jawne ustawienie znacznika.

### Przepis 19. Eksport wybranych stron (`--pages`)

```
typst compile big.typ wybrane.pdf --pages 1,3-4
```
Wynik: **393 ms**, `pdfinfo` potwierdza **3 strony** w wyniku (1, 3 i 4 z dokumentu 51-stronicowego).
Składnia to lista numerów i zakresów rozdzielona przecinkami (`2,3-6,8-` → strona 2, strony 3–6,
strona 8 i dalej). Numery są fizyczne (jedynkowane), niezależne od licznika stron w dokumencie.
Przydatne, gdy z dużego raportu trzeba wyciąć wybrane strony do osobnej wysyłki bez modyfikacji
źródła.

### Przepis 20. Wielostronicowy PNG/SVG z szablonem numeru strony

```
typst compile multi.typ "str-{0p}-z-{t}.png"
```
Wynik: **358 ms**, powstały pliki `str-1-z-3.png`, `str-2-z-3.png`, `str-3-z-3.png`. Dla formatów
„jedna strona = jeden plik" (PNG, SVG) przy dokumencie wielostronicowym nazwa **musi** zawierać
wzorzec: `{p}` numer strony, `{0p}` numer z zerami wiodącymi, `{t}` liczba stron. Bez wzorca typst
odmówi eksportu wielostronicowego rastra. To sposób na miniatury każdej strony do galerii podglądu.

### Przepis 21. PDF znakowany (dostępność) vs `--no-pdf-tags` (rozmiar)

```
typst compile big.typ big.pdf                # domyślnie tagged
typst compile big.typ big_notag.pdf --no-pdf-tags
```
Wynik: domyślny PDF (51 stron) **147,3 KB** i `pdfinfo` → `Tagged: yes`; z `--no-pdf-tags` **119,4 KB**
i `Tagged: no` — znakowanie kosztuje tu ~28 KB (**~19%**). Od 0.15 typst domyślnie tworzy PDF
znakowany (drzewo struktury dla czytników ekranu) jako bazową dostępność. Zostaw znakowanie dla
dokumentów dla ludzi; `--no-pdf-tags` włączaj tylko, gdy naprawdę walczysz o rozmiar i dostępność
nie ma znaczenia (np. wewnętrzny plik przejściowy).

### Przepis 22. Eksport HTML (funkcja eksperymentalna)

```
typst compile web.typ web.html --features html
```
Wynik: bez flagi kompilacja kończy się błędem `html export is only available when --features html is
passed`; z `--features html` powstaje poprawny `<!DOCTYPE html>...<h2>Nagłówek</h2><p>...żółć</p>`
w **~12 ms** (HTML nie osadza fontów, więc jest błyskawiczny). Eksport HTML jest **w aktywnym
rozwoju i niekompletny** (typst sam to sygnalizuje) — nadaje się do prostych dokumentów tekstowych,
nie do złożonego układu. Do produkcyjnego HTML z Markdownu użyj `pandoc`; typst-HTML traktuj jako
funkcję poglądową.

### Przepis 23. Wydajność na większym dokumencie (51 stron)

```typst
#for i in range(50) [ = Rozdział #(i + 1)
  #lorem(200)
  #pagebreak() ]
```
```
typst compile big.typ big.pdf                      # 399 ms z fontami systemowymi
typst compile big.typ bigf.pdf --ignore-system-fonts  # 129 ms
```
Wynik: 51-stronicowy dokument (147 KB) składa się w **129 ms** bez skanowania fontów, a **399 ms** z
pełnym skanowaniem — narzut fontów (~270 ms) jest niemal stały i niezależny od liczby stron. Sam
skład rośnie bardzo wolno z rozmiarem dokumentu. Dla realnych raportów Danaco (dziesiątki stron)
nie ma potrzeby dzielenia kompilacji ani obaw o limit czasu. `--jobs 1` (wyłączenie równoległości)
dało tu 373 ms — przy tej skali różnica jest w granicach szumu.

### Przepis 24. Profil wydajności (`--timings`)

```
typst compile p1.typ pt.pdf --timings timings.json
```
Wynik: powstał plik **57,3 KB** JSON, który można wczytać do `https://ui.perfetto.dev` i zobaczyć,
na co poszedł czas kompilacji (parsowanie, ładowanie fontów, layout). Zawiera tylko nazwy plików
i numery linii — bez treści dokumentu. Sięgaj po to tylko, gdy jakiś dokument nietypowo długo się
składa (np. ciężkie pakiety rysunkowe) i trzeba zlokalizować wąskie gardło. Funkcja jest oznaczona
jako eksperymentalna.

### Przepis 25. Błąd składni — format do automatycznego parsowania

```
printf '= Tytul\n#table(columns: 2, [A]\n' > blad.typ
typst compile blad.typ blad.pdf
typst compile blad.typ blad.pdf --diagnostic-format short
```
Wynik (`human`): `error: unclosed delimiter` z ramką `┌─ blad.typ:2:6` i karetką pod miejscem błędu.
Wynik (`short`): jedna linia `blad.typ:2:6: error: unclosed delimiter` — **format `plik:linia:kolumna:`
idealny do sparsowania przez agenta** przy automatycznej naprawie wygenerowanego dokumentu. Kod
wyjścia jest niezerowy przy błędzie, więc sprawdza się jako bramka w skrypcie. Używaj `--diagnostic-format
short`, gdy log ma być maszynowo przetwarzany, `human` — gdy czyta go człowiek.

### Przepis 26. Nowy projekt z szablonu (`typst init`)

```
typst init @preview/letter-pro initproj
```
Wynik: `Successfully created new project from @preview/letter-pro:3.0.0`, powstał katalog `initproj`
z `main.typ`. To najszybszy start dla typowych dokumentów (list, CV, artykuł, faktura) — szablon
przynosi gotowy układ i style do wypełnienia treścią. Z bundlem offline użyj wersji obecnej w bundlu
(`letter-pro` jest w 3.0.0), inaczej `init` sięgnie do sieci. Po założeniu projektu edytujesz
`main.typ` i kompilujesz jak każdy inny plik `.typ`.

### Przepis 27. Dostęp do plików spoza katalogu (`--root`)

```
typst compile projekt/dok.typ dok.pdf --root /danaco/programy/zasoby
```
`--root` ustawia korzeń dla ścieżek bezwzględnych w dokumencie (`#image("/web/ikony/svgl/figma.svg")` szuka
wtedy w `/danaco/programy/zasoby/web/ikony/svgl/figma.svg`). Domyślnie typst nie pozwala odczytać pliku spoza
katalogu dokumentu (bezpieczeństwo) — `--root` świadomie rozszerza ten obszar na wskazany katalog.
Używaj, gdy wiele dokumentów dzieli wspólne zasoby marki (logo, fonty, dane) w jednym miejscu, a nie
chcesz kopiować ich do każdego projektu.

## 6. Integracja z innymi programami serwera i weryfikacja wyniku

| Program | Połączenie |
|---|---|
| `pandoc` | `pandoc dok.md -o wynik.pdf --pdf-engine=typst` — typst jako silnik PDF pandoca (patrz skill `pandoc`); najszybszy z silników |
| `tectonic` / LaTeX | alternatywa, gdy potrzebna bit-identyczność z szablonem `.cls` klienta albo bogaty ekosystem pakietów LaTeX; typst wygrywa prędkością i prostotą |
| `manim` | wzór matematyczny → SVG/PNG (przezroczyste tło) → `SVGMobject`/`ImageMobject` (skill `manim`, przepis 15 — obejście braku `MathTex`) |
| `sd-cpp` / generatory obrazów | typst renderuje etykiety, wzory i podpisy do PNG/SVG jako nakładki na obraz |
| `python-narzedzia` / `jq` | Python/`jq` liczą dane → CSV/JSON → `csv()`/`json()` w typst buduje tabele i wykresy (przepis 12) |
| `matplotlib` / `gnuplot` | wykres jako PNG/SVG → `#image` w dokumencie (przepis 11) |
| `resvg` / `svgo` / Inkscape | dalsza obróbka eksportu `--format svg` (przepis 3) |
| `verapdf` | walidacja zgodności PDF/A po `--pdf-standard` (przepis 17 — `PASS`) |
| `pdftotext` / `pdfinfo` / `pdftoppm` | weryfikacja wyniku: tekst i polskie znaki, liczba stron / znakowanie / wersja PDF, miniatura pierwszej strony |
| `git-lfs` | duże PDF-y/zasoby graficzne poza historią gita (skill `git-lfs`) |

`bramka` nie dotyczy typst (to nie jest źródło JSON do potokowania). **Zawsze weryfikuj wynik**:
`pdftotext wynik.pdf -` (czy tekst i diakrytyka wyciągają się poprawnie), `pdfinfo wynik.pdf`
(strony, `Tagged`, wersja, PDF/A), `pdftoppm -png -f 1 -l 1 wynik.pdf podglad` (miniatura do
pokazania użytkownikowi bez otwierania całości).

## 7. Wydajność

- **Skanowanie fontów to główny koszt.** Pełne wywołanie CLI z 816 rodzinami systemowymi to ~300 ms;
  ten sam dokument z `--ignore-system-fonts` — **29 ms** (przepis 5). Narzut jest niemal stały
  niezależnie od liczby stron: 51-stronicowy raport to 399 ms z fontami i **129 ms** bez (przepis 23).
- **Regulator prędkości przy masowej generacji:** łącz `--ignore-system-fonts` z jawnym
  `--font-path` tylko na potrzebny katalog krojów. Przy setkach certyfikatów/faktur różnica 30 ms vs
  300 ms na plik przekłada się wprost na czas zadania.
- **Rekurencyjny `--font-path` też kosztuje** — skanowanie `/danaco/programy/zasoby/kroje` dołożyło
  do ~250–530 ms (przepisy 4, 5). Wskazuj możliwie wąski katalog krojów.
- **Znakowanie PDF (tagged)** dokłada ~19% rozmiaru (przepis 21) i trochę czasu; zostaw je dla
  dokumentów dla ludzi, wyłączaj tylko przy walce o rozmiar.
- **Równoległość** (`--jobs`, domyślnie liczba CPU) przy dokumentach do kilkudziesięciu stron nie
  robi zauważalnej różnicy (przepis 23); liczy się dopiero przy bardzo ciężkich dokumentach.
- **Pakiety offline są szybsze** — `cetz` z bundla to 69 ms (przepis 15), z sieci przy pustym cache
  442 ms (przepis 16). Dla powtarzalnych zadań preferuj `typst-offline`.
- **`watch` nie jest dla agenta** — to tryb interakcji z człowiekiem; w zadaniu jednorazowym użyj
  `compile` (jednorazowy `watch` zawiesza sesję).

## 8. Błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `error: unclosed delimiter` (+ `plik:l:k`) | niedomknięty `[`, `(`, `{` albo `$` | dodaj brakujący nawias; `--diagnostic-format short` do parsowania (przepis 25) |
| `failed to load package … Permission denied` | `typst-offline` z wersją pakietu spoza bundla (katalog tylko do odczytu) | podaj wersję z bundla (`ls …/typst-pakiety/pakiety/preview/<pakiet>/`) albo użyj zwykłego `typst` (przepisy 14, 15) |
| `html export is only available when --features html is passed` | eksport HTML bez flagi funkcji | dodaj `--features html` (przepis 22) albo użyj pandoc |
| `unknown font family` / dokument w zastępczym kroju | zła nazwa rodziny (zgadnięta z nazwy pliku) | sprawdź `typst fonts --font-path … \| grep -i nazwa` (przepis 4) |
| `error: file not found (searched at /…)` | ścieżka do obrazu/pliku poza katalogiem dokumentu | popraw ścieżkę względną albo dodaj `--root` (przepis 27) |
| kompilacja „wolna" (~300 ms) mimo małego dokumentu | skanowanie 816 fontów systemowych | `--ignore-system-fonts` (+ `--font-path` gdy trzeba) (przepisy 5, 23) |
| `the typst query subcommand is deprecated` | użycie `typst query` | przejdź na `typst eval 'query(<…>)…' --in …` (przepis 6) |
| brak eksportu wielu stron do PNG/SVG | brak wzorca numeru strony w nazwie | dodaj `{p}`/`{0p}`/`{t}` do nazwy pliku (przepis 20) |
| PDF/A nie przechodzi walidacji | np. font bez pełnych metadanych / nieosadzone zasoby | użyj fontów z pełnymi metadanymi, sprawdź `verapdf`, rozważ inny profil (przepis 17) |
| `watch` „wisi" i nie kończy zadania | `watch` czeka na zmiany pliku w nieskończoność | użyj `compile` w zadaniu jednorazowym (sekcja 7) |

## 9. Checklista przed oddaniem dokumentu

- [ ] `#set text(lang: "pl")` ustawione — poprawne dzielenie wyrazów i typografia; diakrytyka
      sprawdzona `pdftotext wynik.pdf -`.
- [ ] Krój marki jawnie (`--font-path /danaco/programy/zasoby/kroje` + `#set text(font: ...)`),
      nie domyślny systemowy; nazwa rodziny potwierdzona `typst fonts`.
- [ ] Przy masowej generacji `--ignore-system-fonts` włączone (10× szybciej — przepis 5).
- [ ] Numeracja stron / nagłówek / stopka dla dokumentów wielostronicowych (przepis 8).
- [ ] Dla archiwum: `--pdf-standard a-2b` i walidacja `verapdf` → `PASS` (przepis 17).
- [ ] Reprodukowalność, gdy potrzebna: `SOURCE_DATE_EPOCH` ustawione (przepis 18).
- [ ] Pakiety: wersja z bundla dla `typst-offline`, albo zwykły `typst` dla wersji z sieci
      (przepisy 15, 16).
- [ ] Wynik zweryfikowany: `pdfinfo` (strony, `Tagged`, wersja) + miniatura `pdftoppm` dla
      użytkownika.
- [ ] Pliki robocze (PNG podglądowe, próby) posprzątane; wynik w katalogu projektu, nie w `~`.
- [ ] W zadaniu jednorazowym użyto `compile`, nie `watch`.

## 10. Ścieżka nauki

1. **Pierwszy dokument (5 min).** Przepis 1 — strona, nagłówek, akapit, tabela, wzór, polskie znaki.
   Skompiluj do PDF i obejrzyj miniaturę (`pdftoppm`).
2. **Style i marka (15 min).** Przepisy 4, 9 — kroje Danaco przez `--font-path`, kolory i reguły
   `#show`/`#set`, własne funkcje `#let`. To fundament identyfikacji wizualnej.
3. **Dokument wielostronicowy (15 min).** Przepisy 8, 10 — numeracja, nagłówek/stopka, spis treści.
   Sprawdź wydajność na 51 stronach (przepis 23).
4. **Dane i automatyzacja (20 min).** Przepisy 7, 12 — `--input` (jeden szablon, wiele danych),
   tabele z CSV/JSON od `python-narzedzia`. Tu typst przestaje być „edytorem", a staje się
   generatorem.
5. **Formaty i integracje (20 min).** Przepisy 2, 3, 13, 17 — PNG/SVG, wzór dla `manim`, PDF/A z
   walidacją `verapdf`. Sekcja 6 — połączenia z pandoc, python, verapdf.
6. **Pakiety (15 min).** Przepisy 14, 15, 16, 26 — offline vs sieć, `mitex` (LaTeX), `init` z
   szablonu; pułapka wersji bundla.
7. **Produkcja i wydajność.** Sekcja 7, przepisy 5, 18, 24 — `--ignore-system-fonts`,
   reprodukowalność, profilowanie. Dokumentacja: `https://typst.app/docs/`.

## 11. Licencja

Typst (kompilator i CLI) jest na licencji **Apache 2.0** — pełna swoboda użycia komercyjnego, bez
opłat. Pakiety z Typst Universe (`@preview/...`, w tym te w lokalnym bundlu `typst-offline`) mają
własne licencje deklarowane w metadanych pakietu (`typst.toml`), najczęściej MIT/Apache 2.0 —
**sprawdź licencję konkretnego pakietu przed użyciem w materiale dla klienta**, zwłaszcza gdy pakiet
dostarcza zasoby (fonty, grafiki) trafiające bezpośrednio do wynikowego dokumentu. Kroje pisma z
`/danaco/programy/zasoby/kroje` mają własne licencje (Fontshare i pokrewne) — dla materiałów
komercyjnych upewnij się, że licencja kroju dopuszcza osadzenie w PDF i użycie komercyjne.
