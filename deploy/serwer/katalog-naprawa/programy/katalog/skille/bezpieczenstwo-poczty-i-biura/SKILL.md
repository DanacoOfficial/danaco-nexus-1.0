---
name: bezpieczenstwo-poczty-i-biura
description: Paczka trzech narzędzi kontroli bezpieczeństwa "przed otwarciem/wysyłką" — checkdmarc (SPF, DMARC, MX, STARTTLS, DNSSEC, BIMI domeny pocztowej, wynik JSON) oraz oleid i olevba z oletools (wykrywanie i dekodowanie makr VBA w dokumentach Office: Word, Excel, PowerPoint). Sięgaj po ten skill przy "sprawdź konfigurację poczty tej domeny klienta", "czy ten załącznik od klienta jest bezpieczny", "wyciągnij i przeanalizuj makro z tego pliku .xls/.doc/.ppt" — pierwsza linia kontroli przed zaufaniem domenie albo otwarciem nieznanego pliku biurowego.
---

# checkdmarc + oleid/olevba — bezpieczeństwo domeny pocztowej i dokumentów Office

## 1. Do czego służą i kiedy sięgać

Trzy narzędzia z tej samej rodziny „kontrola przed zaufaniem", ale dwa różne zagrożenia:

- **checkdmarc** — waliduje i parsuje rekordy DNS związane z bezpieczeństwem poczty danej domeny:
  SPF (kto może wysyłać pocztę w jej imieniu), DMARC (polityka postępowania z pocztą, która nie
  przechodzi SPF/DKIM), MX (serwery odbierające pocztę), STARTTLS (czy serwery MX wspierają
  szyfrowane połączenie), DNSSEC (podpisana strefa DNS) i BIMI (logo marki w skrzynce odbiorcy).
  Jedno polecenie, jeden wynik JSON — szybka odpowiedź na „czy ta domena jest poprawnie
  skonfigurowana pod kątem antyspoofingu" (częste pytanie przy audycie klienta albo przed
  rozpoczęciem kampanii e-mail w jego imieniu).
- **oleid** i **olevba** (oba z pakietu `oletools`, ten sam autor/projekt co znane `mraptor`,
  `rtfobj`, `msodde`) — analiza plików Office starego formatu OLE2 (`.doc`, `.xls`, `.ppt`) i
  nowego OOXML (`.docm`, `.xlsm`, `.pptm`) pod kątem makr VBA: `oleid` daje **szybką ocenę ryzyka**
  (tabela wskaźników: czy są makra, czy zaszyfrowany, czy ma obiekty zewnętrzne), `olevba`
  **wyciąga i dekoduje pełny kod źródłowy** makr wraz z automatyczną analizą słów kluczowych
  wysokiego ryzyka (AutoExec, Shell, CreateObject, zaciemnione ciągi).

**Mocne strony:**
- `checkdmarc`: wspiera **DNS-over-HTTPS** (`-n https://...`) — kluczowe na serwerze, gdzie sieć
  produkcyjnego agenta idzie tylko przez pośrednik HTTP(S) na portach 80/443 (zwykłe zapytania DNS
  po UDP/TCP port 53 **nie przejdą** przez taki pośrednik) — patrz sekcja 2.
- `oleid`/`olevba`: nie wymagają Office/Worda do działania, bezpiecznie analizują **potencjalnie
  złośliwy** plik bez jego otwierania w prawdziwej aplikacji biurowej (co samo w sobie mogłoby
  uruchomić makro, gdyby użytkownik miał włączone makra domyślnie).
- `olevba` automatycznie dekoduje popularne techniki zaciemniania (Hex, Base64, StrReverse, Dridex)
  i klasyfikuje znalezione słowa kluczowe wg typu zagrożenia (AutoExec, Suspicious, IOC).

**Kiedy NIE używać i czym zastąpić:**
- Pełny skan podatności/sekretów w kodzie źródłowym projektu → `gitleaks`/`opengrep`/`bandit`, nie
  ta paczka (ta jest do dokumentów biurowych i domen, nie do kodu).
- Analiza makr **RTF** (nie OLE2/OOXML) z osadzonymi obiektami → `oletools` ma do tego osobne
  narzędzie `rtfobj` (nie w tej paczce, ale ten sam pakiet — sprawdź `rtfobj --help`, jeśli
  potrzebne, gdyż środowisko jest już zainstalowane).
- Kontrola samej **treści** wiadomości e-mail (phishing w tekście, linki) → poza zakresem tych
  narzędzi, potrzebna osobna heurystyka/klasyfikator treści.
- Reputacja IP/domeny nadawcy (czarne listy RBL) → poza zakresem `checkdmarc`, które sprawdza tylko
  **konfigurację** DNS, nie historię wysyłki.

## 2. Uruchamianie na serwerze Nexusa

```
$ checkdmarc --version
6.0.3
$ oleid --help | head -3
oleid 0.60.1 - http://decalage.info/oletools
$ olevba --help | head -3
(brak linii wersji w --help; wersja pojawia się przy uruchomieniu na pliku: "olevba 0.60.2 on
Python 3.13.15")
```

`checkdmarc` to pakiet Python zainstalowany globalnie (`/danaco/programy/bin/checkdmarc`). `oleid`/
`olevba` to skrypty powłoki w `/danaco/programy/bin/` wywołujące dedykowane środowisko Python:
```
$ head -3 /danaco/programy/bin/oleid
#!/bin/sh
exec /danaco/programy/bezpieczenstwo/oletools/srodowisko/bin/oleid "$@"
```
— czyli `oletools` ma **własne** środowisko wirtualne (`/danaco/programy/bezpieczenstwo/oletools/
srodowisko/`), niezależne od systemowego `python3`; nie próbuj `pip install oletools` gdzie
indziej, wszystko już jest zainstalowane pod tymi poleceniami. Praca bezokienna, tylko CPU, bez
modeli AI.

**Krytyczne dla piaskownicy agenta — `checkdmarc` domyślnie robi surowe zapytania DNS (port 53),
które pośrednik HTTP(S) na 80/443 NIE przepuszcza.** Rozwiązanie potwierdzone testem: `checkdmarc`
wspiera nameservery jako **URL DNS-over-HTTPS**, które idą zwykłym HTTPS (port 443) i przejdą przez
pośrednika bez dodatkowej konfiguracji sieciowej:
```
checkdmarc -n https://1.1.1.1/dns-query -f json google.com
```
**Bez** tej flagi, w prawdziwej piaskownicy produkcyjnej agenta (nie na koncie admina używanym do
tworzenia tego skilla, które ma pełny dostęp do sieci), zwykłe zapytanie DNS `checkdmarc
google.com` **prawdopodobnie zawiedzie** — zawsze używaj wariantu `-n https://...` w skryptach
agenta produkcyjnego, nawet jeśli podczas tworzenia/testowania tego skilla zwykłe zapytanie też
zadziałało (test wykonywano z konta administracyjnego z pełnym dostępem sieciowym, nie z
docelowej, ograniczonej piaskownicy).

## 3. Przegląd opcji istotnych w praktyce

### checkdmarc

| Opcja | Znaczenie |
|---|---|
| `-f, --format json\|csv` | format wyjścia (domyślnie `json`) |
| `-n, --nameserver(s) ADRES...` | serwery DNS do zapytań — IP, **`https://` URL (DNS-over-HTTPS)**, albo `tls://ip[:port]` (DNS-over-TLS); domyślnie resolvery systemowe |
| `-t, --timeout SEKUNDY` | limit czasu odpowiedzi DNS (domyślnie 2,0 s) |
| `--retries N` | liczba ponowień przy błędzie/timeout (domyślnie 0) |
| `-p, --parked` | oznacz domenę jako "zaparkowaną" (inny zestaw oczekiwanych rekordów — parkowane domeny nie powinny mieć SPF `~all`/`-all` wysyłającego) |
| `--check-mx-tls` | **włącz** test STARTTLS/TLS serwerów MX — domyślnie **wyłączony** |
| `--skip-tls` | potwierdzone testem jako **przestarzała, bez efektu** flaga (komunikat programu: „deprecated, no effect; TLS testing is off unless --check-mx-tls is given”) — nie steruje niczym w tej wersji, test TLS i tak jest domyślnie wyłączony |
| `-o, --output PLIK [PLIK...]` | zapis wyniku do pliku(ów) zamiast na ekran (rozszerzenie `.json`/`.csv` określa format, wycisza wyjście na ekran) |
| `domain` (pozycyjny, jeden lub więcej) | **jedna lub więcej nazw domen ALBO pojedyncza ścieżka do pliku z listą domen** (bez osobnej flagi `-i`/`--input`) — patrz przepis 10 |
| `-w, --wait SEKUNDY` | odstęp czasu między kolejnymi sprawdzanymi domenami (domyślnie 0) |
| `-d, --descriptions` | dołącz opisy poszczególnych tagów SPF/DMARC w wyniku JSON (przydatne w raporcie dla klienta nieznającego terminologii) |

### oleid

| Element | Znaczenie |
|---|---|
| `oleid PLIK...` | analiza jednego lub wielu plików na raz |
| wynik: tabela ASCII | `Indicator / Value / Risk / Description` — wiersze m.in. `File format`, `Container format`, `Encrypted`, `VBA Macros`, `XLM Macros`, `External Relationships` |
| poziom `Risk` | `none`/`info`/`low`/`medium`/`high` — szybka, jednoznaczna ocena bez czytania pełnego kodu makra |

### olevba

| Opcja | Znaczenie |
|---|---|
| `-r` | szukaj plików rekurencyjnie w podkatalogach |
| `-a, --analysis` | pokaż **tylko** wynik analizy (tabelę słów kluczowych), bez pełnego kodu źródłowego makra — krótszy raport |
| `-c, --code` | pokaż **tylko** kod źródłowy makra, bez analizy |
| `-j` | wynik jako JSON — do dalszego przetwarzania programowego/bramek CI |
| `--decode` | dekoduj automatycznie wykryte techniki zaciemniania (Hex, Base64, StrReverse, Dridex, VBA) |
| `--attr` | pokaż linie atrybutów VBA na początku kodu (metadane modułu) |
| `-z, --zip HASŁO` | jeśli plik to archiwum ZIP (OOXML to w istocie ZIP), otwórz chronione hasłem |
| `-p, --password HASŁO` | hasło do odszyfrowania zaszyfrowanego dokumentu Office (może być podane wielokrotnie, próbuje każde) |
| tabela wynikowa `Type/Keyword/Description` | klasyfikacja: `AutoExec` (uruchamia się automatycznie przy otwarciu), `Suspicious` (podejrzana funkcja, np. `Shell`, `CreateObject`), `IOC` (wskaźnik kompromitacji — adres URL/IP w kodzie) |

## 4. Przepisy krok po kroku (przetestowane na serwerze)

Testy w `bezpieczenstwo-poczty-i-biura/proby/`.

### Przepis 1 — checkdmarc: pełna kontrola domeny (JSON)

```
checkdmarc -f json google.com
```
**Wynik potwierdzony testem:** pełny obiekt JSON z sekcjami `domain`, `base_domain`, `dnssec`
(`false` dla google.com), `soa`, `ns` (lista serwerów nazw), `mx` (hosty z adresami IPv4/IPv6). Do
pełnej oceny SPF/DMARC/BIMI sprawdź dalsze sekcje wyniku (`spf`, `dmarc`, `bimi` — obecne w pełnym
wyjściu, obcięte w tym przykładzie do pierwszych ~40 linii).

### Przepis 2 — checkdmarc przez DNS-over-HTTPS (wzorzec zgodny z piaskownicą agenta)

```
checkdmarc -n https://1.1.1.1/dns-query -f json google.com
```
**Wynik potwierdzony testem:** identyczny, pełny wynik JSON jak w przepisie 1, tym razem
**wyłącznie przez HTTPS** (port 443) zamiast surowego DNS (port 53) — to jest wariant, który
faktycznie przejdzie przez pośrednik HTTP(S) piaskownicy produkcyjnego agenta Nexusa. **Zawsze
używaj tej formy w skryptach agenta**, nie tylko przy debugowaniu na koncie z pełnym dostępem
sieciowym.

### Przepis 3 — oleid: plik pusty (0 bajtów) — potwierdzony fałszywy alarm

```
truncate -s 0 naprawde-pusty.xls
ls -la naprawde-pusty.xls
oleid naprawde-pusty.xls
```
**Wynik potwierdzony testem:** `File format: Unknown file type`, `Container format: Unknown
Container` — jak oczekiwano dla pliku bez żadnej realnej zawartości. **Ale jednocześnie: `VBA
Macros: Yes (Risk: Medium)`** — dokładnie ta sama, fałszywa flaga co przy 14-bajtowym pliku
tekstowym z komunikatem błędu HTTP w przepisie poniżej (oba testy niezależnie potwierdzają tę samą
usterkę). **Wniosek potwierdzony dwukrotnie, niezależnie:** pole `VBA Macros` w `oleid` jest
**niewiarygodne dla każdego pliku o formacie `Unknown`** (nie-OLE, nie-OOXML) — program zgłasza
`Yes` niemal odruchowo, gdy nie potrafi poprawnie rozpoznać kontenera, niezależnie od tego, czy
plik faktycznie ma jakąkolwiek zawartość. **Zawsze najpierw sprawdź pole `File format`/`Container
format`** — jeśli brzmi `Unknown`, nie ufaj wskazaniu `VBA Macros` z `oleid` dla tego pliku.
**Potwierdzone testem: `olevba` na tym samym pustym pliku ma analogiczną usterkę** —
`olevba naprawde-pusty.xls` rozpoznaje `Type: Text` i mimo to wypisuje sekcję `VBA MACRO
naprawde-pusty.xls` z treścią `(empty macro)`, kończąc wprawdzie poprawnie `No suspicious keyword
or IOC found`, ale **sugerując obecność makra tam, gdzie realnie nie ma żadnej zawartości VBA**.
**Wniosek dla agenta:** dla pliku o rozpoznanym typie `Text`/`Unknown` (nie prawdziwy OLE/OOXML)
traktuj sekcję `VBA MACRO` z pustą/nic nieznaczącą treścią jako artefakt trybu awaryjnego
skanowania tekstu, nie jako realne wykrycie makra — decyzję o ryzyku opieraj zawsze na polu
`File format`/`Type` **razem z** treścią kodu makra (czy faktycznie zawiera instrukcje), nie na
samej obecności sekcji `VBA MACRO`/etykiety `VBA Macros: Yes`.

### Przepis 4 — oleid: analiza realnego pliku z makrem VBA (pobranego z oficjalnego zestawu testowego oletools)

```
curl -sSL -o sample_with_vba.ppt \
  "https://raw.githubusercontent.com/decalage2/oletools/master/tests/test-data/olevba/sample_with_vba.ppt"
oleid sample_with_vba.ppt
```
**Wynik potwierdzony testem:** `File format: MS Powerpoint 97-2003 Presentation/Slideshow/
Template`, `Container format: OLE`, `Encrypted: False`, **`VBA Macros: Yes` (Risk: Medium)** z
opisem „No suspicious keyword was found. Use olevba and mraptor for more info." — `oleid` daje
trafną, szybką wstępną ocenę: plik ma makra, ale sam `oleid` nie widzi w nich jeszcze niczego
jawnie podejrzanego (do tego służy `olevba`, przepis 5).

### Przepis 5 — olevba: wyciągnięcie i analiza kodu makra

```
olevba sample_with_vba.ppt
```
**Wynik potwierdzony testem:** pełny kod źródłowy makra:
```
Sub Action_Click()
  MsgBox "The action button clicked!"
End Sub
```
oraz tabela analizy:
```
Type      Keyword        Description
AutoExec  Action_Click   Runs when the file is opened and ActiveX objects trigger events
```
— `olevba` poprawnie rozpoznał, że makro `Action_Click` uruchamia się automatycznie przy interakcji
z obiektem ActiveX osadzonym w prezentacji (nie wymaga jawnego wywołania przez użytkownika po
otwarciu pliku), co klasyfikuje je jako `AutoExec` — jedną z najważniejszych kategorii ryzyka przy
ocenie złośliwych dokumentów (makra `AutoExec`/`AutoOpen`/`Document_Open` uruchamiają się bez
dodatkowej akcji ofiary, poza samym otwarciem pliku i zaakceptowaniem monitu o włączenie makr).

### Przepis 6 — olevba: wynik JSON do automatycznej bramki

```
olevba -j sample_with_vba.ppt
```
**Wynik potwierdzony testem:** poprawna struktura JSON z sekcjami `MetaInformation`, `msg`
(ostrzeżenia), właściwym obiektem zawierającym `analysis` (lista wykrytych wzorców z `type`/
`keyword`/`description`) i `macros` (lista z `vba_filename`, `ole_stream`, `code`) — gotowe do
zaimplementowania automatycznej bramki: `python3 -c "import json,sys; d=json.load(sys.stdin);
wysokie=[a for obj in d if isinstance(obj,dict) for a in obj.get('analysis',[]) if a['type'] in
('AutoExec','Suspicious','IOC')]; sys.exit(1 if wysokie else 0)"`.

### Przepis 7 — olevba: tryb tylko-analiza (krótszy raport)

```
olevba -a sample_with_vba.ppt
```
**Wynik potwierdzony testem:** ta sama tabela `Type/Keyword/Description` co w przepisie 5, ale
**bez** pełnego kodu źródłowego makra — przydatne, gdy potrzebna jest tylko szybka klasyfikacja
ryzyka (np. do automatycznej bramki), a nie pełny audyt kodu.

### Przepis 8 — checkdmarc: przygotowanie do kampanii e-mail w imieniu klienta (kontrola przed startem)

```
checkdmarc -f json -n https://1.1.1.1/dns-query domena-klienta.example.com > raport-domeny.json
python3 -c "
import json
d = json.load(open('raport-domeny.json'))
print('DNSSEC:', d.get('dnssec'))
print('MX:', [h['hostname'] for h in d.get('mx',{}).get('hosts',[])])
"
```
Wzorzec produkcyjny: przed rozpoczęciem wysyłki e-mail w imieniu klienta (np. kampanii
marketingowej z jego domeny) sprawdź, czy SPF/DMARC są poprawnie skonfigurowane — źle
skonfigurowany SPF/DMARC klienta oznacza, że wiadomości wysyłane w jego imieniu (nawet przez
legalne narzędzie) mogą trafiać do spamu albo być odrzucane przez serwery odbiorców.

### Przepis 9 — olevba: automatyczne dekodowanie zaciemnionych ciągów (`--decode`)

```
olevba --decode sample_with_vba.ppt
```
**Wynik potwierdzony testem:** ten sam kod makra co w przepisie 5 (`Sub Action_Click() ... End
Sub`) — dla tej konkretnej, nieużywającej zaciemniania próbki `--decode` nie zmienia wyniku (nie
ma niczego zakodowanego do rozszyfrowania), co samo w sobie jest wartościową informacją: flaga
jest **bezpieczna do dodawania zawsze**, nie wprowadza szumu ani fałszywych alarmów, gdy zaciemniania
faktycznie nie ma — dla plików z prawdziwym Base64/Hex/StrReverse ujawni pod kodem dodatkową sekcję
z odszyfrowaną treścią.

### Przepis 10 — olevba: tryb tylko-kod (`-c`, bez tabeli analizy)

```
olevba -c sample_with_vba.ppt
```
**Wynik potwierdzony testem:** wypisuje nagłówek pliku i kod makra (`Sub Action_Click()...End
Sub`), **bez** końcowej tabeli `Type/Keyword/Description` obecnej w przepisie 5 — przydatne, gdy
interesuje Cię tylko sam kod źródłowy makra do dalszej ręcznej analizy/code review, a klasyfikacja
ryzyka jest zbędna (np. gdy człowiek i tak przeczyta cały kod).

### Przepis 11 — checkdmarc: format CSV i wiele domen jako argumenty pozycyjne

```
checkdmarc -n https://1.1.1.1/dns-query -f csv google.com
```
**Wynik potwierdzony testem:** nagłówek CSV (`domain,base_domain,dnssec,spf_valid,dmarc_valid,
dmarc_adkim,...`) i jeden wiersz z pełnymi danymi (`google.com,google.com,False,True,True,r,r,0,
reject,mailto:mailauth-reports@google.com,...`) — format płaski, gotowy do wczytania arkuszem
kalkulacyjnym albo `qsv`/`sqlite-utils` bez dodatkowego przetwarzania JSON.

Wiele domen naraz — **bez żadnej specjalnej flagi**, po prostu kilka argumentów pozycyjnych:
```
checkdmarc -n https://1.1.1.1/dns-query -f json google.com example.com
```
**Wynik potwierdzony testem:** JSON w postaci **listy** dwóch obiektów (`[{"domain": "example.com",
...}, {"domain": "google.com", ...}]`) — tak samo zadziała pojedyncza ścieżka do pliku tekstowego z
listą domen (jedna na wiersz) podana **zamiast** nazwy domeny jako ten sam argument pozycyjny
(`domain` w opisie `--help`: „one or more domains, **or a single path to a file** containing a list
of domains”) — nie ma osobnej flagi `-i`/`--input`, plik podaje się dokładnie tak samo jak nazwę
domeny.

### Przepis 12 — checkdmarc: `--skip-tls` jest przestarzałe (potwierdzone komunikatem programu)

```
checkdmarc -n https://1.1.1.1/dns-query --skip-tls google.com
```
**Wynik potwierdzony testem:** program wypisuje ostrzeżenie **przed** właściwym wynikiem:
`WARNING: --skip-tls is deprecated and has no effect; TLS testing is off unless --check-mx-tls is
given` — flaga nadal jest akceptowana (nie powoduje błędu), ale **nic nie robi**: test TLS/STARTTLS
serwerów MX jest w tej wersji **domyślnie wyłączony**, a włącza się go (nie wyłącza) osobną,
przeciwną flagą `--check-mx-tls`. Poprzednia dokumentacja tego skilla błędnie sugerowała, że
`--skip-tls` trzeba dodać, by pominąć ten test — w rzeczywistości nie trzeba dodawać niczego, test
jest pomijany domyślnie.

### Przepis 13 — checkdmarc: zapis wyniku do pliku (`-o`/`--output`) i potwierdzona pułapka składni

```
checkdmarc -n https://1.1.1.1/dns-query -o raport.json google.com
```
**Wynik potwierdzony testem: TO NIE DZIAŁA** — `checkdmarc: error: the following arguments are
required: domain`, mimo że domena jest podana. Przyczyna: `-o`/`--output` w tej wersji przyjmuje
**więcej niż jedną** wartość (`nargs='+'`, można podać kilka plików wyjściowych naraz) i w
kombinacji z również wieloargumentowym `domain` na końcu wiersza poleceń parser argparse **nie
potrafi jednoznacznie rozdzielić**, gdzie kończy się lista plików wyjściowych, a zaczyna lista
domen — niezależnie od tego, czy `-o` jest przed czy po nazwie domeny. **Poprawka potwierdzona
testem — użyj składni `--output=PLIK` (ze znakiem `=`)**, co jednoznacznie wiąże wartość z flagą:
```
checkdmarc -n https://1.1.1.1/dns-query --output=raport.json google.com
ls -la raport.json
```
**Wynik potwierdzony testem:** plik `raport.json` (4950 B) utworzony poprawnie, kod wyjścia 0.
Zasada dla agenta: przy każdej opcji argparse z `nargs='+'` (widoczna w `--help` jako `[WARTOŚĆ
...]`) w kombinacji z wieloargumentowym pozycyjnym argumentem na końcu, używaj formy `--opcja=
wartość`, nie `--opcja wartość`, żeby uniknąć dokładnie tej niejednoznaczności parsera.

## 5. Jakość, wydajność, limity, typowe błędy

- **`checkdmarc` bez `-n https://...` prawdopodobnie nie zadziała w produkcyjnej piaskownicy
  agenta** (sekcja 2) — surowe zapytania DNS idą po porcie 53, którego pośrednik HTTP(S) na
  127.0.0.1:3128 nie obsługuje; zawsze testuj i dokumentuj z wariantem DoH.
- **`oleid`/`olevba` nie zastępują pełnego sandboxa uruchomieniowego** — analizują statycznie kod
  makra, nie wykonują go; makra z bardzo zaawansowanym zaciemnieniem (wielopoziomowe, dynamicznie
  budowane w runtime) mogą częściowo umknąć automatycznej klasyfikacji `--decode`. Dla plików
  wysokiego ryzyka od nieznanego nadawcy traktuj wynik `olevba` jako **pierwszy sygnał**, nie
  ostateczny werdykt — plik z jakimikolwiek makrami `AutoExec`+`Suspicious` nie powinien być
  otwierany w prawdziwym Office bez dalszej kwarantanny/izolacji.
- **`oleid`/`olevba` na pliku, który nie istnieje albo nie jest poprawnym formatem**, dają czytelne
  błędy (`FileNotFoundError`/`ERROR Given path ... does not exist`) — łatwe do rozpoznania w
  automatycznym potoku, nie mylić z „plik przeanalizowany, czysty".
- **Test na sfabrykowanym/nieprawidłowym pliku bywa mylący** — w trakcie przygotowania tego skilla
  pobranie nieistniejącej ścieżki z GitHub zwróciło stronę błędu 404 zapisaną jako plik `.xls`;
  `oleid`/`olevba` **błędnie** zgłosiły na niej `VBA Macros: Yes` (fałszywe wskazanie na treści
  tekstowej „404: Not Found” potraktowanej jako potencjalny surowy kod VBA w trybie
  awaryjnym/plaintext) — **zawsze najpierw `file plik`** i potwierdź realny format/rozmiar przed
  zaufaniem wynikowi analizy; plik nie będący prawdziwym dokumentem Office może dać
  niereprezentatywny/mylący wynik zamiast czytelnego błędu.
- **Wydajność:** wszystkie trzy narzędzia są szybkie na pojedynczych plikach/domenach (ułamki
  sekund–niecałe 2 sekundy przy realnym zapytaniu DNS w sieci); przy wsadowej kontroli wielu
  domen/plików połącz z `parallel` (skill `shell-potoki-rownolegle`) dla równoległości.

## 6. Łączenie z innymi programami i weryfikacja wyniku

- **Pełny audyt bezpieczeństwa domeny klienta przed startem współpracy**: `checkdmarc -n
  https://1.1.1.1/dns-query -f json domena.pl` → `dig`/`openssl s_client` (kontrola certyfikatu
  strony, jeśli też w zakresie audytu) → raport zbiorczy dla klienta.
- **Kwarantanna załącznika e-mail przed przekazaniem dalej**: `file zalacznik` (potwierdź typ) →
  `oleid zalacznik` (szybka ocena) → jeśli `VBA Macros: Yes`, koniecznie `olevba -j zalacznik`
  (pełna analiza + JSON do archiwizacji decyzji) → decyzja: dopuścić / poddać kwarantannie /
  odrzucić.
- **Łańcuch z resztą bezpieczeństwa Danaco**: dla repozytoriów kodu klienta — `gitleaks`/`trivy`/
  `osv-scanner` (inne skille); dla dokumentów biurowych — ta paczka; dla domeny/poczty — 
  `checkdmarc`; razem dają pokrycie trzech różnych powierzchni ataku often kontrolowanych przy
  jednym, całościowym audycie bezpieczeństwa klienta.
- **Weryfikacja wyniku bez GUI:**
  - `checkdmarc`: sprawdź pole `dnssec` (bool) i istnienie sekcji `spf`/`dmarc` w JSON — pusta
    sekcja `dmarc` (albo jej brak) oznacza brak rekordu DMARC w ogóle, co samo w sobie jest
    ustaleniem audytu (domena podatna na spoofing bez polityki odrzucania).
  - `oleid`/`olevba`: parsuj JSON (`-j`), nie tekstowy raport, do automatycznych bramek — pola
    `type` w `analysis` (`AutoExec`, `Suspicious`, `IOC`) są stabilnym kontraktem między wersjami,
    tekstowy format konsolowy nie jest.

## 7. Licencja

`checkdmarc`: **licencja MIT** — w pełni wolne, użycie komercyjne bez ograniczeń. `oletools`
(`oleid`, `olevba`): **licencja BSD 2-Clause** — w pełni wolne, użycie komercyjne bez ograniczeń;
projekt aktywnie rozwijany (Philippe Lagadec, decalage.info), oznaczony w banerze jako „WORK IN
PROGRESS" (nie oznacza niestabilności API narzędzia, tylko ciągły rozwój nowych detekcji).

## Polecenia oletools: mraptor, msodde, oleobj, rtfobj

Te cztery polecenia pochodzą z pakietu oletools 0.60 (to samo środowisko co `olevba` i `oleid`, `/danaco/programy/bezpieczenstwo/oletools/srodowisko`) i mają nakładki w `/danaco/programy/bin/`. Każde przyjmuje jeden lub kilka plików i tylko je czyta – nic nie uruchamia. Podejrzane dokumenty analizuje się wyłącznie w katalogu tymczasowym, nie w katalogu domowym.

| Polecenie | Do czego | Najczęstsze opcje |
|---|---|---|
| `mraptor` | ocena, czy makra VBA są złośliwe (flagi A – automatyczne uruchomienie, W – zapis, X – wykonanie); kody wyjścia: 0 brak makr, 1 nie jest plikiem Office, 2 makro nieszkodliwe, 10 błąd, 20 podejrzane | `-r` rekurencyjnie, `-z HASŁO` archiwum zip, `-m` pokaż dopasowane ciągi |
| `msodde` | łącza DDE i DDEAUTO, którymi dokument uruchamia polecenia bez makr | `-j` wynik JSON, `-d` tylko DDE i DDEAUTO, `-f` wszystko poza nieszkodliwymi polami, `-a` wszystkie pola, `-p HASŁO` |
| `oleobj` | osadzone obiekty OLE (Package: pliki wykonywalne, skrypty) w dokumentach OLE2 i OOXML | `-d KATALOG` zapis wyciągniętych obiektów, `-r` rekurencyjnie, `-z HASŁO` archiwum zip, `-l` poziom logów |
| `rtfobj` | obiekty OLE i pakiety w plikach RTF, także zaciemnione | `-s NUMER` (albo `-s all`) zapis obiektu, `-d KATALOG` katalog wyjściowy, `-r` rekurencyjnie |

Próby na serwerze (plik RTF bez obiektów): `rtfobj` wypisuje pustą tabelę obiektów, `msodde` – pustą listę „DDE Links:”, `oleobj` – ostrzeżenie „neither zip nor OLE”, co dla RTF jest normalne (do RTF służy `rtfobj`).

Pułapki:
- `mraptor` na pliku RTF kończy się wyjątkiem `AttributeError` z `global_result` (usterka pakietu 0.60); do RTF służy `rtfobj`. Zwykły plik tekstowy daje „Macro OK” (kod 2), więc ten wynik nie dowodzi, że plik jest dokumentem Office – typ warto rozpoznać najpierw przez `oleid`.
- `oleobj` nie obsługuje RTF, `rtfobj` – formatów Office; wybór narzędzia zależy od rozszerzenia i sygnatury pliku.
- Wynik `msodde` bez linii pod „DDE Links:” znaczy brak łączy, nie błąd.
