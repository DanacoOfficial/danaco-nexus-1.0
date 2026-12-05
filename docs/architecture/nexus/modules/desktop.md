<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/architecture/nexus/modules/desktop.md -->
<!-- Responsibility:   Documents desktop.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Moduł „pulpit” – Nexus Desktop dla Windows

Nexus Desktop to aplikacja Windows (Electron 44 + electron-builder, instalator NSIS), która:

1. otwiera Nexusa (`https://app.danaco-nexus.pl`; logowanie w Nexus Home pod `danaco-nexus.pl` zostaje w oknie) we własnym oknie z ikoną, zapamiętanym rozmiarem
   i położeniem, ikoną w zasobniku i opcjonalnym autostartem (`--ukryty`, tylko zasobnik);
2. ma **wysuwany panel** przy prawej krawędzi ekranu – zawsze na wierzchu, otwierany najechaniem
   na cienki języczek, kliknięciem albo skrótem (domyślnie `Ctrl+Spacja`, konfigurowalny);
   drugi skrót (`Ctrl+Shift+Spacja`) otwiera panel i od razu dołącza zrzut okna;
3. uruchamia **lokalnego agenta komputera**: narzędzia `pc_*`, z których asystent Claude na serwerze
   korzysta, aby diagnozować i naprawiać komputer, szukać i czytać pliki, robić zrzuty ekranu.

## Architektura

```
Claude Code CLI ─ MCP (nexus.mcp_server) ─ narzędzie pc_* ──┐ Redis (Valkey)
                                                            │  nexus:pc:<urządzenie>:req
API FastAPI  /api/dashboard/ws  ◄──────────────────────────────┘  nexus:pc:resp:<id żądania>
      │ WebSocket (klucz urządzenia kind="desktop")             nexus:pc:online (hasz)
Nexus Desktop (Windows) ─ PcTools: pc_info, pc_find_files, pc_read_file, pc_powershell, pc_screenshot
```

| Plik | Rola |
|---|---|
| `services/nexus-api/nexus/desktop.py` | Przekaźnik: broker Redis (asynchroniczny dla API, synchroniczny dla narzędzi) i broker w pamięci (testy / brak Redisa), wybór komputera, oczekiwanie na odpowiedź z limitem czasu, anulowanie. |
| `services/nexus-api/nexus/api/modules/desktop.py` | `WS /api/dashboard/ws` (uwierzytelnienie kluczem w pierwszym komunikacie albo nagłówku), rejestr podłączonych komputerów, `GET /api/dashboard/computers`. |
| `services/nexus-api/nexus/tools/pc.py` | Narzędzia agenta `pc_*` (opisy i schematy dla Claude). |
| `desktop/src/main.js` | Proces główny: okno, zasobnik, skróty, IPC, ustawienia, klucz urządzenia z sesji okna. |
| `desktop/src/panel.js` | Języczek i panel (pasek narzędzi + `/?widok=panel`), umowa postMessage, „Zobacz ekran”, „Wstaw”. |
| `desktop/src/agent/*` | Połączenie WebSocket, narzędzia, klasyfikacja poleceń PowerShell, ścieżki poufne. |
| `desktop/src/powershell.js` | Uruchamianie PowerShell (limit czasu, anulowanie, UAC) i stały proces pomocniczy user32. |
| `desktop/src/confirm.js`, `src/ui/confirm.*` | Okno zgody na polecenia zmieniające system. |
| `desktop/src/smoke.js` | Test uruchomienia bez udziału użytkownika. |

### Protokół WebSocket

* komputer prowadzi do serwer: `{"type":"auth","token":"nxd_…","host","version","platform"}` (pierwszy komunikat,
  zamiast niego można wysłać nagłówek `Authorization: Bearer nxd_…`), `{"type":"ping"}` co 25 s,
  `{"type":"response","id","ok","result"|"error"}`;
* serwer prowadzi do komputer: `ready`, `pong`, `request {id, tool, args}`, `cancel {id}`, `error {message}`.
* Kody zamknięcia: `4401` – klucz nieprawidłowy, cofnięty albo nie jest kluczem rodzaju `desktop`
  (sprawdzany ponownie co 60 s przy pingu), `4409` – ten sam komputer połączył się ponownie
  (starsze połączenie jest zamykane, żeby żądanie nie wykonało się dwa razy).
* Wynik narzędzia: `{text?, data?, images?: [base64 JPEG/PNG], file?: {name, path, data}}`; `file` trafia do
  rozmowy jako plik wynikowy (dostaje `file_id`) i nie jest pokazywany modelowi.
* Brak podłączonego komputera prowadzi do narzędzie zwraca czytelny błąd („Żaden komputer z Nexus Desktop nie jest
  teraz podłączony…”); brak odpowiedzi prowadzi do błąd po `DANACO_NEXUS_1_DESKTOP_TIMEOUT_S` (+ czas na zgodę dla PowerShell).

### Narzędzia agenta

| Narzędzie | Działanie |
|---|---|
| `pc_info` | System, procesor i obciążenie, RAM (zajęty/wolny, pamięć zadeklarowana), dyski (wolne miejsce), czas pracy, procesy według pamięci, programy autostartu. |
| `pc_find_files` | Szukanie po nazwie (fragment lub `*`/`?`), rozszerzeniach, dacie zmiany i treści. Treść: indeks wyszukiwania Windows (także DOCX/PDF), bez indeksu – pliki tekstowe. Domyślnie Pulpit, Dokumenty, Pobrane, Obrazy, Wideo, Muzyka, OneDrive; pomija `AppData`, `node_modules`, katalogi systemowe i ukryte; limit 25 s. |
| `pc_read_file` | Tekst (UTF-8/UTF-16/Windows-1250), podgląd obrazu, zawartość katalogu, metadane; `upload=true` przesyła plik do 10 MB do rozmowy (dalej OCR, konwersje, `extract_text`). |
| `pc_powershell` | Polecenie Windows PowerShell 5.1: tylko-odczyt z białej listy od razu, każde inne po zgodzie w oknie na komputerze; `as_admin=true` – zawsze zgoda + monit UAC Windows. |
| `pc_screenshot` | Zrzut ekranu (`screen`, numer ekranu) albo okna aktywnego przed Nexusem (`active_window`); użytkownik dostaje powiadomienie. |

## Bezpieczeństwo

* **Zgoda na zmiany.** `desktop/src/agent/powershell-policy.js` klasyfikuje polecenie; domyślnie wymagana jest
  zgoda. Bez zgody wykonuje się tylko polecenie, w którym każde wywołanie jest na białej liście
  (`Get-Process`, `Get-CimInstance`, `Get-ChildItem`, `Select-Object`, `ipconfig /all`…), a składnia nie pozwala
  uruchomić niczego innego: blokowane są między innymi wywołania metod (`.Kill()`), operator `&`, dot-sourcing,
  przekierowania `>`, podwyrażenia `$( )` w napisach, znak `` ` ``, here-stringi, `ForEach-Object -MemberName`,
  statyczne wywołania .NET spoza listy, przypisania do właściwości, definicje funkcji, nazwy poleceń
  zmieniających stan nawet w argumentach i odwołania do danych poufnych (`.ssh`, `Login Data`, `.kdbx`…).
* **Odczyt treści plików** (`Get-Content`, `Select-String`, `Get-FileHash`, `Get-Item -Stream`) bez zgody tylko
  przy ścieżce dosłownej: napis budowany w poleceniu, zmienna pośrednia, potok, symbole `* ? [ ]`, ścieżka
  sieciowa `\\komputer\…`, dostawca (`FileSystem::`, `Env:`) i strumień alternatywny (`plik.txt:ukryte`)
  wymagają zgody. `$env:USERPROFILE`, `$env:APPDATA`, `$env:LOCALAPPDATA`, `$HOME` i `~` są rozwijane i ścieżka
  przechodzi przez tę samą blokadę plików poufnych co `pc_read_file`. Czytnik za `Get-ChildItem` w potoku
  i wyliczanie katalogów z danymi logowania (także przez `*`) — zgoda. Ścieżka sieciowa w dowolnym poleceniu
  wymaga zgody, bo samo sięgnięcie do udziału wysyła dane logowania Windows.
* **Pobrane pliki** (`desktop/src/downloaded.js`): otwierają się od razu tylko formaty z listy dopuszczeń
  (`.pdf`, obrazy, `.txt`, `.md`, `.csv`, dźwięk i wideo). Wszystko inne — w tym makra Office, `.html`, `.svg`,
  `.iso`, `.url`, pliki bez rozszerzenia i nazwy z kropką na końcu — aplikacja pokazuje w folderze Pobrane
  z powiadomieniem. `.docx/.xlsx/.pptx/.odt/.ods/.odp` otwierają się dopiero po włączeniu
  `openOfficeDownloads` w `ustawienia.json` (decyzja właściciela, domyślnie wyłączone). Test Mark-of-the-Web
  na Windows (czy pobrany plik dostaje `Zone.Identifier` i jak zachowuje się `shell.openPath`) — do wykonania
  na komputerze z Windows: pobrać `.docx` i `.pdf` z rozmowy, `Get-Content <plik> -Stream Zone.Identifier`
  (oczekiwane `ZoneId=3`), otworzyć `.docx` z włączonym przełącznikiem i sprawdzić Widok chroniony.
* **Okno zgody** pokazuje pełne polecenie, opis od asystenta, powody i ostrzeżenia (usuwanie rekurencyjne,
  dyski, rejestr, zabezpieczenia, pobieranie z internetu). Domyślny przycisk to „Odrzuć”, „Wykonaj” jest
  aktywny po 1,2 s, brak decyzji w 240 s = odmowa. Treść jest wstawiana wyłącznie przez `textContent`.
* **Dziennik audytowy**: `%APPDATA%\Nexus Desktop\logi\nexus-desktop.log` (polecenia, decyzje, kody wyjścia).
* **Pliki poufne** są zawsze zablokowane (klucze SSH/GPG, `.env`, `.pfx/.pem/.key`, menedżery haseł,
  profile przeglądarek, magazyny poświadczeń Windows, klucz samej aplikacji).
* **Ustawienia** pozwalają wyłączyć cały agent, dostęp do plików, zrzuty i PowerShell.
* **Klucz urządzenia** jest tworzony przyciskiem „Połącz komputer” z sesji zalogowanego okna
  (`POST /api/devices`, `kind: "desktop"`) albo wklejany ręcznie; zapisywany przez `safeStorage` (DPAPI)
  i nigdy nie wyświetlany. Cofnięcie klucza na stronie Urządzenia rozłącza komputer najpóźniej po ~85 s.
* **Treści zdalne**: `contextIsolation` + `sandbox`, nawigacja tylko w obrębie witryny Nexusa (inne adresy
  w przeglądarce systemowej), uprawnienia (mikrofon, powiadomienia) tylko dla witryny Nexusa. Preload panelu
  nie udostępnia stronie żadnego API. Lokalne strony mają CSP `script-src 'self'`, a IPC przyjmuje żądania
  tylko od stron `file://`.

## Panel i umowa postMessage

Panel to okno z dwoma widokami: lokalny pasek narzędzi (Zobacz ekran, Cały ekran, Przypnij, Pełne okno,
Odśwież, Ustawienia, Schowaj) i strona `https://app.danaco-nexus.pl/?widok=panel` we wspólnej sesji
(`persist:nexus`) z oknem głównym – logowanie w oknie działa też w panelu. Strona jest oknem najwyższego
poziomu (nie iframe), więc `window.parent === window`:

* rodzic prowadzi do panel: preload publikuje `nexus:context`, `nexus:prompt`, `nexus:auth` przez
  `window.postMessage(msg, location.origin)` – po `nexus:ready` (albo 4 s po załadowaniu strony);
  `nexus:auth` wysyłany tylko przy włączonej opcji „Panel loguje się kluczem urządzenia”;
* panel prowadzi do rodzic: `nexus:ready`, `nexus:insert`, `nexus:copy` wysłane przez stronę do `window.parent`
  (czyli do siebie) odbiera preload i przekazuje do procesu głównego.
* „Zobacz ekran”: zrzut okna aktywnego przed otwarciem panelu (`desktopCapturer`, dopasowanie po uchwycie
  okna) prowadzi do `nexus:context {kind:"screen", title, text:"Okno programu …", image: data:image/jpeg}`.

### „Wstaw” – wybór techniki

Tekst trafia do schowka Electron, panel się chowa, a stały proces pomocniczy PowerShell (skompilowany
raz przez `Add-Type`, bez modułów natywnych) aktywuje poprzednie okno (`AttachThreadInput` +
`SetForegroundWindow`) i wysyła `Ctrl+V` przez `System.Windows.Forms.SendKeys`. Wybrane zamiast `robotjs` /
`@nut-tree/nut-js`, bo te wymagają kompilacji natywnej albo płatnych paczek binarnych. Ograniczenia: do
okien uruchomionych jako administrator Windows nie pozwala wkleić z aplikacji bez uprawnień (UIPI) – wtedy
tekst zostaje w schowku i pojawia się powiadomienie. Tekst zostaje w schowku także po wklejeniu.

## Budowa instalatora (Windows)

```powershell
cd desktop
npm install
npm test                     # node:test – klasyfikacja PowerShell, ścieżki, narzędzia
npm run smoke                # test uruchomienia (raport JSON + zrzuty w %TEMP%\nexus-desktop-test\raport)
npx electron-builder --win nsis    # bez certyfikatu (DANACO_NEXUS_1_SIGNATURE_PFX) buduje bez podpisu; DANACO_NEXUS_1_SIGNATURE_SKIP=1 wymusza to także z certyfikatem
# wynik: desktop\dist\Nexus-Desktop-Setup-<wersja>.exe (~110 MB)
```

### Test uruchomienia na serwerze bez ekranu (Linux)

Pulpit jest programem dla Windows, ale test uruchomienia da się przeprowadzić na serwerze
budującym — pod wirtualnym ekranem:

```bash
cd desktop
xvfb-run -a npx electron . --smoke-test --disable-gpu --smoke-out=/tmp/nexus-smoke
```

Dwie rzeczy, o które łatwo się potknąć:

* **limit czasu musi być większy niż 150 s** — tyle wynosi wewnętrzny bezpiecznik testu
  (`src/smoke.js`), po którym zapisuje raport; krótszy `timeout` ubija go, zanim cokolwiek
  powstanie;
* raport kończy się `"ok": false` **z powodów, których na Linuksie nie da się uniknąć**:
  brak `powershell.exe` i ścieżek `C:\…`. Miarą powodzenia jest sekcja `windows` — wszystkie
  pięć okien ma mieć `"state": "zaladowano"`.

### Budowa z podpisem Authenticode na serwerze (Linux)

`desktop/buduj.sh` składa instalator na serwerze budującym. Podpis wykonuje hak electron-builder
`win.signtoolOptions.sign` (`desktop/podpis-hak.js`, wpisany w `package.json` na stałe), który woła
`desktop/podpisz.sh` (osslsigncode) dla każdego pliku PE z budowy:

1. `npm ci`, `electron-builder --win nsis --x64` — jedna budowa: aplikacja `Nexus Desktop.exe`,
   `resources/elevate.exe`, deinstalator (`…__uninstaller.exe`) i instalator przechodzą przez hak;
2. po budowie skrypt sprawdza w dzienniku, że hak podpisał wszystkie cztery pliki (inaczej kończy się błędem);
3. suma `<instalator>.sha256`.

Certyfikat to plik sekretu, nie wartość w zmiennej: `DANACO_NEXUS_1_SIGNATURE_PFX` (PKCS#12) i
`DANACO_NEXUS_1_SIGNATURE_PASSWORD_FILE` (plik z hasłem, prawa 600, poza repozytorium). Kontrola wydań
(`tools/nexus/release-checks/clients.sh`) szuka ich w katalogu sekretów production
`$DANACO_NEXUS_1_SECRETS_DIR/nexus/production/`: `podpis-authenticode.pfx` i
`podpis-authenticode.haslo`; zmienne wskazane wprost mają pierwszeństwo. Znacznik czasu RFC 3161:
`DANACO_NEXUS_1_SIGNATURE_TSA` (domyślnie DigiCert, wystawca certyfikatu podaje własny). Po każdym podpisie
`osslsigncode verify` i kontrola, że katalog zabezpieczeń nagłówka PE nie jest pusty.

Bez certyfikatu `buduj.sh` ostrzega („Brak certyfikatu podpisu (DANACO_NEXUS_1_SIGNATURE_PFX)”) i buduje instalator bez
podpisu (dozwolone, decyzja właściciela z 12.10.2026); kontrola wydań dołącza go do wydania bez znacznika `podpisany`,
a `/download` go serwuje. Z certyfikatem instalator i pliki PE z budowy są podpisane. `desktop/buduj.sh --bez-podpisu`
wymusza budowę bez podpisu mimo certyfikatu (hak pomija wtedy pliki; zmienną `DANACO_NEXUS_1_SIGNATURE_SKIP=1` ustawia sam
skrypt). Hak pomija pliki także wtedy, gdy `DANACO_NEXUS_1_SIGNATURE_PFX` jest puste. Bez `DANACO_NEXUS_1_SIGNATURE_PUBLISHER` aplikacja nie
włącza automatycznych aktualizacji (sprawdzają podpis wydawcy).

Deinstalator i `elevate.exe` przechodzą przez hak podpisu razem z resztą. Pełną budowę sprawdzono z certyfikatem **próbnym** (samopodpisanym, bez znacznika
czasu) dla poprzedniego, dwuetapowego skryptu; budowa z hakiem — do pierwszego uruchomienia z prawdziwym
certyfikatem, bo jej nie uruchamiano.

Do chwili, gdy certyfikat jest dostępny (OV czy EV, wystawca — poza kodem), instalator jest **niepodpisany**. Przy pierwszym
uruchomieniu Windows SmartScreen pokaże „System Windows ochronił ten komputer” – trzeba kliknąć
„Więcej informacji” prowadzi do „Uruchom mimo to”. Certyfikat OV nie usuwa ostrzeżenia od razu (reputacja
wydawcy rośnie z liczbą instalacji); EV usuwa je od pierwszego wydania. Instalacja jest
per-użytkownik (bez uprawnień administratora), z wyborem katalogu i skrótami.

### Lista kontrolna na komputerze z Windows

Do wykonania ręcznie po pierwszym podpisanym wydaniu; niczego z niej nie wykonano. Wynik zapisz w tym
dokumencie (data, wersja, system).

| # | Sprawdzenie | Oczekiwany wynik |
|---|---|---|
| 1 | Pobierz instalator z `https://app.danaco-nexus.pl/download/nexus-desktop-setup.exe`; porównaj `Get-FileHash -Algorithm SHA256` z `sha256` z `GET /pobierz` | sumy równe |
| 2 | Właściwości pliku prowadzi do Podpisy cyfrowe | podpis wydawcy z certyfikatu, znacznik czasu obecny, „Ten podpis cyfrowy jest prawidłowy” |
| 3 | `Get-AuthenticodeSignature` dla instalatora po instalacji: `Nexus Desktop.exe`, `resources\elevate.exe`, `Uninstall Nexus Desktop.exe` | `Status: Valid` w każdym |
| 4 | Pierwsze uruchomienie instalatora | OV: SmartScreen może ostrzec, wydawca jest nazwany; EV: bez ostrzeżenia. Brak monitu UAC (instalacja per-użytkownik) |
| 5 | Instalacja z wyborem katalogu, skróty na pulpicie i w menu Start | skróty działają, aplikacja startuje |
| 6 | Pobrany plik: `Get-Content <instalator> -Stream Zone.Identifier`; pobierz `.docx` i `.pdf` z rozmowy (test Mark-of-the-Web, „Pobrane pliki” wyżej) | `ZoneId=3`; `.docx` otwiera się dopiero po `openOfficeDownloads`, w Widoku chronionym |
| 7 | „Połącz komputer” w ustawieniach, rozmowa z `pc_info`, `pc_find_files`, `pc_read_file`, `pc_screenshot` | klucz powstaje z sesji okna; wyniki wracają do rozmowy |
| 8 | `pc_powershell`: polecenie tylko do odczytu, polecenie zmieniające system, `as_admin=true` | pierwsze bez zgody; drugie z oknem zgody (domyślnie „Odrzuć”); trzecie z oknem zgody i monitem UAC |
| 9 | Panel: skrót `Ctrl+Spacja`, „Zobacz ekran”, „Wstaw” do Notatnika i do okna uruchomionego jako administrator | panel otwiera się, zrzut okna trafia do panelu, wklejenie działa; do okna administratora tylko schowek i powiadomienie |
| 10 | Autostart (`--ukryty`) po wylogowaniu i zalogowaniu | tylko zasobnik, bez okna |
| 11 | Cofnięcie klucza na stronie Urządzenia | komputer rozłącza się najpóźniej po ~85 s |
| 12 | Aktualizacja: zainstaluj nowszą wersję na wierzch starej | ustawienia i klucz zostają; automatyczna aktualizacja desktopu jest osobnym zadaniem (poza tą listą) |
| 13 | Odinstalowanie z „Aplikacje i funkcje” | deinstalator (podpisany) usuwa program; dane w `%APPDATA%\Nexus Desktop` zostają (`deleteAppDataOnUninstall: false`) |

## Konfiguracja serwera

| Zmienna | Domyślnie | Znaczenie |
|---|---|---|
| `DANACO_NEXUS_1_DESKTOP_TIMEOUT_S` | 90 | Limit odpowiedzi komputera na narzędzie (wyszukiwanie/przesyłanie plików +60 s). |
| `DANACO_NEXUS_1_DESKTOP_CONFIRM_TIMEOUT_S` | 300 | Dodatkowy czas na zgodę użytkownika (PowerShell). |
| `DANACO_NEXUS_1_REDIS_URL` | – | **Wymagany** w production: API i serwer MCP to osobne procesy. |

Caddy przekazuje WebSocket bez dodatkowej konfiguracji (`reverse_proxy`); połączenie jest podtrzymywane
pingiem co 25 s.

## Testy

* `services/nexus-api/tests/test_desktop.py` – fałszywy komputer przez `TestClient.websocket_connect`: pełny obieg
  żądanie/odpowiedź z obrazem, błąd komputera, przesłanie pliku, anulowanie, limit czasu, odrzucenie złych
  kluczy (4401), cofnięcie klucza przy pingu, zastąpienie połączenia (4409), rejestr komputerów. Każdy test
  działa na brokerze w pamięci i – z `DANACO_NEXUS_1_TEST_REDIS_URL` – na prawdziwym Valkey.
* `desktop/test/*.test.js` – klasyfikacja poleceń PowerShell (tylko odczyt / zgoda, ostrzeżenia, obejścia
  odczytu treści plików z audytu 28.09.2026), hak podpisu (`signature-hook.test.js`), ścieżki poufne i katalogi, wyszukiwanie, podgląd i przesyłanie
  plików, dekodowanie tekstu, brak wykonania bez zgody, decyzja o pobranym pliku (`downloaded.test.js`).
* `npm run smoke` (`electron . --smoke-test`) – tworzy okno główne, języczek, panel, ustawienia i okno zgody,
  sprawdza proces pomocniczy, `pc_info`, zrzut ekranu, wyszukiwanie, odczyt pliku, PowerShell tylko-odczyt,
  rejestrację skrótów i stan agenta; kończy się kodem 0/1.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
