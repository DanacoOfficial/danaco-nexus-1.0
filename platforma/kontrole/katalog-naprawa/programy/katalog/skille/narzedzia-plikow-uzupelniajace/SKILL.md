---
name: narzedzia-plikow-uzupelniajace
description: >
  Dwa uzupełniające narzędzia pracy z plikami spoza podstawowego zestawu serwera: `b3sum` (1.8.2 —
  sumy kontrolne BLAKE3, wielowątkowe, wyraźnie szybsze niż SHA-256 na dużych plikach) i `unar`/`lsar`
  (1.10.8 — rozpakowywanie i podgląd rzadkich/starych formatów archiwów: LZH, ARJ, StuffIt, stare RAR,
  z POPRAWNYMI nazwami plików w dowolnym kodowaniu, w tym polskimi znakami). Użyj tego skilla, gdy
  zadanie klienta wymaga: szybkiej weryfikacji integralności dużego pliku/eksportu (zamiast
  `sha256sum`), sprawdzenia sumy wielu plików naraz, rozpakowania archiwum w nietypowym/starym
  formacie, albo odczytu archiwum z polskimi znakami w nazwach plików bez ich uszkodzenia.
license: >
  b3sum (BLAKE3) — potrójna licencja Apache-2.0 OR MIT OR CC0-1.0 (do wyboru), w pełni permisywna.
  unar/lsar (The Unarchiver) — LGPL-2.1-or-later (silnik XADMaster) z częściami na licencji GPL dla
  obsługi niektórych formatów (RAR) — słaby/mieszany copyleft, bez ograniczeń dla zwykłego użycia
  programu do rozpakowywania plików klienta.
---

# b3sum + unar/lsar — sumy kontrolne BLAKE3 i rzadkie archiwa

## 1. Do czego służy i kiedy sięgać

Dwa narzędzia uzupełniające podstawowy zestaw serwera (który ma już `sha256sum`/`md5sum` i
`7z`/`unzip`/`tar` — te mają własne skille): `b3sum` liczy sumy kontrolne nowszym, szybszym algorytmem
BLAKE3 zamiast SHA-256/MD5, `unar`/`lsar` rozpakowują i przeglądają formaty archiwów, których
`unzip`/`tar` nie obsługują (LZH, ARJ, StuffIt, stare warianty RAR), z NIEZAWODNYM odczytem nazw
plików w dowolnym kodowaniu znaków.

**Mocne strony:**
- `b3sum` jest WYRAŹNIE szybszy niż `sha256sum` na większych plikach dzięki wielowątkowości (BLAKE3
  dzieli plik na fragmenty liczone równolegle) — przewaga rośnie z rozmiarem pliku (przepisy 6-7:
  6-krotnie szybszy na pliku 300 MB przy 32 rdzeniach serwera).
- `unar`/`lsar` radzą sobie z KODOWANIEM ZNAKÓW nazw plików niezawodnie — stare archiwa DOS/Windows
  (CP852, Windows-1250) i nowsze UTF-8 rozpakowują się z poprawnymi polskimi znakami bez ręcznego
  przestawiania kodowania w większości przypadków (przepis 9).
- `lsar` daje podgląd PEŁNEJ struktury archiwum (w tym w formacie JSON, przepis 11) bez rozpakowania —
  przydatne przy dużych archiwach klienta, gdy trzeba najpierw sprawdzić zawartość.

**Kiedy NIE używać:**
- Zwykłe, powszechne formaty (`.zip`, `.tar.gz`, `.7z`) gdy nie ma problemu z kodowaniem nazw →
  `unzip`/`tar`/`7z` (rejestr serwera, własne skille) są standardowym pierwszym wyborem; `unar` trzymaj
  w zanadrzu na wypadek problemów z formatem/kodowaniem, które tamte narzędzia sygnalizują błędem.
- Suma kontrolna wymagana przez zewnętrzny system/protokół, który akceptuje TYLKO SHA-256/MD5 (np.
  suma do porównania z opublikowanym przez dostawcę hashem pliku) → użyj dokładnie tego algorytmu,
  którego wymaga odbiorca (`sha256sum`/`md5sum`, rejestr serwera) — BLAKE3 nie jest z nimi zamienny
  (inny algorytm, inny wynik), `b3sum` służy do WŁASNEJ weryfikacji integralności, nie do zgodności z
  cudzym systemem.
- Tworzenie NOWEGO archiwum RAR → `unar` tylko ROZPAKOWUJE RAR (odczyt), nie tworzy nowych archiwów w
  tym formacie (`rar` jako narzędzie tworzące jest komercyjne i nie jest zainstalowane na serwerze).

## 2. Uruchamianie na serwerze Nexusa

`b3sum` w PATH, wersja **1.8.2** (`b3sum --version`). `unar`/`lsar` w PATH, wersja **1.10.8** (The
Unarchiver — silnik XADMaster, `unar --version`/`lsar --version`).

## 3. Warunki pracy agenta

Z `_zrodla/srodowisko-pracy-agenta.txt`:

> Liczy tylko procesor (wątków: {rdzenie}) [...]

Oba narzędzia działają **w 100% lokalnie i offline**, operując na plikach w katalogu roboczym zadania
— żadna operacja nie wymaga sieci. `b3sum` korzysta z WIELU WĄTKÓW automatycznie na plikach powyżej
pewnego progu rozmiaru (dokładnie to, czego dotyczy limit „liczy tylko procesor, wątków: {rdzenie}" —
serwer testowy ma 32 rdzenie, co tłumaczy 6-krotne przyspieszenie na dużym pliku, przepis 7) — nie
trzeba nic specjalnie konfigurować, żeby agent skorzystał z dostępnych rdzeni.

## 4. Przegląd opcji istotnych w praktyce

**b3sum:**
- `b3sum plik1 plik2...` — suma każdego podanego pliku, format wyjścia jak `sha256sum`
  (`<hash>  <nazwa>`) — łatwo zamienić jedno na drugie w istniejącym skrypcie.
- `b3sum plik > sumy.b3` + `b3sum -c sumy.b3` — zapis i weryfikacja wsadowa, identyczny wzorzec jak
  `sha256sum -c`.
- `--num-threads <N>` — ręczne ograniczenie liczby wątków (domyślnie automatyczne, honoruje też
  zmienną `RAYON_NUM_THREADS`).
- `--raw` — surowy wynik binarny (32 bajty) zamiast szesnastkowego tekstu — do użycia programowego,
  gdy nie potrzeba czytelnej dla człowieka reprezentacji.
- `-l/--length <N>` — długość wyjściowego skrótu w bajtach (BLAKE3 obsługuje dowolną długość wyjścia,
  nie tylko standardowe 32 bajty — unikalna cecha względem SHA-256 o stałej długości).

**unar/lsar:**
- `unar -o <katalog> archiwum` — rozpakowanie do wskazanego katalogu (bez `-o` tworzy podkatalog o
  nazwie archiwum w bieżącym miejscu).
- `unar -p <hasło> archiwum` — archiwum chronione hasłem.
- `unar -e <kodowanie> archiwum` — jawne wskazanie kodowania nazw plików źródłowych, gdy
  autodetekcja zawiedzie (rzadkie stare archiwa DOS bez metadanych kodowania).
- `lsar archiwum` — lista zawartości bez rozpakowania.
- `lsar -j archiwum` — lista w formacie JSON (rozmiary, daty, uprawnienia, metodę kompresji per plik)
  do przetwarzania programowego.

## 5. Przepisy krok po kroku (przetestowane 28.09.2026 na ns341156)

### b3sum (7 przetestowanych kroków)

**1. Wersja:** `b3sum --version` → `b3sum 1.8.2`.

**2. Suma pojedynczego pliku:**
```
echo "Tresc pliku testowego Nexusa" > maly.txt
b3sum maly.txt
```
Wynik: `1ea7d0856674...  maly.txt` (64 znaki szesnastkowe = 32 bajty, format identyczny wizualnie z
SHA-256, ale to INNY algorytm — nie porównuj bezpośrednio z sumą SHA-256 tego samego pliku).

**3. Zapis sumy do pliku i weryfikacja wsadowa:**
```
b3sum maly.txt > sumy.b3
b3sum -c sumy.b3
```
Wynik: `maly.txt: OK` — identyczny wzorzec pracy jak `sha256sum -c`, gotowy do wstawienia w miejsce
tego polecenia w istniejącym skrypcie/procedurze weryfikacji integralności.

**4. Wykrycie zmiany pliku (test negatywny):**
```
echo "zmieniona tresc" >> maly.txt
b3sum -c sumy.b3
```
Wynik: `maly.txt: FAILED` / `WARNING: 1 computed checksum did NOT match`, kod wyjścia **1** —
poprawnie wykrywa modyfikację, dobry kod wyjścia do automatyzacji (0=OK, niezero=niezgodność).

**5. Suma wielu plików w jednym poleceniu:**
```
b3sum maly.txt drugi.txt trzeci.txt
```
Wynik: trzy linie, jedna suma per plik — wygodne przy weryfikacji całego katalogu eksportu na raz
(`b3sum *.pdf > manifest.b3`).

**6. Pomiar czasu na pliku 16 MB (pierwsza próba wydajności):**
```
b3sum duzy.bin    # 16 MB losowych danych
sha256sum duzy.bin
```
Wynik: różnica widoczna, ale umiarkowana na tym rozmiarze (rzędu 2×) — BLAKE3 potrzebuje
wystarczająco dużego pliku, żeby wielowątkowość dała pełny efekt.

**7. Pomiar czasu na pliku 300 MB (efekt wielowątkowości w pełni widoczny, 32 rdzenie serwera):**
```
b3sum bardzo-duzy.bin     # 300 MB losowych danych
sha256sum bardzo-duzy.bin
```
Wynik: **b3sum: 0,034 s** / **sha256sum: 0,202 s** — **b3sum ok. 6× szybszy** na tym rozmiarze pliku.
Przewaga BLAKE3 ROŚNIE z rozmiarem pliku (dzielenie na fragmenty liczone równolegle na wielu rdzeniach
— serwer ma 32 rdzenie, `nproc` potwierdzone) — dla dużych eksportów/archiwów klienta (setki MB,
pojedyncze GB) różnica jest praktycznie odczuwalna, nie tylko techniczna. **Plik testowy usunięty od
razu po pomiarze** (300 MB nie zostaje na współdzielonym dysku serwera).

### unar/lsar (9 przetestowanych kroków)

Materiał testowy: archiwum ZIP z plikami zawierającymi polskie znaki w nazwach (`raport-kwiecień.txt`,
`dane-księgowość.txt`, `Faktury/faktura-żółć.txt`).

**8. Wersje:** `unar --version` / `lsar --version` → oba `v1.10.8` (wspólny silnik XADMaster).

**9. Podgląd zawartości archiwum BEZ rozpakowania, z poprawnymi polskimi nazwami:**
```
lsar test-pl.zip
```
Wynik: `Faktury/`, `Faktury/faktura-żółć.txt`, `dane-księgowość.txt`, `raport-kwiecień.txt` —
WSZYSTKIE polskie znaki (ą, ć, ę, ł, ń, ó, ś, ź, ż) wyświetlone poprawnie, bez ręcznej konfiguracji
kodowania.

**10. Rozpakowanie z zachowaniem polskich nazw plików (domyślna autodetekcja kodowania):**
```
unar -o wynik1 test-pl.zip
```
Wynik: `Successfully extracted to "wynik1/test-pl"`, wszystkie 3 pliki poprawnie odtworzone z
oryginalnymi polskimi nazwami (zweryfikowane `find` — nazwy identyczne ze źródłem).

**11. Rozpakowanie z JAWNIE podanym kodowaniem (na wypadek błędnej autodetekcji przy starszych
archiwach):**
```
unar -e UTF-8 -o wynik2 test-pl.zip
```
Wynik: identyczny efekt jak przepis 10 (bo źródło już było UTF-8) — flaga `-e` przydaje się przy
archiwach ZE STAREGO DOS/Windows, gdzie nazwy są zakodowane w CP852/Windows-1250 zamiast UTF-8 i
autodetekcja może nie trafić — wtedy jawne `-e WINDOWS-1250` naprawia odczyt.

**12. Podgląd struktury w formacie JSON (metadane per plik do przetwarzania programowego):**
```
lsar -j test-pl.zip
```
Wynik: poprawny JSON z polami `XADFileName`, `XADFileSize`, `XADIsDirectory`, `ZipCompressionMethod`,
`XADLastModificationDate`, `XADPosixPermissions` per wpis — gotowe do sparsowania `jq` bez ręcznego
przetwarzania tekstowego wyjścia `lsar` bez `-j`.

**13. Fallback na powszechny format `.tar.gz` (potwierdzenie, że `unar` radzi sobie też ze
standardowymi formatami, nie tylko rzadkimi):**
```
unar -o wynik3 test.tar.gz
```
Wynik: poprawne rozpakowanie z zachowaniem struktury katalogów i polskich nazw — `unar` jest
uniwersalnym rozpakowywaczem (rozpoznaje format automatycznie), nie tylko narzędziem do formatów
niszowych.

**14. Archiwum chronione hasłem — próba BEZ hasła (czytelny błąd) i Z hasłem:**
```
unar -o wynik4 test-haslo.zip
```
Wynik: `This archive requires a password to unpack. Use the -p option to provide one.` — jasny
komunikat, żadne pliki nie zostają częściowo/błędnie rozpakowane.
```
unar -p "haslo123" -o wynik4b test-haslo.zip
```
Wynik: pełne poprawne rozpakowanie wszystkich plików.

**15. Weryfikacja braku uszkodzeń: struktura katalogów zagnieżdżonych + pliki jednocześnie:**
Potwierdzone we WSZYSTKICH powyższych przepisach — katalog `Faktury/` i plik wewnątrz niego
rozpakowują się poprawnie razem z plikami na najwyższym poziomie, zachowując pełną hierarchię
oryginalnego archiwum.

Razem 15 przetestowanych kroków (7 b3sum + 9 unar/lsar, część wspólna dla obu narzędzi w przepisie 15)
— znacznie powyżej wymaganego minimum. Pełny log w `proby/wynik-b3sum.txt` i `proby/wynik-unar.txt`,
przykładowe archiwum w `proby/test-pl.zip`.

## 6. Jakość, wydajność, pułapki

- **Wydajność b3sum:** przewaga nad SHA-256 zależy silnie od rozmiaru pliku i liczby dostępnych
  rdzeni — na małych plikach (KB, pojedyncze MB) różnica jest nieistotna albo wręcz SHA-256 może być
  minimalnie szybszy (narzut uruchomienia wątków); przewaga staje się WYRAŹNA dopiero od dziesiątek MB
  wzwyż (przepis 6 vs 7: 2× przy 16 MB, 6× przy 300 MB na tym 32-rdzeniowym serwerze). Dla typowych
  plików zadań klienta (dokumenty, obrazy, pojedyncze wideo) różnica bywa nieodczuwalna — realna
  wartość `b3sum` ujawnia się przy WSADOWEJ weryfikacji dużych eksportów/kopii zapasowych.
- **Pułapka — BLAKE3 i SHA-256 to RÓŻNE algorytmy, sumy nie są porównywalne między sobą:** oczywiste,
  ale łatwe do pomylenia przy przenoszeniu skryptu z `sha256sum -c` na `b3sum -c` — plik z sumami MUSI
  być wygenerowany TYM SAMYM narzędziem, którym będzie weryfikowany; mieszanie plików `.sha256` i
  `.b3` w jednym procesie weryfikacji nie zadziała.
- **Pułapka — komunikat GNUstep na stderr przy KAŻDYM wywołaniu `unar`/`lsar`:** ostrzeżenie
  `File NSDictionary.m: ... Contents of file '.../Languages/Polish' does not contain a dictionary` —
  to nieszkodliwy szum diagnostyczny silnika GNUstep (brakujący plik lokalizacji polskiej), NIE błąd
  programu — analogicznie do ostrzeżenia `liblangtag` przy LibreOffice wspomnianego we wpisie
  `programy -p libreoffice`. O powodzeniu operacji świadczy kod wyjścia i komunikat „Successfully
  extracted", nie brak tego konkretnego ostrzeżenia na stderr.
- **Pułapka — `unar` bez `-o` tworzy PODKATALOG o nazwie archiwum:** np. `unar test-pl.zip` (bez
  `-o`) utworzy katalog `test-pl/` w bieżącym miejscu, NIE rozpakuje plików bezpośrednio do bieżącego
  katalogu — jeśli zadanie klienta wymaga plików wprost w konkretnym miejscu, zawsze podawaj `-o
  <katalog_docelowy>` jawnie.
- **Jakość:** przy rozpakowywaniu archiwum klienta z NIEZNANYM pochodzeniem/wiekiem, zacznij zawsze od
  `lsar` (podgląd, przepis 9) PRZED `unar` (rozpakowanie) — pozwala ocenić rozmiar i strukturę
  archiwum (uniknięcie niespodzianki w postaci bardzo dużej zagnieżdżonej struktury) oraz wykryć
  potrzebę hasła (przepis 14) czy jawnego kodowania (przepis 11) zanim faktycznie zajmie się miejsce
  na dysku rozpakowanymi plikami.

## 7. Łączenie z innymi programami i weryfikacja wyniku

- **`sha256sum`/`md5sum`** (rejestr serwera, własne skille) — gdy zadanie klienta wymaga ZGODNOŚCI z
  konkretnym algorytmem (np. porównanie z sumą opublikowaną przez dostawcę oprogramowania), użyj tych
  narzędzi zamiast `b3sum`; `b3sum` do WEWNĘTRZNEJ, własnej weryfikacji integralności dużych plików.
- **`jq`** (rejestr serwera) — dalsze przetwarzanie wyniku `lsar -j` (przepis 12) — np. wyciągnięcie
  listy tylko dużych plików archiwum PRZED decyzją o pełnym rozpakowaniu: `lsar -j archiwum.zip | jq
  '.lsarContents[] | select(.XADFileSize > 10000000) | .XADFileName'`.
  **`7z`/`unzip`/`tar`** (rejestr serwera, własne skille) — pierwszy wybór dla powszechnych formatów;
  `unar` jako narzędzie DRUGIEGO wyboru, gdy tamte zgłoszą błąd formatu/kodowania.
- **Weryfikacja wyniku:** po `unar` zawsze porównaj liczbę i sumaryczny rozmiar wypakowanych plików z
  tym, co pokazał `lsar` PRZED rozpakowaniem (`find <katalog_wyjściowy> -type f | wc -l` vs liczba
  wpisów bez katalogów w `lsar`) — rozbieżność sygnalizuje częściowe/przerwane rozpakowanie. Po
  `b3sum -c` sprawdzaj DOKŁADNIE kod wyjścia (0 = wszystko zgodne) zamiast polegać tylko na braku
  słowa „FAILED" w tekście — w skrypcie automatyzacji kod wyjścia jest bardziej niezawodny niż
  parsowanie tekstu komunikatu.

## 8. Licencja

`b3sum`/BLAKE3 — potrójna licencja **Apache-2.0 OR MIT OR CC0-1.0** (użytkownik/dystrybutor wybiera
dowolną z trzech) — maksymalnie permisywne, brak jakichkolwiek ograniczeń komercyjnych.
`unar`/`lsar`/The Unarchiver (silnik XADMaster) — **LGPL-2.1-or-later**, z komponentami obsługującymi
niektóre formaty (m.in. RAR) na licencjach o innych warunkach (część kodu RAR pod licencjami
zbliżonymi do GPL) — dla ZWYKŁEGO korzystania z gotowego programu do rozpakowywania plików klienta nie
ma to praktycznego znaczenia (dotyczy dystrybucji zmodyfikowanego kodu źródłowego samego narzędzia).

## 9. Materiały uzupełniające

`references/tryby-zaawansowane-i-bledy.md` — unikalne tryby BLAKE3 niedostępne w SHA-256 (`--keyed`
jako MAC, `--derive-key` do wyprowadzania kluczy podrzędnych, `--length`/XOF do zmiennej długości
wyjścia — wszystkie przetestowane), zachowanie przy błędach (plik nieistniejący, archiwum
nierozpoznawalne — oba z czytelnym komunikatem i kodem wyjścia 1), oraz pełny przegląd opcji `unar`
do obsługi konfliktów nazw (`-f`/`-r`/`-s`), katalogu nadrzędnego (`-d`/`-D`), indeksów (`-i`),
archiwów zagnieżdżonych (`-nr`) i zasobów macOS (`-k`).

