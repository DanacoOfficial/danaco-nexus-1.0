---
name: transicc
description: Kalkulator LittleCMS do przeliczania pojedynczych kolorów lub całych list kolorów między przestrzeniami barw według profili ICC (RGB↔CMYK↔Lab↔XYZ↔Gray) na serwerze Danaco Nexus — sprawdzenie, jak kolor marki (np. Iris #4B3BFF) wypadnie po konwersji na CMYK drukarni, dobór intencji renderowania (perceptualna/kolorymetryczna/nasycenie), kontrola kompensacji czarnego punktu, wsadowe przeliczenie palety kolorów z pliku CGATS. Sięgaj po ten skill, gdy trzeba policzyć konkretne wartości liczbowe koloru po konwersji między przestrzeniami — nie do konwersji całych plików graficznych (do tego gs/darktable/oiiotool), tylko do przeliczeń numerycznych i weryfikacji profili.
---

# transicc — kalkulator kolorów LittleCMS

## 1. Do czego służy i kiedy sięgać

`transicc` to narzędzie diagnostyczne dołączone do biblioteki **LittleCMS (lcms2)** — silnika zarządzania kolorem używanego m.in. przez Ghostscript, ImageMagick, GIMP, Krita. Nie przetwarza plików graficznych, tylko **pojedyncze wartości liczbowe koloru** (albo listę wartości z pliku CGATS): podajesz kolor w jednej przestrzeni barw z profilem źródłowym, dostajesz ten sam kolor przeliczony do innej przestrzeni z profilem docelowym, zgodnie z wybraną intencją renderowania.

**Do czego to praktycznie służy w pracy marki Nexus**:
- sprawdzenie **przed wysyłką do drukarni**, jak dokładnie kolor marki (np. Iris `#4B3BFF` w RGB) wypadnie po konwersji na CMYK konkretnego profilu drukarskiego — bez tego dowiadujesz się dopiero z wydruku,
- porównanie kilku **intencji renderowania** (perceptualna, kolorymetryczna względna, nasycenie, kolorymetryczna absolutna) na tym samym kolorze, żeby świadomie wybrać, która da bliższy efekt wizualny,
- kontrola **kompensacji czarnego punktu** (`-b`) — różnica bywa dobrze widoczna w ciemnych barwach marki (Aurora, prawie-czarne tło),
- wsadowe przeliczenie **całej palety kolorów marki** naraz z pliku CGATS zamiast ręcznie, kolor po kolorze,
- diagnostyka samego pliku profilu ICC (typ, wersja, przestrzeń barw) pośrednio przez zachowanie konwersji.

**Kiedy NIE używać i czym zastąpić**:
- **Konwersja całego pliku graficznego (PDF, TIFF, JPEG) do CMYK z osadzeniem profilu** → `gs -dPDFX -sColorConversionStrategy=CMYK -sOutputICCProfile=...` (dla PDF) albo `tificc`/`jpgicc` (osobne narzędzia LittleCMS dla TIFF/JPEG, obecne w tym samym pakiecie co `transicc` — sprawdź `which tificc jpgicc`) — `transicc` liczy tylko pojedyncze wartości, nie zapisuje plików obrazu.
- **Wsadowa korekcja koloru serii zdjęć RAW** → `darktable-cli`/`rawtherapee-cli` z profilem wyjściowym — mają wbudowaną obsługę ICC na poziomie całego zdjęcia.
- **Odczyt/zapis metadanych profilu ICC osadzonego w pliku** (nazwa, data, przestrzeń) → `exiftool -ICC_Profile:all plik` — `transicc` samo w sobie nie ma trybu „pokaż mi metadane tego profilu”, tylko liczy konwersje przez niego.
- **Tworzenie/edycja profilu ICC** → poza zakresem LittleCMS CLI na tym serwerze — profile tworzy się w dedykowanych narzędziach kalibracyjnych (poza serwerem Nexusa, wymaga sprzętu pomiarowego).
- **Szybkie „każ mi zobaczyć, jak to wygląda"** (podgląd wizualny po konwersji) → renderuj plik testowy przez `gs`/ImageMagick z docelowym profilem i obejrzyj wynik — `transicc` daje tylko liczby, nie obraz.

## 2. Uruchamianie na serwerze Nexusa

Polecenie `transicc` jest w `PATH` przez `/danaco/programy/bin/transicc` (symlink do pakietu `.deb`, plik faktyczny w `/usr/bin/transicc`).

Wersja: silnik **LittleCMS 2.17**, sam `transicc` raportuje się jako „LittleCMS ColorSpace conversion calculator - 5.1” (numer wersji narzędzia CLI, nie biblioteki — nie mylić tych dwóch liczb przy dokumentowaniu). Licencja: LittleCMS to projekt **MIT** (Marti Maria Saguer) — wolna, komercyjna bez ograniczeń; plik `COPYING` z pełnym tekstem nie jest dołączony do tej konkretnej instalacji (paczka `.deb`), ale licencja projektu źródłowego jest publicznie znana jako MIT.

Program jest w pełni bezokienny, tylko CPU, operacje trwają pojedyncze milisekundy (brak w ogóle sensownego pomiaru `time` dla pojedynczej konwersji — narzut startu procesu dominuje nad samym obliczeniem). Nie potrzebuje sieci ani modeli. Jedyna zależność zewnętrzna to **pliki profili ICC** — na tym serwerze nie ma osobnego katalogu z profilami drukarskimi; w próbach użyto profilu CMYK dołączonego do Krity (`/danaco/programy/grafika/krita/program/app/usr/share/color/icc/krita/cmyk.icm`) jako przykładu ogólnego profilu wyjściowego CMYK. **Do prawdziwej pracy z konkretną drukarnią zawsze poproś o jej profil ICC (FOGRA, GRACoL, albo profil producenta) zamiast polegać na przykładowym profilu z Krity** — różne profile CMYK dają odczuwalnie różne wyniki liczbowe (przykład w przepisie 7/8 pokazuje rozrzut rzędu kilku–kilkunastu punktów procentowych między samą kompensacją czarnego punktu na jednym profilu).

## 3. Przegląd opcji istotnych w praktyce

Wywołanie: `transicc [flagi] [plik CGATS wejściowy] [plik CGATS wyjściowy]` — bez plików czyta pojedynczy kolor z **stdin** i pisze wynik na **stdout**.

**Profile źródłowy/docelowy**:
- `-i<profil>` — profil wejściowy (domyślnie `*sRGB` jeśli pominięty).
- `-o<profil>` — profil wyjściowy (domyślnie `*sRGB`).
- `-l<profil>` — zamiast pary profili, użyj gotowego profilu device-link (transformacja złożona z góry).
- Profile wbudowane (poprzedzone `*`, nie trzeba pliku): `*sRGB`, `*Lab2`/`*Lab4`/`*Lab` (D50 CIE L*a*b*), `*XYZ` (CIE XYZ, przestrzeń połączeniowa profilu — PCS), `*Gray22`/`*Gray30` (skala szarości o zadanej gammie), `*null` (zawsze czarny — do testów), `*Lin2222` (linearyzacja CMYK gamma 2.2 na kanał).
- Profil z pliku: podaj ścieżkę bezpośrednio po fladze bez spacji, np. `-i/danaco/programy/.../cmyk.icm`.

**Intencja renderowania** `-t<n>`: `0` percepcyjna (najbardziej „naturalna" wizualnie, kompresuje cały gamut), `1` kolorymetryczna względna (zachowuje kolory w gamucie, przycina resztę — **domyślny wybór do pracy z marką**, bo nie zniekształca kolorów, które się mieszczą), `2` nasycenie (do wykresów/grafik technicznych, nie do zdjęć), `3` kolorymetryczna absolutna (symuluje biel papieru — do miękkiej korekty/proofingu), warianty `10–15` to te same cztery intencje z zachowaniem czerni (przydatne przy tekście czarnym, żeby nie „rozjechał się" na kilka kolorów farby).

**Modyfikatory obliczeń**:
- `-b` — kompensacja czarnego punktu (Black Point Compensation) — włącz przy konwersji do CMYK, szczególnie ciemnych barw marki (Aurora), bo bez niej najciemniejsze kolory tracą różnicowanie.
- `-s` — tryb bounded: przycina wartości ujemne i prześwietlenia zamiast pozwolić im wyjść poza zakres — **w próbie dało nietypowy wynik przy `*Lab` jako przestrzeni docelowej (patrz przepis 11), traktuj ostrożnie i zawsze zweryfikuj ręcznie, zanim oprzesz na tym automatyzację**.
- `-q` — zaokrąglenie do liczb całkowitych w wyniku.
- `-d<0..1>` — stan adaptacji obserwatora, tylko dla intencji absolutnej kolorymetrycznej.
- `-c<0-3>` — poziom prekalkulacji transformacji (0 wyłączone, 1 normalny, 2 wysoka rozdzielczość LUT, 3 niska) — wyższe wartości = dokładniejsze, ale wolniejsze; przy pojedynczych obliczeniach bez znaczenia.

**Format liczb**:
- `-e[op]` — kodowanie wyniku: `-ew` = 16-bit zamiast domyślnego procentowego/dziesiętnego, `-ex` = szesnastkowo.
- `-n` — tryb „terse" (bez banera powitalnego, same liczby) — **zawsze używaj `-n` w skryptach automatyzacji**, inaczej trzeba filtrować dwie linie nagłówka z każdego wywołania.

**Wejście/wyjście wsadowe** — pliki CGATS (format opisany w `references/format-cgats.md`), pozwalają przeliczyć listę kolorów w jednym wywołaniu zamiast pętli po pojedynczych `echo | transicc`.

## 4. Przepisy krok po kroku (przetestowane na serwerze)

Testy w `transicc/proby/`, profil CMYK: `cmyk.icm` z Krity (ICC v2.2.0, Output Device Profile), profil Gray: `Gray-D50-elle-V2-g22.icc` z Krity.

**1. Pojedynczy kolor RGB → CMYK, kolorymetria względna**
```
echo "255 0 0" | transicc -i*sRGB -o/.../cmyk.icm -t1
```
Wynik: `Cyan=0.0000 Magenta=100.0000 Yellow=100.0000 Black=0.0000` — czysta czerwień sRGB wychodzi jako czyste M+Y bez czerni na tym profilu, sensowny wynik kontrolny.

**2. To samo w trybie terse do parsowania w skrypcie**
```
echo "255 0 0" | transicc -n -i*sRGB -o/.../cmyk.icm -t1
```
Wynik: `0.0000 100.0000 100.0000 0.0000` — bez banera, gotowe do `read c m y k <<< "$(...)"` w bashu.

**3. Kolor marki Iris (RGB 75 59 255) → Lab (kontrola percepcyjna)**
```
echo "75 59 255" | transicc -n -i*sRGB -o*Lab -t1
```
Wynik: `L*=39.18 a*=53.42 b*=-95.93` — L*≈39 (ciemny-średni), silnie ujemne b* (mocno niebieski) — dobra liczbowa referencja koloru marki do porównań przy kontroli druku/ekranu.

**4. Porównanie czterech intencji renderowania na tym samym ciemnym kolorze (Aurora)**
```
for t in 0 1 2 3; do echo "11 11 15" | transicc -n -i*sRGB -o/.../cmyk.icm -t$t; done
```
Wyniki (C/M/Y/K): percepcyjna `25.5/7.6/52.0/95.9`, kolorymetryczna względna `18.1/9.0/56.4/98.9`, nasycenie `26.7/8.1/52.4/95.9`, absolutna `18.5/9.2/56.1/98.9` — widać, że percepcyjna i nasycenie dają zbliżony wynik na tym profilu, a obie kolorymetryczne (względna/absolutna) dają wyraźnie więcej Black (K≈99 vs K≈96). Do ciemnych barw marki na druku **kolorymetryczna względna (`-t1`) z `-b` (przepis 7) daje najbardziej przewidywalny wynik**.

**5. Wsadowe przeliczenie palety kolorów z pliku CGATS**
```
transicc -i*sRGB -o/.../cmyk.icm -t1 kolory.txt wynik-cmyk.txt
```
Plik wejściowy `kolory.txt` w formacie CGATS z trzema próbkami RGB (pełny format w `references/format-cgats.md`), wynik `wynik-cmyk.txt` zawiera gotową tabelę CGATS z kolumnami `CMYK_C/M/Y/K` — jedno wywołanie zamiast trzech osobnych. Zweryfikowano zawartość wyjścia: nagłówek `CGATS.17`, `NUMBER_OF_SETS 3`, poprawne wartości liczbowe dla każdej z trzech próbek.

**6. Wynik w 16-bit zamiast procentowego (do dalszej obróbki programowej)**
```
echo "75 59 255" | transicc -n -ew -i*sRGB -o*Lab -t1
```
Wynik: `25674 46625 8243` (te same wartości Lab z przepisu 3, ale zakodowane jako liczby całkowite 0–65535 zamiast dziesiętnych) — do wklejenia bezpośrednio do formatów binarnych/programowych bez dalszego parsowania ułamków.

**7. Kompensacja czarnego punktu włączona**
```
echo "11 11 18" | transicc -n -b -i*sRGB -o/.../cmyk.icm -t1
```
Wynik: `22.17/8.26/44.26/95.65`.

**8. To samo bez kompensacji (porównanie bezpośrednie)**
```
echo "11 11 18" | transicc -n -i*sRGB -o/.../cmyk.icm -t1
```
Wynik: `26.83/17.80/49.76/97.97` — różnica rzędu kilku punktów w każdym kanale, największa w Magenta (17.8 vs 8.3) — **przy ciemnych barwach marki Nexus różnica między `-b` a jej brakiem jest praktycznie istotna, testuj oba warianty na docelowym profilu drukarni przed ostateczną decyzją**.

**9. Konwersja do skali szarości wg profilu (kontrola „jak wypadnie w druku czarno-białym")**
```
echo "75 59 255" | transicc -n -i*sRGB -o/.../Gray-D50-elle-V2-g22.icc -t1
```
Wynik: `92.5405` (pojedyncza wartość jasności w skali profilu) — szybka kontrola, czy kolor marki będzie rozróżnialny na materiałach czarno-białych (ulotka kserowana, faks) — 92,5 to jasny odcień, może się słabo odróżniać od białego tła bez dodatkowego kontrastu.

**10. Diagnostyka samego pliku profilu ICC (pośrednio, przez exiftool)**
```
exiftool /.../cmyk.icm
```
`transicc` nie ma trybu „pokaż mi info o profilu" — do tego użyj `exiftool` (`Profile Version`, `Profile Class`, `Color Space Data` — w próbie: ICC v2.2.0, Output Device Profile, CMYK), zanim zaczniesz liczyć konwersje przez ten profil, żeby wiedzieć, czy to w ogóle właściwy typ profilu do zadania.

**11. Tryb bounded (`-s`) — wynik do zweryfikowania ręcznie**
```
echo "0 255 0" | transicc -n -s -i*sRGB -o*Lab -t3
```
Wynik w próbie: `1.0000 0.0000 1.0000` — **wygląda na nietypowe/przycięte do zakresu 0–1 zamiast naturalnego zakresu Lab (L 0–100)**; nie polegaj na tej kombinacji flag bez dodatkowej weryfikacji na konkretnym przypadku użycia — możliwe, że `-s` w połączeniu z przestrzenią Lab i intencją absolutną wymaga innego kodowania wejścia/wyjścia niż domyślne. Do bezpiecznej pracy z przycinaniem gamutu używaj `-s` tylko przy konwersjach RGB→CMYK (przepisy 1–2, 4, 7–8), gdzie zachowanie jest przewidywalne.

**12. Kontrola błędu przy nieistniejącym pliku profilu (bramka jakości w skrypcie)**
```
echo "255 0 0" | transicc -i sciezka/nieistniejaca.icc -o*sRGB
```
Wynik: `[transicc]: File 'nieistniejaca.icc' not found`, kod wyjścia **1** — sprawdzaj kod wyjścia w automatyzacji, bo komunikat błędu idzie na tę samą strukturę wyjścia co wynik poprawny (łatwo przeoczyć bez sprawdzenia `$?`).

## 5. Jakość studyjna, wydajność, limity, pułapki

- **To narzędzie liczy, nie renderuje** — wynik to zawsze liczby, nigdy obraz. Do „jak to będzie wyglądać" zawsze renderuj plik testowy przez `gs`/ImageMagick z tym samym profilem i oglądaj wizualnie — `transicc` służy do precyzyjnej kontroli liczbowej i automatyzacji, nie do oceny estetycznej.
- **Domyślne profile wbudowane (`*sRGB` itd.) to profile generyczne** — do prawdziwej pracy z konkretną drukarnią zawsze użyj jej właściwego profilu ICC (np. FOGRA39/FOGRA51 dla offsetu europejskiego, GRACoL dla USA), inaczej liczby będą się różnić od rzeczywistego wydruku. Profil z Krity użyty w testach to przykład ogólny, nie profil konkretnej drukarni.
- **Wydajność**: konwersje pojedynczych kolorów to ułamki milisekundy obliczeniowo — cały czas wywołania to praktycznie narzut startu procesu; przy tysiącach kolorów **zawsze używaj trybu wsadowego CGATS** (przepis 5) zamiast pętli powłoki wywołującej `transicc` osobno dla każdego koloru — mniej narzutu na start procesu.
- **Pułapka formatu CGATS**: plik musi mieć `NUMBER_OF_FIELDS` zgodne z faktyczną liczbą kolumn w `BEGIN_DATA_FORMAT` (włącznie z `SAMPLE_ID`) — pominięcie tej linii kończy się błędem „Wrong NUMBER_OF_FIELDS” i odrzuceniem całego pliku jako nie-CGATS. Pełny poprawny szablon w `references/format-cgats.md`.
- **Pułapka dwóch numerów wersji**: baner narzędzia pokazuje osobno wersję CLI (`5.1`) i silnika `[LittleCMS 2.17]` w nawiasie — przy dokumentowaniu/zgłaszaniu problemów podawaj oba, bo to różne liczby wersjonujące różne komponenty.
- **Pułapka `-s` z przestrzenią Lab** — patrz przepis 11, zweryfikuj ręcznie przed użyciem w automatyzacji.
- **Limit: brak trybu informacyjnego o profilu** — do metadanych profilu (nazwa, data kalibracji, typ) zawsze `exiftool`, nie `transicc`.

## 6. Łączenie z innymi programami i weryfikacja wyniku

**Łańcuch kontroli koloru marki przed drukiem**: ustal wartość RGB koloru marki z brand booka → `transicc -i*sRGB -o PROFIL_DRUKARNI.icc -t1 -b` (kontrola liczbowa CMYK) → jeśli wynik akceptowalny, właściwa konwersja całego pliku: `gs -dPDFX -sColorConversionStrategy=CMYK -sOutputICCProfile=PROFIL_DRUKARNI.icc` → kontrola pliku wynikowego: `exiftool -ICC_Profile plik.pdf`.

**Łańcuch weryfikacji zestawu kolorów marki (paleta Nexus)**: zbuduj plik CGATS ze wszystkimi kolorami marki (tło Aurora, akcent Iris, teksty) → jedno wywołanie `transicc` wsadowo (przepis 5) → wynikowy CGATS zaimportuj z powrotem do arkusza (np. przez `yq`/`jq` po konwersji formatu, albo ręcznie) do dokumentacji „jak wygląda paleta marki po konwersji na CMYK”.

**Weryfikacja wyniku**:
- Sprawdzaj zawsze kod wyjścia (`$?`) — błędny profil/plik daje kod 1 i komunikat na tym samym strumieniu co poprawny wynik.
- Porównuj wynik `-t1` (kolorymetryczna względna, zachowuje kolory w gamucie) z `-t0` (percepcyjna) na tym samym kolorze — duża rozbieżność oznacza, że kolor jest blisko granicy gamutu docelowego urządzenia i wybór intencji renderowania będzie miał widoczny wpływ na wydruk.
- Do ostatecznej kontroli wizualnej zawsze wyrenderuj próbkę fizyczną/ekranową przez pełny łańcuch (nie tylko liczby z `transicc`) — profile ICC są modelami matematycznymi, rzeczywisty wydruk zależy też od podłoża, farby i kalibracji maszyny drukarskiej.

## 6a. Narzędzia plikowe LittleCMS – jpgicc, tificc, linkicc, psicc

Obok `transicc` pakiet LittleCMS 2.17 daje cztery polecenia w `/danaco/programy/bin`. Wszystkie przyjmują
opcje z wartością **bez odstępu** (`-i<profil>`, `-o<profil>`, `-t<n>`), a wywołane bez argumentów wypisują
użycie i kończą się kodem 0.

| Polecenie | Zadanie | Wywołanie (sprawdzone) |
|---|---|---|
| `jpgicc` | przelicza kolory zdjęcia JPEG między profilami ICC (intencja `-t`, jakość `-q`, czarny punkt `-b`, osadzenie profilu `-e`) | `jpgicc -i/usr/share/color/icc/sRGB.icc -o/usr/share/color/icc/ISOcoated_v2_bas.ICC -q95 zdjecie.jpg zdjecie-cmyk.jpg` |
| `tificc` | to samo dla TIFF, także 16-bitowego (RGB, CMYK, Lab) | `tificc -i/usr/share/color/icc/sRGB.icc -o/usr/share/color/icc/ISOcoated_v2_bas.ICC obraz.tif obraz-cmyk.tif` |
| `psicc` | z profilu ICC tworzy zasoby PostScript: `-i<profil>` daje CSA, `-o<profil>` daje CRD; plik wynikowy jest ostatnim argumentem, bez niego wynik idzie na stdout | `psicc -i/usr/share/color/icc/ISOcoated_v2_bas.ICC csa.ps` oraz `psicc -o/usr/share/color/icc/ISOcoated_v2_bas.ICC -t1 -b crd.ps` |
| `linkicc` | buduje profil device link z łańcucha profili (`-o<plik>`, `-t<n>`, `-b`, `-c<0..2>`) | `linkicc` (użycie); patrz uwaga niżej |

- **Wynik `jpgicc` i `tificc`** ma przestrzeń CMYK: `magick identify zdjecie-cmyk.jpg` pokazuje `8-bit CMYK`.
  Profile systemowe leżą w `/usr/share/color/icc` (sRGB, `ISOcoated_v2_bas.ICC` i inne).
  Wbudowany sRGB to `*sRGB`; bez `-i` wejście jest traktowane jako sRGB.
- **Wywołanie `psicc -i profil -o wynik.ps` jest błędne**: `-o` oznacza profil wyjściowy (CRD), a nie plik.
  Plik wynikowy podaje się na końcu.
- **Uwaga o `linkicc`**: na tym serwerze próby zbudowania profilu z dwóch profili (sRGB i `ISOcoated_v2_bas.ICC`,
  także CMYK na CMYK i z wbudowanym `*Lab`) kończą się komunikatem `Transform creation failed`.
  Do konwersji jednego pliku używa się więc `jpgicc` i `tificc`, a `linkicc` służy tu tylko do sprawdzenia
  składni opcji.
- Próby: `jpgicc 2>&1 | grep -q 'Little CMS'` i te same dla `tificc`, `linkicc`, `psicc` (kod 0).

## 7. Licencja

LittleCMS (silnik używany przez `transicc`): **licencja MIT** (Marti Maria Saguer i współautorzy) — wolna, komercyjna bez ograniczeń. Plik `COPYING` z pełnym tekstem nie jest dołączony do tej konkretnej instalacji pakietowej na serwerze; licencja projektu źródłowego (littlecms.com) jest publicznie udokumentowana jako MIT. Profile ICC użyte w testach (dołączone do Krity) mają własne, osobne warunki licencyjne producenta Krity/Elle Stone (profile „elle”, wolne do użytku ogólnego) — do pracy produkcyjnej z konkretną drukarnią używaj profilu dostarczonego przez tę drukarnię, z jej własnymi warunkami użycia.
