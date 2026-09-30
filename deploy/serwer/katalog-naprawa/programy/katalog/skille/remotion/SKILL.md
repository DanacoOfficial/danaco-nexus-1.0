---
name: remotion
description: >
  Tworzenie wideo z kodu React (animacje, wideo programistyczne, generowane automatycznie materiały)
  poleceniem `remotion` na serwerze Danaco Nexus. Użyj tego skilla, gdy trzeba: wyrenderować
  kompozycję React do pliku MP4/WebM/GIF (`remotion render`), wygenerować pojedynczą klatkę/miniaturę
  (`remotion still`), sprawdzić dostępne kompozycje w projekcie (`remotion compositions`), sparametryzować
  render danymi (np. tekst, liczby, kolory z zewnętrznego źródła przez `--props`), wyeksportować
  sekwencję klatek PNG do dalszej obróbki, albo zdiagnozować pobieranie własnej przeglądarki Chrome
  Headless Shell przez Remotion (osobnej od tej używanej przez `playwright`/`lighthouse`). Sięgaj po
  ten skill, gdy zadanie to „wideo z danych/szablonu" — napisy z animacją, karty produktowe jako
  krótkie klipy, zestawienia liczbowe jako animowana grafika — czyli programistyczne generowanie
  wideo, różne od montażu gotowego materiału (to `ffmpeg`/`kdenlive`/`shotcut`) i od animacji
  matematycznej (to `manim`).
---

# Remotion na serwerze Danaco Nexus

> **Aktualizacja 30.09.2026.** Polecenie `remotiond` (wariant dla Deno) usunięto z katalogu programów: pod Deno CLI kończy się błędem `require is not defined`, a po obejściu – brakiem natywnego modułu rspack. Używaj `remotion` (Node) albo `remotionb` (Bun).

## 1. Do czego to służy

Remotion pozwala pisać wideo jako komponenty React: każda klatka to wynik wyrenderowania komponentu
dla danego numeru klatki (`useCurrentFrame()`), animacje to zwykłe funkcje matematyczne czasu
(`interpolate`, `spring`), dane wejściowe (tekst, liczby, obrazy) przekazuje się jako properties
komponentu — więc jedno "szablonowe" wideo można wygenerować w wielu wariantach danych bez ręcznej
pracy montażowej. To narzędzie programistyczne, nie edytor wizualny — pełna kontrola przez kod, dobre
do automatyzacji (np. wygenerowanie 50 krótkich klipów produktowych z danych CSV/bazy).

**Mocne strony:** pełna moc Reactu/CSS/JS do animacji (nie ograniczony zestaw efektów jak w edytorze
GUI), parametryzacja danych przez `--props` bez zmiany kodu, szybki render na CPU (zweryfikowano: 60
klatek 640×360 w **2,2–2,8 s**), wiele formatów wyjścia z jednej kompozycji (MP4, WebM, GIF, sekwencja
PNG, pojedyncza klatka), pakiety dodatkowe w szablonie Danaco (`@remotion/captions`, `@remotion/lottie`,
`@remotion/three`, `@remotion/transitions`) rozszerzające możliwości o napisy, animacje Lottie, grafikę
3D, przejścia.

**Kiedy NIE używać / czym zastąpić:**
- Do montażu istniejącego materiału wideo (cięcie, łączenie klipów, korekcja koloru nagranego
  materiału) — to `ffmpeg`/`kdenlive`/`shotcut`/`melt`; Remotion renderuje wideo **z kodu**, nie
  edytuje istniejących nagrań (choć może je **wkomponować** jako warstwę przez `<Video>`/`<OffthreadVideo>`).
- Do animacji matematycznych/wykresów edukacyjnych — to `manim`/`manimce`, ma dedykowane prymitywy do
  wizualizacji matematycznej; Remotion jest ogólnym narzędziem do wideo z UI/danych, nie
  specjalizowanym w matematyce.
- Do prostego renderowania HTML jako wideo bez potrzeby logiki komponentowej/animacji klatka-po-klatce
  — `hyperframes` (wymieniony w rejestrze jako „wideo jako HTML") może być prostszym punktem wejścia
  dla bardzo prostych przypadków; Remotion ma sens, gdy potrzebna jest pełna kontrola przez React.
- Do generowania animacji z gotowych plików Lottie/After Effects bez potrzeby dodatkowej logiki —
  rozważ bezpośrednie odtworzenie przez inne narzędzie, jeśli sam plik Lottie wystarcza; Remotion +
  `@remotion/lottie` ma sens, gdy trzeba połączyć animację Lottie z dynamicznymi danymi/innymi
  elementami sceny.

## 2. Wersja i uruchamianie na serwerze Nexusa

Ścieżka na serwerze testowym: `/danaco/programy/kod/node/bin/remotion`. Zweryfikowana wersja
(28.09.2026): **@remotion/cli 4.0.524**. Warianty `remotionb`/`remotiond` (też w `node/bin`) to
prawdopodobnie alternatywne punkty wejścia/skróty tej samej dystrybucji — sprawdź `--help` każdego
przed użyciem, jeśli zadanie wymaga specyficznego z nich; główny, udokumentowany tu `remotion`
wystarcza do wszystkich przetestowanych przypadków.

**Katalog:** CLI leży razem z ekosystemem node, pod `/danaco/programy/kod/node/bin/remotion`.
Osobno: **szablon projektu** z pre-zainstalowanymi pakietami Remotion, pod
`/danaco/programy/wideo/remotion/szablon`. Ten szablon zawiera gotowy, ciężki `node_modules`
(**534 MB**, wszystkie pakiety `@remotion/*` używane w projektach Danaco) — **kopiuj go**, zamiast
instalować od zera przez `npm install` (oszczędza czas i ruch sieciowy).

**KRYTYCZNA, ZWERYFIKOWANA NA TYM SERWERZE ZASADA PRACY Z SZABLONEM — NIGDY nie pracuj bezpośrednio
w `node_modules` szablonu ani przez dowiązanie symboliczne do niego.** Przy pierwszym renderze/
listowaniu kompozycji Remotion **pobiera własną, dedykowaną przeglądarkę** Chrome Headless Shell
(~92 MB, inną niż ta używana przez `playwright`/`lighthouse`) i zapisuje ją w
`node_modules/.remotion/`, oraz cache bundlowania w `node_modules/.cache/webpack/` (dodatkowo
**~158 MB** po jednym renderze). **Zweryfikowano bezpośrednio na tym serwerze:** dowiązanie
symboliczne `node_modules` do oryginalnego szablonu spowodowało zapisanie **220+ MB** wewnątrz
`/danaco/programy/wideo/remotion/szablon/node_modules/` — naruszenie zasady „nie zmieniaj niczego w
`/danaco/programy`" (naprawione przez usunięcie tych katalogów). **Zawsze KOPIUJ** `node_modules` do
katalogu roboczego zadania (`cp -r /danaco/programy/wideo/remotion/szablon/node_modules
katalog-roboczy/node_modules` — zweryfikowano: kopia 534 MB zajęła **2,4 s**, prawdopodobnie dzięki
twardym dowiązaniom/reflink na tym systemie plików), nigdy nie linkuj ani nie pracuj bezpośrednio w
katalogu szablonu.

**Warunki pracy:** bez okna (render headless, Chrome uruchamiany wewnętrznie przez Remotion), tylko
CPU. Sieć: **tylko przy pierwszym renderze w danej kopii `node_modules`** (pobranie Headless Shell) —
kolejne renderowania w tej samej skopiowanej kopii są w pełni offline.

## 3. Przegląd poleceń istotnych w praktyce

| Polecenie | Działanie |
|---|---|
| `remotion compositions plik-wejsciowy` | Wypisuje dostępne kompozycje (id, fps, rozdzielczość, liczba klatek) zdefiniowane w projekcie — pierwszy krok, żeby poznać strukturę nieznanego projektu Remotion. |
| `remotion render wejście id-kompozycji wyjście.mp4` | Renderuje pełne wideo. |
| `remotion still wejście id-kompozycji wyjście.png --frame=N` | Renderuje pojedynczą klatkę (miniatura, podgląd, obraz statyczny z animowanej kompozycji). |
| `remotion studio wejście` | Uruchamia interaktywne studio w przeglądarce (podgląd na żywo z edycją) — **wymaga wyświetlacza/portu dostępnego z zewnątrz**, na serwerze bez interaktywnej sesji mało przydatne; do podglądu preferuj `still`/render krótkiego fragmentu. |
| `--props='{"klucz":"wartość"}'` | Nadpisuje `defaultProps` kompozycji danymi z zewnątrz — kluczowy mechanizm do generowania wariantów tego samego szablonu wideo z różnych danych. |
| `--frame=N` | Z `still` — który numer klatki wyrenderować. |
| `--sequence` | Zamiast wideo, eksportuje sekwencję klatek PNG do podanego **katalogu** (nie pliku — patrz pułapka w przepisie 6). |
| `--codec h264\|vp8\|vp9\|gif\|prores` | Kodek/format wyjściowy. |
| `--crf N` | Stała jakość (Constant Rate Factor) dla kodeków h264/vp9 — niższa wartość = wyższa jakość i większy plik (typowo 18–28, domyślna wartość Remotion jest rozsądnym kompromisem). |
| `--concurrency N` | Liczba równoległych wątków/kart renderowania — na współdzielonym serwerze ogranicz jawnie, żeby nie zająć całego CPU kosztem innych zadań. |
| `--jpeg-quality N` | Jakość pośrednich klatek JPEG podczas renderu (wpływa na jakość końcową i szybkość). |
| `--log=verbose` | Szczegółowe logi — do diagnostyki, gdy render się nie udaje bez jasnego powodu. |
| `remotion bundle wejście` | Tworzy bundle do wdrożenia na Remotion Lambda/serwer HTTP — poza zakresem typowej pracy na tym serwerze (renderowanie lokalne), wymieniony dla kompletności. |

## 4. Przepisy krok po kroku (przetestowane 28.09.2026)

Katalog prób: `.../skille/remotion/proby/projekt/`, `node_modules` **skopiowany** (nie linkowany!) z
`/danaco/programy/wideo/remotion/szablon/node_modules`, prosta kompozycja `Powitanie` (2 s, 30 fps, tekst z
animacją pojawienia się przez `interpolate`).

**1. Przygotowanie projektu — kopiowanie szablonu (NIGDY symlink, patrz sekcja 2).**
```bash
cp -r /danaco/programy/wideo/remotion/szablon/node_modules katalog-roboczy/node_modules
cp /danaco/programy/wideo/remotion/szablon/package.json katalog-roboczy/package.json
```
Wynik próby: kopia 534 MB w 2,4 s.

**2. Lista kompozycji w projekcie (pierwszy render pobiera Headless Shell).**
```bash
remotion compositions src/index.jsx
```
Wynik próby: **6,5–7 s** za pierwszym razem w nowej kopii `node_modules` (bundlowanie kodu ~3,5 s +
pobranie Chrome Headless Shell 91,9 MB), wynik:
```
Powitanie    30      640x360        60 (2.00 sec)
```
Kolejne uruchomienia w tej samej kopii nie pobierają już przeglądarki ponownie (cache w
`node_modules/.remotion/`).

**3. Pełny render do MP4.**
```bash
remotion render src/index.jsx Powitanie wynik.mp4
```
Wynik próby: **2,8 s**, plik 44,8 KB, zweryfikowany przez `ffprobe`: kodek `h264`, 640×360, czas
trwania dokładnie `2.000000` s (zgodnie z `durationInFrames=60` przy `fps=30`) — zawsze sprawdzaj
`ffprobe` po renderze, żeby potwierdzić zgodność parametrów z oczekiwaniami (rozdzielczość, czas
trwania, kodek), nie tylko obecność pliku.

**4. Pojedyncza klatka/miniatura.**
```bash
remotion still src/index.jsx Powitanie miniatura.png --frame=30
```
Wynik próby: 1,9 s, PNG 14 KB (klatka w połowie animacji, po zakończeniu efektu pojawienia się przy
`frame=30` wobec interpolacji trwającej do klatki 20). Użyj do szybkiego podglądu wyglądu bez
renderowania całego wideo, albo jako miniatura/okładka do wygenerowanego materiału.

**5. Parametryzacja danymi zewnętrznymi — ten sam szablon, inny tekst.**
```bash
remotion render src/index.jsx Powitanie wynik-pl.mp4 --props='{"tekst":"Witaj Danaco"}'
```
Wynik próby: 2,2 s, plik 37,9 KB (mniejszy niż domyślny wariant — krótszy tekst renderuje się do
mniejszego pliku h264). To kluczowy mechanizm do masowej generacji wariantów: ta sama kompozycja,
wywoływana wielokrotnie z różnym JSON-em w `--props` (np. z pętli powłoki nad danymi z CSV/bazy
projektu klienta), daje serię spersonalizowanych klipów bez pisania nowego kodu za każdym razem.

**6. Sekwencja klatek PNG do dalszej obróbki (np. dalsza kompozycja w innym narzędziu).**
```bash
remotion render src/index.jsx Powitanie klatki --sequence
```
**Zweryfikowana pułapka:** podanie ścieżki z rozszerzeniem (`klatki.png` zamiast `klatki`) kończy się
błędem: „The output directory of the image sequence cannot have an extension. Got: png" — dla
`--sequence` ostatni argument to **katalog docelowy**, nie wzorzec nazwy pliku. Wynik po poprawce:
katalog `klatki/` z 60 plikami `element-00.png` … `element-59.png` w 2,5 s.

**7. Inny format/kodek wyjściowy (WebM zamiast MP4).**
```bash
remotion render src/index.jsx Powitanie wynik.webm --codec=vp8
```
Wynik: 1,7 s, plik 61,1 KB (większy niż odpowiadający mu MP4 h264 dla tej samej treści — VP8 przy
domyślnych ustawieniach jakości nie zawsze daje mniejszy plik niż h264 dla krótkich, prostych klipów;
zawsze porównaj rozmiar dla konkretnego materiału zamiast zakładać, który kodek jest „lepszy" z
góry).

**8. Kontrola jakości i ograniczenie współbieżności na współdzielonym serwerze.**
```bash
remotion render src/index.jsx Powitanie wynik-crf.mp4 --crf=18 --concurrency=2
```
Wynik: 2,8 s, plik identycznego rozmiaru jak domyślny render w tym prostym przypadku (materiał
testowy zbyt prosty, żeby CRF miał zauważalny wpływ na rozmiar) — dla realnego, złożonego materiału
(gradient, zdjęcia, tekstury) różnica CRF 18 vs domyślne będzie znacznie bardziej widoczna w rozmiarze
pliku. `--concurrency=2` ogranicza liczbę równoległych workerów renderujących — ustaw jawnie na
współdzielonym serwerze produkcyjnym (ograniczone miejsce na dysku, inne usługi), żeby nie zająć całego CPU.

## 5. Jakość, wydajność, pułapki

**Wydajność na CPU:** dla prostego materiału testowego (2 s, 640×360, jeden animowany element
tekstowy) cały cykl render to 1,7–2,8 s, z czego bundlowanie kodu (jednorazowe per uruchomienie CLI,
cache'owane) to znaczna część czasu przy pierwszym wywołaniu. Dla dłuższych/bardziej złożonych
kompozycji (więcej elementów, wyższa rozdzielczość, dłuższy czas trwania) czas rośnie proporcjonalnie
do liczby klatek i złożoności renderowania każdej z nich — dla materiałów produkcyjnych (pełny HD,
15–30 s) stosuj `nice -n 19`/`timeout` zgodnie z ogólną zasadą dla cięższych zadań, i rozważ
ograniczenie `--concurrency`.

**Typowe błędy i naprawa:**
- Zapisywanie **jakichkolwiek** danych do `/danaco/programy/wideo/remotion/szablon` (przez symlink albo
  pracę bezpośrednio w tym katalogu) — **zawsze kopiuj** `node_modules`/`package.json` do katalogu
  roboczego zadania przed pierwszym renderem (patrz krytyczna zasada w sekcji 2).
- `--sequence` z rozszerzeniem w ścieżce wyjściowej — błąd jawny, patrz przepis 6; podawaj **nazwę
  katalogu**, nie wzorzec pliku.
- Nieoczekiwanie długi pierwszy render w nowej kopii `node_modules` — to pobieranie Headless Shell
  (~92 MB) i bundlowanie kodu (jednorazowe), nie błąd; kolejne renderowania w tej samej kopii są
  szybsze.
- Wideo z animacją, która nie zdążyła się zakończyć/zacząć w oczekiwanym momencie — sprawdź zakresy
  klatek w `interpolate()` względem `durationInFrames`/`fps` kompozycji; użyj `still --frame=N` do
  szybkiego sprawdzenia konkretnej klatki bez renderowania całego wideo za każdą korektą.

**Poziom jakości:** dla materiałów marki Danaco (nie kiczowate/płaskie, jak wymaga standard jakości
serwera) korzystaj z pakietów dodatkowych zainstalowanych już w szablonie
(`@remotion/transitions` dla płynnych przejść zamiast twardych cięć, `@remotion/motion-blur` dla
naturalniejszego ruchu, `@remotion/google-fonts` dla spójnej typografii marki) zamiast pisać animacje
od podstaw bez tych narzędzi — szablon Danaco już je zawiera właśnie po to, żeby nie odtwarzać tej
pracy w każdym projekcie od nowa.

## 6. Łączenie z innymi programami i weryfikacja wyniku

Po wyrenderowaniu MP4/WebM: `ffprobe` do potwierdzenia parametrów technicznych (czas trwania, kodek,
rozdzielczość — jak w przepisie 3), `ffmpeg` do dalszej obróbki jeśli potrzebna (np. dołączenie
ścieżki audio z lektora wygenerowanego przez narzędzia z `python-lektor-*`, konwersja formatu pod
konkretną platformę social media). Dla sekwencji PNG (`--sequence`) dalsza obróbka może iść przez
`ffmpeg` (złożenie z powrotem w wideo z inną klatkażą) albo `gifski` (animowany GIF wysokiej jakości z
sekwencji klatek). Weryfikacja wyniku: `ffprobe`/`mediainfo` dla parametrów technicznych, wizualny
podgląd przez `still` na kilku reprezentatywnych klatkach przed pełnym renderem długiego materiału
(tańsze niż renderowanie całości i dopiero wtedy zauważenie błędu).

## 7. Licencja

Remotion: **licencja niekomercyjna dla większości zastosowań** — Remotion Company License wymaga
płatnej licencji komercyjnej dla firm powyżej pewnego progu przychodu/wielkości zespołu (indywidualni
twórcy i małe zespoły mogą korzystać bezpłatnie, ale warunki się zmieniają między wersjami —
**zawsze zweryfikuj aktualne warunki licencji Remotion przed użyciem w projekcie komercyjnym
klienta**, nie zakładaj automatycznie darmowego użycia komercyjnego jak przy pakietach MIT/Apache w
pozostałej części tego zestawu narzędzi). Pakiety pomocnicze w ekosystemie `@remotion/*` mogą mieć
własne, dodatkowe warunki — sprawdzaj indywidualnie przy każdym nowo dodawanym pakiecie.

## 8. Materiały uzupełniające

`references/wzorce-animacji-i-danych.md` — pogłębiony przegląd wzorców animacji w Remotion
(`interpolate`, `spring`, sekwencjonowanie przez `<Series>`/`<Sequence>`), masowej generacji wariantów
wideo z danych (pętla po CSV/bazie danych projektu), oraz wykorzystania dodatkowych pakietów
zainstalowanych w szablonie Danaco (napisy, Lottie, 3D, przejścia).
