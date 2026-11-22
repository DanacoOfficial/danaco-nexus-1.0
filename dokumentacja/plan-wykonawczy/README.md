<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Danaco Nexus 1.0 — plan wykonawczy ukończenia kodu i architektury

| | |
|---|---|
| **Produkt** | Danaco Nexus 1.0 |
| **Klasa dokumentu** | Plan wykonawczy |
| **Status** | Wykonany w rundach 1–4 (2026-11-15 – 2026-11-18; weryfikacja i poprawki w rozdz. 16). Stany: P1–P4, P6–P8 — zakończone; P5 — zakończony w zakresie kodu, uruchomienie scenariuszy desktopu z kontem czeka na decyzję o magazynie Secret Service. Kod 1.0 ukończony (sprawdzenie zbiorcze T9); pozostałe pozycje, etap następny i otwarte decyzje: `stan/P8.md`, sekcja „Runda 4 — T9” |
| **Data** | 2026-11-18 |
| **Odbiorcy** | Danaco Official · agenci wykonawczy pakietów P1–P8 · agent weryfikujący |
| **Zakres** | dokończenie kodu, architektury, konfiguracji i dokumentacji platformy oraz aplikacji Nexus, Nexus Home, Nexus Mail i Nexus One; osiem pakietów wykonywanych równolegle |
| **Poza zakresem** | wydania i promocje, budowa przeglądarki (ninja), podpisy i publikacja aplikacji, zmiany na produkcji (rozdz. 3) |

## Spis treści

1. [Cel i wynik](#1-cel-i-wynik)
2. [Decyzje Danaco Official obowiązujące w planie](#2-decyzje-danaco-official-obowiązujące-w-planie)
3. [Zasady wspólne dla wszystkich pakietów](#3-zasady-wspólne-dla-wszystkich-pakietów)
4. [Podział na pakiety i własność plików](#4-podział-na-pakiety-i-własność-plików)
5. [P1 — Program kont Nexus Home](#5-p1--program-kont-nexus-home)
6. [P2 — Platforma: konfiguracja, gałęzie, wydania](#6-p2--platforma-konfiguracja-gałęzie-wydania)
7. [P3 — Nexus: etapy 4 i 6, dowody, dokumentacja](#7-p3--nexus-etapy-4-i-6-dowody-dokumentacja)
8. [P4 — Nexus Mail: serwer, płaszczyzna sterowania, przygotowanie produkcji](#8-p4--nexus-mail-serwer-płaszczyzna-sterowania-przygotowanie-produkcji)
9. [P5 — Nexus Mail: aplikacje web, komputer i telefon](#9-p5--nexus-mail-aplikacje-web-komputer-i-telefon)
10. [P6 — Nexus One: przejście na bieżącą wersję stabilną Chromium](#10-p6--nexus-one-przejście-na-bieżącą-wersję-stabilną-chromium)
11. [P7 — Nexus One: Sync, usługi, funkcje otwarte, dokumentacja](#11-p7--nexus-one-sync-usługi-funkcje-otwarte-dokumentacja)
12. [P8 — Integracja platformy, testy end-to-end, dokumentacja zbiorcza](#12-p8--integracja-platformy-testy-end-to-end-dokumentacja-zbiorcza)
13. [Zależności między pakietami](#13-zależności-między-pakietami)
14. [Etap następny (po tym planie)](#14-etap-następny-po-tym-planie)
15. [Kryteria odbioru planu](#15-kryteria-odbioru-planu)
16. [Weryfikacja](#16-weryfikacja)

---

## 1. Cel i wynik

Cel: doprowadzić kod, architekturę, konfigurację i dokumentację wszystkich elementów Nexus 1.0 do stanu, w którym
kolejnym krokiem jest już tylko budowa wydań, wdrożenie i odbiór na serwerze (rozdz. 14).

Wynik każdego pakietu: zmiany scalone do gałęzi `main` właściwych repozytoriów, wyeksportowane do repozytorium
głównego, z zielonymi testami, oraz plik stanu `dokumentacja/plan-wykonawczy/stan/P<n>.md` w repozytorium głównym.

Ścieżki w planie:

| Skrót | Ścieżka bezwzględna |
|---|---|
| `$PROJ` | `/danaco-nexus/danaco-projects/danaco-nexus-1.0` |
| `$MONO` | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0` (repozytorium główne) |
| `$WEW` | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/internal-repositories` |
| `$WT` | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/worktrees` |
| `$CFG` | `/danaco-nexus/danaco-config/danaco-server-config` (katalog konfiguracji serwera w repozytorium `$CFGREPO`) |
| `$CFGREPO` | `/danaco-nexus/danaco-config` (repozytorium git konfiguracji; `.git` należy do `root`, zapis wyłącznie przez `sudo`) |
| `$SEK` | `/etc/danaco/secrets/danaco-nexus-1.0` |

---

## 2. Decyzje Danaco Official obowiązujące w planie

| # | Decyzja (15.11.2026, o ile nie podano inaczej) |
|---|---|
| D1 | Najpierw dokończenie kodu i architektury; wydań i budowy przeglądarki w tym planie się nie wykonuje. |
| D2 | Zakaz testów i budów z 11.10.2026 nie obowiązuje. Testy uruchamia się. |
| D3 | Token logowania (`id_token`, `userinfo`) służy wyłącznie uwierzytelnieniu: `sub`, adres, nazwa. Plan, rozliczenie, limity i dostęp do aplikacji są przy identyfikatorze konta (`sub`) w Nexus Home i aplikacje odczytują je z `/api/dostep`. |
| D4 | Konta klientów Nexus Home (baza i zarządzanie) prowadzi osobny program kont działający jako konto systemowe `danaco-nexus-auth` (UID 1070). Konto klienta pozostaje kontem Nexus Home; ADR-0051 Nexus One uzupełnia się, nie zastępuje. |
| D5 | Program kont powstaje jako pakiet w repozytorium Nexus Home (`$WEW/nexus-home`), jako osobny element wydania z własną bazą, sekretami i jednostką systemd. |
| D6 | Nie ma jeszcze klientów: dopuszczalne są zmiany niezgodne wstecz (wystawca, klucze, schemat, wylogowanie wszystkich sesji). |
| D7 | Wszystko, co dotyczy usług Nexus (strony Caddy domen Nexus, jednostki systemd), ma źródło w repozytorium projektu (`$MONO/platforma`). `danaco-api-gateway` jest osobnym środowiskiem i nie należy do planu; cały ruch wychodzący Nexus przechodzi przez bramę. |
| D8 | Etap 7 roadmapy Nexusa (praca wielomaszynowa) odpada — brak lustra. Z etapu 5 zostaje kolejka z priorytetami (w kodzie); magazyn S3 i migracja plików odpadają. Etapy 4 i 6 wchodzą do 1.0. |
| D9 | Aplikacje Nexus Mail na komputery i telefony wchodzą do 1.0; wersje na macOS i iOS czekają do 1.1. Nexus One: macOS po 1.0. |
| D10 | Przejście Nexus One na bieżącą wersję stabilną Chromium przed budową; w tym planie tylko łatki i konfiguracja, bez kompilacji. |
| D11 | Scalanie do `main` i wysyłkę wykonują agenci. |
| D12 | Klucze Androida Nexus One są wygenerowane (`$SEK/nexus-one/android-{apk,upload}.p12`); konto Google Play zakłada Danaco Official. |

---

## 3. Zasady wspólne dla wszystkich pakietów

### 3.1 Czego nie wolno

1. Zmian na produkcji: promocji i cofnięć (`wydania/wypchnij.sh`, `wydania/cofnij.sh`, `wydania/sprzataj.sh`),
   restartów i zmian jednostek produkcyjnych, zmian DNS, zmian `danaco-mail-server.service` i jego konfiguracji,
   przeładowania Caddy (`systemctl reload danaco-caddy`), `danaco-config-deploy` (także `--deploy`), scalania do
   `main` repozytorium `$CFGREPO`.
2. Zmian w `danaco-api-gateway` i jego konfiguracji.
3. Budowy wydań (`$MONO/wydania/zbuduj.sh`, `wydania/wydanie-nexus-1.0.sh`), budowy Chromium (`ninja`, `autoninja`),
   podpisu i publikacji aplikacji. Kompilacja wyłącznie testowa (np. `tsc`, `vite build` w teście, `cargo test`)
   jest dozwolona.
4. Odczytu i wypisywania treści sekretów; nowe sekrety tylko w trybie opisanym w pakiecie.
5. `git push --force`, `--no-verify`, `core.hooksPath`, edycji katalogów komponentów w `$MONO` z pominięciem
   `sync-wewnetrzne` (hak `pre-commit` to odrzuca).
6. Zmian w plikach należących do innego pakietu (rozdz. 4), poza wyjątkami nazwanymi w rozdz. 4.
7. Ręcznej instalacji plików jednostek w `/etc/systemd/system` i `systemctl enable|disable` — także na stagingu.
   Stan włączenia jednostek prowadzi `$CFG/systemd/nexus/enabled.tsv`, pliki wdraża `danaco-config-deploy`;
   zmiana z pominięciem repozytorium daje rozjazd wykrywany przez `danaco-config-drift-check`. Pomiar na stagingu
   wykonuje się procesem przejściowym `sudo systemd-run --unit=pw-<pakiet>-<nazwa> …` (bez pliku w `/etc`), a wpisy
   `enabled.tsv` przygotowuje P2 na gałęzi roboczej `$CFGREPO`.
8. Uruchamiania `nft` (zablokowane w `sudoers`); reguły nftables czyta się z plików `$CFG/network/nexus/nftables.d/`.
9. `docker compose config` bez `--quiet` na plikach z sekretami etapu (wypisuje wartości). Składnię stosu sprawdza się
   wyłącznie z sekretami zastępczymi (wzór: funkcja `sprawdz_stos_compose` w
   `$WEW/nexus-one/infrastruktura/deploy/wydania/aplikacja.sh`).
10. Usuwania i zatrzymywania kontenerów Docker spoza własnej próby (`docker rm`, `stop`, `compose down`); kontenery
    `nexus-mail-postgres` i `nexus-mail-valkey` obsługują testy integracyjne Nexus Mail.

### 3.2 Staging

Staging (`test.danaco-nexus.pl`, jednostki `*-staging`, `danaco-nexus-mail@staging`, `danaco-nexus-one@staging`)
służy do weryfikacji i pomiarów. Zmiany na stagingu wolno wykonywać tylko te, które pakiet wymienia wprost;
każdą zapisuje się w pliku stanu pakietu.

### 3.3 Git

1. Praca na gałęzi `pw/<pakiet>-<temat>` (np. `pw/p1-token-tozsamosc`) w drzewie roboczym
   `$WT/<repozytorium>/<gałąź>` (`git worktree add`). Repozytorium: `danaco-nexus-1.0` (główne), `nexus-home`,
   `nexus-mail`, `nexus-one` (wewnętrzne w `$WEW`).
2. Commity w konwencji repozytorium: `<typ>(<zakres>): <opis po polsku>`, stopka
   `Co-Authored-By: Danaco Agent in Danaco Code CLI [danaco-agent-5-0] <support@danaco-group.pl>`.
   Tożsamość przez `git -c user.name=... -c user.email=...` (globalna konfiguracja niezapisywalna).
3. Scalanie: wszystkie operacje na `main` repozytoriów i na drzewie `$MONO` wyłącznie pod blokadą
   `flock $WT/.integracja.lock <polecenie>`:
   - repozytorium wewnętrzne: `git rebase main` na gałęzi, testy pakietu zielone, `git -C $WEW/<komponent> merge --ff-only pw/...`;
   - eksport: `$MONO/tools/sync-wewnetrzne/sync-wewnetrzne eksportuj <komponent>` (w `$MONO`, gałąź `main`);
   - repozytorium główne: rebase gałęzi na `main`, testy, `git -C $MONO merge --ff-only pw/...`;
   - wysyłka: `sudo danaco-git-push $MONO origin main` (postać lokalna z opisu programu
     `$CFG/bin/danaco-git-push`; `tools/sync-wewnetrzne/README.md` podaje wariant `--zdalnie danaco-nexus` — przy
     kodzie 2 „zły argument” używa się postaci lokalnej). Kod 1 (odmowa haka `pre-push`) zapisuje się w stanie; scalenie
     lokalne zostaje, wysyłkę ponawia następne scalenie.
   Repozytoria wewnętrzne nie mają zdalnych; wysyłane jest tylko repozytorium główne.
4. Scalać małymi porcjami (po każdym zamkniętym kroku pakietu), nie jednym blokiem na końcu. Pełne testy pakietu
   wykonuje się przed blokadą; pod blokadą (jedno polecenie `flock … sh -c '…'`) tylko rebase, ponowne testy
   modułów zmienionych przez pakiet, gdy `main` przesunął się od pełnego przebiegu, scalenie, eksport i wysyłka.
   Blokady nie trzyma się na czas pracy nad krokiem.
5. Drzewo robocze usuwa się po scaleniu gałęzi (`git worktree remove`).
6. Istniejące gałęzie niescalone repozytoriów wewnętrznych ocenia pakiet, który ma ich katalogi (rozdz. 4 i kroki
   pakietów): przeniesienie aktualnych łatek (`git cherry main <gałąź>`) na gałąź `pw/…` albo zamknięcie z wpisem
   w stanie. Gałęzi nie usuwa się przed wpisem w stanie.
7. Migracje Nexusa (`$MONO/nexus/backend/nexus/migracje/wersje`): kilka pakietów może dodać rewizję (P1, P3, P7).
   Przed scaleniem rebase i poprawa `down_revision` tak, by była jedna głowa; sprawdzenie:
   `pytest nexus/backend/tests/test_migracje.py` zielony.
8. Gałąź robocza konfiguracji serwera (tylko P2): `$CFGREPO` ma `.git` własności `root`, więc drzewo robocze zakłada się
   `sudo git -C $CFGREPO worktree add $WT/danaco-config/pw-p2-jedno-zrodlo -b pw/p2-jedno-zrodlo`, a commit wykonuje
   się `sudo git -C <drzewo> -c user.name=… -c user.email=… commit` po teście
   `danaco-server-config/tests/danaco-config-tests`. Bez scalania do `main` i bez wdrożenia.
9. Stos deweloperski Nexus Mail (`nexus-mail-postgres` 127.0.0.1:15432, `nexus-mail-valkey` 127.0.0.1:16379) jest
   wspólny dla P4 i P5: testy integracyjne i `aplikacja/tests/e2e` uruchamia się pod blokadą
   `flock $WT/.nexus-mail-dev.lock <polecenie>`.

### 3.4 Jakość

1. Kod: reguły `engineering-discipline` (komentarz do 350 znaków, bez kodu zakomentowanego i wydruków
   diagnostycznych, zakres zadania). Ostrzeżenia walidatora nazewnictwa o istniejących polskich identyfikatorach nie
   blokują; nowych nazw nie tłumaczy się przy okazji.
2. Dokumenty: standard `editorial-language-standard` (ścieżki bezwzględne w nowych dokumentach, kryteria odbioru).
3. Testy: `pytest -n 4` (najwyżej 4 procesy), `vitest`/`pnpm test` bez zwiększania równoległości ponad 4.
4. Narzędzia powłoki Danaco: przed pierwszym użyciem programu karta przez `ProgramsDescribe` z `include_skill=true`.
5. Nowe drzewo robocze nie ma zależności: przed testami `uv sync --extra test` (Python) albo
   `pnpm install --frozen-lockfile` / `npm ci` (Node). Kryteria odbioru wykonuje się w drzewie roboczym przed
   scaleniem; ścieżki w kryteriach są względne wobec katalogu głównego repozytorium (drzewa roboczego).
6. Polecenia dłuższe niż 3 s uruchamia się w tle (`background=true`) i odczytuje przez `Jobs`.

### 3.5 Plik stanu pakietu

`$MONO/dokumentacja/plan-wykonawczy/stan/P<n>.md`, aktualizowany przy każdym scaleniu: wykonane kroki (z rewizjami),
kroki pozostałe, zmiany na stagingu, decyzje potrzebne od Danaco Official, prośby do innych pakietów, problemy.
Agent nie czeka na decyzję: zapisuje ją i przechodzi do następnego kroku. Nagłówek pliku: pakiet, status
(`nierozpoczęty` → `w toku` → `zakończony` albo `zatrzymany` z przyczyną), data ostatniej zmiany. Plik stanu
zatwierdza się w `$MONO` na `main` pod blokadą integracji razem ze scaleniem kroku (zmiana tylko własnego pliku
`stan/P<n>.md` jest dozwolona bezpośrednio na `main`, bez gałęzi). Inne pakiety czytają cudze pliki stanu, nie
zmieniają ich.

Przykład zatwierdzenia samego pliku stanu:
`flock $WT/.integracja.lock sh -c 'cd $MONO && git add dokumentacja/plan-wykonawczy/stan/P<n>.md && git -c
user.name="Danaco Agent" -c user.email="support@danaco-group.pl" commit -m "docs(plan-wykonawczy): stan P<n> …"'`
(z wymaganą stopką).

---

## 4. Podział na pakiety i własność plików

| Pakiet | Repozytoria i katalogi (własność wyłączna) | Wyjątki (wspólne pliki, małe zmiany z rebase) |
|---|---|---|
| P1 | `$WEW/nexus-home` (całość, z gałęziami `program-kont`, `bezpieczenstwo-logowanie`, `bezpieczenstwo-sesje`); `$MONO/umowy/konta`; `$MONO/nexus/backend/nexus/home/{logowanie,sesje,konta}.py`; testy Nexusa `nexus/backend/tests/{home_atrapa,test_konto,test_izolacja_kont,test_asystent_plan}.py`; nowe szablony `platforma/jednostki/szablony/danaco-nexus-accounts*.szablon`; nowy plik `$MONO/wydania/nexus-accounts.conf` | blok tras programu kont w `platforma/caddy/danaco-nexus-home.caddy`; nowy ADR w `$WEW/nexus-one/docs/adr/` (uzupełnienie 0051); inne testy `nexus/backend/tests` i testy kontraktu w Nexus Mail (`serwer/apps/control-plane/src/home.test.ts`, `administracja/apps/admin-api/src/upstream.test.ts`) i Nexus One (`sync/apps/api/test/support/home.ts`) tylko gdy czytają usunięte oświadczenia; nowa rewizja migracji Nexusa (rozdz. 3.3 p. 7) |
| P2 | `$MONO/platforma` (poza nowymi szablonami P1 i P6 oraz szablonami etapu 4 P3), `$MONO/wydania` (poza `nexus-accounts.conf`), `$MONO/tools`, `$MONO/ruff.toml`, gałęzie repozytorium głównego (`realizacja-caddy`, `sekrety-poza-projektem`, zdalne scalone), gałąź robocza `pw/p2-jedno-zrodlo` w `$CFGREPO` (w tym `$CFG/systemd/nexus/enabled.tsv`) | — |
| P3 | `$MONO/nexus` (poza plikami P1 i katalogiem `nexus/deploy/poczta` P4); `$MONO/umowy/{asystent,nexus-one,rodzina-firma}`; szablony `danaco-nexus-{mowa,indexer,worker-2,api-replika}.service.szablon`; gałąź `refactor/nexus-browser-english-names`; jednostki przejściowe `run-p…` stagingu | blok `reverse_proxy` API Nexusa (replika API): fragment z argumentami w `platforma/caddy/00-nexus-wspolne.caddy` i jego wywołanie w `platforma/caddy/danaco-nexus-aplikacja.caddy` (nazwy plików mogą zmienić się w P2 krok 2) |
| P4 | `$WEW/nexus-mail`: `serwer/`, `infrastruktura/`, `administracja/`, `asystent/`, `dokumentacja/`, `DECYZJE.md`, `CLAUDE.md`, `README.md`, `env.sh`; gałęzie `realizacja-10-mail-serwer`, `bezpieczenstwo-serwer` (części poza `aplikacja/`); `$MONO/umowy/skrzynki`; `$MONO/nexus/deploy/poczta` (plan serwera poczty hosta) | — |
| P5 | `$WEW/nexus-mail/aplikacja/` (z `aplikacja/dokumentacja`); gałęzie `bezpieczenstwo-klienci`, `poczta/aplikacje-adres`, części `bezpieczenstwo-serwer` w `aplikacja/` | — |
| P6 | `$WEW/nexus-one/przegladarka/{CHROMIUM_VERSION,CHROMIUM_REVISION,BUILD.gn,patches,scripts,build,overrides}`; `$PROJ/build`; `$WEW/nexus-one/docs/wydania/chromium-*`; `$WEW/nexus-one/docs/android-plan.md`; nowe szablony `platforma/jednostki/szablony/danaco-nexus-one-chromium-check.{service,timer}.szablon`; części gałęzi `bezpieczenstwo` w `przegladarka/scripts` | wiersz Chromium w `$WEW/nexus-one/docs/validation/gates.md` |
| P7 | `$WEW/nexus-one`: `sync/`, `infrastruktura/`, `przegladarka/{browser,webui,app,windows-msi,services,docs,README.md,CHANGELOG.md,CODEOWNERS}`, `docs/` (poza plikami P6), `dist/`, `system-projektowy/`, `tools/`, `README.md`, `BLOCKERS.md`, `DECISIONS.md`, `CLAUDE.md`; gałęzie `bezpieczenstwo` (poza `przegladarka/scripts`), `caddy-niezawodnosc`, `jednostki/prefiks-danaco`, `archiwum/*`; `$MONO/umowy/sync`; `$PROJ/releases/nexus-one/README.md` | pliki funkcji P7 w `przegladarka/overrides` (rebase na zmianach P6); `$MONO/nexus/backend/nexus/{rodziny_organizacje,nexus_one}/` i `umowy/{nexus-one,rodzina-firma}` dla kontroli czasu dziecka i zasad profilu; nowa rewizja migracji Nexusa (rozdz. 3.3 p. 7) |
| P8 | `$MONO/testy-e2e`, `$MONO/dokumentacja` (poza `plan-wykonawczy/stan/P1–P7`), `$MONO/README.md`, `$MONO/umowy/README.md`, `$PROJ/README.md`, `$PROJ/docs`, `$PROJ/environments/README.md` i `$PROJ/environments/*/*/README.md`, `$PROJ/releases/README.md` i `$PROJ/releases/{nexus,nexus-home,nexus-mail}/README.md`, `$PROJ/repositories/README.md` | — |

Plik stanu `stan/P<n>.md` należy do pakietu `P<n>`. Pliki w `$PROJ` poza repozytoriami nie są wersjonowane: zmianę
zapisuje się w stanie pakietu (plik, zakres zmiany). Katalogi `$MONO/nexus-home`, `$MONO/nexus-mail`,
`$MONO/nexus-one` zmienia wyłącznie `sync-wewnetrzne eksportuj` (rozdz. 3.3).

---

## 5. P1 — Program kont Nexus Home

**Cel.** Konta, logowanie, sesje, drugi składnik, OIDC, SSO i SAML działają jako osobny program na koncie
`danaco-nexus-auth`, z własną bazą i sekretami; Nexus Home zostaje programem planów, płatności i strony.

**Stan wejściowy.**
- Gałąź `program-kont` w `$WEW/nexus-home`, drzewo `$WT/nexus-home/program-kont`, środowisko `backend/.venv`
  gotowe (`uv sync --extra test`). Niezatwierdzone zmiany: `nexus_home/oidc/roszczenia.py` (oświadczenia tylko
  tożsamości), `nexus_home/dostep.py` (przeniesione `PLANY_UPRAWNIAJACE`, `UslugaNexus`, `usluga_z_limitow`,
  `aplikacje_z_dostepem`), `nexus_home/api/oidc.py` (`claims_supported` bez pól `nexus_*`). Testy do poprawy:
  `tests/test_oidc.py` (wiersze 301, 544–585, 667–689), `tests/test_dostep.py` (249–281),
  `tests/test_klienci_poczty.py` (ok. 299), `tests/test_przeniesienie_kont.py` (313–315). Stan wyjściowy testów
  na `main`: 789 zielonych, 26 pominiętych; w drzewie `program-kont` z niezatwierdzonymi zmianami: 773 zielone,
  16 nieudanych (12 w `test_oidc.py`, 2 w `test_dostep.py`, po 1 w `test_klienci_poczty.py` i
  `test_przeniesienie_kont.py`), 26 pominiętych. Gałąź `program-kont` jest na `main` (`fafe4171`, 0 commitów
  różnicy); można ją przemianować na `pw/p1-...`.
- Gałęzie niescalone `bezpieczenstwo-logowanie` i `bezpieczenstwo-sesje` (po 1 łatce, 64 commity za `main`;
  `backend/nexus_home`, `backend/tests`, `dokumentacja/adr`, `dokumentacja/drugi-skladnik.md`, `e2e/`).
- Wydanie Nexus Home na produkcji i stagingu: `nr-18` (`7fc18c98`, 22.10). Porty 8920 (produkcja) i 8921 (staging)
  zajęte przez Home; 8922 i 8923 wolne i nieużywane w `$CFG` ani w `$MONO`. Konto `danaco-nexus-auth` (UID i GID
  1070) istnieje. Sekrety Home: `$SEK/nexus-home/<etap>/secrets/`.
- Graf zależności modułów: `konta`, `oidc`, `models`, `administracja_kont`, `konta_startowe`, `eksport_danych`
  importują `platnosci`; `platnosci` importuje `administracja_kont`; `poczta` importuje `konta`.
- Schemat bazy powstaje w `db.Database.create_schema` (`create_all` + `ALTER TABLE` z funkcji
  `nexus_home.models.extra_columns()`/`extra_indexes()`), bez migracji; `nexus-home-cli schemat` (bez opcji) tworzy
  brakujące tabele i kolumny. Testy PostgreSQL czytają adres z `NEXUS_HOME_TEST_POSTGRES_URL`. Wzór migracji:
  `$MONO/nexus/backend/nexus/migracje` (Alembic, `env.py`, `schemat --migruj`, `schemat --stan`,
  `Database.wymagaj_aktualnego_schematu` w `nexus/db.py`).
- Wzór konta usługi: `danaco-nexus-ziko-auth-staging.service` (osobne konto, kod, plik środowiska). Wzorca
  `danaco-lex-accounts` na serwerze nie ma.

**Kroki (w tej kolejności).**
0. Gałęzie `bezpieczenstwo-logowanie` i `bezpieczenstwo-sesje`: ocena łatek (`git cherry main <gałąź>`),
   przeniesienie aktualnych na `pw/p1-bezpieczenstwo` albo zamknięcie, wpis w stanie.
1. Token tylko tożsamości (D3): dokończyć zmiany Home i testy; w Nexusie `home/logowanie.py` (`dokoncz`) i
   `home/sesje.py` (`_zapamietaj_roszczenia`) pobierają decyzję z `klient.dostep_konta` zamiast oświadczeń planu;
   odmowa logowania przy `dostep=false`; `home/konta.py` bez odczytu `nexus_plan`/`nexus_grupa` (wiersze 42 i 80;
   pola `nexus_uslugi`/`nexus_krotnosc_agenta` odpowiedzi `/api/dostep` zostają), mock Home
   `tests/home_atrapa.py` bez oświadczeń planu w tokenie. Umowa
   `$MONO/umowy/konta/openapi.yaml` i jej testy bez oświadczeń planu. Sprawdzić `nexus-mail` (`control-plane/src/home.test.ts`,
   `admin-api/src/upstream.test.ts`) i `nexus-one/sync` (`test/support/home.ts`) — zmiana tylko, gdy kod czyta usunięte pole.
   Dokumenty: `nexus-home/dokumentacja/oidc.md`, `integracja-aplikacji.md`. Scalenie.
2. Wersjonowane migracje (Alembic) dla Nexus Home zamiast `create_schema`; rewizja początkowa odwzorowuje obecny
   schemat; polecenia `nexus-home-cli schemat --migruj|--stan`; start procesu wymaga aktualnego schematu; hak
   wydania wywołuje migrację. Scalenie.
3. Rozcięcie zależności: plan i usługi przestają być potrzebne modułom kont; `platnosci` nie importuje modułów
   kont, tylko woła interfejs (identyfikator konta, zdarzenia konta). Test granicy importów: pakiet kont nie
   importuje `platnosci`, `lejek`, `plany_reczne`, `przeniesienie_planow`, `zachowanie_danych`, `rodzina_firma`.
4. Pakiet `nexus_accounts` (w `backend/`, osobny punkt wejścia ASGI i CLI): moduły kont, sesji, drugiego
   składnika, OIDC, SSO, SAML, zgód, dziennika bezpieczeństwa, limitów prób, captcha, eksportu danych konta,
   zdarzeń konta dla aplikacji (Nexus Mail — skrzynki, Sync — usuwanie, zdarzenia aplikacji), poczty systemowej
   kont. Własna baza `nexus_accounts` z własną rewizją początkową Alembic; Home — baza `nexus_home` bez tabel kont.
   Wewnętrzne API między programami (klucz usługi, HMAC albo token usługi; plik sekretu): Home pyta o konto
   i adres, program kont pyta Home o nic poza zdarzeniem „konto usunięte” do płatności. Strona
   (`strona/`) — logowanie i panel konta wołają program kont przez te same ścieżki publiczne.
5. Uruchamianie: szablony `danaco-nexus-accounts.service.szablon` i `danaco-nexus-accounts-staging.service.szablon`
   (`User=danaco-nexus-auth`, porty 8922 i 8923, hartowanie jak Home, `ReadWritePaths` tylko danych kont),
   element `nexus-accounts` w wydaniach (plik `$MONO/wydania/nexus-accounts.conf` wzorem `nexus-home.conf`, haki
   w `$WEW/nexus-home/deploy/wydania/`; katalogi `releases/nexus-accounts` i `environments/<etap>/nexus-accounts`
   powstają przy pierwszym wydaniu — rozdz. 14, w tym planie się ich nie zakłada), układ
   sekretów `$SEK/nexus-accounts/<etap>/` opisany w dokumencie wdrożenia (pliki: klucze OIDC, `mfa-klucz`,
   `turnstile-sekret`, sekrety zdarzeń, `system-mail.json`, klucz wewnętrznego API); skrypt przeniesienia danych
   z `nexus_home` do `nexus_accounts`; trasy Caddy dla programu kont przygotowane jako zmiana w
   `platforma/caddy/danaco-nexus-home.caddy` (uzgodnienie z P2 przez rebase). Bez instalacji na serwerze, bez sekretów
   (pliki sekretów zakłada się przy wdrożeniu, rozdz. 14).
6. Uzupełnienia OIDC dla Nexus Mail: `backchannel_logout_uri` klientów `nexus-mail-*` i oświadczenie `sid`
   (rejestr blokad Nexus Mail).
7. Dokumenty: ADR Nexus Home o programie kont, uzupełnienie ADR-0051 Nexus One (nowy ADR), `umowy/konta`,
   `deploy/README.md`, dokument wdrożenia programu kont (kroki staging → produkcja, kryteria odbioru).

**Priorytet przy braku czasu.** Kroki 0–3 i 6 zamykają D3 i odblokowują P4, P7 i P8 — wykonuje się je w całości.
Krok 4 (największy) dzieli się na porcje scalane osobno: (a) pakiet `nexus_accounts` z modułami kont i sesji oraz
punktem wejścia, (b) OIDC, SSO, SAML, (c) drugi składnik, zgody, dziennik, limity, captcha, (d) eksport, zdarzenia,
poczta systemowa, (e) osobna baza i przeniesienie danych. Kroki 5 i 7 po porcji (e); porcje niewykonane — w stanie.

**Kryteria odbioru.**

| Warunek | Sprawdzenie |
|---|---|
| `id_token` i `userinfo` bez pól `nexus_*` | test OIDC w `nexus_accounts` |
| Nexus loguje i odczytuje plan z `/api/dostep` | testy `nexus/backend/tests` modułów `home` |
| Obie bazy migrowane Alembic; pusta baza i baza obecna dochodzą do tej samej rewizji | test migracji na SQLite; na PostgreSQL z `NEXUS_HOME_TEST_POSTGRES_URL` (klaster testowy, nigdy baza etapu; brak klastra — wpis w stanie) |
| Pakiet kont nie importuje modułów płatności | test granicy importów |
| Wszystkie testy `nexus-home` i `umowy/konta` zielone | w drzewie roboczym pakietu (`$WEW/nexus-home/backend` nie ma `.venv`): `cd backend && uv sync --extra test && .venv/bin/python -m pytest -n 4` kod 0 (stan na `main` + zmiany pakietu); `pytest -n 4 $MONO/umowy/konta/testy` kod 0 |
| Testy Nexusa modułów `home` zielone | `pytest -n 4 nexus/backend/tests/test_konto.py nexus/backend/tests/test_izolacja_kont.py nexus/backend/tests/test_asystent_plan.py nexus/backend/tests/test_wylogowanie_zaplecza.py` kod 0 |
| Szablony renderują się i przechodzą `systemd-analyze verify` | `platforma/jednostki/renderuj.py --wartosci platforma/kontrole/wartosci-ns341156.env --do $TMPDIR/j` kod 0, potem `systemd-analyze verify $TMPDIR/j/danaco-nexus-accounts*.service` — kod 0 albo wyłącznie komunikat `is not executable` dla ścieżki `environments/<etap>/nexus-accounts/current/…` (powstaje przy pierwszym wydaniu) |
| `id_token` bez pól planu w całym repozytorium | `rg -n 'nexus_(plan\|grupa\|apps)' $WEW/nexus-home/backend/nexus_home/oidc` pusty |

---

## 6. P2 — Platforma: konfiguracja, gałęzie, wydania

**Cel.** Jedno źródło konfiguracji usług Nexus (D7) i uporządkowane repozytorium główne.

**Stan wejściowy.**
- Caddy: `/etc/caddy/Caddyfile` importuje `$CFG/services/caddy/nexus/sites/*.caddy`. Pliki o tej samej nazwie różnią
  się od `$MONO/platforma/caddy`: `danaco-nexus-home.caddy` 21 wierszy (m.in. `import danaco-metrics` i ścieżki
  dokumentów witryny tylko na serwerze), `mail.caddy` 14 (fragment `danaco-mail-naglowki` na serwerze, w repozytorium
  `danaco-poczta-naglowki`; serwer przekierowuje `www` na `https://nexus.mail.pl`), `danaco-nexus-cloud.caddy` 2
  (nazwa dziennika). Pozostałe pliki mają na serwerze nazwy angielskie: `00-nexus-common` (repozytorium
  `00-nexus-wspolne`, 37 wierszy różnicy), `danaco-nexus-app` (`danaco-nexus-aplikacja`, 8), `danaco-nexus-products`
  (`danaco-nexus-produkty`, 22), `danaco-nexus-website` (`danaco-nexus-witryna`, 19). `danaco-nexus-ziko.caddy` i
  `danaco-too.caddy` należą do innych projektów (poza planem).
- Jednostki: 30 plików w `$CFG/systemd/nexus/danaco-nexus/` ma nagłówek „Wygenerowano z szablonu … (renderuj.py)”,
  ale `platforma/jednostki/renderuj.py --wartosci platforma/kontrole/wartosci-ns341156.env --do
  $CFG/systemd/nexus/danaco-nexus --sprawdz` daje kod 1: 28 plików RÓŻNICA (m.in. `OnFailure=danaco-notify@` na
  serwerze wobec `danaco-powiadom@` w szablonach, opisy etapów w nowym i dawnym nazewnictwie, `ALERTS.md` wobec
  `ALARMY.md`), 9 BRAK (szablony bez pliku w `$CFG`: etap 4 P3 oraz `kontrola`, `raport-marzy`, `powiadom@` —
  zainstalowane pod nazwami `danaco-nexus-monitor`, `danaco-nexus-margin-report`, `danaco-notify@`). Tryb
  porównania już istnieje (`--sprawdz`, kod 1 przy różnicy). `systemd-analyze verify` na wyrenderowanych jednostkach
  kończy się kodem 1: `/usr/local/sbin/danaco-powiadom` nie istnieje. Bez nagłówka renderowania (16 plików w `$CFG`):
  `danaco-nexus-mail@`, `danaco-nexus-one@`, `danaco-nexus-one-threats@` (`.service`, `.timer`),
  `danaco-nexus-seo-aggregates` (`.service`, `.timer`), `danaco-nexus-agent-cli-{production,staging}` i
  `danaco-nexus-occ-{production,staging}` (`.socket`, `@.service`), `danaco-nexus-code-cli` (szablon jest, plik ma
  nagłówek ręczny). Pliki nadpisań (overlay) `*.service.d` są w `$CFG/systemd/` i `$CFG/systemd/nexus/danaco-nexus/`. Jednostki
  `danaco-mail-*` (cert, logs-cleanup, server) obsługują serwer poczty hosta i nie należą do Nexus 1.0. Stan
  włączenia: `$CFG/systemd/nexus/enabled.tsv` (brak wiersza `danaco-nexus-mail@staging`).
- Repozytorium `$CFGREPO` (`/danaco-nexus/danaco-config`, `main` `7f8cecfe5`): `.git` należy do `root`, zapis przez
  `sudo` (rozdz. 3.3 p. 8). Kopie jednostek w repozytoriach komponentów:
  `$WEW/nexus-mail/infrastruktura/deploy/stos/danaco-nexus-mail@.service`,
  `$WEW/nexus-one/infrastruktura/deploy/stos/danaco-nexus-one{,-threats}@.*`.
- Gałąź `realizacja-caddy`: 88 commitów poza `main` (27 scaleń, 61 łatek według `git cherry`), 797 commitów za
  `main`, 129 plików; zawiera m.in. `wydania/wydanie-nexus-1.0.sh`, rozdz. 10 `wydania/README.md` „Lista kroków
  wydania Nexus 1.0 (sesja z prawami roota)” (na `main` README nie ma numeracji rozdziałów ani tej listy), szablony `danaco-nexus-mail@`, `nexus-one@`, `danaco-poczta-cert`
  (`.path`, `.service`, `.timer`), `danaco-sondy`, `danaco-sondy-certyfikaty`, warianty Caddy produkcji,
  `platforma/domeny/kontrola-egzekwowania.sh`, `platforma/jednostki/instaluj.sh` (żadnego z trzech skryptów nie ma na
  `main`). Gałęzie `sekrety-poza-projektem` (2 łatki, 834 za `main`), `refactor/nexus-browser-english-names`
  (przekazana do P3); zdalne scalone (0 przed `main`): `nexus-home-testy`, `p11-monorepo`,
  `chore/server-name-and-designations`.
- Testy wyjściowe: `pytest platforma/testy tools/sync-wewnetrzne/testy` — 55 zielonych, 3 pominięte;
  `sync-wewnetrzne sprawdz` — trzy komponenty zgodne.

**Kroki (w tej kolejności; zakres jest duży — kolejność od najważniejszego).**
1. `realizacja-caddy`: przegląd łatka po łatce (`git cherry main realizacja-caddy`), przeniesienie aktualnych na
   gałąź `pw/p2-realizacja-caddy` od `main`, odrzucenie nieaktualnych (lista w pliku stanu); scalenie małymi
   porcjami (najpierw `wydania`, potem szablony, potem Caddy); gałąź zamknięta. To samo dla
   `sekrety-poza-projektem`. Usunięcie scalonych gałęzi zdalnych (`sudo danaco-git-push $MONO origin --delete …`
   jest odrzucane przez program — usunięcie gałęzi zdalnych zapisuje się w stanie jako decyzja Danaco Official).
2. Ruch wychodzący (wcześnie, bo czeka na niego P3 krok 7): audyt konfiguracji usług Nexus 1.0 (zmienne proxy
   w szablonach i plikach środowiska etapów, adresy modeli, reguły z `$CFG/network/nexus/nftables.d/`), czy cały
   ruch wychodzący i połączenia z modelem idą przez `danaco-api-gateway`; wynik i różnice w pliku stanu (sekcja
   „Audyt ruchu wychodzącego”), poprawki tylko w plikach Nexus należących do P2.
3. Jedno źródło: przeniesienie do `platforma/caddy` i `platforma/jednostki/szablony` wszystkiego, co działa na
   serwerze i dotyczy Nexus 1.0 (różnice z `$CFG` jako zmiany szablonów, w tym pliki nadpisań `*.service.d` i jednostki
   bez nagłówka renderowania należące do Nexus 1.0 — przynależność każdej z 16 ustalona w stanie; `danaco-mail-*`
   poza planem), ujednolicenie nazw szablonów i plików Caddy z nazwami zainstalowanymi,
   wiersz `multi-user.target.wants/danaco-nexus-mail@staging.service` w `enabled.tsv` (prośba P4). Wynik
   renderowania i pliki Caddy zapisane na gałęzi roboczej `pw/p2-jedno-zrodlo` w `$CFGREPO` (rozdz. 3.3 p. 8; bez
   scalania do `main`, bez wdrożenia, bez przeładowania Caddy); porównanie z plikami działającymi = brak różnic
   poza zamierzonymi (lista w stanie).
4. `caddy validate` i `caddy adapt` na konfiguracji z gałęzi roboczej w katalogu tymczasowym; `systemd-analyze
   verify` na wyrenderowanych jednostkach.
5. Rozdział 10 `wydania/README.md` i `wydanie-nexus-1.0.sh` (po kroku 1) zgodne z elementami: nexus, nexus-home,
   nexus-accounts (P1), nexus-mail, nexus-one.
6. Porządki: `ZIMNY-START.md` (nazwy timerów), `platforma/caddy/README.md` (źródło).

**Kryteria odbioru.**
`platforma/jednostki/renderuj.py --wartosci platforma/kontrole/wartosci-ns341156.env --do
<drzewo gałęzi roboczej>/danaco-server-config/systemd/nexus/danaco-nexus --sprawdz` kod 0;
`diff -r` plików Caddy Nexus 1.0 między `platforma/caddy` a `<drzewo gałęzi roboczej>/danaco-server-config/services/caddy/nexus/sites`
bez różnic; `caddy validate --config <plik główny w katalogu tymczasowym>` kod 0; `systemd-analyze verify` na
wyrenderowanych jednostkach kod 0; `pytest -n 4 platforma/testy tools/sync-wewnetrzne/testy` kod 0;
`danaco-server-config/tests/danaco-config-tests` na gałęzi roboczej kod 0; `git branch -a --no-merged main` w `$MONO`
— każda pozycja ma wpis w stanie.

---

## 7. P3 — Nexus: etapy 4 i 6, dowody, dokumentacja

**Cel.** Nexus gotowy do wydania 1.0: etapy 4 i 6 zamknięte dowodami albo gotowe do pomiaru po wdrożeniu,
dokumenty planu zgodne ze stanem.

**Stan wejściowy.** Produkcja i staging: wydanie `nr-27` (`72a7f9f4c`, 11.11). Kod etapów 1–7 w repozytorium.
Szablony etapu 4 istnieją (`danaco-nexus-{mowa,indexer,worker-2,api-replika}.service.szablon`), jednostki nie są
zainstalowane; API Nexusa w Caddy idzie przez fragment z argumentami w `platforma/caddy/00-nexus-wspolne.caddy`.
`nexus/dokumentacja/architektura/ROADMAPA.md` ma tabelę „Stan realizacji (11.10.2026)” (nieaktualną).
`CHANGELOG.md` ma sekcję „[Nieopublikowane]” (ok. 400 wierszy) i wpisy z 28–29.09; katalogi wydań w `releases/nexus`:
`nr-14…18` i `nr-22…27` (nr-19–21 nie istnieją). 4 jednostki przejściowe `run-p…` (`nexus.cli doctor` na stagingu,
konto `danaco-nexus`, ostatnia 13.11) w stanie failed z kodem 1; ich dziennik jest już pusty (`journalctl -u` bez
wpisów). `nexus/dokumentacja/eksploatacja/IZOLACJA-NARZEDZI.md` wymaga potwierdzenia na stagingu. Migracja Nexusa
`0010_rodziny_godziny_dostepu` istnieje.

**Kroki (w tej kolejności).**
1. Gałąź `refactor/nexus-browser-english-names` (1 łatka, 43 za `main`): ocena, scalenie albo zamknięcie.
2. Przyczyna niepowodzeń `nexus.cli doctor` na stagingu: ponowne uruchomienie tym samym poleceniem
   (`sudo systemd-run --unit=pw-p3-doctor --uid=danaco-nexus -E HOME=… …/staging/nexus/current/.venv/bin/python -m
   nexus.cli doctor`, odczyt `journalctl -u pw-p3-doctor`), poprawka w kodzie albo opis poprawki konfiguracji
   stagingu w stanie; potem `sudo systemctl reset-failed 'run-p*'` (zmiana na stagingu dozwolona, wpis w stanie).
3. Dowody etapów 1–3 na stagingu: 1.2 (`schemat --stan`, migracja pustej bazy testowej), 2.1–2.3 (restart
   `danaco-nexus-worker-staging` w trakcie zadania testowego — zmiana na stagingu dozwolona), 3.1–3.5 (dzienniki,
   metryki, alarm). Wyniki do `ROADMAPA.md`.
4. Etap 6: testy automatyczne kryteriów 6.1–6.7 (testy integracyjne w repozytorium) oraz przebieg na stagingu;
   potwierdzenie izolacji narzędzi według `IZOLACJA-NARZEDZI.md`.
5. Etap 4: szablony etapu 4 sprawdzone i poprawione; blok Caddy dla repliki API bez powinowactwa (wyjątek z rozdz. 4,
   po scaleniu P2 krok 3 albo z rebase na jego nazwy plików); testy automatyczne 4.1–4.5 możliwe bez drugiej repliki;
   pomiar na stagingu wyłącznie procesem przejściowym `systemd-run` z parametrami szablonu (rozdz. 3.1 p. 7),
   opisany w stanie.
6. Dokumenty: `ROADMAPA.md` (stan z datą, etap 7 i S3 z etapu 5 poza 1.0 — D8), `BACKLOG.md`,
   `ARCHITEKTURA-DOCELOWA.md` (ta sama zmiana zakresu), `CHANGELOG.md` uporządkowany według istniejących wydań
   (`nr-14…18`, `nr-22…27`), ścieżki bez przedrostka `repozytorium/` (dziś: 1 w `ROADMAPA.md`, 13 w `BACKLOG.md`,
   4 w `ARCHITEKTURA-DOCELOWA.md`).
7. Ruch wychodzący Nexusa przez `danaco-api-gateway` — poprawki w kodzie Nexusa wskazane przez audyt P2
   (`stan/P2.md`, sekcja „Audyt ruchu wychodzącego”).

**Kryteria odbioru.** W drzewie roboczym repozytorium głównego: `ruff check nexus` kod 0; `cd nexus/backend && .venv/bin/python -m pytest -n 4` kod 0;
`npm --prefix nexus/frontend run typecheck` i `npm --prefix nexus/frontend test` kod 0 (projekt ma
`package-lock.json`); `systemctl --failed --plain | grep -c run-p` = 0; `rg -c 'repozytorium/'
nexus/dokumentacja/architektura` bez trafień; tabela stanu w `ROADMAPA.md` ma dla każdego kryterium etapów 1–4 i 6
dowód albo wpis „pomiar po wdrożeniu” z poleceniem pomiaru.

---

## 8. P4 — Nexus Mail: serwer, płaszczyzna sterowania, przygotowanie produkcji

**Cel.** Wszystko, co uruchomienie produkcji poczty wymaga po stronie kodu i konfiguracji, jest gotowe i
sprawdzone na stagingu.

**Stan wejściowy.** Staging `nr-10` (`de37a64b2`, 6.11), jednostka `danaco-nexus-mail@staging` aktywna (`is-enabled`:
`disabled`; brak wiersza w `$CFG/systemd/nexus/enabled.tsv`), kontenery `nexus-mail-staging-*` zdrowe. Brak
`environments/production/nexus-mail`. Plan uruchomienia: 12 kroków w `infrastruktura/deploy/stos/README.md`
rozdz. 5. `infrastruktura/deploy/stos/zaloz-etap.sh production|staging [--sprawdz]` ma już tryb sprawdzenia.
Rejestr `dokumentacja/blokady.md` (26 wierszy tabeli) częściowo nieaktualny (`clamav-milter` zainstalowany:
`/usr/sbin/clamav-milter`; `plan.py` obsługuje `nullable`; wywołania Home są w kodzie). Generator planu serwera
poczty hosta leży w `$MONO/nexus/deploy/poczta/` (`plan.py`, `konfiguracja.ndjson`, `zastosuj.sh`; ADR-0036).
Kryterium `rg -n "TODO|FIXME"` jest w `dokumentacja/zlecenie.md` rozdz. 12 „Definicja Ukończenia” (wiersz 274).
DMARC `p=none`, brak CAA i DNSSEC (decyzja `sectigo.com` czeka). Kontenery stosu deweloperskiego
`nexus-mail-postgres` (127.0.0.1:15432) i `nexus-mail-valkey` (127.0.0.1:16379) z `infrastruktura/compose/compose.dev.yaml`
obsługują `test:integration` i `aplikacja/tests/e2e`. Gałęzie niescalone: `realizacja-10-mail-serwer` (6 łatek;
`administracja/apps`, `asystent/apps`, `serwer/apps`, `serwer/packages`), `bezpieczenstwo-serwer` (7 łatek; także
`aplikacja/` — część P5). Kontrola lokalna wydania (`infrastruktura/deploy/wydania/aplikacja.sh`,
`zbuduj_aplikacji`) wykonuje dla `aplikacja`, `serwer`, `administracja`, `asystent`: `pnpm install
--frozen-lockfile`, `lint`, `typecheck`, `test:cov` (próg 95% linii i gałęzi), `serwer test:integration`, `make
check` w `infrastruktura`.

**Kroki (w tej kolejności).**
1. Gałęzie `realizacja-10-mail-serwer` i `bezpieczenstwo-serwer` (części poza `aplikacja/`): ocena łatek,
   przeniesienie aktualnych na `pw/p4-…` albo zamknięcie; części w `aplikacja/` — lista w stanie dla P5.
2. `blokady.md` i `DECYZJE.md` zgodne ze stanem; kryterium `TODO|FIXME` w `zlecenie.md` rozdz. 12 poprawione tak,
   by nie trafiało w `VTODO` (np. `\b(TODO|FIXME)\b`).
3. Autostart stagingu: prośba do P2 o wiersz `multi-user.target.wants/danaco-nexus-mail@staging.service` w
   `enabled.tsv` (wpis w `stan/P4.md`); `systemctl enable` ręcznie się nie wykonuje (rozdz. 3.1 p. 7).
4. Przygotowanie produkcji bez uruchamiania: `zaloz-etap.sh production --sprawdz` (wynik w stanie), pliki środowiska
   produkcji z wartościami jawnymi (`infrastruktura/deploy/stos/production.env`), lista sekretów, kroki 1–12 jako
   lista kontrolna z poleceniami; plan hosta etap pierwszy (porty 143, 995, 4190) jako plik gotowy do nałożenia w
   `$MONO/nexus/deploy/poczta/` i jego test (bez `zastosuj.sh` na serwerze hosta).
5. Uzgodnienie klientów OIDC z programem kont (P1): adres wystawcy, odbiorcy, `sid`, wylogowanie zaplecza —
   konfiguracja Nexus Mail i testy.
6. Testy: integracyjne serwera i płaszczyzny sterowania (pod blokadą `$WT/.nexus-mail-dev.lock`), pokrycie ≥ 95%.
7. ADR-0111 (`0111-plan-serwera-poczty-wobec-schematu-wydania.md`): próby na stosie stagingu (pierwsze nałożenie
   planu, DNSBL, JMAP push) — tylko Stalwart stagingu (kontener `nexus-mail-staging-stalwart-1`); serwer poczty
   hosta bez zmian.
8. Po scaleniu szablonu `danaco-nexus-mail@` w P2: kopia `infrastruktura/deploy/stos/danaco-nexus-mail@.service`
   zastąpiona odwołaniem do szablonu w `$MONO/platforma` (D7).

**Kryteria odbioru.** W drzewie roboczym `nexus-mail`: dla `s` w `serwer administracja asystent`: `pnpm -C $s lint`,
`pnpm -C $s typecheck`, `pnpm -C $s test:cov` kod 0; `flock $WT/.nexus-mail-dev.lock pnpm -C serwer
test:integration` kod 0; `make -C infrastruktura check` kod 0; `infrastruktura/deploy/stos/zaloz-etap.sh production
--sprawdz` wykonany, wynik w stanie; lista kontrolna produkcji kompletna, z poleceniami; `blokady.md` bez wierszy
nieaktualnych; `rg -n '\b(TODO|FIXME)\b' --glob '!**/test/**' --glob '!**/node_modules/**'` zgodne z definicją
ukończenia.

---

## 9. P5 — Nexus Mail: aplikacje web, komputer i telefon

**Cel.** Aplikacje Nexus Mail (webmail, Account Center, panel administratora, aplikacja na komputer Windows
i Linux, aplikacja na Androida) kompletne względem `dokumentacja/zlecenie.md` (rozdz. 6 „Fazy i kontrole”,
rozdz. 12 „Definicja Ukończenia”) i `prd.md`.

**Stan wejściowy.** `$WEW/nexus-mail/aplikacja`: `apps/web` (Next.js, 249 plików), `apps/account-center` (Next.js,
56), `apps/admin` (Next.js, 72), `apps/desktop` (Tauri 2 + Vite, 176), `apps/mobile` (Expo / React Native, 169);
pakiety `bff`, `brand`, `client-core`, `design-system`, `domain`, `i18n`, `jmap-client`, `sync`. Skrypty
`aplikacja/package.json`: `lint`, `typecheck`, `test` (vitest, projekt `unit`), `test:cov` (próg 95%),
`test:integration`, `test:e2e` (Playwright). Na stagingu działają `web`, `account-center`, `admin` wydania `nr-10`.
Scenariusze natywne: `dokumentacja/testy-e2e.md` rozdz. 5 „Klienci natywni (desktop i mobile)”. Gałęzie niescalone:
`bezpieczenstwo-klienci` (4 łatki), `poczta/aplikacje-adres` (2 łatki, 403 za `main`), części `aplikacja/` gałęzi
`bezpieczenstwo-serwer` (lista od P4). Dokumenty wymagań (`dokumentacja/*.md`) należą do P4 — P5 je czyta.

**Kroki (w tej kolejności; zakres jest duży — kolejność od najważniejszego).**
1. Gałęzie `bezpieczenstwo-klienci`, `poczta/aplikacje-adres` i części `aplikacja/` z `bezpieczenstwo-serwer`:
   ocena łatek, przeniesienie aktualnych albo zamknięcie, wpis w stanie.
2. Analiza luk: wymagania `zlecenie.md`, `prd.md`, `ux.md` wobec kodu `aplikacja/apps/*` i `aplikacja/packages/*`;
   wynik w stanie (wymaganie → plik → stan → priorytet).
3. Uzupełnienie brakujących funkcji, w kolejności: webmail i kalendarz, Account Center, panel administratora,
   komputer, Android. Każda funkcja scalana osobno z testami.
4. Testy jednostkowe i komponentów; scenariusze `testy-e2e.md` dla komputera i telefonu doprowadzone do
   uruchamialnych (emulator Androida z katalogu maszyn Danaco dozwolony do testów; bez podpisu i publikacji).
5. Dostępność (axe) i dwa języki według `ux.md`.

**Kryteria odbioru.** W drzewie roboczym `nexus-mail`: `pnpm -C aplikacja lint`, `pnpm -C aplikacja typecheck`,
`pnpm -C aplikacja test:cov` (próg 95% linii i gałęzi z `vitest.config.ts`) kod 0; `flock $WT/.nexus-mail-dev.lock
pnpm -C aplikacja test:integration` kod 0; tabela luk w stanie bez pozycji otwartych w zakresie D9 (pozycje
macOS i iOS oznaczone „1.1”).

---

## 10. P6 — Nexus One: przejście na bieżącą wersję stabilną Chromium

**Cel.** Łatki Nexus One nakładają się na bieżącą wersję stabilną Chromium; konfiguracja budowy generuje się dla
Linux x64, Windows x64 i Android arm64.

**Stan wejściowy.** Pin `przegladarka/CHROMIUM_VERSION` = 156.0.8078.25 (`CHROMIUM_REVISION`: kanał Stable,
pobrane 2026-10-12); drzewo źródeł `$PROJ/build/nexus-one/chromium/src` (62 GB, `chrome/VERSION` 156.0.8078.25,
`out/` pusty), `.gclient` ma już `target_os = ["linux", "win", "android"]`; dowiązanie `src/nexus` martwe (wskazuje
`/danaco-nexus/danaco-projects/danaco-nexus-1.0/nexus-one/kod/przegladarka`); raport konfliktów
`docs/wydania/chromium-156.0.8078.25-konflikty.md`. Skrypty w `przegladarka/scripts/`: `sync.sh`
(`NEXUS_TARGET_OS`, domyślnie `linux,win`), `apply-patches.sh` (zakłada dowiązanie `src/nexus` na drzewo, z którego
go uruchomiono, nakłada `overrides/` i `patches/series`), `export-patches.sh --check`, `update-chromium.py` z
poleceniami `check` (kod 0 aktualny, 10 nowsza w terminie, 11 po terminie, 1 brak odpowiedzi), `conflicts <wersja>`
(bez pobierania źródeł), `bump <wersja>` (zapisuje `CHROMIUM_VERSION`, `CHROMIUM_REVISION` i
`overrides/chrome/VERSION`), `build.sh <wariant>` (wykonuje `gn gen` i `autoninja` — w tym planie się go nie
uruchamia). Pliki argumentów: `przegladarka/build/args/{linux-x64,win-x64,android-arm64}.gn`. `gn`:
`src/buildtools/linux64/gn`; `depot_tools`: `/danaco-nexus/danaco-programs/code/chromium/depot_tools`. Wolne
miejsce na `/danaco-nexus`: 410 GB. Część gałęzi `bezpieczenstwo` w `przegladarka/scripts` (lista od P7).

**Kroki (w tej kolejności).**
1. Ustalenie bieżącej wersji stabilnej: `scripts/update-chromium.py check --json` (chromiumdash, kanał Stable,
   Linux/Windows/Android).
2. `scripts/update-chromium.py conflicts <wersja> --output docs/wydania/chromium-<wersja>-konflikty.md` (przed
   pobraniem źródeł); `scripts/update-chromium.py bump <wersja>`; `NEXUS_TARGET_OS=linux,win,android
   scripts/sync.sh` (pobranie źródeł i zależności Androida, bez budowy); `scripts/apply-patches.sh`; rozwiązanie
   konfliktów łatek i `overrides/`; `scripts/export-patches.sh --check`; sprawdzenie `kMigrateAccountManagerDelegate` i
   interfejsu `AccountManagerDelegate` (ryzyko z `android-plan.md`, wiersze 154–155). Scalenie po każdej grupie łatek.
3. Konfiguracja bez budowy: dla `v` w `linux-x64 win-x64 android-arm64`: `mkdir -p out/$v`,
   `printf 'import("//nexus/build/args/%s.gn")\n' $v > out/$v/args.gn`, `gn gen out/$v`,
   `gn check out/$v '//nexus/*'` (w `src`; bez `build.sh`, `ninja`, `autoninja`).
4. Timer `update-chromium.py check`: szablony `platforma/jednostki/szablony/danaco-nexus-one-chromium-check.{service,timer}.szablon`
   w `$MONO` (D7; nowe pliki P6, rozdz. 4), bez instalacji.
5. Gałąź `bezpieczenstwo` — części w `przegladarka/scripts`: ocena i przeniesienie albo zamknięcie.
6. Dokumenty: `android-plan.md`, `$PROJ/build/README.md`, `$PROJ/build/nexus-one/README.md` (ścieżki, rozmiary,
   konto `danaco-official`), raport konfliktów, wiersz Chromium w `docs/validation/gates.md` (wyjątek: tylko ten
   wiersz).
7. Na końcu, po scaleniu do `main`: `scripts/apply-patches.sh` uruchomiony z `$WEW/nexus-one/przegladarka` (nie
   z drzewa roboczego, które zostanie usunięte), żeby dowiązanie `src/nexus` wskazywało repozytorium.

**Kryteria odbioru.** `scripts/apply-patches.sh` kod 0 na nowej wersji; `scripts/export-patches.sh --check` kod 0;
`gn gen` i `gn check` kod 0 dla trzech konfiguracji; `readlink $PROJ/build/nexus-one/chromium/src/nexus` =
`$WEW/nexus-one/przegladarka`; `git -C src rev-parse HEAD` równy `commit=` z `CHROMIUM_REVISION`; `systemd-analyze verify` na
wyrenderowanym szablonie timera kod 0.

---

## 11. P7 — Nexus One: Sync, usługi, funkcje otwarte, dokumentacja

**Cel.** Usługi Nexus One i funkcje przeglądarki z zakresu 1.0 dokończone w kodzie; dokumentacja zgodna ze stanem.

**Stan wejściowy.** Produkcja i staging usług: `nr-9` (`1239ed61`, 5.11; kontenery `nexus-one-{production,staging}-*`
zdrowe); od wydania zmiana nazw plików etapów (`production.env`, `staging.env`; `stack.sh` czyta też pliki o dawnych
polskich nazwach etapów), `infrastruktura/deploy/stos/{compose.yaml,stack.sh,test_stack.py}`.
`environments/{production,staging}/nexus-one/data/update/releases.json` = `[]`. `docs/validation/gates.md` i
`BLOCKERS.md` z 2026-10-12. ADR-0051: `docs/adr/0051-accounts-only-in-nexus-home.md`. Funkcje otwarte: aktualizacje
automatyczne Windows i MSI (`przegladarka/windows-msi`), kontrola czasu dziecka (zależna od Nexusa:
`nexus/backend/nexus/rodziny_organizacje/rodziny.py`, rewizja `0010_rodziny_godziny_dostepu`), kopia profilu, zasady
profilu po stronie Nexusa (`nexus/backend/nexus/nexus_one/zasady.py`). Skrypty testów: `sync` — `test` (vitest z
pokryciem), `test:int` (integracyjne); `przegladarka/webui` — `test`, `typecheck`, `lint`. Gałęzie niescalone:
`bezpieczenstwo` (4 commity, 2 nieobecne w `main` według `git cherry`, 82 za `main`; także `przegladarka/scripts` — część P6),
`caddy-niezawodnosc` (2), `jednostki/prefiks-danaco` (194 łatki, brak wspólnego przodka z `main`),
`archiwum/infrastruktura/jednostki/{prefiks-danaco,working-directory}` (2 i 1).

**Kroki (w tej kolejności).**
1. Gałęzie niescalone: ocena (`git cherry`), przeniesienie aktualnych łatek albo zamknięcie, wpis w stanie;
   `jednostki/prefiks-danaco` i `archiwum/*` — tylko ocena i wpis (bez przenoszenia historii bez wspólnego przodka).
2. Usługi: zgodność `infrastruktura/` z nowymi nazwami plików etapów sprawdzona (`docker compose … config --quiet`
   z sekretami zastępczymi dla obu etapów — rozdz. 3.1 p. 9; `pytest infrastruktura/deploy/stos/test_stack.py`);
   testy `sync/` (jednostkowe i integracyjne z kontenerami własnej próby) zielone. Po scaleniu szablonów
   `danaco-nexus-one@`/`-threats@` w P2: kopie w `infrastruktura/deploy/stos/` zastąpione odwołaniem do szablonów (D7).
3. Uzgodnienie z D3 i programem kont: weryfikacja tokenu Sync i `/api/dostep/ja` bez oświadczeń planu; adres
   wystawcy konfigurowalny.
4. Funkcje (kolejność od najważniejszej): kontrola czasu dziecka, kopia profilu, aktualizacje Windows i MSI, ustawienia ochrony (Safe Browsing
   nieaktywne bez klucza) — dokończenie kodu i testów, które nie wymagają kompilacji Chromium; elementy wymagające
   budowy oznaczone w `gates.md` jako „wymaga budowy”. Zmiany po stronie Nexusa (`rodziny_organizacje`,
   `nexus_one`) — wyjątek z rozdz. 4, małymi porcjami z rebase na P3.
5. Dokumenty: `gates.md` (bez zakazu testów, stan na dziś), `BLOCKERS.md` (klucze Androida wygenerowane D12,
   konto Google Play u Danaco Official), `DECISIONS.md`, `CLAUDE.md`, `$PROJ/releases/nexus-one/README.md`
   (katalog nie ma dowiązania `current` — to w `environments/<etap>/nexus-one/current`; wersje `nr-3`, `nr-4`,
   `nr-8`, `nr-9`, katalogi wersji konta `root`; dziś README podaje „nr-1 … nr-4”).

**Kryteria odbioru.** W drzewie roboczym `nexus-one`: `pnpm -C sync test` i `pnpm -C sync test:int` kod 0;
`pnpm -C przegladarka/webui test` i `pnpm -C przegladarka/webui typecheck` kod 0;
`pytest infrastruktura/deploy/stos/test_stack.py` kod 0; `docker compose -f infrastruktura/deploy/stos/compose.yaml
--env-file <etap>.env --env-file <sekrety zastępcze> config --quiet` kod 0 dla obu etapów; `gates.md` i
`BLOCKERS.md` z datą 2026-11 i bez pozycji sprzecznych ze stanem; każda gałąź z `git branch --no-merged main`
ma wpis w stanie.

---

## 12. P8 — Integracja platformy, testy end-to-end, dokumentacja zbiorcza

**Cel.** Testy end-to-end platformy aktualne i uruchamialne na stagingu; dokumentacja zbiorcza zgodna z układem.

**Stan wejściowy.** `$MONO/testy-e2e`: `e2e_platformy.py`, `scenariusze_platformy.py` (6 wpisów `oczekuje=`,
wiersze 895–934; scenariusz w wierszu 607 sprawdza plan w `id_token` — sprzeczny z D3), `nexus_przegladarka.mjs`,
`platforma_przegladarka.mjs`, testy jednostkowe `testy/test_{e2e,scenariusze}_platformy.py`. Przebieg na żywym
etapie: `wydania/e2e.sh staging [--tylko scenariusze] [--oczekujace]` (pliki konta testowego czyta tylko `root` —
skrypt woła `sudo -n`; Nexus Mail pominięty do wdrożenia). `$MONO/dokumentacja` ma tylko `README.md` i
`plan-wykonawczy/`. `$PROJ/docs`: `README.md`, `project/`. `$PROJ/repositories` zawiera tylko `danaco-nexus-1.0`;
obok `$PROJ/repository.git` (repozytorium gołe, ostatni commit eksportu `nexus-home nr-18`). Konta stagingu zakłada
`nexus-home-cli konta-startowe --plik <lista>` (idempotentne; hasła tylko do plików 0600 w katalogu sekretów).
W wykazie sekretów jest `danaco-nexus-1.0/nexus-home/staging/secrets/stripe-webhook-secret`.

**Kroki (w tej kolejności).**
1. `testy-e2e/scenariusze_platformy.py`: rejestr `oczekuje=` zgodny ze stanem wydań; scenariusze bez oświadczeń
   planu w tokenie (D3, uzgodnienie z P1); konto testowe bez asystenta na stagingu (dozwolone utworzenie przez
   `nexus-home-cli konta-startowe` stagingu — zmiana na stagingu, wpis w stanie); sekret webhooka Stripe stagingu
   (do testu płatności) — decyzja Danaco Official, zapis w stanie.
2. Przebieg testów end-to-end na stagingu: `wydania/e2e.sh staging` (oraz `--oczekujace`); wyniki w stanie.
   Staging ma wydania sprzed planu (Nexus `nr-27`, Home `nr-18`) — rozbieżności z kodem `main` zapisuje się jako
   „oczekuje na wydanie”, nie jako błąd.
3. `dokumentacja/README.md`: układ katalogów (`repositories/danaco-nexus-1.0/nexus`, `worktrees/` na poziomie
   projektu, dowiązanie `current` w `environments/<etap>/<element>/`, `docs/project/`, `repository.git`), Nexus Mail
   i program kont; decyzja: Nexus zostaje w repozytorium głównym (bez repozytorium wewnętrznego) — opis w dokumencie.
4. `$PROJ/README.md`, `$PROJ/docs/README.md`, `environments/README.md`, `releases/README.md`,
   `repositories/README.md` i README elementów (rozdz. 4): zgodne ze stanem i z elementem `nexus-accounts`;
   `$MONO/README.md` i `umowy/README.md` zgodne z układem.
5. Na końcu (po scaleniach pozostałych pakietów, odczyt stanów P1–P7): zbiorczy przebieg `sync-wewnetrzne sprawdz`,
   testów `umowy/` i `testy-e2e` (bez stagingu), raport zbiorczy w `stan/P8.md`. Kroki 1–4 nie czekają na inne
   pakiety; krok 5 wykonuje się, gdy każdy `stan/P1–P7.md` ma status „zakończony” albo „zatrzymany” z opisem.

**Kryteria odbioru.** `pytest -n 4 testy-e2e/testy` kod 0; `rg -n 'nexus_plan' testy-e2e/scenariusze_platformy.py`
bez trafień w asercjach `id_token`; przebieg `wydania/e2e.sh staging` zapisany w stanie (kod i lista scenariuszy);
`tools/sync-wewnetrzne/sync-wewnetrzne sprawdz` kod 0; `pytest -n 4 umowy/<umowa>/testy` kod 0 dla każdej z sześciu
umów (zależności z `umowy/<umowa>/pyproject.toml`); każdy odnośnik względny w
`dokumentacja/README.md` i `$PROJ/docs/README.md` wskazuje istniejący plik (sprawdzenie skryptem z `rg -o
'\]\(([^)#]+)' --replace '$1'` i `test -e`).

---

## 13. Zależności między pakietami

| Zależność | Rozstrzygnięcie dla pracy równoległej |
|---|---|
| P1 krok 1 (token) → P4 krok 5, P7 krok 3, P8 krok 1 | P4, P7, P8 pracują na tej samej zasadzie D3 od początku; po scaleniu P1 krok 1 robią rebase i uruchamiają testy |
| P1 krok 5 (szablony, element wydania, trasy Caddy) ↔ P2 (`platforma`, `wydania`) | P1 dodaje tylko nowe pliki (`danaco-nexus-accounts*.szablon`, `wydania/nexus-accounts.conf`) i blok tras w `danaco-nexus-home.caddy`; P2 krok 5 uwzględnia `nexus-accounts`; po zmianie nazw plików Caddy w P2 krok 3 P1 robi rebase |
| P3 krok 7 ← P2 krok 2 (audyt ruchu wychodzącego) | P2 wykonuje audyt jako drugi krok; P3 czyta wynik ze `stan/P2.md`; gdy go jeszcze nie ma, wykonuje krok 7 na końcu |
| P3 krok 5 (blok Caddy repliki API) ← P2 krok 3 (nazwy plików Caddy) | P3 zmienia blok jako ostatnią część kroku 5; gdy P2 krok 3 nie jest scalony — na nazwach z `main` i rebase |
| P4 krok 3 (autostart stagingu poczty) → P2 krok 3 | P4 zapisuje prośbę w `stan/P4.md`; P2 dodaje wiersz `enabled.tsv` na gałęzi roboczej `$CFGREPO` |
| P4 krok 8, P7 krok 2 (kopie jednostek w repozytoriach komponentów) ← P2 krok 3 | wykonywane po scaleniu szablonów w P2; do tego czasu kopie zostają |
| P4 krok 1 → P5 krok 1; P7 krok 1 → P6 krok 5 (części gałęzi `bezpieczenstwo-serwer` i `bezpieczenstwo`) | pakiet przypisany do gałęzi zapisuje listę łatek drugiego pakietu w swoim stanie; drugi pakiet przenosi je u siebie |
| P4 ↔ P5 (`nexus-mail`, wspólny stos deweloperski) | rozłączne katalogi (rozdz. 4); testy integracyjne pod `flock $WT/.nexus-mail-dev.lock`; eksport `nexus-mail` każdy pakiet wykonuje sam pod blokadą integracji |
| P6 ↔ P7 (`nexus-one`, `przegladarka/overrides`) | rozłączne katalogi (rozdz. 4); P7 zmienia `overrides` tylko w plikach swoich funkcji, z rebase na P6 |
| P1, P3, P7 → migracje Nexusa | jedna głowa Alembic przed scaleniem (rozdz. 3.3 p. 7) |
| P8 krok 5 ← wszystkie | P8 wykonuje go jako ostatni, po odczycie plików stanu (rozdz. 12 krok 5) |

Żaden pakiet nie czeka na inny przed rozpoczęciem pracy: każda zależność ma wariant wykonania bez czekania (rebase,
wpis w stanie, krok przesunięty na koniec). Pakiety, które mogą skończyć wcześniej (P3, P6, P8 kroki 1–4), nie
przejmują pracy innych bez wpisu w ich pliku stanu.

---

## 14. Etap następny (po tym planie)

Po zamknięciu P1–P8: decyzje Danaco Official zebrane w plikach stanu; budowa wydań wszystkich elementów; wdrożenie
programu kont i Nexus Mail na stagingu, testy end-to-end, produkcja; budowa Nexus One (Windows x64, Android) i
testy przeglądarki; egzekwowanie poczty (CAA, DMARC); konto Google Play i publikacja. Ten etap wymaga osobnego planu.

---

## 15. Kryteria odbioru planu

| Warunek | Sprawdzenie |
|---|---|
| Każdy katalog i plik zmieniany w pakietach jest przypisany dokładnie jednemu pakietowi albo jest wyjątkiem z rozdz. 4 | przegląd rozdz. 4 |
| Każdy pakiet ma stan wejściowy, kroki i sprawdzalne kryteria odbioru | przegląd rozdz. 5–12 |
| Żaden krok nie narusza rozdz. 3.1 | przegląd kroków |
| Fakty stanu wejściowego zgodne z serwerem | weryfikacja agenta weryfikującego (rozdz. 16) |
| Każde kryterium odbioru pakietu jest poleceniem z kodem wyjścia albo sprawdzalnym wpisem w stanie | przegląd rozdz. 5–12 |
| Pliki stanu `stan/P1.md` … `stan/P8.md` istnieją ze statusem „nierozpoczęty” | `ls $MONO/dokumentacja/plan-wykonawczy/stan/` |

---

## 16. Weryfikacja

Weryfikacja 2026-11-15, agent weryfikujący, wyłącznie odczyt (repozytoria, `$CFG`, `/etc/systemd/system`,
`/etc/caddy/Caddyfile`, `systemctl`, `docker ps`, `sudo -n -l`). Testy uruchomione bez zapisu w repozytoriach
(`-p no:cacheprovider`, kopie w `$TMPDIR`). Decyzje z rozdz. 2 bez zmian.

### 16.1 Fakty potwierdzone

| Fakt | Dowód |
|---|---|
| Gałęzie `$MONO`: `refactor/nexus-browser-english-names` 1 łatka, 43 za `main`; `sekrety-poza-projektem` 2 łatki; zdalne `nexus-home-testy`, `p11-monorepo`, `chore/server-name-and-designations` scalone | `git rev-list --count`, `git merge-base --is-ancestor` |
| `realizacja-caddy`: 61 łatek poza `main` | `git cherry main realizacja-caddy` — 61 wierszy `+` |
| Wydania: Nexus `nr-27` `72a7f9f4c`, Nexus Mail staging `nr-10` `de37a64b2`, Nexus One `nr-9`; wersje Nexus One `nr-3, 4, 8, 9` | `releases/*/<wersja>/WYDANIE-COMMIT`, `readlink environments/*/*/current` |
| P1: niezatwierdzone zmiany w `roszczenia.py`, `dostep.py`, `api/oidc.py`; 789 + 26 testów na `main`; graf importów; `create_schema`; konto `danaco-nexus-auth` UID 1070; wzór `danaco-nexus-ziko-auth-staging.service`; brak `danaco-lex-accounts` | `git status`, `pytest -n 4` w drzewie `program-kont` (773 + 16 nieudanych = 789, 26 pominiętych), `rg` importów, `getent passwd`, `ls /etc/systemd/system` |
| Szablony etapu 4 istnieją i nie są zainstalowane; 4 jednostki `run-p…` failed | `ls platforma/jednostki/szablony`, `systemctl --failed` |
| `sync-wewnetrzne` ma `lista`, `sprawdz`, `eksportuj`, `zainstaluj-haki`; trzy komponenty zgodne | `tools/sync-wewnetrzne/sync-wewnetrzne sprawdz` kod 0 |
| `nexus-home-cli` istnieje (`nexus_home.cli:main`), polecenie `schemat` bez `--migruj/--stan` | `backend/pyproject.toml`, `nexus_home/cli.py` |
| `update-chromium.py`, `apply-patches.sh`, `sync.sh` istnieją; pin 156.0.8078.25; drzewo 62 GB, `out/` pusty, `src/nexus` martwe; 410 GB wolne; HEAD drzewa = `commit=` pinu | `ls`, `du -sh`, `readlink`, `df -h`, `git -C src rev-parse HEAD` |
| Klucze Androida Nexus One (`android-apk.p12`, `android-upload.p12`) istnieją | `ls $SEK/nexus-one` (nazwy, bez treści) |
| `releases.json` obu etapów Nexus One = `[]`; `BLOCKERS.md` i `gates.md` z 2026-10-12 | `stat`, nagłówki plików |
| Testy wyjściowe platformy: 55 zielonych, 3 pominięte | `pytest platforma/testy tools/sync-wewnetrzne/testy` |

### 16.2 Poprawki

| # | Było | Jest | Dowód |
|---|---|---|---|
| W1 | `$CFG` opisany jako repozytorium | `$CFG` to katalog repozytorium `$CFGREPO` = `/danaco-nexus/danaco-config`; `.git` konta `root`, zapis przez `sudo`; procedura gałęzi roboczej (rozdz. 3.3 p. 8) | `git -C $CFG worktree list` → `/danaco-nexus/danaco-config`; `test -w .git` → brak zapisu |
| W2 | Wysyłka `sudo danaco-git-push --zdalnie danaco-nexus $MONO origin main` | `sudo danaco-git-push $MONO origin main` (wariant `--zdalnie` tylko gdy postać lokalna zawiedzie); usuwanie gałęzi zdalnych program odrzuca — decyzja Danaco Official | opis `Użycie:` i „Odrzucane argumenty push” w `$CFG/bin/danaco-git-push` |
| W3 | „Jednostka Nexus Home ma łańcuch szablon → renderuj.py → `$CFG`; inne jednostki go nie mają” | 30 plików w `$CFG` ma nagłówek renderowania, ale 28 różni się od szablonów `main`, 9 szablonów nie ma pliku; 16 plików bez nagłówka | `renderuj.py … --do $CFG/systemd/nexus/danaco-nexus --sprawdz` → kod 1, 28 RÓŻNICA, 9 BRAK |
| W4 | `renderuj.py` „z trybem porównania” do dodania; kryterium `renderuj.py --porownaj` | tryb istnieje: `--sprawdz` (kod 1 przy różnicy); kryterium z pełnym poleceniem | `argparse` w `platforma/jednostki/renderuj.py` |
| W5 | Różnice Caddy tylko Home 21, poczta 14, chmura 2 | dodatkowo 4 pliki o innych nazwach na serwerze (37, 8, 22, 19 wierszy); `ziko` i `too` poza planem; opis różnic poczty | `diff` plików `$CFG/services/caddy/nexus/sites` i `platforma/caddy` |
| W6 | Brak informacji o `systemd-analyze verify` | dziś kod 1 (`/usr/local/sbin/danaco-powiadom` nie istnieje) — kryterium P2 wymaga ujednolicenia nazw | `systemd-analyze verify` na jednostkach wyrenderowanych do `$TMPDIR` |
| W7 | `realizacja-caddy`: „61 łatek” | 88 commitów (27 scaleń, 61 łatek), 797 za `main`, 129 plików; rozdz. 10 README istnieje tylko na tej gałęzi | `git rev-list --count --merges`, `git show realizacja-caddy:wydania/README.md` |
| W8 | P4: `systemctl enable danaco-nexus-mail@staging` | wiersz `enabled.tsv` na gałęzi roboczej P2; ręczne `enable` zakazane (rozdz. 3.1 p. 7) | `$CFG/systemd/nexus/enabled.tsv`, `$CFG/systemd/nexus/README.md` („sprawdza i odtwarza `danaco-config-deploy`”) |
| W9 | P3: instalacja jednostek etapu 4 `-staging` do pomiaru | proces przejściowy `systemd-run` z parametrami szablonu | jak W8; szablonów `-staging` etapu 4 nie ma |
| W10 | P4: `zaloz-etap.sh production` w trybie sprawdzenia „dodać, jeśli brak” | tryb `--sprawdz` istnieje | nagłówek `infrastruktura/deploy/stos/zaloz-etap.sh` |
| W11 | P4: `blokady.md` 28 wierszy | 26 wierszy tabeli | `awk` na tabeli od wiersza 49 |
| W12 | P4 krok 7: usunąć kontenery `nexus-mail-postgres`/`-valkey` | kontenery zostają: obsługują `test:integration` i `aplikacja/tests/e2e`; wspólna blokada P4/P5 (rozdz. 3.3 p. 9); zakaz usuwania (rozdz. 3.1 p. 10) | `compose.dev.yaml`, porty 15432/16379 w testach, `aplikacja.sh` (`serwer test:integration`) |
| W13 | P4: plik planu hosta nieprzypisany do pakietu | generator w `$MONO/nexus/deploy/poczta/` przypisany P4 (wyłączony z P3) | `git ls-files nexus/deploy/poczta` |
| W14 | P4/P5: kryteria „lokalna kontrola wydań”, `pnpm lint/test` | polecenia `pnpm -C <składnik> lint`, `typecheck`, `test:cov`, `test:integration`, `make -C infrastruktura check` — jak `zbuduj_aplikacji` bez budowy wydania | `infrastruktura/deploy/wydania/aplikacja.sh` wiersze 52–92 |
| W15 | P5 bez stanu wejściowego | stan wejściowy (aplikacje, technologie, skrypty, gałęzie) | `ls aplikacja/apps`, `package.json` |
| W16 | P6: `update-chromium.py` „na nową wersję”; `gn gen` bez polecenia | polecenia `check`, `conflicts`, `bump`; `gn gen`/`gn check` bez `build.sh` (ten uruchamia `autoninja`) | `update-chromium.py` (argparse), `scripts/build.sh` |
| W17 | P6: timer w `infrastruktura/` (katalog P7); `overrides` u P7, choć `bump` i nowa wersja Chromium je zmieniają | szablon timera w `$MONO/platforma` (D7) jako nowy plik P6; `overrides` u P6 z wyjątkiem dla funkcji P7 | `update-chromium.py bump` zapisuje `overrides/chrome/VERSION` |
| W18 | P6: kryterium dowiązania `src/nexus` przy pracy w drzewie roboczym | krok 7: `apply-patches.sh` z `$WEW/nexus-one/przegladarka` po scaleniu | `apply-patches.sh` zakłada dowiązanie na `NEXUS_BROWSER_ROOT` |
| W19 | P7: `docker compose config` dla obu etapów | `config --quiet` z sekretami zastępczymi (bez wypisania sekretów); `test_stack.py` | `stack.sh` czyta plik sekretów z `$SEK`; `sprawdz_stos_compose` |
| W20 | P7: `releases/nexus-one` „dowiązanie `current`” | katalog nie ma `current` (jest w `environments/<etap>/nexus-one`); README podaje „nr-1 … nr-4” | `ls -la releases/nexus-one` |
| W21 | P2: audyt nftables bez sposobu odczytu | `nft` zablokowane w `sudoers`; odczyt plików `$CFG/network/nexus/nftables.d/` | `sudo -n -l` |
| W22 | Niescalone gałęzie repozytoriów wewnętrznych pominięte | przypisane: Home → P1, Mail → P4/P5, One → P7/P6 (rozdz. 3.3 p. 6, rozdz. 4) | `git for-each-ref` + `git cherry` w `$WEW/*` |
| W23 | Pliki nieprzypisane do pakietu: `nexus-mail/{README.md,env.sh}`, `nexus-one/{README.md,dist,system-projektowy,tools}`, `przegladarka/{BUILD.gn,docs,README.md,CHANGELOG.md,CODEOWNERS}`, `$MONO/{README.md,ruff.toml}`, `umowy/{asystent,nexus-one,rodzina-firma,skrzynki,sync,README.md}`, `$PROJ/README.md`, README elementów w `releases/` i `environments/` | przypisane w rozdz. 4 | `ls` katalogów |
| W24 | P1: trasy Caddy w `platforma/caddy` bez wyjątku w rozdz. 4; testy Nexusa „tych modułów” bez nazw | wyjątek dla `danaco-nexus-home.caddy`; pliki testów wymienione (`home_atrapa.py` czyta `nexus_plan`, `nexus_grupa`) | `rg nexus_plan nexus/backend/tests` |
| W25 | P1: katalogi `releases/nexus-accounts`, `environments/<etap>/nexus-accounts` jako wynik pakietu | powstają przy pierwszym wydaniu (rozdz. 14); P1 dodaje `wydania/nexus-accounts.conf` | `wydania/nexus-home.conf`, rozdz. 3.1 p. 3 |
| W26 | P1: `COLUMNS`/`INDEXES` | `nexus_home.models.extra_columns()`/`extra_indexes()` | `nexus_home/db.py` wiersze 64–83 |
| W27 | P2 krok 5 i P3 krok 2 dzielą `reset-failed` jednostek `run-p…` | całość w P3 (przyczyna, `systemd-run`, `reset-failed`); dziennik jednostek jest już pusty | `journalctl -u run-p1540853-…` → „No entries” |
| W28 | P3 kryteria: `ruff`, `pytest`, `tsc`, `vitest` bez poleceń | polecenia z katalogami; `nexus/frontend` używa `npm` (`package-lock.json`) | `nexus/frontend/package.json` |
| W29 | P3: `CHANGELOG.md` według wydań `nr-14…27` | istniejące wydania `nr-14…18`, `nr-22…27` | `ls releases/nexus` |
| W30 | P8 bez stanu wejściowego; kryteria bez poleceń; konto testowe „przez `nexus-home-cli`” | stan wejściowy, `wydania/e2e.sh staging`, `nexus-home-cli konta-startowe`, polecenia kryteriów | `wydania/e2e.sh`, `nexus_home/cli.py` |
| W31 | Kolejne rewizje migracji Nexusa z kilku pakietów bez reguły | jedna głowa Alembic przed scaleniem, `test_migracje.py` | `nexus/backend/tests/test_migracje.py` |
| W32 | Rozdz. 13 bez zależności P3↔P2 (Caddy), P4→P2 (`enabled.tsv`), P4↔P5 (stos), P6↔P7 (`overrides`) | dopisane z wariantem pracy bez czekania | rozdz. 13 |
| W33 | Duże pakiety bez kolejności przy braku czasu | P1 — priorytet i porcje kroku 4; P2 — audyt jako krok 2 (odblokowuje P3); P5, P7 — kolejność od najważniejszego | ocena zakresu |
| W34 | Rozdz. 3.1 bez `wypchnij.sh`, `cofnij.sh` (skryptu `wydania/promuj*` nie ma) | wymienione wprost | `ls wydania` |
| W35 | Kryteria uruchamiane w `$WEW/<komponent>`, testy pod blokadą integracji bez ograniczenia | kryteria w drzewie roboczym po `uv sync` / `pnpm install --frozen-lockfile` (rozdz. 3.4 p. 5); pod blokadą tylko testy po przesunięciu `main` (rozdz. 3.3 p. 4); format pliku stanu (rozdz. 3.5) | `$WEW/nexus-home/backend` bez `.venv`; 8 pakietów współdzieli jedną blokadę |

### 16.3 Gotowość do wykonania

Brak blokad startu: wszystkie repozytoria i drzewa (`$MONO`, `$WEW/nexus-home`, `$WEW/nexus-mail`, `$WEW/nexus-one`,
`$WT`) są zapisywalne dla konta `danaco-official`; konto należy do `danaco-publish-users-access` (wysyłka `main`);
`sudo` dostępne poza `nft` i `danaco-api-gateway`. Ograniczenia zapisane jako decyzje do podjęcia w trakcie:
usunięcie scalonych gałęzi zdalnych (W2), sekret webhooka Stripe stagingu (P8), klaster PostgreSQL testów Nexus Home
(P1).

---

## 17. Runda 2

Runda 2 kontynuuje pakiety od stanu zapisanego w `stan/P1.md`…`stan/P8.md` po rundzie 1 (proces `wf_40860c27-968`,
15.11.2026). Obowiązują rozdz. 1–4 i 13 z poniższymi zmianami; zmiany mają pierwszeństwo przed rozdz. 3.1.

### 17.1 Decyzje Danaco Official z 15.11.2026 (runda 2)

| # | Decyzja |
|---|---|
| D13 | Wiersz atrybucji „Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official”, który narzędzie edycji dopisuje do plików, zostaje. Wyjątek: wiersz nie może stać przed `#!` ani łamać składni pliku (JSON, pliki bez komentarzy) — wtedy przenosi się go albo usuwa. |
| D14 | Konto `danaco-nexus-agent` (członek `danaco-code-cli-users-access`) uruchamia Code CLI: katalog `/danaco-nexus/danaco-services/danaco-code-cli/versions` dostaje grupę `danaco-code-cli-users-access` i prawa `0750` (pliki wykonywalne `0750`, pozostałe `0640`); zmiana zapisana w procedurze aktualizacji Code CLI (źródło w `/danaco-nexus/danaco-config`), tak by aktualizacja jej nie cofała. |
| D15 | Porządek uprawnień: pliki i katalogi repozytoriów `$MONO` i `$WEW/*` należą do `danaco-official:danaco-official` (bez plików `root`); binaria Stalwarta `/danaco-nexus/danaco-mail/server/app/<wersja>` czytelne dla grupy dostępu do programów (katalog `server` z prawem przejścia), dane i klucze serwera poczty bez zmian. |
| D16 | Gałęzie zamknięte (wykazane w stanach P1–P8) usuwa się lokalnie i zdalnie. |
| D17 | Konfigurację z jednego źródła wdraża się: scalenie gałęzi roboczej w `/danaco-nexus/danaco-config`, `danaco-config-deploy`, przeładowanie Caddy — po `caddy validate`, z punktem przywracania i kontrolą adresów po przeładowaniu (rozdz. 17.3). |
| D18 | Ruch wychodzący Nexus 1.0 do Stripe, Google (OAuth, FCM), usług push i SMTP idzie przez `danaco-api-gateway`, ścieżka opisana w jednym dokumencie. Gdy brama nie obsługuje protokołu, agent opisuje ograniczenie i wdraża rozwiązanie w bramie albo zapisuje decyzję. |
| D19 | `clamav-milter` włączony dla Nexus Mail: najpierw staging, potem plan serwera poczty hosta; przy niedostępności antywirusa poczta przechodzi (fail-open), zdarzenie trafia do dziennika i alarmu. |
| D20 | Próby na API zarządzania Stalwarta stagingu: skrypt prób uruchamiany `sudo -u <konto właściciela sekretu>`; skrypt czyta klucz sam i go nie wypisuje. |
| D21 | Do 1.0 wchodzą: kontrola cykliczna Nexus Home (`danaco-nexus-home-kontrola`, łatka `d5db96cda`) i `system-projektowy` Nexus One (lint, typecheck, testy zielone i objęte kontrolą wydań). |

### 17.2 Pakiety rundy 2

| Pakiet | Zakres (kolejność kroków) | Warunek |
|---|---|---|
| R1 | P1: krok 3b, krok 4 porcje a–b | — |
| R1b | P1: krok 4 porcje c–e, krok 5, krok 7 | po R1 |
| R2 | P2: porcja Caddy, nadpisania `*.service.d`, porcja 2 łatek `realizacja-caddy`, krok 6, szablon `danaco-nexus-mail@` i kontrola Home (D21); następnie D15, D14, D16 (wszystkie repozytoria), na końcu D17 | wdrożenie (D17) po zakończeniu własnych porcji szablonów; wiersze `enabled.tsv` z próśb P4 i P6 |
| R3 | D18: ruch wychodzący przez `danaco-api-gateway` — analiza możliwości bramy, wdrożenie ścieżek, zmiany konfiguracji usług Nexus 1.0 (pliki `*.service.d` w uzgodnieniu z R2 przez rebase), dokument | — |
| R4 | P3: `CHANGELOG.md`; indeks `ix_runs_kolejka` na stagingu (`schemat --indeksy`); pomiar 4.x procesem przejściowym; pomiar 2.1–2.3 i 3.1 po D14; krok 7 po R3 | D14 z R2 |
| R5 | P4: test `shared-mailbox`; krok 7 według D20; D19 (staging, plan hosta); krok 8 po szablonie R2 | — |
| R6 | P5: krok 4 — Android na emulatorze, scenariusze z kontem na stosie z Nexus Home | — |
| R7 | P7: numer 157.0.8103.78 w plikach P7; `system-projektowy` (D21); usunięcie zamkniętych gałęzi `nexus-one` (D16) | — |
| R8 | P8 krok 5: zbiorcze sprawdzenie i raport | po wszystkich |

### 17.3 Wdrożenie konfiguracji (D17)

1. `caddy validate` i `caddy adapt` na konfiguracji z gałęzi roboczej; `systemd-analyze verify` jednostek.
2. Punkt przywracania: rewizja `main` repozytorium `/danaco-nexus/danaco-config` przed scaleniem i kopia
   `/etc/systemd/system` jednostek Nexus 1.0 w `$TMPDIR`.
3. Scalenie, `danaco-config-deploy`, `systemctl daemon-reload`, przeładowanie Caddy.
4. Kontrola: kody HTTP adresów `danaco-nexus.pl`, `app.`, `api.`, `test.`, `poczta.`, `test-poczta.`, chmury;
   `systemctl --failed` bez nowych pozycji; `wydania/e2e.sh staging` kod 0.
5. Przy błędzie: powrót do rewizji z punktu 2, ponowne wdrożenie, opis w `stan/P2.md`.

---

## 18. Runda 3

Runda 3 zamyka kroki pozostałe po rundzie 2 (proces `wf_baab0a57-0a9`; raport zbiorczy w `stan/P8.md`). Obowiązują
rozdz. 1–4, 13 i 17 z poniższymi zmianami.

### 18.1 Decyzje Danaco Official z 15.11.2026 (runda 3)

| # | Decyzja |
|---|---|
| D22 | Stały klaster (albo stała baza w klastrze projektu) PostgreSQL do testów Nexus Home; `NEXUS_HOME_TEST_POSTGRES_URL` wskazuje go w kontroli wydań. |
| D23 | Przy wdrożeniu włącza się drugą replikę API i drugi proces roboczy Nexusa (`enabled.tsv`, `NEXUS_BAZA_REPLIKI_API=2`, podział pamięci). |
| D24 | Kontener emulatora Androida (`danaco-vm-broker`) dostaje przekazanie portów hosta 13002, 13200, 12080 i 13003 stosu e2e Nexus Mail. |
| D25 | Kopie `nexus.env.pre-t27-fix` w `$SEK/nexus/{production,staging}` usuwa się. |
| D26 | Scenariusz `platnosc-plan` używa istniejącego sekretu webhooka Stripe stagingu. |
| D27 | `$PROJ/repository.git` usuwa się (przez kosz), razem z odwołaniami (`danaco-server-config/accounts/nexus/gitconfig`, opisy katalogów); przed usunięciem sprawdza się, czy `danaco-project-provision` ani kontrole układu go nie wymagają i nie odtworzą. |
| D28 | Skrzynka współdzielona (ADR-0030): w Stalwarcie 0.16.24 prawo „odczyt i wysyłka” daje pełny dostęp do folderów skrzynki — przyjęte, opisane w ADR. |
| D29 | Kontenery Nexus Mail stagingu (sieć mostu) łączą się przez `danaco-api-gateway` (nasłuch proxy na adresie mostu z ograniczeniem do sieci źródłowej stagingu); produkcja (sieć hosta) przez zmienne stosu i wpis UID. |
| D30 | Antywirus serwera poczty hosta (D19): `clamav-freshclam` i `clamav-milter` włączone, milter w planie hosta z fail-open, wdrożone po kontroli i z punktem przywracania. |

### 18.2 Pakiety rundy 3

| Pakiet | Zakres | Warunek |
|---|---|---|
| S1 | P1: porcja 4e część 2 (wewnętrzne API Home ↔ program kont z kluczem usługi, rewizja usuwająca tabele kont z `nexus_home`), D22 | — |
| S2 | P2: porcja 2 łatek `realizacja-caddy` i zamknięcie gałęzi; `Permissions-Policy` na `danaco-nexus.pl`; przyczyna zapisu `CHANGELOG.md` jako root przy eksporcie; D25, D27, D24, D30; prawa klienta CIPD w `depot_tools` (prośba P6); usunięcie drzewa `pw/p2-jedno-zrodlo` | — |
| S3 | P3: migracja Alembic Nexusa dla `konta_home.konto_probne` (doraźnie ustawiono `DEFAULT false` na produkcji i stagingu 15.11 12:20 UTC); pomiary 2.1–2.3 i 3.1 na stagingu; krok 7 (SMTP przez tunel CONNECT w `nexus/backend/nexus/mail.py` i `portal/kolejka_poczty.py`); D23 (konfiguracja i wiersze `enabled.tsv` jako wyjątek w `/danaco-nexus/danaco-config`, bez restartu produkcji); nazwa jednostki `danaco-nexus-mowa` zgodna z testem nazw | — |
| S4 | P4: poprawka UP017 `nexus/deploy/poczta/zarzadzanie.py:143` (pierwsza, blokuje kryterium P3); powtórzenie `test:integration`; warunek trybu 710 z ACL w `instaluj.sh`; `testy-e2e.md`; ADR-0030 według D28 | — |
| S5 | Ruch wychodzący (R3): D29; zmienne proxy Nexus Mail w `compose.host-mail.yaml` (wyjątek w plikach P4); wpisy `manifest.tsv` z `egress-proxy.conf` dla jednostek programu kont i etapu 4; aktualizacja `platforma/OUTBOUND-TRAFFIC.md` | — |
| S6 | P5: L18 (puste okno wiadomości desktopu); pozostałe scenariusze Playwright; Android z kontem po D24 | Android po S2 (D24) |
| S7 | P7: wiersz ADR-0081 w `DECISIONS.md`; `OnFailure=danaco-notify@` w szablonie `danaco-nexus-one-chromium-check` (plik P6); notatki `docs/research` o ścieżkach drzewa 157 | — |
| S8 | P8: łatki P8 z `realizacja-caddy` (scenariusze `usuniecie-konta`, `chmura-sso`, `nexus-mail`, `E2E_DOMENA_KONT`, ADR-0052, ADR-0053, `umowy/README.md`) dostosowane do D3; komunikat pominięcia `nexus-mail` | — |
| S9 | P8 krok 5 ponownie: zbiorcze sprawdzenie, aktualizacja statusów planów P1–P8, lista na etap następny (rozdz. 14) | po S1–S8 |

---

## 19. Runda 4

Runda 4 zamyka kod 1.0: kroki pozostałe po rundzie 3 (proces `wf_b589dc76-124`, raport zbiorczy S9 w `stan/P8.md`).
Obowiązują rozdz. 1–4, 13, 17 i 18 z poniższymi zmianami.

### 19.1 Decyzje (runda 4)

| # | Decyzja |
|---|---|
| D31 | Reguła zapory dla wyjścia kontenerów stagingu Nexus Mail przez bramę: `ufw allow proto tcp from 172.20.0.0/16 to 172.20.0.1 port 18482` z komentarzem, zapisana w `/danaco-nexus/danaco-config/danaco-server-config/network/nexus/ufw`; stała podsieć sieci `internal` stosu stagingu (172.20.0.0/16) w `compose.host-staging.yaml`. |
| D32 | Kontenery Nexus Mail produkcji działają jako osobne konto (UID spoza wyjątków reguły `danaco_api_egress`), wpisane w `clients` bramy; żaden proces Nexus Mail nie łączy się z API modelu z pominięciem bramy. |
| D33 | Katalogi wydań (`$PROJ/releases/<element>/<wydanie>`) są tylko do odczytu dla wszystkich kont poza procesem wydań: bez ACL zapisu grupy `danaco-official` w wydaniach; procesy uruchamiane z wydania mają `PYTHONDONTWRITEBYTECODE=1`; kontrola integralności wydania pomija `__pycache__` albo wydanie zawiera komplet plików `.pyc`. 17.11 doraźnie uaktualniono 61 wpisów `.pyc` w `MANIFEST.sha256` wydania `nexus/2026-11-11_0601_nr-27`. |

### 19.2 Pakiety rundy 4

| Pakiet | Zakres |
|---|---|
| T1 | P1: porcja 4e część 2b (moduły Home przez wewnętrzne API programu kont: sesja po ciasteczku, `dostep.py`, `api/dostep.py`, `aplikacje.py`, `cli.py`, test granicy Home) i 2c (rewizja usuwająca tabele kont z `nexus_home` z kontrolą zgodności i opisem wyjątku w `wydania/COFNIECIE-PO-MIGRACJI.md`); dwa E501 (`platnosci/kredyty.py:336`, `tests/test_przeniesienie_kont.py:58`); tunel CONNECT w `nexus_home/poczta/smtp.py`, jeśli brak; klienci `nexus-mail-desktop` i `nexus-mail-mobile` w konfiguracji etapu stagingu (`NEXUS_HOME_OIDC_ADRESY_KLIENTOW`); `danaco-powiadom@` w dokumentach `nexus-home` |
| T2 | P2: `NEXUS_METRYKI_PORT` w szablonach api (8960), worker (8961), staging (8970), worker-staging (8971) i wdrożenie; `wydania/e2e.sh` (zmienne `E2E_DOMENA_KONT`, `E2E_MAIL_REDIRECT_URI` pod sudo, nagłówek); ścieżka gitleaks w `platforma/testy/test_sekrety_programow.py`; D33 po stronie wydań i ACL; dzienniki `zastosuj.sh` bez plików root w `$MONO`; `danaco-powiadom@` w jednostkach `danaco-poczta-{sondy,listy}`; zamknięcie gałęzi `realizacja-caddy`, jeśli porcja 2 zakończona |
| T3 | P3: D33 po stronie kontroli integralności Nexusa; `danaco-powiadom@` w plikach `nexus/`; logowanie jednokrotne chmury stagingu (`forward_auth` `/api/auth/sso`) — przyczyna i poprawka |
| T4 | P4 i ruch wychodzący: D31, D32; zmienne proxy w `compose.host-staging.yaml`; warunek ACL w `nexus/deploy/poczta/instaluj.sh`; `OUTBOUND-TRAFFIC.md` |
| T5 | P5 web i komputer: przełącznik limitu `bff:login` dla stosu e2e (najpierw skrócenie komentarzy `apps/web/src/server/config.ts` poniżej progu 20%); etykieta `sharedReadSend` według D28; tożsamości skrzynki współdzielonej w kompozytorze; L15 (pomiar < 2 s na komputerze) |
| T6 | P5 Android: L12 (tryb bez sieci w Maestro), L14 (szyfrowanie na telefonie), L15 na telefonie |
| T7 | P7: Sync odrzuca token Home konta usuniętego kodem 401 (nie 403) od chwili zdarzenia usunięcia |
| T8 | P8: „przedsionek” → „staging” w raportach i komunikatach `testy-e2e` (z T2 w `wydania/e2e.sh`); rejestr `oczekuje=` zgodny ze stanem |
| T9 | P8 krok zbiorczy: po T1–T8 — pełne sprawdzenie, statusy planów, raport końcowy kodu 1.0 i lista etapu następnego |
