---
name: paddleocr
description: PaddleOCR 3.7 na CPU — najdokładniejszy OCR na serwerze dla polskiego tekstu drukowanego (PP-OCRv6) ze skanów, zdjęć dokumentów, faktur, banerów i PDF, z automatycznym obrotem strony, oraz PP-StructureV3 — skan dokumentu do Markdown/DOCX/LaTeX z nagłówkami, tabelami (HTML, XLSX) i wzorami; także doc2md (DOCX/XLSX/PPTX do Markdown). Obejmuje polecenie `paddleocr` i środowisko `python-paddleocr`. Sięgaj po ten skill przy „odczytaj tekst ze skanu/zdjęcia/faktury”, „OCR po polsku”, „zamień skan na Markdown/Word z tabelą”, „wyciągnij tabelę ze skanu do Excela”, „tekst z obrazu z pozycjami linii”.
---

# paddleocr / python-paddleocr — OCR PP-OCRv6 i PP-StructureV3 na CPU

## 1. Do czego służy, mocne strony, kiedy nie używać

PaddleOCR 3.7.0 (Baidu; PaddlePaddle 3.3.1, PaddleX 3.7.2) to zestaw potoków na jednym silniku:

- **`ocr`** — linie tekstu z obrazu/PDF: (opcjonalnie) wykrycie obrotu strony, prostowanie,
  obrót wiersza, detekcja linii **PP-OCRv6_medium_det**, rozpoznanie **PP-OCRv6_medium_rec**
  (alfabet łaciński z polskimi znakami). Wynik: tekst, pewność 0–1, ramka każdej linii.
- **`pp_structurev3`** — cały dokument: układ strony (nagłówki, akapity, tabele, wzory, obrazy),
  kolejność czytania, tabele do HTML/XLSX, wzory do LaTeX; zapis Markdown + DOCX + TEX + JSON.
- **`doc2md`** — dokumenty biurowe (DOCX, XLSX, PPTX) wprost do Markdown, bez OCR.

Dwa wejścia: `paddleocr` (wiersz poleceń) i `python-paddleocr` (Python środowiska:
`from paddleocr import PaddleOCR, PPStructureV3`).

**Mocne strony (sprawdzone próbami, sekcja 5):**
- **Najlepsze polskie znaki na serwerze**: „Zażółć gęślą jaźń 2026” (0,98), „Sp. z o.o.”,
  „Łyżeczki mosiężne”, „Świętokrzyska” poprawnie — `easyocr`, `florence2` i `tesseract -l pol`
  na tych samych plikach myliły „z o.o.” / „zł” / ogonki.
- **Obrót strony z automatu**: strona do góry nogami i obrócona o 90° czytane bezbłędnie
  (model orientacji wykrywa kąt 0/90/180/270).
- **Skan → Markdown z tabelą**: faktura z tabelą w ramkach → nagłówek `#`, akapity, tabela HTML
  z poprawnymi komórkami, wzór `$E=mc^2$`, plus gotowe `.docx`, `.tex`, `.xlsx` tabeli (~15–25 s
  na stronę).
- **Szybki OCR**: modele 0,6 s, obraz 0,2–1 s, strona PDF 0,6–2 s; całe polecenie 3–4 s.
- **Ramki linii i słów** (`rec_boxes`, `--return_word_box`), **PDF i katalogi natywnie**.
- **Offline**: wszystkie modele na dysku, sprawdzone bez sieci (`unshare -rn`).

**Kiedy NIE używać i czym zastąpić:**
- **Skan PDF, który ma zostać PDF-em z warstwą tekstu** → `ocrmypdf -l pol` (PDF/A).
- **PDF z warstwą tekstu (nie skan)** → `pdftotext -layout`; dla układu i tabel `docling`.
- **DOCX z pandoca, ODT, HTML → Markdown** → `pandoc`, `markitdown` (doc2md pada na DOCX z pandoca,
  przepis 25; ODT nie obsługuje).
- **Tabela bez obramowania na zrzucie/skanie** → PP-StructureV3 wyda ją jako tekst, nie tabelę
  (przepis 21); spróbuj `docling` albo złóż tabelę z ramek linii (`--return_word_box`).
- **Pismo odręczne** → `trocr`, `kraken`.
- **Opis zawartości zdjęcia, obiekty, alt-tekst** → `florence2`.
- **Cyrylica, greka, CJK, arabski** → modeli tych alfabetów dla PP-OCRv6 nie ma na dysku;
  potok PP-StructureV3 z domyślnym PP-OCRv5_server czyta chiński/angielski, ale gubi polskie znaki.
- **Szybki podgląd czystego zrzutu po angielsku** → `tesseract` (0,1 s).

## 2. Uruchamianie na serwerze Nexusa

| Polecenie | Ścieżka | Wersja |
|---|---|---|
| `paddleocr` | `/danaco/programy/bin/paddleocr` (nakładka) → `/danaco/programy/dokumenty/paddleocr/srodowisko/bin/paddleocr` | `paddleocr --version` → `paddleocr 3.7.0` |
| `python-paddleocr` | `/danaco/programy/bin/python-paddleocr` (nakładka) → `.../srodowisko/bin/python` | Python 3.13, paddleocr 3.7.0, paddlex[ocr] 3.7.2, paddlepaddle 3.3.1 CPU, python-docx |

**Modele** (1,9 GB, **tylko do odczytu**): `/danaco/programy/modele/dokumenty/paddleocr/official_models/`
— README w katalogu wyżej opisuje wszystkie 15:
- OCR: `PP-OCRv6_medium_det`, `PP-OCRv6_medium_rec` (łaciński, polski);
- wstępna obróbka: `PP-LCNet_x1_0_doc_ori` (obrót strony), `UVDoc` (prostowanie zdjęcia kartki),
  `PP-LCNet_x1_0_textline_ori` (obrót wiersza);
- PP-StructureV3: `PP-DocLayout_plus-L`, `PP-DocBlockLayout` (układ), `PP-LCNet_x1_0_table_cls`,
  `SLANeXt_wired`, `SLANet_plus`, `RT-DETR-L_wired_table_cell_det`, `RT-DETR-L_wireless_table_cell_det`
  (tabele), `PP-FormulaNet_plus-L` (wzory), `PP-OCRv5_server_det/_rec` (domyślny OCR potoku —
  chiński/angielski, **gubi polskie znaki**).

**Co robią nakładki** (obie identycznie):
1. Tworzą `$TMPDIR/paddlex-cache` (bez `TMPDIR` — `/tmp/paddlex-cache`) z dowiązaniami do
   podkatalogów katalogu modeli (poza `temp`) — przy **każdym** wywołaniu, także `--help`/`--version`.
2. Ustawiają `PADDLE_PDX_CACHE_HOME` na ten katalog (PaddleX pisze obok modeli pliki `temp`),
   `PADDLE_PDX_MODEL_SOURCE=huggingface`, `PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK=True`.
3. Ustawiają `PADDLE_PDX_LOCAL_FONT_FILE_PATH=/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf` —
   obrazy wynikowe (`--save_path`) rysowane są DejaVu (polskie znaki), a czcionka `simfang.ttf`
   (10,6 MB z serwera Baidu) **nie jest pobierana** (sprawdzone: brak `paddlex-cache/fonts`).

**Piaskownica `run_program`** (bez okna, CPU, zapis tylko w katalogu roboczym, HOME w katalogu
roboczym, sieć przez pośrednika). Weryfikacja z `HOME` i `TMPDIR` w katalogu prób: **działa**
(`ocr`, `pp_structurev3`, `doc2md`, Python), także całkowicie bez sieci (`unshare -rn`). Zapisy:
`$TMPDIR/paddlex-cache/` (dowiązania, `func_ret/`, `temp/`, kilkanaście KB), pusty
`$HOME/.cache/paddle/dataset/`, katalog z `--save_path`. Nic poza `HOME`/`TMPDIR`.

## 3. Ustawienia obowiązkowe i zalecane

```
paddleocr ocr -i PLIK --lang pl --enable_mkldnn False \
  --use_doc_orientation_classify True --use_doc_unwarping False
```

- **`--enable_mkldnn False` — obowiązkowe** (także `pp_structurev3`, w Pythonie
  `enable_mkldnn=False`). Z oneDNN predyktor pada: `NotImplementedError: (Unimplemented)
  ConvertPirAttribute2RuntimeAttribute not support [pir::ArrayAttribute<pir::DoubleAttribute>]`
  (sprawdzone ponownie po uzupełnieniu serwera — nadal).
- **`--use_doc_unwarping False` — zalecane** dla skanów, zrzutów, PDF i płaskich zdjęć. UVDoc
  „prostuje” obraz jak wygiętą kartkę; na małym, lekko przekrzywionym skanie **uciął pierwszą linię**
  („Faktura nr FV/2026/09/123” zniknęła, przepis 3). Włączaj tylko dla zdjęć wygiętych/zwiniętych kartek.
- **`--use_doc_orientation_classify True` — podawaj jawnie**, gdy wyłączasz prostowanie: w CLI samo
  `--use_doc_unwarping False` wyłącza **cały** blok wstępnej obróbki razem z orientacją
  (`model_settings: use_doc_preprocessor False`, przepis 13) — strona do góry nogami daje wtedy śmieci.
- Obrót wierszy (`--use_textline_orientation`) jest domyślnie włączony — zostaw.
- **Tryb najszybszy** (tylko pewne, proste skany): `--use_doc_orientation_classify False
  --use_doc_unwarping False --use_textline_orientation False` — ok. 15% szybciej (tekst 2,9 vs 3,4 s,
  strona 6,4 vs 7,4 s), ale bez obsługi obrotów.
- `--lang pl` — na tym serwerze `pl` i `en` ładują ten sam łaciński PP-OCRv6 (wynik identyczny);
  zostaw `pl`.
- **PP-StructureV3 po polsku — obowiązkowo**: `--text_detection_model_name PP-OCRv6_medium_det
  --text_recognition_model_name PP-OCRv6_medium_rec`. Domyślny PP-OCRv5_server dał „Zrodlana”,
  „todz”, „Lyzeczki”, „Sp.z 0.o.”, „llosć” (przepis 17).

Historia (dla starszych opisów): przed uzupełnieniem modeli 28.09 domyślny `ocr` padał
z `PermissionError … paddlex-cache/locks/official_models/<hash>.lock` (próba pobrania brakującego
modelu do katalogu tylko do odczytu). Jeśli ten błąd wróci — brakuje modelu na dysku: wyłącz
etap, który go wymaga, i zgłoś Operatorowi; nie zmieniaj uprawnień.

## 4. Opcje istotne w praktyce

**`paddleocr ocr`:**

| Opcja | Znaczenie | Uwagi z prób |
|---|---|---|
| `-i PLIK\|KATALOG\|PDF` | PNG, JPG, BMP, TIFF, WebP, PDF, katalog | PDF strona po stronie, `page_index` od 0 |
| `--save_path KATALOG` | `<nazwa>_res.json` + `<nazwa>_ocr_res_img.png` | czcionka DejaVu z nakładki |
| `--text_rec_score_thresh 0.x` | odrzuca linie o niższej pewności | domyślnie 0 |
| `--text_det_limit_side_len N` `--text_det_limit_type min\|max` | skala przed detekcją | domyślnie min 64; `960 min` naprawił „Łódž”→„Łódź” w drobnym druku, 6× wolniej |
| `--text_det_thresh` / `--text_det_box_thresh` / `--text_det_unclip_ratio` | czułość detekcji (0,3 / 0,6 / 1,5) | blady druk: `box_thresh 0.4–0.5` |
| `--return_word_box True` | tokeny `text_word` i ramki `text_word_boxes` | tylko w JSON/Pythonie |
| `--device cpu`, `--cpu_threads N` | urządzenie, wątki | 4 wątki nie przyspieszyły małych plików |

**`paddleocr pp_structurev3`** (poza `--enable_mkldnn False` i modelami PP-OCRv6):
`--save_path` (zapisuje `.md`, `.docx`, `.tex`, `_res.json`, `_table_N.html`, `_table_N.xlsx`,
obrazy kontrolne układu i OCR, `imgs/` z wycinkami), `--use_table_recognition`,
`--use_formula_recognition`, `--use_seal_recognition`, `--use_chart_recognition`,
`--use_region_detection` (True/False), `--layout_threshold`, flagi wstępnej obróbki jak w `ocr`,
`--format_block_content`. Wyłączenie wzorów/pieczęci/wykresów + prostowania: 13 s zamiast 15–19 s
przetwarzania.

**`paddleocr doc2md -i PLIK [-o WYNIK.md] [-q]`**: `.docx`, `.xlsx`, `.pptx` (`--formats`);
`--sheet-name`, `--max-rows` (xlsx), `--no-drawings`, `--no-headers-footers` (docx). Bez `-o` — na
stdout. Nie ma `--save_path`.

Inne: `text_detection` / `text_recognition` (pojedyncze modele, `--model_name`), `api` (chmura
PaddleOCR — wymaga klucza, nie testowane; nie wysyłaj tam dokumentów klientów).

**Wynik JSON `ocr`** (`*_res.json`, w Pythonie `r.json["res"]`): `rec_texts`, `rec_scores`,
`rec_boxes` (`[x1,y1,x2,y2]`), `rec_polys`, `model_settings`, `doc_preprocessor_res.angle` (wykryty
obrót). Wypis na ekran to słownik Pythona z numpy (`array(...)`, skróty `...`) — **nie parsuj go**.

## 5. Przepisy (przetestowane na ns341156)

Próby: `flock … nice -n 19 ionice -c3 timeout 900`, `HOME` i `TMPDIR` w katalogu prób; pliki
3–68 KB (PNG z tekstem z `magick`, zaszumiony skan JPG, faktura HTML → PDF → PNG z `weasyprint`
i `pdftoppm`). Skrót:
`R="--lang pl --enable_mkldnn False --use_doc_orientation_classify True --use_doc_unwarping False"`,
`V6="--text_detection_model_name PP-OCRv6_medium_det --text_recognition_model_name PP-OCRv6_medium_rec"`.

### OCR (`paddleocr ocr`)

**1. Szybki odczyt jednego obrazu**
```
paddleocr ocr -i tekst-pl.png $R --save_path wynik && jq -r '.rec_texts[]' wynik/tekst-pl_res.json
```
Wynik: „Zażółć gęślą jaźń 2026”, pewność 0,982; polecenie 2,9 s. Wszystkie domyślne etapy
(bez `$R`): 3,4 s, ten sam tekst.

**2. Faktura do JSON + obraz kontrolny**
```
paddleocr ocr -i faktura.png $R --save_path wynik
jq -r '.rec_texts[]' wynik/faktura_res.json
```
Wynik (3,6 s): „Faktura nr FV/2026/09/123”, „Sprzedawca: Danaco Sp. z o.o.”,
„NIP: 123-456-78-90”, „Kwota: 1 234,56 zł”, pewności 1,000 / 0,999 / 0,975 / 0,996;
`faktura_res.json` 3,6 KB, `faktura_ocr_res_img.png` 25 KB (ramki, podpisy DejaVu) — obejrzyj (Read).

**3. Zaszumiony skan przekrzywiony o 3° — prostowanie szkodzi**
```
paddleocr ocr -i skan-krzywy.jpg --lang pl --enable_mkldnn False --save_path w1   # wszystko domyślne
paddleocr ocr -i skan-krzywy.jpg $R --save_path w2
```
Wynik: domyślnie (z UVDoc, 3,9 s) — **3 linie, pierwszej brak**, „Sp. z 0.0.”; z `$R` (3,7 s) —
wszystkie 4 linie, „Sp. z o.o.”, pewności 0,97–1,0. Na płaskich skanach wyłączaj prostowanie.

**4. Strona do góry nogami i obrócona o 90° — automatyczny obrót**
```
paddleocr ocr -i odwrocona180.png $R --save_path wynik     # 6,1 s
paddleocr ocr -i obrocona90.png $R --save_path wynik       # 3,8 s
jq '.doc_preprocessor_res.angle' wynik/*_res.json
```
Wynik: kąty 180 i 90 wykryte, tekst bezbłędny w dobrej kolejności („Faktura VAT nr…”,
„Łyżeczki mosiężne 12”). Bez orientacji (tryb najszybszy) strona 180° dała śmieci („Wzó E = mc²”,
„4,5024”, „全a 23”), a 90° — linie w odwrotnej kolejności.

**5. Drobny tekst (11 pt w pasku 900×60 px)**
```
paddleocr ocr -i drobny.png $R                                                   # 0,5 s przetw.
paddleocr ocr -i drobny.png $R --text_det_limit_side_len 960 --text_det_limit_type min   # 3,1 s
```
Z `$R` (3,1 s całość): „… ul. Żródlana 5, 00-950 Łódž” (0,974); z `960 min` „… Łódź” (0,977). W obu „Źródlana”
→ „Żródlana” — Ź/Ż myli się stale (pułapka 6).

**6. Baner: jasny tekst na ciemnym gradiencie**
```
paddleocr ocr -i baner.png $R
```
Wynik: „Wyprzedaż -40%”, 0,999; polecenie 2,8 s.

**7. PDF wielostronicowy**
```
paddleocr ocr -i skan.pdf $R --save_path wynik
for f in wynik/skan_*_res.json; do jq -r '.rec_texts[]' "$f"; done
```
Wynik: PDF 2-stronicowy w trybie najszybszym ~3 s (`skan_0_res.json`, `skan_1_res.json`);
jednostronicowa faktura A4 z `$R` — 11,4 s (strona renderowana ×2, obrót sprawdzany). PDF
rasteryzowany wewnętrznie (skala 2,0, `PADDLE_PDX_PDF_RENDER_SCALE`), bez Ghostscripta. Najpierw
`pdftotext plik.pdf - | head` — jeśli jest tekst, OCR zbędny.

**8. Cały katalog jednym poleceniem**
```
paddleocr ocr -i skany/ $R --save_path wynik
jq -r '"\(.input_path)\t\(.rec_texts|join(" | "))"' wynik/*_res.json
```
Wynik: para `_res.json` + `_ocr_res_img.png` na plik, modele ładowane raz (3 pliki: 4,2 s z `$R`).

**9. Skrypt: wiele plików i PDF → czysty tekst w kolejności czytania**
```
python-paddleocr SKILL_DIR/scripts/ocr_tekst.py skany/ dok.pdf --wyjscie teksty
```
(`SKILL_DIR` = katalog tego skilla.) Wynik (3 obrazy, w tym 180° i 90°, + PDF; 16 s razem, modele
0,7 s, obraz 0,9–3,2 s, strona PDF 8,5 s): bloki `== nazwa ==`, w `teksty/` `.txt` + `.json`;
komórki tabeli sklejone w wiersze („1 Kawa ziarnista 1 kg 2 89,00 zł”). Domyślnie orientacja
włączona, UVDoc wyłączony; `--szybko` (bez orientacji), `--prostuj` (z UVDoc), `--prog`, `--jsonl`.

**10. JSONL: linia + pewność + ramka**
```
python-paddleocr SKILL_DIR/scripts/ocr_tekst.py faktura.png --jsonl 2>/dev/null | jq -r 'select(.tekst|test("NIP")).tekst'
```
Wynik: rekordy `{"plik": "faktura", "tekst": "NIP: 123-456-78-90", "pewnosc": 0.975, "ramka": [9, 56, 206, 74]}`.

**11. Własny kod w Pythonie**
```
python-paddleocr -c '
from paddleocr import PaddleOCR
ocr = PaddleOCR(lang="pl", enable_mkldnn=False, use_doc_unwarping=False)
for r in ocr.predict("obrocony90.png"):
    d = r.json["res"]
    print(d["doc_preprocessor_res"]["angle"], d["rec_texts"])
'
```
Wynik (4,2 s z importem): `90 ['Faktura nr FV/2026/09/123', 'Sprzedawca: Danaco Sp. z o.o.', 'NIP:123-456-78-90', 'Kwota: 1 234,56 zł']`.
W API `use_doc_unwarping=False` **nie** wyłącza orientacji (inaczej niż w CLI). `r.save_to_json()`,
`r.save_to_img()` jak `--save_path`. Obiekt twórz raz, używaj w pętli.

**12. Ramki słów (anonimizacja, pola)**
```
paddleocr ocr -i faktura.png $R --return_word_box True --save_path wynik
jq -c '.text_word[0]' wynik/faktura_res.json
```
Wynik: `["Faktura"," ","nr"," ","FV","/","2026","/","09","/","123"]` + tyle samo ramek w
`text_word_boxes`. Zaczernienie: `magick in.png -fill black -draw "rectangle x1,y1 x2,y2" out.png`.

**13. Pułapka: samo `--use_doc_unwarping False` wyłącza też orientację (CLI)**
```
paddleocr ocr -i odwrocona180.png --lang pl --enable_mkldnn False --use_doc_unwarping False --use_textline_orientation False --save_path w
jq '.model_settings' w/*_res.json
```
Wynik: `{"use_doc_preprocessor": false, …}` i śmieciowy tekst. Z dopisanym
`--use_doc_orientation_classify True`: kąt 180 wykryty, tekst poprawny (7,3 s).

**14. Pułapka: domyślny oneDNN**
```
paddleocr ocr -i tekst-pl.png --lang pl
```
Wynik: kod 1 po 3,2 s, `NotImplementedError: (Unimplemented) ConvertPirAttribute2RuntimeAttribute …`.

**15. Bez sieci**
```
unshare -rn paddleocr ocr -i tekst-pl.png --lang pl --enable_mkldnn False
```
Wynik: kod 0, 3,4 s, ten sam tekst — wszystkie modele i czcionka lokalnie.

**16. Samo rozpoznanie wyciętej linii / sama detekcja**
```
magick tekst-pl.png -crop 380x45+10+35 +repage wiersz.png
paddleocr text_recognition -i wiersz.png --model_name PP-OCRv6_medium_rec --enable_mkldnn False
paddleocr text_detection -i faktura.png --model_name PP-OCRv6_medium_det --enable_mkldnn False
```
Wynik: `'rec_text': 'Zażółć gęślą jaźń 2026'`, 0,992 (1,2 s); detekcja — 4 wielokąty, `dt_scores`
0,81–0,94 (1,3 s). Do pól o znanym położeniu i do masek tekstu (`iopaint`).

### Dokument → Markdown (`paddleocr pp_structurev3`)

**17. Pułapka: domyślne modele OCR potoku gubią polskie znaki**
```
paddleocr pp_structurev3 -i faktura-ramki.png --enable_mkldnn False --save_path s1
```
Wynik (25,6 s): „# Faktura VAT TnrFV/2026/09/123”, „Danaco Sp.z 0.o., ul. Zrodlana 5, 00-950 todz”,
„Zabka Swietokrzyska”, w tabeli „llosć”, „89,00 z”, „Lyzeczki mosiezne”. Nie używaj bez `$V6`.

**18. Faktura ze skanu → Markdown + DOCX + tabela XLSX (po polsku)**
```
paddleocr pp_structurev3 -i faktura-ramki.png --enable_mkldnn False $V6 --use_doc_unwarping False --save_path wynik
cat wynik/faktura-ramki.md
```
Wynik (21,5 s, przetwarzanie 15 s): `.md`, `.docx`, `.tex`, `_res.json`, `_table_1.html`,
`_table_1.xlsx`, 5 obrazów kontrolnych, `imgs/` (razem 1,1 MB). Markdown:
```
# Faktura VAT nr FV/2026/09/123

Sprzedawca: Danaco Sp. z o.o., ul. Żródlana 5, 00-950 Łódź. Nabywca: Żabka Świętokrzyska sp.j.

<div style="text-align: center;"><html><body><table border="1"><tr><td>Lp.</td><td>Nazwa towaru</td>…<td>Łyżeczki mosiężne</td><td>12</td><td>4,50 zł</td></tr></table></body></html></div>

Razem do zapłaty: 232,00 zł. Termin płatności: 14 dni.

Wzór:$\mathsf{E}=\mathsf{mc}^2$
```
Tabela jako HTML (nie tabela Markdown). Czysty GFM (sprawdzone):
`pandoc wynik/faktura-ramki.md -f markdown -t html | pandoc -f html -t gfm` → tabela `| Lp. | Nazwa towaru | Ilość | Cena netto |`
(z pustym wierszem nagłówka — usuń go; wzór wychodzi jako `<span class="math inline">`).
Sprawdź `_layout_det_res.png` (Read): ramki bloków (tytuł, tekst, tabela, wzór).

**19. Pełna strona A4 150 dpi**
```
pdftoppm -r 150 -png -singlefile faktura.pdf a4
paddleocr pp_structurev3 -i a4.png --enable_mkldnn False $V6 --use_doc_unwarping False --save_path wynik
```
Wynik (1241×1754 px, 33,9 s całość, 25,5 s przetwarzania): ten sam poprawny Markdown, wzór
`$\mathsf{E}=\mathsf{m}\mathsf{c}^{2}$`. Gęsta strona tekstu z kilkoma tabelami — licz do ~50 s.

**20. PDF bezpośrednio + tryb szybszy (bez wzorów, pieczęci, wykresów)**
```
paddleocr pp_structurev3 -i faktura.pdf --enable_mkldnn False $V6 --use_doc_orientation_classify False \
  --use_doc_unwarping False --use_textline_orientation False --save_path wynik                            # 28,7 s
paddleocr pp_structurev3 -i faktura.png --enable_mkldnn False $V6 --use_doc_orientation_classify False \
  --use_doc_unwarping False --use_textline_orientation False \
  --use_formula_recognition False --use_seal_recognition False --use_chart_recognition False --save_path wynik  # 17,5 s
```
Wynik: PDF → `faktura_0.md` itd. (numer strony w nazwie); tryb szybki — ta sama tabela, wzór jako
zwykły tekst „Wzór: E = mc²” (dla dokumentów bez matematyki to nawet lepsze).

**21. Pułapka: tabela bez obramowania**
```
paddleocr pp_structurev3 -i faktura-bez-ramek.png --enable_mkldnn False $V6 --save_path wynik
```
Wynik (21,2 s): nagłówek tabeli jako `### Lp. Nazwa towaru Ilość Cena netto`, wiersze jako akapity
„1Kawa ziarnista 1 kg 289,00 zł” (sklejone liczby!), brak `_table_*.html`; „Nzór: -$E=mc^2$”.
Tabele bez linii: `docling`, albo przepis 9/12 i złożenie kolumn po współrzędnych x.

**22. Python: PPStructureV3**
```
python-paddleocr -c '
from paddleocr import PPStructureV3
p = PPStructureV3(text_detection_model_name="PP-OCRv6_medium_det", text_recognition_model_name="PP-OCRv6_medium_rec",
                  enable_mkldnn=False, use_doc_unwarping=False, use_formula_recognition=False,
                  use_seal_recognition=False, use_chart_recognition=False)
for r in p.predict("faktura-ramki.png"):
    r.save_to_markdown("wynik")
    print(r.markdown["markdown_texts"])
'
```
Wynik (24 s z importem): `wynik/faktura-ramki.md` + `imgs/`, tekst jak w przepisie 18.
Też `r.save_to_json()`, `r.save_to_xlsx()`, `r.save_to_html()` (tabele).

### Dokumenty biurowe → Markdown (`paddleocr doc2md`)

**23. DOCX (z LibreOffice/Worda) → Markdown**
```
paddleocr doc2md -i faktura.docx -o faktura.md
```
Wynik (2,7 s): `# Faktura VAT nr FV/2026/09/123`, akapit z „Źródlana” **poprawnie** (bez OCR),
tabela jako HTML `<table><tr><th><b>Lp.</b></th>…`, „Wzór: E = mc²”.

**24. XLSX → Markdown**
```
paddleocr doc2md -i cennik.xlsx            # na stdout
```
Wynik (2,0 s, konwersja 4 ms): `## cennik` + tabela HTML; **liczby tracą format**: „89,00” → `89`,
„4,50” → `4.5` (wartości komórek, nie wyświetlany tekst). Dla kwot użyj `markitdown` albo
`qsv`/`duckdb` z formatowaniem.

**25. Pułapka: DOCX wygenerowany przez pandoca**
```
paddleocr doc2md -i oferta-pandoc.docx -o oferta.md
```
Wynik: kod 1, „Conversion failed: … unsupported operand type(s) for -: 'NoneType' and 'NoneType'”.
Zamiennik: `pandoc oferta.docx -t gfm`, `markitdown oferta.docx`, `docling`. Lista formatów:
`paddleocr doc2md --formats` → `.docx, .pptx, .xlsx` (bez ODT/DOC — najpierw
`soffice --headless --convert-to docx`).

## 6. Jakość, wydajność, limity, pułapki

**Jakość studyjna:** OCR to dane do weryfikacji.
- Wejście 150–300 dpi, linia ≥ ~20 px; drobny druk — `--text_det_limit_side_len 960` albo
  `magick -resize 200%`.
- Płaskie skany: `--use_doc_unwarping False`; orientacja włączona.
- Linie < 0,9 pewności, kwoty, NIP, daty — kontrola drugim silnikiem (`tesseract`, `easyocr`) lub
  regułą (suma kontrolna NIP).
- Markdown z PP-StructureV3: sprawdź tabele z `_table_N.html`/`.xlsx` i obraz `_layout_det_res.png`;
  tabele bez ramek i wzory wymagają ręcznej kontroli.
- Po OCR: `aspell -l pl list` / `cspell` (literówki OCR), `typograf`.

**Wydajność (ns341156, CPU, nice 19):** `ocr` — modele 0,6 s, obraz 0,2–1 s (180° z obrotem ~3 s),
polecenie 3–4 s; tryb najszybszy ~15% szybciej. `pp_structurev3` — 13–25 s przetwarzania na stronę
(małą/A4 150 dpi), całość 17–34 s; tryb bez wzorów/pieczęci/wykresów ~30% szybciej. `doc2md` —
2–3 s (start). Wiele plików: jedno polecenie na katalog albo skrypt, nie pętla CLI.

**Pułapki i naprawy:**
1. **oneDNN** → `NotImplementedError … ConvertPirAttribute2RuntimeAttribute` → `--enable_mkldnn False`.
2. **UVDoc ucina linie na płaskich skanach** (przepis 3) → `--use_doc_unwarping False`.
3. **CLI: `--use_doc_unwarping False` wyłącza też orientację** (przepis 13) → dopisz
   `--use_doc_orientation_classify True`.
4. **PP-StructureV3 bez `$V6`** → brak polskich znaków (przepis 17).
5. **Tabele bez obramowania** → tekst zamiast tabeli (przepis 21).
6. **Ź → Ż** („Źródlana” → „Żródlana”) we wszystkich trybach — sprawdzaj nazwy własne z „Ź”.
7. **Spacje przy dwukropku** bywają gubione („NIP:123…”) — normalizuj przed porównaniem.
8. **doc2md**: DOCX z pandoca pada; XLSX gubi formatowanie liczb (przepisy 24–25).
9. **Wypis CLI to nie JSON** — dane z `--save_path` albo Pythona.
10. **`PermissionError … locks/…lock`** = brak modelu na dysku, którego potok żąda (np. inny
    `--lang` z własnym modelem, `--use_seal_recognition True` z modelem pieczęci spoza listy) —
    wyłącz ten etap; katalog modeli jest tylko do odczytu.
11. **HOME/TMPDIR**: nakładka pisze do `$TMPDIR/paddlex-cache` przy każdym wywołaniu (nawet
    `--help`); Paddle zakłada `$HOME/.cache/paddle/dataset`. W piaskownicy oba w katalogu roboczym;
    przy testach ręcznych ustaw `HOME` i `TMPDIR` na katalog roboczy, żeby nic nie trafiło do
    prawdziwego katalogu domowego. Nie ustawiaj `PADDLE_PDX_CACHE_HOME` na katalog modeli.

**Limity:** `max_side_limit` 4000 px (duże plakaty tnij `magick -crop`); pismo odręczne słabo;
alfabety niełacińskie — brak modeli PP-OCRv6; RAM `ocr` ~0,6 GB, `pp_structurev3` kilka GB (wiele
modeli naraz — uruchamiaj pojedynczo).

## 7. Łączenie z innymi programami i sprawdzanie wyniku

- **Skan PDF → Markdown/Word**: `pdftotext -layout plik.pdf - | head` (czy jest warstwa tekstu) →
  jeśli nie: `paddleocr pp_structurev3 -i plik.pdf … $V6 --save_path wynik` → `pandoc wynik/plik_0.md
  -f markdown -t html | pandoc -f html -t gfm` (tabele HTML → Markdown, przepis 18) albo gotowy `.docx`.
  (`-f markdown+raw_html -t gfm` wprost **nie** zamienia tabel — zostawia HTML.)
- **Tabela ze skanu do arkusza**: `_table_1.xlsx` z PP-StructureV3 → `qsv`/`duckdb` (kontrola sum).
- **Przeszukiwalny PDF**: `ocrmypdf -l pol` (PaddleOCR nie tworzy warstwy tekstu).
- **Faktura → pola → weryfikacja**: przepis 10 (JSONL) → `grep -oE '[0-9]{3}-?[0-9]{3}-?[0-9]{2}-?[0-9]{2}'`
  → `biala-lista-vat`; waluty `nbp-kursy`.
- **Drugi silnik**: `easyocr` / `tesseract -l pol` → `difft` — różnice = miejsca do kontroli.
- **Obraz → opis + tekst**: `florence2 --zadanie opis` + PaddleOCR → `translateLocally -m en-pl-tiny`.
- **Usuwanie napisów ze zdjęcia**: `text_detection` (ramki) → maska `magick` → `iopaint`.
- **Podgląd**: `*_ocr_res_img.png`, `*_layout_det_res.png` (Read); `jq '.rec_texts|length'`,
  `jq '.rec_scores|add/length'`.

Pliki pomocnicze: `scripts/ocr_tekst.py` — OCR wielu plików/PDF z sortowaniem linii w wiersze,
`.txt` + `.json`, `--jsonl`, `--szybko`, `--prostuj` (przepisy 9–10).

## 8. Licencja

- **PaddleOCR 3.7.0**, **PaddleX 3.7.2**, **PaddlePaddle 3.3.1** — Apache License 2.0.
- **Modele** (wszystkie 15 w `official_models`) — Apache-2.0 (README katalogu modeli, zweryfikowane
  2026-09-28). Użycie komercyjne dozwolone, bez klauzuli niekomercyjnej.
- **python-docx** — MIT. Czcionka DejaVu Sans (obrazy wynikowe) — wolna licencja typu Bitstream Vera.
- Podpolecenie `api` wysyła dokumenty do chmury Baidu — nie dla danych klientów bez zgody.

## Polecenie rapidocr

`rapidocr` (RapidOCR 3.9, `/danaco/programy/bin/rapidocr`) to szybki OCR na procesorze: modele PP-OCRv6 small w formacie ONNX leżą na dysku (`/danaco/programy/dokumenty/python-dokumenty/srodowisko/…/rapidocr/models`), więc nic się nie pobiera. Jest lżejszy i szybszy (ok. 1 s na obraz) niż `paddleocr`, ale bez układu dokumentu i tabel; czyta polskie znaki. Ten sam silnik jest domyślnym OCR w docling.

```
rapidocr -img skan.png
rapidocr check
```

| Opcja | Znaczenie |
|---|---|
| `-img ŚCIEŻKA` | obraz do rozpoznania |
| `--text_score PRÓG` | minimalna pewność fragmentu |
| `-vis`, `--vis_save_dir KATALOG` | obraz z zaznaczonymi ramkami |
| `-word` | ramki na poziomie słów |
| `check` | sprawdzenie instalacji („Success! rapidocr is installed correctly!”) |

Próba na obrazie z napisem „Faktura nr 2026/09 – Zażółć”: rozpoznane fragmenty `Faktura`, `nr`, `2026/09`, `Zażółć` z pewnością 0,98–1,00. Wynik trafia na standardowe wyjście jako obiekt z ramkami, tekstami i pewnościami, a nie jako sam tekst – do skryptów wygodniej użyć biblioteki `rapidocr` w Pythonie środowiska dokumentów. Półpauza i inne rzadkie znaki bywają pomijane.
