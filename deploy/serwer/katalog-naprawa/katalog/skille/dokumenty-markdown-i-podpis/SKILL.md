---
name: dokumenty-markdown-i-podpis
description: Zamiana dokumentów biurowych (PDF, DOCX, XLSX, PPTX, HTML, CSV) na czysty Markdown dla modeli językowych (`markitdown`), podpis elektroniczny PDF w standardzie PAdES i walidacja istniejących podpisów (`pyhanko`), oraz środowisko `python-dokumenty-2` z bibliotekami `pypdf` (edycja/łączenie/dzielenie PDF), `pdfplumber` (ekstrakcja tekstu i tabel z zachowaniem układu) i `docxtpl` (szablony DOCX wypełniane danymi jak Jinja2). Sięgaj po ten skill, gdy trzeba przygotować treść dokumentu klienta jako kontekst dla modelu językowego, podpisać elektronicznie ofertę/umowę PDF, sprawdzić czy istniejący podpis w PDF jest ważny, wyciągnąć tabelę z PDF-a faktury/raportu, albo wygenerować serię dokumentów (faktury, umowy) z jednego szablonu DOCX i danych.
license: MarkItDown — licencja MIT (Microsoft). pyHanko — licencja MIT (silnik) — moduł `pyhanko-certvalidator` też MIT. pypdf — licencja BSD-3-Clause. pdfplumber — licencja MIT. docxtpl — licencja BSD-2-Clause (i zależność `python-docx` — MIT). Wszystkie wolne, bez ograniczeń komercyjnych, bez modeli AI.
---

# dokumenty-markdown-i-podpis — konwersja do Markdown i podpis elektroniczny PDF

## 1. Do czego służy ta paczka i kiedy sięgać

Trzy narzędzia pokrywające dwa różne, uzupełniające się zadania na dokumentach biurowych:

- **`markitdown`** — zamienia PRAWIE dowolny format dokumentu (PDF, DOCX, XLSX, PPTX, HTML, CSV,
  obrazy z OCR, audio z transkrypcją) na czysty **Markdown** — format najlepiej przyswajalny przez
  model językowy jako kontekst (mniej szumu niż surowy XML/HTML, zachowana struktura nagłówków/tabel).
- **`pyhanko`** — podpis elektroniczny PDF w standardzie **PAdES** (PDF Advanced Electronic
  Signatures — europejski standard prawny), z certyfikatem PKCS#12/PKCS#11, oraz **walidacja**
  istniejących podpisów (czy dokument nie został zmieniony po podpisaniu, czy certyfikat jest
  zaufany).
- **`python-dokumenty-2`** — środowisko Pythona z `pypdf` (programowa edycja/łączenie/dzielenie
  PDF), `pdfplumber` (ekstrakcja tekstu I TABEL z zachowaniem układu strony) i `docxtpl` (szablony
  DOCX z polami `{{ zmienna }}` wypełnianymi programowo, jak Jinja2 wprost w dokumencie Word).

**Mocne strony:**
- **`markitdown` obsługuje format wejścia automatycznie rozpoznany z zawartości/rozszerzenia** —
  jedno polecenie do PDF, DOCX, XLSX, HTML, CSV bez wybierania osobnego narzędzia per format
  (potwierdzone testem dla czterech formatów, przepisy 1–4).
- **`pyhanko` daje PEŁNY, weryfikowalny ślad podpisu** — certyfikat podpisującego, odcisk SHA-256,
  moment podpisania, potwierdzenie że „podpis obejmuje CAŁY plik” (czyli że nic nie zmieniono po
  podpisaniu) — wszystko w jednej komendzie walidującej (przepis 8).
- **`pdfplumber` rozróżnia tekst od struktury tabelarycznej** — `extract_text()` (płynny tekst z
  zachowaniem kolejności czytania) i `extract_tables()` (osobno rozpoznane siatki tabel) to dwie
  różne, uzupełniające się operacje na tym samym pliku.
- **`docxtpl`** pozwala nietechnicznej osobie przygotować SZABLON w zwykłym Wordzie (pola `{{ }}`
  wpisane jako zwykły tekst w dokumencie), a agent wypełnia go danymi programowo bez dotykania
  formatowania.

**Kiedy NIE używać i czym zastąpić:**
- **Podpis prostym obrazkiem podpisu bez wartości prawnej PAdES** (tylko wizualny „parafka” bez
  kryptografii) → `pdfcpu stamp add --mode image` (skill `pdfcpu`) jest prostszy, jeśli NIE chodzi o
  prawnie wiążący podpis elektroniczny, tylko o wizualny znak.
- **Tworzenie PDF od zera z układem graficznym** → `weasyprint`(HTML→PDF)/`scribus` — `pypdf` edytuje
  ISTNIEJĄCE PDF-y (łączenie, dzielenie, metadane), nie tworzy układu strony od podstaw.
- **OCR skanów przed konwersją do Markdown** → `ocrmypdf` NAJPIERW (warstwa tekstowa w skanie), potem
  `markitdown` na wyniku — `markitdown` samo ma pewne wsparcie OCR dla obrazów, ale dla PEŁNYCH
  zeskanowanych PDF-ów `ocrmypdf` daje bardziej niezawodny wynik.
- **Walidacja podpisu XAdES (XML) zamiast PAdES (PDF)** → poza zakresem `pyhanko`, który obsługuje
  wyłącznie podpisy w dokumentach PDF.
- **Wypełnianie formularzy PDF (pola AcroForm)** → `pdfcpu form fill` (skill `pdfcpu`) albo `pypdf`
  (`PdfWriter.update_page_form_field_values`) — `docxtpl` dotyczy szablonów DOCX, nie formularzy PDF.

**Zamienniki na serwerze:** `pdfcpu` (operacje strukturalne na PDF: boxy, watermark, szyfrowanie
hasłem — bez podpisu kryptograficznego PAdES), `pandoc`/`weasyprint` (tworzenie dokumentów od zera),
`ocrmypdf` (warstwa tekstowa w skanach przed dalszym przetwarzaniem).

## 2. Uruchamianie na serwerze Nexusa

```
markitdown --version   # markitdown 0.1.8
pyhanko --version      # pyHanko, version 0.37.0 (CLI 0.5.0)
python-dokumenty-2 -c "import pypdf, pdfplumber, docxtpl; print(pypdf.__version__, pdfplumber.__version__, docxtpl.__version__)"
# 6.19.0 0.11.10 0.20.2
```
`/danaco/programy/bin/markitdown`, `/danaco/programy/bin/pyhanko`,
`/danaco/programy/bin/python-dokumenty-2` — wszystkie w PATH, wspólne środowisko Pythona.

**Warunki piaskownicy agenta:** wszystkie trzy narzędzia pracują lokalnie, bez ekranu, bez sieci
przy typowej pracy (konwersja/podpis/odczyt pliku już obecnego w katalogu roboczym) — mieszczą się z
dużym zapasem w limicie `run_program` (potwierdzone testem: operacje na pojedynczych stronach to
ułamki sekund do ~2,5 s, sekcja 4). **Wyjątek**: `--with-validation-info` przy podpisywaniu i
pełna walidacja z odświeżeniem CRL/OCSP MOGĄ próbować sięgnąć do sieci po listy unieważnień
prawdziwego wystawcy certyfikatu — dla certyfikatu TESTOWEGO (samopodpisanego) ta ścieżka jest
zresztą zablokowana z innego powodu (przepis 9); dla PRAWDZIWEGO certyfikatu klienta w produkcji
taki ruch szedłby przez pośrednik `127.0.0.1:3128` (adresy CRL/OCSP to zwykle HTTPS, port 443).
**Klucz podpisujący**: prawdziwy certyfikat klienta (plik `.p12`/`.pfx` z hasłem) NIGDY nie trafia
do treści zadania ani logu — hasło zawsze ze zmiennej środowiskowej albo pliku wskazanego przez
zmienną `..._FILE`/`/etc/danaco/klucze/`, przekazywane do `pyhanko` przez `--passfile` (przepis 6),
nigdy jako `--pass` w linii poleceń widocznej w historii/logu procesu.

## 3. Przegląd opcji istotnych w praktyce

**`markitdown PLIK [-o WYJŚCIE]`** — bez `-o` wypisuje Markdown na stdout; format wejścia rozpoznany
automatycznie z rozszerzenia/zawartości; obsługuje też `--keep-data-uris` (osadza obrazy jako base64
w wyniku zamiast pomijać).

**`pyhanko sign addsig [OPCJE] pkcs12 WEJŚCIE.pdf WYJŚCIE.pdf PLIK.p12 [--passfile PLIK|--no-pass]`**

| Opcja | Działanie |
|---|---|
| `--field NAZWA` | nazwa pola podpisu — wymagane, jeśli dokument nie ma dokładnie jednego gotowego pola podpisu |
| `--use-pades` | podpis w standardzie PAdES (poziom B/B-T/B-LT/B-LTA) zamiast starszego PDF-owego CMS — **standard wymagany prawnie w UE** dla podpisów elektronicznych dokumentów |
| `--with-validation-info` | osadza informacje o unieważnieniu (CRL/OCSP) w podpisie (LTV) — **wymaga certyfikatu z prawdziwym łańcuchem CA**, nie zadziała z certyfikatem samopodpisanym (przepis 9) |
| `--timestamp-url URL` | znacznik czasu z zewnętrznego serwera TSA (RFC 3161) — dowód, KIEDY dokument podpisano, niezależny od zegara lokalnego |
| `--reason`/`--location`/`--name` | metadane podpisu widoczne przy walidacji |
| `--certify` | podpis CERTYFIKUJĄCY (pierwszy podpis dokumentu, blokujący/ograniczający dalsze modyfikacje) zamiast zwykłego podpisu zatwierdzającego |

**`pyhanko sign validate [--pretty-print] [--trust PLIK] PLIK.pdf`** — sprawdza integralność
(czy dokument zmieniono po podpisaniu), zaufanie certyfikatu (`--trust` wskazuje dodatkowy zaufany
certyfikat/kotwicę zaufania — bez tego pyhanko korzysta z (przestarzałego już) zaufania systemowego).
`pyhanko sign list PLIK.pdf` — krótka lista pól podpisu i ich stanu (`FILLED`/`EMPTY`).

**Python (`python-dokumenty-2`):** `pypdf.PdfReader(plik).pages`/`.metadata`, `PdfWriter().add_page()`
+ `.write()` (łączenie/dzielenie programowe); `pdfplumber.open(plik).pages[i].extract_text()`/
`.extract_tables()`; `docxtpl.DocxTemplate(szablon).render(słownik).save(wyjście)` — pola w szablonie
DOCX wpisane wprost jako tekst `{{ nazwa_zmiennej }}` w dowolnym miejscu dokumentu (akapit, nagłówek,
komórka tabeli).

## 4. Przepisy krok po kroku (przetestowane na serwerze)

Próby w `~/tmp/skille-proby/dokumenty-markdown-i-podpis/`.

**1. `markitdown` — HTML (z tabelą) → Markdown**
```
markitdown tabela.html > tabela.md
```
Wynik potwierdzony testem: **2,66 s**, poprawnie rozpoznany nagłówek (`# Oferta Danaco`),
pogrubienie (`**uslug**`) i **tabela HTML zamieniona na tabelę Markdown** (`| Usluga | Cena netto
|`) z zachowaną strukturą wierszy — dokładnie ten format, który model językowy czyta najlepiej jako
kontekst.

**2. `markitdown` — CSV → Markdown**
```
markitdown dane.csv > dane.md
```
Wynik potwierdzony testem: plik CSV (2 kolumny, 2 wiersze danych) zamieniony na poprawną tabelę
Markdown z automatycznie wykrytym wierszem nagłówkowym.

**3. `markitdown` — DOCX → Markdown**
```
markitdown raport.docx > raport.md
```
Wynik potwierdzony testem: nagłówek `# Raport testowy Danaco`, akapit z polskimi znakami
zachowanymi poprawnie (UTF-8 bez uszkodzeń), tabela DOCX zamieniona na tabelę Markdown.

**4. `markitdown` — PDF (wygenerowany z DOCX przez LibreOffice) → Markdown**
```
soffice --headless --convert-to pdf raport.docx   # przygotowanie PDF, 0,57 s
markitdown raport.pdf > dokument.md
```
Wynik potwierdzony testem: tekst wyciągnięty poprawnie (`Raport testowy Danaco`, akapit, wartości
`Pozycja`/`Wartosc`/`Test`/`42`) — **z PDF markitdown wyciąga tekst liniowo, bez odtwarzania
struktury tabeli tak wiernie jak z natywnego DOCX/HTML** (komórki tabeli wypisane jedna pod drugą,
nie jako siatka Markdown) — do PRECYZYJNEJ ekstrakcji tabel z PDF użyj `pdfplumber.extract_tables()`
(przepis 7), nie `markitdown`.

**5. Przygotowanie certyfikatu TESTOWEGO (wyłącznie do zademonstrowania mechanizmu)**
```
openssl req -x509 -newkey rsa:2048 -keyout klucz.pem -out cert.pem -days 30 -nodes \
  -subj "/CN=Test Danaco Podpis/O=Danaco/C=PL"
openssl pkcs12 -export -out podpis.p12 -inkey klucz.pem -in cert.pem -passout pass:test1234
```
Certyfikat SAMOPODPISANY, wyłącznie do testów mechanizmu podpisywania w tej sesji — **do realnego
podpisu prawnie wiążącego dokumentu klienta potrzebny certyfikat kwalifikowany/firmowy od zaufanego
wystawcy**, dostarczony przez użytkownika (hasło zawsze z pliku/zmiennej, nigdy jawnie).

**6. Podpisanie PDF w standardzie PAdES**
```
echo -n "test1234" > passfile.txt
pyhanko sign addsig --field Signature1 --use-pades \
  pkcs12 dokument.pdf dokument_podpisany.pdf podpis.p12 --passfile passfile.txt
```
Wynik potwierdzony testem: **1,15 s**, plik wynikowy **29 603 B** (z 22 633 B oryginału — narzut
podpisu kryptograficznego + certyfikatu osadzonego w PDF). Hasło do `.p12` przekazane przez
`--passfile`, NIGDY jako widoczny argument `--pass` w linii poleceń.

**7. Walidacja podpisu — pełny raport**
```
pyhanko sign validate --pretty-print --trust cert.pem dokument_podpisany.pdf
```
Wynik potwierdzony testem — pełny, czytelny raport:
```
Certificate subject: "Common Name: Test Danaco Podpis, Organization: Danaco, Country: PL"
Certificate SHA256 fingerprint: 24990419ad5f732c3dc02f1e74e6db350b7de921b8dc1c82f06ac649cf1cec53
The signer's certificate is trusted.
The signature is cryptographically sound.
The digest algorithm used was 'sha256'.
Modifications: The signature covers the entire file.
Bottom line: The signature is judged VALID.
```
`--trust cert.pem` wskazuje jawnie, że TEN certyfikat ma być traktowany jako zaufany (konieczne przy
certyfikacie testowym/wewnętrznym, który nie jest w systemowym magazynie zaufania) — bez `--trust`
walidacja korzysta z (oznaczonego jako przestarzały) zaufania systemu operacyjnego.

**8. Lista pól podpisu w dokumencie**
```
pyhanko sign list dokument_podpisany.pdf
```
Wynik potwierdzony testem: `Signature1:FILLED` — szybka, jednolinijkowa bramka „czy ten PDF ma
podpis i czy pole jest wypełnione”, bez pełnej walidacji kryptograficznej z przepisu 7.

**9. Pułapka potwierdzona testem: `--with-validation-info` odrzuca certyfikat samopodpisany**
```
pyhanko sign addsig --field Signature2 --use-pades --with-validation-info \
  pkcs12 dokument.pdf dokument_podpisany2.pdf podpis.p12 --passfile passfile.txt
```
Wynik potwierdzony testem: `pyhanko_certvalidator.errors.InvalidCertificateError: The X.509
certificate provided is self-signed`, `Error: Generic processing error.` — `--with-validation-info`
próbuje zbudować i osadzić PEŁNĄ ścieżkę walidacji (łańcuch CA + informacje o unieważnieniu), co z
definicji nie istnieje dla certyfikatu samopodpisanego. **Do testowania mechanizmu podpisu używaj
samego `--use-pades` bez `--with-validation-info`** (przepis 6, działa bez zastrzeżeń); pełne LTV
(`--with-validation-info`, docelowo `--use-pades-lta`) ma sens WYŁĄCZNIE z prawdziwym certyfikatem
wystawionym przez uznane centrum certyfikacji.

**10. `pypdf` — metadane, liczba stron, wydzielenie jednej strony**
```python
from pypdf import PdfReader, PdfWriter
r = PdfReader('dokument.pdf')
print(len(r.pages), r.metadata)
w = PdfWriter(); w.add_page(r.pages[0]); w.write('strona1.pdf')
```
Wynik potwierdzony testem: `liczba stron: 1`, metadane potwierdzają pochodzenie pliku
(`/Producer: LibreOffice 26.2.5.2`, `/Creator: Writer`) — przydatne do szybkiej diagnozy, JAKIM
narzędziem powstał dokument klienta, zanim założysz konkretną strukturę wewnętrzną pliku.

**11. `pdfplumber` — tekst z zachowaniem kolejności czytania i próba ekstrakcji tabeli**
```python
import pdfplumber
with pdfplumber.open('dokument.pdf') as pdf:
    print(pdf.pages[0].extract_text())
    print(len(pdf.pages[0].extract_tables()))
```
Wynik potwierdzony testem: tekst wyciągnięty poprawnie w naturalnej kolejności czytania; `extract_
tables()` zwrócił **0 tabel** dla tego konkretnego dokumentu — tabela z oryginalnego DOCX (2×2, bez
jawnych linii siatki po eksporcie przez LibreOffice do PDF) nie została rozpoznana jako tabela przez
domyślne ustawienia detekcji `pdfplumber` (który szuka LINII/KRESEK jako granic komórek). **Wniosek
praktyczny:** `extract_tables()` działa niezawodnie dla PDF z WIDOCZNYMI liniami siatki tabeli
(faktury, formularze z ramkami); dla tabel „bez linii” (jak w tym teście) potrzebne dostrojenie
parametrów (`table_settings={"vertical_strategy": "text", ...}`) albo poleganie na samym
`extract_text()` z ręcznym podziałem po spacjach/tabulacjach.

**12. `docxtpl` — szablon DOCX wypełniany danymi**
```python
from docxtpl import DocxTemplate
tpl = DocxTemplate('szablon.docx')   # zawiera "Faktura {{ numer }}", "Klient: {{ klient }}" itd.
tpl.render({'numer': 'FV/2026/09/001', 'klient': 'Firma Testowa Sp. z o.o.', 'kwota': '3000.00'})
tpl.save('faktura_wypelniona.docx')
```
Wynik potwierdzony testem (sprawdzony przez `markitdown` na wyniku): `# Faktura FV/2026/09/001`,
`Klient: Firma Testowa Sp. z o.o.`, `Kwota do zaplaty: 3000.00 PLN` — WSZYSTKIE trzy pola
`{{ }}` podstawione poprawnie, z zachowaniem formatowania (nagłówek pozostał nagłówkiem) — szablon
przygotowany w zwykłym Wordzie przez osobę nietechniczną, wypełniany programowo bez dotykania
layoutu.

## 5. Jakość, wydajność, limity, pułapki

- **Poziom studyjny:** dokumenty podpisywane dla klienta zawsze `--use-pades` (standard prawny UE,
  przepis 6), nigdy starszy podpis CMS bez PAdES; przy realnym certyfikacie firmowym zawsze rozważ
  `--timestamp-url` (znacznik czasu niezależny od zegara serwera) i docelowo `--with-validation-info`/
  `--use-pades-lta` dla pełnej długoterminowej weryfikowalności (LTV) — ale TYLKO z certyfikatem
  mającym realny łańcuch zaufania (przepis 9).
- **Wydajność:** wszystkie testowane operacje na pojedynczej stronie/małym dokumencie — **0,57–2,66 s**
  (najwolniejsza: pierwsza konwersja `markitdown` HTML, prawdopodobnie koszt startowy importu
  bibliotek; kolejne wywołania w tej samej sesji nie były osobno mierzone, ale mechanizm jest
  identyczny jak w `python-tlumacz`/`python-notatniki` — jeśli przetwarzasz WIELE dokumentów,
  rozważ jeden proces Pythona z pętlą wywołań bibliotek zamiast N osobnych uruchomień CLI
  `markitdown`).
- **Pułapka `--with-validation-info` + certyfikat testowy** (przepis 9) — potwierdzone, nie trać
  czasu na debugowanie tej ścieżki z samopodpisanym certyfikatem.
- **Pułapka ekstrakcji tabel bez linii siatki** (przepis 11) — `pdfplumber.extract_tables()` zależy
  od WYKRYWALNYCH granic wizualnych; zero wyników nie zawsze znaczy „nie ma tabeli”, może znaczyć
  „tabela bez widocznych linii” — sprawdź `extract_text()` jako zapasową ścieżkę.
- **Pułapka bezpieczeństwa hasła** (sekcja 2) — zawsze `--passfile`, nigdy hasło wprost w linii
  poleceń (widoczne w `ps`/historii powłoki/logu zadania).
- **Limit `markitdown` na PDF** (przepis 4) — dobry do tekstu, słabszy do precyzyjnej struktury
  tabelarycznej niż natywne formaty (DOCX/HTML/XLSX) albo dedykowany `pdfplumber`.

## 6. Łączenie z innymi programami serwera i weryfikacja wyniku

- **`ocrmypdf`** — krok PRZED `markitdown`/`pdfplumber`, gdy dokument to zeskanowany obraz bez
  warstwy tekstowej (bez tego oba narzędzia nie wyciągną żadnego tekstu z czystego skanu).
- **`pdfcpu`** — operacje strukturalne PRZED podpisem (scalanie stron, watermark „WERSJA ROBOCZA”)
  albo PO podpisie z zachowaniem ostrożności — **jakakolwiek modyfikacja PO podpisaniu PAdES
  unieważni integralność podpisu** (przepis 7, „modifications: covers entire file” przestanie być
  prawdą) — zawsze finalizuj treść PRZED podpisem, nie po.
- **`weasyprint`** — wygenerowanie PDF z HTML jako wejście do dalszego podpisu `pyhanko`, gdy
  dokument ma powstać programowo z szablonu HTML zamiast DOCX.
- **Weryfikacja wyniku bez GUI**: `pyhanko sign validate --pretty-print` (przepis 7 — bramka pełnej
  poprawności kryptograficznej), `pyhanko sign list` (przepis 8 — szybka bramka obecności podpisu),
  `pypdf` `len(PdfReader(plik).pages)` (bramka: liczba stron zgodna z oczekiwaną po scaleniu/
  podziale), porównanie długości/obecności kluczowych fraz w wyniku `markitdown` względem
  oczekiwanej treści źródłowej jako szybka kontrola, że konwersja nie zgubiła istotnego fragmentu.

**Łańcuch typowego zadania klienckiego — przygotowanie i podpisanie oferty**: szablon DOCX oferty z
polami `{{ klient }}`/`{{ kwota }}`/`{{ termin }}` → `docxtpl` wypełnia danymi konkretnego klienta
(przepis 12) → `soffice --headless --convert-to pdf` zamienia gotowy DOCX na PDF (przepis 4) →
`pyhanko sign addsig --use-pades` podpisuje PDF certyfikatem firmowym (przepis 6, w produkcji z
prawdziwym `.p12` klienta zamiast testowego) → `pyhanko sign validate` jako ostatnia bramka przed
wysyłką (przepis 7, potwierdza że plik faktycznie jest podpisany i nienaruszony) → dokument gotowy
do e-maila. Osobny łańcuch **analityczny**: dokument klienta (dowolny format) → `markitdown` do
Markdown (przepisy 1–4) → treść jako kontekst dla dalszego przetwarzania przez model językowy (np.
streszczenie, odpowiedź na pytanie o treść umowy) — bez potrzeby pisania osobnego parsera dla
każdego formatu wejściowego z osobna.

**Rozróżnienie ważne przy wyborze narzędzia do PDF w tej paczce:** `pypdf` operuje na poziomie
STRUKTURY dokumentu (strony jako całe jednostki, metadane, łączenie/dzielenie) i nie „rozumie”
układu tekstu na stronie; `pdfplumber` operuje na poziomie WSPÓŁRZĘDNYCH tekstu/linii na stronie
(stąd zdolność do rozpoznawania tabel i zachowania kolejności czytania) kosztem większego narzutu
obliczeniowego niż samo `pypdf`. Do zadania „wytnij stronę 3”/„policz strony”/„odczytaj metadane”
zawsze `pypdf` (szybsze, prostsze); do zadania „wyciągnij DOKŁADNIE tę tabelę z faktury” zawsze
`pdfplumber` (jedyne z tej trójki narzędzie świadome geometrii strony).

## 7. Licencja

MarkItDown: **MIT** (Microsoft). pyHanko i `pyhanko-certvalidator`: **MIT**. pypdf: **BSD-3-Clause**.
pdfplumber: **MIT**. docxtpl: **BSD-2-Clause** (zależność `python-docx`: **MIT**). Wszystkie w pełni
wolne, użycie komercyjne (w tym podpisywanie dokumentów klienta w ramach usługi) bez ograniczeń.
Żadne z narzędzi nie korzysta z modeli AI — `markitdown` opcjonalnie integruje się z modelem
językowym do OPISU obrazów (poza zakresem testowanym w tej sesji), ale podstawowa konwersja tekstu/
tabel działa w pełni bez takiej integracji.

## Polecenie marko

`marko` (Marko 2.2, `/danaco/programy/dzwiek/glos/srodowisko/bin/marko`) zamienia Markdown na HTML z pliku albo ze standardowego wejścia. To lekki parser Pythona z rozszerzeniami, przydatny w skryptach, gdy nie trzeba pełnego `pandoc`. Nie robi sanityzacji HTML z niezaufanego Markdownu.

| Opcja | Znaczenie |
|---|---|
| `DOKUMENT` | plik wejściowy (bez niego – standardowe wejście) |
| `-o PLIK` | plik wynikowy |
| `-e gfm` | rozszerzenie GitHub Flavored Markdown (tabele, przekreślenia, listy zadań) |
| `-p`, `-r` | własny parser i renderer |

Próby: `printf '# Test' | marko` daje `<h1>Test</h1>`; z `-e gfm` tabela Markdown staje się elementami `<table>`, `<thead>`, `<tr>`. Typowe wywołanie: `marko -e gfm -o README.html README.md`. Wynik to fragment HTML bez `<html>` i stylów – nagłówek dokumentu i CSS dodaje się osobno.
