---
name: transfer-plikow
description: Kopiowanie, synchronizacja i szyfrowanie plików między lokalnym systemem plików a ponad 70 chmurami/protokołami (`rclone`) oraz klasyczny transfer FTP/FTPS/SFTP z trybem lustrzanym `mirror -R` (`lftp`). Sięgaj po ten skill, gdy trzeba zsynchronizować katalog z chmurą klienta (Drive, S3, OneDrive, WebDAV), zaszyfrować pliki przed wysłaniem gdziekolwiek, wystawić katalog jako tymczasowy serwer HTTP do podglądu, albo wdrożyć statyczną stronę na tanim hostingu współdzielonym przez FTP. W piaskownicy agenta protokoły inne niż HTTP/HTTPS (FTP, SFTP, natywne API większości chmur poza HTTPS) NIE przejdą przez pośrednik ograniczony do portów 80/443 — sekcja 2 wyjaśnia dokładnie, co realnie działa.
license: rclone — licencja MIT. lftp — licencja GNU GPLv3. Oba wolne, bez ograniczeń użycia komercyjnego.
---

# transfer-plikow — rclone (70+ chmur) i lftp (FTP/FTPS/SFTP)

## 1. Do czego służy ta paczka i kiedy sięgać (rclone, lftp)

Dwa narzędzia transferu plików o różnym zasięgu, połączone w jedną paczkę funkcjonalną:

- **`rclone`** — uniwersalny klient ponad 70 usług (Google Drive, OneDrive, S3, Backblaze B2,
  WebDAV, SFTP, a także zwykły lokalny system plików) z synchronizacją dwukierunkową, szyfrowaniem
  „w locie” (remote `crypt`), montowaniem jako system plików i wbudowanym serwerem HTTP/WebDAV.
- **`lftp`** — klasyczny, potężny klient FTP/FTPS/SFTP z trybem `mirror` (w tym odwrotnym, `-R`, do
  WYSYŁANIA na serwer) — narzędzie pierwszego wyboru przy wdrożeniach na tanim hostingu
  współdzielonym, gdzie FTP wciąż bywa jedyną dostępną metodą wgrywania plików.

**Mocne strony:**
- **`rclone` synchronizuje z usuwaniem nadmiarowych plików** — potwierdzone testem (przepis 3):
  `sync` poprawnie USUNĄŁ plik obecny tylko po stronie docelowej, którego nie było w źródle —
  prawdziwe lustrzane odbicie, nie tylko dogranie brakujących.
- **`rclone check` weryfikuje integralność niezależnie od samego kopiowania** — potwierdzone testem
  (przepis 4): `0 differences found` jako osobna, jawna bramka jakości po transferze.
- **`rclone crypt` szyfruje NAZWY PLIKÓW i TREŚĆ, przezroczyście** — potwierdzone testem (przepis
  6): plik fizyczny na dysku ma nieczytelną nazwę (`3qbpvtk05d1t9o94dkmnl2b9pc`) i zaszyfrowaną
  treść, ale odczyt PRZEZ remote `crypt:` zwraca oryginalną treść z polskimi znakami bez zmian —
  bezpieczne przechowywanie wrażliwych danych klienta nawet na nieszyfrowanym nośniku/chmurze.
- **`rclone serve http`** wystawia dowolny katalog jako serwer HTTP jednym poleceniem — potwierdzone
  testem (przepis 7): działająca strona z listingiem katalogu i serwowaniem plików.
- **`lftp mirror`** obsługuje też źródła `file://` i HTTP, nie tylko FTP — potwierdzone testem
  (przepis 9): mirror z lokalnego katalogu zadziałał identycznie jak z prawdziwego serwera FTP.

**Kiedy NIE używać i czym zastąpić:**
- **Proste kopiowanie w obrębie tego samego systemu plików lokalnego, bez chmury/zdalnego hosta** →
  zwykłe `cp`/`rsync` są prostsze, `rclone`/`lftp` mają sens od momentu, gdy w grze jest zdalny
  protokół/chmura.
- **W piaskownicy agenta: FTP/FTPS/SFTP do prawdziwego serwera klienta** → **nie przejdzie przez
  pośrednik** (porty inne niż 80/443, sekcja 2) — `lftp` w tej konkretnej roli można jedynie
  PRZYGOTOWAĆ (wygenerować skrypt/polecenia) do uruchomienia przez użytkownika/Operatora w
  środowisku z pełnym dostępem sieciowym, nie wykonać bezpośrednio z tej piaskownicy.
- **Synchronizacja z chmurą wymagającą natywnego API poza HTTPS** → sprawdź, czy dany backend
  `rclone` faktycznie komunikuje się po HTTPS (większość głównych dostawców tak) — jeśli tak, przez
  pośrednik na porcie 443 powinno działać; niestandardowe protokoły binarne poza HTTP(S) nie
  przejdą.

**Zamienniki na serwerze:** `rsync` (synchronizacja lokalna/SSH, prostsza, mniej backendów),
`aria2c`/`wget`/`curl` (pojedyncze pobrania HTTP bez potrzeby pełnego klienta chmurowego).

## 2. Uruchamianie na serwerze Nexusa

```
rclone version | head -1   # rclone v1.75.1
lftp --version | head -1   # LFTP | Wersja 4.9.3
```
`/danaco/programy/bin/rclone`, `/usr/bin/lftp` — w PATH.

**Warunki piaskownicy agenta — kluczowe ograniczenie sieciowe:** pośrednik `127.0.0.1:3128`
przepuszcza WYŁĄCZNIE ruch na porty 80/443 do adresów publicznych. Konsekwencje praktyczne:
- **`rclone` do chmur komunikujących się przez HTTPS** (Google Drive, S3, OneDrive, Dropbox,
  Backblaze B2, WebDAV po HTTPS — większość głównych dostawców) — **powinno działać** przez
  pośrednik, po ustawieniu `HTTPS_PROXY=http://127.0.0.1:3128` w środowisku przed wywołaniem.
- **`rclone` do backendu SFTP** (port 22, nie 80/443) — **nie przejdzie** przez pośrednik.
- **`lftp` w trybie FTP/FTPS** (port 21 kontrolny + porty danych) — **nie przejdzie** przez
  pośrednik — potwierdzone działające na ns341156 WYŁĄCZNIE dlatego, że ten serwer testowy ma pełny,
  bezpośredni dostęp do internetu (inny niż docelowa piaskownica agenta, sekcja poniżej).
- **`lftp` w trybie `pget`/`mirror` źródła HTTP(S)** (przepis 8, port 443) — **powinno działać**
  przez pośrednik — legalna, użyteczna ścieżka nawet w pełni ograniczonej piaskownicy.

Wszystkie przepisy w sekcji 4 testowane na ns341156, który ma **pełny, bezpośredni dostęp do
internetu** (potwierdzone: połączenie FTP z `ftp.gnu.org` zadziałało wprost, bez żadnego
pośrednika) — inaczej niż docelowa piaskownica agenta. Traktuj przepisy oparte na FTP/SFTP jako
**potwierdzenie mechanizmu narzędzia**, nie jako gwarancję działania w rzeczywistej piaskownicy
agenta — tam ogranicz się do przepisów HTTP(S) (kopiowanie lokalne, `crypt`, `serve http`, `pget`
przez HTTPS) albo jawnie ustaw zmienne proxy przed próbą chmury działającej po HTTPS.

## 3. Przegląd opcji istotnych w praktyce

**`rclone`** — składnia `rclone POLECENIE ŹRÓDŁO CEL [flagi]`, `REMOTE:ścieżka` albo zwykła ścieżka
lokalna jako źródło/cel:

| Polecenie | Działanie |
|---|---|
| `copy ŹRÓDŁO CEL` | kopiuje brakujące/zmienione pliki, NIE usuwa nic w celu |
| `sync ŹRÓDŁO CEL` | jak `copy`, ale TEŻ usuwa w celu to, czego nie ma w źródle — prawdziwe lustro |
| `check ŹRÓDŁO CEL` | weryfikuje zgodność (sumy kontrolne) bez kopiowania niczego |
| `lsl`/`lsd` | listing plików z rozmiarem/datą / listing samych katalogów |
| `size ŚCIEŻKA` | łączny rozmiar i liczba obiektów |
| `cat REMOTE:plik` | wypisuje zawartość pliku (przez dowolny backend, w tym `crypt`) |
| `config create NAZWA TYP opcje... --non-interactive` | tworzy wpis w konfiguracji bez trybu interaktywnego — jedyny sposób konfiguracji w piaskownicy bez terminala |
| `obscure HASŁO` | zaciemnia hasło do zapisania w pliku konfiguracyjnym (NIE jest to silne szyfrowanie — tylko ochrona przed przypadkowym odczytem wzrokiem, nie przed atakiem) |
| `serve http ŚCIEŻKA --addr ADRES:PORT` | udostępnia katalog jako serwer HTTP |
| `mount REMOTE: PUNKT` | montuje jako system plików (wymaga FUSE — **niesprawdzone w tej sesji**, w piaskownicy kontenerowej może nie działać bez uprawnień) |

**`lftp`** — tryb interaktywny domyślnie; `-c "POLECENIA"` (wykonanie i wyjście, właściwe do
skryptów agenta) albo `-f PLIK_SKRYPTU`:

| Polecenie wewnętrzne | Działanie |
|---|---|
| `open [-u UŻYTKOWNIK,HASŁO] HOST` | otwiera połączenie (protokół rozpoznany z prefiksu `ftp://`/`sftp://`/`https://` albo domyślny FTP) |
| `mirror ŹRÓDŁO CEL` | pobiera drzewo katalogów z serwera do lokalnego celu |
| `mirror -R LOKALNE ZDALNE` | **odwrotny** mirror — WYSYŁA lokalny katalog na serwer (wdrożenie strony) |
| `pget -n N -O KATALOG URL` | pobranie równoległe (N segmentów) — **KATALOG musi już istnieć**, `pget` go nie tworzy (pułapka potwierdzona testem, przepis 8) |

## 4. Przepisy krok po kroku (przetestowane na serwerze)

Próby w `~/tmp/skille-proby/transfer-plikow/`, źródło: trzy małe pliki tekstowe w katalogu z
podkatalogiem.

**1. `rclone copy` — kopiowanie katalogu**
```
rclone copy zrodlo/ cel_copy/ -v
```
Wynik potwierdzony testem: **0,022 s**, log `Copied (new)` dla wszystkich trzech plików (w tym z
podkatalogu), `Transferred: 3/3, 100%`.

**2. `rclone sync` — lustro z usuwaniem nadmiaru**
```
rclone sync zrodlo/ cel_sync/ -v
```
(cel zawierał wcześniej dodatkowy plik `nadmiarowy.txt` nieobecny w źródle). Wynik potwierdzony
testem: log `nadmiarowy.txt: Deleted`, `Deleted: 1 (files), 39 B (freed)` — po synchronizacji
katalog docelowy zawiera DOKŁADNIE te same pliki co źródło, ani jednego więcej.

**3. `rclone check` — weryfikacja integralności**
```
rclone check zrodlo/ cel_copy/
```
Wynik potwierdzony testem: `0 differences found`, `3 matching files` — niezależna od samego
kopiowania bramka „czy transfer faktycznie się powiódł bez uszkodzeń”.

**4. `rclone lsl`/`lsd`/`size` — inspekcja bez kopiowania**
```
rclone lsl zrodlo/
rclone size zrodlo/
```
Wynik potwierdzony testem: dokładne rozmiary (`37`, `12`, `24` bajty) i daty modyfikacji każdego
pliku; `size` podsumowuje `Total objects: 3, Total size: 73 B`.

**5. `rclone` remote szyfrowany (`crypt`) — pełny cykl szyfruj/odczytaj**
```
rclone config create moj_crypt crypt remote=$(pwd)/zaszyfrowane password=$(rclone obscure "haslo") --non-interactive
rclone copy zrodlo/plik1.txt moj_crypt:
rclone cat moj_crypt:plik1.txt
```
Wynik potwierdzony testem: plik fizyczny w katalogu `zaszyfrowane/` ma nazwę
`3qbpvtk05d1t9o94dkmnl2b9pc` (nieczytelną, zaszyfrowaną) i zaszyfrowaną treść, ale
`rclone cat moj_crypt:plik1.txt` (odczyt PRZEZ warstwę crypt) zwraca dokładnie oryginalny tekst
`Dokument 1 z polskimi znakami: zolc.` — szyfrowanie/odszyfrowanie w pełni przezroczyste dla
odbiorcy znającego hasło, kompletnie nieczytelne dla kogoś z samym dostępem do surowych plików.

**6. `rclone serve http` — katalog jako serwer WWW**
```
rclone serve http zrodlo/ --addr 127.0.0.1:18080 &
curl http://127.0.0.1:18080/plik1.txt
```
Wynik potwierdzony testem: serwer wystartował natychmiast, strona główna to listing katalogu HTML,
pojedynczy plik dostępny pod swoją ścieżką ze zwróconą dokładną treścią — jedno polecenie zamiast
konfigurowania pełnego serwera WWW do szybkiego podglądu/udostępnienia katalogu.

**7. `rclone obscure` — zaciemnianie hasła do configu**
```
rclone obscure "haslo-jawne"
```
Wynik potwierdzony testem: ciąg pozornie losowy (`OKQ8hh1S8Rrk0jDp7iYmOXxogsk3hSH6xs2v`) — **to
NIE jest silne szyfrowanie** (rclone dokumentuje to wprost — obfuskacja chroni przed przypadkowym
odczytem hasła wzrokiem w pliku konfiguracyjnym, nie przed celowym atakiem); nigdy nie traktuj tego
jako wystarczającego zabezpieczenia prawdziwie wrażliwego hasła bez dodatkowej ochrony samego pliku
konfiguracyjnego.

**8. `lftp pget` — pobranie równoległe przez HTTPS (działa przez pośrednik)**
```
mkdir -p pobrane
lftp -c "pget -n 4 -O pobrane https://raw.githubusercontent.com/git/git/master/README.md"
```
Wynik potwierdzony testem: **0,183 s**, plik **3808 B** poprawnie pobrany. **Pułapka potwierdzona
testem: BEZ wcześniejszego `mkdir -p pobrane` polecenie kończy się błędem `Nie ma takiego pliku ani
katalogu`** — `pget -O KATALOG` wymaga ISTNIEJĄCEGO katalogu docelowego, nie tworzy go samo (inaczej
niż wiele innych narzędzi pobierających).

**9. `lftp mirror` ze źródła lokalnego (`file://`)**
```
lftp -c "mirror file://$(pwd)/zrodlo $(pwd)/lftp_cel"
```
Wynik potwierdzony testem: wszystkie trzy pliki (w tym z podkatalogu) poprawnie skopiowane —
potwierdza, że `lftp mirror` obsługuje źródło `file://` identycznie jak prawdziwy serwer FTP, co
pozwala PRZETESTOWAĆ logikę skryptu mirror lokalnie przed uruchomieniem na prawdziwym serwerze
klienta.

**10. `lftp` — połączenie FTP z prawdziwym serwerem publicznym**
```
lftp -c "open -u anonymous, ftp.gnu.org; ls"
```
Wynik potwierdzony testem: pełny listing katalogu głównego `ftp.gnu.org` (pliki, podkatalogi,
uprawnienia, rozmiary) — potwierdza, że mechanizm klienta FTP działa poprawnie, gdy sieć na to
pozwala (na ns341156 — pełny dostęp; **w piaskownicy docelowej agenta to POŁĄCZENIE NIE
PRZEJDZIE** przez pośrednika ograniczonego do portów 80/443, port FTP to 21).

**11. Pełna lista dostępnych backendów `rclone`**
```
rclone config providers
```
Wynik potwierdzony testem: **69 backendów** dostępnych na tym serwerze — nie tylko oczywiste
(`s3`, `drive`, `onedrive`, `dropbox`, `ftp`, `sftp`, `webdav`), ale też mniej znane (`hdfs`,
`storj`, `mega`, `koofr`, `internetarchive`, `opendrive`). Przed założeniem „tej chmury na pewno nie
obsługuje” sprawdź tę listę — liczba obsługiwanych usług jest znacznie szersza niż powszechnie
znane, największe nazwy.

**12. `rclone bisync` — synchronizacja DWUKIERUNKOWA**
```
rclone bisync katalog_a katalog_b --resync
```
Wynik potwierdzony testem: pierwsze uruchomienie z `--resync` (wymagane przy pierwszym użyciu pary
katalogów) poprawnie przeniosło plik `wspolny.txt` z `katalog_a` do pustego `katalog_b` — w
przeciwieństwie do `sync` (przepis 2, JEDNOKIERUNKOWY, źródło zawsze nadrzędne), `bisync` śledzi
zmiany PO OBU stronach i propaguje je w obu kierunkach przy kolejnych uruchomieniach (bez
`--resync`) — właściwe narzędzie do dwustronnej pracy z katalogiem współdzielonym między lokalną
kopią a chmurą, gdzie zmiany mogą pojawić się po dowolnej stronie.

## 5. Jakość, wydajność, limity, pułapki

- **Poziom studyjny:** dla danych wrażliwych klienta zawsze rozważ `rclone crypt` (przepis 5) jako
  warstwę dodatkową NIEZALEŻNĄ od szyfrowania samej chmury docelowej (obrona w głąb — nawet
  przejęcie konta chmurowego nie ujawnia treści bez hasła crypt).
- **Wydajność:** wszystkie testowane operacje lokalne — pojedyncze-dziesiątki milisekund; pobranie
  segmentowane `pget` (przepis 8) — 0,183 s dla pliku ~3,7 KB przez prawdziwą sieć.
  Wydajność rzeczywistych transferów chmurowych zależy głównie od przepustowości sieci i limitów
  API dostawcy, nie od narzutu samego `rclone`/`lftp`.
- **Pułapka sieciowa w piaskownicy docelowej** (sekcja 2) — NAJWAŻNIEJSZA pułapka tej paczki;
  zawsze rozróżniaj, czy backend/protokół komunikuje się po HTTP(S) (może zadziałać przez
  pośrednik) czy innym porcie (nie zadziała).
- **Pułapka `pget -O` bez istniejącego katalogu** (przepis 8) — potwierdzona bezpośrednio.
- **Pułapka `rclone obscure` mylona z prawdziwym szyfrowaniem** (przepis 7) — potwierdzona wprost w
  dokumentacji narzędzia, warta powtórzenia użytkownikowi przy konfigurowaniu poświadczeń.
- **Limit `rclone mount`** — wymaga FUSE; w piaskownicy kontenerowej bez odpowiednich uprawnień
  jądra może nie działać — nieprzetestowane w tej sesji, traktuj jako niepewne bez wcześniejszej
  weryfikacji `fusermount`/uprawnień w konkretnym środowisku docelowym.
- **Limit `lftp` do rzeczywistego wdrożenia klienta** — mechanizm w pełni sprawny (przepisy 9–10),
  ale w piaskownicy agenta ograniczony do przygotowania POLECEŃ/SKRYPTU do przekazania dalej, nie
  do bezpośredniego wykonania na hostingu klienta przez FTP.
- **Pułapka `rclone config create --non-interactive`** (przepis 5) — bez tej flagi polecenie
  próbowałoby zadawać pytania interaktywne, czego piaskownica bez terminala nie obsłuży; zawsze
  jawnie `--non-interactive` przy TWORZENIU konfiguracji ze skryptu, z wszystkimi wymaganymi
  parametrami podanymi z góry jako `klucz=wartość`.
- **Pułapka pliku konfiguracyjnego per-użytkownik** — `rclone` domyślnie szuka/zapisuje konfigurację
  w `~/.config/rclone/rclone.conf` (potwierdzone testem: ostrzeżenie `Config file ... not found -
  using defaults` przy pierwszym użyciu) — w piaskownicy, gdzie `$HOME` nie przetrwa między
  zadaniami, rozważ `--config ŚCIEŻKA_W_KATALOGU_ROBOCZYM` jawnie, jeśli zadanie ma wielokrotnie
  odwoływać się do tej samej, przygotowanej konfiguracji w obrębie jednego wywołania.
- **Pułapka anonimowego dostępu FTP** (przepis 10) — składnia `-u anonymous,` (z przecinkiem i
  pustym hasłem) jest tu istotna — pominięcie przecinka albo próba `-u anonymous` bez wskazania
  pustego hasła może być zinterpretowane inaczej przez niektóre serwery FTP wymagające DOWOLNEGO
  ciągu jako hasła (konwencjonalnie adresu e-mail) dla dostępu anonimowego.

## 6. Łączenie z innymi programami serwera Nexusa i weryfikacja wyniku

- **`rsync`** — alternatywa dla `rclone` przy zwykłej synchronizacji lokalnej/SSH bez potrzeby
  obsługi 70+ chmur — prostsza, gdy zakres nie wykracza poza to, co `rsync` już robi dobrze.
- **`aria2c`/`curl`** — pojedyncze pobrania HTTP bez potrzeby pełnego klienta — `lftp pget` (przepis
  8) ma sens, gdy potrzebna segmentacja/wznawianie, których prosty `curl` nie oferuje tak wygodnie.
- **`gpg`** — alternatywne/uzupełniające szyfrowanie plików PRZED wysłaniem przez `rclone`, gdy
  potrzebna kompatybilność z odbiorcą nieużywającym `rclone crypt` po drugiej stronie (`crypt`
  rozumie tylko sam `rclone` po stronie odbiorczej, `gpg` jest uniwersalnym standardem czytelnym
  przez dowolne narzędzie zgodne z OpenPGP).
- **`7z`/`tar`** — spakowanie wielu małych plików w jedno archiwum PRZED transferem, gdy narzut
  wielu osobnych żądań sieciowych (szczególnie do chmur z opłatą per operacja) przewyższa koszt
  spakowania/rozpakowania.
- **Weryfikacja wyniku bez GUI**: `rclone check` (przepis 3 — bramka integralności niezależna od
  transferu), `rclone size`/`lsl` przed i po operacji (bramka: liczba/rozmiar plików zgodne z
  oczekiwaniem), kod wyjścia obu narzędzi (niezerowy przy błędzie transferu/połączenia — zawsze
  sprawdzaj `$?` w skrypcie automatyzującym transfer, nie tylko brak wyjątku).

**Łańcuch typowego zadania — wdrożenie statycznej strony na tanim hostingu współdzielonym przez
FTP**: przygotowanie plików strony lokalnie → `lftp -c "mirror -R lokalny_katalog /public_html"`
(tryb ODWROTNY, wysyłający lokalne pliki NA serwer, wzorzec z przepisu 9 odwrócony) jako GOTOWE
POLECENIE do przekazania użytkownikowi/Operatorowi z dostępem sieciowym do hostingu klienta (agent
sam nie wykona tego w piaskownicy, sekcja 2) → alternatywnie, jeśli klient udostępnia dostęp przez
SFTP/S3-kompatybilne API po HTTPS, `rclone sync` (przepis 2) z odpowiednim backendem jako realnie
WYKONYWALNA przez agenta ścieżka (o ile backend komunikuje się po porcie 443). Łańcuch alternatywny —
kopia zapasowa zaszyfrowana w chmurze klienta: `rclone config create ...crypt...` (przepis 5) →
`rclone sync katalog_zrodlowy szyfrowany_remote:` → weryfikacja `rclone check` (przepis 3) → dane
klienta trafiają do chmury WYŁĄCZNIE w postaci zaszyfrowanej, czytelne z powrotem jedynie przez
remote `crypt` ze znanym hasłem.

**Dlaczego rozróżnienie `copy`/`sync`/`bisync` ma znaczenie praktyczne, nie tylko terminologiczne:**
`copy` (przepis 1) nigdy nic nie usuwa — bezpieczne domyślne dla „dograj nowe pliki”; `sync` (przepis
2) czyni cel DOKŁADNYM lustrem źródła, co oznacza realne ryzyko utraty danych po stronie celu, jeśli
źródło jest niekompletne w chwili uruchomienia — zawsze `rclone check`/`--dry-run` PRZED pierwszym
`sync` na prawdziwych danych klienta; `bisync` (przepis 12) dla scenariusza, gdzie OBIE strony mogą
się zmieniać niezależnie, wymaga stanu początkowego (`--resync`) i późniejszej dyscypliny
regularnych uruchomień, żeby nie zgubić śledzenia zmian.

## 7. Licencja i dalsza dokumentacja (rclone, lftp)

Oba narzędzia rozwijane są aktywnie przez własne, niezależne społeczności open source od wielu lat,
co przekłada się na szeroką, aktualną dokumentację i stabilność API wiersza poleceń używanego w
tej sekcji.

Pełna lista opcji: `rclone help flags`, `rclone COMMAND --help` (np. `rclone sync --help` pokazuje
dziesiątki flag filtrowania: `--exclude`, `--include`, `--max-age`, `--min-size` — przydatne przy
selektywnej synchronizacji tylko części dużego katalogu), `lftp -c "help POLECENIE"` (dokumentacja
konkretnego polecenia wewnętrznego `lftp` z linii poleceń, bez opuszczania terminala).

rclone: **licencja MIT** — w pełni wolne oprogramowanie, bez jakichkolwiek ograniczeń użycia komercyjnego w dowolnym projekcie prowadzonym dla klienta agenta. lftp: **GNU General Public License v3.0** — wolne oprogramowanie; używanie do transferu plików klienta (w tym w ramach usługi
komercyjnej) nie podlega ograniczeniom GPL dotyczącym dystrybucji zmodyfikowanego kodu samego
`lftp`. Brak modeli AI, brak zależności od danych objętych osobną, dodatkową licencją wymagającą osobnej uwagi.

## Polecenie aria2c – pobieranie wieloma połączeniami

`aria2c` (aria2 1.37, `/danaco/programy/bin/aria2c`) pobiera pliki z HTTP/HTTPS, FTP, BitTorrent i Metalink, dzieląc plik na kilka połączeń i wznawiając przerwane pobieranie. Komunikaty są po polsku. Nie obsługuje adresów `file://` (błąd „Nierozpoznane URI lub nieobsługiwany protokół”).

| Opcja | Znaczenie |
|---|---|
| `-d KATALOG`, `-o NAZWA` | katalog docelowy i nazwa pliku |
| `-x N`, `-s N` | maks. połączeń do jednego serwera i liczba części (dla dużych plików 4–8) |
| `-c` | wznowienie przerwanego pobierania |
| `-i PLIK` | lista adresów z pliku, jeden na wiersz |
| `-q` | tryb cichy; kod 0 oznacza sukces |
| `--checksum=sha-256=SUMA` | weryfikacja sumy po pobraniu |

Próba: serwer `python3 -m http.server 18765 --bind 127.0.0.1` w katalogu z plikiem, a potem `aria2c -q -d katalog -o kopia.txt http://127.0.0.1:18765/plik.txt` – kod 0, plik zgodny z oryginałem. Pobrania robi się do katalogu tymczasowego lub projektu; dla chmur i FTP z uwierzytelnianiem lepsze są `rclone` i `lftp` opisane wyżej.
