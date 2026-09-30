---
name: rsync
description: Synchronizacja plików i katalogów (rsync 3.4.1) — kopiuje tylko różnice, zachowuje uprawnienia/czasy/dowiązania (`-a`), potrafi usuwać w celu to, czego nie ma w źródle (`--delete`), buduje kopie przyrostowe przez twarde dowiązania (`--link-dest`) i sprawdza na sucho (`--dry-run`). Użyj tego skilla, gdy trzeba zsynchronizować dwa katalogi (lokalnie), skopiować drzewo z zachowaniem metadanych (lepiej niż `cp -r`), zrobić kopię przyrostową bez duplikowania, albo bezpiecznie sprawdzić PRZED wykonaniem, co operacja zrobi. Wyzwalacze: „zsynchronizuj katalogi", „skopiuj tylko zmiany", „kopia przyrostowa", „wdróż pliki na serwer". UWAGA: SSH (port 22) jest w piaskownicy zablokowane — rsync działa tu lokalnie; chmura → `rclone`.
---

# rsync — synchronizacja plików i katalogów

## 1. Do czego służy i kiedy sięgać, a kiedy NIE

`rsync` (3.4.1) synchronizuje zawartość dwóch katalogów (lokalnie albo przez SSH/protokół rsync):
transferuje tylko RÓŻNICE (nowe/zmienione pliki; przy transferze zdalnym algorytm rolling-checksum na
poziomie bloków przesyła tylko zmienione fragmenty), zachowuje uprawnienia, właściciela, czasy,
dowiązania (`-a`), i opcjonalnie usuwa w celu to, czego już nie ma w źródle (`--delete`).

**Mocne strony (zweryfikowane):**
- **`-a` (archive)** = `-rlptgoD` (rekurencja, dowiązania, uprawnienia, czasy, grupa, właściciel, pliki
  specjalne) — jedno polecenie zamiast siedmiu flag `cp`.
- **Idempotentny** — powtórne uruchomienie na niezmienionych danych nic nie kopiuje (zweryfikowano:
  0 plików przesłanych na drugim przebiegu) — bezpieczne do wielokrotnego wywołania w skrypcie.
- **`--delete`** czyni cel LUSTREM źródła (zweryfikowano usunięcie nadmiarowego pliku).
- **`--link-dest`** — migawki przyrostowe: niezmienione pliki to TWARDE dowiązania do poprzedniej
  migawki (zweryfikowano: ten sam inode), więc N migawek zajmuje ~tyle co jedna + zmiany.
- **`--dry-run` (`-n`)** — pokazuje, co operacja zrobi, bez robienia (kluczowe przed `--delete`).

**Kiedy NIE używać i czym zastąpić na tym serwerze:**
- **Transfer na zdalny serwer przez SSH** — w piaskownicy port 22 jest ZABLOKOWANY (pośrednik przepuszcza
  tylko 80/443); rsync przez SSH wymaga tego samego tunelowania co w skillu `ssh`. Lokalnie działa bez
  ograniczeń.
- **Chmura (S3, Drive, OneDrive)** — `rclone`, nie rsync.
- **Spakowanie w jeden plik** — `tar` (rsync synchronizuje drzewa, nie tworzy archiwum).
- **Kopia zapasowa z deduplikacją/szyfrowaniem i retencją** — `restic`/`borg`; `--link-dest` daje proste
  migawki, ale bez deduplikacji na poziomie bloków między różnymi plikami.

## 2. Ścieżki na serwerze

| Element | Ścieżka |
|---|---|
| `rsync` | `/usr/bin/rsync` (3.4.1, protokół 32; w PATH, bez nakładki) |
| Alternatywy | `rclone` (chmura), `tar` (archiwum), `cp` (prosta kopia) |
| Rejestr | `/danaco/programy/katalog/rejestr/devops.json`, dział `devops` |

Praca bez okna, CPU + I/O. Sieć: lokalnie zbędna; zdalnie przez SSH — tu zablokowane (sekcja 1).

## 3. Pliki tymczasowe i cache

- rsync jest bezstanowy — synchronizuje wskazane katalogi. Cel i próby w **`$TMPDIR`** =
  `/danaco/cache/konta/admin/tmp` albo w katalogu projektu; NIGDY w `~` (0750) ani `/danaco/programy`.
- **`--delete` jest nieodwracalne** — zawsze poprzedź je `--dry-run`, by zobaczyć, co zniknie. `--delete`
  na złym celu (np. pusty katalog źródłowy → pusty cel) kasuje zawartość.
- **`--link-dest` migawki** dziel z poprzednią wersją przez twarde dowiązania — świetne dla miejsca, ale
  migawki MUSZĄ być na tym samym systemie plików (twarde dowiązania nie przekraczają FS).
- **`--partial`** zachowuje częściowo przesłane pliki (do wznowienia); bez tego przerwany transfer
  zostawia niekompletny plik, który rsync i tak dokończy przy kolejnym uruchomieniu.
- Duże synchronizacje na dysku 91–92% — pilnuj miejsca; `--dry-run --stats` oszacuje transfer.

## 4. Przegląd opcji

**Podstawa:** `-a` (archive = `-rlptgoD`), `-v`/`-vv` (verbose), `-n`/`--dry-run` (próba), `--stats`
(podsumowanie), `--progress`/`-P` (postęp + `--partial`), `-h` (rozmiary czytelne). **Lustro:**
`--delete` (usuń w celu nadmiarowe), `--delete-excluded`. **Filtry:** `--exclude=WZORZEC`,
`--exclude-from=PLIK`, `--include`, `--files-from=PLIK`. **Wydajność:** `-z`/`--compress` (kompresja
transferu — sens przy SSH, nie lokalnie), `--bwlimit=N` (limit pasma), `-c`/`--checksum` (porównuj sumą,
nie czasem+rozmiarem — pewniejsze, wolniejsze). **Kopie:** `--link-dest=DIR` (twarde dowiązania do
niezmienionych), `-b`/`--backup` + `--backup-dir`/`--suffix` (kopie nadpisywanych). **Zdalne:**
`-e ssh` (transport), `user@host:/ścieżka` (na serwerze zablokowane, sekcja 1).

## 5. Przepisy krok po kroku (przetestowane)

Przed pracą: `export TMPDIR=/danaco/cache/konta/admin/tmp`. Próby: `$TMPDIR/rsync/`.

### Przepis 1 — synchronizacja katalogu z zachowaniem metadanych (`-a`) — ZWERYFIKOWANE
```bash
rsync -a src/ dst/
```
Zweryfikowano: skopiowało `a.txt`, `c.txt`, `sub/b.txt` z zachowaniem struktury. `-a` zachowuje
uprawnienia, czasy, dowiązania — lepsze niż `cp -r` (który gubi część metadanych). UKOŚNIK MA ZNACZENIE
(sekcja 5a): `src/` kopiuje ZAWARTOŚĆ, `src` kopiuje sam katalog.

### Przepis 2 — próba na sucho PRZED wykonaniem (`--dry-run`) — ZWERYFIKOWANE
```bash
rsync -a --dry-run -v src/ dst/
```
Zweryfikowano: wypisało listę plików do przesłania bez ich kopiowania. ZAWSZE uruchom `--dry-run` przed
operacją z `--delete` albo na nieznanym celu — zobaczysz dokładnie, co się stanie. To najtańsze
zabezpieczenie przed przypadkowym skasowaniem/nadpisaniem.

### Przepis 3 — cel jako lustro źródła (`--delete`) — ZWERYFIKOWANE
```bash
rsync -a --delete --dry-run src/ dst/     # NAJPIERW sprawdź, co zniknie
rsync -a --delete src/ dst/                # potem wykonaj
```
Zweryfikowano: `--delete` usunął z `dst/` plik, którego nie ma w `src/`. Czyni cel DOKŁADNYM lustrem
źródła — do wdrożeń (`dist/` → katalog serwowany) i kopii lustrzanych. **Nieodwracalne** — bezwzględnie
poprzedź `--dry-run` (przepis 2). Pusty `src/` + `--delete` = pusty `dst/`.

### Przepis 4 — wykluczanie plików (`--exclude`) — ZWERYFIKOWANE
```bash
rsync -a --delete --exclude=node_modules --exclude='*.log' src/ dst/
```
Zweryfikowano: `node_modules` wykluczone z synchronizacji. Do wdrożeń pomija zależności/logi/cache
(`node_modules`, `.git`, `*.log`, `target`). `--exclude-from=PLIK` czyta wzorce z pliku (jak
`.gitignore`). Uwaga z `--delete`: wykluczone pliki w celu ZOSTAJĄ (chyba że `--delete-excluded`).

### Przepis 5 — migawka przyrostowa (`--link-dest`) — ZWERYFIKOWANE
```bash
rsync -a src/ snapshoty/2026-09-29/                                  # pełna pierwsza migawka
rsync -a --link-dest="$PWD/snapshoty/2026-09-29" src/ snapshoty/2026-09-30/   # kolejna
```
Zweryfikowano: niezmieniony `a.txt` ma TEN SAM inode w obu migawkach (twarde dowiązanie) — nie zajmuje
miejsca dwa razy. Buduje historię wersji, gdzie każda migawka wygląda jak pełna kopia, ale współdzieli
niezmienione pliki. Migawki muszą być na TYM SAMYM systemie plików (twarde dowiązania nie przekraczają FS).

### Przepis 6 — postęp i wznawianie dużych transferów (`-P`) — WZORZEC
```bash
rsync -a -P src/ dst/          # -P = --partial --progress
```
`--progress` pokazuje postęp per plik, `--partial` zachowuje częściowo przesłane pliki (wznowi przy
kolejnym uruchomieniu zamiast zaczynać od zera). Do dużych drzew/plików — widać, co się dzieje, i
przerwanie nie marnuje przesłanego już fragmentu.

### Przepis 7 — porównanie sumą kontrolną (`--checksum`) — WZORZEC
```bash
rsync -a -c src/ dst/
```
Domyślnie rsync uznaje plik za niezmieniony, gdy zgadzają się CZAS i ROZMIAR (szybkie). `-c` liczy sumę
kontrolną każdego pliku — pewniejsze (wychwyci zmianę treści przy zachowanym czasie/rozmiarze), ale
wolniejsze (czyta całość). Używaj, gdy czasy modyfikacji są niewiarygodne albo po podejrzeniu uszkodzenia.

### Przepis 8 — kopia nadpisywanych plików (`--backup`) — WZORZEC
```bash
rsync -a -b --backup-dir="$TMPDIR/kopie-$(date +%F)" src/ dst/
```
`-b` zachowuje poprzednie wersje nadpisywanych/usuwanych plików; `--backup-dir` zbiera je w osobnym
katalogu (zamiast sufiksu `~` obok). Bezpieczna synchronizacja z możliwością cofnięcia — cel się
aktualizuje, ale poprzednie wersje trafiają do kopii.

### Przepis 9 — transfer przez SSH (tu ZABLOKOWANY) — WG REJESTRU
```bash
rsync -az --delete -e ssh dist/ wdrozenie@serwer:/srv/www/strona/
```
Wzorzec wdrożenia (z rejestru): `-a` (metadane), `-z` (kompresja transferu — sens PRZY SSH), `--delete`
(lustro), `-e ssh` (transport). **Na tym serwerze port 22 jest zablokowany** (pośrednik przepuszcza
80/443), więc to działa tylko przy tunelowaniu jak w skillu `ssh`. Lokalnie `-z` jest zbędne (nie ma
sieci do skompresowania).

### Przepis 10 — ograniczenie pasma i statystyki (`--bwlimit`/`--stats`) — WZORZEC
```bash
rsync -a --bwlimit=10m --stats src/ dst/
```
`--bwlimit=10m` ogranicza transfer do 10 MB/s (by nie zająć całego łącza/I/O na współdzielonym serwerze);
`--stats` podsumowuje (ile plików, bajtów, przyspieszenie). Do dużych synchronizacji w godzinach pracy
innych usług.

## 5a. Ukośnik na końcu źródła i algorytm delta (dwie rzeczy, które trzeba rozumieć)

Najczęstsza pomyłka rsync to UKOŚNIK na końcu ścieżki ŹRÓDŁOWEJ (zweryfikowano). `rsync -a src/ dst/`
kopiuje ZAWARTOŚĆ `src` do `dst` (powstaje `dst/a.txt`, `dst/sub/...`). `rsync -a src dst/` (bez ukośnika)
kopiuje SAM KATALOG `src` do `dst` (powstaje `dst/src/a.txt`). Ukośnik na CELU nie ma znaczenia. Reguła
mnemoniczna: „ukośnik na źródle = zawartość źródła" (jakbyś wszedł do środka). Ta różnica decyduje, czy
zsynchronizujesz `dist/` do `www/` (chcesz zawartości → `dist/`) czy zagnieździsz `www/dist/` (nie
chcesz). Zawsze świadomie: potrzebujesz zawartości → ukośnik; potrzebujesz katalogu → bez.

Drugie: rsync jest EFEKTYWNY dzięki dwóm mechanizmom. Lokalnie i na starcie porównuje pliki po czasie+
rozmiarze (`-c` po sumie) i pomija niezmienione — stąd idempotentność (drugi przebieg: 0 transferu).
Przy transferze ZDALNYM działa dodatkowo algorytm delta (rolling-checksum): dla zmienionego pliku
przesyła tylko RÓŻNIĄCE SIĘ bloki, nie cały plik — dlatego rsync bije zwykłe kopiowanie przy aktualizacji
dużych plików przez sieć. Lokalnie ten mechanizm daje mniej (dysk i tak czyta całość), więc do czysto
lokalnej kopiej pełnych drzew różnica wobec `cp` jest głównie w zachowaniu metadanych i inkrementalności,
nie w algorytmie delta.

## 5b. Bezpieczeństwo `--delete`, migawki i ograniczenie SSH (specyfika serwera)

`--delete` to najostrzejsze narzędzie rsync i źródło najkosztowniejszych pomyłek. Czyni cel LUSTREM
źródła — więc jeśli źródło jest przypadkiem puste, niekompletne albo wskazane ze złym ukośnikiem, cel
zostanie WYCZYSZCZONY z tego, czego w źródle nie ma. Trzy nawyki chronią: (1) ZAWSZE `--dry-run` przed
`--delete` na nowym/ważnym celu — przeczytaj listę usuwanych; (2) upewnij się co do ukośnika źródła
(sekcja 5a) — zła kombinacja `--delete` + `src` bez ukośnika bywa zaskakująca; (3) rozważ `-b
--backup-dir` (przepis 8), by usuwane/nadpisywane pliki trafiały do kopii, nie w niebyt. Dla wdrożeń
produkcyjnych `--delete` jest właściwe (cel ma być dokładnym lustrem builda), ale właśnie tam błąd boli
najbardziej — stąd dry-run jest nienegocjowalny.

Migawki `--link-dest` to elegancki sposób na historię wersji bez marnowania miejsca: każda migawka to
pełny obraz katalogu, ale niezmienione pliki są twardymi dowiązaniami do poprzedniej (jeden inode, jedno
miejsce na dysku — zweryfikowano). Schemat „daily snapshot": migawka N używa `--link-dest` wskazującego
migawkę N-1; usunięcie starej migawki (`rm -rf`) zwalnia tylko miejsce zajęte przez pliki UNIKALNE dla
niej. Ograniczenie: to działa tylko w obrębie jednego systemu plików. Wreszcie SPECYFIKA SERWERA: rsync
przez SSH (`user@host:...`) NIE zadziała w piaskownicy, bo port 22 jest zablokowany (tylko 80/443 przez
pośrednika) — tu rsync jest narzędziem LOKALNYM. Zdalny transfer wymaga tunelowania (skill `ssh`) albo
zupełnie innej drogi (`rclone` do chmury po HTTPS). Nie planuj wdrożenia „rsync przez SSH" jako czegoś,
co po prostu zadziała z tego środowiska — najpierw rozwiąż transport.

## 5c. Bezpieczny przepływ wdrożenia i cyklicznej kopii (wzorce end-to-end)

Dwa najczęstsze zadania rsync warto mieć jako gotowe, przemyślane sekwencje. WDROŻENIE builda do
katalogu serwowanego (lokalnie albo — po rozwiązaniu transportu — zdalnie) to klasyczny „cel = lustro
źródła", ale robiony ostrożnie:

```bash
# 1) zbuduj do dist/ (poza rsync) i zweryfikuj, że dist/ NIE jest puste
[ -n "$(ls -A dist/ 2>/dev/null)" ] || { echo "dist/ puste — przerywam"; exit 1; }
# 2) PODGLĄD: co dokładnie zmieni się w celu (zwłaszcza co ZNIKNIE przez --delete)
rsync -a --delete --exclude='.well-known' --dry-run -v dist/ /srv/www/strona/
# 3) WDROŻENIE z kopią nadpisywanych, na wypadek cofnięcia
rsync -a --delete --exclude='.well-known' -b --backup-dir="$TMPDIR/wdrozenie-kopia-$(date +%F-%H%M)" \
  dist/ /srv/www/strona/
# 4) WERYFIKACJA: cel jest lustrem źródła
diff -r dist/ /srv/www/strona/ | grep -v '.well-known' | head
```

Sedno tej sekwencji: krok 1 CHRONI przed katastrofą „puste źródło + `--delete` = wyczyszczony serwer"
(najgorszy możliwy błąd rsync) — sprawdzasz, że jest co wdrażać, ZANIM uruchomisz lustro. Krok 2
(`--dry-run`) pokazuje listę usuwanych plików; jeśli widzisz tam coś nieoczekiwanego (np. cały serwis,
bo pomyliłeś ukośnik), zatrzymujesz się. `--exclude='.well-known'` chroni pliki, które MUSZĄ zostać na
serwerze mimo braku w buildzie (weryfikacja domeny, certyfikaty). Krok 3 z `--backup-dir` daje siatkę
bezpieczeństwa — nadpisane/usunięte pliki lądują w datowanej kopii w `$TMPDIR`, więc złe wdrożenie
cofniesz. Krok 4 potwierdza wynik. Na tym serwerze cel zdalny wymaga tunelu (sekcja 5b); lokalnie ta
sama sekwencja działa wprost.

CYKLICZNA KOPIA z historią (daily snapshot przez `--link-dest`):
```bash
BAZA="$TMPDIR/kopie"; WCZORAJ=$(date -d yesterday +%F); DZIS=$(date +%F)
rsync -a --delete \
  ${WCZORAJ:+--link-dest="$BAZA/$WCZORAJ"} \
  "$PROJEKT_WAZNY/" "$BAZA/$DZIS/"
```
Każdego dnia powstaje pełny obraz `"$BAZA/$DZIS"`, ale pliki niezmienione od wczoraj to twarde
dowiązania (jeden inode, zero dodatkowego miejsca — sekcja 5b). Po miesiącu masz 30 „pełnych" migawek
zajmujących ~tyle co jedna + suma zmian. Usunięcie najstarszej (`rm -rf "$BAZA/$(date -d '30 days ago'
+%F)"`) zwalnia tylko miejsce unikalne dla niej. To prosty, skuteczny backup katalogu roboczego — bez
`restic`/`borg`, ale i bez ich deduplikacji między różnymi plikami i szyfrowania (gdy tego trzeba,
przejdź na nie). Wpięte w `cron`/scheduled task daje automatyczną historię, do której zawsze można
wrócić `diff -r`.

## 6. Łączenie z innymi programami serwera

- **`rclone`** — synchronizacja z chmurą (S3/Drive/OneDrive) po HTTPS (czego rsync nie robi, a co na tym
  serwerze i tak jedyne dostępne przez sieć).
- **`ssh`** — transport dla rsync zdalnego; na serwerze wymaga tunelowania (port 22 zablokowany).
- **`tar`** — gdy cel to JEDEN plik-archiwum, nie zsynchronizowane drzewo; `tar -cf - | ssh 'tar -xf -'`
  to alternatywa dla rsync przy jednorazowej kopii.
- **`restic`/`borg`** — kopie zapasowe z deduplikacją/szyfrowaniem/retencją (gdy `--link-dest` za mało).
- **`cron`/scheduled tasks** — cykliczne migawki `--link-dest` (daily backup).
- **`find`** → `--files-from` (synchronizuj dokładnie wybrane pliki).
- **`bramka`** — rsync to narzędzie devops; skrypt wdrożeniowy go wołający (shell) przechodzi przez
  `bramka` jak każdy kod.
- **Weryfikacja:** `--dry-run` (co zrobi), `--stats` (ile przesłano), `diff -r` źródła i celu po
  synchronizacji (czy identyczne), `-c` (porównanie sumą).

## 7. Wydajność

- **Idempotentny i inkrementalny** — kolejne uruchomienia przesyłają tylko zmiany (0 przy braku zmian).
  To czyni rsync tanim do cyklicznego uruchamiania (cron).
- **`-z` (kompresja) ma sens PRZY SSH**, nie lokalnie — lokalnie dokłada CPU bez zysku (brak sieci do
  skompresowania).
- **`-c` (checksum) jest wolniejszy** (czyta całość) — używaj tylko, gdy czasy modyfikacji zawodzą.
- **`--bwlimit`** chroni współlokatorów przed zajęciem całego I/O/łącza podczas dużej synchronizacji.
- **`--link-dest`** oszczędza DRAMATYCZNIE miejsce przy wielu migawkach (twarde dowiązania) — kluczowe na
  dysku 91–92%.
- **Wiele małych plików** jest wolniejsze niż jeden duży (narzut per plik) — dla ogromnej liczby drobnych
  plików rozważ `tar` do jednego strumienia.
- **Skanowanie drzewa** (budowa listy plików) samo w sobie kosztuje przy milionach plików — rsync musi
  zestawić stan źródła i celu. Dla bardzo dużych drzew, gdzie zmienia się mało, `--delete` wydłuża
  przebieg (musi sprawdzić, czego brakuje). Gdy zależy na czasie, a nie na idealnym lustrze, pomiń
  `--delete` i akceptuj, że cel może mieć nadmiarowe pliki.
- **Zmierz na próbce.** `rsync -a --dry-run --stats src/ dst/` pokazuje liczbę plików i szacowany transfer
  bez ruszania danych — uruchom to na reprezentatywnej próbce przed dużą synchronizacją, by oszacować
  czas i wychwycić niespodzianki (np. że wciągasz `node_modules`, bo zapomniałeś `--exclude`). To
  kosztuje ułamek pełnego przebiegu i chroni przed zajęciem I/O na godziny albo zapełnieniem dysku
  91–92%.

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| powstał `dst/src/...` zamiast `dst/...` | brak ukośnika na źródle (`src` zamiast `src/`) | dodaj ukośnik: `rsync -a src/ dst/` (sekcja 5a) |
| `--delete` skasował za dużo | złe/puste źródło albo zły ukośnik | ZAWSZE `--dry-run` najpierw; `-b --backup-dir` dla bezpieczeństwa |
| rsync przez SSH „connection refused"/timeout | port 22 zablokowany w piaskownicy | tuneluj (skill `ssh`) albo użyj `rclone`; lokalnie rsync działa |
| wykluczone pliki nadal w celu | `--exclude` nie usuwa istniejących w celu | dodaj `--delete-excluded` (ostrożnie) |
| `--link-dest` nie oszczędza miejsca | migawki na różnych systemach plików | trzymaj migawki na tym samym FS (twarde dowiązania) |
| „niezmieniony" plik nie kopiowany mimo zmiany treści | ten sam czas+rozmiar, inna treść | `-c` (porównanie sumą kontrolną) |
| transfer bez postępu, nie wiadomo co robi | brak `-P` | dodaj `-P` (`--partial --progress`) |
| zajął całe I/O/łącze | brak limitu | `--bwlimit=N` |
| `Permission denied` na `~` | cel w `~` (0750) | cel w `$TMPDIR`/projekcie |

## 9. Checklista

1. `export TMPDIR=/danaco/cache/konta/admin/tmp`; cel w `$TMPDIR`/projekcie, nie w `~`.
2. Ukośnik na źródle świadomie: `src/` = zawartość, `src` = katalog (sekcja 5a).
3. `-a` dla metadanych (nie `cp -r`); `-v`/`--stats` do podglądu.
4. **`--delete` tylko po `--dry-run`**; rozważ `-b --backup-dir`.
5. Wykluczenia: `--exclude`/`--exclude-from` (`node_modules`/`.git`/logi).
6. Migawki: `--link-dest` (ten sam FS); historia wersji bez marnowania miejsca.
7. Duże transfery: `-P` (postęp/wznawianie), `--bwlimit` (współdzielony serwer).
8. Zdalnie przez SSH: tu port 22 zablokowany → tunel (`ssh`) albo `rclone`; `-z` tylko przy SSH.
9. Niepewne czasy modyfikacji → `-c` (checksum).
10. Weryfikacja: `--dry-run`, `--stats`, `diff -r` po synchronizacji.

## 10. Ścieżka nauki

1. **Podstawa i ukośnik.** Przepisy 1–2 + sekcja 5a: `-a`, `--dry-run`, i KRYTYCZNA różnica `src/` vs
   `src`. Ten jeden szczegół to połowa pomyłek rsync.
2. **Lustro i wykluczenia.** Przepisy 3–4 + sekcja 5b: `--delete` (z dry-run!), `--exclude`. Wdrożenia.
3. **Migawki.** Przepis 5: `--link-dest`, twarde dowiązania, historia wersji bez marnowania miejsca.
4. **Duże transfery.** Przepisy 6–7, 10: `-P`, `-c`, `--bwlimit`.
5. **Zdalnie (i jego blokada).** Przepis 9 + sekcja 5b: SSH tu zablokowany; tunel albo `rclone`.
6. **Bezpieczeństwo.** Przepis 8 + sekcja 5b: `-b --backup-dir`; dlaczego `--delete` wymaga ostrożności.
7. **Integracja.** Sekcja 6: `rclone` (chmura), `tar` (archiwum), `restic`/`borg` (kopie z retencją),
   cron (cykliczne migawki). rsync to synchronizacja drzew, nie archiwum ani chmura.

## Licencja

rsync: **GNU GPLv3+** — wywoływanie jako zewnętrzny proces na serwerze jest wolne od ograniczeń;
synchronizowane dane są w całości Twoje.
