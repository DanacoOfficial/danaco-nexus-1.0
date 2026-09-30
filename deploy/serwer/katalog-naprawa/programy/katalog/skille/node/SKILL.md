---
name: node
description: >
  Uruchamianie kodu JavaScript/TypeScript i zarządzanie pakietami Node.js (node, npm, npx) na
  serwerze Danaco Nexus. Użyj tego skilla, gdy trzeba: uruchomić skrypt `.js`/`.mjs`/`.cjs` albo
  lekki serwer HTTP w Node, zainstalować lub zaktualizować zależności projektu JS/TS (`npm install`,
  `npm ci`), wykonać skrypt z `package.json` (`npm run <nazwa>`), jednorazowo uruchomić narzędzie z
  rejestru npm bez trwałej instalacji (`npx <pakiet>`), zdiagnozować błąd `npm ERR!`, konflikt wersji
  Node, brakujący `node_modules` albo rozjazd `package-lock.json`, albo gdy trzeba sprawdzić, którym
  środowiskiem menedżera pakietów (npm vs pnpm) posługuje się dany projekt. To jest RUNTIME i menedżer
  pakietów bazowy dla wszystkich pozostałych narzędzi ekosystemu JS na serwerze (eslint, tsc, vite,
  playwright, prettier, stylelint, svgo, knip, jscpd, lighthouse, pa11y, remotion, gltf-transform,
  depcruise) — sięgaj po ten skill też wtedy, gdy pytanie dotyczy „którą wersję Node mamy", „jak
  zainstalować zależności projektu" albo „jak odpalić serwer deweloperski/produkcyjny w Node".
---

# Node.js (node, npm, npx) na serwerze Danaco Nexus

## 1. Do czego to służy

**Node.js** to silnik JavaScript (V8) z biblioteką standardową do uruchamiania kodu poza
przeglądarką: skrypty, serwery HTTP/WebSocket, narzędzia wiersza poleceń, procesy budowania. Razem z
node instalowane są dwa dodatkowe polecenia, które są częścią tej samej dystrybucji, nie osobnym
programem:

- **npm** (Node Package Manager) — instaluje, aktualizuje i usuwa pakiety z rejestru npmjs.org,
  zarządza `package.json`/`package-lock.json`, uruchamia skrypty zdefiniowane w `package.json`.
- **npx** — uruchamia binarkę pakietu npm bez trwałej instalacji: albo z lokalnego `node_modules/.bin`,
  albo pobierając pakiet do tymczasowej pamięci podręcznej na czas jednego wywołania.

Na serwerze Danaco Nexus Node.js jest fundamentem: **każde** narzędzie z dawnego działu „jezyk-javascript" w
rejestrze programów (`/danaco/programy/katalog/rejestr/kod.json`) — eslint, tsc, vite,
playwright, prettier, stylelint, svgo, knip, jscpd, lighthouse, pa11y, remotion, gltf-transform,
depcruise i inne — to skrypty JS instalowane w tym samym `node_modules` i uruchamiane przez ten sam
interpreter node spod `node/bin/`. Zrozumienie node/npm/npx jest więc wstępem do pracy z każdym z tych
programów.

**Mocne strony:** natychmiastowe uruchamianie skryptów (start < 20 ms dla prostego pliku), pełne API
systemowe (pliki, sieć, procesy potomne, `fetch` wbudowany od Node 18+), ogromny ekosystem pakietów
(npm — największy rejestr pakietów na świecie), jeden env wystarcza dla całego łańcucha narzędzi web.

**Kiedy NIE używać:**
- Do zarządzania zależnościami w projekcie, który ma już `pnpm-lock.yaml` — użyj `pnpm`
  (`/danaco/programy/bin/pnpm`), inaczej powstaną dwa niezależne magazyny pakietów i konflikt wersji.
  `pnpm` używa twardych dowiązań ze wspólnego magazynu — szybszy i mniej zajmuje miejsca na dysku,
  co ma znaczenie na serwerze ze wspólnym, ograniczonym miejscem na dysku.
- Do jednorazowego uruchomienia narzędzia Node bez trwałej instalacji, gdy projekt jest na pnpm —
  użyj `pnpx` zamiast `npx` (ten sam mechanizm, magazyn pnpm).
- Do uruchamiania kodu Python, Go, Rust — to nie jest środowisko Node; użyj właściwego interpretera/
  kompilatora z rejestru.
- Do serwowania statycznej strony produkcyjnej bez logiki serwerowej — rozważ prostszy serwer (np.
  `caddy` z automatycznym HTTPS) zamiast pisania własnego serwera Node dla samych plików statycznych.
- Do budowania pojedynczej aplikacji SPA — `vite` (patrz osobny skill `vite`) jest właściwszym punktem
  wejścia niż ręczne pisanie configu webpacka w node; `vite` i tak uruchamia się przez node.

## 2. Wersja i uruchamianie na serwerze Nexusa

Na tym serwerze polecenia są pod:

```
/danaco/programy/kod/node/bin/node
/danaco/programy/kod/node/bin/npm
/danaco/programy/kod/node/bin/npx
```

Zweryfikowana wersja (28.09.2026): `node --version` → **v26.8.2**, `npm --version` → **11.19.1**,
`npx --version` → **11.19.1** (npx dzieli numer wersji z npm, bo jest częścią tego samego pakietu).

Pod tym samym `kod/node/bin/` znajdują się WSZYSTKIE pozostałe narzędzia ekosystemu JS wymienione w
sekcji 1 (są to globalnie zainstalowane pakiety npm w tej samej dystrybucji Node) — nie trzeba ich
osobno lokalizować, wystarczy znać ten jeden katalog. Agent Nexusa nie odwołuje się bezpośrednio do
PATH powłoki, tylko przez `run_program` z pełną ścieżką z rejestru (`/danaco/programy/katalog/
rejestr/kod.json`, pole `sciezka`) — ta ścieżka w rejestrze jest już aktualna
(`/danaco/programy/kod/node/bin/node` itd.), identyfikator polecenia (`node`, `npm`, `npx`) się nie
zmienia.

**Warunki pracy:** bez okna (Node działa domyślnie bez GUI, nie ma tu żadnej różnicy), tylko CPU
(Node i tak nie korzysta z GPU poza specyficznymi natywnymi dodatkami, których na serwerze nie ma),
piaskownica z siecią tylko przez pośrednika — `npm install` działa (zweryfikowano: instalacja pakietu
`is-odd` przez rejestr `https://registry.npmjs.org/` zajęła 351 ms), ale trzeba liczyć się z tym, że
każde polecenie sieciowe idzie przez pośrednika i może być wolniejsze niż na maszynie z bezpośrednim
dostępem. Katalog roboczy zadania to miejsce, gdzie wolno zapisywać — nie zapisuj nic w `/danaco/
programy`, `/etc` ani w repozytoriach spoza zadania.

## 3. Przegląd poleceń istotnych w praktyce

### node

| Polecenie | Co robi |
|---|---|
| `node plik.mjs` / `node plik.js` | Uruchamia skrypt. `.mjs` wymusza ESM (`import`/`export`), `.cjs` wymusza CommonJS (`require`), `.js` zależy od pola `"type"` w najbliższym `package.json` (`"module"` = ESM, brak albo `"commonjs"` = CJS). |
| `node -e "kod"` | Uruchamia kod podany inline — przydatne do szybkich sprawdzeń bez tworzenia pliku. |
| `node --version` | Wersja silnika. |
| `node --check plik.js` | Sprawdza składnię bez uruchamiania (szybka walidacja przed commitem). |
| `node --watch plik.js` | Restartuje proces przy zmianie pliku — zamiennik `nodemon` bez dodatkowej zależności (dostępne od Node 18.11+, tu jest w pełni). |
| `node --test` | Wbudowany runner testów (Node ≥ 18) — nie trzeba Jest/Vitest do prostych testów jednostkowych. |
| `node --inspect plik.js` | Otwiera port debugera (Chrome DevTools Protocol) — do diagnostyki wycieków pamięci/spowolnień. |
| `NODE_OPTIONS="--max-old-space-size=N" node ...` | Limit sterty V8 w MB — przydatne przy przetwarzaniu dużych plików JSON/CSV w pamięci. |

### npm

| Polecenie | Co robi |
|---|---|
| `npm init -y` | Tworzy minimalny `package.json` bez pytań interaktywnych. |
| `npm install` (skrót `npm i`) | Instaluje zależności z `package.json`, aktualizuje `package-lock.json`. |
| `npm install <pakiet>` | Dodaje zależność produkcyjną. `-D`/`--save-dev` — zależność deweloperska. `-g` — instalacja globalna (unikaj na współdzielonym serwerze — zanieczyszcza środowisko dla innych zadań; zamiast tego `npx`). |
| `npm ci` | Instaluje **dokładnie** wersje z `package-lock.json`, czyści `node_modules` przed instalacją — używaj w automatyzacji/CI zamiast `npm install`, bo jest deterministyczne i zwykle szybsze na czystym stanie. |
| `npm run <skrypt>` | Uruchamia skrypt z sekcji `"scripts"` w `package.json`. `npm run` (bez nazwy) wypisuje listę dostępnych skryptów. |
| `npm test` / `npm start` / `npm stop` | Skróty do `npm run test`/`start`/`stop` (nie trzeba przedrostka `run` dla tych czterech nazw specjalnych, plus `restart`). |
| `npm list` / `npm ls` | Drzewo zainstalowanych zależności. `--depth=0` pokazuje tylko poziom najwyższy. |
| `npm outdated` | Które zależności mają nowsze wersje dostępne w rejestrze. |
| `npm audit` | Skanuje znane podatności w drzewie zależności (dla głębszej analizy podatności na serwerze lepszy jest `osv-scanner`/`trivy`/`grype` z działu bezpieczeństwo — `npm audit` bywa niekompletny i głośny fałszywymi alarmami w starszych projektach). |
| `npm prune` | Usuwa pakiety, których już nie ma w `package.json`, ale zostały w `node_modules`. |
| `npm cache clean --force` | Czyści lokalną pamięć podręczną pakietów — pomaga przy uszkodzonym cache (`ENOTCACHED`, `EINTEGRITY`). |
| `npm config get registry` | Sprawdza, z jakiego rejestru npm korzysta (na tym serwerze: `https://registry.npmjs.org/` przez pośrednika). |
| `npm view <pakiet> versions` | Lista dostępnych wersji pakietu w rejestrze bez instalacji. |
| `npm pkg get <pole>` / `npm pkg set <pole>=<wartość>` | Odczyt/zapis pojedynczego pola `package.json` bez ręcznej edycji JSON. |

### npx

| Polecenie | Co robi |
|---|---|
| `npx <pakiet> [argumenty]` | Jeśli pakiet jest w lokalnym `node_modules/.bin`, uruchamia go stamtąd; inaczej pobiera do tymczasowego cache i uruchamia raz. |
| `npx --yes <pakiet>` | Pomija pytanie o potwierdzenie pobrania (ważne w skryptach nieinteraktywnych — bez `--yes` npx w trybie nieinteraktywnym i tak zwykle zakłada „tak", ale jawne `--yes` jest bezpieczniejsze i czytelniejsze w logach). |
| `npx --no-install <pakiet>` | Wymusza użycie wyłącznie lokalnej instalacji — błąd, jeśli pakietu nie ma w `node_modules`. Dobre zabezpieczenie przed przypadkowym pobraniem czegoś z sieci w zadaniu, które ma działać offline. |
| `npx -p <pakiet> <polecenie>` | Instaluje `<pakiet>` tymczasowo i uruchamia inne polecenie (np. gdy nazwa binarki różni się od nazwy pakietu). |

## 4. Przepisy krok po kroku

Przepisy niżej pochodzą z etapu przed przeprowadzką serwera (ścieżki i przykłady zaktualizowane 28.09.2026); w tej weryfikacji ponownie sprawdzono tylko, że `node --version` odpowiada; oryginalne przepisy używały `PATH`
zawierającym `/danaco/programy/kod/node/bin` i `/danaco/programy/bin`.

**1. Sprawdzenie wersji i środowiska przed pracą.**
```bash
node --version && npm --version && npx --version
```
Wynik próby: `v26.8.2` / `11.19.1` / `11.19.1`, natychmiastowo (< 0,1 s). Zawsze rób to jako pierwszy
krok w nowym zadaniu — jeśli agent doboru poda inną wersję w wymaganiach projektu klienta, trzeba to
odnotować jako niezgodność (na serwerze jest jedna wersja Node, bez `nvm`).

**2. Uruchomienie prostego skryptu diagnostycznego.**
```bash
cat > hello.mjs << 'EOF'
console.log("Danaco Nexus:", process.version, process.platform, process.arch);
EOF
node hello.mjs
```
Wynik próby: `Danaco Nexus: v26.8.2 linux x64` w 13 ms (`real 0m0.013s`). Używaj takiego skryptu jako
„dymka dymnego testu" (smoke test), gdy trzeba szybko potwierdzić, że środowisko Node w ogóle
odpowiada, zanim zacznie się diagnozować coś głębszego.

**3. Założenie nowego projektu Node od zera.**
```bash
mkdir projekt && cd projekt
npm init -y
```
Wynik próby: plik `package.json` powstaje natychmiast z domyślnymi polami (`"type": "commonjs"`).
Do sprawdzenia: czy `"type"` odpowiada stylowi kodu, który będziesz pisać (ESM z `import` wymaga
`"type": "module"` albo rozszerzenia `.mjs`).

**4. Instalacja pojedynczej zależności i pomiar czasu/rozmiaru.**
```bash
time npm install is-odd
du -sh node_modules
```
Wynik próby: `added 2 packages, and audited 3 packages in 351ms`, `node_modules` 64 KB. Do sprawdzenia
po instalacji zawsze: kod wyjścia `0`, brak linii `npm ERR!` w wyjściu, `node_modules/<pakiet>` fizycznie
istnieje (`ls node_modules`).

**5. Reprodukowalna instalacja z blokady wersji (do automatyzacji/CI).**
```bash
npm ci
```
Użyj zamiast `npm install`, gdy `package-lock.json` już istnieje i chcesz mieć identyczne wersje jak
u autora projektu — `npm ci` kasuje `node_modules` i instaluje od zera z blokady, więc jest
przewidywalne, ale nie modyfikuje `package.json`/`package-lock.json` (błąd, gdy są niespójne — to
pożądane, bo ujawnia rozjazd zamiast go cicho naprawiać).

**6. Uruchomienie własnego skryptu budowania zdefiniowanego w `package.json`.**
```bash
npm pkg set scripts.build="node build.js"
echo 'console.log("build ok")' > build.js
npm run build
```
Wynik próby: `build ok` — `npm run` przekazuje wyjście skryptu bez zmian, dodając tylko nagłówek
`> projekt@1.0.0 build` i `> node build.js` przed właściwym wyjściem (przydatne do rozróżnienia w
logach, które polecenie faktycznie się wykonało).

**7. Jednorazowe uruchomienie narzędzia bez trwałej instalacji.**
```bash
npx --yes cowsay "danaco"
```
Wynik próby: 1,4 s (`real 0m1.404s`) — dłużej niż lokalne polecenie, bo npx najpierw sprawdza rejestr
i pobiera paczkę do tymczasowego cache. Używaj `npx` do jednorazowych narzędzi pomocniczych (np.
generatorów, konwerterów), a nie do narzędzi uruchamianych wielokrotnie w tym samym zadaniu — dla
tych drugich zainstaluj raz (`npm install -D`) i wywołuj z `node_modules/.bin` albo przez `npm run`.

**8. Lekki serwer HTTP „w locie" do testu API/integracji.**
```bash
cat > serwer.mjs << 'EOF'
import http from "node:http";
const srv = http.createServer((req, res) => { res.end("ok " + req.url); });
srv.listen(0, () => {
  const { port } = srv.address();
  fetch(`http://127.0.0.1:${port}/test`).then(r => r.text()).then(t => {
    console.log("odpowiedz:", t);
    srv.close();
  });
});
EOF
node serwer.mjs
```
Wynik próby: `odpowiedz: ok /test`, cały cykl (start serwera + żądanie + zamknięcie) poniżej sekundy.
`fetch` jest wbudowany od Node 18 — nie trzeba instalować `node-fetch`/`axios` do prostych żądań.
Port `0` każe systemowi przydzielić wolny port automatycznie — bezpieczne w piaskownicy, gdzie stały
port mógłby kolidować z innym zadaniem.

**9. Sprawdzenie drzewa zależności na najwyższym poziomie (przed audytem/refaktoryzacją).**
```bash
npm ls --depth=0
```
Pokazuje bezpośrednie zależności projektu bez zagłębiania się w cały graf — pierwszy krok przed
głębszą analizą narzędziami `knip` (martwy kod) czy `depcruise` (granice modułów).

**10. Sprawdzenie nieaktualnych zależności przed aktualizacją projektu klienta.**
```bash
npm outdated
```
Wypisuje tabelę: aktualna wersja / „chciana" (zgodna z zakresem w `package.json`) / najnowsza
dostępna. Traktuj to jako listę kandydatów, nie automatyczny nakaz aktualizacji — aktualizuj po
kolei i uruchamiaj testy projektu (`npm test`, `tsc --noEmit`, `eslint .`) po każdej zmianie.

**11. Czyszczenie po zadaniu — usunięcie ciężkiego `node_modules` z katalogu prób.**
```bash
rm -rf node_modules
du -sh .
```
Wynik próby: katalog prób spadł do 36 KB po usunięciu `node_modules`. **Zawsze rób to na końcu
zadania w katalogu prób/roboczym** — `node_modules` potrafi ważyć od kilku MB do kilkuset MB, a miejsce
na dysku serwera jest współdzielone z innymi zadaniami. Prawdziwy projekt klienta (nie katalog prób) zachowuje `node_modules` do
kolejnego uruchomienia, ale scratch/testowe instalacje trzeba sprzątać.

**12. Diagnostyka: który proces node działa i ile pamięci zużywa (przy podejrzeniu wiszącego procesu).**
```bash
ps aux | grep '[n]ode'
```
Jeśli po zakończeniu zadania zostaje osierocony proces `node` (np. z serwera dev, który nie dostał
sygnału zamknięcia), znajdź go tym poleceniem i zakończ `kill <pid>` — zapobiega to wyciekaniu
procesów między zadaniami na współdzielonym serwerze.

## 5. Jakość, wydajność, pułapki

**Wydajność na CPU:** Node nie ma tu żadnych ograniczeń specyficznych dla GPU (nie korzysta z niego).
Start interpretera to rząd 10–20 ms, sam narzut node jest pomijalny wobec czasu wykonania właściwego
zadania. Prawdziwym kosztem na tym serwerze jest **instalacja pakietów przez sieć przez pośrednika**
— licz się z opóźnieniem większym niż na maszynie z bezpośrednim łączem; dla dużych drzew zależności
(setki pakietów, frameworki typu Next.js) instalacja może trwać minuty, nie sekundy jak w teście z
jednym małym pakietem.

**Typowe błędy i naprawa:**
- `npm ERR! code ENOENT ... package.json` — uruchomiono `npm install`/`npm run` poza katalogiem
  projektu albo `package.json` nie istnieje. Sprawdź `pwd` i `ls package.json`.
- `npm ERR! peer dep missing` / `ERESOLVE` — konflikt wersji między zależnościami. Najpierw spróbuj
  zrozumieć konflikt (`npm ls <pakiet>` pokaże, kto go wymaga), dopiero potem `--legacy-peer-deps`
  jako ostateczność — to obejście, nie naprawa; może ukryć realną niezgodność w runtime.
- `Cannot use import statement outside a module` — plik `.js` z `import`, ale `package.json` nie ma
  `"type": "module"`. Albo zmień rozszerzenie na `.mjs`, albo dodaj `"type": "module"`.
- `EADDRINUSE` przy starcie serwera — port zajęty przez inny proces (możliwe na współdzielonym
  serwerze). Użyj portu `0` (system przydzieli wolny) w testach, jak w przepisie 8, albo sprawdź
  `ss -ltnp | grep <port>` i zakończ konflikt.
- Rozjazd `npm` vs `pnpm` w tym samym projekcie (obecność zarówno `package-lock.json` jak i
  `pnpm-lock.yaml`) — to sygnał, że ktoś użył złego menedżera. Ustal, którego lockfile'a używa CI/
  wdrożenie klienta, usuń drugi i trzymaj się jednego (patrz sekcja „Kiedy NIE używać").
- `npm cache` uszkodzony (`EINTEGRITY`, dziwne błędy pobierania) — `npm cache clean --force`, potem
  ponów instalację.

**Poziom studia / jakość:** Node sam w sobie nie ma „jakości wizualnej" — jakość tu oznacza kod
przewidywalny i odtwarzalny. Zawsze commituj `package-lock.json` razem z `package.json` (odtwarzalność
środowiska), używaj `npm ci` w automatyzacji, nie w codziennej pracy deweloperskiej (tam `npm install`
jest wygodniejsze, bo aktualizuje lockfile przy zmianie zakresu wersji).

**Limity na tym serwerze:** brak `sudo`, brak instalacji globalnych pakietów systemowych, ograniczone
miejsce na dysku — unikaj `npm install -g` (zaśmieca współdzielone środowisko) i duplikowania `node_modules` w
wielu kopiach tego samego projektu; rozważ `pnpm` dla projektów z wieloma checkoutami tego samego
repo (wspólny magazyn przez twarde dowiązania).

## 6. Łączenie z innymi programami serwera i weryfikacja wyniku

Node jest punktem wejścia dla całego łańcucha narzędzi JS na tym serwerze — typowa kolejność w
zadaniu web:

1. `npm ci` / `npm install` — zależności.
2. `tsc --noEmit` — sprawdzenie typów (osobny skill `tsc`).
3. `eslint .` — lint (osobny skill `eslint`).
4. `prettier --check .` — formatowanie (osobny skill `prettier`).
5. `vite build` — budowa produkcyjna (osobny skill `vite`) albo `node skrypt-budowania.js` dla
   własnego procesu budowania.
6. `playwright test` — testy end-to-end na zbudowanej aplikacji (osobny skill `playwright`).
7. `lighthouse`/`pa11y` — audyt wydajności i dostępności zbudowanej strony (osobne skille).

**Weryfikacja wyniku:** kod wyjścia `0` (`echo $?` po poleceniu) to pierwszy sygnał; przy skryptach
własnych dodaj `console.error` przy błędach i sprawdzaj brak wyjątków w `stderr`. Dla serwerów HTTP
uruchomionych w tle sprawdź, czy nasłuchują: `curl -sf http://127.0.0.1:<port>/ > /dev/null && echo OK`.
Dla procesów, które powinny się zakończyć — sprawdź, że faktycznie się zakończyły (`ps aux | grep node`)
i nie zostały jako proces-widmo.

## 7. Licencja

Node.js: licencja MIT (Node.js Foundation / OpenJS Foundation) — wolna do użytku komercyjnego. npm
(klient) — licencja Artistic License 2.0 (npm, Inc. / GitHub). Same pakiety instalowane z rejestru
npm mają każdy własną licencję — **sprawdzaj licencję każdej zależności dodawanej do projektu
klienta** (`npm view <pakiet> license`), szczególnie przy projektach komercyjnych; npm nie
weryfikuje automatycznie zgodności licencyjnej.

## 8. Materiały uzupełniające

Zobacz `references/npm-scripts-i-package-json.md` — głębszy przewodnik po strukturze `package.json`,
wzorcach `scripts` (łączenie poleceń, zmienne środowiskowe, hooki `pre`/`post`) i różnicach npm/pnpm/
Corepack, przydatny przy projektach klientów Danaco o innej konwencji niż domyślna.
