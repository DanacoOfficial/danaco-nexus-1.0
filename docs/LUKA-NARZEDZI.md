# Programy serwera a narzędzia agenta

Stan na 27 września 2026. Rejestr `backend/nexus/tools/` liczy **110 narzędzi**. Katalog
programów serwera (`/danaco/programy/katalog/rejestr/*.json`) ma 544 wpisy z programem na dysku;
24 września doszło ponad siedemdziesiąt programów i ok. 250 GB modeli (obraz, muzyka, lektor,
wideo, druk, 3D). Do 27 września agent w rozmowie widział wyłącznie narzędzia z rejestru, więc
program bez narzędzia był dla niego niewidoczny — model odpowiadał, że nie umie tworzyć muzyki,
choć kompozytor stał na serwerze od trzech dni.

Od 27 września **agent ma do użycia wszystkie programy serwera** (decyzja właściciela):

* 45 programów stoi za **narzędziami dedykowanymi** — z ustawieniami zawodowymi, kontrolą licencji
  i oznaczeniem treści AI (mapa: `NARZEDZIA_DEDYKOWANE` w `backend/nexus/programy_serwera.py`);
* każdy inny uruchamia **`run_program`** w piaskownicy, na kopiach plików z rozmowy, z internetem przez pośrednika,
  a **`server_programs`** podaje spis: do czego służy program, kiedy go używać, przykład wywołania
  i drogę dostępu.

Ten dokument mówi, które programy zasługują na narzędzie dedykowane, które mają zastrzeżenia
i czego `run_program` nie uruchamia.

## Jak luka nie wraca

* Nowy program w katalogu serwera jest dostępny od razu — `server_programs` czyta katalog przy
  każdym wywołaniu, a `run_program` uruchamia każdy program z `PATH` usługi albo z katalogu.
* **Diagnostyka** (`python -m nexus.cli doctor`, kontrola „programy serwera”) i bramka budowy
  wypisują programy, których nikt jeszcze nie rozpatrzył: czy któryś zasługuje na narzędzie
  dedykowane albo wzmiankę w instrukcji agenta. Nie zapala czerwonego światła — program bez
  narzędzia dedykowanego niczego nie psuje. Stan przeglądu: `backend/nexus/programy_przejrzane.json`,
  zapis po decyzji: `python -m nexus.programy_serwera --zapisz`.
* Programy z kategorii `kod`, `devops`, `bezpieczenstwo` i `testy` przeglądu nie wymagają.
  W trybie Kod agent ma do nich powłokę, a instrukcja trybu (`backend/nexus/agent/tryby/code.md`)
  wskazuje spis `/danaco/programy/INDEKS.md`.

## Przegląd z 27 września 2026 — instalacja z 24 września

### Podpięte

| Narzędzie | Program serwera | Co daje użytkownikowi |
|---|---|---|
| `generate_image` | `danaco-obraz` (Z-Image-Turbo, FLUX.2 klein 4B, Qwen-Image-2512 — Apache-2.0) | obraz z opisu: zdjęcie produktu, scena, tło, ilustracja; przedmiot ze zdjęcia użytkownika w nowej scenie. Pomiary: Z-Image 512² w 2 min 45 s, klein ze wzorcem w 2 min 10 s, Qwen-Image z napisem w 12 min (18 GB) |
| `generate_music` | `danaco-muzyka` (ACE-Step 1.5 turbo — MIT) | piosenka z polskim wokalem, podkład, dżingiel. Pomiar: 60 s z wokalem w 73 s |
| `voice_over` | `danaco-lektor` (Chatterbox Multilingual V3 — MIT, znak wodny Perth) | lektor po polsku; daty i godziny model zapisuje słownie sam (automat nakładki czyta je jak liczby główne). Pomiar: dwa zdania w 20–33 s |
| `master_audio` | `danaco-mastering` (ffmpeg `loudnorm`, Matchering) | głośność platformy: Spotify, YouTube, podcast, emisja; raport przed i po |
| `print_ready_pdf` | `danaco-druk` (Ghostscript, profile basICColor, pikepdf) | PDF/X-4 albo X-1a w CMYK drukarni, spady, kontrola krojów i rozdzielczości |
| `render_diagram` | `d2`, `mmdc` (Mermaid), `plantuml`, `rsvg-convert` | schemat, proces, sekwencja, Gantt, mapa myśli, UML z kodu |
| `cut_silence` | `auto-editor` (Unlicense) | nagranie bez ciszy i przestojów |
| `server_programs` | katalog serwera | spis ponad 500 programów z drogą dostępu do każdego |
| `run_program` | każdy program serwera | uruchomienie w piaskownicy bez sieci; sprawdzone m.in. OpenSCAD → STL, Python (mido) → FluidSynth → MP3, Krita przez `xvfb-run`, Blender, 55 programów medialnych |

Wspólne zasady: jeden ciężki model naraz na całym serwerze (`common.ciezki_model`, blokada
w `/dev/shm`; `run_program` zna ciężkie programy po nazwie), przerwanie zabija całą grupę
procesów programu (a nie tylko nakładkę, która go uruchomiła), licencja wag sprawdzana na
metadanych każdego wyniku narzędzi dedykowanych i oznaczenie treści AI w wyniku (art. 50
AI Act). Programy, które wykonują kod pisany przez model albo interpretują plik użytkownika,
pracują w piaskownicy bez sieci.

### Czego `run_program` nie uruchamia albo czego nie zrobi

Środowisko programu to środowisko systemu z `/etc/environment`: pełny `PATH` (skrypt znajduje
po nazwie pythona, javę, blendera, go, narzędzia Rusta), `RUSTUP_HOME`, `JAVA_HOME`, `GOROOT`,
położenia przeglądarek i modeli. `CARGO_HOME` i pamięć podręczna `uv` idą do katalogu domowego
uruchomienia, bo `/danaco/programy` jest tylko do odczytu; `/danaco/cache` jest widoczne do
odczytu. Test z 27.09 (sesja katalogu programów, wszystkie 532 dopuszczone pozycje w piaskownicy
wydania produkcyjnego) wykazał 18 programów, które nie startowały — po tej zmianie działają
Rust (12 poleceń) i Electron.

| Program | Dlaczego |
|---|---|
| `claude`, obsługa kosza serwera | silnik agenta i infrastruktura serwera — nie ma ich też w spisie |
| `docker`, `systemctl`, `mount`, `logrotate`, `ssh` | obsługa samego serwera albo sieć |
| programy wyłącznie interaktywne (`htop`, `jconsole`, `audacity`, `kdenlive`, `shotcut`) | bez trybu wsadowego; projekty Kdenlive i Shotcut renderuje `melt`, dźwięk `sox` i `python-dzwiek` |
| `flutter`, `dart` | przy każdym starcie przepisują pliki we własnym `flutter/bin/cache`; nakładka zapisywalna (`--tmp-overlay`) pada na listach ACL z obcymi kontami (`EOVERFLOW`). Potrzebna zmiana po stronie uruchamiacza albo praw katalogu — zgłoszone sesji katalogu programów |

**Sieć (decyzja właściciela z 27.09).** Piaskownica nie ma własnego wyjścia do sieci; programy
łączą się przez pośrednika HTTP(S) (`backend/nexus/agent/posrednik_sieci.py`), który działa poza
piaskownicą i wpuszcza wyłącznie adresy publiczne. Pętla serwera (baza, Qdrant, Valkey, API
Nexusa i sąsiednich projektów), sieci prywatne, adresy lokalne łącza (w tym metadane chmury)
i zarezerwowane dostają odmowę. Zostaje ryzyko wysłania plików użytkownika na zewnątrz po
wstrzyknięciu polecenia w dokumencie albo na stronie — pilnuje go instrukcja agenta, nie mechanizm.

Usługi (`postgres`, `qdrant`, `valkey-server`, `llama-server`) i programy z trybem wsadowym
(`top -b`, `lnav -n`) są dozwolone: skrypt uruchamia usługę w tle i używa jej w tym samym
wywołaniu.

### Usterki programów serwera wykryte przy przeglądzie

Dotyczyły wszystkich, nie tylko Nexusa. Przekazane sesji prowadzącej katalog programów
i naprawione w uruchamiaczach `/danaco/programy/bin` jeszcze 27.09; sprawdzone potem przez
`run_program` w piaskownicy (LilyPond: PDF i MIDI z polskim tytułem w 1 s).

| Program | Objaw | Poprawka |
|---|---|---|
| `lilypond` | każdy skład nut kończył się kodem 134 bez komunikatu | `GUILE_LOAD_PATH` i `GUILE_LOAD_COMPILED_PATH` z warstwy `aplikacje`, domyślnie `-dbackend=cairo` (krok PS → PDF przez Ghostscript zawodził) |
| `krita` | kod 134: brak wtyczki Qt `offscreen` | bez ekranu sama uruchamia się przez `xvfb-run` z `QT_QPA_PLATFORM=xcb` |
| `scribus` | kod 127: `libc` z AppImage w `LD_LIBRARY_PATH` wywracała `/bin/sh` | uruchamiacz czyści `LD_LIBRARY_PATH`, bez ekranu używa `xvfb-run` |

### Ryzyka, które zostają

* **Pamięć.** Proces roboczy ma `MemoryMax=infinity`; program uruchomiony skryptem `bash` omija
  kolejkę ciężkich modeli, więc dwa naraz mogą wypchnąć usługi z pamięci. Limit pamięci dla
  jednostki `danaco-nexus-worker` to decyzja w `/etc/systemd` — po stronie człowieka.
* **Dysk.** Katalog roboczy leży na tym samym systemie plików co baza i pliki klientów; program
  może go zapełnić w swoim limicie czasu (`MAX_ROZMIAR_WYNIKOW` ogranicza tylko to, co wraca).
  Limit miejsca albo osobny wolumen na katalog roboczy — ta sama decyzja właściciela co pamięć.
* **Co widać w piaskownicy:** `/usr`, `/etc` i cały `/danaco/programy` do odczytu — ta sama
  granica co w trybie Kod i w renderowaniu scen Manim, teraz dostępna w każdej rozmowie.
* **Licencje i zgody.** `run_program` sięga też po modele niekomercyjne i po klonowanie głosu
  oraz zamianę twarzy. Licencje pilnuje diagnostyka (`NARZEDZIA_NIEKOMERCYJNE`: zielona w trybie
  próbnym Stripe, czerwona po kluczu produkcyjnym); zgodę osoby — tylko instrukcja agenta.

### Bez narzędzia dedykowanego — dostępne przez `run_program`

Wszystko z tej tabeli agent uruchomi przez `run_program`; kolumna mówi, dlaczego program nie ma
(jeszcze) narzędzia z ustawieniami zawodowymi i co trzeba rozstrzygnąć, zanim je dostanie.

| Program | Dlaczego bez narzędzia dedykowanego |
|---|---|
| **klon głosu** (`danaco-lektor --glos`, `python-lektor-chatterbox` z próbką) | wymaga pisemnej zgody właściciela głosu (dobra osobiste, RODO), a produkt nie ma miejsca, w którym by ją odebrał i przechował |
| **`python-lektor-xtts`, `python-lektor-f5`** | wagi XTTS-v2 na licencji CPML, F5-TTS na CC-BY-NC — bez użycia komercyjnego |
| **`python-lektor-voxcpm`** (VoxCPM2, Apache-2.0) | kandydat: „głos z opisu” zamiast klonu. Dziś `voice_over` pokrywa lektora; do dołożenia jako drugi głos |
| **`python-lektor-lekkie`, `kokoro`, `piper`** | Supertonic i sherpa to szkice gorsze od Chatterboxa; Kokoro nie ma polskich głosów; głosy Piper pl_PL są dostrojone z „lessac” (nakładka serwera oznacza je jako wykluczające użycie komercyjne) — zostają w rozmowie głosowej do decyzji właściciela |
| **`python-glos-konwersja`** (Seed-VC GPL-3.0, Applio MIT) | zamiana barwy głosu i śpiewu — ta sama sprawa zgody co klon głosu |
| **awatary: `python-awatar-*`** (MuseTalk, FasterLivePortrait, LivePortrait, SadTalker, LatentSync, FaceFusion) | wizerunek prawdziwej osoby (art. 81 prawa autorskiego) i treść syntetyczna (art. 50 AI Act) wymagają zgody i widocznego oznaczenia; LivePortrait, LatentSync, FaceFusion i SadTalker wciągają modele niekomercyjne (InsightFace, Wav2Lip); LatentSync liczy 2,6 s filmu przez 27 min. Najbliżej użycia: MuseTalk (MIT) i FasterLivePortrait `--mp` (MIT) — po zaprojektowaniu zgody |
| **wideo generatywne** (`sd-cpp` z Wan 2.2, LTX-Video) | na tym procesorze godziny na kilka sekund obrazu — `run_program` utnie to limitem 60 min; wymaga kolejki zadań długich i limitu czasu na konto. `comfyui` to usługa w tle, której `run_program` nie uruchamia. LTX-Video ma licencję warunkową (próg przychodu) |
| **`audiocpp-*`** (MiniMax-Music3) | 14 s muzyki w 22 min — `generate_music` robi to samo w sekundach |
| **`acestep-ace-synth`, `python-muzyka-ace`** | silnik pod `danaco-muzyka`; poprawianie fragmentu i cover — kandydat na rozbudowę `generate_music` |
| **nuty i MIDI** (`lilypond`, `musescore`, `fluidsynth`, `sfizz_render`) | kandydat na następną rundę: nuty do PDF z zapisu tekstowego i odsłuch MIDI na instrumentach VSCO-2 i Salamander. LilyPond wykonuje kod Scheme — tylko w piaskownicy |
| **produkcja dźwięku** (`python-dzwiek`, `lv2apply`, `rubberband`, `csound`, `scsynth`, `faust`, `lmms`, `audacity`, `fpcalc`, kodery `lame`, `flac`, `oggenc`, `opusenc`) | konwersje i głośność mają `media_process` i `master_audio`; syntezatory i DAW to narzędzia dla realizatora, nie odpowiedź w rozmowie. Kandydat: analiza utworu (tempo, tonacja, głośność) z `python-dzwiek` |
| **RAW i HDR** (`darktable-cli`, `rawtherapee-cli`, `enfuse`) | kandydat: wywołanie zdjęć RAW i łączenie ekspozycji (zdjęcia nieruchomości). Dziś `enhance_photo` pracuje na JPEG/PNG |
| **edytory i skład** (`gimp`, `krita`, `scribus`, `fontforge`, `hb-view`, `gmic`, `oiiotool`, `resvg`, `transicc`, `mutool`, `pdfcpu`, `gs`, `weasyprint`, `python-druk`) | pokrywają je `imagemagick`, `design_vector`, `typeset_document` i `print_ready_pdf` (Ghostscript i pikepdf pracują w nim pod spodem) |
| **ocena obrazu** (`python-ocena`, `unisal-mapa`) | pyiqa ma licencję PolyForm-NC. UNISAL (Apache-2.0) — kandydat: mapa uwagi widza dla projektu graficznego |
| **`c2patool`** | manifest pochodzenia C2PA wymaga certyfikatu podpisu; do tego czasu oznaczenie AI idzie w treści wyniku, a lektor ma znak wodny Perth |
| **3D** (`blender`, `openscad`, `freecadcmd`, `f3d`, `gltfpack`, `gltf-transform`, `colmap`, OpenMVS, `python-3d`) | render i fotogrametria to kwadranse na procesorze i wymagają kolejki zadań długich; podgląd modelu (`f3d`) i odchudzenie glTF na stronę (`gltfpack`) — kandydaci, gdy moduł stron dostanie modele 3D |
| **montaż** (`melt`, `kdenlive`, `shotcut`, `mkvmerge`, `SvtAv1EncApp`, `ffmpeg9`, `python-wideo`, `hyperframes`, `remotion`) | `video_compose` i `media_process` składają i przerabiają film; HyperFrames (Apache-2.0) — kandydat na filmy z animowaną typografią. Remotion wymaga licencji firmowej od czterech pracowników |
| **`yt-dlp`** | pobieranie z serwisów wideo przez klienta usługi to ryzyko praw autorskich i regulaminów serwisów |
| **tokeny projektowe** (`terrazzo`, `style-dictionary`) | tryb Kod; dla rozmowy — przy module identyfikacji marki |
| **strony** (`danaco-zasoby`, `danaco-web-katalog`, `danaco-witryna-z-mapy`, `danaco-nowa-strona`, `lychee`, `vnu`, `unlighthouse`, `audyt-strony`) | moduł stron ma własne narzędzia (`site_kit_catalog`, `asset_library`, `web_audit`); `lychee` (martwe odnośniki) i `vnu` (poprawność HTML) — kandydaci do `web_audit` |
| **treści** (`tekst-sprawdz`, `vale`, `hunspell`, `easyocr`, `rapidocr`, `docling-*`) | `check_grammar` (LanguageTool) i `ocr_documents` pokrywają rozmowę; `tekst-sprawdz` (czytelność, frazesy, ślady modelu) — kandydat do rozbudowy `check_grammar` |
| **dane i system** (narzędzia PostgreSQL, powłoka, `jq`, `yq`, `spacy`, `transformers`, `hf`, `ct2-*`, `qdrant`, `valkey`, RDF i CSVW) | infrastruktura serwera albo tryb Kod |
| **`llama-cli`** | lokalny model językowy — agent ma własny silnik |
| **`claude`** | silnik agenta; nie jest i nie będzie narzędziem |

## Podpięte 20 września

ImageMagick · LibreOffice · Inkscape · FFmpeg i ffprobe · Real-ESRGAN · Tesseract ·
unpaper · rembg · Apache Tika · PyMuPDF · OpenCV · Pillow · pikepdf · reportlab ·
LanguageTool · Whisper · Piper · Qdrant · Node.js · Playwright.

Dołożone 20 września: **DDColor** (koloryzacja), **DeepFilterNet 3** (odszumianie mowy),
**Depth Anything V2** i **LaMa** (głębia, rozmycie tła, ożywienie zdjęcia, usuwanie
obiektów), **Demucs** (rozdzielenie ścieżek), **CodeFormer** (rekonstrukcja twarzy),
**Typst** i **Tectonic** (skład do druku), **pandoc**, **Docling**, **Iconify**,
**Lottie**, **gifski**, **oxipng**, **svgo**, **semgrep**, **ruff**, **shellcheck**,
**typos**, **pa11y**, **WhisperX** (mówcy w transkrypcji).

Dołożone wieczorem 20 września: **przeglądarka** (Playwright sterowany krok po kroku —
`browser_open`, `browser_click`, `browser_type`, `browser_scroll`, `browser_back`),
**Danaco Web Kit** (12 presetów branżowych, 50 motywów, 261 sekcji w 34 rodzinach, 65 typów podstron,
18 krojów nagłówkowych i kolekcja 113 szablonów otwartych — 81 z gotową witryną — z 2221 blokami — `site_kit_catalog`,
`site_from_kit`) oraz **Manim** (`animate_explainer`, animacja wyjaśniająca renderowana
w piaskownicy). **InsightFace** przestał być pozycją pominiętą: `find_faces` działa,
a warunki licencyjne i podstawa przetwarzania są opisane w rejestrze czynności (CZ-14).
**Uwaga z 21 września**: licencja modeli jest niekomercyjna, a produkt jest już
sprzedawany — sprawa czeka na rozstrzygnięcie właściciela (rejestr CZ-14).

Dołożone późnym wieczorem 20 września — kontrole projektu w `code_check`: **gitleaks**
(klucze i hasła wpisane wprost w kod; uruchamiany z `--redact`, więc sama wartość sekretu
nie wraca do rozmowy), **osv-scanner** (znane podatności bibliotek projektu wg bazy OSV)
i **jscpd** (skopiowane fragmenty kodu). Razem z semgrep, ruff, shellcheck i typos daje to
siedem kontroli pod jednym narzędziem.

Biblioteki materiałów (`/danaco/programy/grafika`, `/danaco/programy/motion-zasoby`,
`/danaco/programy/media-zasoby`) — zbudowane tego wieczoru orkiestracją agentów z weryfikatorem,
wszystko na licencjach z allowlisty (MIT, Apache-2.0, BSD, ISC, CC0, CC-BY-4.0, OFL). Agent ma do
nich `asset_library` (spis z zawężaniem) i `asset_to_site` (wstawienie pliku do szkicu strony).
Stan: grafika 27 zestawów (unDraw 1415 ilustracji, Carbon 6315 piktogramów, Twemoji 4027,
Open Peeps, Humaaans, wzory, tekstury, gradienty, makiety urządzeń), ruch 43 zestawy (tła WebGL
Vanta i tsParticles, shadery GLSL, animate.css, AOS, anime.js, kolejne zbiory Lottie), media
19 zestawów (dźwięki interfejsu Kenney CC0, podkłady muzyczne, LUT-y `.cube`, przejścia
GL Transitions, materiały PBR ambientCG, mapy oświetlenia HDRI i sceny Blendera z Poly Haven).
Razem 17 058 plików materiałów w trzech działach (po odsianiu plików budowy paczek, aplikacji przykładowych i testów, które zestawy niosą ze sobą jako repozytoria autorów).
Odrzucone i dlaczego: `odrzucone.json` w każdym dziale — m.in. Storyset (zakaz dalszej
dystrybucji), DrawKit (zakaz rozpowszechniania zbioru), OpenMoji (klauzula SA).

Biblioteka sekcji urosła tego wieczoru orkiestracją agentów ze 148 do **261 sekcji
w 34 rodzinach** (były 22). Domknięta została m.in. rodzina `forms/`: o 22:58 osiem
katalogów na dziewięć stało pustych, o 23:30 każdy ma komplet
(`Section.astro` + `schema.ts` + `example.json` + `meta.json` z polskim opisem).
Katalog bez składnika nie trafia do spisu — `site_kit_catalog` podaje tylko sekcje, które
naprawdę da się użyć.

Szablony aplikacji: w `/danaco/programy/web/kit/apps` leżą kompletne aplikacje webowe
z opisem `danaco-szablon.json` (marka, tokeny, kroje, polecenia dev/build), a **żadne
narzędzie ich nie czytało** — dla agenta nie istniały. Domykają to `app_templates` (spis)
i `app_from_template` (projekt w module Kod z kopii szablonu, bez `node_modules` i bez
historii gita autora). Sprawdzenie na szablonie `next-dashboard`: 89 plików, 633 kB, projekt
gotowy od razu. Do tego 33 aplikacje i panele leżące w kolekcji szablonów otwartych
(`charakter: [panel, aplikacja]` w `meta.json`) — razem **35 szablonów aplikacji** na React,
Vue, Next, Nuxt, Astro, Bootstrapie i Tailwindzie, każdy z licencją i adresem źródła.

Montaż filmu: biblioteki materiałów były, ale nie było czym ich złożyć — `media_process`
przerabiał **jedno gotowe nagranie**, więc na „zrób filmik promocyjny z tych zdjęć” agent nie
miał odpowiedzi. Domyka to `video_compose` (FFmpeg + Pillow): ujęcia ze zdjęć i klipów, ruch
kamery na każdym zdjęciu (zoompan), napisy rysowane do nakładki PNG, przenikanie między
ujęciami (xfade) i podkład z biblioteki `media-zasoby/muzyka` zapętlany na długość filmu.
Kadr 16:9, 9:16, 1:1 i 4:5. Pomiar: trzy ujęcia po 1,5 s w 1080 × 1920 z podkładem — 1,6 s.
W interfejsie: Studio → zakładka „Montaż”.

Biblioteka animacji Lottie: serwer miał sam odtwarzacz i **zero gotowych animacji**. Wgrane
**451 animacji** z `airbnb/lottie-android` (Apache-2.0) do `/danaco/programy/web/lottie/animacje/`
wraz z wykazem `indeks.json`; agent ma do nich `lottie_library` (spis z zawężaniem po nazwie),
a `render_lottie` przyjmuje teraz pozycję biblioteki zamiast pliku od użytkownika. Render animacji
240 px do GIF-a: 2,5 s. Zastrzeżenie licencyjne: Apache-2.0 obejmuje repozytorium; pojedyncze
animacje pochodzą od autorów społeczności, więc przy użyciu komercyjnym warto sprawdzić autora.

Naprawione tego samego wieczoru: **presety Web Kitu w ogóle nie dawały się zbudować** —
dziewięć na dwanaście kończyło budowę błędem „nieznany typ podstrony”, bo mapy stron
nazywają część podstron po swojemu (`menu`, `product-index`, `courses-index`, `article`,
`changelog-entry`), a rdzeń zna 35 typów i krótką listę nazw zastępczych. Rdzeń leży
w `/danaco/programy` (tylko do odczytu), więc `site_from_kit` uzupełnia mapę w wygenerowanym
projekcie tuż przed budową. Po zmianie budują się wszystkie dwanaście: od 45 (personal-brand)
do 235 podstron (legal-portal), każdy w 2–4 s.

Sprawdzone na prawdziwych plikach, nie tylko w testach: koloryzacja małego zdjęcia —
5 s (wczytanie modelu 4,4 s, praca 0,6 s); ożywienie zdjęcia — film 1440×1080, 90 klatek,
3 s materiału powstaje w 11 s (głębia 4,8 s, warstwy 3,1 s, render 3,3 s).

## Gotowe w kodzie, czeka na administratora

| Funkcja | Czego brakuje |
|---|---|
| Podział transkrypcji na mówców (`transcribe_speakers`, `mowcy = prawda`) | modelu `pyannote` w `/danaco/programy/modele/audio/pyannote` (znacznik `GOTOWE` nie istnieje). Narzędzie mówi to wprost i proponuje transkrypcję bez rozdzielania głosów, więc nie jest to usterka — ale funkcja jest niedostępna, dopóki model nie zostanie pobrany jednorazowo przez administratora |

## Co zostało świadomie pominięte

| Program | Dlaczego nie |
|---|---|
| **GIMP** (Script-Fu) | pokrywa się z `imagemagick`. Zastrzeżenie o wykonywaniu kodu od modelu straciło moc — piaskownica (`agent/piaskownica.py`) robi to bezpiecznie i tak właśnie działa `animate_explainer` — ale sam powód „to samo, co mamy” zostaje |
| **Blender** | render Cycles zajmuje serwer na kwadranse; wymaga kolejki zadań długich i limitów, których produkt jeszcze nie ma |
| **surowy FFmpeg** | konwersje, przycinanie i kompresję ma `media_process`; FFmpeg jest pod spodem |
| **`k6`, `autocannon`, `hyperfine`, `git-lfs`, `gh`** | narzędzia wytwórcze zespołu, nie funkcje dla użytkownika produktu |
| **`depcruise`, `madge`, `knip`, `scc`, `tokei`** | analiza granic modułów i statystyki repozytorium: przydatne przy pracy nad tym projektem, ale dla właściciela konta w module Kod to wykresy, nie odpowiedzi. Do rozważenia, gdy moduł Kod dostanie widok architektury |
| **`lnav`** | czytnik dzienników serwera — dziennik instalacji jest nasz, nie użytkownika |
| **32 szablony kolekcji bez gotowej witryny** | mają wyłącznie źródło. Dosiew magazynu pnpm i budowa (20 września, wieczorem) przeszły dla ośmiu projektów Next.js, ale dały artefakty serwerowe bez arkuszy stylów — usunięte. Reszta wymaga bazy danych, kluczy API albo sieci w trakcie renderu. `site_kit_catalog` oznacza je `gotowa_witryna: false`, a `site_from_template` odmawia z wyjaśnieniem |

## Kolejność dalszej pracy

1. **Nuty i MIDI** — `lilypond` i `musescore` (nuty do PDF), `fluidsynth` i `sfizz_render`
   (odsłuch na instrumentach VSCO-2, Salamander, Virtuosity Drums). LilyPond w piaskownicy.
2. **RAW i HDR** — `darktable-cli` i `enfuse` pod zdjęcia nieruchomości i produktów.
3. **Kontrole stron** — `lychee` i `vnu` jako dodatkowe kontrole `web_audit`.
4. **Drugi głos lektora** — VoxCPM2 (Apache-2.0): głos z opisu zamiast klonu cudzego głosu.
5. **Awatary za zgodą** — MuseTalk i FasterLivePortrait `--mp` (MIT), gdy produkt dostanie
   odbiór i przechowanie zgody na wizerunek oraz widoczne oznaczenie treści syntetycznej.
6. **Blender** — dopiero gdy będzie kolejka zadań długich i limit czasu renderu na konto.
7. **zoekt** — szybkie wyszukiwanie w dużym repozytorium dla modułu Kod, gdy projekty urosną.
8. **Szablony Typst** — `typeset_document` ma sześć układów (raport, oferta, CV, broszura,
   plakat, umowa). Do rozważenia kolejne pod konkretne zastosowania: faktura i katalog
   produktów. Obie potrzebują jednak danych, których dziś narzędzie nie przyjmuje (pozycje
   z ceną i stawką podatku, zdjęcia produktów), więc to nie jest sam szablon.
