---
name: languagetool
description: LanguageTool 6.6 na serwerze Danaco (`languagetool-commandline.jar` do jednorazowej kontroli plików i stdin, `languagetool-server.jar` jako usługa HTTP na 127.0.0.1:8010 do integracji i pracy hurtowej) — sprawdzanie pisowni, gramatyki, interpunkcji i stylu polskiego tekstu (literówki, brak przecinków, powtórzenia, odmiana, false friends), z możliwością automatycznego zastosowania poprawek. Sięgaj po ten skill, gdy trzeba sprawdzić poprawność językową polskiego tekstu przed publikacją (treść strony, e-mail, dokument), zbudować bramkę korekty w potoku redakcyjnym, albo gdy pada „sprawdź pisownię", „korekta", „błędy językowe", „languagetool".
---

# LanguageTool na serwerze Danaco

## 1. Do czego służy i kiedy sięgać, a kiedy NIE

LanguageTool 6.6 to sprawdzarka gramatyki i stylu (nie tylko pisowni jak `hunspell`) — wykrywa
literówki, brakującą interpunkcję (np. przecinek przed „czy"), powtórzone wyrazy, błędy odmiany, a przy
podanym języku ojczystym typowe „false friends" (kalki). Działa w dwóch trybach: **jednorazowa kontrola
pliku/stdin** (`languagetool-commandline.jar`, przez polecenie `languagetool`) i **usługa HTTP**
(`languagetool-server.jar`) do integracji i pracy hurtowej bez uruchamiania JVM przy każdym tekście.

Sięgaj po ten skill, gdy zadanie to:
- korekta tekstu przed publikacją (treść strony, e-mail masowy, dokument dla klienta),
- bramka jakości językowej w potoku redakcyjnym (wiele plików/treści),
- integracja korekty z aplikacją działającą stale (serwer HTTP zamiast JVM per wywołanie),
- wstępne, automatyczne zastosowanie prostych poprawek (literówki) przed redakcją człowieka.

### Kiedy NIE używać i czym zastąpić na tym serwerze

- **Sama pisownia, ogromny wolumen, liczy się szybkość** — `hunspell` (słownik systemowy, także polski)
  jest lżejszy i szybszy do samej ortografii.
- **Literówki w kodzie/identyfikatorach angielskich** — `typos`, nie LanguageTool (LT sprawdza tekst
  naturalny, nie nazwy zmiennych).
- **Zgodność z przewodnikiem stylu marki** (ton, słownictwo firmowe, zakazane sformułowania) — `vale`,
  które sprawdza reguły definiowane przez organizację, nie ogólną poprawność.
- **Automatyczne poprawki na dużą skalę bez przeglądu** — `-a`/`--apply` bierze PIERWSZĄ sugestię, nie
  zawsze kontekstowo najlepszą; używaj tylko do wstępnego czyszczenia, nie jako krok ostateczny.
- **Wiele tekstów w pętli** — NIE startuj `languagetool` (JVM) per plik; użyj usługi HTTP na :8010
  (sekcja 5) albo `copy-sprawdz`.

## 2. Ścieżki na serwerze

| Element | Ścieżka |
|---|---|
| Polecenie CLI | nakładka `/danaco/programy/bin/languagetool` → `java -jar languagetool-commandline.jar` (JDK 21) |
| Pliki JAR | `/danaco/programy/serwery/languagetool/languagetool-commandline.jar` i `languagetool-server.jar` (osobna instalacja narzędzi agenta, wersja i SHA-256 archiwum w `/danaco/programy/serwery/languagetool/WERSJA`) |
| Java | `/danaco/programy/kod/java/jdk-21/bin/java` (JDK 21) |
| Usługa HTTP | `127.0.0.1:8010` — usługa systemowa `danaco-nexus-languagetool` (własna kopia programu i JDK poza `/danaco/programy`) |
| Rejestr | `/danaco/programy/katalog/rejestr/dokumenty.json`, dział `dokumenty` |

Wersja: `languagetool --version` → `LanguageTool version 6.6`. LanguageTool działa w pełni lokalnie
(słowniki i reguły w archiwum `.jar`), zero sieci potrzebnej do sprawdzania; nawet jako serwer HTTP
nasłuchuje tylko lokalnego portu.

**Zweryfikowano: na serwerze DZIAŁA już produkcyjna usługa** `danaco-nexus-languagetool`
(`org.languagetool.server.HTTPServer --port 8010`, `-Xmx1536m`). `GET http://127.0.0.1:8010/v2/languages`
zwraca listę języków — usługa żyje. **NIE startuj własnej instancji na 8010** i nie zabijaj cudzego
procesu — do integracji/pracy hurtowej wysyłaj zapytania do tej działającej usługi; do izolowanych
testów użyj innego portu.

**W piaskownicy `run_program` usługi :8010 nie ma** (proces nie widzi sieci serwera). Tam działa
polecenie `languagetool` (pliki JAR i JDK są w `/danaco/programy`), a do wielu tekstów własny serwer
testowy na innym porcie, uruchomiony w tle w tym samym skrypcie (przepis z `--port 8765`).

## 3. Pliki tymczasowe i cache

- LanguageTool jest bezstanowy (reguły w JAR) — nie ma pamięci podręcznej użytkownika. Pliki do
  sprawdzenia i wyniki (`--json`, poprawiony tekst z `-a`) trzymaj w **`$TMPDIR`** =
  `/danaco/cache/konta/admin/tmp`, nie w `~` (0750 od 29.09.2026) ani `/danaco/programy`.
- **Start JVM CLI to koszt ~kilku sekund PER wywołanie** — dla wielu plików to zabójcze; usługa HTTP
  na :8010 ma reguły już wczytane i odpowiada w milisekundach (sekcja 7).
- Uruchamiając własny serwer testowy, ogranicz pamięć (`-Xmx512m`) — na współdzielonym serwerze JVM
  bez limitu rezerwuje ~30 GB (patrz skill `jdk-21`).

## 4. Przegląd opcji

### CLI (`languagetool ...`)

| Flaga | Działanie |
|---|---|
| `-l, --language LANG` | kod języka, `pl-PL` dla polskiego |
| `-adl, --autoDetect` | wykrywa język automatycznie (bez wariantów regionalnych) |
| `-m, --mothertongue LANG` | język ojczysty — włącza wykrywanie „false friends" |
| `-d, --disable ID1,ID2` | wyłącza konkretne reguły (bez spacji) |
| `-e, --enable ID1,ID2` | włącza dodatkowe reguły |
| `--disablecategories`/`--enablecategories` | jak wyżej, na poziomie kategorii |
| `--json` | wynik jako JSON |
| `-a, --apply` | stosuje pierwszą sugestię i wypisuje poprawiony tekst |
| `-u, --list-unknown` | dodatkowo lista słów nieznanych słownikowi |
| `-r, --recursive` | praca na całym katalogu |
| `-` (jako plik) | **czyta ze stdin** (zweryfikowane — patrz przepis 1) |

### Usługa HTTP (`languagetool-server.jar`, na :8010)

| Wywołanie | Działanie |
|---|---|
| `GET /v2/languages` | lista języków (sonda „czy żyje") |
| `POST /v2/check` (`text`, `language`) | sprawdzenie, zwraca JSON z `matches[]` |
| `java -Xmx512m -jar languagetool-server.jar --port N` | własny serwer testowy na porcie N |

## 5. Przepisy krok po kroku (przetestowane)

Przed pracą: `. /danaco/programy/katalog/sciezki.sh; export TMPDIR=/danaco/cache/konta/admin/tmp`.
Próby: `$TMPDIR/lt/`.

### Przepis 1 — kontrola tekstu ze stdin (`-`) — ZWERYFIKOWANE (KOREKTA)
```bash
echo 'To jest tekst z błendem ortograficznem.' | languagetool -l pl-PL -
```
Zweryfikowano: wykrył `MORFOLOGIK_RULE_PL_PL` dla „błendem" (kolumna 17) i „ortograficznem" (25),
z komunikatem „Wykryto prawdopodobny błąd pisowni". **Korekta względem starszej wersji skilla:** stdin
przez `-` DZIAŁA (dawniej opisano brak trybu stdin). To wygodne do szybkiego sprawdzenia fragmentu bez
tworzenia pliku. Uwaga: każde wywołanie CLI startuje JVM (~kilka sekund) — do wielu tekstów użyj usługi.

### Przepis 2 — kontrola pliku z wynikiem tekstowym — ZWERYFIKOWANE (wzorzec)
```bash
languagetool -l pl-PL tekst.txt
```
Wypisuje ponumerowane błędy z linią, kolumną, `Rule ID`, komunikatem i podkreśleniem miejsca. Domyślny
tryb czytelny dla człowieka przy jednorazowej korekcie jednego dokumentu.

### Przepis 3 — wynik JSON do dalszego przetwarzania — ZWERYFIKOWANE
```bash
languagetool -l pl-PL --json tekst.txt | jq '.matches[] | {rule:.rule.id, msg:.message}'
```
Zweryfikowano strukturę JSON (`software`, `language`, `matches[]`). `--json` + `jq` to podstawa
programistycznej bramki korekty: policz błędy, filtruj po `rule.id`, wyciągnij sugestie
(`.matches[].replacements`).

### Przepis 4 — usługa HTTP :8010, sonda i sprawdzenie — ZWERYFIKOWANE
```bash
curl -s http://127.0.0.1:8010/v2/languages | head -c 80          # sonda: usługa żyje
curl -s http://127.0.0.1:8010/v2/check \
  --data-urlencode "text=To jest tekst z błendem." --data "language=pl-PL" | jq '.matches[].rule.id'
```
Zweryfikowano: `/v2/languages` zwraca listę języków, `/v2/check` zwraca pełny JSON (LanguageTool 6.6)
z `matches[]`. **To WŁAŚCIWA droga dla wielu tekstów** — usługa ma reguły wczytane, odpowiada w
milisekundach, bez kosztu startu JVM per plik. Używaj działającej usługi `danaco-nexus-languagetool`,
nie startuj własnej na 8010. API `/v2/check` przyjmuje te same strojenia co CLI, tylko jako pola
zapytania: `enabledRules`/`disabledRules` (odpowiedniki `-e`/`-d`), `motherTongue` (false friends),
`level=picky` (więcej reguł stylistycznych). Odpowiedź jest identyczna strukturalnie z `--json` z CLI,
więc kod przetwarzający jedno działa na drugim bez zmian — możesz prototypować na CLI, a wdrożyć na
usłudze. `--data-urlencode "text@plik"` wysyła zawartość pliku bez ręcznego escapowania znaków
specjalnych i polskich liter (bezpieczniejsze niż wklejanie tekstu wprost w URL).

### Przepis 5 — hurtowa korekta wielu plików przez usługę — WZORZEC
```bash
for f in "$TMPDIR"/teksty/*.txt; do
  n=$(curl -s http://127.0.0.1:8010/v2/check --data-urlencode "text@$f" --data "language=pl-PL" \
        | jq '.matches | length')
  echo "$f: $n błędów"
done
```
Pętla po plikach uderzająca w usługę HTTP — dziesiątki/setki plików sprawdzisz w sekundy, bo JVM startuje
RAZ (usługa), nie per plik. Przeciwieństwo antywzorca „`languagetool plik` w pętli" (który startowałby
JVM za każdym razem — patrz sekcja 1, kiedy NIE). `--data-urlencode "text@$f"` wczytuje zawartość pliku
i poprawnie koduje polskie znaki oraz znaki specjalne, bez ręcznego escapowania. Do bramki redakcyjnej
rozszerz pętlę o próg: zlicz `matches` po odfiltrowaniu miękkich reguł (`jq '[.matches[]|select(.rule.id|
test("MORFOLOGIK|GRAMATYKA"))]|length'`) i zwróć niezerowy kod, gdy plik przekracza dozwoloną liczbę
twardych błędów — wtedy potok redakcyjny wstrzyma publikację treści z literówkami, ignorując zarazem
kosmetyczne uwagi stylistyczne, których nie chcesz blokować.

### Przepis 6 — false friends / kalki (`-m` język ojczysty) — WZORZEC
```bash
languagetool -l pl-PL -m en tekst.txt
```
`-m en` (mothertongue) włącza reguły wykrywające typowe kalki z angielskiego (fałszywi przyjaciele) —
przydatne dla tekstów tłumaczonych z angielskiego albo pisanych przez osoby myślące po angielsku.

### Przepis 7 — wyłączenie hałaśliwych reguł (`-d`) — WZORZEC
```bash
languagetool -l pl-PL -d WHITESPACE_RULE,UPPERCASE_SENTENCE_START tekst.txt
```
`-d` wycisza reguły, które generują szum dla danego rodzaju tekstu (np. reguła wielkiej litery na
początku dla list/fragmentów). `-e` włącza dodatkowe; `--disablecategories`/`--enablecategories`
działają na poziomie całych kategorii. Świadomie dobieraj zestaw reguł do rodzaju tekstu. To samo na
usłudze HTTP polem `disabledRules` — zweryfikowano: tekst „to jest test" bez flagi daje 1 match
(`UPPERCASE_SENTENCE_START`), a z `--data "disabledRules=UPPERCASE_SENTENCE_START"` daje 0. Zbuduj raz
listę reguł nieadekwatnych do Twoich treści (np. wielka litera dla fragmentów, spacje dla tabel)
i podawaj ją konsekwentnie — inaczej szum fałszywych alarmów utopi prawdziwe błędy i redaktor przestanie
ufać wynikom. Odwrotność, `level=picky` na usłudze, WŁĄCZA dodatkowe reguły stylistyczne (parametr
zweryfikowany jako przyjmowany) — używaj, gdy chcesz surowszej kontroli stylu, nie tylko twardych błędów.

### Przepis 8 — słowa nieznane słownikowi (`-u`) — WZORZEC
```bash
languagetool -l pl-PL -u tekst.txt
```
`-u`/`--list-unknown` dopisuje listę słów spoza słownika — pomaga oddzielić prawdziwe literówki od
poprawnych nazw własnych/terminów branżowych (te ostatnie warto dodać do słownika użytkownika, by nie
zgłaszały się jako błędy).

### Przepis 9 — automatyczne zastosowanie poprawek (`-a`) OSTROŻNIE — WZORZEC
```bash
languagetool -l pl-PL -a tekst.txt > poprawiony.txt
```
`-a`/`--apply` wypisuje tekst z zastosowaną PIERWSZĄ sugestią każdej reguły — szybkie czyszczenie
literówek. **Ale pierwsza sugestia nie zawsze jest kontekstowo najlepsza** (np. przy dwuznacznej
odmianie) — używaj tylko jako wstępny krok PRZED redakcją człowieka, nigdy jako ostateczny bez
przeglądu diffa (`diff tekst.txt poprawiony.txt`). Ryzyko rośnie z rodzajem błędu: dla czystej
literówki pierwsza sugestia jest zwykle trafna, ale dla błędów gramatycznych (odmiana, zgoda rodzaju)
LanguageTool proponuje kilka wariantów i „pierwszy" bywa arbitralny. Bezpieczny wzorzec: `-a` do
wstępnego przebiegu, potem `diff` pokazuje KAŻDĄ zmianę, a redaktor akceptuje świadomie — zwłaszcza
w tekstach dla klienta, gdzie błędna „poprawka" jest gorsza niż pozostawiony drobny błąd. Do
zastosowania tylko wybranych, bezpiecznych reguł połącz `-a` z `-e` (włącz tylko np. reguły pisowni)
albo `-d` (wyłącz reguły gramatyczne z niepewnymi sugestiami).

### Przepis 10 — cały katalog naraz (`-r`) — WZORZEC
```bash
languagetool -l pl-PL -r katalog_tekstow/
```
`-r`/`--recursive` sprawdza wszystkie pliki w katalogu jednym uruchomieniem JVM — sensowniejsze niż
pętla `languagetool plik` (jedna JVM zamiast wielu). Dla bardzo dużej liczby plików nadal rozważ usługę
HTTP (przepis 5).

### Przepis 11 — automatyczne wykrycie języka (`-adl`) — WZORZEC
```bash
languagetool -adl tekst_o_nieznanym_jezyku.txt
```
`-adl`/`--autoDetect` sam rozpoznaje język (bez wariantu regionalnego) — do tekstów mieszanych albo gdy
język nie jest z góry znany. Dla polskiego z konkretnym wariantem lepiej jawnie `-l pl-PL`.

### Przepis 12 — izolowany serwer testowy na innym porcie — WZORZEC
```bash
java -Xmx512m -jar /danaco/programy/serwery/languagetool/languagetool-server.jar --port 8765 &
curl -s http://127.0.0.1:8765/v2/languages | head -c 60; echo
kill %1
```
Gdy potrzebny WŁASNY serwer (np. inna konfiguracja reguł) — uruchom na porcie ≠ 8010, z `-Xmx512m`,
i ubij po teście. Nie koliduj z produkcyjną usługą `danaco-nexus-languagetool`.

## 5a. Format i interpretacja wyniku

Każdy wykryty problem to „match" z kilkoma polami, które warto rozumieć, bo od nich zależy, jak
zbudujesz bramkę i jak ocenisz wagę błędu. W trybie tekstowym CLI widzisz numer, `Line`/`column`
(gdzie), `Rule ID` (którą regułę naruszono), `Message` (opis dla człowieka) i podkreślone miejsce.
W JSON (`--json` albo `/v2/check`) ten sam problem to obiekt w tablicy `matches[]` z polami:
`message` (opis), `rule.id` (identyfikator reguły, np. `MORFOLOGIK_RULE_PL_PL` dla pisowni),
`rule.category` (kategoria, np. typografia, gramatyka, styl), `offset`/`length` (pozycja w tekście),
`replacements[]` (sugerowane poprawki, uporządkowane — pierwsza jest tą, którą wstawia `-a`) oraz
`context` (fragment tekstu wokół błędu).

Nie każdy match jest równie ważny. `MORFOLOGIK_RULE_PL_PL` (pisownia) to zwykle prawdziwy błąd;
reguły typograficzne (spacje, cudzysłowy) i stylistyczne bywają kwestią konwencji, a nie błędem.
Dlatego bramka redakcyjna nie powinna liczyć wszystkich matchy jednakowo — filtruj po `rule.id`
albo `rule.category`, żeby oddzielić twarde błędy (pisownia, oczywista gramatyka) od miękkich
sugestii stylu. LanguageTool nie ma „poziomów krytyczności" wbudowanych w prosty sposób, więc tę
klasyfikację robisz sam po `rule.id` w `jq`.

Ważna świadomość granic narzędzia: LanguageTool działa na regułach i słowniku, nie „rozumie" tekstu.
Da fałszywe alarmy (np. na nazwie własnej spoza słownika) i przeoczy błędy zależne od sensu (poprawne
gramatycznie zdanie o błędnej treści). Traktuj wynik jako listę MIEJSC DO SPRAWDZENIA przez człowieka,
nie jako wyrocznię — zwłaszcza przy `-a`, które ślepo wstawia pierwszą sugestię.

## 6. Łączenie z innymi programami serwera

- **`hunspell`** — sama ortografia, szybsza dla dużego wolumenu; LanguageTool dokłada gramatykę/styl.
- **`vale`** — styl marki/organizacji (reguły definiowane), komplementarny do ogólnej poprawności LT.
- **`typos`** — literówki w kodzie/identyfikatorach (nie tekst naturalny).
- **`copy-sprawdz`** — narzędzie Danaco do korekty treści (nadbudowa na usłudze LT).
- **`jq`** — obróbka `--json`/odpowiedzi `/v2/check` (liczenie błędów, filtrowanie reguł).
- **`pandoc`/`pdftotext`** — wyciągnięcie tekstu z dokumentu przed korektą LT (najpierw do `.txt`).
- **`bramka`** — to bramka jakości KODU, nie tekstu; korektę językową dokumentacji/treści realizuje
  LanguageTool jako osobna bramka redakcyjna (`--json` + próg liczby błędów w skrypcie CI treści).
- **Weryfikacja wyniku:** kod wyjścia, liczba `matches` w JSON, `diff` przed/po przy `-a`.

## 7. Wydajność

- **Usługa HTTP >> CLI dla wielu tekstów.** CLI startuje JVM i wczytuje reguły przy KAŻDYM wywołaniu
  (~kilka sekund); usługa na :8010 ma to zrobione raz i odpowiada w milisekundach. Reguła: 1 tekst →
  CLI wygodne; 2+ tekstów → usługa HTTP.
- **`-r` (katalog)** to kompromis: jedna JVM na cały katalog zamiast pętli wielu wywołań CLI.
- **Pamięć serwera własnego:** `-Xmx512m` wystarcza do sprawdzania; bez limitu JVM rezerwuje ~30 GB.
- **Rozmiar tekstu:** bardzo długie teksty dziel na akapity — analiza jest liniowa, ale pojedyncze
  ogromne żądanie do usługi może przekroczyć jej limit rozmiaru.
- **Konkretny koszt CLI vs usługa.** Start `languagetool` (CLI) to wczytanie JAR-a, JVM i słowników —
  rzędu kilku sekund, niezależnie od tego, czy sprawdzasz zdanie czy stronę. Usługa na :8010 ten koszt
  poniosła raz przy starcie i każde `/v2/check` to już tylko sama analiza. Dlatego przy 100 krótkich
  tekstach CLI w pętli to ~kilka minut samego startowania JVM, a usługa — kilka sekund łącznie. Reguła
  kciuka: jeśli sprawdzasz coś więcej niż raz, uderzaj w usługę.
- **Równoległość zapytań do usługi:** usługa obsługuje wiele żądań, ale ma skończoną pulę; przy dużym
  wsadzie nie zalewaj jej setkami równoczesnych `curl` — sekwencyjna pętla albo umiarkowana
  równoległość (`xargs -P 4`) jest bezpieczniejsza dla współdzielonej usługi produkcyjnej.

## 8. Typowe błędy: objaw → przyczyna → naprawa

| Objaw | Przyczyna | Naprawa |
|---|---|---|
| korekta wielu plików trwa wieki | JVM startuje per plik (CLI w pętli) | usługa HTTP :8010 (przepis 5) albo `-r` (przepis 10) |
| `-a` popsuł sens tekstu | wzięto pierwszą, niekontekstową sugestię | `-a` tylko wstępnie; przejrzyj `diff` przed akceptacją |
| za dużo szumu (fałszywe alarmy) | reguły nieadekwatne do rodzaju tekstu | `-d ID1,ID2` / `--disablecategories` (przepis 7) |
| poprawne nazwy własne zgłaszane jako błąd | brak w słowniku | `-u` by je wypisać; dodaj do słownika użytkownika |
| własny serwer nie startuje na 8010 | port zajęty przez `danaco-nexus-languagetool` | użyj działającej usługi albo innego portu (przepis 12) |
| JVM zjada pamięć serwera | brak `-Xmx` dla własnego serwera | `-Xmx512m` (sekcja 3/7) |
| `$?` niepoprawny w potoku | kod zgubiony przez `\| grep`/`\| jq` | sprawdzaj `${PIPESTATUS[0]}` albo kod przed potokiem |
| krzaki w JSON | złe kodowanie wejścia (nie UTF-8) | upewnij się, że plik/tekst jest UTF-8 |

## 9. Checklista

1. Środowisko: `. /danaco/programy/katalog/sciezki.sh; export TMPDIR=/danaco/cache/konta/admin/tmp`.
2. Jeden tekst → CLI (`-l pl-PL`, stdin przez `-`); 2+ → usługa HTTP :8010 albo `-r`.
3. Nie startuj własnego serwera na 8010 (zajęty); własny testowy na innym porcie + `-Xmx512m`.
4. `--json` + `jq`, gdy wynik idzie do skryptu/bramki.
5. `-m en` dla tekstów tłumaczonych z angielskiego (false friends).
6. `-d`/`--disablecategories` do wyciszenia szumu adekwatnie do rodzaju tekstu.
7. `-a` tylko wstępnie; zawsze `diff` przed akceptacją poprawek.
8. Pliki/wyniki w `$TMPDIR`, nie w `~`.
9. Tekst z dokumentu wyciągnij najpierw (`pandoc`/`pdftotext`) do `.txt`.
10. Nazwy własne spoza słownika (`-u`) dodaj do słownika, nie traktuj jako błędy.

## 10. Ścieżka nauki

1. **Pierwsze sprawdzenie.** Przepis 1 (stdin `-`) i 2 (plik) — przeczytaj format wyniku (linia,
   kolumna, `Rule ID`). Zobacz `MORFOLOGIK_RULE_PL_PL` dla literówek.
2. **JSON i integracja.** Przepis 3 — `--json` + `jq`; podstawa bramki korekty w skrypcie.
3. **Usługa vs CLI.** Przepisy 4–5 i sekcja 7 — dlaczego :8010 dla wielu tekstów; antywzorzec pętli CLI.
4. **Strojenie reguł.** Przepisy 6–8: `-m` (false friends), `-d` (wyciszanie), `-u` (nieznane słowa).
   Dobór reguł do rodzaju tekstu decyduje o użyteczności wyniku.
5. **Automatyczne poprawki OSTROŻNIE.** Przepis 9 (`-a`) — dlaczego tylko wstępnie, zawsze z `diff`.
6. **Skala.** Przepisy 10–12: `-r` (katalog), własny serwer testowy (`-Xmx512m`, inny port).
7. **Miejsce w ekosystemie.** Sekcja 6: `hunspell` (ortografia), `vale` (styl marki), `typos` (kod),
   `bramka` (kod, nie tekst). LanguageTool to ogólna poprawność językowa tekstu naturalnego.

## Licencja

LanguageTool (wersja społecznościowa): **LGPL 2.1** — swobodne użycie i wywoływanie jako usługa/proces
bez ograniczeń komercyjnych; słowniki mają własne, permisywne licencje. Wersja Premium (płatna) wykrywa
dodatkowe błędy (odpowiedź JSON zawiera `premiumHint`), ale nie jest wymagana do typowej korekty tekstu
polskiego — wersja na serwerze to wariant społecznościowy i wystarcza do pisowni, gramatyki i stylu.
