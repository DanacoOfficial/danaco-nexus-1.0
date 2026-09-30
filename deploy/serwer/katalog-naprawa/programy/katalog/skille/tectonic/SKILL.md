---
name: tectonic
description: >
  Składa dokumenty LaTeX do PDF bez ręcznego zarządzania pakietami TeX — pobiera brakujące
  pakiety automatycznie przy pierwszym użyciu i buforuje je we współdzielonej pamięci podręcznej
  serwera. Sięgaj po ten skill, gdy trzeba złożyć dokument z kodu LaTeX (.tex) do PDF — raport,
  umowa, materiał ze wzorami matematycznymi, dokument wygenerowany przez `pandoc` z Markdown —
  na serwerze bez pełnej, wielogigabajtowej instalacji TeX Live. To silnik PDF domyślny dla
  `pandoc --pdf-engine` na tym serwerze. Wyzwalacze: „złóż LaTeX do PDF", „PDF z pliku .tex bez
  TeX Live", „silnik PDF dla pandoc", „error: Permission denied os error 13 tectonic". Nie do
  prostych dokumentów tekstowych bez wzorów/precyzyjnego składu — tam szybszy jest `typst` albo
  `weasyprint` (HTML→PDF).
---

# tectonic — składanie LaTeX do PDF bez zarządzania pakietami

## 1. Do czego służy i kiedy sięgać, a kiedy NIE

Tectonic to nowoczesna implementacja silnika TeX (oparta na XeTeX), która **sama pobiera
i buforuje** potrzebne pakiety `.sty`/fonty przy pierwszej kompilacji dokumentu, zamiast wymagać
instalacji całego TeX Live (kilka–kilkanaście GB). Wersja na serwerze Danaco: **0.17.0**
(`tectonic --version`). Zastosowania:

- **Dokumenty z precyzyjnym składem i wzorami matematycznymi** — raporty techniczne, umowy
  z numeracją paragrafów, materiały wymagające pełnej kontroli typograficznej niedostępnej
  w prostszych generatorach HTML→PDF.
- **Silnik PDF dla `pandoc`** — `pandoc dokument.md -o wynik.pdf --pdf-engine=tectonic`
  (zweryfikowane: `m.md` → `m.pdf` 10 471 B).
- **Powtarzalna, zautomatyzowana generacja PDF** w pipeline (faktury, certyfikaty, raporty
  z szablonu `.tex` wypełnianego danymi) — bez zależności od ciężkiej instalacji systemowej.

### Kiedy NIE używać i czym zastąpić na tym serwerze

- **Prosty dokument tekstowy bez wzorów/precyzyjnego składu akademickiego** — `typst` ma
  nowocześniejszą, prostszą składnię i kompiluje się szybciej; rozważ go jako pierwszy wybór,
  zostawiając LaTeX/`tectonic` dla przypadków wymagających jego bogatego ekosystemu pakietów
  (bibliografia akademicka, specyficzne klasy dokumentów).
- **HTML/CSS jako źródło prawdy dla wyglądu** (materiał istniejący jako strona web) —
  `weasyprint` (HTML→PDF) unika podwójnego utrzymywania układu w dwóch systemach.
- **Pierwsza kompilacja bez dostępu do sieci** — Tectonic pobiera brakujące pakiety przy
  pierwszym użyciu; w środowisku bez dostępu do repozytorium pakietów pierwsza kompilacja
  nowego zestawu pakietów się nie powiedzie (flaga `-C` wymusza tryb „tylko z pamięci").

## 2. Ścieżki na serwerze

| Element | Ścieżka | Uwaga |
|---|---|---|
| Polecenie w PATH | `tectonic` | wystawione z `/danaco/programy/bin` |
| Realna binarka | `/danaco/programy/dokumenty/tectonic/program/tectonic` | ELF; nakładka to sam plik binarny, NIE skrypt — nie ustawia zmiennych środowiska |
| Współdzielona pamięć podręczna | `/danaco/cache/tectonic` | ~47 MB, podkatalogi `bundles`/`formats`, zapisywalna dla konta; DOKUMENTOWANA w rejestrze jako pamięć pakietów |
| Rejestr | `/danaco/programy/katalog/rejestr/dokumenty.json` | dział `dokumenty` |

W skryptach wołaj `tectonic` (nie twardą ścieżkę). Ponieważ nakładka jest binarką bez logiki
powłoki, konfigurację pamięci podręcznej ustawia się WYŁĄCZNIE zmienną środowiska (sekcja 3) —
to najważniejszy szczegół tego programu na tym serwerze.

## 3. Pliki tymczasowe i pamięć podręczna — KLUCZOWE

Tectonic buforuje pobrane pakiety w katalogu wskazanym zmienną `TECTONIC_CACHE_DIR`. Na tym
serwerze poprawna, współdzielona i „rozgrzana" pamięć to **`/danaco/cache/tectonic`** (47 MB
pakietów, zapisywalna dla konta) — tak dokumentuje ją rejestr programów.

**Pułapka sesji aplikacji (objaw: `error: Permission denied (os error 13)` przy KAŻDYM
wywołaniu, nawet dla brakującego pliku).** Odziedziczone środowisko sesji ma
`TECTONIC_CACHE_DIR` z wartością kończącą się na `programy/tectonic-cache` — ścieżka, która NIE ISTNIEJE i nie jest
zapisywalna. Tectonic próbuje ją założyć jeszcze przed kompilacją i pada. To ta sama klasa
problemu, którą opisuje instrukcja serwera w katalogu głównym `/danaco` (sesje dziedziczą migawkę środowiska serwera).
**Naprawa — ustaw poprawną pamięć przed pracą:**

```bash
export TECTONIC_CACHE_DIR=/danaco/cache/tectonic
tectonic dokument.tex          # teraz działa, korzysta z ciepłej pamięci 47 MB
```

Zweryfikowano: z tą zmienną `tectonic d.tex` kończy się kodem 0 i tworzy PDF; bez niej —
`Permission denied`. **Uwaga:** samo `. /etc/profile.d/51-danaco-cache.sh` NIE naprawia tego —
`TECTONIC_CACHE_DIR` nie jest ustawiane ani w `profile.d`, ani w `pam_env.conf`, więc trzeba je
podać jawnie. Alternatywa (gorsza): `unset TECTONIC_CACHE_DIR` — Tectonic wróci do
`XDG_CACHE_HOME` (`/danaco/cache/konta/admin/xdg`), ale to pamięć osobna dla konta i ZIMNA —
pierwsza kompilacja pobierze wszystkie pakiety od nowa, ignorując współdzielone 47 MB.

**Dyscyplina katalogów:**
- **`$TMPDIR` = `/danaco/cache/konta/admin/tmp`** — tam trzymaj próby, pliki pośrednie
  i eksperymentalne `.tex`. NIGDY w `~` (od 29.09.2026 `~` jest 0750 — konto nie założy tam
  pliku, `Permission denied`) ani w `/danaco/programy`.
- Pliki pośrednie (`.aux`, `.log`, `.xdv`) domyślnie są USUWANE po udanej kompilacji —
  zostaje tylko PDF (zachowasz je flagami `--keep-intermediates`/`--keep-logs`).
- W pipeline kieruj PDF do osobnego katalogu przez `--outdir` (przepis 3), a nie zaśmiecaj
  katalogu źródeł.

## 4. Przegląd opcji i interfejs V2 (podkomendy)

Klasyczne wywołanie: `tectonic [OPCJE] plik.tex` (jeden plik = jedno wywołanie).

| Flaga | Działanie |
|---|---|
| (bez flag) | kompiluje `plik.tex` → `plik.pdf` w tym samym katalogu, tyle przebiegów ile trzeba (auto-wykrywa potrzebę powtórki dla spisu treści/odsyłaczy) |
| `-o, --outdir KATALOG` | zapisuje PDF i pliki pomocnicze do innego katalogu niż źródło |
| `-C, --only-cached` | używa TYLKO plików z pamięci podręcznej — praca w pełni offline (błąd, gdy brak pakietu w pamięci) |
| `-k, --keep-intermediates` | zachowuje pliki pośrednie (`.aux`, `.xdv`...) |
| `--keep-logs` | zachowuje `.log` (domyślnie usuwany po sukcesie) — do diagnozy ostrzeżeń |
| `-p, --print` | wypisuje log silnika na stdout |
| `-r, --reruns N` | wymusza dokładnie N dodatkowych przebiegów silnika |
| `--synctex` | generuje dane SyncTeX (podgląd źródło↔PDF) |
| `--untrusted` | traktuje wejście jako niezaufane — wyłącza funkcje ryzykowne (`\write18` itd.) |
| `-Z OPCJA` | opcje niestabilne — `-Zhelp` wypisuje listę (patrz niżej) |
| `-X` | nowszy interfejs V2 z podkomendami |

**Opcje niestabilne `-Z` (z `-Zhelp`, zweryfikowane):** `-Z paper-size=<spec>` (domyślnie
`letter` — patrz przepis 6, klucz do A4), `-Z shell-escape` (włącza `\write18`, np. dla
`minted`), `-Z shell-escape-cwd=<path>`, `-Z continue-on-errors`, `-Z search-path=<path>`
(jak `TEXINPUTS`), `-Z deterministic-mode` (buduje powtarzalnie; łamie SyncTeX),
`-Z min-crossrefs=<num>`.

**Interfejs V2 (`tectonic -X <COMMAND>`, zweryfikowane podkomendy):**

| Podkomenda | Rola |
|---|---|
| `compile` | samodzielna kompilacja jednego `.tex` (odpowiednik trybu klasycznego) |
| `build` | buduje projekt z pliku `Tectonic.toml` (`--target`, `--open`, `--only-cached`, `--keep-logs`) |
| `new [PATH]` | tworzy szkielet nowego projektu dokumentu |
| `init` | inicjalizuje projekt w bieżącym katalogu |
| `watch -x <cmd>` | obserwuje pliki i przebudowuje przy zmianie (domyślnie `build`) |
| `show` | wypisuje przydatne informacje |
| `dump` | częściowa kompilacja z wypisaniem pliku pośredniego |
| `bundle` | zarządzanie zestawem pakietów projektu |

**Jedno wywołanie klasyczne = jeden plik `.tex`** — Tectonic bez `-X` NIE przyjmuje kilku
plików naraz (błąd: `unexpected argument '...' found`); dla wielu dokumentów pętla powłoki
(przepis 10) albo `-X build` z projektem.

## 5. Przepisy krok po kroku (przetestowane)

Przed pracą: `. /etc/profile.d/51-danaco-cache.sh; . /danaco/programy/katalog/sciezki.sh;
export TMPDIR=/danaco/cache/konta/admin/tmp; export TECTONIC_CACHE_DIR=/danaco/cache/tectonic`.
Próby: `$TMPDIR/tectonic/`.

### Przepis 1 — podstawowa kompilacja z polskimi znakami — ZWERYFIKOWANE
```bash
tectonic dokument.tex
```
Dokument z `\usepackage{fontspec}`, wzorem `$E=mc^2$` i tekstem „Zażółć gęślą jaźń".
Wynik `dokument.pdf`. Sprawdzenie: `pdftotext dokument.pdf -` — polskie znaki poprawne. Silnik
XeTeX obsługuje UTF-8 natywnie, więc `inputenc`/`babel` nie są konieczne dla samych znaków.

### Przepis 2 — praca offline z ciepłej pamięci (`-C`) — ZWERYFIKOWANE
```bash
tectonic -C dokument.tex        # tylko pamięć podręczna, zero sieci
```
Gdy pakiety są już w `/danaco/cache/tectonic`, kompilacja przebiega bez sieci. `-C` na dokumencie
z NIEbuforowanym pakietem kończy się jawnym błędem: `! LaTeX Error: File 'xxx.sty' not found.`
(zweryfikowane, kod 1) — dobra sonda „czy mam wszystko lokalnie".

### Przepis 3 — katalog wyjściowy inny niż źródłowy — ZWERYFIKOWANE
```bash
tectonic --outdir wynik dokument.tex
```
`wynik/dokument.pdf` — porządkuje pipeline, gdzie źródła i gotowe PDF trafiają do osobnych
katalogów. `--keep-logs`/`--keep-intermediates` też lądują w `--outdir`, nie w katalogu źródła.

### Przepis 4 — diagnoza błędu i prawdziwy kod wyjścia — ZWERYFIKOWANE
```bash
tectonic zly.tex > log.txt 2>&1; echo "kod: $?"
```
Na dokumencie z nieznanym poleceniem: `error: Undefined control sequence`, **kod 1**, brak PDF.
Na brakującym pliku: `error: ... failed to open input file "niema.tex"`. **Pułapka potoku:**
`tectonic plik.tex 2>&1 | tail` sprawia, że `$?` odnosi się do `tail` (zawsze 0!), nie do
`tectonic` — sprawdzaj kod wyjścia PRZED potokiem albo użyj `${PIPESTATUS[0]}` w bashu
(zweryfikowane: `... | tail; echo $?` → 0 mimo błędu kompilacji).

### Przepis 5 — polskie reguły językowe (`babel`) — ZWERYFIKOWANE
```bash
tectonic pl.tex                 # \usepackage[polish]{babel}
```
Same znaki UTF-8 działają bez `babel` (przepis 1). `babel[polish]` dokładasz, gdy potrzebne są
polskie reguły przenoszenia wyrazów oraz automatyczne nazwy („Spis treści", `\today` po polsku).

### Przepis 6 — format A4 (NIE przez `[a4paper]` w klasie!) — ZWERYFIKOWANE, KOREKTA
```bash
# ŹLE (mit): documentclass[a4paper] daje na tym silniku Letter, nie A4
tectonic a4cls.tex              # \documentclass[a4paper]{article} -> 612x792 (LETTER!)
# DOBRZE, trzy działające sposoby:
tectonic geo.tex                # \usepackage[a4paper]{geometry}   -> A4 595.28x841.89
tectonic -Z paper-size=a4 plain.tex                                 # -> A4
```
**Zweryfikowana korekta:** w Tectonic 0.17 sama opcja klasy `[a4paper]` NIE zmienia fizycznego
rozmiaru strony (`pdfinfo` pokazuje Letter 612×792) — decyduje początkowy rozmiar silnika
(`-Z paper-size`, domyślnie `letter`). Dla dokumentów na rynek polski/europejski używaj
`\usepackage[a4paper]{geometry}` albo `-Z paper-size=a4`. Zawsze potwierdzaj `pdfinfo`.

### Przepis 7 — osadzenie obrazu (`graphicx`) — ZWERYFIKOWANE
```bash
tectonic z_obrazem.tex          # \usepackage{graphicx}, \includegraphics[width=5cm]{obraz.png}
```
Sprawdzenie: `pdfimages -list z_obrazem.pdf` — PNG z przezroczystością osadza się z zachowaniem
kanału alfa (`smask`).

### Przepis 8 — zachowanie logu mimo sukcesu — ZWERYFIKOWANE
```bash
tectonic --keep-logs dokument.tex   # zostaje dokument.log
```
Domyślnie `.log` znika po udanej kompilacji; `--keep-logs` go zachowuje — do diagnozy ostrzeżeń
LaTeX („Overfull \hbox"), które nie przerywają kompilacji, ale sygnalizują problem z łamaniem.

### Przepis 9 — pandoc → PDF przez tectonic — ZWERYFIKOWANE
```bash
pandoc m.md -o m.pdf --pdf-engine=tectonic                       # Letter!
pandoc m.md -o m4.pdf --pdf-engine=tectonic -V geometry:a4paper  # A4 (zweryfikowane)
```
Jedno polecenie łączy Markdown → LaTeX → PDF. Domyślnie wynik jest w Letter (jak w przepisie 6);
`-V geometry:a4paper` daje A4 (`pdfinfo m4.pdf` → 595.28×841.89, zweryfikowane).

### Przepis 10 — wsad wielu dokumentów (pętla) — ZWERYFIKOWANE (wzorzec)
```bash
for plik in *.tex; do tectonic "$plik" || echo "blad: $plik"; done
```
Klasyczny tryb nie łączy wielu plików w jednym wywołaniu — pętla z osobną kontrolą błędu to
poprawny wzorzec wsadu. Do stałego projektu wielodokumentowego rozważ `tectonic -X build`.

### Przepis 11 — projekt V2 z podglądem na żywo (`new` + `watch`)
```bash
tectonic -X new raport && cd raport
tectonic -X watch                # przebudowuje przy każdej zmianie źródła
```
`-X new` tworzy szkielet projektu (`Tectonic.toml` + `src/`), `-X watch` obserwuje pliki
i przebudowuje. Wygodne przy iteracyjnym pisaniu dłuższego dokumentu.

### Przepis 12 — budowa reprodukowalna (ten sam PDF bit w bit)
```bash
SOURCE_DATE_EPOCH=0 tectonic dokument.tex     # deterministyczny znacznik czasu
```
Ustawienie `SOURCE_DATE_EPOCH` usuwa z PDF zmienny znacznik czasu — przydatne, gdy PDF jest
w repozytorium i nie chcesz różnic „tylko z daty" (mocniejszy `-Z deterministic-mode` łamie
SyncTeX).

### Przepis 13 — bibliografia: `biber` NIE działa, użyj `backend=bibtex` — ZWERYFIKOWANE
```bash
# ŹLE na tym serwerze: domyślny backend=biber pada
tectonic bib.tex     # \usepackage[backend=biber]{biblatex}
#   -> error: Running external tool biber ... No such file or directory
# DOBRZE: backend=bibtex (bibtex JEST w /usr/bin/bibtex)
tectonic bib2.tex    # \usepackage[backend=bibtex]{biblatex} + \addbibresource{bib.bib}
```
**Zweryfikowana pułapka:** na serwerze Danaco `biber` NIE jest zainstalowany (`command -v biber`
→ brak), więc `biblatex` z domyślnym `backend=biber` kończy się błędem uruchomienia narzędzia
zewnętrznego. `bibtex` jest dostępny (`/usr/bin/bibtex`) — Tectonic uruchamia go automatycznie,
gdy dokument używa `backend=bibtex` (albo klasycznego `\bibliography{...}`). Zweryfikowano:
`\cite{knuth}` + `\printbibliography` dają w PDF pozycję „Knuth ... The TeXbook". Dla dokumentów
z bibliografią zawsze wymuszaj `backend=bibtex`.

### Przepis 14 — automatyczne powtórki dla spisu treści i odsyłaczy — ZWERYFIKOWANE
```bash
tectonic -p toc.tex   # \tableofcontents + \section{...}\section{...}
```
Tectonic sam wykrywa, że po pierwszym przebiegu trzeba powtórzyć kompilację, by spis treści
i odsyłacze (`\ref`, numery stron) się ustaliły — nie trzeba ręcznie uruchamiać dwa razy jak
w gołym `latex`. Zweryfikowano: nagłówki sekcji trafiają do spisu treści po jednym wywołaniu.

## 6. Łączenie z innymi programami serwera

- **`pandoc`** — Markdown/inne formaty → PDF przez `--pdf-engine=tectonic` (przepis 9); albo
  `pandoc plik.md -o posredni.tex` + ręczna edycja + `tectonic posredni.tex`, gdy trzeba
  dostroić skład.
- **`typst`** — alternatywny, szybszy silnik składu dla dokumentów bez potrzeby pełnego
  ekosystemu LaTeX.
- **`weasyprint`** — gdy źródłem wyglądu jest HTML/CSS.
- **Poppler (`pdfinfo`, `pdftotext`, `pdffonts`, `pdfimages`, `pdftoppm`)** — kontrola wyniku:
  rozmiar strony (Letter vs A4!), poprawność polskich znaków, osadzenie czcionek (Tectonic
  osadza wszystkie użyte fonty), osadzenie obrazów, podgląd PNG przed publikacją.
- **`qpdf`** — dalsza obróbka gotowego PDF (łączenie, szyfrowanie); pamiętaj o profilu AppArmor
  `qpdf` przy pracy poza `$HOME`/`/tmp` (skill `qpdf`).
- **`hyperfine`** — pomiar czasu kompilacji ciepłej/zimnej (sekcja 7).
- **`bramka`** — Tectonic to narzędzie do dokumentów, nie do kodu; nie podlega bramce jakości
  kodu. Jeśli jednak generowanie PDF jest częścią repozytorium (np. skrypt budujący faktury),
  sam skrypt (Python/JS/Go) przechodzi przez `bramka` jak każdy inny kod.

## 7. Wydajność

- **Pierwsza kompilacja nowego zestawu pakietów** jest wolna (pobranie plików `.sty`/`.tfm`/
  `.pfb` z sieci przez pośrednika piaskownicy) — rzędu kilku sekund.
- **Kompilacja z ciepłej pamięci** jest szybka: zmierzone `hyperfine --warmup 1 --runs 5
  "tectonic d.tex"` → **~0,51 s** średnio (475–563 ms), z czego większość to start silnika, nie
  I/O. To normalny tryb pracy po „rozgrzaniu" pamięci danym zestawem pakietów.
- **Koszt przenosi się na pierwsze użycie** — dla pipeline'u generującego wiele podobnych
  dokumentów (faktury z jednego szablonu) koszt per-dokument po rozgrzaniu to ułamki sekundy.
- **Współdzielona pamięć `/danaco/cache/tectonic`** oznacza, że pakiety pobrane przez jednego
  użytkownika przyspieszają kompilacje wszystkich — pod warunkiem że `TECTONIC_CACHE_DIR`
  wskazuje właśnie ją (sekcja 3), a nie osobną pamięć konta.

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `error: Permission denied (os error 13)` przy KAŻDYM wywołaniu | odziedziczone `TECTONIC_CACHE_DIR` z wartością kończącą się na `programy/tectonic-cache` — ścieżka nie istnieje | `export TECTONIC_CACHE_DIR=/danaco/cache/tectonic` przed pracą (sekcja 3) |
| PDF wychodzi w Letter mimo `\documentclass[a4paper]` | w Tectonic 0.17 opcja klasy nie zmienia fizycznego rozmiaru; decyduje silnik | `\usepackage[a4paper]{geometry}` albo `-Z paper-size=a4`; potwierdź `pdfinfo` (przepis 6) |
| `$?` = 0 mimo błędu kompilacji | kod wyjścia zgubiony w potoku (`\| tail`/`\| grep`) | sprawdzaj `$?` przed potokiem albo `${PIPESTATUS[0]}` (przepis 4) |
| `! LaTeX Error: File 'xxx.sty' not found` przy `-C` | pakiet nie jest w pamięci podręcznej, a `-C` blokuje pobieranie | uruchom raz bez `-C` (z siecią), by pobrać pakiet do pamięci, potem `-C` |
| `error: ... failed to open input file` | zła ścieżka do `.tex` albo literówka nazwy | sprawdź `ls plik.tex`; podaj poprawną ścieżkę |
| `unexpected argument '...' found` | podano kilka plików `.tex` w jednym wywołaniu klasycznym | pętla po plikach (przepis 10) albo `-X build` |
| brak PDF, choć „nic się nie stało" | błąd przerwał kompilację przed zapisem | sprawdzaj istnienie i rozmiar pliku wyjściowego, nie tylko kod; `--keep-logs` do diagnozy |
| polskie znaki „krzaczą się" w wyniku | brak fontu z polskimi glifami przy `fontspec` | użyj fontu obsługującego łacinę rozszerzoną (domyślny Latin Modern działa) albo `babel` |
| „Overfull \hbox" w logu, PDF powstał | ostrzeżenie o łamaniu wiersza, nie błąd | `--keep-logs`, popraw łamanie (krótsze słowa/`\-`/`sloppypar`) — opcjonalne |
| `error: Running external tool biber ... No such file or directory` | `biber` nie jest zainstalowany na serwerze; `biblatex` domyślnie go używa | zmień na `\usepackage[backend=bibtex]{biblatex}` (bibtex jest w `/usr/bin/bibtex`) — przepis 13 |

## 9. Checklista przed generacją PDF

1. Środowisko: `. /etc/profile.d/51-danaco-cache.sh; . /danaco/programy/katalog/sciezki.sh; export TMPDIR=/danaco/cache/konta/admin/tmp`.
2. **`export TECTONIC_CACHE_DIR=/danaco/cache/tectonic`** — inaczej `Permission denied` w sesji agenta.
3. Format strony: dla odbiorcy PL/EU `\usepackage[a4paper]{geometry}` lub `-Z paper-size=a4` (NIE sama klasa `[a4paper]`).
4. Polskie znaki: `fontspec` (XeTeX, UTF-8 natywnie) lub `babel[polish]` dla reguł językowych.
5. Kod wyjścia sprawdzany PRZED potokiem albo `${PIPESTATUS[0]}`.
6. Wynik zweryfikowany: `pdfinfo` (rozmiar strony), `pdftotext plik.pdf -` (znaki), `pdffonts` (osadzenie).
7. Pliki próbne w `$TMPDIR`, nie w `~` ani `/danaco/programy`; PDF do `--outdir` w pipeline.
8. Praca offline planowana: pakiety wcześniej pobrane do pamięci (potem `-C`).
9. Pipeline wsadowy: pętla po plikach (przepis 10) z kontrolą błędu każdego dokumentu.
10. Reprodukowalny PDF w repo: `SOURCE_DATE_EPOCH=0`.

## 10. Ścieżka nauki

1. **Napraw środowisko raz.** Zrozum sekcję 3 — dlaczego `Permission denied` i dlaczego
   `TECTONIC_CACHE_DIR=/danaco/cache/tectonic` to naprawia. Bez tego nic nie ruszy w sesji.
2. **Pierwsza kompilacja.** Przepis 1 na dokumencie z polskim tekstem i wzorem; sprawdź wynik
   `pdftotext`. Zobacz, że pierwszy przebieg jest wolny (pobiera pakiety), drugi szybki.
3. **Format i weryfikacja.** Przepis 6 + `pdfinfo` — wbij sobie, że Letter to domyślny, błędny
   dla PL format, i że sama klasa `[a4paper]` NIE wystarcza. To najczęstszy realny błąd.
4. **Diagnostyka błędów.** Przepis 4 — pułapka `$?` w potoku, różnica między błędem składni
   a brakiem pliku. Naucz się czytać `error:` z pierwszej linii.
5. **Offline i pamięć.** Przepis 2 (`-C`) — kiedy działa, kiedy pada; związek z sekcją 3.
6. **Integracja z pandoc.** Przepis 9 — najczęstsza droga „Markdown → PDF" na tym serwerze,
   z korektą A4 przez `-V geometry:a4paper`.
7. **Projekty V2.** Przepisy 11–12 — `-X new`/`-X watch` do dłuższych dokumentów,
   `SOURCE_DATE_EPOCH` do reprodukowalności. Dopiero gdy pojedynczy plik przestaje wystarczać.

## Licencja

Tectonic jest na licencji **MIT** — pełna swoboda użycia, modyfikacji i redystrybucji, także
w kodzie zamkniętym. Pobierane pakiety TeX (z repozytorium `tlnet`) mają własne, zwykle
permisywne licencje LaTeX Project Public License (LPPL) — bez ograniczeń dla typowego użycia
(generowanie dokumentów), istotne dopiero przy redystrybucji samych plików pakietów.
