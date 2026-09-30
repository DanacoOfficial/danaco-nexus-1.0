---
name: lv2apply
description: Nakłada jedną wtyczkę audio w standardzie LV2 na plik dźwiękowy z wiersza poleceń, bez interfejsu graficznego — np. limiter, kompresor, korekcję wysokości dźwięku (pitch shift przez rubberband.lv2), wzmocnienie. Sięgaj po ten skill, gdy trzeba zastosować pojedynczy efekt LV2 do pliku WAV w automatycznym, bezokienkowym procesie (mastering podkładu, korekta wysokości głosu, test wtyczki przed użyciem w DAW). Działa niezawodnie tylko z prostszymi wtyczkami LV2 (podstawowe rozszerzenia rdzenia) — złożone wtyczki wymagające dodatkowych funkcji hosta (np. część wtyczek LSP z harmonogramem workera/wyświetlaczem inline) potwierdzono jako powodujące segfault tego minimalnego hosta; do nich użyj `carla` (pełny host wtyczek z oknem) zamiast `lv2apply`.
---

# lv2apply — nakładanie wtyczki LV2 na plik audio

## Do czego służy i mocne strony

`lv2apply` to bardzo prosty host LV2 z wiersza poleceń (część `lilv`/`lv2` narzędzi): wczytuje jedną
wtyczkę po jej URI, podaje na jej wejście cały plik audio, zapisuje wynik do drugiego pliku. Bez okna,
bez czasu rzeczywistego, bez sesji — jedno wywołanie = jedno przetworzenie. To właściwe narzędzie do
automatyzacji (skrypt/agent stosujący efekt do wielu plików w pętli), w przeciwieństwie do `carla`
(pełny host z GUI, do ręcznego ustawiania łańcucha efektów przez człowieka).

Mocne strony:
- **Zero konfiguracji sesji** — jedno polecenie, jeden efekt, jeden plik wejściowy/wyjściowy.
- **Parametry sterujące z linii poleceń** (`-c SYMBOL WARTOŚĆ`) — pełna automatyzacja bez GUI.
- **Współpracuje z dowolną wtyczką LV2 zainstalowaną na dysku** — na tym serwerze dostępne m.in.
  wtyczki LSP (`/danaco/programy/dzwiek/wtyczki/lsp-plugins/program`), Surge XT (`/danaco/programy/dzwiek/instrumenty/surge-xt/program`), rubberband.lv2
  (dostarczana z pakietu Shotcut), oraz zestaw wtyczek systemowych x42/Dragonfly/Calf/LSP w
  `/usr/lib/lv2` (`kdenlive` na tym serwerze nie jest zainstalowany, więc przykładowych wtyczek core
  `eg-amp`/`eg-sampler` z jego pakietu tu nie ma — patrz przepis 3 niżej po zamiennik).
- **Bardzo szybkie** dla krótkich i średnich plików — przetwarzanie offline, nie w czasie
  rzeczywistym, więc ograniczeniem jest tylko CPU, nie długość nagrania.

## Kiedy NIE używać i czym zastąpić

- **Złożone wtyczki wymagające dodatkowych funkcji hosta** (harmonogram pracy w tle „worker",
  wyświetlacz inline, GUI) — **potwierdzone testem na tym serwerze**: wtyczki LSP takie jak
  `limiter_mono` i `compressor_mono` (deklarujące `Optional Features:
  http://lv2plug.in/ns/ext/worker#schedule` i rozszerzenie `inlinedisplay#queue_draw`) kończą
  `lv2apply` błędem **Segmentation fault** (kod wyjścia 139) natychmiast po starcie, dla każdej
  testowanej wtyczki tej rodziny. Prostsze wtyczki LSP (bez tych rozszerzeń) mogą działać — zawsze
  testuj na małym pliku próbnym przed użyciem w procesie produkcyjnym. Do pełnego katalogu wtyczek
  LSP (limitery, kompresory wielopasmowe) użyj `carla` (host z GUI, `xvfb-run -a carla` bez ekranu)
  albo renderuj przez sesję DAW (`lmms`/Carla z zapisanym projektem).
- **Łańcuch wielu efektów naraz** — `lv2apply` obsługuje **jedną** wtyczkę na wywołanie; do łańcucha
  kilku efektów albo uruchom `lv2apply` kilka razy pod rząd (wyjście jednego jako wejście kolejnego),
  albo użyj `carla`/`pedalboard` (biblioteka Python w `python-dzwiek`, wspiera VST3 i łańcuchy).
- **Przetwarzanie w czasie rzeczywistym / na żywo** — `lv2apply` jest offline, przetwarza cały plik
  naraz, nie strumień.
- **Produkcja/miks wielościeżkowy** — to zadanie DAW (`lmms`, `carla`) albo `python-dzwiek`
  (`pedalboard` do programowego miksu), nie pojedynczego wywołania `lv2apply`.

## Uruchamianie na serwerze Danaco

Polecenie: `lv2apply` (plik wykonywalny w `/danaco/programy/bin`, jest w `PATH`). Zweryfikowana
wersja: uruchomienie bez argumentów pokazuje pełną składnię (brak flagi `--version` w praktyce
zwracającej numer — sam `lv2apply --help` wystarcza do potwierdzenia obecności i wersji API).

**Kluczowe dla działania**: `lv2apply` (jak każdy host LV2) szuka wtyczek przez zmienną środowiskową
`LV2_PATH` — **domyślnie pusta na tym serwerze**, więc bez jej ustawienia `lv2ls`/`lv2apply` nie
znajdą żadnej wtyczki. Ustaw ją na katalog(i) z pakietami `.lv2` rozdzielone dwukropkiem:
```bash
export LV2_PATH="/danaco/programy/dzwiek/wtyczki/lsp-plugins/program/lsp-plugins-1.2.35-Linux-x86_64/LV2:/danaco/programy/dzwiek/instrumenty/surge-xt/program/lib/lv2:/usr/lib/lv2"
```
(program `kdenlive` nie jest zainstalowany na tym serwerze — edytorem wideo z własnym bundlem LV2
rubberbanda jest `shotcut`, ścieżka w przepisie 4 niżej). Ogólnie: sprawdzaj aktualne położenie
dowolnego pakietu `.lv2` przez
`find /danaco/programy -maxdepth 5 -iname '*.lv2' -type d` zamiast zakładać stałą ścieżkę, bo katalog
nadrzędny (np. numer wersji LSP) może się zmienić przy aktualizacji programu.

`lv2apply` to lekki, natywny program, bez modeli AI, praca w pełni offline (poza samym wczytaniem
plików wtyczek z dysku), tylko CPU, bez okna.

## Przegląd opcji istotnych w praktyce

```
lv2apply [OPCJE] PLUGIN_URI
  -i PLIK_WEJSCIOWY
  -o PLIK_WYJSCIOWY
  -c SYMBOL WARTOSC     # ustaw parametr sterujący (można wielokrotnie, jeden -c na parametr)
  -V, --version
  -h, --help
```
- **Znajdowanie URI wtyczki i jej parametrów** — nie zgaduj: `lv2ls` (lista wszystkich URI widocznych
  przez `LV2_PATH`) i `lv2info URI` (pełny opis wtyczki: porty, symbole parametrów sterujących, ich
  zakres min/maks/domyślny, czy są przełącznikiem/enumeracją). Zawsze sprawdź `lv2info` przed użyciem
  nowej wtyczki — nazwa symbolu (`-c SYMBOL WARTOŚĆ`) musi dokładnie odpowiadać polu `Symbol:` z
  wyniku `lv2info`, nie nazwie wyświetlanej (`Name:`).
- **Kolejność argumentów**: URI wtyczki na końcu polecenia, flagi `-i`/`-o`/`-c` przed nim.
- **Kanały wejścia/wyjścia muszą pasować do wtyczki** — wtyczka `_mono` oczekuje pliku
  jednokanałowego, `_stereo` dwukanałowego; niedopasowanie liczby kanałów to częsta przyczyna błędu
  przy starcie (skonwertuj przez `ffmpeg -ac 1/2` przed użyciem).

## Przepisy krok po kroku (przetestowane na tym serwerze)

Katalog prób: `proby/` w katalogu tego skilla.

**1. Znalezienie dostępnych wtyczek**
```bash
export LV2_PATH="/danaco/programy/dzwiek/wtyczki/lsp-plugins/program/lsp-plugins-1.2.35-Linux-x86_64/LV2"
lv2ls | wc -l
```
Wynik próby: **198** wtyczek LSP widocznych po ustawieniu `LV2_PATH` na ten jeden katalog (bez
ustawienia zmiennej: **0** wtyczek — potwierdzony pierwszy, najważniejszy pułapka tego narzędzia).

**2. Opis parametrów wtyczki przed użyciem**
```bash
lv2info http://lsp-plug.in/plugins/lv2/limiter_mono | grep -A4 "Symbol:"
```
Wynik próby: pełna lista portów z symbolami (`th` = Threshold, zakres 0.004–1.0, domyślnie 1.0;
`smooth` = Knee smooth, zakres -48–0 dB, domyślnie -5) — dokładnie te symbole trzeba użyć w `-c`.

**3. Proste osłabienie sygnału (wtyczka core `eg-amp` NIE istnieje na tym serwerze — zamiennik `darc#mono`)**

Wtyczek core `eg-amp`/`eg-sampler` (przykłady LV2 dostarczane z Kdenlive) na tym serwerze nie ma —
`kdenlive` nie jest zainstalowany i nigdzie indziej tych bundli nie znaleziono (sprawdzone
`find /danaco/programy -iname 'eg-*.lv2'` i przegląd `/usr/lib/lv2` — brak). Najbliższy działający
odpowiednik w `/usr/lib/lv2` to `darc#mono` (x42-comp, kompresor mono) — ma prosty parametr
przedwzmocnienia `inputgain` w dB (symbol `inputgain`, zakres -10..+30, domyślnie 0), a przy
domyślnych `threshold`/`Ratio` (kompresja się nie włącza — sprawdzone: `inputgain 0` daje wynik
identyczny z plikiem wejściowym) działa jak zwykłe wzmocnienie/osłabienie:
```bash
export LV2_PATH="/usr/lib/lv2"   # wtyczki systemowe (x42, Dragonfly, LSP) - bez kdenlive, ktory nie jest instalowany na tym serwerze
lv2apply -i wejscie.wav -o cichszy.wav -c inputgain -6 http://gareus.org/oss/lv2/darc#mono
```
Wynik próby: zadziałało bezbłędnie (kod wyjścia 0). Weryfikacja przez `ffmpeg -af volumedetect`:
wejście `mean_volume: -6.0 dB / max_volume: -3.0 dB` → wyjście po `inputgain -6`:
`mean_volume: -11.9 dB / max_volume: -3.4 dB`. Średnia głośność spada wiernie o zadaną wartość (-5,9 dB;
referencyjne czyste wzmocnienie `ffmpeg -af volume=-6dB` na tym samym pliku daje -12,0 dB — różnica
0,1 dB, w granicach błędu pomiaru); szczyt (`max_volume`) spada dużo mniej (-3,0 → -3,4 dB), bo `darc`
to kompresor z obwiednią atak/release (atak domyślnie 10 ms), nie statyczny wzmacniacz — próbka na
samym początku pliku (gdzie akurat pada szczyt tego przebiegu) nie ma jeszcze w pełni „dogonionego"
`inputgain`. Do w pełni liniowego wzmocnienia bez tego efektu użyj `ffmpeg -af volume=…dB` (poza tym
skillem) — ten przepis demonstruje `-c` na działającej wtyczce, nie zastępuje `ffmpeg` do prostego
wzmocnienia.

**4. Zmiana wysokości dźwięku bez zmiany tempa (rubberband.lv2)**
```bash
export LV2_PATH="/danaco/programy/wideo/shotcut/program/app/usr/bin/lib/lv2"
lv2apply -i wejscie.wav -o wyzej.wav -c semitones 12 "http://breakfastquay.com/rdf/lv2-rubberband#mono"
```
Wynik próby: zadziałało bezbłędnie, plik wyjściowy tej samej długości (`duration=3.000000`, bez
zmiany czasu trwania — to specyfika rubberbanda: zmienia wysokość niezależnie od tempa). Dostępne
warianty URI: `#mono`, `#stereo` (wysoka jakość), `#r3mono`/`#r3stereo` (silnik R3, jeszcze wyższa
jakość), `#livemono`/`#livestereo` (niższe opóźnienie, do zastosowań zbliżonych do czasu
rzeczywistego).

**5. Test, że złożone wtyczki LSP powodują segfault (udokumentowana pułapka, nie próbuj bez obejścia)**
```bash
export LV2_PATH="/danaco/programy/dzwiek/wtyczki/lsp-plugins/program/lsp-plugins-1.2.35-Linux-x86_64/LV2"
lv2apply -i wejscie.wav -o test.wav http://lsp-plug.in/plugins/lv2/limiter_mono
echo "kod: $?"
```
Wynik próby: **Segmentation fault, kod wyjścia 139**, dla `limiter_mono` i `compressor_mono` (dwie
niezależnie przetestowane wtyczki tej samej rodziny). Nie trać czasu na debugowanie tego samego
błędu przy innych złożonych wtyczkach LSP — przejdź od razu do `carla`.

**6. Wielokrotne parametry w jednym wywołaniu**
```bash
lv2apply -i wejscie.wav -o wynik.wav -c semitones 3 -c formant 1 -c wetdry 0.8 \
  "http://breakfastquay.com/rdf/lv2-rubberband#mono"
```
Każdy `-c SYMBOL WARTOŚĆ` to osobna para flag — dla wtyczki z wieloma parametrami (jak rubberband:
`cents`, `semitones`, `octaves`, `crispness`, `formant`, `wetdry`) podaj tylko te, które chcesz
zmienić względem wartości domyślnej; pominięte zostają na `Default:` z `lv2info`.

**7. Łańcuch dwóch efektów przez dwa wywołania**
```bash
export LV2_PATH="/usr/lib/lv2"   # z przepisu 3: darc#mono (eg-amp nie istnieje na tym serwerze)
lv2apply -i wejscie.wav -o krok1.wav -c inputgain -6 http://gareus.org/oss/lv2/darc#mono
export LV2_PATH="/danaco/programy/wideo/shotcut/program/app/usr/bin/lib/lv2"
lv2apply -i krok1.wav -o krok2.wav -c semitones -2 "http://breakfastquay.com/rdf/lv2-rubberband#mono"
```
`LV2_PATH` można zmieniać między wywołaniami, jeśli kolejne efekty pochodzą z różnych bundli —
`lv2apply` odczytuje zmienną przy każdym starcie od nowa. Sprawdzone w piaskownicy: obie komendy
kodem wyjścia 0, `krok2.wav` tej samej długości co wejście (0,5 s).

**8. Weryfikacja liczby kanałów przed użyciem wtyczki stereo**
```bash
ffprobe -v error -show_entries stream=channels -of default=noprint_wrappers=1 plik.wav
```
Dopasuj wariant wtyczki (`_mono`/`_stereo`) do wyniku — niedopasowanie to częsta przyczyna błędu przy
starcie wtyczki (nie zawsze czytelny komunikat, czasem po prostu błąd inicjalizacji portu).

**9. Konwersja liczby kanałów przed przetworzeniem (gdy trzeba dopasować do wtyczki)**
```bash
ffmpeg -i stereo.wav -ac 1 mono.wav -y
lv2apply -i mono.wav -o wynik.wav -c th 0.3 http://lsp-plug.in/plugins/lv2/limiter_mono  # nadal segfault — patrz przepis 5
```
Nawet po dopasowaniu kanałów, złożone wtyczki LSP nadal kończą się segfaultem — problem nie leży w
niedopasowaniu kanałów, tylko w brakujących funkcjach hosta.

**10. Odsłuchowa/miernicza weryfikacja wyniku (zawsze po przetworzeniu)**
```bash
ffprobe -v error -show_entries format=duration,size -of default=noprint_wrappers=1 wynik.wav
ffmpeg -i wynik.wav -af volumedetect -f null - 2>&1 | grep volume
```
Standardowa weryfikacja: długość pliku (czy wtyczka nie ucięła/wydłużyła nagrania niespodziewanie),
poziom głośności przed/po (czy efekt zrobił to, czego oczekiwano — patrz przepis 3 jako wzorzec
ilościowej weryfikacji).

**11. Lista wtyczek z konkretnego katalogu bez zmiany globalnego `LV2_PATH` na stałe**
```bash
LV2_PATH="/danaco/programy/dzwiek/instrumenty/surge-xt/program/lib/lv2" lv2ls
```
Ustawienie zmiennej tylko na czas jednego polecenia (prefiks przed poleceniem) zamiast `export` —
czystsze w skryptach, gdy różne kroki potrzebują różnych bundli wtyczek.

**12. Sprawdzenie, czy wtyczka wymaga funkcji, których minimalny host nie zapewnia (diagnostyka przed próbą)**
```bash
lv2info URI 2>&1 | grep -A3 "Required Features\|Optional Features"
```
Jeśli `Optional Features` zawiera `worker#schedule` albo `inlinedisplay`, potraktuj to jako sygnał
ostrzegawczy — wtyczka może (nie zawsze musi, ale na tym serwerze u testowanych wtyczek LSP zawsze)
segfaultować w `lv2apply`. Dodatkowy sygnał ostrzegawczy (sprawdzony na tym serwerze): port typu
`http://lv2plug.in/ns/ext/atom#AtomPort` w wyniku `lv2info PORTY` — `lv2apply` go nie obsługuje wcale
(`error: Port N has unsupported type`, kod wyjścia 5, bez segfaultu), nawet gdy wtyczka nie deklaruje
`worker`/`inlinedisplay` (np. `http://gareus.org/oss/lv2/balance` ma tylko porty do komunikacji z GUI
jako `AtomPort`, bez żadnej z tych dwóch funkcji, i mimo to nie działa). Wtyczki bez portów `AtomPort`
i bez tych rozszerzeń (jak `darc#mono` — przepis 3, albo rubberband) działały niezawodnie.

## Jakość, wydajność, limity i pułapki

- **Pusty `LV2_PATH` = zero widocznych wtyczek, bez błędu** — `lv2ls` po prostu nic nie wypisze; to
  najczęstsza pierwsza pułapka, nie od razu oczywista jako „zła konfiguracja", a nie „brak wtyczek na
  serwerze" (wtyczki SĄ, tylko nieznalezione).
- **Segfault na złożonych wtyczkach LSP jest powtarzalny, nie losowy** — potwierdzony na dwóch
  niezależnych wtyczkach tej rodziny (`limiter_mono`, `compressor_mono`); traktuj to jako
  ograniczenie `lv2apply` jako minimalnego hosta, nie jako usterkę samych wtyczek LSP (te działają
  poprawnie w pełnych hostach jak `carla`/DAW).
- **Wydajność**: przetwarzanie offline, prędkość dużo wyższa niż czas rzeczywisty dla prostych
  wtyczek (3-sekundowy plik przetworzony natychmiastowo) — dla dłuższych plików narzut rośnie liniowo
  z długością nagrania, nie z ustawieniami wtyczki.
- **Jedna wtyczka na proces** — nie próbuj podawać kilku URI w jednym wywołaniu; to nieobsługiwane.

## Łączenie z innymi programami i weryfikacja wyniku

- **Z `ffmpeg`/`ffprobe`**: konwersja formatu/liczby kanałów przed, pomiar głośności
  (`volumedetect`) i parametrów (`duration`, `sample_rate`) po — standardowy wzorzec weryfikacji z
  przepisów 8–10.
- **Z `carla`**: gdy `lv2apply` segfaultuje na złożonej wtyczce, przejdź do `carla` (pełny host,
  `xvfb-run -a carla` bez ekranu) — obsługuje pełen zestaw funkcji LV2, kosztem większej złożoności
  konfiguracji sesji.
- **Z `pedalboard`** (w `python-dzwiek`): programowy łańcuch efektów w Pythonie jako alternatywa dla
  wielokrotnego wywoływania `lv2apply` — lepsze, gdy trzeba połączyć kilka efektów i sterować nimi z
  kodu, nie tylko z linii poleceń.
- **Weryfikacja wyniku**: zawsze kod wyjścia (0 = sukces, 139 = segfault złożonej wtyczki) **oraz**
  pomiar dźwiękowy (`ffmpeg -af volumedetect`, `ffprobe` na czas trwania) — sam brak błędu nie
  potwierdza, że efekt faktycznie coś zmienił w oczekiwany sposób.

## Hosty czasu rzeczywistego – jalv i carla-single

`lv2apply` przetwarza plik na plik. Gdy wtyczka ma działać na żywo (sterowanie MIDI, wejście i wyjście JACK),
używa się jednego z dwóch hostów, oba w `PATH` (`/danaco/programy/bin`). Każdy wymaga działającego serwera
JACK; bez niego kończą się błędem (`Failed to init engine` w `carla-single`, brak klienta JACK w `jalv`).

- **`jalv`** – minimalny host jednej wtyczki LV2 (URI albo preset), z oknem albo w konsoli (`-i`).
  Wersja: `jalv --version` wypisuje `jalv 1.8.0`, ale kończy się kodem 81 – próba:
  `jalv --version 2>&1 | grep -q 'jalv 1'` (kod 0). Uruchomienie: `jalv -i URI_WTYCZKI`.
- **`carla-single`** – ta sama rola dla wielu formatów (LV2, VST2, VST3, LADSPA, DSSI, SF2), składnia
  `carla-single [architektura] format nazwa-albo-URI [etykieta]`, np. `carla-single lv2 URI_WTYCZKI`.
  Bez argumentów wypisuje użycie i obsługiwane formaty (`timeout 10 carla-single` – kod 0, zawiera „Possible archs”).
- **Serwer JACK bez karty dźwiękowej**: `jackd -d dummy -r 48000 -p 1024 &` (na serwerze bez uprawnień do
  planowania czasu rzeczywistego pojawiają się ostrzeżenia „Cannot use real-time scheduling”, nie przeszkadzają).
  Przed hostem ustawia się `JACK_NO_AUDIO_RESERVATION=1`.
- **Wybór URI**: `lv2ls` (lista) i `lv2info URI` (porty, zakresy). `jalv` widzi te same wtyczki co `lv2ls`
  bez ustawiania `LV2_PATH` (na serwerze 360 sztuk). `carla-single` samo nie przeszukuje katalogu
  `/usr/lib/x86_64-linux-gnu/lv2` (tam leżą wtyczki Calf), więc dla niego ustawia się
  `LV2_PATH=/usr/lib/lv2:/usr/lib/x86_64-linux-gnu/lv2`; bez tego kończy się `Failed to find the requested plugin`.
- **Próba na tym serwerze** (`jackd -d dummy` w tle):
  `timeout 8 jalv -i http://calf.sourceforge.net/plugins/Reverb` i
  `LV2_PATH=/usr/lib/lv2:/usr/lib/x86_64-linux-gnu/lv2 timeout 8 carla-single lv2 http://calf.sourceforge.net/plugins/Reverb`
  ładują wtyczkę i działają do przerwania (kod 124 z `timeout` oznacza, że host żył, aż upłynął czas).
  Bez serwera JACK `carla-single` kończy się komunikatem `Failed to init engine`.
- Do obróbki wsadowej plików bez JACK zostaje `lv2apply` (osobno, w całym skillu wyżej).

## Pliki tymczasowe i cache

- **Wejście i wynik WAV do `$TMPDIR`** = `/danaco/cache/konta/admin/tmp` albo katalogu projektu; NIGDY
  do `~` (0750). lv2apply jest bezstanowy — czyta WAV, pisze WAV.
- **lv2apply działa OFFLINE, bez JACK i bez okna** — to jego zaleta nad `jalv`/`carla` (wymagają JACK/
  okna). Do wsadowej obróbki plików to właściwy wybór.
- **Wtyczki LV2 są w systemie** (360 sztuk, `lv2ls`); lv2apply je czyta, nic nie instaluje. Duże serie
  WAV sprzątaj po obróbce (dysk 91–92%).
- **Jedna wtyczka na wywołanie** — dla łańcucha efektów łącz wywołania (`lv2apply ... | ...` przez pliki
  pośrednie) albo użyj hosta z łańcuchem (carla); pliki pośrednie w `$TMPDIR`.

## Błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| `error: Port 0 has unsupported type` | wtyczka ma port CV/atom, którego lv2apply nie obsługuje (np. x42 fat1, LSP limiter/comp, dpl, fil4, Dragonfly) | użyj wtyczki działającej z lv2apply (Calf Compressor/Limiter/Reverb, x42 darc, rubberband) albo hosta `jalv`/`carla` |
| nie wiadomo, jaki parametr ustawić | nieznane porty kontrolne wtyczki | `lv2info URI` — pokazuje porty, zakresy, presety PRZED użyciem |
| `-c parametr wartość` nie działa | zła nazwa portu kontrolnego (symbol) | sprawdź dokładny symbol portu w `lv2info`; nazwa musi się zgadzać |
| brak wtyczki (URI nie znaleziony) | literówka URI / wtyczka nieinstalowana | `lv2ls`/`lv2ls -n` (nazwy) do znalezienia właściwego URI |
| efekt nienałożony/cisza | zły plik wejściowy / kanały niezgodne z wtyczką (mono vs stereo) | dopasuj kanały (`sox ... channels`); wtyczka mono vs stereo |
| potrzeba łańcucha efektów | lv2apply nakłada JEDNĄ wtyczkę | łącz wywołania przez pliki pośrednie albo `carla` (łańcuch, okno) |
| potrzeba pracy w czasie rzeczywistym | lv2apply jest wsadowy (plik→plik) | `jalv` (wymaga JACK) do realtime/interaktywnie |
| `Permission denied` przy zapisie | zapis do `~` (0750) | `-o "$TMPDIR/..."` |

## Checklista

1. `export TMPDIR=/danaco/cache/konta/admin/tmp`; WAV wejścia i wyniku tam, nie w `~`.
2. Znajdź wtyczkę: `lv2ls`/`lv2ls -n`; szczegóły portów/parametrów: `lv2info URI`.
3. Sprawdź, czy wtyczka DZIAŁA z lv2apply (Calf/x42 darc/rubberband OK; fat1/LSP limiter/dpl/fil4/
   Dragonfly → „unsupported port type").
4. Parametry przez `-c symbol wartość` (symbol dokładnie z `lv2info`).
5. Kanały wejścia zgodne z wtyczką (mono vs stereo) — `sox ... channels` w razie potrzeby.
6. Jedna wtyczka na wywołanie; łańcuch → pliki pośrednie w `$TMPDIR` albo `carla`.
7. lv2apply offline/bez okna; realtime/interaktywnie → `jalv` (JACK).
8. Weryfikacja: `soxi -D`/`sox -n stat` na wyniku, odsłuch (czy efekt słyszalny, brak przesteru).
9. Duże serie: sprzątaj WAV pośrednie (dysk 91–92%).
10. Dla masteringu/precyzyjnych efektów rozważ `pedalboard` (python-dzwiek) — lv2apply to prosty host.

## Ścieżka nauki

1. **Znajdź i poznaj wtyczkę.** `lv2ls -n` (lista), `lv2info URI` (porty/parametry) — zawsze przed
   użyciem. 360 wtyczek na serwerze.
2. **Nałóż efekt.** `lv2apply -i in.wav -o out.wav URI` (zweryfikowane: Calf Compressor, x42 darc);
   `-c symbol wartość` na parametry.
3. **Które działają.** Sekcja/rejestr: Calf/x42 darc/rubberband OK; część pada „unsupported port type"
   (CV/atom) — poznaj tę granicę.
4. **Łańcuch i realtime.** Jedna wtyczka/wywołanie → pliki pośrednie; `jalv` (JACK) do realtime,
   `carla` do łańcucha z oknem.
5. **Weryfikacja.** `sox -n stat`/odsłuch — czy efekt słyszalny, bez przesteru.
6. **Integracja.** `sox`/`ffmpeg` (przygotowanie WAV, kanały), `python-dzwiek`/`pedalboard` (efekty
   wyższego poziomu), `lv2info`/`lv2ls` (rozeznanie).
7. **Granice.** lv2apply to prosty, wsadowy host jednej wtyczki bez okna — do złożonego miksu/masteringu
   użyj pełnego hosta albo `pedalboard`.

## Licencja

`lv2apply` (część projektu `lilv`/`lv2`) — licencja ISC/MIT-podobna, open source, bez ograniczeń
komercyjnych. Same wtyczki mają własne, osobne licencje: LSP Plugins — LGPL-3.0 (open source);
Surge XT — GPL-3.0 (open source); rubberband.lv2 (Breakfast Quay Rubber Band) — **GPL-2.0-or-later w
wersji open source, dostępna też licencja komercyjna od autora** — sprawdź warunki przed użyciem w
produkcie komercyjnym rozprowadzanym poza serwerem Danaco (np. wbudowanym w dostarczany klientowi
produkt), samo wewnętrzne przetwarzanie na serwerze nie podlega tym ograniczeniom.
