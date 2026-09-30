---
name: wiedza
description: Klient wiersza poleceń Hugging Face Hub (`hf`, dawniej `huggingface-cli`) — pobieranie i zarządzanie modelami/zbiorami danych z Hugging Face, przegląd lokalnego cache modeli (który na tym serwerze trzyma dziesiątki gigabajtów wag — Whisper, MusicGen, HTDemucs, Stable Audio i inne), sprawdzanie metadanych repozytorium bez pobierania całości. Sięgaj po ten skill zawsze, gdy trzeba pobrać/zaktualizować model albo zbiór danych z Hugging Face, sprawdzić co już jest w lokalnym cache (żeby nie pobierać ponownie tego, co jest na dysku), pobrać tylko pojedynczy plik z repozytorium zamiast całości, albo wymusić tryb w pełni offline. UWAGA — na tym serwerze programy AI (whisperx, python-wiedza i inne) czytają modele z `HF_HOME=/danaco/programy/modele/muzyka/hf`, NIE z domyślnej lokalizacji `hf` — zawsze ustawiaj `HF_HOME` jawnie, inaczej `hf cache list`/`hf download` operuje na innym, pustym/nieużywanym katalogu cache.
---

# wiedza (hf — klient Hugging Face Hub)

> **Aktualizacja 30.09.2026.** Polecenie `huggingface-cli` usunięto z katalogu programów: w `huggingface_hub` 1.x wypisuje tylko podpowiedź i kończy się kodem 1. Używaj `hf`.

## 1. Do czego służy, mocne strony, kiedy NIE używać

`hf` to oficjalny klient wiersza poleceń Hugging Face Hub — centralnego repozytorium modeli uczenia
maszynowego, zbiorów danych i „spaces” (demo aplikacji). To NIE jest samo uruchamianie modeli — `hf`
zarządza WYŁĄCZNIE pobieraniem/wysyłaniem/przeglądaniem plików repozytoriów; faktyczne uruchomienie
modelu (inferencja) robią biblioteki typu `transformers`/`faster-whisper`/`diffusers` w odpowiednim
środowisku Python (`python-wiedza` i pokrewne). Wersja na serwerze: **1.31.0** (`hf --version`;
starsza nazwa polecenia `huggingface-cli` nadal działa jako alias tego samego programu).

**Mocne strony:**
- **Przegląd lokalnego cache bez ręcznego przeszukiwania katalogów** (`hf cache list`) — sprawdzone w
  próbie: 14 repozytoriów, **15,9 GB** na dysku (Whisper medium 1,5 GB, MusicGen 2,4 GB, Stable Audio
  2× 3,5 GB, HTDemucs, pyannote i inne) — kluczowe narzędzie do świadomego zarządzania miejscem na
  dysku zajętym w 91–92%, zamiast zgadywania, co faktycznie zajmuje przestrzeń.
- **Pobranie pojedynczego pliku zamiast całego repozytorium** — sprawdzone: pobranie samego `config.json`
  (kilkaset bajtów) zamiast całego modelu (dziesiątki MB) w 0,34 s — oszczędza czas i dysk, gdy potrzebny
  jest tylko fragment (np. sama konfiguracja/tokenizer bez wag).
- **Metadane repozytorium bez pobierania** (`hf models info`) — sprawdzone: pełny opis modelu (typ,
  liczba parametrów, licencja, lista plików) jako JSON, zero transferu wag.
- **Twardy tryb offline** (`HF_HUB_OFFLINE=1`) — sprawdzone: przy tej zmiennej narzędzie NIE próbuje
  nawet sprawdzić dostępności repozytorium w sieci, tylko natychmiast zwraca czytelny błąd, jeśli danych
  nie ma lokalnie — bezpieczny bezpiecznik do skryptów, które mają nigdy nie sięgać do sieci.
- **Praca bez logowania** dla repozytoriów publicznych, niebramkowanych (sprawdzone: pobranie
  `hf-internal-testing/tiny-random-bert` zadziałało bez tokenu, z ostrzeżeniem o niższych limitach
  zapytań dla żądań anonimowych — akceptowalne dla pojedynczych, rzadkich operacji).

**Kiedy NIE używać / czym zastąpić:**
- **Do faktycznego uruchomienia/inferencji modelu** — `hf` tylko pobiera pliki; do uruchomienia modelu
  użyj właściwego środowiska/programu (`whisperx` dla transkrypcji, `python-wiedza`/`transformers` dla
  modeli językowych/klasyfikacji, `diffusers-cli` dla generowania obrazu itd. — każde ma swój skill).
- **Do pobierania dużych modeli „na wszelki wypadek”** — zgodnie z zasadami serwera (dysk zajęty
  w 91–92%, zakaz pobierania dużych modeli bez wyraźnej potrzeby zadania) — zawsze najpierw `hf cache
  list`/`hf models info`, żeby sprawdzić, czy potrzebny model już jest na dysku, zanim rozważysz pobranie.
- **Do modeli bramkowanych (gated) bez tokenu i bez wcześniejszej akceptacji licencji** — repozytoria
  wymagające akceptacji warunków (np. niektóre modele Meta/Mistral) zwrócą błąd dostępu bez `hf auth
  login` i tokenu z odpowiednimi uprawnieniami — to świadoma decyzja licencyjna właściciela repozytorium,
  nie błąd narzędzia.
- **Do zarządzania zbiorami danych/kodem repozytorium git w typowy sposób** — `hf` ma własne polecenia
  (`hf repos`, `hf datasets`) nakładające się częściowo z `git`/`git-lfs`, ale repozytoria Hugging Face
  bywają też zwykłymi repozytoriami git-lfs — do zaawansowanej pracy z historią/gałęziami czasem
  prościej użyć bezpośrednio `git clone` na adres repozytorium HF.

## 2. Uruchamianie na serwerze Nexusa — KLUCZOWA PUŁAPKA `HF_HOME`

```
/danaco/programy/kod/python/srodowiska/wiedza/bin/hf --version    # 1.31.0
```
Polecenie jest w PATH jako `hf` (i `huggingface-cli` jako starsza nazwa tego samego pliku). W nowym
układzie katalogów środowisko leży pod `/danaco/programy/kod/python/srodowiska/wiedza/` (mapa:
`srodowiska/wiedza → kod/python/srodowiska/wiedza`).

**Rzeczywisty cache modeli używany przez programy AI na tym serwerze to `/danaco/programy/modele/muzyka/hf`**
(sprawdzone: `HF_HOME=/danaco/programy/modele/muzyka/hf hf cache list` pokazuje 15,9 GB realnych modeli
używanych przez `whisperx` i inne narzędzia). **Bez jawnego ustawienia tej zmiennej `hf` operuje na
domyślnym katalogu serwera** (`HF_HOME=/danaco/cache/huggingface` z profilu konta), w którym jest
tylko to, co pobrano doraźnie —
`hf cache list` bez `HF_HOME` pokaże niewiele albo nic, dając mylne wrażenie braku modeli, mimo że
faktycznie są zapisane gdzie indziej. **Zawsze:**
```bash
export HF_HOME=/danaco/programy/modele/muzyka/hf
hf cache list
hf download ...
```

**Praca bez okna, tylko CPU, piaskownica:** `hf` łączy się z `huggingface.co` przez pośrednika sieciowego
piaskownicy — sprawdzone w próbach jako działające bez dodatkowej konfiguracji proxy. Dla zadań, które
mają być z założenia offline (bez ryzyka nieoczekiwanego ruchu sieciowego), ustaw `HF_HUB_OFFLINE=1`
(przepis 6) — narzędzie wtedy nigdy nie spróbuje się połączyć, nawet przy literówce w nazwie repozytorium.

## 3. Przegląd poleceń istotnych w praktyce

| Polecenie | Działanie |
|---|---|
| `hf download REPO [PLIK...] --local-dir KATALOG` | Pobiera całe repozytorium albo wskazane pliki do podanego katalogu lokalnego (nie tylko do cache — realna kopia plików). |
| `hf cache list` | Wypisuje repozytoria w lokalnym cache: rozmiar, ostatni dostęp/modyfikacja, gałęzie (`refs`) — kluczowe do audytu zużycia dysku. |
| `hf cache prune` | Usuwa niekompletne pobrania i „odłączone” rewizje (niepowiązane z żadną gałęzią) — bezpieczne czyszczenie bez ryzyka usunięcia aktywnie używanych wersji. |
| `hf cache rm REPO` | Usuwa konkretne repozytorium z cache — świadoma, ręczna decyzja (w przeciwieństwie do `prune`, które czyści tylko oczywiste śmieci). |
| `hf cache verify REPO` | Sprawdza sumy kontrolne pobranych plików względem tego, co deklaruje repozytorium — wykrywa uszkodzone/niekompletne pobrania. |
| `hf models info REPO` | Metadane modelu (JSON): typ, liczba parametrów, licencja, lista plików, autor, liczba pobrań — bez pobierania samych wag. |
| `hf auth whoami` | Sprawdza, czy narzędzie jest zalogowane (i jako kto) — sprawdzone: `Error: Not logged in` bez tokenu skonfigurowanego. |
| `hf auth login` | Loguje się tokenem Hugging Face (interaktywnie albo `--token`) — potrzebne do repozytoriów prywatnych/bramkowanych i wyższych limitów zapytań. |
| `hf repos create NAZWA` | Zakłada nowe repozytorium na Hugging Face Hub (do publikacji własnych modeli/zbiorów danych Danaco, jeśli taka potrzeba się pojawi). |
| `hf cp` | Kopiuje pliki między lokalną maszyną, repozytoriami Hub i „bucketami” — jeden interfejs do transferu w obie strony. |
| `hf jobs` | Uruchamia/zarządza zadaniami obliczeniowymi na infrastrukturze Hugging Face (chmura zewnętrzna — poza zakresem lokalnej pracy na serwerze Danaco, wymaga płatnego konta/uprawnień). |

**Zmienne środowiskowe:**
- `HF_HOME` — katalog cache (patrz sekcja 2, kluczowa pułapka).
- `HF_HUB_OFFLINE=1` — wymusza tryb offline (przepis 6).
- `HF_TOKEN` — token uwierzytelniający (alternatywa dla `hf auth login` w skryptach automatycznych).

## 4. Przepisy krok po kroku (przetestowane na serwerze)

Przepisy z linią „Wynik próby" zostały faktycznie uruchomione na tym serwerze w tej sesji; pozostałe
(7–12) to udokumentowane wzorce poleceń, nieprzetestowane osobnym uruchomieniem — rozróżniaj je po
obecności tej linii.

### Przepis 1 — sprawdzić, co już jest w rzeczywistym cache modeli (PRZED pobraniem czegokolwiek)

```bash
HF_HOME=/danaco/programy/modele/muzyka/hf hf cache list
```
Wynik próby (fragment, posortowane): `model/Systran/faster-whisper-medium 1.5G`,
`model/facebook/musicgen-small 2.4G`, `model/stabilityai/stable-audio-3-small-music 3.5G`,
`model/pyannote/speaker-diarization-community-1 33.7M` — łącznie **14 repozytoriów, 15,9 GB**. Zawsze
pierwszy krok przed jakimkolwiek `hf download` na tym serwerze — sprawdź, czy potrzebny model już jest
na dysku (inne zadanie/agent mógł go wcześniej pobrać).

### Przepis 2 — sprawdzić metadane modelu bez pobierania wag

```bash
HF_HOME=/danaco/programy/modele/muzyka/hf hf models info hf-internal-testing/tiny-random-bert
```
Wynik próby: JSON z `model_type`, liczbą parametrów (`"total": 126851`), licencją, pełną listą plików
repozytorium (`siblings`), liczbą pobrań i polubień. Użyteczne do oceny „czy ten model faktycznie mi
pasuje” (rozmiar, architektura, licencja) PRZED podjęciem decyzji o pobraniu wielogigabajtowych wag.

### Przepis 3 — pobrać całe repozytorium do lokalnego katalogu

```bash
HF_HOME=... hf download hf-internal-testing/tiny-random-bert --local-dir pobrane/tiny-bert
```
Wynik próby: `real 0m1.337s`, 28 MB pobrane (model testowy — celowo mały), pliki wypisane bezpośrednio
w `pobrane/tiny-bert/` (nie tylko w cache — `--local-dir` daje realną, czytelną kopię plików gotową do
użycia przez bibliotekę ładującą model). Ostrzeżenie „sending unauthenticated requests” jest tylko
informacyjne (niższy limit zapytań na godzinę bez tokenu) — nie blokuje pobrania.

### Przepis 4 — pobrać TYLKO potrzebny plik, nie całe repozytorium

```bash
HF_HOME=... hf download hf-internal-testing/tiny-random-bert config.json --local-dir pobrane/tylko-config
```
Wynik próby: `real 0m0.338s`, sam plik `config.json` (kilkaset bajtów) zamiast całego modelu — istotna
oszczędność czasu i dysku, gdy potrzebna jest tylko konfiguracja/tokenizer, nie same wagi (np. do
sprawdzenia architektury modelu przed decyzją o pełnym pobraniu).

### Przepis 5 — audyt zużycia dysku przez cache modeli

```bash
HF_HOME=/danaco/programy/modele/muzyka/hf hf cache list | sort -t$'\t' -k2 -h -r | head -10
```
Sortuje repozytoria cache malejąco po rozmiarze — pierwszy krok, gdy trzeba zwolnić miejsce na dysku
zajętym w 91–92% i szuka się, co realnie warto usunąć (`hf cache rm REPO`) bez ryzyka skasowania
aktywnie używanego przez inne zadanie modelu — zawsze sprawdź kolumnę `last_accessed` przed usunięciem.

### Przepis 6 — wymuszony tryb offline (bezpiecznik przed nieoczekiwanym ruchem sieciowym)

```bash
HF_HOME=... HF_HUB_OFFLINE=1 hf download nieistniejacy-model/xyz --local-dir test-offline
```
Wynik próby:
```
Error: Local entry not found. Cannot reach https://huggingface.co/...: offline mode is enabled.
```
Z `HF_HUB_OFFLINE=1` narzędzie NIE PRÓBUJE nawet sprawdzić dostępności repozytorium w sieci — błąd jest
natychmiastowy i jednoznaczny. Używaj tej zmiennej w skryptach automatycznych, które mają operować
WYŁĄCZNIE na już pobranych modelach (analogicznie do `--model_cache_only True` w `whisperx`) — chroni
przed sytuacją, w której literówka w nazwie repozytorium powoduje niepotrzebną, potencjalnie długą próbę
połączenia przez pośrednika sieciowego zamiast natychmiastowego, czytelnego błędu.

### Przepis 7 — sprawdzenie stanu logowania przed operacją wymagającą uwierzytelnienia

```bash
hf auth whoami
```
Wynik próby: `Error: Not logged in`. Zawsze sprawdzaj to PRZED próbą pobrania repozytorium
prywatnego/bramkowanego — czytelny komunikat od razu, zamiast niejasnego błędu dostępu w połowie
operacji pobierania.

### Przepis 8 — usunięcie niekompletnych/odłączonych pobrań (bezpieczne czyszczenie)

```bash
HF_HOME=/danaco/programy/modele/muzyka/hf hf cache prune
```
Usuwa WYŁĄCZNIE oczywiste śmieci (przerwane pobrania, rewizje niepowiązane z żadną aktywną gałęzią) —
bezpieczniejsze niż ręczne `rm` w katalogu cache, bo narzędzie rozumie strukturę cache (blob/snapshot/
refs) i nie usunie danych, do których wskazuje jeszcze jakiś symlink.

### Przepis 9 — weryfikacja integralności pobranego modelu

```bash
HF_HOME=/danaco/programy/modele/muzyka/hf hf cache verify Systran/faster-whisper-medium
```
Sprawdza sumy kontrolne plików w cache względem tego, co deklaruje repozytorium źródłowe — użyteczne
przy podejrzeniu uszkodzonego pobrania (np. po przerwanym transferze sieciowym) objawiającego się
błędem ładowania modelu w bibliotece, mimo że pliki formalnie istnieją na dysku.

### Przepis 10 — sprawdzenie przed pobraniem, czy repozytorium jest bramkowane (gated)

```bash
HF_HOME=... hf models info NAZWA/REPO | python3 -c "import json,sys; d=json.load(sys.stdin); print('gated:', d.get('gated'))"
```
Pole `"gated"` w metadanych (przepis 2) informuje, czy repozytorium wymaga akceptacji warunków przed
pobraniem (`false` dla testowego modelu w próbie) — sprawdź to PRZED próbą `hf download`, żeby uniknąć
błędu dostępu i wiedzieć z góry, czy potrzebne będzie logowanie (`hf auth login`) i akceptacja licencji
na stronie modelu.

### Przepis 11 — pobranie z ograniczeniem wzorca plików (duże repozytorium, potrzebny podzbiór)

```bash
HF_HOME=... hf download NAZWA/REPO --include "*.json" "*.txt" --local-dir pobrane/tylko-metadane
```
Dla repozytoriów z wieloma wariantami wag (np. różne kwantyzacje/precyzje w jednym repo) `--include`/
`--exclude` z wzorcami glob pozwala pobrać tylko potrzebny podzbiór plików zamiast całości — istotne
przy repozytoriach liczących dziesiątki gigabajtów, gdy potrzebny jest tylko jeden wariant.

### Przepis 12 — łańcuch: sprawdzenie cache → decyzja → pobranie → użycie przez program AI

```bash
export HF_HOME=/danaco/programy/modele/muzyka/hf
hf cache list | grep -i nazwa-modelu || hf download organizacja/model --local-dir "$HF_HOME/wlasny/model"
# ... dalej: whisperx/transformers/inne narzędzie czyta model z tego samego HF_HOME ...
```
Wzorzec pełnego przepływu: sprawdź czy model już jest (grep na wyniku `cache list`), pobierz tylko jeśli
brakuje, a docelowy program AI (np. `whisperx`, środowisko `python-wiedza`) używa TEGO SAMEGO `HF_HOME`,
żeby faktycznie znaleźć świeżo pobrany model bez powtórnego pobierania przez samą bibliotekę modelu.

## 5. Jakość, wydajność, limity i pułapki

- **Wydajność (z prób):** pobranie małego repozytorium testowego (28 MB) — 1,3 s; pojedynczy mały plik
  — 0,34 s; metadane bez pobierania — poniżej sekundy. Czas dla dużych modeli (GB) skaluje się liniowo
  z rozmiarem i przepustowością pośrednika sieciowego piaskownicy — dla wielogigabajtowych pobrań
  rozważ `timeout` dopasowany do oczekiwanego rozmiaru/przepustowości.
- **KLUCZOWA PUŁAPKA — `HF_HOME`.** Patrz sekcja 2. Najczęstsza przyczyna mylnego wrażenia „nic nie ma
  w cache” albo nieświadomego zdublowania modelu w dwóch różnych katalogach cache.
- **Pułapka — limity zapytań bez tokenu.** Powtarzalne, częste operacje anonimowe (bez `hf auth login`/
  `HF_TOKEN`) mogą trafić na limit zapytań Hugging Face szybciej niż z tokenem — dla zadań wykonywanych
  regularnie/wsadowo rozważ skonfigurowanie tokenu (do ustalenia z operatorem, czy i jaki token jest
  dostępny dla kont serwisowych Danaco).
- **Pułapka — `--local-dir` kopiuje pliki, cache trzyma osobno.** `hf download` z `--local-dir` tworzy
  REALNĄ kopię plików w podanym katalogu ORAZ zapisuje do wewnętrznego cache (`HF_HOME/hub`) — dwa razy
  na dysku dla tego samego modelu, jeśli nie jest to zamierzone. Do samego „niech biblioteka Python
  znajdzie model” zwykle wystarczy, że model jest w cache (`HF_HOME`), bez osobnego `--local-dir`.
- **Limit dysku:** na serwerze zajętym w 91–92% NIGDY nie pobieraj modelu „na zapas” bez konkretnej
  potrzeby zadania — zawsze `hf models info` (rozmiar z listy `siblings`/metadanych) PRZED `hf download`
  dla nowego, nieznanego repozytorium.
- **Repozytoria bramkowane wymagają ręcznej akceptacji na stronie WWW modelu** ORAZ tokenu z
  odpowiednimi uprawnieniami — `hf auth login`/`HF_TOKEN` samo w sobie nie omija wymogu akceptacji
  licencji na stronie Hugging Face.

## 6. Łączenie z innymi programami serwera

- **`whisperx`** — czyta modele Whisper/pyannote z tego samego `HF_HOME=/danaco/programy/modele/muzyka/hf`;
  ten skill (`hf`) to narzędzie do ZARZĄDZANIA tym cache, `whisperx` to narzędzie do JEGO UŻYCIA.
- **`python-wiedza`** (środowisko Python z `transformers`) — biblioteki ładujące modele (np.
  `AutoModel.from_pretrained`) czytają ten sam cache `HF_HOME`; `hf download` bywa zbędny, jeśli sama
  biblioteka i tak pobierze/scachuje model przy pierwszym użyciu — `hf` ma sens do ŚWIADOMEGO
  przygotowania modelu z wyprzedzeniem albo audytu/sprzątania cache.
- **`du`/`df`** — kontrola zajętości dysku przed i po operacjach na modelach, zgodnie z zasadą serwera
  produkcyjnego z ograniczoną przestrzenią.
- **`git`/`git-lfs`** — alternatywny sposób pobrania repozytorium Hugging Face (są to zwykłe repozytoria
  git-lfs) przez `git clone` — `hf` jest zwykle wygodniejszy (nie wymaga ręcznej konfiguracji LFS).

## 7. Weryfikacja wyniku

1. **`hf cache list`** po pobraniu — potwierdza, że nowy model faktycznie trafił do `HF_HOME` (nie do
   innej, domyślnej lokalizacji — patrz kluczowa pułapka).
2. **`hf cache verify REPO`** — sumy kontrolne zgodne z repozytorium źródłowym, szczególnie po
   przerwanym/wznowionym pobraniu.
3. **Rozmiar pobranych plików zgodny z oczekiwaniem** — porównaj `du -sh KATALOG` z rozmiarem
   zadeklarowanym w `hf models info` (`used_storage`), żeby wykluczyć niekompletne pobranie.
4. **Program docelowy faktycznie wczytuje model bez błędu** — ostateczny test to uruchomienie
   biblioteki/narzędzia, które ma z modelu skorzystać (np. `whisperx --model_cache_only True` po
   pobraniu modelu Whisper tym narzędziem) — sama obecność plików w cache nie gwarantuje, że biblioteka
   je poprawnie rozpozna (patrz też pułapka `HF_HOME` przy `whisperx`).

## 8. Licencja

Klient `hf` (pakiet `huggingface_hub`) jest udostępniony na licencji **Apache License 2.0** (wolna,
permisywna, bez ograniczeń komercyjnych). **Modele i zbiory danych pobierane przez to narzędzie mają
WŁASNE, NIEZALEŻNE licencje** — od w pełni otwartych (Apache/MIT) po restrykcyjne
niekomercyjne/badawcze albo wymagające akceptacji warunków (gated) — zawsze sprawdzaj pole licencji w
`hf models info` (albo kartę modelu na stronie Hugging Face) PRZED użyciem pobranego modelu w
jakimkolwiek materiale komercyjnym klienta Danaco; część modeli na tym serwerze (sprawdź kartę każdego
z osobna) może mieć zastrzeżenia niekomercyjne wymagające jawnego zaznaczenia przy dostarczeniu wyniku klientowi.
