# infrastruktura/deploy/stos — Stos etapu i wydania

| | |
|---|---|
| **Produkt** | Nexus One |
| **Rodzaj** | Przeglądarka internetowa z asystentem Nexus |
| **Opis** | Nexus One jest przeglądarką opartą na Chromium (nakładka łatek i własny kod) z kontem Nexus Home, asystentem Nexus, plikami w chmurze Nexus, synchronizacją danych i własnym systemem projektowym. |
| **Producent** | Danaco Holding Group Sp. z o.o. |
| **Twórca** | Danaco Holding Group Sp. z o.o. (Dariusz Naharnowicz) |
| **Wersja** | 1.0 |
| **Status** | Deweloperski |
| **Data** | 2026-11-15 |

## Cel
Jeden stos Docker Compose na etap (staging, production) uruchamia fasadę konta Chromium (Gaia) z wymianą tokenu Nexus Home, serwer Sync i serwer aktualizacji z listą zagrożeń. Wydania przechodzą jak w całym
Nexus 1.0: wspólne skrypty `repozytorium/wydania` z konfiguracją `nexus-one.conf` i hakami [`../wydania/aplikacja.sh`](../wydania/aplikacja.sh) ([Wydania Nexus One przez lokalną kontrolę skryptów wydań](../../../docs/adr/0074-releases-through-the-local-gate.md)).

## Kto korzysta
Właściciel i administrator usług na serwerze `danaco-nexus` (wydanie, cofnięcie, uruchomienie stosu); autor wydania przeglądarki (katalog pobrań). Polecenia dyżurne: [Runbook usług](../../docs/runbook.md); wymagania: [Wdrożenie usług](../../docs/deployment.md).

## Wykaz
| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten wykaz i opis stosu | człowiek | tak |
| `compose.yaml` | definicja stosu: `postgres` (postgres:18-alpine), `valkey` (valkey/valkey:8-alpine), `account-api` (port 8990), `account-sync` (8991), `update-server` (8992) | człowiek | tak |
| `stack.sh` | uruchomienie stosu: `stack.sh <etap> up\|stop\|down\|threats\|ps\|config`; etap w obu pisowniach (kanoniczne `staging`, `production`; dawne `przedsionek`, `produkcja`) | człowiek | tak |
| `test_stack.py` | testy `stack.sh` z atrapą `docker` (nazwa projektu, migracja starego projektu, kod 2 dla nieznanego etapu); `pytest -q test_stack.py` | człowiek | tak |
| `production.env`, `staging.env` | ustawienia publiczne etapu (porty, wystawca, katalog danych) | człowiek | tak |
| `obrazy.env`, `obrazy.id` | obrazy wersji i ich identyfikatory; powstają w wersji wydania, nie w repozytorium | skrypty wydań | nie |

Jednostki systemd stosu nie leżą w tym katalogu: ich jedynym źródłem są szablony platformy w repozytorium głównym (rozdz. 3).

## 1. Etapy i adresy

| Etap | Konto/Gaia + wymiana tokenu | Sync | Aktualizacje + lista zagrożeń |
|---|---|---|---|
| production (wystawca `https://danaco-nexus.pl`) | `https://api.danaco-nexus.pl/nexus-one2/konto` → :8990 | `…/nexus-one2/sync` → :8991 | `…/nexus-one2/update` → :8992 |
| staging (wystawca `https://test.danaco-nexus.pl`) | `https://test.danaco-nexus.pl/nexus-one2/konto` → :8980 | `…/nexus-one2/sync` → :8981 | `…/nexus-one2/update` → :8982 |

Prefiks `/nexus-one2` w adresach publicznych zostaje: jest wkompilowany w wydane przeglądarki (`przegladarka/build/config/nexus_services.gni`, `build/args/staging.gni`, `patches/080-updater.patch`).
Trasy Caddy (`repozytorium/platforma/caddy`, fragment `danaco-nexus-one2`) zdejmują prefiks; serwer Caddy zwraca 404 na `/nexus-one2/sync/wewnetrzne/*`.

## 2. Wersja

Wersja to obrazy `nexus-account-api:<znacznik>` i `nexus-update-server:<znacznik>` (znacznik `RRRR-MM-DD_GGMM_nr-N`, etykiety `pl.danaco.nexus-one.wydanie` i `pl.danaco.nexus-one.commit`) oraz katalog
`/danaco-nexus/danaco-projects/danaco-nexus-1.0/releases/nexus-one/<znacznik>`:

| Ścieżka w wersji | Co |
|---|---|
| `infrastruktura/deploy/stos/compose.yaml`, `stack.sh` | stos i jego uruchomienie |
| `infrastruktura/deploy/stos/<etap>.env` | ustawienia publiczne etapu |
| `infrastruktura/deploy/stos/obrazy.env` | obrazy wersji dla compose (`NEXUS_ONE_OBRAZ_KONTO`, `NEXUS_ONE_OBRAZ_AKTUALIZACJE`) |
| `infrastruktura/deploy/stos/obrazy.id` | identyfikatory obrazów z budowy; promocja odmawia, gdy znacznik wskazuje inny obraz |
| `infrastruktura/deploy/wydania/aplikacja.sh` | haki wydań: kontrola, obrazy, kontrole etapu, test dymny, sprzątanie obrazów |
| `infrastruktura/e2e/nexus-staging-smoke.py` | test przez serwer Caddy z kontem testowym (część testu dymnego) |
| `WYDANIE-*`, `MANIFEST.sha256` | źródło, kontrola i sumy plików (wspólne skrypty) |

Kontrola budowy (`zbuduj.sh nexus-one`): `pnpm install --frozen-lockfile`, lint, typy i testy z progami pokrycia (jednostkowe i integracyjne z kontenerami PostgreSQL i Valkey) w `sync/` i
`infrastruktura/update-server/`, `shellcheck` i `shfmt` skryptów `infrastruktura/deploy`, składnia testu przez serwer Caddy, `docker compose config` obu etapów; potem budowa obu obrazów ([Kontrola wydań](../../docs/kontrola-wydan.md)).
Konto budujące musi mieć dostęp do Dockera (grupa `docker`).

Kontenery `account-api` i `account-sync` mają kontrolę zdrowia (`/health/ready`, co 30 s), tak jak `postgres`, `valkey` i `update-server` (w jego obrazie); niezdrowy kontener widać w `docker ps` i w sondach
platformy. Jednostka `Type=oneshot` nie zmienia stanu po upadku kontenera, więc alarm o niedziałającym adresie wysyła platforma (`danaco-sondy`).

Jednostka `danaco-nexus-one@<etap>` uruchamia `stack.sh` z wersji, na którą wskazuje etap (`environments/production/nexus-one/current`, `environments/staging/nexus-one/current`). Promocja (`wypchnij.sh`) i cofnięcie (`cofnij.sh`) przestawiają dowiązanie
i restartują jednostkę, więc zmiana obrazów etapu to zawsze zmiana wersji. Projekt compose: `nexus-one-<staging|production>` (`przedsionek` → `staging`, `produkcja` → `production`), kontenery `nexus-one-<staging|production>-<usługa>-1`, sieć `nexus-one-<staging|production>_default`; pliki ustawień nazywają się `staging.env` i `production.env` (`ETAP=staging|production`), a `stack.sh` przyjmuje etap w obu pisowniach; wartość `SERVER_NAME` w odpowiedziach serwera aktualizacji zostaje dotychczasowa (`przedsionek`, `produkcja`), bo klienci znają ją od pierwszych wydań.
Dawny projekt `nexus-one-<przedsionek|produkcja>` zajmowałby porty hosta, więc `up` najpierw likwiduje go jednorazowo (`docker compose -p <stary> down --remove-orphans`, bez `-v`; dane leżą w montowaniach bind etapu i zostają) i wypisuje na stderr „migrating compose project <stary> -> <nowy>”.
`stop` i `down` obejmują także dawny projekt, jeśli ma kontenery; `threats` używa nowego projektu, a dawnego tylko wtedy, gdy nowy nie ma działających kontenerów.

Test dymny po restarcie (`dym.sh nexus-one <etap>`): `/health/ready` konta i Sync (baza i Valkey), `/healthz` serwera aktualizacji, klucze `/.well-known/jwks.json`, kontenery na obrazach wersji, a gdy istnieje plik
konta testowego `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/<etap>-konto-testowe.env`, także `nexus-staging-smoke.py` przez serwer Caddy. Brak pliku to ostrzeżenie (`NEXUS_ONE_DYM_KONTO_WYMAGANE=1` robi z niego błąd),
`NEXUS_ONE_DYM_E2E=0` pomija test przez serwer Caddy. Na production nieudany test dymny cofa wersję do `przywracanie/1`.

```bash
W=/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/wydania
$W/zbuduj.sh nexus-one                       # wersja z main; ostatni wiersz: znacznik
sudo $W/wypchnij.sh nexus-one staging    # test dymny stagingu
sudo $W/wypchnij.sh nexus-one production      # po teście end-to-end, od razu
sudo $W/cofnij.sh nexus-one 1                # production na przywracanie/1
$W/wersje.sh nexus-one
$W/sprzataj.sh nexus-one --wykonaj           # usuwa też obrazy usuniętych wersji
```

Dzienniki: `/danaco-nexus/danaco-services/logs/danaco-nexus-1.0/nexus-one/{build,staging,production}`.

## 3. Instalacja etapu

| Co | Gdzie |
|---|---|
| jednostki | `danaco-nexus-one@.service` (stos etapu, `Type=oneshot`), `danaco-nexus-one-threats@.service` i `danaco-nexus-one-threats@.timer` (lista zagrożeń codziennie o 03:20) z szablonów `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/jednostki/szablony/<jednostka>.szablon` (renderowanie `platforma/jednostki/renderuj.py`); pliki w `/etc/systemd/system` wdraża `danaco-config-deploy` z katalogu konfiguracji serwera, a stan włączenia (`danaco-nexus-one@<etap>`, `danaco-nexus-one-threats@<etap>.timer`) prowadzi `/danaco-nexus/danaco-config/danaco-server-config/systemd/nexus/enabled.tsv`; ręcznej instalacji (`install`, `systemctl enable`) się nie wykonuje |
| kontrola Chromium (nie jest etapem) | jednostki `danaco-nexus-one-chromium-check.service` i `danaco-nexus-one-chromium-check.timer` należą do platformy: szablony w `platforma/jednostki/szablony/` repozytorium `danaco-nexus-1.0` (konto bez uprawnień administratora, `OnFailure=` z alarmem, skrypt z ustalonej ścieżki repozytorium przeglądarki), wdrożenie jak jednostek stosu, włączony tylko timer. Dwa razy na dobę (07:00 i 19:00 czasu warszawskiego) uruchamia `przegladarka/scripts/update-chromium.py check`. Wyjście 10 (są nowsze wydania, żaden termin nie minął) to wpis w dzienniku, wyjście 11 (termin minął: 7 dni dla nowej wersji głównej, 48 godzin dla łatek bezpieczeństwa) kończy jednostkę błędem i uruchamia alarm (`OnFailure=`). Szablony są w gałęzi `main` repozytorium głównego; jednostek nie zainstalowano ([Procedura aktualizacji Chromium](../../../docs/adr/0058-chromium-update-procedure.md)) |
| sekrety etapu | `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/<etap>.env` (`root:danaco-official 0640`): `POSTGRES_PASSWORD`, `NEXUS_KEK`, `NEXUS_HOME_APP_KEY` |
| klucze | `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/cup-2.pem` (CUP; publiczny w `nexus_cup_public_key` przeglądarki), `gpg/` i `gpg-fingerprint` (OpenPGP repozytoriów pakietów, publiczny `../../update-server/nexus-one-pakiety.asc`), `crx-wydania.der` ([Automatyczne aktualizacje w Windows](../../../docs/adr/0050-windows-auto-update.md)); pliki `root:danaco-official 0640`, katalog `gpg/` `root:danaco-official 0750`, `gpg-fingerprint` (odcisk klucza publicznego) `root:root 0644`; `cup-2.pem` ma dodatkowo ACL `g:1001:r`, bo kontener `update-server` działa jako `1000:1001` |
| dane etapu | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/<production\|staging>/nexus-one/data/{postgres,update}` |
| konto testowe (opcjonalnie) | `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/<etap>-konto-testowe.env` (`NEXUS_ONE_TEST_ADRES`, `_EMAIL`, `_HASLO`, na stagingu `_BASIC_UZYTKOWNIK`, `_BASIC_HASLO`, na production `NEXUS_ONE_TEST_USLUGI=https://api.danaco-nexus.pl`) |

## 4. Usuwanie danych Sync i zdarzenia konta

- Usuwanie danych Sync kont usuniętych w Nexusie (`POST 127.0.0.1:<port Sync>/wewnetrzne/konta/<sub>/usun`, [Natychmiastowe usunięcie konta Nexus One](../../../docs/adr/0070-immediate-account-erasure.md)): kontener Sync montuje
  kopię sekretu `SYNC_SEKRET_PLIK` (`/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/sync-secret`, w stagingu `sync-sekret-test`; `root:nexus-one-sync` 0640, grupa `SYNC_SEKRET_GID` dołączana do kontenera).
  Sekret jest czytany przy starcie: po `deploy/nexus-one/sekret-sync.sh rotuj` w repozytorium Nexusa `sudo systemctl restart danaco-nexus-one@<etap>`.
- Zdarzenia konta Home (`POST 127.0.0.1:<port Sync>/wewnetrzne/zdarzenia-konta`, nagłówek `X-Nexus-Sekret`; usunięcie konta, dane ponad plan bezpłatny, [Natychmiastowe usunięcie konta Nexus One](../../../docs/adr/0070-immediate-account-erasure.md)
  i [Wygaśnięcie płatności i dane Sync](../../../docs/adr/0071-lapse-of-payment-and-sync-data.md)) mają osobny sekret: kontener Sync montuje kopię pliku Home `sekrety/zdarzenia-sync` spod
  `ZDARZENIA_KONTA_SEKRET_PLIK` (`…/nexus-one/zdarzenia-konta-sekret`, w stagingu `zdarzenia-konta-sekret-test`; ta sama grupa `SYNC_SEKRET_GID`, prawa 0640) i czyta go przy starcie jako
  `ZDARZENIA_KONTA_SEKRET_FILE`. Plik trzeba założyć przed pierwszym uruchomieniem stosu (`docker compose` nie ruszy bez niego), wartość ta sama co w Home; po rotacji `sudo systemctl restart danaco-nexus-one@<etap>`.

## 5. Wydanie przeglądarki: katalogi i skrypty

Jedna ścieżka dla każdego pliku. Artefakty obu etapów leżą w jednym katalogu `/danaco-nexus/danaco-projects/danaco-nexus-1.0/releases/nexus-one/repo` (zmienna `NEXUS_ONE_REPO_DIR`), który `compose.yaml` montuje
tylko do odczytu jako `/repo`; serwer aktualizacji wystawia go pod `<adres usług>/repo/` (pliki, zakresy bajtów, `HEAD`). Do wydania Linuksa ścieżki Linuksa (`dists`, `pool`, `rpm`, `linux`, `nexus-one.asc`, `nexus-one.repo`) zamyka serwer Caddy
odpowiedzią 404, a pakiety zostają na dysku ([Repozytorium apt i dnf niedostępne publicznie do wydania Linuksa](../../../docs/adr/0078-package-repository-not-public.md)); `windows/` i `wydania.json` zostają dostępne. Katalog nie należy do wersji stosu. Katalog wydań Omaha jest osobny dla etapu: `<DATA_DIR>/update/releases.json`
(`RELEASES_FILE: /data/releases.json`), czyli `environments/staging|production/nexus-one/data/update/releases.json`. Nowe wydanie trafia najpierw do katalogu stagingu, po kontroli do katalogu production.

| Plik | Co | Kto zapisuje |
|---|---|---|
| `repo/dists`, `repo/pool`, `repo/rpm`, `repo/nexus-one.asc`, `repo/nexus-one.repo` | repozytoria apt i dnf podpisane kluczem pakietów; leżą na dysku, a do wydania Linuksa serwer Caddy odpowiada na nie 404 | `../publish-packages.sh` |
| `repo/linux/nexus-one-<wersja>-amd64.tar.xz` | archiwum Linux; jak wyżej, serwer Caddy odpowiada 404 do wydania Linuksa | `../publish-packages.sh` |
| `repo/windows/NexusOneSetup.exe`, `repo/windows/SHA256SUMS-win-x64` | stały adres pobierania Windows (metainstalator aktualizatora); kopia zapisywana wyłącznie przy wydaniu na production | `../publish-windows.sh production` |
| `repo/windows/<etap>/NexusOneSetup.exe`, `NexusOne-<wersja>-win-x64.exe`, `SHA256SUMS-win-x64` | metainstalator, pełny instalator i sumy danego etapu (`staging` albo `production`) | `../publish-windows.sh` |
| `repo/windows/<etap>/nexus-one-<wersja>-win-x64.crx3` | pakiet CRX3 pobierany przez aktualizator etapu (adres w katalogu Omaha etapu) | `../publish-windows.sh` |
| `repo/android/<etap>/NexusOne-<wersja>-android-<wariant>.apk`, `SHA256SUMS-<wariant>` | plik APK z serwera i jego suma, osobno dla etapu (`staging` albo `production`); adres `<adres usług>/repo/android/<etap>/…` | `../publish-android.sh` |
| `repo/wydania.json` | wykaz pobrań dla strony produktu (wersje, sumy SHA-256, adresy, zmiany dla użytkownika); stronę zasila jego kopia | skrypty publikacji (`katalog-wydan.py`), na production |

Etapy dzielą katalog `repo/`, dlatego pliki Windows i Androida mają podkatalog etapu: wydanie na staging nie nadpisuje stałego adresu pobierania ani plików production. Wykaz `wydania.json` (zapisywany tylko
na produkcji) wskazuje `repo/windows/NexusOneSetup.exe`, `repo/windows/production/NexusOne-<wersja>-win-x64.exe` i `repo/android/production/NexusOne-<wersja>-android-arm64.apk`; adresy opublikowane pod dawnymi nazwami etapów (`windows/produkcja`, `android/produkcja`, `windows/przedsionek`, `android/przedsionek`) działają dalej, bo skrypty publikacji zostawiają je jako dowiązania do katalogów kanonicznych. Strona Home czyta adresy z kopii wykazu (`strona/pobieranie/nexus-one.json`, krok 5 niżej), więc nowe
adresy trafiają tam z kopią i sama strona nie ma adresów do zmiany; plików Home nie edytowano.

Adresy publiczne (production): `https://api.danaco-nexus.pl/nexus-one2/update/repo/…`. Prefiks `/nexus-one2` zostaje: jest wkompilowany w wydane przeglądarki, a nazwa pliku instalatora go nie dotyczy, więc plik nie ma już członu „2”.

Kolejność wydania (każdy krok wykonuje właściciel, żaden nie jest wykonywany w ramach prac nad kodem):
Pierwsze wydanie to Windows x64 i Android ([Platformy i formaty pierwszego wydania](../../../docs/adr/0057-first-release-platforms.md)); kroki Linuksa (2 i pakowanie `package.sh`) zostają w skryptach i wykonuje się je dopiero z wydaniem Linuksa.
1. Budowa i pakowanie: Windows `win-x64`: `przegladarka/scripts/package-windows.sh ../dist` (podpis Authenticode dodaje się sam, gdy certyfikat jest w katalogu sekretów; bez niego powstaje niepodpisany instalator i `NexusOneSetup.exe` z podpisem nośnikowym oznaczenia, [Windows bez podpisu Authenticode do czasu certyfikatu](../../../docs/adr/0080-windows-unsigned-release.md); `--require-signature` wymusza certyfikat); Android: `przegladarka/scripts/package-android.sh --require-signature android-arm64 ../dist` ([Pakowanie przeglądarki](../../../przegladarka/docs/packaging.md)). Dla Linuksa (później): `przegladarka/scripts/package.sh linux-x64 ../dist`.
2. Linux (poza pierwszym wydaniem): `../publish-packages.sh ../../dist` (apt, dnf, archiwum, wpis w `wydania.json`). Repozytorium apt i dnf z wydaniami 1002 i 1003 leży w `repo/`, ale do wydania Linuksa nie jest dostępne publicznie (serwer Caddy odpowiada na nie 404); ten krok dopisuje nowe wydanie, a wydanie Linuksa wymaga zdjęcia reguły serwera Caddy.
3. Windows na staging: `../publish-windows.sh staging ../../dist/windows`; sprawdzenie na maszynie Windows (instalacja `NexusOneSetup.exe`, potem aktualizacja poprzedniej wersji do nowej przez `updater --wake`, CUP).
4. Android na staging: `../publish-android.sh staging ../../dist/android`; instalacja pliku APK z `https://test.danaco-nexus.pl/nexus-one2/update/repo/android/staging/…` na telefonie i logowanie. Plik AAB: `przegladarka/scripts/publish-play.sh` (ścieżka wewnętrzna, wersja robocza).
5. Windows na production: `../publish-windows.sh production ../../dist/windows` (zapisuje też `wydania.json`). Android na production: `../publish-android.sh production ../../dist/android` (odmawia pliku podpisanego innym kluczem niż klucz wydania); po opublikowaniu aplikacji w Play Console to samo polecenie z `--sklep` dopisuje wpis `sklep`.
6. Strona produktu: skopiowanie `repo/wydania.json` do `strona/pobieranie/nexus-one.json` w repozytorium Nexus Home (ścieżka spoza `/nexus-one/*`, bo serwer Caddy stagingu odpowiada tam 404) i wydanie Home.
   Dopóki wykaz jest pusty, strona pokazuje pobieranie jako niedostępne. Przed publikacją na production opis wydania `docs/wydania/<wersja>.md` (sekcja „Dla użytkownika” zasila listę zmian na stronie).

Wycofanie wydania Androida: usunięcie pliku APK z `repo/android/production/` (przez kosz) i wpisu z `wydania.json`, potem nowa kopia wykazu na stronę; telefony, które pobrały plik, zostają z nim.

Wycofanie wydania Windows: w katalogu etapu ustaw `"pulled": true` we wpisie (ponowna publikacja tej wersji zachowuje znacznik) i wyślij `SIGHUP` do `nexus-one-<staging|production>-update-server-1` (`publish-windows.sh` próbuje także dawnej nazwy `nexus-one-<etap>-update-server-1`).

Jednorazowo klucz wydań CRX ([Automatyczne aktualizacje w Windows](../../../docs/adr/0050-windows-auto-update.md)):
`openssl genrsa 4096 | openssl pkcs8 -topk8 -nocrypt -outform DER -out /etc/danaco/secrets/danaco-nexus-1.0/nexus-one/crx-wydania.der` (`root:danaco-official 0640`). Podpis Authenticode: certyfikat PKCS#12
`authenticode.pfx` i plik hasła `authenticode-haslo` w tym samym katalogu sekretów (`root:danaco-official 0640`), opcjonalnie, gdy właściciel dostarczy certyfikat (wiersz „certyfikat Authenticode” w [Blokady](../../../BLOCKERS.md)).

## 6. Konta w Nexus Home

Konta prowadzi wyłącznie Nexus Home; stos tylko je weryfikuje i pyta o dostęp ([Konta wyłącznie w Nexus Home](../../../docs/adr/0051-accounts-only-in-nexus-home.md)).

| Zmienna | Gdzie | Znaczenie |
|---|---|---|
| `NEXUS_HOME_ISSUER` | `<etap>.env` (dawniej `NEXUS_ISSUER`) | wystawca Home: `https://danaco-nexus.pl` (production), `https://test.danaco-nexus.pl` (staging) |
| `NEXUS_HOME_API_URL` | `<etap>.env`, opcjonalnie | adres `/api/dostep/*`, gdy wystawca nie jest osiągalny z hosta; domyślnie wystawca |
| `NEXUS_HOME_APP_KEY` | `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/<etap>.env` (sekret, `nxa_…`) | klucz aplikacji Nexus One z `nexus-home-cli klucz-aplikacji nexus-one`; bez niego `docker compose` nie ruszy |
| `NEXUS_HOME_JWKS_URL`, `NEXUS_HOME_CLIENT_IDS` | nie ustawiane | domyślnie `<wystawca>/.well-known/jwks.json` i `nexus-one-desktop,nexus-one-android` |

Usunięte z konfiguracji: `WEBAUTHN_RP_ID` (plik publiczny), `CSRF_SECRET` (plik sekretów; wiersz można zostawić, nic go nie czyta), poczta, portal i adresy usług plików i asystenta (zaszyte w compose).

Kolejność wdrożenia etapu:
1. Nexus Home działa na etapie, z `/.well-known/jwks.json`, `/oauth/*` i `/api/dostep/*` (pod adresem wystawcy).
2. Konta przeniesione do Home z zachowaniem identyfikatorów (`przeniesienie_kont`), by `sub` zgadzał się z powiązaniami `external_identities` w bazie Sync.
3. Klucz aplikacji `nexus-one` w Home; wiersz `NEXUS_HOME_APP_KEY=…` w `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/<etap>.env` (`root:danaco-official 0640`).
4. W `<etap>.env` zmiana `NEXUS_ISSUER` → `NEXUS_HOME_ISSUER`, usunięcie `WEBAUTHN_RP_ID`.
5. Wersja z `main` (`zbuduj.sh nexus-one`, migracje bez zmian) wypchnięta na etap.
6. Staging: test dymny z `nexus-staging-smoke.py`; dopiero potem production.

Sesje Chromium kont niepowiązanych z Home kończą się przy najbliższym odświeżeniu (około 10 minut); osoba loguje się w przeglądarce kontem Home, a dane Sync wracają do niej przez powiązanie po potwierdzonym
adresie e-mail. Sync dostaje usunięcia kont od Home na `POST /wewnetrzne/konta/<sub>/usun` (sekret `SYNC_SEKRET_PLIK`): Home kolejkuje je przy usunięciu konta (`nexus_home/konta.py`, `sync_usuwanie.py`,
polecenie `nexus-home-cli usuwanie-sync`). Pełny przebieg na stagingu nie został sprawdzony na żywo.

## Sprzątanie
Pliki `obrazy.env` i `obrazy.id` należą do wersji wydania, nie do repozytorium; stare wersje i obrazy usuwa `sprzataj.sh nexus-one --wykonaj` (kosz). Katalogu danych etapu (`postgres`, `update`) nie usuwa się bez polecenia
właściciela; kopii zapasowych nie ma ([Runbook usług](../../docs/runbook.md)).

---

*Koniec dokumentu. infrastruktura/deploy/stos — Stos etapu i wydania — Nawigacja, wersja 1.0, 2026-10-12.*

---
*Nexus One — Przeglądarka internetowa z asystentem Nexus · v1.0 · status Deweloperski*
*© 2025–2026 Danaco Holding Group Sp. z o.o. Wszelkie prawa zastrzeżone — Dariusz Naharnowicz.*
*Warunki korzystania: [Licencja produktu](../../../LICENSE). Kontakt: support@danaco-group.pl*
