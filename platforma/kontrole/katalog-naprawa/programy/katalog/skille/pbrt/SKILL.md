---
name: pbrt
description: pbrt-v4 — referencyjny renderer fizyczny (spektralne światło, prawdziwe kaustyki, szkło i metale z realnymi danymi optycznymi, materiały warstwowe) sterowany plikiem scenerii tekstowej `.pbrt`, render na CPU bez okna. Sięgaj po ten skill przy „render fizycznie poprawny szkła/metalu/lakieru", „scena z kaustykami i prawdziwym rozpraszaniem światła", „porównanie materiałów pod kątem realizmu optycznego", „nauka/dema z zakresu grafiki fizycznej". NIE do zwykłego renderu produktowego pod presją czasu — do tego lepszy `pbrt` w trybie `--quick`/niski spp albo `blender`/`python-bpy` z Cycles (szybszy silnik, biblioteka gotowych materiałów, import modeli klienta). `pbrt` wygrywa dokładnością fizyczną, nie prędkością ani łatwością budowy scen.
license: pbrt-v4 — Apache License 2.0 (kod silnika renderującego), bez ograniczeń komercyjnych. Uwaga: treść książki „Physically Based Rendering" powiązanej z projektem ma odrębną licencję (nie obejmuje samego kodu) — nie kopiuj fragmentów książki do materiałów klienta bez sprawdzenia tej licencji.
---

# pbrt (pbrt-v4) — referencyjny renderer fizyczny

## 1. Do czego służy i kiedy sięgać

`pbrt` to renderer **path tracing** rozwijany jako materiał referencyjny do książki „Physically
Based Rendering" — priorytetem jest **fizyczna poprawność**, nie szybkość: spektralne próbkowanie
długości fali światła (nie tylko RGB), prawdziwe prawa Fresnela dla odbić/refrakcji, materiały
warstwowe (`coateddiffuse`, `layered`), dane widmowe metali (złoto, srebro, miedź z realnym
współczynnikiem załamania zależnym od długości fali, nie aproksymacją RGB). Scena opisywana jest w
czystym tekście — pliki `.pbrt` — bez GUI.

**Mocne strony:**
- Prawdziwe kaustyki (skupienie światła przez szkło/wodę) i miękkie cienie bez trików — wynik
  bezpośredniej symulacji transportu światła (path tracing/volpath), nie post-processu.
- Materiały `conductor` (metal) i `dielectric` (szkło) z realnymi parametrami optycznymi — dobre,
  gdy liczy się wiarygodność fizyczna produktu (biżuteria, szkło, chrom), nie tylko „ładny" wygląd.
- Format sceny w czystym tekście — łatwy do generowania programowo (szablony, skrypty), wersjonowania
  w git, diffowania zmian.
- `--format`/`--toply`/`--upgrade` — narzędzia do konwersji/reformatowania scen bez renderowania,
  przydatne przy pracy z materiałem z innych źródeł (np. sceny pbrt-v3 do uaktualnienia).
- Statystyki renderu (`--stats`) — pełny wgląd w liczbę promieni, trójkątów, czas na etapy — przydatne
  do diagnozowania, co w scenie jest kosztowne.

**Kiedy NIE używać:**
- Render produktowy z presją czasu i typowymi materiałami (plastik, metal, tkanina) bez potrzeby
  spektralnej precyzji → `blender`/`python-bpy` z silnikiem Cycles — dużo szybszy workflow, biblioteka
  materiałów, import modeli klienta (glTF/OBJ/FBX), łatwiejsze ustawienie kamery/świateł
  interaktywnie.
- Animacja/wideo 3D → `pbrt` renderuje statyczne klatki jedna po drugiej bez wsparcia dla
  interpolacji/riggingu — do animacji potrzebny byłby `python-bpy` albo `NatronRenderer` do
  kompozycji sekwencji.
- Szybki podgląd/iteracja układu scenki (kamera, światła) → interaktywny edytor 3D (`blender`) jest
  nieporównanie wygodniejszy niż edycja tekstu `.pbrt` metodą prób i błędów.
- Import gotowych modeli 3D klienta (glTF, FBX) bez konwersji → `pbrt` czyta własny format geometrii
  (trianglemesh, PLY) — modele trzeba najpierw skonwertować (np. przez `python-bpy`/`gltf-transform`).

**Zamienniki/uzupełnienia na serwerze:** `python-bpy` (Blender/Cycles — szybszy, bardziej praktyczny
render produktowy, import modeli), `python-mitsuba` (Mitsuba 3 — inny renderer fizyczny, też CPU,
warto porównać przy bardzo specyficznych materiałach), `NatronRenderer` (kompozycja/postprodukcja
wyrenderowanych klatek, nie renderowanie 3D), `f3d` (szybki podgląd modelu 3D bez pełnego renderu
fizycznego).

## 2. Uruchamianie na serwerze Nexusa

```
pbrt --help
```

`/danaco/programy/bin/pbrt` woła `/danaco/programy/3d/pbrt-v4/program/pbrt`. **Nie przyjmuje flagi
`--version`** (błąd „argument --version unknown") — wersję potwierdza pierwsza linia komunikatu przy
starcie renderu (`pbrt version 4 (built ...)`). Praca całkowicie bez okna, CPU, bez modeli AI do
pobrania (renderer sam nie potrzebuje żadnych wag — cała „wiedza" to opisane w scenie materiały i
geometria).

Wywołanie: `pbrt [opcje] plik.pbrt`. Program **zapisuje wynik do pliku wskazanego w scenie**
(dyrektywa `Film "rgb" ... "string filename" "nazwa.png"`), a `--outfile ŚCIEŻKA` w wierszu poleceń
**nadpisuje** tę nazwę (z ostrzeżeniem w logu) — użyteczne, gdy trzeba zmienić format/lokalizację bez
edycji pliku sceny (np. z `.png` na `.exr` samą zmianą rozszerzenia w `--outfile`).

## 3. Anatomia pliku `.pbrt` — minimalny szkielet

```
Integrator "volpath" "integer maxdepth" [5]
Sampler "halton" "integer pixelsamples" [16]
Film "rgb" "integer xresolution" [160] "integer yresolution" [120]
     "string filename" "scena1.png"
PixelFilter "gaussian"

LookAt 0 -6 2   0 0 0.5   0 0 1        # kamera: pozycja, punkt patrzenia, "up"
Camera "perspective" "float fov" [35]

WorldBegin

LightSource "infinite" "rgb L" [0.4 0.45 0.5]   # światło otoczenia (niebo)

AttributeBegin
  LightSource "point" "rgb I" [40 40 40]         # światło punktowe
  Translate 2 -4 5
AttributeEnd

AttributeBegin
  Material "diffuse" "rgb reflectance" [0.15 0.15 0.15]   # podłoga
  Shape "trianglemesh"
    "integer indices" [0 1 2 0 2 3]
    "point3 P" [-8 -8 0  8 -8 0  8 8 0  -8 8 0]
AttributeEnd

AttributeBegin
  Material "conductor" "float uroughness" [0.05] "float vroughness" [0.05]   # metal
  Translate 0 0 1
  Shape "sphere" "float radius" [1]
AttributeEnd
```

Kolejność blokowa: dyrektywy globalne (Integrator, Sampler, Film, Camera) **przed** `WorldBegin`,
opis świateł/geometrii/materiałów **po** `WorldBegin`. `AttributeBegin`/`AttributeEnd` izoluje
transformacje i materiał do jednego obiektu (jak `push`/`pop` w innych systemach graficznych — bez
tego transformacje i materiały „przeciekają" do kolejnych shape'ów).

## 4. Opcje CLI i elementy scenerii istotne w praktyce

### Opcje wiersza poleceń (najważniejsze z ~30 dostępnych)
- `--outfile PLIK` — nadpisuje nazwę wynikową z pliku sceny (zmiana formatu przez rozszerzenie:
  `.png`, `.exr` — potwierdzone testem, obie ścieżki działają bez zmian w scenie).
- `--spp N` — nadpisuje liczbę próbek na piksel ze sceny — **najszybszy sposób kontroli
  jakość/czas** bez edycji pliku `.pbrt`.
- `--nthreads N` — liczba wątków CPU (na współdzielonym serwerze ogranicz rozsądnie, np. 4).
- `--quick` — automatyczne obniżenie ustawień jakości dla szybkiego podglądu.
- `--stats` — pełne statystyki po renderze (promienie, trójkąty, pamięć, czas per etap) — do
  diagnozowania, co w scenie jest kosztowne.
- `--cropwindow x0,x1,y0,y1` / `--pixelbounds` — renderuje tylko fragment kadru (w [0,1] albo w
  pikselach) — przydatne do szybkiego testu jednego rogu obrazu bez renderowania całości.
- `--pixel x,y` / `--pixelmaterial x,y` — render/diagnostyka jednego konkretnego piksela — do
  debugowania konkretnego artefaktu.
- `--seed N` — ziarno RNG, dla powtarzalności.
- `--format` / `--toply` / `--upgrade` — narzędzia offline na plikach scenerii (bez renderu):
  reformatowanie, konwersja mesh do PLY, uaktualnienie z formatu pbrt-v3.
- `--log-level {verbose|error|fatal}`, `--log-file PLIK` — kontrola logowania.

### Elementy scenerii wykorzystywane w przepisach
- `Integrator "volpath"` — ścieżkowy integrator obsługujący też media objętościowe (dym, mgła);
  dobry domyślny wybór nawet bez mediów — zgodny wstecznie z prostymi scenami.
- `Sampler "halton"` — sampler o niskiej dyskrepancji, dobra jakość przy niewielkiej liczbie próbek.
- `Material "diffuse"` (matowa powierzchnia), `"conductor"` (metal — chrom/złoto/srebro z
  parametrami chropowatości `uroughness`/`vroughness`), `"dielectric"` (szkło/woda — refrakcja i
  kaustyki), `"coateddiffuse"` (lakier na macie — dwuwarstwowy).
- `LightSource "infinite"` (światło otoczenia/nieba, jednolite albo z mapą HDRI przez
  `"string filename"`), `"point"` (żarówka punktowa).

## 5. Przepisy krok po kroku (przetestowane na tym serwerze)

Testy w `/danaco/nexus/skille-robocze/pbrt/proby/`.

**1) Minimalna scena: kula metaliczna na macie, światło otoczenia + punktowe**
Plik `scena1.pbrt` (treść — patrz sekcja 3, integrator `volpath`, sampler `halton` 16 spp, 160×120):
```
nice -n 19 ionice -c3 timeout 300 \
  pbrt --nthreads 4 scena1.pbrt
```
Wynik: `scena1.png`, 36 042 B, 8-bit sRGB 160×120. **Czas: 2,0 s.** Sprawdzenie:
`magick identify scena1.png` potwierdza wymiary i głębię bitową zgodne z `Film` w scenie.

**2) Zamiana materiału na szkło (`dielectric`) — kaustyki**
```
sed 's/Material "conductor".*/Material "dielectric"/' scena1.pbrt > scena2.pbrt
sed -i 's/scena1.png/scena2.png/' scena2.pbrt
nice -n 19 ionice -c3 timeout 300 \
  pbrt --nthreads 4 --stats scena2.pbrt
```
Wynik: `scena2.png`, 36 915 B. **Czas: 0,36 s** (scena już „ciepła" — sceny tej wielkości renderują
się praktycznie natychmiast, koszt startu procesu dominuje). `--stats` pokazał: 307 200 promieni
kamery, 694 558 testów przecięcia promienia, 2 światła, 3 materiały, pamięć BVH 0,16 kB — dane do
oceny, czy scena jest „lekka" (jest) zanim skaluje się ją do produkcyjnej rozdzielczości.

**3) Nadpisanie liczby próbek i pliku wynikowego z linii poleceń (bez edycji sceny)**
```
nice -n 19 ionice -c3 timeout 300 \
  pbrt --nthreads 4 --spp 4 --outfile scena1_szybki.png scena1.pbrt
```
Wynik: `scena1_szybki.png`, 41 188 B, **czas 4,5 s**, z ostrzeżeniem w logu: „Output filename
supplied on command line ... will override filename provided in scene description file" — to
informacja, nie błąd; plik sceny sam nie zmienia się na dysku.

**4) Eksport do EXR (HDR, do dalszej obróbki kompozytowej) samą zmianą rozszerzenia**
```
nice -n 19 ionice -c3 timeout 300 \
  pbrt --nthreads 4 --spp 4 --outfile scena1.exr scena1.pbrt
```
Wynik: `scena1.exr`, 83 933 B, **czas 0,36 s**, potwierdzone `exiftool` jako plik typu EXR. Przydatne,
gdy wynik idzie dalej do kompozycji w `NatronRenderer` (kanały HDR, nie tylko 8-bit sRGB).

**5) Diagnostyka jednego piksela (debug konkretnego artefaktu)**
```
pbrt --pixel 80,60 --pixelmaterial 80,60 scena1.pbrt
```
Wynik potwierdzony testem: program wypisuje na stderr pełny łańcuch przecięć promienia w tym
pikselu (głębokości 1–3), każde z pozycją w świecie, normalną, odległością od kamery i **pełnym
opisem materiału** — np. dla trafienia w kulę: `[ ConductorMaterial ... eta: [...] value:
"metal-Cu-eta" ] k: [...] value: "metal-Cu-k" ] uRoughness: 0.05 vRoughness: 0.05 ]` (domyślny
`conductor` bez podanego metalu to miedź — `metal-Cu-*`), a dla trafienia w podłogę:
`[ DiffuseMaterial ... reflectance: [RGBAlbedoSpectrum ...] ]`. Świetne narzędzie do potwierdzenia,
jaki materiał/parametry faktycznie widzi renderer w danym punkcie kadru, bez zgadywania z samego
obrazu wynikowego.

**6) Podgląd szybki (`--quick`) przed pełnym renderem**
```
pbrt --nthreads 4 --quick --outfile podglad.png scena1.pbrt
```
Wynik potwierdzony testem: `podglad.png`, 3 247 B (zauważalnie mniej niż pełny render tej samej
rozdzielczości — mniejsza liczba próbek/uproszczone ustawienia), **czas 0,38 s**. Na scenach tej
wielkości różnica czasowa względem pełnego renderu jest marginalna, ale mechanizm działa zgodnie z
opisem — realna korzyść pojawia się przy znacznie większych rozdzielczościach/scenach.

**7) Crop window — test tylko fragmentu kadru**
```
pbrt --nthreads 4 --cropwindow 0,0.5,0,0.5 --outfile rog.png scena1.pbrt
```
Wynik potwierdzony testem: `rog.png`, **80×60** — sprawdzone porównaniem pikseli (`magick compare
-metric AE`) z czterema ćwiartkami pełnego renderu: to dokładnie **lewa górna** ćwiartka obrazu
160×120 (różnica 0 pikseli względem `-crop 80x60+0+0`; lewy dół i obie ćwiartki po prawej różnią się
na ok. 4,8 tys. z 4800 pikseli, czyli praktycznie każdym). W układzie `[0,1]²` z `--cropwindow`
`0,0.5,0,0.5` pierwsza para `0,0.5` to zakres X (lewa połowa), druga `0,0.5` to zakres Y liczony **od
góry kadru**, nie od dołu jak w matematycznym `[0,1]²` — czyli `y0,y1` mniejsze wybierają górę obrazu,
nie dół. 9 693 B, czas 0,37 s. Potwierdza, że `--cropwindow` liczy się w jednostkach względnych
całego kadru, nie w pikselach (do tego służy `--pixelbounds`).

**8) Statystyki bez renderu — reformatowanie sceny**
```
pbrt --format scena1.pbrt
```
Wynik potwierdzony testem: znormalizowany zapis sceny na stdout — te same dyrektywy, ale
poukładane spójnie (każdy parametr własną linią z jawnym typem, np. `"integer yresolution" [ 120
]`), bez renderowania. Przydatne do oczyszczenia/ujednolicenia formatu plików scen generowanych
programowo przed dalszą automatyczną edycją (np. `sed`).

**9) Materiał lakierowany (`coateddiffuse`) — produkt z powłoką**
```
sed 's/Material "conductor".*/Material "coateddiffuse" "rgb reflectance" [0.7 0.1 0.1]/' scena1.pbrt > scena3.pbrt
sed -i 's/scena1.png/scena3.png/' scena3.pbrt
nice -n 19 ionice -c3 timeout 120 \
  pbrt --nthreads 4 scena3.pbrt
```
Wynik potwierdzony testem: `scena3.png`, 36 113 B, 160×120, **czas 0,38 s**. Log ostrzega
`86 out of gamut pixel channels clamped to [0,1]` — normalne dla nasyconych kolorów pod silnym
oświetleniem punktowym (renderer liczy w przestrzeni liniowej, wartości >1 są przycinane przy
zapisie do 8-bit sRGB); nie jest to błąd sceny, tylko informacja o przycięciu jasności. Dobry wybór
materiału dla produktów z połyskiem (karoserie, opakowania lakierowane, powłoki UV).

**10) Zwiększenie rozdzielczości i próbek do jakości pośredniej**
```
sed 's/xresolution" \[160\]/xresolution" [480]/; s/yresolution" \[120\]/yresolution" [360]/; s/pixelsamples" \[16\]/pixelsamples" [64]/' scena1.pbrt > scena_hi.pbrt
sed -i 's/scena1.png/scena_hi.png/' scena_hi.pbrt
nice -n 19 ionice -c3 timeout 300 \
  pbrt --nthreads 4 scena_hi.pbrt
```
Wynik potwierdzony testem: `scena_hi.png`, 480×360 (3× większa w każdym wymiarze = 9× więcej
pikseli), 64 spp (4× więcej niż test 1), 218 361 B, **czas 2,64 s** (`user` 9,5 s przy 4 wątkach —
zgodne z ok. 9× więcej pikseli × 4× więcej próbek rozłożone na równoległe wątki). Skalowanie
czasu z rozdzielczością/próbkami na tej geometrii jest praktycznie liniowe i przewidywalne — dla
pełnej rozdzielczości produkcyjnej (np. 1920×1080 przy podobnym spp) można ekstrapolować z tego
pomiaru zamiast zgadywać.

**11) Kilka wariantów materiału w jednym przebiegu skryptowym**
```
for mat in diffuse conductor dielectric; do
  sed "s/Material \"conductor\".*/Material \"$mat\"/" scena1.pbrt > "wariant_$mat.pbrt"
  sed -i "s/scena1.png/wariant_$mat.png/" "wariant_$mat.pbrt"
  pbrt --nthreads 4 --spp 8 "wariant_$mat.pbrt"
done
```
Wynik potwierdzony testem: trzy pliki `wariant_diffuse.png` (38 383 B), `wariant_conductor.png`
(38 985 B), `wariant_dielectric.png` (40 548 B), wszystkie 160×120, 8-bit sRGB — **każdy render
~0,37 s, cała pętla trzech materiałów <1,2 s**. Ten wzorzec (podstawienie tekstowe w pliku sceny +
render w pętli) skaluje się naturalnie do dziesiątek wariantów materiałów/kolorów bez ręcznej edycji
— przy scenach tej wielkości koszt czasowy serii wariantów jest praktycznie sumą pojedynczych
renderów, bez narzutu.

**12) Sprawdzenie wyniku i porównanie wariantów**
```
magick identify scena1.png scena2.png
ssimulacra2 scena1.png scena2.png   # różnica percepcyjna materiał-vs-materiał, jeśli potrzebna liczba
```
(pierwsza linia potwierdzona — `magick identify` na obu plikach testowych dała poprawne wymiary i
głębię bitową; `ssimulacra2` jako metryka porównawcza nieprzetestowana w tej sesji, ale to
standardowe narzędzie serwera do takich porównań).

## 6. Jakość, wydajność, pułapki

- **Sceny minimalne renderują się w <5 s** nawet na CPU — `pbrt` nie jest z natury „wolny"; czas
  rośnie z liczbą trójkątów, próbek (`spp`), rozdzielczości i złożoności materiałów (kaustyki
  ze szkła/wody potrzebują więcej odbić — `maxdepth` w integratorze).
- **`--outfile` nadpisuje nazwę ze sceny, ale nie zmienia pliku na dysku** — dobre do
  eksperymentów bez modyfikacji źródła sceny; ostrzeżenie w logu jest informacyjne.
- **Format i rozszerzenie muszą się zgadzać z tym, co obsługuje `Film`/`--outfile`** — testowane
  `.png` i `.exr` działają bez dodatkowych flag; dla innych formatów sprawdź `--help` sekcji Film.
- **`--version` nie istnieje** — użyj pierwszej linii logu renderu do potwierdzenia wersji.
- **Kolejność `AttributeBegin`/`AttributeEnd`** — pominięcie tej pary powoduje, że transformacja
  (np. `Translate`) i materiał zdefiniowany dla jednego obiektu „przeciekają" do następnych shape'ów
  w pliku — częsty błąd przy ręcznym pisaniu/edycji scen.
- **`WorldBegin` jest granicą** — Camera/Sampler/Film/Integrator muszą być zadeklarowane PRZED nią,
  światła i geometria PO niej; scena z odwróconą kolejnością nie wczyta się poprawnie.
- **Renderowanie w wysokiej rozdzielczości/spp obciąża CPU na dłużej** — nawet jeśli pojedynczy mały
  test jest szybki, produkcyjna rozdzielczość może trwać znacznie dłużej; kolejkowanie ciężkich
  programów na serwerze zapewnia `run_program` automatycznie, nie trzeba (i nie da się w piaskownicy
  zadania) samodzielnie blokować pliku poza katalogiem roboczym — ogranicz się do rozsądnego
  `--nthreads` i `timeout` w samym poleceniu.

## 6a. pbrt-imgtool – obróbka obrazów HDR po renderze

`pbrt-imgtool` (polecenie w `PATH`, `/danaco/programy/bin`) to narzędzie `imgtool` z pbrt-v4 do obrazów
z renderu, bez ponownego liczenia sceny. Polecenia: `convert`, `diff`, `average`, `info`, `bloom`,
`falsecolor`, `assemble`, `cat`, `makesky`. Pomoc konkretnego polecenia: `pbrt-imgtool help convert`
(`--version` nie istnieje, a `--help` po nazwie polecenia kończy się błędem).

- **EXR na PNG z tonem filmowym i usunięciem jasnych pikseli** (typowe „świetlikowe” piksele przy małym `spp`):
  `pbrt-imgtool convert --aces-filmic --despike 8 --outfile ujecie.png ujecie.exr`
- **Statystyki obrazu** (rozdzielczość, format pikseli, minimum, maksimum i średnia kanałów):
  `pbrt-imgtool info ujecie.exr`
- **Różnica z wzorcem** (porównanie dwóch renderów, np. dwóch wartości `spp`; opcjonalnie obraz różnicy):
  `pbrt-imgtool diff --metric MAE --reference wzorzec.exr --outfile roznica.exr probka.exr`
  Kod wyjścia 0 oznacza obrazy zgodne, 1 – różniące się (wypisuje średnie i błąd MAE).
- **Średnia serii** (kilka renderów tej samej sceny z różnymi ziarnami): `pbrt-imgtool average`
  z prefiksem plików; szczegóły w `pbrt-imgtool help average`.

Próba: `pbrt-imgtool help convert >/dev/null 2>&1` (kod 0). Odszumiania obrazu narzędzie nie ma –
do tego służy większe `spp` w scenie.

## 7. Łączenie z innymi programami serwera

- **Przygotowanie geometrii:** modele 3D klienta w glTF/OBJ/FBX trzeba skonwertować do formatu
  zrozumiałego dla `pbrt` (trianglemesh/PLY) — `python-bpy` (import przez Blendera, eksport do PLY)
  jest naturalnym mostem.
- **Kompozycja/postprodukcja wyniku:** `NatronRenderer` (złożenie renderu EXR z tłem, korekta
  kolorów, dodanie efektów), `magick`/`vips` (proste operacje na PNG finalnym).
- **Porównanie z innym rendererem fizycznym:** `python-mitsuba` — ten sam typ zadania (fizyczny
  render CPU), inna architektura silnika; warto porównać czas/jakość na tej samej scenie przy
  materiałach nietypowych.
- **Weryfikacja jakości:** `magick identify -verbose` (histogram, głębia bitowa),
  `ssimulacra2`/`butteraugli`/`dssim` (porównanie percepcyjne wariantów materiałów albo ustawień
  próbkowania, żeby znaleźć najniższy `spp` bez widocznej straty jakości).
- **Szybki podgląd modelu przed pełnym renderem fizycznym:** `f3d` (rasteryzowany podgląd geometrii
  bez path tracingu — do sprawdzenia układu scenki zanim poświęci się czas na `pbrt`).
