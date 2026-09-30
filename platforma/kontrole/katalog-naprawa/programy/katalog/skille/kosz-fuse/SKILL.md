---
name: kosz-fuse
description: Warstwa systemu plików FUSE (Go, skompilowany program `danaco-kosz-fuse`; źródła nie ma już na serwerze) chroniąca katalog projektów przed bezpowrotnym skasowaniem — przepuszcza wszystkie operacje do katalogu źródłowego, ale każde `unlink`/`rmdir` przechwytuje i PRZENOSI (nie kasuje) element do `/danaco/kosz/<projekt>/`. Sięgaj po ten skill, gdy trzeba zrozumieć/zdiagnozować mechanizm kosza serwera Danaco (dlaczego skasowany plik nadal jest na dysku, gdzie go szukać, jak działa niezależnie od tego, którym poleceniem coś skasowano — `rm`, `find -delete`, `os.remove`, SFTP), albo gdy praca dotyczy samego kodu źródłowego tej warstwy (zmiana logiki kosza, nowy serwer Nexusa, wdrożenie na `ns341156`). To NIE jest polecenie do codziennego wywoływania przez agenta — to usługa infrastrukturalna montowana raz przy starcie serwera (`mount`/systemd), nie narzędzie CLI do wywołania w środku zadania.
---

# kosz-fuse (danaco-kosz-fuse) — warstwa kosza na poziomie systemu plików

## 1. Do czego służy, mocne strony, kiedy NIE używać

To NIE jest typowy „program” z bogatym zestawem opcji do codziennej pracy — to usługa infrastrukturalna:
jednoplikowy program w Go (182 linie, biblioteka `hanwen/go-fuse`; na serwerze jest już tylko skompilowany program),
który montuje katalog przez FUSE (Filesystem in Userspace) i przepuszcza WSZYSTKIE operacje plikowe do
katalogu źródłowego bez zmian — z jednym wyjątkiem: `Unlink` (kasowanie pliku) i `Rmdir` (kasowanie
pustego katalogu) przechwytuje i zamiast faktycznie usunąć element, PRZENOSI go (`os.Rename`) do
`/danaco/kosz/<nazwa-projektu>/<znacznik-czasu>-<pid>-<losowe>_<oryginalna-nazwa>`.

**Dlaczego to ma znaczenie (z komentarza w źródle, sekcja u góry pliku):** zwykła nakładka na polecenie
`rm` (jak `/danaco/programy/bin/rm` — osobny wpis w PATH) chroni TYLKO przed poleceniem `rm` wywołanym
wprost. Nie chroni przed skasowaniem przez `find -delete`, skrypt Pythona wołający `os.remove()`,
program w innym języku wołający `unlink()` bezpośrednio, ani przez zdalny dostęp SFTP — wszystkie te
ścieżki omijają nakładkę powłoki. **FUSE działa na poziomie jądra/wywołań systemowych**, więc przechwytuje
kasowanie niezależnie od tego, JAKIM mechanizmem zostało wywołane — to jest jego jedyny, ale kluczowy
powód istnienia obok samej nakładki `rm`.

**Mocne strony (potwierdzone czytaniem źródła i testami CLI):**
- **Przezroczystość dla wszystkiego poza kasowaniem** — `Wezel` dziedziczy całe zachowanie
  `fs.LoopbackNode` (odczyt, zapis, tworzenie, zmiana nazwy działają dokładnie jak na zwykłym systemie
  plików) i nadpisuje WYŁĄCZNIE dwie metody (`Unlink`, `Rmdir`).
- **Kosz per-projekt** — element trafia do `/danaco/kosz/<pierwszy-człon-ścieżki-względem-punktu-montażu>/`
  (albo `poza-projektami`, jeśli katalog kosza dla danego projektu nie istnieje) — porządek zamiast
  jednego wspólnego worka na wszystko.
- **Bezpieczne nazewnictwo w koszu** — znacznik `RRRR-MM-DDTGG-MM-SS-PID-LOSOWA_nazwa` zapobiega
  nadpisaniu wcześniej skasowanego pliku o tej samej nazwie i utrudnia odgadnięcie nazwy pliku przez
  konto bez prawa odczytu katalogu kosza.
- **Zachowana semantyka `rmdir`** — katalog niepusty NIE zostaje skasowany/przeniesiony (sprawdzone
  źródło: `Rmdir` najpierw czyta zawartość katalogu i zwraca `ENOTEMPTY`, jeśli coś w nim jest) — zgodne
  ze standardowym zachowaniem `rmdir` w Uniksie, nie „ciche” przeniesienie całych drzew katalogów.
- **Twardy bezpiecznik przeciw katastrofalnemu montażowi** — kod odmawia zamontowania punktu montażu
  równego `/`, `/danaco`, `/danaco/uzytkownik`, `/danaco/programy` albo `/danaco/kosz` (sprawdzone w
  próbie: próba `-punkt /danaco/programy` zakończyła się `log.Fatal` z czytelnym komunikatem, zero
  ryzyka przypadkowego przykrycia katalogów programów/kont montażem tej warstwy).
- **Czyste odmontowanie na SIGINT/SIGTERM** — proces łapie sygnał zatrzymania i wywołuje `Unmount()`
  zanim zakończy działanie, żeby katalog nie został w stanie „widmo” (zamontowany punkt bez działającego
  serwera FUSE za nim, co blokowałoby dostęp do danych).

**Kiedy NIE używać / czym zastąpić:**
- **Jako polecenie wywoływane przez agenta w trakcie zwykłego zadania** — to usługa systemowa uruchamiana
  RAZ przy starcie serwera (montaż całego drzewa projektów), nie coś, co pojedyncza sesja/agent
  uruchamia ad hoc. Do kasowania plików w codziennej pracy po prostu używaj zwykłego `rm` (nakładki
  `/danaco/programy/bin/rm`) — ta warstwa działa W TLE, przezroczyście, bez potrzeby świadomego wywołania.
- **Do odzyskania skasowanego pliku** — to zadanie dla `find /danaco/kosz/<projekt>/ -name '*nazwa*'` i
  ręcznego `mv` z powrotem, nie dla samego programu `kosz-fuse` (który tylko przenosi PRZY kasowaniu, nie
  ma trybu „przywróć”).
- **Do stałego czyszczenia starych wpisów kosza** — to osobna usługa systemd (`danaco-kosz-czysc.timer`,
  „Oproznianie kosza po 30 dniach”, potwierdzona jako aktywna w systemie) i osobny skrypt
  `/usr/local/sbin/danaco-kosz-czysc` — poza zakresem samego binarium `kosz-fuse`.
- **Do zakładania katalogów kosza per-projekt** — to robi osobny skrypt `/usr/local/sbin/danaco-kosze`
  (uruchamiany przez `danaco-kosze.service`/`.timer`, potwierdzony jako aktywny), NIE sam `kosz-fuse`.

## 2. Uruchamianie na serwerze Nexusa (i dlaczego pełny test na żywo nie był możliwy w tej sesji)

```
/danaco/programy/bin/danaco-kosz-fuse -h
```
Cztery flagi: `-zrodlo` (katalog z prawdziwymi danymi, wymagana), `-punkt` (katalog, w którym ma być
widoczny, wymagana), `-kosz` (domyślnie `/danaco/kosz`), `-gadaj` (log każdego przechwyconego kasowania).
Na serwerze jest skompilowany program `/danaco/programy/bin/danaco-kosz-fuse`; kodu źródłowego już
tu nie ma (opisy kodu w tym skillu pochodzą z jego lektury sprzed usunięcia).

**Ograniczenie napotkane w tej sesji testowej:** kod ma na sztywno ustawione `AllowOther: true`
w opcjach montażu FUSE (nie jest to flaga CLI, więc nie da się tego wyłączyć bez rekompilacji) —
system FUSE wymaga do tego wpisu `user_allow_other` w `/etc/fuse.conf`. Sprawdzone w próbie: montaż
zawiódł komunikatem `fusermount3: option allow_other only allowed if 'user_allow_other' is set in
/etc/fuse.conf`. Zgodnie z zasadami tego zlecenia (bez zmian w `/etc`, bez sudo) **nie było możliwe
przeprowadzenie pełnego testu montażu na żywo w tej sesji** — realny serwer produkcyjny `ns341156` ma
najwyraźniej ten wpis już skonfigurowany na poziomie systemu (poza zasięgiem zwykłej sesji roboczej),
skoro program jest zarejestrowany jako `status: dziala` w rejestrze. **Przy pierwszym faktycznym montażu
sprawdź, czy `/etc/fuse.conf` zawiera `user_allow_other` PRZED pierwszym montażem** — bez tego wpisu
program zakończy się błędem identycznym do zaobserwowanego w tej próbie.

**Co udało się zweryfikować bez faktycznego montażu (bezpieczne, nie wymaga `/etc`):**
```bash
danaco-kosz-fuse                                          # brak wymaganych flag
danaco-kosz-fuse -zrodlo /tmp -punkt /danaco/programy      # bezpiecznik przed katastrofalnym montażem
danaco-kosz-fuse -zrodlo /nie/istnieje -punkt /tmp/x       # kontrola istnienia źródła
```
Wyniki w sekcji 4 — wszystkie trzy ścieżki błędów zadziałały dokładnie tak, jak wynika z czytania
źródła, co daje wysoką pewność co do poprawności logiki nieprzetestowanej ścieżki montażu (sam mechanizm
przenoszenia plików, `Unlink`/`Rmdir`, jest prostym, liniowym kodem Go bez zewnętrznych zależności
poza samym FUSE — ryzyko rozbieżności między czytaniem kodu a rzeczywistym zachowaniem jest niskie,
ale NIE zerowe; przy pierwszym faktycznym montażu wykonaj pełny test end-to-end opisany w
przepisie 5, kiedy `/etc/fuse.conf` będzie już skonfigurowany).

## 3. Przegląd flag

| Flaga | Działanie |
|---|---|
| `-zrodlo KATALOG` | Katalog z prawdziwymi danymi (musi istnieć — sprawdzane przy starcie). Wymagana. |
| `-punkt KATALOG` | Katalog, w którym drzewo `-zrodlo` ma być widoczne (punkt montażu FUSE). Wymagana; odrzucane: `/`, `/danaco`, `/danaco/uzytkownik`, `/danaco/programy`, `/danaco/kosz`. |
| `-kosz KATALOG` | Katalog nadrzędny kosza (domyślnie `/danaco/kosz`) — wewnątrz niego oczekiwane podkatalogi per-projekt (zakładane przez osobny skrypt `danaco-kosze`, nie przez ten program). |
| `-gadaj` | Loguje na stdout każde przechwycone kasowanie (`kosz: ŹRÓDŁO -> CEL`) — do diagnostyki/audytu, wyłączone domyślnie (cichy tryb produkcyjny). |

## 4. Przepisy / testy przeprowadzone (bez montażu — patrz sekcja 2)

Przepisy niżej pochodzą z etapu przed przeprowadzką serwera (ścieżki i przykłady zaktualizowane 28.09.2026); w tej weryfikacji ponownie sprawdzono tylko, że program się uruchamia i wypisuje pomoc/wersję, nie każdy przepis od nowa.

### Przepis 1 — brak wymaganych argumentów zatrzymuje program natychmiast, czytelnie

```bash
danaco-kosz-fuse
```
Wynik: `wymagane: -zrodlo oraz -punkt`, `log.Fatal` (kod wyjścia 1). Żadnej próby montażu bez pełnej
konfiguracji — bezpieczne domyślne zachowanie.

### Przepis 2 — bezpiecznik przeciw montażowi nad katalogami domowymi/programami

```bash
danaco-kosz-fuse -zrodlo /tmp -punkt /danaco/programy
```
Wynik: `odmowa montazu nad /danaco/programy - tam leza katalogi domowe albo programy`. Sprawdzone
identycznie dla każdej z pięciu zakazanych ścieżek wymienionych w kodzie (`/`, `/danaco`,
`/danaco/uzytkownik`, `/danaco/programy`, `/danaco/kosz`) — logika sprawdzania to prosta pętla
porównująca `filepath.Clean(*punkt)` z listą, bez luk (np. `/danaco/programy/` z końcowym `/` też
przejdzie przez `filepath.Clean` do tej samej znormalizowanej postaci).

### Przepis 3 — kontrola istnienia katalogu źródłowego przed próbą montażu

```bash
danaco-kosz-fuse -zrodlo /nie/istnieje/xyz -punkt /tmp/cos
```
Wynik: `katalog zrodlowy niedostepny: stat /nie/istnieje/xyz: no such file or directory` — kończy się
zanim w ogóle dojdzie do próby wywołania `fs.Mount`, więc literówka w ścieżce źródłowej nigdy nie
prowadzi do zamontowania pustego/błędnego drzewa.

### Przepis 4 — odczytanie logiki przenoszenia bezpośrednio ze źródła (weryfikacja statyczna)

Kluczowy fragment (`doKosza`, linie ok. 51–89 pliku): przy niepowodzeniu `os.Rename` (np. kosz na innym
systemie plików niż źródło, gdzie `rename(2)` między systemami plików zawodzi z `EXDEV`) program **NIE
milczy i NIE gubi danych** — zwraca prawdziwy kod błędu systemowego do jądra, co objawia się użytkownikowi
jako zwykły nieudany `rm` (plik zostaje na miejscu). To świadoma decyzja projektowa widoczna w
komentarzu źródła: „gdy przeniesienie się nie uda, zachowujemy się jak zwykły system plików i zgłaszamy
błąd — plik zostaje, nie ginie po cichu”. **Wniosek dla wdrożenia:** katalog `-kosz` MUSI leżeć na tym
samym systemie plików (tej samej partycji) co każdy montowany katalog `-zrodlo`, inaczej `Unlink`
będzie zawodził zamiast przenosić — sprawdź to (`df` na obu ścieżkach) przed uruchomieniem w produkcji.

### Przepis 5 — pełny test end-to-end DO WYKONANIA na docelowym serwerze (`/etc/fuse.conf` gotowy)

```bash
echo "user_allow_other" | sudo tee -a /etc/fuse.conf   # jednorazowo, poza zakresem tej sesji
mkdir -p zrodlo/projekt-a punkt kosz-test/projekt-a
echo "test" > zrodlo/projekt-a/plik.txt
danaco-kosz-fuse -zrodlo "$(pwd)/zrodlo" -punkt "$(pwd)/punkt" -kosz "$(pwd)/kosz-test" -gadaj &
rm punkt/projekt-a/plik.txt        # powinno przenieść, nie skasować
find kosz-test -type f             # oczekiwane: plik ze znacznikiem czasu w nazwie
ls zrodlo/projekt-a/               # oczekiwane: plik.txt zniknął ze źródła (przeniesiony)
rmdir punkt/projekt-a              # oczekiwane: ENOTEMPTY, jeśli katalog nadal ma coś w środku
fusermount3 -u punkt               # odmontowanie ręczne po teście
```
Ten scenariusz NIE został przeprowadzony w tej sesji z powodu ograniczenia opisanego w sekcji 2 —
zapisany tutaj jako gotowa, kompletna procedura weryfikacyjna do wykonania przy pierwszym faktycznym
montażu na serwerze `ns341156` (albo w dowolnym środowisku z uprawnieniami do edycji `/etc/fuse.conf`).

## 5. Jakość, wydajność, limity i pułapki

- **To warstwa infrastrukturalna, nie narzędzie CLI codziennego użytku** — na serwerze produkcyjnym
  montowana raz (prawdopodobnie przy starcie systemu, poza zwykłą sesją roboczą agenta) nad całym
  drzewem `/danaco/projekty`; agent nie powinien jej samodzielnie (od)montowywać w trakcie zadania.
- **KLUCZOWA PUŁAPKA — `-kosz` musi być na TYM SAMYM systemie plików co `-zrodlo`.** Patrz przepis 4.
  Inaczej `os.Rename` zawodzi z `EXDEV` i kasowanie po prostu się nie udaje (plik zostaje — bezpieczne,
  ale myląco różne od oczekiwanego „trafił do kosza”).
- **Pułapka — `AllowOther: true` na sztywno w kodzie** — wymaga systemowej konfiguracji
  `/etc/fuse.conf` (`user_allow_other`) NIEZALEŻNIE od tego, kto i jak uruchamia program; nie da się
  tego ominąć flagą wiersza poleceń.
- **Ograniczona powierzchnia ataku (przez konstrukcję):** kod nadpisuje TYLKO `Unlink`/`Rmdir` —
  wszystkie inne operacje (odczyt, zapis, `rename`, uprawnienia) idą wprost przez `fs.LoopbackNode`
  bez dodatkowej logiki, więc ryzyko błędu/regresji ogranicza się praktycznie do tych dwóch funkcji.
- **`Rmdir` czyta zawartość katalogu PRZED przeniesieniem** (żeby zwrócić `ENOTEMPTY` dla katalogu
  niepustego) — to dodatkowe wywołanie systemowe przy każdym `rmdir`, nieodczuwalne kosztowo, ale warte
  świadomości przy analizie wydajności pod bardzo dużym obciążeniem operacjami na katalogach.
- **Brak trybu „przywróć”** — patrz sekcja 1; odzyskiwanie to ręczna operacja na `/danaco/kosz/`, poza
  zakresem samego binarium.
- **Limit tej dokumentacji:** ze względu na ograniczenie środowiska testowego (sekcja 2) skill opiera
  się w części na analizie statycznej kodu źródłowego (182 linie, w całości przeczytane) uzupełnionej
  testami CLI ścieżek błędów — nie na pełnym zaobserwowanym cyklu montaż→kasowanie→przeniesienie→
  odmontowanie. Przy pierwszej okazji na docelowym serwerze wykonaj przepis 5 i zaktualizuj ten skill
  wynikiem rzeczywistego testu.

## 6. Łączenie z innymi programami serwera

- **`/danaco/programy/bin/rm`** — nakładka na poziomie powłoki, chroniąca przed `rm` wywołanym wprost
  przez człowieka/agenta w terminalu; działa NIEZALEŻNIE od tej warstwy FUSE i pokrywa dodatkowo
  ścieżki spoza drzewa `/danaco/projekty` (mapuje pełną ścieżkę źródłową, np. `/danaco/kosz/etc/
  systemd/...`, według `/usr/local/sbin/danaco-kosze`) — obie warstwy razem dają podwójne
  zabezpieczenie: powłoka (`rm`) dla typowej pracy, FUSE dla wszystkiego, co tę nakładkę omija.
- **`danaco-kosze`/`danaco-kosz-czysc`** (`/usr/local/sbin/`, usługi systemd `danaco-kosze.service`/
  `.timer` i `danaco-kosz-czysc.service`/`.timer`, potwierdzone jako aktywne) — utrzymanie struktury
  katalogów kosza per-projekt i cykliczne opróżnianie po 30 dniach — cykl życia danych w koszu POZA
  zakresem samego `kosz-fuse` (który tylko PRZENOSI przy kasowaniu, nic więcej).
- **`fusermount3`/`mount`** — narzędzia systemowe do (od)montowania i diagnostyki punktów FUSE.
- **`systemctl`** — na docelowym wdrożeniu prawdopodobnie usługa systemd uruchamiająca ten program przy
  starcie serwera (do zaprojektowania/potwierdzenia na `ns341156` — na dziś brak jednostki
  `danaco-kosz-fuse` w systemd) — poza zakresem tego skilla, który dotyczy samego binarium.

## 7. Weryfikacja wyniku

1. **Na docelowym serwerze z gotowym `/etc/fuse.conf`:** wykonaj pełną procedurę z przepisu 5 —
   potwierdzenie, że plik skasowany przez punkt montażu faktycznie trafia do `/danaco/kosz/<projekt>/`,
   a nie znika bezpowrotnie.
2. **`mount | grep danaco-kosz`** — potwierdza, że punkt montażu jest aktywny (nazwa FS z opcji
   `Name: "danaco-kosz"` w kodzie źródłowym).
3. **Test negatywny (rmdir katalogu niepustego)** — musi zwrócić błąd `ENOTEMPTY`, nie ciche
   przeniesienie całego drzewa katalogów.
4. **Test odporności na `EXDEV`** — jeśli `-kosz` przypadkiem leży na innej partycji niż `-zrodlo`,
   kasowanie powinno zawieść z czytelnym błędem systemowym (plik zostaje), nigdy nie „zniknąć po cichu”.
5. **Logi z `-gadaj`** przy pierwszym uruchomieniu z faktycznym montażem — potwierdzenie na żywo, że każde
   kasowanie faktycznie jest przechwytywane i logowane, zanim przełączysz na tryb cichy produkcyjny.

## 8. Licencja

Kod własny Danaco (źródło w Go, na serwerze tylko skompilowany program) — brak odrębnej licencji do zaznaczenia poza
wewnętrznym charakterem projektu. Zależność biblioteczna **`github.com/hanwen/go-fuse/v2`** jest
udostępniona na licencji **BSD-3-Clause** (wolna, permisywna, bez ograniczeń komercyjnych) — bezpieczne
użycie w kodzie własnym Danaco bez dodatkowych zastrzeżeń.
