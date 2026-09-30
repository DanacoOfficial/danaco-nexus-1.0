---
name: biblioteki-zasobow
description: Mapa wszystkich bibliotek zasobów serwera Danaco do stron, platform i aplikacji — kroje pisma (Google Fonts w całości, Fontshare, Velvetyne, Fontsource, polskie kroje GUST, indeks z polskimi znakami), ikony (Iconify, 3D, emoji), logotypy marek (12,9 tys. marek lokalnie, 147 tys. przez Wikidata/Commons, logo.dev, Brandfetch), zdjęcia stockowe (25 000 zdjęć Unsplash offline + Openverse, Pexels, Pixabay), grafika, szablony, bloki UI, biblioteki npm, 3D, dźwięk i ruch — oraz jak w nich szukać, jakie mają licencje i gotowe przepisy. Sięgaj po ten skill zawsze, gdy przy budowie strony lub aplikacji trzeba dobrać krój z pełnym „ąćęłńóśźż", wstawić logo partnera lub integracji, znaleźć zdjęcie hero, ilustrację pustego stanu, ikonę albo sprawdzić, czy dany gotowiec jest już na serwerze, zanim pobierzesz coś z internetu; także gdy pada „jaki font”, „logo firmy X”, „zdjęcie do strony”, „czy mogę tego użyć komercyjnie”, „zrób woff2”, a także przy zasobach tylko niekomercyjnych (NC, bez licencji, CC BY-SA) i sprawdzaniu projektu przed komercjalizacją.
---

# biblioteki-zasobow — mapa bibliotek zasobów serwera, wyszukiwanie, licencje, przepisy

## 1. Do czego służy i kiedy sięgać

Serwer Danaco ma lokalne biblioteki gotowych materiałów do stron WWW, platform internetowych
i aplikacji. Zanim pobierzesz cokolwiek z internetu albo zaczniesz rysować od zera, sprawdź tutaj.
Wszystko leży w `/danaco/programy/zasoby` (tylko do odczytu dla kont; zapis robi właściciel serwera).

Sięgaj po ten skill, gdy:

- dobierasz krój pisma do strony lub aplikacji — zwłaszcza z kompletem polskich znaków,
- potrzebujesz logotypu marki (integracja, partner, metoda płatności, technologia, „zaufali nam”),
- szukasz zdjęcia do sekcji hero, tła, karty wpisu blogowego, strony „o nas”,
- szukasz ilustracji, ikony, awatara, wzoru tła, mockupu urządzenia, szablonu strony, bloku UI,
- musisz ocenić, czy materiał wolno użyć komercyjnie i czy trzeba podać autora,
- przygotowujesz webfont (WOFF2, podzbiór znaków, `@font-face`).

Zakres „do stron i aplikacji” (ilustracje, wzory i tła, awatary, flagi, mapy SVG, bloki UI, szablony
e-mail, mockupy urządzeń) jest opisany szczegółowo w osobnym skillu **`zasoby-stron-www`** — tutaj
jest tylko skrót i odsyłacz (sekcja 2.7).

Zasada nadrzędna: **najpierw lokalnie, potem online**. Lokalne zasoby mają sprawdzoną licencję
zapisaną w manifeście, działają bez kluczy API i bez sieci, a wyniki są powtarzalne.

## 2. Mapa bibliotek

### 2.1. Kroje pisma — `zasoby/kroje` i `zasoby/web/kroje`

| Biblioteka | Ścieżka | Zawartość | Licencja |
|---|---|---|---|
| Google Fonts (pełne repozytorium) | `web/kroje/google/{ofl,apache,ufl}/<rodzina>` | 2006 rodzin OFL + 52 Apache + UFL (Ubuntu); pliki TTF (zmienne i statyczne) + `METADATA.pb` z kategorią, projektantem, osiami, podzbiorami | OFL-1.1, Apache-2.0, UFL-1.0 |
| Fontshare (Indian Type Foundry) | `kroje/fontshare`, `web/kroje/fontshare` | 65 pozycji: Satoshi, Clash Display, General Sans, Switzer, Cabinet Grotesk, Gambarino… | ITF Free Font License (komercyjnie bezpłatnie) — patrz `kroje/manifest.json` |
| Velvetyne | `kroje/velvetyne` | 41 krojów eksperymentalnych i display | OFL-1.1 |
| Collletttivo | `kroje/collletttivo` | 16 krojów (Absans, Mattone, Ronzino…) | OFL-1.1 |
| Tunera, usemodify, League | `kroje/{tunera,usemodify,league}` | kroje display i tekstowe | OFL-1.1 (per pozycja w manifeście) |
| inne (mono) | `kroje/inne` | 0xProto, Commit Mono, Departure Mono, Maple Mono, Monaspace | OFL-1.1 |
| **Fontsource — spoza Google** (nowe) | `kroje/fontsource/<id>` | 101 rodzin: Iosevka (5 odmian), Adwaita Sans/Mono, Aileron, Bagnard Sans, Clear Sans, Cooper Hewitt, DejaVu, FiraGO, iA Writer, Metropolis, Pretendard, LXGW WenKai, DSEG… Pliki `static/*.{ttf,woff2}` + gotowy `<id>.css` z `@font-face` | per rodzina: OFL-1.1 (116 z 120), Apache-2.0, MIT, CC0, Unlicense |
| **Polskie kroje GUST e-foundry** (nowe) | `kroje/polskie-gust/{antt,poltawski,iwona,kurier,tex-gyre}` | Antykwa Toruńska, Antykwa Półtawskiego, Iwona, Kurier, TeX Gyre (Heros ≈ Helvetica, Termes ≈ Times, Pagella ≈ Palatino, Bonum, Schola, Adventor, Chorus, Cursor) — OTF, pełne ąćęłńóśźż | GUST Font License (LPPL 1.3c), Antykwa Toruńska: GUST Font Nosource License — użycie komercyjne dozwolone |
| **Victor Mono, Intel One Mono, Uncut Sans** (nowe) | `kroje/inne/{victor-mono,intel-one-mono,uncut-sans}` | OTF + WOFF2 | OFL-1.1 |
| systemowe | `kroje/systemowe/{opentype,truetype,…}` | 242 pliki krojów zainstalowanych w systemie (Cascadia Code, Hack, Inter, DejaVu…) | wg pakietu dystrybucji |
| lista Fontsource | `kroje/fontsource/fontsource-meta.json` | metadane wszystkich 2100 rodzin Fontsource (1980 z Google Fonts + 120 innych) | — |
| **Indeks wyszukiwalny** (nowe) | `kroje/indeks.tsv`, `kroje/indeks-rodzin.tsv` | 5928 plików / 2448 rodzin; kolumny: rodzina, styl, waga, kategoria, polskie_znaki, zmienny, licencja, źródło, format, ścieżka | — |

Kategorie w indeksie: `sans`, `serif`, `display`, `mono`, `handwriting`, `nieokreslona`.
`polskie_znaki = tak` oznacza, że cmap pliku zawiera wszystkie 18 znaków: ą ć ę ł ń ó ś ź ż Ą Ć Ę Ł Ń Ó Ś Ź Ż
(sprawdzone fontTools). Na poziomie rodziny: `tak`, gdy komplet ma co najmniej jeden plik rodziny.
Stan 2026-09-29: 1749 z 2448 rodzin ma komplet polskich znaków.

Fontconfig widzi `zasoby/kroje` rekurencyjnie — kroje desktopowe są od razu dostępne w LibreOffice,
Inkscape, Blenderze, Typst, Chromium (PDF).

### 2.2. Ikony — `zasoby/web/ikony`

| Biblioteka | Ścieżka | Zawartość |
|---|---|---|
| Iconify (wszystkie zestawy) | `web/ikony/iconify/node_modules/@iconify/json/json/*.json` | 238 zestawów, 378 032 ikon (Lucide, Tabler, Phosphor, Material Symbols, MDI, Heroicons, Remix…); indeks nazw `web/ikony/indeks-nazw.tsv` |
| emoji 3D i animowane | `fluent-emoji-3d`, `fluent-emoji-animated`, `noto-emoji-3d`, `noto-emoji-animated`, `tossface` | emoji do stron i social mediów |
| ikony 3D | `3dicons`, `liquid-glass-icons8`, `isopacks` | ikony 3D i izometryczne |
| ikony animowane | `lucide-animated`, `itshover`, `animateicons`, `useanimations` | React/Lottie |
| płatności | `platnosci-*`, `karty-platnicze-aaronfagan` | logotypy kart i metod płatności |
| chmura i Microsoft | `aws-architecture-icons`, `azure-architecture-icons`, `microsoft-365-icons`, `power-platform-icons`, `dynamics-365-icons`, `entra-icons`, `fabric-icons` | oficjalne ikony architektury (warunki wydawcy) |
| Flaticon UIcons | `flaticon-uicons` | ikony UI (licencja Flaticon — sprawdź manifest) |
| svgl | `web/ikony/svgl` | 1106 plików SVG logotypów marek i technologii (jasne/ciemne/wordmark) |

Polecenie: `danaco-ikona szukaj <fraza po angielsku> [--zestaw lucide]`,
`danaco-ikona svg lucide:house --rozmiar 24 --kolor '#111' --wyjscie dom.svg`,
`danaco-ikona zestawy --kategoria logos` (licencja każdego zestawu). Skill: `danaco-ikona`.

### 2.3. Logotypy marek — `zasoby/logotypy` (nowe)

| Plik | Zawartość |
|---|---|
| `logotypy/indeks.tsv` | 56 849 wpisów (35 344 komercyjnych: **12 896 unikatowych marek** z 17 zestawów Iconify (simple-icons 3461, logos/gilbarbara 1935, thesvg + thesvg-color, selfhst 7203, streamline-logos, cib, fa7-brands, bxl, nonicons, token, token-branded, cryptocurrency, devicon, devicon-plain, skill-icons) oraz svgl; od 29.09.2026 także cbi, arcticons, brandico, entypo-social i VectorLogoZone – patrz sekcja 8); kolumny: marka, klucz, plik, źródło, licencja, wariant, kolor_hex, wytyczne, komercyjnie (`tak`/`SA`/`nie`) |
| `logotypy/indeks-wikidata.tsv` | elementy Wikidata z logo (właściwość P154, 147 262 elementy — firmy, instytucje, kluby, produkty): marka (nazwa PL lub EN), QID, adres pliku w Wikimedia Commons, strona WWW, domena — **plik online, licencja per plik** |
| `logotypy/simple-icons/data/simple-icons.json` | nazwa własna, kolor marki (hex), źródło, wytyczne marki, licencja per marka |

Pliki SVG nie są kopiowane: `plik` w indeksie to `iconify:<zestaw>:<nazwa>` (eksport przez
`logo-marki --svg`) albo ścieżka pliku SVG (svgl, VectorLogoZone). Zbiory `cbi` (CC BY-NC-SA) i VectorLogoZone
(bez licencji) mają `komercyjnie=nie` i znacznik [NIEKOMERCYJNE], `arcticons`, `brandico`, `entypo-social` (CC BY-SA) –
`komercyjnie=SA` i znacznik [SA]; wyniki komercyjne są zawsze wyżej (sekcja 8).

Polecenie **`logo-marki`** — sekcja 3.2.

### 2.4. Zdjęcia stockowe — `zasoby/zdjecia` (nowe) i polecenia online

| Źródło | Gdzie | Jak |
|---|---|---|
| Unsplash Lite Dataset 1.4.0 | `zdjecia/unsplash-lite/indeks.tsv` (25 000 zdjęć), `podglad/` (miniatury w=640, tylko wewnętrznie), `1920/` (kopie 1920 px, tylko wewnętrznie), `dane/` (pliki zbioru) | `zdjecia-szukaj <słowa>` offline; `--pobierz <id>` wydaje plik na stronę z `.licencja.txt` (1920 px jpg z kopii `1920/` bez sieci, inne rozmiary z Unsplash) |
| Openverse, Wikimedia Commons, Pexels, Unsplash (API) | online | `szukaj-zdjec` (klucze `PEXELS_API_KEY`, `UNSPLASH_ACCESS_KEY`) albo `zdjecia-szukaj --online` |
| Pixabay | online | `pixabay szukaj "…"` (klucz `PIXABAY_API_KEY`) |
| Openverse obrazy/audio, NASA, Jamendo | online | `stock-szukaj openverse-obrazy "forest" --komercyjne`, `stock-szukaj nasa "apollo"` |

Indeks Unsplash ma kolumny: photo_id, orientacja (pozioma/pionowa/kwadratowa), szerokość, wysokość,
opis, opis_ai, słowa kluczowe (do 25, po angielsku, wg pewności), kolory (nazwa#hex), fotograf,
login, miejsce, kraj, strona zdjęcia, URL obrazu, blur_hash, ścieżka miniatury, licencja.
Zbiór jest mocno „przyrodniczy” (krajobrazy, góry, morze, miasto, architektura, zwierzęta, jedzenie);
zdjęć biurowych i ludzi przy pracy jest mało — wtedy `--online`.

### 2.5. Grafika — `zasoby/grafika`

`grafika/manifest.json` (41 pozycji): **ilustracje** — unDraw (1415 SVG), Open Peeps, Humaaans,
CSS Peeps, Open Doodles, Mega Doodles, Flowbite Illustrations, illlustrations, Łukasz Adam,
GitLab Illustrations, Carbon Pictograms, Transhumans, Icons8 3D kit, Bioicons, Twemoji;
**awatary** — DiceBear (style CC0/CC BY), Boring Avatars, Big Heads, Notion Avatar;
**kształty** — Coolshapes; **wzory i tła** — Hero Patterns, Pattern Monster, css-pattern,
pattern-css, tła animowane (Vanta, tsParticles, Granim); **gradienty i palety** — Open Color,
Tailwind Colors, uiGradients, Hypercolor, Nice Color Palettes; **tekstury** — ambientCG,
Poly Haven, szum SVG; **mockupy** — html5-device-mockups, devices.css (Picturepan, Marvel),
Pommeplate, UI Logos (logotypy-atrapy do makiet, CC BY 4.0). Uwagi licencyjne: unDraw — patrz
`ilustracje/undraw/UWAGA-LICENCJA.txt`; Humaaans i Twemoji CC BY 4.0 (podaj autora).

### 2.6. Web — szablony, bloki, kit, biblioteki npm

| Biblioteka | Ścieżka | Zawartość |
|---|---|---|
| szablony stron | `web/kolekcja/szablony` | ok. 1030 katalogów szablonów (Astro, Next.js, landing page, admin, portfolio) + `INDEKS.md` |
| bloki UI | `web/kolekcja/bloki` | 54 biblioteki bloków i komponentów: shadcn/ui (v4, expansions), Flowbite, daisyUI, Preline, HyperUI, Meraki UI, Tailblocks, TailGrids, Tremor, Magic UI, Aceternity, Origin UI, Kibo UI, Park UI, Skeleton, Nuxt UI, shadcn-vue, shadcn-svelte… |
| kit Danaco | `web/kit` | rdzeń, sekcje, motywy, presety (kontrakt w `KONTRAKT.md`) |
| Lottie | `web/lottie/animacje` + `indeks.json` | animacje Lottie |
| biblioteki npm | `web-biblioteki/` + magazyn `pnpm/store/v11` | ponad 1000 pakietów (frameworki, UI, animacje, wykresy, mapy, formularze, edytory, react-email, mjml, simple-icons, @dicebear, @fontsource-variable/*…); instalacja `pnpm install --prefer-offline` |

Polecenie przeglądu: `danaco-web-katalog`. Skille: `danaco-web-katalog`, `biblioteki-dodatki-web`,
`biblioteki-npm-do-osadzenia`.

### 2.7. Zasoby „do stron i aplikacji” — skill `zasoby-stron-www`

Ilustracje, wzory i tła, awatary, flagi, mapy SVG (m.in. Polska — województwa), bloki UI, szablony
e-mail (MJML, react-email), mockupy urządzeń z pakietu z 29.09.2026 leżą w
`zasoby/web/{ilustracje,wzory,awatary,flagi,mapy,bloki-ui,szablony-email,mockupy-urzadzen}`
i są opisane w skillu **`zasoby-stron-www`** (rejestr `katalog/rejestr/zasoby-web.json`).
Czytaj go przy każdej pracy nad warstwą wizualną strony.

### 2.8. Pozostałe biblioteki

| Biblioteka | Ścieżka | Zawartość |
|---|---|---|
| 3D | `zasoby/3d` | Kenney (2D, UI, 3D, kursory, flagi, ikony gier), glTF Sample Assets, Poly Haven, ambientCG, Blender Studio |
| media | `zasoby/media` | dźwięki UI (Kenney), muzyka (Kevin MacLeod — CC BY), pogłosy, MIDI, przejścia wideo (gl-transitions), HDRI |
| motion | `zasoby/motion` | Lottie, tła WebGL (Vanta, three, OGL, PixiJS, tsParticles), shadery GLSL, krzywe i efekty |
| stock-api | `zasoby/stock-api` | `stock-szukaj`, `ia` (Internet Archive) |
| wzorce | `zasoby/wzorce` | wzorcowe konfiguracje (lefthook.yml) |

## 3. Jak szukać

### 3.1. Kroje — `kroje-szukaj` i indeks TSV

```bash
kroje-szukaj --kategoria serif --pl                 # szeryfowe z kompletem ąćęłńóśźż
kroje-szukaj --kategoria sans --pl --zmienny -n 60  # zmienne bezszeryfowe
kroje-szukaj --kategoria mono --pl                  # do kodu
kroje-szukaj --zrodlo GUST                          # polskie kroje GUST
kroje-szukaj --zrodlo Fontsource --pl               # kroje spoza Google z Fontsource
kroje-szukaj "Space Grotesk" --pliki                # każdy plik rodziny ze ścieżką
kroje-szukaj inter --json                           # dla skryptów
```

Bez polecenia (awk po TSV):

```bash
I=/danaco/programy/zasoby/kroje/indeks-rodzin.tsv
awk -F'\t' '$2=="handwriting" && $3=="tak"' $I | cut -f1,7,9 | head -50
awk -F'\t' '$1 ~ /Grotesk/ && $3=="tak" && $4=="tak"' $I
```

Szczegóły rodziny Google Fonts: `web/kroje/google/ofl/<rodzina>/METADATA.pb` (projektant, osie,
podzbiory, data dodania), `DESCRIPTION.en_us.html`. Rozpoznanie kroju ze zrzutu:
`rozpoznaj-kroj`; wolny zamiennik kroju komercyjnego: `kroj-zastepczy`.

### 3.2. Logotypy — `logo-marki`

```bash
logo-marki allegro                                  # lokalny indeks + Wikidata
logo-marki "google cloud" --limit 10
logo-marki stripe --zrodlo simple-icons             # tylko jeden zestaw
logo-marki --svg iconify:simple-icons:allegro -o public/logos/allegro.svg
logo-marki --svg iconify:simple-icons:allegro --kolor '#FF5A00' -o allegro.svg
logo-marki --svg /danaco/programy/zasoby/web/ikony/svgl/vercel_dark.svg -o vercel.svg
logo-marki orlen --online                           # + Wikimedia Commons API (licencja pliku)
logo-marki --domena inpost.pl                       # logo.dev / Brandfetch po domenie
logo-marki --pobierz <URL z Commons> -o orlen.svg --licencja "Public domain (PD-textlogo)"
```

Kolejność trafień lokalnych: Simple Icons (ma oficjalny kolor i odsyłacz do wytycznych), gilbarbara
(`logos:` — kolorowe, często z wariantem `-icon` i wordmarkiem), svgl (jasne/ciemne), theSVG (kolor),
Devicon, selfh.st, Skill Icons, pozostałe. Każdy eksport zapisuje obok `.licencja.txt`.

Tryb online:

- **Wikimedia Commons** — bez klucza; wynik ma licencję pliku (`LicenseShortName`) i uwagi
  (`trademarked`). Logo tekstowe są zwykle „Public domain (PD-textlogo)” — prawo autorskie nie
  chroni, ale znak towarowy nadal obowiązuje. Plików CC BY-SA używaj tylko, gdy akceptujesz
  warunek „na tych samych zasadach” (w praktyce: omijaj w materiałach klienta).
- **logo.dev** — `LOGO_DEV_TOKEN=pk_…` (obrazy `img.logo.dev/<domena>`), `LOGO_DEV_SECRET=sk_…`
  (wyszukiwarka nazw). Klucz: darmowe konto na logo.dev. Plan darmowy wymaga podpisu
  „Logos provided by Logo.dev”.
- **Brandfetch** — `BRANDFETCH_KLUCZ` (Brand API: wszystkie warianty logo, kolory, fonty marki),
  `BRANDFETCH_CLIENT_ID` (Search API i Logo CDN). Klucz: developers.brandfetch.com.
- Bez klucza polecenie wypisuje, gdzie go uzyskać, i działa dalej na pozostałych źródłach.

Skala: lokalnie 12,9 tys. marek (wektor gotowy offline); przez Wikidata/Commons ok. 147 tys.
elementów z logo; logo.dev i Brandfetch — kilkadziesiąt milionów domen (online, z kluczem).
Nie istnieje legalny, wolny zbiór „setek tysięcy” logotypów do pobrania hurtowo — duża skala
jest tylko online.

### 3.3. Zdjęcia — `zdjecia-szukaj`

```bash
zdjecia-szukaj góry jezioro --orientacja pozioma --min-szer 4000 -n 10
zdjecia-szukaj kawa --kolor brown
zdjecia-szukaj "city night" --podglad              # ścieżki lokalnych miniatur do obejrzenia
zdjecia-szukaj biuro zespół --online               # + szukaj-zdjec i pixabay
zdjecia-szukaj --pobierz ZNkvxIPPVeE --szer 1920 -o public/img
zdjecia-szukaj --pobierz ZNkvxIPPVeE --szer 1280 --format avif -o public/img
```

Słowa polskie są tłumaczone (słownik ok. 150 słów: las, góry, biuro, kawa, ludzie, miasto,
zachód, zima, jedzenie…); pozostałe słowa podawaj po angielsku. Domyślnie wszystkie słowa muszą
pasować; gdy trafień jest mniej niż 5, polecenie samo przechodzi na dopasowanie „którekolwiek”.
Miniatury `podglad/*.jpg` obejrzysz narzędziem Read (obraz) albo `--podglad`.

### 3.4. Wszystko naraz

`danaco-zasoby szukaj <fraza>` przeszukuje manifesty wielu działów naraz (skill `danaco-zasoby`).
Bez trafień polecenie wypisuje „Brak wynikow.” i kończy się kodem 0; gdy potrzebujesz jednego działu, użyj poleceń z tej sekcji.

## 4. Licencje — co wolno

| Licencja | Komercyjnie | Atrybucja | Uwagi |
|---|---|---|---|
| OFL-1.1 (kroje) | tak, także osadzanie w stronach, aplikacjach, PDF | nie | nie wolno sprzedawać samych plików; zmieniona wersja pod inną nazwą (Reserved Font Name) |
| Apache-2.0 | tak | zachowaj plik LICENSE przy dystrybucji plików | |
| UFL-1.0 (Ubuntu) | tak | nie | zmiany pod inną nazwą |
| GUST Font License / LPPL 1.3c | tak | nie | zmienione pliki pod inną nazwą; GUST Font Nosource: to samo bez obowiązku źródeł |
| ITF Free Font License (Fontshare) | tak | nie | nie odsprzedawać plików |
| CC0-1.0 | tak | nie | |
| MIT | tak | zachowaj informację o licencji przy dystrybucji kodu/plików | |
| CC BY 4.0 | tak | **tak** — autor, tytuł, licencja, link | Humaaans, Twemoji, Streamline Logos, selfh.st, Font Awesome Brands, UI Logos |
| CC BY-SA | tak, ale utwór zależny na tej samej licencji | tak | w materiałach klienta omijaj |
| NC / ND / bez licencji | **nie** / bez zmian | — | tylko prace niekomercyjne i wewnętrzne: `zasoby/tylko-niekomercyjnie`, znacznik [NIEKOMERCYJNE] (sekcja 8) |
| Unsplash License | tak, bez opłat | nie (mile widziana) | nie sprzedawać niezmienionych kopii, nie budować konkurencyjnego serwisu |
| Unsplash Dataset Terms | przechowywanie i użytek wewnętrzny | — | nie publikować zbioru, miniatur `podglad/` ani katalogu `1920/`; plik na stronę przez `--pobierz` |
| Pexels License | tak | nie | nie sprzedawać niezmienionych kopii; osoby na zdjęciach — bez sugerowania poparcia |
| Pixabay Content License | tak | nie | nie sprzedawać bez zmian, nie jako znak towarowy |
| Wikimedia Commons | per plik | zależnie od licencji | sprawdzaj każdy plik (`logo-marki --online`, `szukaj-zdjec`) |

**Znaki towarowe.** Logo marki to znak towarowy, niezależnie od licencji rysunku. Wolno go użyć
do wskazania marki (integracja, partner, metoda płatności, „dostępne w”), zgodnie z wytycznymi
marki (kolor, pole ochronne, minimalny rozmiar, bez przekształceń). Nie wolno: używać jako wzoru
lub części własnego logo, sugerować poparcia lub partnerstwa, którego nie ma, zmieniać kolorów
tak, by wprowadzały w błąd. Sekcję „zaufali nam” buduj wyłącznie z marek, które klient
rzeczywiście obsługuje i na to się zgodziły.

**Ludzie na zdjęciach.** Wolne licencje stockowe nie dają zgody modela. W reklamie, zdrowiu,
polityce i tematach wrażliwych unikaj rozpoznawalnych osób albo używaj zdjęć z sesji klienta.

## 5. Przepisy

### 5.1. Dobór kroju z polskimi znakami

1. Ustal rolę: tekst ciągły (sans lub serif o dużej wysokości x), nagłówki (display, grotesk),
   interfejs (sans z cyframi tabelarycznymi), kod (mono).
2. Znajdź kandydatów z kompletem znaków:
   `kroje-szukaj --kategoria sans --pl --zmienny -n 80`.
3. Sprawdź wagi (kolumna `wagi`) — do tekstu potrzebujesz co najmniej 400 i 700 z kursywą.
4. Obejrzyj polskie znaki w realnym tekście (np. „Zażółć gęślą jaźń. ŻÓŁW, ĄĘ, łódź, źdźbło”):
   ogonki w ą/ę muszą być wyraźne, a kreska w ł nie może zlewać się z sąsiednimi literami.
   Szybki podgląd PNG: `fonttools` + Pillow albo strona testowa w Chromium.
5. Zestawienia sprawdzone: Inter + Source Serif 4; IBM Plex Sans + IBM Plex Serif + IBM Plex Mono;
   Manrope + Literata; Space Grotesk (nagłówki) + Inter; Fraunces + Instrument Sans; Geist + Geist Mono;
   do stron w stylu klasycznym: Antykwa Półtawskiego lub Antykwa Toruńska (nagłówki) + Iwona;
   dokumenty biurowe: TeX Gyre Heros/Termes jako wolne zamienniki Helvetica/Times.
6. Zapisz wybór z licencją (kolumna `licencja`) w dokumentacji projektu.

Uwaga: krój z `polskie_znaki = nie` może mieć ą/ę złożone przez mechanizm `mark` z GPOS, ale
przeglądarka tego nie gwarantuje — traktuj go jako niepełny.

### 5.2. WOFF2 z podzbiorem polskim przez pyftsubset

`/danaco/programy/bin/pyftsubset` (od 29.09.2026 środowisko `kod/narzedzia/fonttools`, fontTools 4.66
z `brotli`) zapisuje WOFF2 wprost — bez `uvx` i bez sieci:

```bash
F=/danaco/programy/zasoby/web/kroje/google/ofl/inter/'Inter[opsz,wght].ttf'
pyftsubset "$F" \
  --unicodes="U+0000-00FF,U+0104-0107,U+0118-0119,U+0141-0144,U+015A-015B,U+0179-017C,U+2010-2027,U+2030-203A,U+20AC,U+2122" \
  --layout-features='*' --flavor=woff2 --output-file=public/fonts/inter-pl.woff2
```

Zakres: Basic Latin + Latin-1 (w tym ó/Ó), polskie litery z Latin Extended-A, typografia
(półpauza, pauza, cudzysłowy „”, wielokropek), euro, ™. Zmienny Inter po podzbiorze ma ok. 95 KB.
Dla kroju statycznego zrób osobne pliki na wagę/styl. Osie zmienne możesz zawęzić:
`fonttools varLib.instancer "$F" wght=400:700 opsz=drop -o inter-400-700.ttf` przed podzbiorem.

CSS:

```css
@font-face {
  font-family: "Inter";
  src: url("/fonts/inter-pl.woff2") format("woff2");
  font-weight: 100 900;
  font-style: normal;
  font-display: swap;
  unicode-range: U+0000-00FF, U+0104-0107, U+0118-0119, U+0141-0144, U+015A-015B, U+0179-017C, U+2010-2027, U+2030-203A, U+20AC, U+2122;
}
```

Preload tylko kroju tekstu głównego: `<link rel="preload" href="/fonts/inter-pl.woff2" as="font" type="font/woff2" crossorigin>`.
Kroje Fontsource mają gotowe `kroje/fontsource/<id>/<id>.css` — skopiuj katalog `static/` i CSS
do projektu. W projektach npm możesz też użyć `@fontsource-variable/<rodzina>` z magazynu pnpm.

### 5.3. Logo partnerów i integracji na stronie

1. `logo-marki <marka>` dla każdej marki; wybierz wariant mono (Simple Icons, theSVG) do paska
   „integracje”, kolorowy (gilbarbara `logos:`, svgl) do kart integracji.
2. Eksport: `logo-marki --svg iconify:simple-icons:<slug> -o public/logos/<slug>.svg`.
   Plik `.licencja.txt` zostaw w repozytorium (nie w katalogu publicznym, jeśli nie chcesz go serwować).
3. Brak lokalnie → `logo-marki <marka> --online`; z Commons bierz SVG z licencją „Public domain”
   albo CC0/CC BY; zanotuj licencję w `--licencja`. Z kluczem: `logo-marki --domena <domena>`.
4. HTML: `<img src="/logos/allegro.svg" alt="Allegro" width="120" height="32" loading="lazy">` —
   `alt` to nazwa marki, stałe wymiary (bez CLS). Pasek jednolity: CSS
   `filter: grayscale(1); opacity: .7` i pełny kolor na `:hover` — tylko gdy wytyczne marki
   dopuszczają wersję monochromatyczną (Simple Icons podaje link do wytycznych w kolumnie `wytyczne`).
5. Wyrównaj optycznie: różne proporcje logo → ustal wspólną wysokość (np. 28–32 px) i
   maksymalną szerokość, a nie jednakowe pudełka.
6. Nie modyfikuj kształtu, nie łącz z własnym znakiem, nie używaj logo w nazwie produktu klienta.

### 5.4. Zdjęcie hero z Unsplash

1. Szukaj: `zdjecia-szukaj <temat> --orientacja pozioma --min-szer 3000 -n 30 --podglad`,
   obejrzyj 3–5 miniatur (Read na ścieżce `podglad/<id>.jpg`).
2. Sprawdź kompozycję: miejsce na tekst (jednolite niebo, rozmyte tło), kolory zgodne z marką
   (kolumna `kolory`), brak znaków towarowych i rozpoznawalnych twarzy w reklamie.
3. Pobierz rozmiary: `--szer 2560`, `--szer 1920`, `--szer 1280`, `--szer 768` (formaty `avif`,
   `webp`, `jpg`) do `public/img`.
4. HTML z `srcset`/`sizes`, `fetchpriority="high"` dla LCP, bez `loading="lazy"` na hero:

```html
<picture>
  <source type="image/avif" srcset="/img/unsplash-ID-1280.avif 1280w, /img/unsplash-ID-1920.avif 1920w, /img/unsplash-ID-2560.avif 2560w" sizes="100vw">
  <img src="/img/unsplash-ID-1920.jpg" srcset="/img/unsplash-ID-1280.jpg 1280w, /img/unsplash-ID-1920.jpg 1920w" sizes="100vw"
       width="1920" height="1280" alt="Opis treści zdjęcia po polsku" fetchpriority="high">
</picture>
```

5. Placeholder: kolumna `blur_hash` (np. pakiet `blurhash` / `thumbhash` z magazynu pnpm) albo
   dominujący kolor z kolumny `kolory` jako `background-color` kontenera.
6. Atrybucja nie jest wymagana, ale dobra praktyka: „Fot. <autor> / Unsplash” w stopce lub
   podpisie; tekst jest w `.licencja.txt`.
7. Gdy `--pobierz` zwraca błąd — zdjęcie usunięto z Unsplash po wydaniu zbioru; wybierz inne.

### 5.5. Ilustracja pustego stanu

1. Lokalnie: `grafika/ilustracje/undraw/svg` (1415 SVG, kolor akcentu `#6c63ff` do podmiany),
   Open Doodles (CC0), Open Peeps (CC0), Humaaans (CC BY — podaj autora), Flowbite Illustrations,
   GitLab Illustrations (puste stany wprost: „no results”, „empty”). Więcej w skillu `zasoby-stron-www`.
2. Szukaj po nazwie pliku: `ls /danaco/programy/zasoby/grafika/ilustracje/undraw/svg | grep -iE 'empty|void|no-data|not-found|search'`.
3. Podmień kolor akcentu na kolor marki: `sed 's/#6c63ff/#0f766e/gi' empty.svg > public/empty.svg`.
4. Treść pustego stanu: ilustracja (dekoracyjna: `alt=""` lub `aria-hidden="true"`), jedno zdanie
   co się stało, jedno — co zrobić, przycisk głównej akcji. Rozmiar ilustracji 160–240 px, nie
   większa niż treść.
5. Wersja ciemna: `currentColor` albo zmienne CSS w SVG wstawionym inline.

### 5.6. Ikona do interfejsu

`danaco-ikona szukaj <fraza EN> --zestaw lucide` → `danaco-ikona svg lucide:<nazwa> --rozmiar 20`.
Trzymaj jeden zestaw w całym produkcie (Lucide, Tabler, Phosphor albo Material Symbols); logotypy
marek bierz z `logo-marki`, nie z zestawów ikon UI.

### 5.7. Odświeżenie indeksów po zmianach w bibliotece

```bash
/danaco/programy/zasoby/kroje/program/zbuduj_indeks_krojow.py          # kroje/indeks*.tsv
python3 /danaco/programy/zasoby/logotypy/program/zbuduj_indeks_logotypow.py
python3 /danaco/programy/zasoby/logotypy/program/zbuduj_indeks_wikidata.py /danaco/programy/zasoby/logotypy/wikidata-sparql
python3 /danaco/programy/katalog/zbuduj_indeks.py                      # INDEKS.md i PATH
```

Indeks krojów czyta `kroje/manifest.json` (pozycje spoza Google), `web/kroje/google/*/METADATA.pb`,
`kroje/fontsource/*/metadata.json`, `kroje/polskie-gust`, `kroje/inne/{victor-mono,intel-one-mono,uncut-sans}`
i `kroje/systemowe`; nowe źródło dopisz w słowniku `NOWE` skryptu.

## 6. Typowe błędy

- **Krój „ma polskie znaki”, bo wyświetla ą** — przeglądarka podstawia brakujące glify z kroju
  zastępczego. Sprawdzaj kolumną `polskie_znaki` albo `fonttools`, nie wzrokiem.
- **Podzbiór `latin` z Google Fonts CSS bez `latin-ext`** — ą, ę, ł, ś, ź, ż są w Latin Extended-A;
  sam `latin` ich nie zawiera. Własny podzbiór: sekcja 5.2.
- **`python-dane -m fontTools.subset --flavor=woff2`** — środowisko `dane` nie ma `brotli`; do WOFF2 używaj
  `pyftsubset` z `/danaco/programy/bin` (ma `brotli` od 29.09.2026).
- **Kopiowanie miniatur z `zdjecia/unsplash-lite/podglad` na stronę** — naruszenie warunków zbioru;
  zawsze `zdjecia-szukaj --pobierz`.
- **Logo z `cbi`, VectorLogoZone albo `arcticons` w materiale klienta** — są w indeksie ze znacznikiem [NIEKOMERCYJNE] / [SA]; do prac komercyjnych `logo-marki <marka> --komercyjne`.
- **Logo w kolorze innym niż marki** bez sprawdzenia wytycznych — Simple Icons podaje `kolor_hex`
  i link do wytycznych.
- **Wiele zestawów ikon w jednym produkcie** — niespójna grubość linii i siatka.
- **Humaaans, Twemoji, Streamline, selfh.st, Font Awesome Brands bez podania autora** — to CC BY.
- **Wyszukiwanie zdjęć po polsku rzadkim słowem** — słownik zna ok. 150 słów; resztę podawaj po angielsku.
- **Zapis wyników do `~`** — katalog domowy jest zamknięty; pliki projektu w katalogu projektu,
  tymczasowe w `$TMPDIR`.

## 7. Liczby (stan 2026-09-29)

| Dział | Liczba |
|---|---|
| kroje — pliki w indeksie / rodziny / rodziny z kompletem polskich znaków | 5928 / 2448 / 1749 |
| Google Fonts | 2006 rodzin OFL + 52 Apache + UFL |
| Fontsource spoza Google (nowe) | 101 rodzin, ok. 1,2 GB (TTF + WOFF2) |
| GUST e-foundry (nowe) | 5 kolekcji, 161 plików |
| ikony Iconify | 238 zestawów, 378 032 ikon |
| logotypy lokalnie / Wikidata | 12 896 marek komercyjnie (35 344 wariantów) + 15 851 marek tylko [SA]/[NIEKOMERCYJNE] (21 505 wariantów) / 147 262 elementy |
| zdjęcia Unsplash Lite | 25 000 w indeksie, miniatury w=640 |
| szablony stron / biblioteki bloków | ok. 1030 / 54 |
| biblioteki npm | ponad 1000 |
| grafika | 41 kolekcji |

Manifesty: `kroje/manifest.json`, `kroje/fontsource/manifest.json`, `kroje/polskie-gust/manifest.json`,
`kroje/inne/*/manifest.json`, `logotypy/manifest.json`, `zdjecia/unsplash-lite/manifest.json`,
`web/ikony/manifest.json`, `grafika/manifest.json`, `web-biblioteki/manifest.json`, `3d/manifest.json`,
`media/manifest.json`, `motion/manifest.json`. Rejestr poleceń: `katalog/rejestr/zasoby-biblioteki.json`.

## 8. Zasoby tylko niekomercyjne

Decyzja właściciela z 29.09.2026: projekt nie jest komercyjny i nie będzie przez co najmniej rok, więc na serwerze
są też zasoby na licencjach niekomercyjnych (NC), bez licencji (publicznie dostępne) i z warunkiem „na tych samych
zasadach” (SA). Zasada rozdziału:

- **NC i bez licencji** – wyłącznie w `/danaco/programy/zasoby/tylko-niekomercyjnie/<rodzaj>/<kolekcja>/`,
  `"komercyjnie": "nie"`. Tylko do prac niekomercyjnych i wewnętrznych (makiety, prototypy, prezentacje wewnętrzne).
- **SA** (CC BY-SA) – w zwykłych katalogach, `"licencja": "CC-BY-SA-…"`, `"komercyjnie": "warunkowo"`: komercyjnie
  wolno, z podpisem, a zmieniony plik udostępnia się na tej samej licencji.
- Każdy `manifest.json` kolekcji ma pola: nazwa, zrodlo, commit_lub_wersja, licencja, komercyjnie
  (`nie` | `tak` | `warunkowo`), uwagi_licencyjne, uznanie_autorstwa, liczba_plikow, rozmiar_mb, data.

| Kolekcja | Gdzie | Licencja | komercyjnie |
|---|---|---|---|
| VectorLogoZone – 3844 SVG, 1769 marek | `tylko-niekomercyjnie/logotypy/vectorlogozone` | logotypy bez licencji | nie |
| Iconify `cbi` (1742 ikony marek) | `web/ikony/iconify` (tylko w indeksie logotypów) | CC BY-NC-SA 4.0 | nie |
| svg-maps: USA, Tanzania, regiony Francji (NC); Tunezja, Tajwan ×2 (bez licencji) | `tylko-niekomercyjnie/mapy/svg-maps` | CC BY-NC 4.0 / brak | nie |
| mjmlio/email-templates – 25 MJML | `tylko-niekomercyjnie/szablony-email/mjml-email-templates` | brak licencji | nie |
| React Email Community – 22 klony wiadomości marek z obrazami | `tylko-niekomercyjnie/szablony-email/react-email-community` | MIT (kod), marki – znaki towarowe | nie |
| svg-maps: Australia, Kanada (Lambert), Michigan | `web/mapy/svg-maps-sa` | CC BY-SA 4.0/3.0 | warunkowo |
| Mailchimp Email Blueprints – 44 HTML | `web/szablony-email/mailchimp-blueprints` | CC BY-SA 3.0 | warunkowo |
| Subtle Patterns – 356 tekstur PNG | `web/wzory/subtle-patterns` | CC BY-SA 3.0 | warunkowo |
| Iconify `arcticons`, `brandico`, `entypo-social` | `web/ikony/iconify` (indeks logotypów) | CC BY-SA | SA |
| kroje PicNic, Velvelyne (CUTE), bianzhidai (Be Nice) | `kroje/velvetyne` | licencje własne | warunkowo |

Polecenia pokazują poziom licencji:

```bash
logo-marki netflix                    # [NIEKOMERCYJNE] cbi/VLZ, [SA] arcticons – zawsze pod wynikami komercyjnymi
logo-marki netflix --komercyjne       # tylko wyniki dozwolone komercyjnie
email-szablon lista                  # wszystkie 335 szablonów, także 47 z tylko-niekomercyjnie; --komercyjne je pomija; mailchimp ma znacznik [SA]
kroje-szukaj --kategoria sans --pl --komercyjne   # kolumna komercyjnie w kroje/indeks*.tsv
# licencje-sprawdz - zarchiwizowane 29.09.2026, przywrócenie przed komercjalizacją: bash /danaco/cache/konta/admin/archiwum/licencje-sprawdz-2026-09-29/PRZYWROC.sh
```

Przed komercjalizacją każdy użyty plik NC trzeba zastąpić albo wykupić licencję. Zamienniki: logo – Simple Icons,
gilbarbara/logos, svgl albo plik z oficjalnej strony marki (kolumna `wytyczne`); mapy USA i Francji – `web/mapy/swiat`
(Natural Earth) albo mapa na CC BY; Tunezja i Tajwan – oryginał ze simplemaps.com na jego licencji; szablony MJML –
`colorlib` (MIT) albo `mjml-danaco`; klony marek React Email – motywy `react-email` (MIT) bez logo marek.

Nie pobrano (wymaga decyzji właściciela): Apple Design Resources (umowa licencyjna AGREE, ramki tylko dla członków
Apple Developer Program), Meta Devices (robots.txt Meta zakazuje automatycznego zbierania; ZIP można pobrać ręcznie
po przyjęciu zastrzeżeń Meta). ManyPixels i SVG Backgrounds – licencje zakazują kompilowania zbiorów (nie chodzi o NC).
Kroje NC: w Uncut.wtf, Collletttivo i Bye Bye Binary nie ma pozycji NC ani „personal use”.

Dodanie kolekcji NC: katalog `tylko-niekomercyjnie/<rodzaj>/<kolekcja>/` z `manifest.json` (pola jak wyżej) i
`README.md`, kopiowanie `rsync -rlt --omit-dir-times`; potem odpowiednio `zbuduj_indeks_logotypow.py`,
`zbuduj_indeks_krojow.py` (czyta `tylko-niekomercyjnie/kroje/*/manifest.json`), `email-szablon indeksuj`
(po przywróceniu licencje-sprawdz także `licencje-sprawdz --przebuduj-indeks`).
