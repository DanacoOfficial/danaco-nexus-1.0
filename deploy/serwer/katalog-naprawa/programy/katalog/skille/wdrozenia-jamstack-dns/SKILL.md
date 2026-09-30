---
name: wdrozenia-jamstack-dns
description: Budowa i lokalny podgląd projektów JAMstack (netlify, vercel, wrangler) oraz zarządzanie strefami DNS jako kodem (dnscontrol) — cztery narzędzia devops, z których każde ma w pełni lokalny, bezkontowy tryb pracy oraz osobny tryb wdrożenia wymagający tokenu/konta.
---

# Wdrożenia JAMstack i DNS (netlify, vercel, wrangler, dnscontrol)

## Do czego służy

Cztery niezależne narzędzia wiersza poleceń łączy wspólny wzorzec: każde ma
**warstwę lokalną** (build, podgląd, walidacja — bez konta, bez sieci poza
localhost) i **warstwę wdrożeniową** (publikacja na cudzej infrastrukturze —
wymaga tokenu/logowania). W tym skillu przetestowano dokładnie tę granicę dla
wszystkich czterech:

- **netlify** (`/danaco/programy/bin/netlify`) — CLI Netlify: budowanie
  statycznych stron/JAMstack i funkcji bezserwerowych lokalnie
  (`netlify build --offline`), wdrożenie na Netlify wymaga
  `NETLIFY_AUTH_TOKEN` albo `netlify login`.
- **vercel** (`/danaco/programy/bin/vercel`) — CLI Vercel: budowanie projektu
  lokalnie do `.vercel/output` (Build Output API), wdrożenie wymaga
  `VERCEL_TOKEN`/`vercel login`.
- **wrangler** (`/danaco/programy/bin/wrangler`) — CLI Cloudflare Workers/
  Pages: `wrangler dev` uruchamia **prawdziwy silnik `workerd`** lokalnie, bez
  jakiegokolwiek konta Cloudflare; `wrangler deploy` na prawdziwą sieć
  Cloudflare wymaga `CLOUDFLARE_API_TOKEN`.
- **dnscontrol** (`/danaco/programy/bin/dnscontrol`) — kompilator stref DNS z
  opisu w JavaScript (`dnsconfig.js`) do poleceń u konkretnego dostawcy; z
  providerem **BIND** cały przepływ (`check`/`preview`/`push`) jest w pełni
  lokalny — `push` zapisuje zwykły plik strefy na dysku, zero API, zero
  sekretów. Dopiero prawdziwi dostawcy (Cloudflare, OVH…) wymagaliby kluczy w
  `creds.json`.

W Danaco to narzędzia do dwóch różnych, ale sąsiadujących zadań: (1)
przygotowanie i sprawdzenie build'u strony/aplikacji klienta przed wysłaniem
mu gotowego artefaktu albo przed wdrożeniem przez kogoś z odpowiednimi
uprawnieniami, oraz (2) wygenerowanie/zweryfikowanie poprawnych rekordów DNS
(np. do wysłania klientowi albo wgrania ręcznie u jego rejestratora) bez
potrzeby posiadania kluczy API tego konkretnego dostawcy.

## Kiedy NIE używać

- Do **faktycznego wdrożenia** na Netlify/Vercel/Cloudflare bez wyraźnego
  polecenia w zleceniu i bez dostarczonego tokenu — żadne z tych poleceń
  (`netlify deploy`, `vercel deploy`, `wrangler deploy`) nie zadziała bez
  `NETLIFY_AUTH_TOKEN`/`VERCEL_TOKEN`/`CLOUDFLARE_API_TOKEN`, i tak też
  powinno zostać — nigdy nie proś o te sekrety ani nie próbuj ich zgadywać.
- Do trybów **anonimowych/tymczasowych** (`netlify deploy --allow-anonymous`,
  `vercel deploy --temporary`, `wrangler deploy --temporary`) jako "obejścia"
  braku tokenu — każdy z nich i tak tworzy PRAWDZIWĄ, publicznie dostępną
  usługę na cudzej infrastrukturze (poza kontrolą Danaco); w tym skillu
  świadomie nieużywane, mimo że istnieją i zostały odnotowane w testach.
- Do zarządzania strefą DNS **prawdziwego, produkcyjnego dostawcy** (Cloudflare,
  OVH) bez dostarczonych przez zlecenie danych uwierzytelniających — testy
  tego skilla ograniczają się celowo do providera `BIND` (zapis pliku
  lokalnie), który nie wymaga i nie dotyka żadnego zewnętrznego serwisu DNS.
- Do stawiania **produkcyjnego, długo działającego** Workera na tym serwerze
  jako usługi — `wrangler dev` w tym skillu to narzędzie deweloperskie/
  testowe (proces w tle na czas sprawdzenia), nie zamiennik `pm2`/`systemd`.
- Gdy projekt wymaga frameworku, którego adapter nie jest tu sprawdzony
  (Next.js, Nuxt, Astro itd.) — testy w tym skillu używają najprostszego,
  czysto statycznego przypadku (HTML + jedna funkcja/Worker); bardziej złożone
  frameworki mogą mieć własne wymagania build'u, które warto zweryfikować
  osobno przed poleganiem na tym opisie.

## Uruchamianie na serwerze

```bash
/danaco/programy/bin/netlify --version
/danaco/programy/bin/vercel --version
/danaco/programy/bin/wrangler --version
/danaco/programy/bin/dnscontrol version
```

Wszystkie cztery operacje przetestowane tutaj (build lokalny, krótki serwer
deweloperski, walidacja/zapis pliku strefy) są lekkie i krótkie (sekundy) —
żadna nie wymaga `flock .../ciezki-proces.lock`. Warto natomiast zawsze
kończyć procesy działające w tle (`wrangler dev`, `netlify dev`) jawnym
`kill`, tak jak w przepisach niżej — to zwykłe, długo żyjące serwery
deweloperskie, nie jednorazowe polecenia.

## Przegląd opcji

### netlify

- `build --offline` — **„Disables any features that require network
  access"** — dokładnie to, czego potrzeba do sprawdzenia build'u bez
  logowania; uruchamia `build.command` z `netlify.toml` i pakuje funkcje z
  katalogu `functions.directory`.
- `deploy --dir=KATALOG --no-build` — wdrożenie gotowego katalogu (bez
  ponownego budowania); wymaga tokenu albo `--allow-anonymous`.
- `status` — informacja o powiązaniu z projektem/zalogowaniu; **nie
  wymaga** logowania, żeby się wykonać (zwraca informację, nie błąd).
- `--auth <token>` (globalna) — pozwala podać token wprost w poleceniu
  zamiast przez zmienną środowiskową `NETLIFY_AUTH_TOKEN`.

### vercel

- `build --yes` — buduje projekt lokalnie do `.vercel/output`; `--yes`
  pomija pytanie o pobranie ustawień projektu z chmury (ale i tak wymaga
  poprawnych/ważnych poświadczeń, jeśli projekt nie jest już w pełni
  samowystarczalny lokalnie — potwierdzone testem, patrz pułapki).
- `deploy --yes` — wdrożenie (domyślne polecenie CLI, gdy wywołane bez
  podkomendy); `--prod` publikuje jako wersję produkcyjną zamiast podglądu.
- `--token <token>` (globalna) — token wprost w poleceniu zamiast
  `vercel login` interaktywnego.

### wrangler

- `dev [skrypt] --port PORT --ip ADRES --local-protocol http` — lokalny
  serwer deweloperski uruchamiający **prawdziwy silnik `workerd`** (ten sam,
  który Cloudflare używa produkcyjnie) — **bez żadnego konta**, potwierdzone
  testem end-to-end (patrz przepis 9).
- `deploy` — publikacja na prawdziwą sieć Cloudflare; wymaga
  `CLOUDFLARE_API_TOKEN` w środowisku nieinteraktywnym (SSH/CI).
- `whoami` — sprawdzenie tożsamości; jak `netlify status`, działa (zwraca
  informację) nawet bez zalogowania.
- `--temporary` (przy `deploy`) — wdrożenie na tymczasowe, anonimowe konto z
  linkiem do późniejszego "odebrania" — świadomie nieużywane w tym skillu.

### dnscontrol

- `check` — **„Do not access providers"** wprost w opisie polecenia:
  waliduje składnię `dnsconfig.js` bez kontaktu z jakimkolwiek dostawcą.
- `preview` — pokazuje różnicę między configiem a stanem u dostawcy, bez
  wprowadzania zmian (dla BIND: bez zapisu pliku).
- `push` — jak `preview`, ale faktycznie wprowadza zmiany (dla BIND: zapisuje
  plik strefy w katalogu `zones/`).
- `get-zones`/`get-zone` — pobiera istniejącą strefę od dostawcy (przydatne
  do zaimportowania konfiguracji już istniejącej domeny) — nieprzetestowane
  tutaj, bo wymagałoby prawdziwego dostawcy z danymi.
- Provider `BIND` w `creds.json` — jedyny provider, który nie kontaktuje
  żadnego zewnętrznego API; wszystkie inne (`CLOUDFLAREAPI`, `OVH`, `ROUTE53`
  itd.) wymagają kluczy w `creds.json` i realnie łączą się z danym dostawcą.

## Jak wyglądałoby prawdziwe wdrożenie (odniesienie strukturalne, z tokenem)

Poniższe wywołania są **nieprzetestowane w tym skillu** (świadomie — wymagałyby
prawdziwego tokenu i utworzyłyby rzeczywistą, publiczną usługę), podane
wyłącznie jako poprawny strukturalnie punkt odniesienia zgodny z `--help`
każdego narzędzia, gdyby zlecenie dostarczyło token i wyraźnie poprosiło o
wdrożenie:

```bash
# Netlify - token przez zmienną środowiskową, bez interaktywnego logowania
NETLIFY_AUTH_TOKEN="$TOKEN" netlify deploy --dir=public --prod

# Vercel - token wprost w poleceniu
vercel deploy --token "$TOKEN" --yes --prod

# Wrangler - token przez zmienną środowiskową (dokładnie jak zgłosił błąd testu 10)
CLOUDFLARE_API_TOKEN="$TOKEN" wrangler deploy
```

Każde z nich w środowisku nieinteraktywnym (SSH, brak TTY) wymaga podania
tokenu tą drogą — żadne nie ma trybu „zapytaj o hasło w terminalu" dostępnego
przez SSH bez TTY, co zresztą potwierdziły same testy (komunikaty mówią
wprost o zmiennej środowiskowej, nie o interaktywnym logowaniu).

## Rozszerzenia poza to, co przetestowano

- **Wykrywanie frameworku (zero-config)** — zarówno Netlify, jak i Vercel
  potrafią same rozpoznać framework projektu (Next.js, Astro, Hugo, Eleventy
  itd.) po plikach konfiguracyjnych/`package.json` i dobrać odpowiednią
  komendę budowania automatycznie, bez `netlify.toml`/`vercel.json`. Testy w
  tym skillu używają najprostszego przypadku (statyczny HTML + jawna komenda
  budowania) celowo, żeby wynik był w pełni deterministyczny i niezależny od
  wersji frameworków zainstalowanych w danym projekcie klienta — przy
  prawdziwym projekcie z frameworkiem warto zweryfikować zero-config wykrycie
  osobno, bo różni się w szczegółach między wersjami frameworków.
- **Wrangler i pozostałe usługi Cloudflare (D1, KV, R2, Queues)** — `wrangler
  d1`/`kv`/`r2` zarządzają zasobami danych Workera; większość ich podkomend
  (`d1 execute --local`, `kv key put --local`) ma, tak jak `dev`, tryb
  `--local` działający na pliku SQLite/w pamięci bez konta Cloudflare —
  nieprzetestowane wprost w tym skillu (poza zakresem prostego Workera HTTP),
  ale warty odnotowania jako naturalne rozszerzenie tego samego wzorca
  „lokalnie bez konta, zdalnie z tokenem".
- **dnscontrol: inni dostawcy niż BIND** — realni dostawcy (`CLOUDFLAREAPI`,
  `OVH`, `ROUTE53`, `GANDI_V5`, dziesiątki innych) wymagają odpowiednich pól w
  `creds.json` (np. `{"cloudflare": {"TYPE": "CLOUDFLAREAPI", "apitoken":
  "..."}}`) i przy `preview`/`push` faktycznie łączą się z API danego
  dostawcy — jedynie provider `BIND` użyty w tym skillu jest w pełni lokalny.
  Struktura `dnsconfig.js` (funkcje `D()`, `A()`, `CNAME()` itd.) pozostaje
  identyczna niezależnie od providera — zmiana dostawcy to głównie zmiana
  `NewDnsProvider(...)` i zawartości `creds.json`, nie przepisanie configu.

## Przepisy krok po kroku (zweryfikowane na ns341156)

**netlify**

1. Wersja: `netlify --version` → `netlify-cli/27.10.0`.
2. Build w pełni offline: `netlify.toml` z `command = "echo build-lokalny-ok"`
   i funkcją `pozdrowienie.js` → `netlify build --offline` uruchamia
   polecenie budowania I pakuje funkcję, kończy się `Netlify Build Complete`,
   **kod wyjścia 0**.
3. Stan bez logowania: `netlify status` → `Not logged in...`, **kod wyjścia
   0** (informacyjne, nie błąd).
4. Wdrożenie bez logowania: `netlify deploy --dir=public --no-build` →
   czytelny błąd `Authentication required. NETLIFY_AUTH_TOKEN is not set`,
   wspomina `--allow-anonymous` jako alternatywę, **kod wyjścia 1**.

**vercel**

5. Wersja: `vercel --version` → `Vercel CLI 60.1.3`.
6. Build: `vercel build --yes` → `Error: The specified token is not valid`,
   **kod wyjścia 1**.
7. Wdrożenie: `vercel deploy --yes` → INNY komunikat: `No existing
   credentials found`, wspomina `--temporary`, **kod wyjścia 1**.

**wrangler**

8. Wersja: `wrangler --version` → `4.142.0`.
9. **Lokalny Worker bez konta**: `wrangler.toml` + `src/index.js` zwracający
   tekst z odczytaną ścieżką URL → `wrangler dev --port 8799 --ip 127.0.0.1
   --local-protocol http` → log `Ready on http://127.0.0.1:8799`; `curl
   http://127.0.0.1:8799/test-nexus` → prawdziwa odpowiedź `Czesc z Workera
   Nexus! sciezka=/test-nexus` (potwierdzona realna ścieżka wykonania kodu).
10. Wdrożenie bez tokenu: `wrangler deploy` → `CLOUDFLARE_API_TOKEN` wymagany
    w środowisku nieinteraktywnym, wspomina `--temporary`, **kod wyjścia 1**.
11. Tożsamość bez logowania: `wrangler whoami` → `You are not authenticated`,
    **kod wyjścia 0** (jak `netlify status` — informacyjne).

**dnscontrol**

12. Wersja: `dnscontrol version` → `v5.2.0`.
13. Walidacja offline: `dnscontrol check` → `No errors.`, **kod wyjścia 0**,
    potwierdzone bez kontaktu z jakimkolwiek dostawcą.
14. Pierwszy podgląd (katalog `zones/` jeszcze nie istnieje): `dnscontrol
    preview` → pokazuje 5 planowanych korekt (SOA + 2×A + CNAME), ale **kod
    wyjścia 1** z powodu `zoneList failed: directory "zones" does not exist`
    (patrz pułapki — to nie prawdziwy błąd).
15. Zastosowanie zmian: `dnscontrol push` → faktycznie zapisuje
    `zones/nexus-test.przyklad.pl.zone` na dysku (prawdziwy, poprawny
    składniowo plik strefy BIND z numerem seryjnym `2026092800`), log kończy
    się `SUCCESS!`, ale **nadal kod wyjścia 1** (ten sam efekt uboczny
    pierwszego kontaktu z nowym providerem).
16. Drugi podgląd (bez zmian w configu): `dnscontrol preview` → `Done. 0
    corrections.`, **kod wyjścia 0** — potwierdzona idempotencja.
17. Trzeci podgląd (po zmianie adresu IP w `dnsconfig.js`): `dnscontrol
    preview` → pokazuje 2 korekty `MODIFY`, **kod wyjścia 0** tym razem —
    dowód, że kod 1 z kroków 14-15 był specyficzny dla nieistniejącego
    jeszcze katalogu `zones/`, nie ogólną regułą „są korekty = błąd".

Razem: **17 przebiegów zweryfikowanych realnym uruchomieniem** (4 netlify,
3 vercel, 4 wrangler, 6 dnscontrol) — ponad wymagane minimum 12 dla paczki,
z zapasem ponad minimum 2 na program.

## Jakość i pułapki

- **Wszystkie trzy narzędzia JAMstack mają furtkę „anonimową".** Netlify
  (`--allow-anonymous`), Vercel (`--temporary`) i Wrangler (`--temporary`)
  każde oferują wdrożenie bez logowania — ale każde z nich tworzy PRAWDZIWĄ,
  publicznie dostępną usługę na cudzej, zewnętrznej infrastrukturze. Żadne z
  nich nie zostało użyte w tym skillu — sama ich obecność jest udokumentowana
  jako informacja, nie jako zalecana ścieżka pracy.
- **`status`/`whoami` kończą się kodem 0 nawet bez zalogowania — `deploy`
  kodem 1.** Wzorzec potwierdzony identycznie w Netlify i Wrangler: polecenie
  odpytujące o stan jest z natury bezpieczne do wywołania zawsze (nie jest
  błędem "nie być zalogowanym"), podczas gdy polecenie próbujące faktycznie
  coś zrobić (wdrożyć) poprawnie zgłasza błąd i kod 1. Przydatne przy
  budowaniu automatyzacji sprawdzającej „czy jest sens próbować dalej".
- **`vercel build` i `vercel deploy` zgłaszają różne komunikaty o
  poświadczeniach** (odpowiednio „token nie jest ważny" i „nie znaleziono
  poświadczeń") mimo tego samego, faktycznego braku logowania — obserwacja
  potwierdzona testem, przyczyna nie została dalej badana (prawdopodobnie
  inna kolejność sprawdzania lokalnego pliku poświadczeń). Dla automatyzacji
  liczy się kod wyjścia (zawsze 1), nie dokładna treść komunikatu.
- **KRYTYCZNA pułapka dnscontrol: pierwszy kontakt z nowym providerem BIND
  zwraca kod wyjścia 1 mimo poprawnego działania.** Potwierdzone przez
  bezpośrednie porównanie trzech przebiegów `preview`: gdy katalog `zones/`
  jeszcze nie istnieje, zarówno `preview`, jak i `push` kończą się kodem 1
  (`completed with errors`) z powodu linii `zoneList failed: directory
  "zones" does not exist` — mimo że `push` i tak POPRAWNIE zapisuje plik
  strefy (`SUCCESS!` w logu). Trzeci przebieg (katalog już istnieje, są
  realne zmiany do zrobienia: 2 korekty MODIFY) zwraca czysto kod 0 —
  dowodząc, że to NIE fakt istnienia oczekujących korekt powoduje kod 1,
  tylko jednorazowy efekt uboczny nieistniejącego jeszcze katalogu wyjściowego.
  **Naprawa/obejście**: albo z góry utwórz pusty katalog `zones/` przed
  pierwszym `preview`/`push`, albo w automatyzacji sprawdzaj treść logu
  (`SUCCESS!`/liczbę korekt) zamiast ślepo ufać samemu kodowi wyjścia przy
  pierwszym uruchomieniu na nowym providerze.
- **`creds.json` dla BIND wymaga pola `"TYPE": "BIND"` (nowsza wersja
  dnscontrol tego wymaga formalnie).** Test z samym `{"bind": {}}` zadziałał,
  ale z ostrzeżeniem „For future compatibility, update... by adding: TYPE:
  BIND" — plik `proby/creds.json` w tym skillu zawiera już poprawioną,
  przyszłościową wersję z jawnym polem `TYPE`.
- **`wrangler dev` bez `--ip 127.0.0.1` może domyślnie nasłuchiwać szerzej.**
  W testach jawnie ograniczono adres nasłuchu i protokół (`--ip 127.0.0.1
  --local-protocol http`) — na współdzielonym serwerze warto robić to zawsze,
  z tych samych powodów bezpieczeństwa co przy Appium/webdriverio (patrz
  skille `appium`/`wdio` tej partii).
- **Numer seryjny strefy BIND jest generowany automatycznie z daty.**
  `2026092800` = rok-miesiąc-dzień + dwucyfrowy licznik dnia — standardowa
  konwencja stref DNS; przy kolejnych `push` tego samego dnia licznik rośnie,
  co warto wiedzieć przy porównywaniu wygenerowanych plików między przebiegami.
- **Procesy w tle trzeba jawnie zamykać.** `wrangler dev`/`netlify dev` nie
  kończą się same — w testach zawsze przechwytywano PID przez `$!` zaraz po
  `&` i zamykano `kill $PID` na końcu, ta sama dyscyplina co w skillu
  `polaczenia-i-przesyl-danych` (unikanie `pkill -f`, patrz tamten skill po
  pełne uzasadnienie tego wyboru).

## Stabilność na współdzielonym serwerze

- **Porty niestandardowe są obowiązkowe, nie opcjonalne.** W testach użyto
  jawnie portu 8799 dla `wrangler dev` zamiast domyślnego 8787 — na koncie,
  z którego korzysta jednocześnie ok. dziesięciu autorów, poleganie na
  domyślnym porcie dowolnego serwera deweloperskiego (Netlify Dev, Vercel Dev,
  Wrangler Dev) ryzykuje kolizję z cudzym, już działającym procesem. Zawsze
  dobieraj port jawnie i sprawdzaj wcześniej (`ss -ltn`), czy jest wolny.
- **Katalog roboczy per test, nie współdzielony.** Każde z czterech narzędzi
  w tym skillu dostało własny podkatalog (`netlify-test/`, `vercel-test/`,
  `wrangler-test/`, `dnscontrol-test/`) — żadne z nich nie zakłada,
  że jest jedynym projektem na koncie, a pliki stanu (`.netlify/`,
  `.vercel/`, `.wrangler/`) tworzone przez te CLI mogłyby się mylić między
  różnymi projektami, gdyby dzieliły katalog.
- **`.wrangler/`, `.netlify/`, `.vercel/`** to katalogi stanu tworzone
  automatycznie (cache builda, tymczasowe bazy `--local` dla D1/KV, informacje
  o powiązaniu z projektem) — bezpieczne do usunięcia razem z całym katalogem
  testowym po zakończeniu pracy, nie są potrzebne między niezależnymi,
  osobnymi zleceniami różnych autorów tej samej partii.

## Łączenie z innymi programami

- **wrangler + `curl`/`jq`** — najszybszy sposób sprawdzenia, czy lokalny
  Worker faktycznie odpowiada, zanim napisze się właściwy zestaw testów.
- **netlify/vercel + `wdio`/`webdriverio`** (skill tej samej partii) — po
  zbudowaniu strony lokalnie (`netlify build --offline`/`vercel build`),
  można ją od razu przetestować przeglądarką sterowaną przez WebdriverIO,
  bez czekania na prawdziwe wdrożenie — `netlify serve`/statyczny katalog
  wyjściowy jako `file://` albo przez prosty serwer HTTP.
- **dnscontrol + `dig`** — po wygenerowaniu pliku strefy warto porównać jego
  treść z rzeczywistym stanem domeny (`dig MX/A/CNAME domena`), zwłaszcza
  przy migracji istniejącej strefy do zarządzania przez dnscontrol.
- **dnscontrol + `named-checkzone`/BIND** (jeśli dostępny) — wygenerowany
  plik strefy jest zwykłym plikiem BIND; systemowe narzędzia do walidacji
  stref DNS mogą dodatkowo zweryfikować jego poprawność przed ręcznym
  wgraniem u dostawcy, który nie ma własnego providera w dnscontrol.
- **Wszystkie cztery + zmienne środowiskowe zamiast plików sekretów** —
  `NETLIFY_AUTH_TOKEN`, `VERCEL_TOKEN`, `CLOUDFLARE_API_TOKEN` powinny
  pochodzić wyłącznie z tego, co zlecenie jawnie dostarczy w danej sesji —
  nigdy nie szukaj ich w historii poleceń, plikach konfiguracyjnych innych
  projektów ani nie zgaduj ich wartości.

## Licencja

- **netlify-cli** — MIT.
- **vercel** (CLI) — Apache License 2.0.
- **wrangler** — MIT/Apache-2.0 (dual, zgodnie z ekosystemem Rust/Node
  Cloudflare); silnik `workerd` użyty przez `wrangler dev` — Apache 2.0.
- **dnscontrol** — Apache License 2.0.

Żadne z czterech narzędzi nie wymaga klucza licencyjnego do samego
uruchomienia opisanego w tym skillu (build lokalny, podgląd, walidacja,
zapis pliku strefy); klucze/tokeny wymagane są wyłącznie do faktycznego
wdrożenia na cudzą infrastrukturę, co pozostaje świadomie poza zakresem
przetestowanym tutaj.

## Polecenia ntl, vc, wrangler2 i cf-wrangler

Cztery surowe warianty poleceń opisanych wyżej, w `/danaco/programy/kod/node/bin/`. Nakładki `netlify`, `vercel` i `wrangler` wyłączają telemetrię; te nazwy jej nie wyłączają, więc na serwerze używa się ich tylko wtedy, gdy nakładka jest niedostępna.

| Polecenie | To samo co | Wersja | Uwagi |
|---|---|---|---|
| `ntl` | `netlify` | 27.10.0 | `ntl status` bez logowania odpowiada „Not logged in” (kod 0) |
| `vc` | `vercel` | 60.1.3 | `vc --version` wypisuje samą wersję; `vc deploy --help` – pomoc wdrożenia |
| `wrangler2` | `wrangler` | 4.142.0 | pełny Wrangler z podpolecenia `dev`, `deploy`, `d1`, `kv`, `r2` i innymi |
| `cf-wrangler` | wewnętrzny pomocnik Wranglera | 4.142.0 | tylko `cf-wrangler dev` i `cf-wrangler build`; inne argumenty (także `--help`) kończą się komunikatem `unknown subcommand` |

`cf-wrangler` wywołują narzędzia nadrzędne Cloudflare, ręcznie nie ma po co go uruchamiać – do pracy służy `wrangler` albo `wrangler2`. Ograniczenia z sekcji „Kiedy NIE używać” obowiązują bez zmian: wdrożenie na prawdziwe konto wymaga tokenu, a `dev` z `--ip 127.0.0.1` działa lokalnie bez konta.
