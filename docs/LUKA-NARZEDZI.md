# Programy serwera a narzędzia agenta

Stan na 28 września 2026. Agent pracuje **programami serwera**, a nie gotowcami. Katalog
programów (`/danaco/programy/katalog/rejestr/*.json`) ma ok. 540 uruchamialnych wpisów
i wszystkie trafiają do instrukcji agenta. Rejestr `backend/nexus/tools/` ma 68 narzędzi,
z czego agent widzi 54.

## Decyzja właściciela

27 września 2026: „nexus ma mieć wszystkie programy do użycia”. Do tego dnia agent widział tylko
programy, które miały własne narzędzie. Model odpowiadał na przykład, że nie umie tworzyć muzyki,
choć kompozytor stał na serwerze od trzech dni.

28 września 2026: **żadnych gotowców**, czyli narzędzi dedykowanych, które robią pracę za model
(„to się mija z celem”). Z gotowcami agent robił słabą robotę: ręcznie pisał logo w SVG, zamiast
sięgnąć po generator obrazu, wektoryzację i Inkscape. Właściciel wybrał wariant „wszystko, co
robi za model”. Tego samego dnia sesja prowadząca katalog programów usunęła z serwera wszystkie
nakładki `danaco-*` (obraz, muzyka, lektor, mastering, druk, koloryzacja, retusz twarzy, gumka
LaMa, głębia, ożywianie zdjęcia, transkrypcja, odszumianie, rozdzielanie ścieżek, twarze,
dokument na tekst, Lottie, kroje, generatory witryn).

## Jak to działa

* **Indeks w instrukcji.** `programy_serwera.indeks_dla_instrukcji()` składa przy każdym zadaniu
  zwięzły indeks z katalogu serwera: dziedzina, nazwa, kilka słów opisu i znacznik `[s]`, gdy
  program ma skill (pełną instrukcję daje `program_instrukcja`, szczegóły wpisu — `server_programs`).
  `nexus/agent/prompt.py` dokleja go na końcu instrukcji. Opisy skracają się same, aż indeks
  zmieści się w `MAX_INDEKSU` (42 000 znaków; każdy program ma opis i opisy nie znikają nigdy — gdy katalog przerośnie
  granicę, bramka wydania się zatrzymuje); obcinanie na
  całym wierszu z dopiskiem. Program dopisany do katalogu agent widzi od następnego zadania, bez
  zmian w Nexusie. Przegląd „programów bez decyzji” zniknął razem z pytaniem, czy program
  zasługuje na własne narzędzie.
* **Uruchamianie.** `run_program` uruchamia każdy program w piaskownicy bwrap, na kopiach plików
  z rozmowy. Pliki źródłowe (SVG, nuty, tekst piosenki, skrypt) model podaje polem
  `pliki_tekstowe`. Do internetu wychodzi przez pośrednika: adresy publiczne tak, usługi serwera
  i sieci prywatne nie. Szczegóły jednego programu podaje `server_programs`.
* **Pliki strony i projekt.** Parametr `strona` wkłada szkic strony do katalogu roboczego jako
  `strona/`. Pliki zmienione, dodane albo usunięte przez program wracają do szkicu przez magazyn
  stron, który pilnuje typów plików i limitów jak przy `site_write_file`. Przed pierwszą zmianą
  zapisuje się wersja strony. Tak agent robi zrzut strony (`chrome --screenshot`), audyt
  (`lighthouse`, `pa11y` na serwerze uruchomionym w tym samym skrypcie) i odchudza zdjęcia
  (`oxipng`, `svgo`, `sharp`). Parametr `projekt` pokazuje projekt z modułu Kod jako `projekt/`
  tylko do odczytu, do kontroli jakości (`semgrep`, `gitleaks`, `osv-scanner`, `ruff`, `typos`).
  Dawne narzędzia `web_screenshot`, `web_audit`, `site_optimize_assets` i `code_check` zniknęły.
* **Przepisy w instrukcji.** Sekcje „Jak pracujesz”, „Dobór obróbki”, „Gotowe materiały” i
  „Tworzenie od zera” wskazują konkretne programy (skan: `magick`/`unpaper` → `tesseract … pdf` →
  `pdfunite`; logo: koncepty `sd-cpp` → `potrace`/vtracer → `inkscape`; lektor:
  środowisko `srodowiska/lektor-chatterbox`; mówcy: `whisperx --diarize`; druk: `gs`, `transicc`, `pdfcpu`).

## Czego pilnuje Nexus zamiast nakładek

| Zasada | Gdzie |
|---|---|
| Ciężkie modele po jednym (pamięć serwera) | lista `CIEZKIE` w `backend/nexus/tools/programy.py` i `SRODOWISKA_CIEZKIE` — rozpoznawane w poleceniu, argumentach i skryptach (sd-cpp, ComfyUI, ACE-Step, środowiska lektorów i awatarów, MOSS-TTS, whisperx, demucs, Wav2Lip, RVM, RIFE, sam3, docling i inne) |
| Zgoda na głos albo wizerunek konkretnej osoby | instrukcja agenta, sekcja „Programy serwera — tak pracujesz” |
| Oznaczenie treści AI | instrukcja agenta: mówi o tym użytkownikowi; manifest zapisze `c2patool` |
| Licencje niekomercyjne (XTTS-v2, F5-TTS, InsightFace, SDXL-Turbo, pyiqa, FaceFusion, Wav2Lip) | instrukcja agenta; `run_program` w `doctor.NARZEDZIA_NIEKOMERCYJNE` (kontrola „licencje narzędzi”) |
| Programy bez sensu w piaskownicy (obsługa serwera, programy tylko okienkowe) | `programy_serwera.NIEURUCHAMIALNE` — poza wykazem |

## Narzędzia, które zostały agentowi

Zostały narzędzia, które nie robią pracy za model. Obejmują integracje i stan poza piaskownicą
(poczta, kalendarz, chmura, baza wiedzy, badania i sieć, przeglądarka, komputer użytkownika,
strony z wersjami i publikacją) oraz „oczy” modelu (`inspect_files`, `view_pages`,
`extract_text`). Zostały też katalogi zasobów (`asset_library`, `icon_find`, `site_kit_catalog`,
`app_templates`). Budowa witryn (`site_from_kit`, `site_from_template`) zniknęła 28.09.2026
razem z generatorem stron, z decyzji właściciela. Agent sam wybiera szablon z kolekcji
(`site_kit_catalog` szuka w ponad tysiącu pozycji), ogląda go i układa stronę przez `run_program`
z parametrem `strona`. Zostało `site_vendor_assets`, które ściąga do strony zasoby z cudzych
serwerów i podmienia odwołania. Uwagi o takich zasobach przy publikacji dają
`nexus/tworczy/uwagi_witryny.py`.

## Ukryte przed agentem

`nexus.tools.UKRYTE_PRZED_AGENTEM` trzyma w rejestrze kilka narzędzi, których agent nie widzi.
Serwer MCP ich nie wystawia i odrzuca wywołanie po nazwie. Korzystają z nich tylko ci, którzy
wołają je wprost: moduł „Obrazy” (`remove_background`, `change_background`, `erase_objects`,
`upscale_image`), moduł „Tłumacz” (`translate_document`) i pokaz dla gości
(`nexus.demo.scenariusze`: skan, OCR, zdjęcie, transkrypcja, dokument). Nakładki, z których
korzystał tylko agent, zniknęły z kodu razem z testami.

## Biblioteki materiałów

Obok wykazu programów instrukcja ma spis bibliotek serwera (`nexus/biblioteki_serwera.py`)
z liczbami z dysku: szablony i bloki, Web Kit, ikony, kroje, biblioteki npm, grafika, ruch,
dźwięk i wideo, 3D. Właściciel ustalił 28.09.2026, że biblioteki nie są modelowi narzucane.
Instrukcja wymienia drogi (szablon, sekcje, biblioteka, własny projekt) bez kolejności, a model
porównuje kandydatów i wybiera sam.

