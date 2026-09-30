---
name: realesrgan
description: >-
  Real-ESRGAN ncnn-vulkan (polecenia realesrgan i realesrgan-ncnn-vulkan — ten sam plik) na CPU przez
  programowy Vulkan (llvmpipe): powiększanie zdjęć, grafik i klatek wideo 2×, 3×, 4× z odtwarzaniem
  ostrych krawędzi zamiast rozmycia; modele realesr-animevideov3 (domyślny, szybki: 256→1024 px ok.
  1,3 s) i realesrgan-x4plus (zdjęcia, wyższa jakość: ok. 15 s i 2 GB RAM), realesrgan-x4plus-anime;
  pliki i całe katalogi, wyjście png/jpg/webp, tryb TTA. Użyj, gdy pada „powiększ zdjęcie w za małej
  rozdzielczości”, „upscale logo/grafiki bez rozmycia”, „powiększ klatki filmu”, „miniatura od klienta
  do druku”. Twarze na starych zdjęciach → twarze (GFPGAN); zwykłe skalowanie → vips; logo z wektora →
  eksport SVG; wierność dowodowa → nie (sieć dosyntetyzowuje detal).
---

# Real-ESRGAN — powiększanie obrazów siecią neuronową (CPU)

## 1. Do czego służy, kiedy sięgać, a kiedy nie

Real-ESRGAN to sieć super-rozdzielczości: zamiast interpolować piksele (jak Lanczos czy bicubic),
**dorysowuje** wiarygodny detal — krawędzie zostają ostre, płaskie powierzchnie gładkie. Na serwerze
działa natywny program C++ (ncnn) liczący na Vulkanie; fizycznej karty graficznej nie ma, więc urządzeniem
„GPU 0” jest programowy renderer Mesa llvmpipe na procesorze (log: `[0 llvmpipe (LLVM 21.1.8, 256 bits)]`).
Porównanie wycinków (256 → 1024 px, sprawdzone wzrokowo): Lanczos — rozmyte krawędzie;
`realesr-animevideov3` — ostre, czyste krawędzie; `realesrgan-x4plus` — najostrzejsze, z wyraźniejszym
kontrastem (wygląd lekko „malarski”).

Kiedy sięgać:
- zdjęcie, logo lub grafika w zbyt małej rozdzielczości do druku, banera, strony w wysokiej gęstości;
- stare, małe materiały od klienta (miniatury, zrzuty ekranu, archiwalne skany);
- klatki animacji i wideo (model `realesr-animevideov3` jest do tego trenowany).

Kiedy NIE — i czym to zrobić na tym serwerze:

| Sytuacja | Narzędzie | Dlaczego |
|---|---|---|
| twarze na starych/rozmytych zdjęciach | skill `twarze` (GFPGAN) | model twarzy odtwarza oczy, zęby, skórę |
| niewielkie skalowanie (do 1,5×), miniatury | `vips thumbnail`/`vips resize --kernel lanczos3` | milisekundy zamiast sekund |
| logo lub grafika dostępna jako wektor | render SVG w docelowym rozmiarze (`resvg`, `rsvg-convert`, `inkscape`) | bezstratnie, bez zgadywania |
| dokumentacja dowodowa, medyczna, techniczna | bez AI | sieć wymyśla detal, którego nie było |
| wideo w dużej skali (tysiące klatek) | najpierw oszacuj czas (przepis 11) | 24 klatki 640×480 ×2 — ok. 60 s |
| więcej klatek na sekundę | interpolacja klatek (np. RIFE), nie super-rozdzielczość | inne zadanie |

## 2. Ścieżki na serwerze

| Element | Wartość (sprawdzone 29.09.2026) |
|---|---|
| Polecenia | `realesrgan` → `/danaco/programy/bin/realesrgan` (dowiązanie) → `/danaco/programy/obraz/realesrgan/program/realesrgan-ncnn-vulkan`; `realesrgan-ncnn-vulkan` — ta sama binarka pod pełną nazwą |
| Modele | `/danaco/programy/obraz/realesrgan/program/models`: `realesr-animevideov3-x2/x3/x4` (po 1,2 MB), `realesrgan-x4plus` (33 MB), `realesrgan-x4plus-anime` (8,9 MB) — **brak** `realesrnet-x4plus`, choć pomoc go wymienia |
| Katalog modeli | szukany obok programu — `-m` nie jest potrzebne (sprawdzone z `$TMPDIR` jako bieżącego katalogu) |
| Materiały przykładowe | `…/program/input.jpg`, `input2.jpg`, `onepiece_demo.mp4` (640×480, 7,5 s) |
| Wagi PyTorch | `/danaco/programy/modele/esrgan/*.pth` (`RealESRGAN_x2plus`, `RealESRGAN_x4plus`, `realesr-general-x4v3`) — dla bibliotek Pythona, **nie** dla tego programu |
| Wpisy w rejestrze | `/danaco/programy/katalog/rejestr/obraz.json`: `realesrgan` i `realesrgan-ncnn-vulkan`; `kiedy_NIE_uzywac`: twarze → danaco-twarze (GFPGAN), zwykłe skalowanie → vips/magick |
| Wywołanie z rejestru | `realesrgan -i male.jpg -o duze.png -n realesrgan-x4plus -s 4` |

## 3. Pliki tymczasowe i cache

Program nie ma cache ani plików tymczasowych; wczytuje model przy każdym uruchomieniu (dlatego katalog
wejściowy jest tańszy niż pętla — przepis 7). Wyniki są duże: 256×171 → 1024×684 to PNG 1,5 MB, a klatki
wideo po ×2 szybko zajmują setki MB. Pracuj w `$TMPDIR` = `/danaco/cache/konta/$USER/tmp`, kopiuj tylko
wynik końcowy, klatki pośrednie usuwaj po złożeniu filmu. Mesa llvmpipe zapisuje pamięć podręczną
shaderów w `$XDG_CACHE_HOME/mesa_shader_cache` (`/danaco/cache/konta/$USER/xdg`, sprawdzone) — nie w `~`.

## 4. Przegląd opcji

`realesrgan -i WEJŚCIE -o WYJŚCIE [opcje]` (wejście: plik jpg/png/webp albo katalog)

| Opcja | Znaczenie |
|---|---|
| `-n MODEL` | `realesr-animevideov3` (domyślny), `realesrgan-x4plus`, `realesrgan-x4plus-anime`; `realesrnet-x4plus` — **nie ma plików** (przepis 4) |
| `-s 2\|3\|4` | skala (domyślnie 4); dla `realesr-animevideov3` wybiera wariant `-x2/-x3/-x4` |
| `-f jpg\|png\|webp` | format wyjścia (domyślnie według rozszerzenia `-o`, inaczej png) |
| `-t ROZMIAR` | rozmiar kafla (0 = auto; mniejszy = mniej pamięci) |
| `-j load:proc:save` | wątki etapów (domyślnie `1:2:2`) |
| `-x` | TTA — kilka przebiegów z odbiciami, minimalnie lepsza jakość, wielokrotnie dłużej |
| `-m KATALOG` | inny katalog modeli |
| `-g ID` | urządzenie Vulkan — na tym serwerze **nie podawaj** (`-g -1` → `invalid gpu device`, kod 255) |
| `-v` | szczegółowy log |
| `LP_NUM_THREADS=N` (zmienna) | liczba wątków llvmpipe — sposób na ograniczenie zużycia CPU |

## 5. Przepisy krok po kroku (sprawdzone 29.09.2026)

Katalog prób: `P="$TMPDIR/realesrgan-proba"; mkdir -p "$P"; cd "$P"`; zdjęcia z
`/danaco/programy/zasoby/zdjecia/unsplash-lite/1920/`. Czasy zmierzone przy obciążeniu serwera 10–50,
więc wahają się między przebiegami.

### Przepis 1. Pierwsze powiększenie (model domyślny, 4×)

```bash
vips thumbnail /danaco/programy/zasoby/zdjecia/unsplash-lite/1920/<zdjęcie>.jpg male.png 256   # 256x171
realesrgan -i male.png -o w-dom.png          # 1,32 s
vipsheader w-dom.png                          # 1024x684
```

Na stderr: opis urządzenia (`llvmpipe`) i postęp w procentach. Model domyślny — `realesr-animevideov3`
w wariancie ×4.

### Przepis 2. Zdjęcia: model `realesrgan-x4plus`

```bash
/usr/bin/time -f "%e s %M KB" realesrgan -i male.png -o w-x4plus.png -n realesrgan-x4plus -s 4
# 14,67 s, 2 074 772 KB
```

Najwyższa jakość na zdjęciach (tekstury, krawędzie, tekst), ale ok. 10× wolniej i ok. 2 GB RAM przy małym
obrazie. Do serii zdjęć sprawdź najpierw model domyślny — często wystarcza.

### Przepis 3. Skala 2× i 3×

```bash
realesrgan -i male.png -o w-av2.png -s 2      # 512x342, 0,15 s
realesrgan -i male.png -o w-av3.png -s 3      # 768x513, 2,29 s
realesrgan -i male.png -o w-x4s2.png -n realesrgan-x4plus -s 2   # 512x342, 25,99 s — NIE szybciej niż ×4
```

`realesr-animevideov3` ma osobne modele ×2/×3/×4. `realesrgan-x4plus` jest tylko ×4 — przy `-s 2` i tak
liczy pełną sieć, więc nie oszczędzasz czasu; do połowy rozmiaru prościej: ×4, potem
`vips resize … 0.5`.

### Przepis 4. Pułapka: model, którego nie ma, daje czarny obraz i kod 0

```bash
realesrgan -i male.png -o w-net.png -n realesrnet-x4plus; echo $?   # 0 (!)
# fopen …/realesrgan/program/models/realesrnet-x4plus.param failed
# fopen …/realesrnet-x4plus.bin failed
# find_blob_index_by_name data failed
vips avg w-net.png                                                    # 0.000000 — cały obraz czarny
```

W skryptach nie ufaj kodowi wyjścia: sprawdzaj stderr (`grep -q 'failed' log && exit 1`) albo średnią
jasność wyniku (`vips avg`).

### Przepis 5. Grafika płaska, logo, anime

```bash
realesrgan -i logo-male.png -o logo-x4.png -n realesrgan-x4plus-anime -s 4
realesrgan -i logo-male.png -o logo-x2.png -s 2          # animevideov3 ×2 — szybko i czysto
```

Modele „anime” traktują płaskie plamy koloru i ostre kontury jako cechę, nie szum — dobre dla ikon,
ilustracji i zrzutów ekranu z tekstem. Logo, które ma istnieć w wielu rozmiarach, lepiej zwektoryzować
(`potrace`, `vtracer`) niż powiększać rastrowo.

### Przepis 6. Porównanie z klasycznym skalowaniem

```bash
vips resize male.png w-lanczos.png 4 --kernel lanczos3
for f in w-lanczos.png w-dom.png w-x4plus.png; do vips extract_area $f c-$f 380 240 300 200; done
vips arrayjoin "c-w-lanczos.png c-w-dom.png c-w-x4plus.png" porownanie.png --across 3 --shim 6 --background 255
```

Obejrzyj wycinek w 100% (nie pomniejszony). W tej próbie Lanczos rozmył krawędzie, oba modele AI dały
ostre linie; `x4plus` podkręcił kontrast drobnych elementów.

### Przepis 7. Katalog naraz

```bash
mkdir -p we wy
realesrgan -i we -o wy -n realesr-animevideov3 -s 2 -f jpg      # 5 zdjęć 320 px → ×2: 3,64 s razem
ls wy                                                            # te same nazwy plików
```

Model wczytuje się raz na cały katalog. `-f jpg` zapisuje JPEG mimo wejścia PNG (i odwrotnie).

### Przepis 8. Format i rozmiar wyniku

```bash
realesrgan -i male.png -o w-dom.png    # PNG 1 489 197 B
realesrgan -i male.png -o w.jpg -f jpg # JPG   804 099 B
realesrgan -i male.png -o w.webp       # WebP  966 376 B (format z rozszerzenia)
vips copy w-dom.png 'w.avif[Q=60]'     # na stronę: kompresja nowoczesnym formatem po powiększeniu
```

### Przepis 9. Duże obrazy: kafle i pamięć

```bash
vips thumbnail duze-zrodlo.jpg sredni.png 1024                   # 1024x640
/usr/bin/time -f "%e s %M KB" realesrgan -i sredni.png -o s-0.png -s 2          # 5,38 s, 242 MB → 2048x1280
/usr/bin/time -f "%e s %M KB" realesrgan -i sredni.png -o s-128.png -s 2 -t 128 # 5,89 s, 216 MB
```

Mniejszy kafel zmniejsza szczytową pamięć kosztem czasu. Przy `realesrgan-x4plus` i obrazach powyżej
ok. 1000 px zacznij od `-t 128`–`256` i obserwuj `%M`.

### Przepis 10. Współdzielony serwer: ograniczenie CPU

```bash
LP_NUM_THREADS=8 realesrgan -i sredni.png -o s.png -s 2       # 8,36 s, CPU 755%
LP_NUM_THREADS=4 realesrgan -i sredni.png -o s.png -s 2       # 14,60 s, CPU 494%
realesrgan -i sredni.png -o s.png -s 2 -j 1:4:2               # 5,45 s, CPU 1646%
nice -n 10 realesrgan …                                        # zawsze przy wsadach
```

`LP_NUM_THREADS` ogranicza wątki programowego Vulkana (llvmpipe), `-j` — wątki etapów programu. Przy
długich wsadach wybierz umiarkowane `LP_NUM_THREADS=8` i `nice`, żeby nie zablokować innych zadań.

### Przepis 11. Wideo: klatki → powiększenie → film

```bash
V=/danaco/programy/obraz/realesrgan/program/onepiece_demo.mp4
mkdir -p klatki klatki-x2
ffmpeg -v error -i "$V" -t 1 klatki/%04d.png                                # 24 klatki 640x480
nice -n 10 realesrgan -i klatki -o klatki-x2 -n realesr-animevideov3 -s 2 -j 1:4:2   # 58,66 s
ffmpeg -v error -framerate 23.98 -i klatki-x2/%04d.png -i "$V" -map 0:v -map 1:a? -t 1 \
  -c:v libx264 -crf 18 -pix_fmt yuv420p -shortest wideo-x2.mp4                # h264 1280x960 + aac
```

Ok. 2,4 s na klatkę przy obciążonym serwerze: minuta filmu 24 kl/s to ok. godziny pracy. Najpierw
zmierz na 1–2 sekundach, potem planuj; klatki trzymaj w `$TMPDIR` i usuń po złożeniu.
Liczbę klatek na sekundę odczytaj ze źródła (`ffprobe -v error -show_entries stream=r_frame_rate …` →
`1199/50`, czyli 23,98 kl/s) i podaj tę samą wartość w `-framerate` przy składaniu — inaczej obraz
rozjedzie się z dźwiękiem. `-map 1:a?` bierze dźwięk z oryginału (znak `?` — jeśli istnieje).

### Przepis 12. TTA — ostatnie procenty jakości

```bash
realesrgan -i male.png -o w-tta.png -x     # 3,53 s zamiast ok. 1,3 s (model domyślny)
```

TTA liczy wynik dla odbić i obrotów obrazu i uśrednia — mniej artefaktów, kilkukrotnie dłużej. Z
`realesrgan-x4plus` czas rośnie proporcjonalnie (dziesiątki sekund już dla małych obrazów).

### Przepis 13. Obrazy z przezroczystością

```bash
vips thumbnail male.png m2.v 200 && vips black mk.v 200 134 && vips draw_circle mk.v 255 100 67 60 --fill
vips bandjoin "m2.v mk.v" alfa.png                 # 200x134, 4 pasma (RGBA)
realesrgan -i alfa.png -o alfa-x4.png              # 800x536, 4 pasma
vips extract_band alfa-x4.png a.v 3 && vips min a.v && vips max a.v    # 0 / 255 — kanał alfa zachowany
```

Kanał alfa przechodzi przez powiększenie (sprawdzone: wynik RGBA z pełnym zakresem przezroczystości) —
wycięte produkty i logotypy nie tracą tła. Krawędzie maski obejrzyj na kontrastowym tle.

### Przepis 14. Tekst: gdzie AI zaczyna zmyślać

```bash
vips text t.v "Faktura nr 2026/09/123, NIP 526-000-00-00" --font "Sans 11" --dpi 72   # tekst czytelny, 11 pt
vips text t.v "Faktura nr 2026/09/123, NIP 526-000-00-00" --font "Sans 6" --dpi 72    # 6 pt + JPEG Q=30
# … jak w przepisie 6: Lanczos vs animevideov3 vs x4plus, wynik obejrzany
```

Przy czystym tekście 11 pt wszystkie metody dały czytelny napis. Przy tekście 6 pt po kompresji JPEG
Lanczos dał rozmyty, ale „uczciwy” obraz, a oba modele AI — **ostre, pewnie wyglądające, ale błędne**
znaki (słowo „Faktura” i cyfry numeru zamienione w inne kształty). Nigdy nie powiększaj AI dokumentów,
tablic rejestracyjnych, numerów czy podpisów, gdy treść ma znaczenie — odczytuj je z oryginału.

### Przepis 15. Rozmiar do druku

```bash
W=$(vipsheader -f width male.png)                        # 256
echo "scale=2; 2480 / $W" | bc                           # 9.68 — tyle trzeba na szerokość A4 w 300 dpi
realesrgan -i male.png -o w-x4plus.png -n realesrgan-x4plus -s 4           # AI ×4 → 1024 px
vips resize w-x4plus.png a4-szer.png $(echo "scale=6; 2480 / 1024" | bc) --kernel lanczos3   # 2480x1657
```

AI stosuj do ×4, resztę dociągnij klasyczną interpolacją — kolejny przebieg AI na już powiększonym
obrazie tylko dokłada wymyślonego detalu. Źródło 256 px na A4 to i tak kompromis; jeśli klient ma
większy oryginał, poproś o niego.

### Przepis 16. Wywołanie z kontrolą wyniku (do skryptów)

```bash
cat > powieksz.sh <<'SH'
#!/bin/bash
# powieksz.sh WE WY [model] [skala] — powiększa i sprawdza wynik (log, wymiary, czarny obraz)
set -u
we="$1"; wy="$2"; model="${3:-realesr-animevideov3}"; skala="${4:-4}"
log=$(mktemp "$TMPDIR/realesrgan.XXXXXX.log")
nice -n 10 realesrgan -i "$we" -o "$wy" -n "$model" -s "$skala" > "$log" 2>&1
if grep -q 'failed' "$log"; then echo "BŁĄD: $(grep -m1 failed "$log")" >&2; rm -f "$log"; exit 1; fi
rm -f "$log"
w0=$(vipsheader -f width "$we"); w1=$(vipsheader -f width "$wy")
[ "$w1" -eq $((w0 * skala)) ] || { echo "BŁĄD: szerokość $w1, oczekiwano $((w0 * skala))" >&2; exit 1; }
avg=$(LC_NUMERIC=C vips avg "$wy")
awk -v a="$avg" 'BEGIN { exit (a > 1) ? 0 : 1 }' || { echo "BŁĄD: obraz prawie czarny (avg=$avg)" >&2; exit 1; }
echo "OK: $wy ${w1}px, avg=$avg"
SH
chmod +x powieksz.sh
./powieksz.sh male.png ok.png                        # OK: ok.png 1024px, avg=150.795426   (kod 0)
./powieksz.sh male.png zle.png realesrnet-x4plus     # BŁĄD: fopen …/realesrnet-x4plus.param failed (kod 1)
```

Skrypt nadrabia to, czego nie robi program: zamienia błąd modelu (kod 0 z czarnym obrazem) na kod 1,
pilnuje wymiarów i uruchamia pracę z `nice`. `LC_NUMERIC=C` jest potrzebne, bo w polskim locale `vips avg`
wypisuje przecinek dziesiętny.

### Przepis 17. Dobór modelu do treści — ten sam krajobraz trzema modelami

```bash
I=/danaco/programy/obraz/realesrgan/program/input2.jpg          # 256x256, zdjęcie krajobrazu
for m in realesr-animevideov3 realesrgan-x4plus-anime realesrgan-x4plus; do
  /usr/bin/time -f "$m %e s" realesrgan -i "$I" -o "i2-$m.png" -n "$m" -s 4
done
# realesr-animevideov3     1,74 s   1 855 959 B
# realesrgan-x4plus-anime  8,58 s     902 597 B
# realesrgan-x4plus       29,51 s   1 737 074 B
```

Na wycinku (skały i chmury, obejrzane): `animevideov3` — miękko, gładkie przejścia; `x4plus-anime` —
płaskie plamy koloru i mocne kontury, „kreskówkowy” wygląd, nienaturalny na zdjęciu; `x4plus` —
najbardziej naturalna faktura skał. Zasada: zdjęcia → `x4plus` (albo szybki `animevideov3`, gdy liczy
się czas), ilustracje, komiksy, zrzuty interfejsu → modele anime. Mniejszy plik PNG `x4plus-anime`
wynika z uproszczenia faktur, nie z lepszej kompresji.

## 6. Integracja z innymi programami serwera

| Program | Połączenie |
|---|---|
| `vips` | przygotowanie wejścia (kadr, zmniejszenie), kontrola (`vipsheader`, `vips avg`), zapis AVIF/WebP po powiększeniu |
| `twarze` (GFPGAN) | twarze na zdjęciach — po albo zamiast Real-ESRGAN |
| `ffmpeg`, `ffprobe` | klatki wideo i składanie filmu (przepis 11) |
| `oxipng`, `avifenc` | lżejsze pliki wynikowe na stronę |
| `potrace`, `vtracer` | logo do wektora zamiast powiększania rastra |
| `gmic`, `darktable-cli` | korekty kolorów i szumu przed/po powiększeniu |
| `fd` | wybór plików do wsadu (`fd -e jpg -X cp -t we/`) |
| `bramka` | nie dotyczy (to nie narzędzie do kodu) |

## 7. Wydajność

| Zadanie | Czas | Pamięć |
|---|---|---|
| 256×171 → ×4, `realesr-animevideov3` | 1,32 s | — |
| 256×171 → ×4, `realesrgan-x4plus` | 14,67 s | 2,07 GB |
| 256×171 → ×2 / ×3, `animevideov3` | 0,15 s / 2,29 s | — |
| 1024×640 → ×2, `animevideov3` | 5,4–15 s (zależnie od obciążenia) | 242 MB |
| 5 zdjęć 320 px, katalog, ×2 | 3,64 s | — |
| 24 klatki 640×480, ×2 | 58,66 s | — |
| 256×256 → ×4: `animevideov3` / `x4plus-anime` / `x4plus` | 1,74 / 8,58 / 29,51 s | — |
| 256×171 → ×4 z TTA (`-x`), model domyślny | 3,53 s | — |

- Wybór modelu zmienia czas ok. 10×; wybór skali w obrębie `animevideov3` — umiarkowanie.
- Praca idzie na CPU przez llvmpipe: czas silnie zależy od obciążenia serwera (ten sam test: 5,4 s i 15,4 s).
- Wsady: katalog zamiast pętli (jedno wczytanie modelu), `nice`, umiarkowane `LP_NUM_THREADS`.

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| czarny obraz, kod 0, w logu `fopen … realesrnet-x4plus.param failed` | brak plików modelu | modele z tabeli w rozdz. 2; sprawdzaj log i `vips avg` |
| `invalid gpu device`, kod 255 | `-g -1` lub inny numer | nie podawaj `-g` |
| `realesrgan-x4plus -s 2` trwa dłużej niż `-s 4` | model tylko ×4 | ×4 + `vips resize 0.5` albo `animevideov3 -s 2` |
| proces zajmuje wiele GB RAM | `x4plus` na dużym obrazie | `-t 128`, mniejsze wejście |
| serwer obciążony przez długi wsad | domyślne wątki llvmpipe | `LP_NUM_THREADS=8`, `nice -n 10` |
| wynik „plastikowy”, zbyt gładkie skóry i tekstury | charakter modelu anime/wideo | `realesrgan-x4plus` dla zdjęć, twarze przez `twarze` |
| dziwne litery w powiększonym tekście | sieć dorysowuje kształty | tekst odtwórz z wektora albo przepisz; nie powiększaj dokumentów do celów dowodowych |
| `.pth` z `/danaco/programy/modele/esrgan` nie działa z `-m` | to wagi PyTorch, nie ncnn | tylko modele z `…/program/models` |

## 9. Checklista

- [ ] Czy AI jest potrzebne (skala ≥ 2×, brak wektora)? Twarze → `twarze`.
- [ ] Model: `animevideov3` (grafika, wideo, szybko) albo `x4plus` (zdjęcia, jakość).
- [ ] Skala zgodna z modelem; wynik sprawdzony `vipsheader` i `vips avg` (nie czarny).
- [ ] Log bez `failed`; `-g` nie podane.
- [ ] Duże obrazy: `-t`; wsady: katalog, `nice`, `LP_NUM_THREADS`.
- [ ] Obejrzany wycinek w 100%; porównanie z Lanczos przy wątpliwościach.
- [ ] Tekst, numery, tablice, podpisy — nie powiększane AI (przepis 14); odczyt z oryginału.
- [ ] Obrazy z przezroczystością obejrzane na kontrastowym tle (przepis 13).
- [ ] Wynik skompresowany do formatu docelowego; pliki pośrednie w `$TMPDIR` usunięte.

## 10. Ścieżka nauki

1. **Pierwsze użycie (15 min).** Przepisy 1–3: modele, skale, czasy.
2. **Pułapki.** Przepis 4 i tabela błędów: kontrola wyniku w skryptach.
3. **Jakość.** Przepisy 5–6, 12: dobór modelu do treści, porównanie z Lanczos, TTA.
4. **Skala.** Przepisy 7–10: katalogi, formaty, kafle, ograniczanie CPU.
5. **Wideo.** Przepis 11: klatki, powiększenie, złożenie z dźwiękiem; szacowanie czasu przed dłuższym materiałem.
6. **Potok produkcyjny.** Połączenie z `twarze` (twarze), `vips`/`avifenc` (publikacja) i `gmic` (korekty);
   decyzja, kiedy zamiast powiększać — odtworzyć grafikę wektorowo.

## 11. Licencja

Real-ESRGAN i Real-ESRGAN-ncnn-vulkan — BSD-3-Clause (kod), modele udostępnione przez autorów; framework
ncnn — BSD-3-Clause. Wynik powiększenia zawiera detal wygenerowany przez sieć — przy materiałach klienta
zaznacz, że obraz był powiększany z użyciem AI, jeśli ma to znaczenie dla odbiorcy.
