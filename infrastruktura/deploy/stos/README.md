# Usługi Nexus One na danaco-nexus: stos etapu i wydania

Jeden stos Docker Compose na etap (przedsionek, produkcja): fasada konta/Gaia z wymianą tokenu, serwer Sync
i serwer aktualizacji z listą zagrożeń. Wydania jak w całym Nexus 1.0: wspólne skrypty
`repozytorium/wydania` z konfiguracją `nexus-one.conf` i hakami `../wydania/aplikacja.sh`.

| Etap | Konto/Gaia + wymiana tokenu | Sync | Aktualizacje + lista zagrożeń |
|---|---|---|---|
| produkcja (wystawca `https://danaco-nexus.pl`) | `https://api.danaco-nexus.pl/nexus-one2/konto` → :8990 | `…/nexus-one2/sync` → :8991 | `…/nexus-one2/update` → :8992 |
| przedsionek (wystawca `https://test.danaco-nexus.pl`) | `https://test.danaco-nexus.pl/nexus-one2/konto` → :8980 | `…/nexus-one2/sync` → :8981 | `…/nexus-one2/update` → :8982 |

Prefiks `/nexus-one2` w adresach publicznych zostaje: jest wkompilowany w wydane przeglądarki
(`przegladarka/build/config/nexus_services.gni`, `build/args/staging.gni`, `patches/080-updater.patch`).
Trasy Caddy (`repozytorium/platforma/caddy`, fragment `danaco-nexus-one2`) zdejmują prefiks; brama zwraca 404
na `/nexus-one2/sync/wewnetrzne/*`.

## Wersja

Wersja to obrazy `nexus-account-api:<znacznik>` i `nexus-update-server:<znacznik>` (znacznik
`RRRR-MM-DD_GGMM_nr-N`, etykiety `pl.danaco.nexus-one.wydanie` i `pl.danaco.nexus-one.commit`) oraz katalog
`/danaco-nexus/danaco-projects/danaco-nexus-1.0/releases/nexus-one/<znacznik>`:

| Ścieżka w wersji | Co |
|---|---|
| `infrastruktura/deploy/stos/compose.yaml`, `stack.sh` | stos i jego uruchomienie (`stack.sh <etap> up\|stop\|down\|threats\|ps\|config`) |
| `infrastruktura/deploy/stos/<etap>.env` | ustawienia publiczne etapu (porty, wystawca, katalog danych) |
| `infrastruktura/deploy/stos/obrazy.env` | obrazy wersji dla compose (`NEXUS_ONE_OBRAZ_KONTO`, `NEXUS_ONE_OBRAZ_AKTUALIZACJE`) |
| `infrastruktura/deploy/stos/obrazy.id` | identyfikatory obrazów z budowy; promocja odmawia, gdy znacznik wskazuje inny obraz |
| `infrastruktura/deploy/wydania/aplikacja.sh` | haki wydań: bramka, obrazy, kontrole etapu, test dymny, sprzątanie obrazów |
| `infrastruktura/e2e/nexus-staging-smoke.py` | test przez bramę z kontem testowym (część testu dymnego) |
| `WYDANIE-*`, `MANIFEST.sha256` | źródło, bramka i sumy plików (wspólne skrypty) |

Bramka budowy (`zbuduj.sh nexus-one`): `pnpm install --frozen-lockfile`, lint, typy i testy z progami pokrycia
(jednostkowe i integracyjne z kontenerami PostgreSQL i Valkey) w `sync/` i `infrastruktura/update-server/`,
`shellcheck` i `shfmt` skryptów `infrastruktura/deploy`, składnia testu przez bramę, `docker compose config` obu
etapów; potem budowa obu obrazów. Konto budujące musi mieć dostęp do Dockera (grupa `docker`).

Kontenery `account-api` i `account-sync` mają kontrolę zdrowia (`/health/ready`, co 30 s), tak jak `postgres`, `valkey`
i `update-server` (w jego obrazie); niezdrowy kontener widać w `docker ps` i w sondach platformy. Jednostka
`Type=oneshot` nie zmienia stanu po upadku kontenera, więc alarm o niedziałającym adresie wysyła platforma (`danaco-sondy`).

Jednostka `nexus-one@<etap>` uruchamia `stack.sh` z wersji, na którą wskazuje etap
(`produkcja/biezaca`, `przedsionek/wersja`). Promocja (`wypchnij.sh`) i cofnięcie (`cofnij.sh`) przestawiają
dowiązanie i restartują jednostkę, więc zmiana obrazów etapu to zawsze zmiana wersji. Projekt compose:
`nexus-one-<etap>`, kontenery `nexus-one-<etap>-<usługa>-1`.

Test dymny po restarcie (`dym.sh nexus-one <etap>`): `/health/ready` konta i Sync (baza i Valkey), `/healthz`
serwera aktualizacji, klucze `/.well-known/jwks.json`, kontenery na obrazach wersji, a gdy jest plik konta
testowego `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/<etap>-konto-testowe.env` — `nexus-staging-smoke.py` przez bramę.
Brak pliku to ostrzeżenie (`NEXUS_ONE_DYM_KONTO_WYMAGANE=1` robi z niego błąd), `NEXUS_ONE_DYM_E2E=0` pomija test
przez bramę. Na produkcji nieudany test dymny cofa wersję do `przywracanie/1`.

```bash
W=/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/wydania
$W/zbuduj.sh nexus-one                       # wersja z main; ostatni wiersz: znacznik
sudo $W/wypchnij.sh nexus-one przedsionek    # test dymny przedsionka
sudo $W/wypchnij.sh nexus-one produkcja      # po teście end-to-end, od razu
sudo $W/cofnij.sh nexus-one 1                # produkcja na przywracanie/1
$W/wersje.sh nexus-one
$W/sprzataj.sh nexus-one --wykonaj           # usuwa też obrazy usuniętych wersji
```

Dzienniki: `/danaco-nexus/danaco-services/logs/danaco-nexus-1.0/nexus-one/{budowa,przedsionek,produkcja}`.

## Instalacja etapu

| Co | Gdzie |
|---|---|
| jednostki | `nexus-one@.service`, `nexus-one-zagrozenia@.service`, `nexus-one-zagrozenia@.timer` z tego katalogu w `/etc/systemd/system` (`sudo install -m 0644`), włączone `nexus-one@<etap>` i `nexus-one-zagrozenia@<etap>.timer` (lista zagrożeń codziennie o 03:20) |
| kontrola Chromium (nie jest etapem) | Jednostki `nexus-one-chromium.service` i `nexus-one-chromium.timer` należą do platformy: szablony w `platforma/jednostki/szablony/` repozytorium `danaco-nexus-1.0` (konto bez uprawnień administratora, `OnFailure=` z alarmem, skrypt z ustalonej ścieżki repozytorium przeglądarki), instalacja `platforma/jednostki/instaluj.sh`, potem włączony tylko timer. Dwa razy na dobę (06:10 i 18:10) uruchamia `przegladarka/scripts/update-chromium.py check`. Wyjście 10 (są nowsze wydania, żaden termin nie minął) to wpis w dzienniku, wyjście 11 (termin minął: 7 dni dla nowej wersji głównej, 48 godzin dla łatek bezpieczeństwa) kończy jednostkę błędem i uruchamia alarm. Szablony czekają w gałęzi `brama-niezawodnosc` tego repozytorium na scalenie i nie są zainstalowane (ADR-0058) |
| sekrety etapu | `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/<etap>.env` (`root:admin 0640`): `POSTGRES_PASSWORD`, `NEXUS_KEK`, `NEXUS_HOME_APP_KEY` |
| klucze | `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/cup-2.pem` (CUP; publiczny w `nexus_cup_public_key` przeglądarki), `gpg/` i `gpg-odcisk` (OpenPGP repozytoriów pakietów, publiczny `../../update-server/nexus-one-pakiety.asc`), `crx-wydania.der` (ADR-0050); `root:admin 0640` |
| dane etapu | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/<production|staging>/nexus-one/data/{postgres,update}` |
| konto testowe (opcjonalnie) | `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/<etap>-konto-testowe.env` (`NEXUS_ONE_TEST_ADRES`, `_EMAIL`, `_HASLO`, na przedsionku `_BASIC_UZYTKOWNIK`, `_BASIC_HASLO`, na produkcji `NEXUS_ONE_TEST_USLUGI=https://api.danaco-nexus.pl`) |


## Usuwanie danych Sync i pakiety

- Usuwanie danych Sync kont usuniętych w Nexusie (`POST 127.0.0.1:<port Sync>/wewnetrzne/konta/<sub>/usun`,
  karta 64 audytu 03.10.2026): kontener Sync montuje kopię sekretu `SYNC_SEKRET_PLIK`
  (`/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/sync-sekret`, w przedsionku `sync-sekret-test`; `root:nexus-one-sync` 0640, grupa
  `SYNC_SEKRET_GID` dołączana do kontenera). Sekret jest czytany przy starcie: po
  `deploy/nexus-one/sekret-sync.sh rotuj` w repozytorium Nexusa `sudo systemctl restart nexus-one@<etap>`.
- Zdarzenia konta Home (`POST 127.0.0.1:<port Sync>/wewnetrzne/zdarzenia-konta`, nagłówek `X-Nexus-Sekret`; usunięcie
  konta, dane ponad plan bezpłatny, ADR-0070 i ADR-0071) mają osobny sekret: kontener Sync montuje kopię pliku Home
  `sekrety/zdarzenia-sync` spod `ZDARZENIA_KONTA_SEKRET_PLIK` (`…/nexus-one/zdarzenia-konta-sekret`, w przedsionku
  `zdarzenia-konta-sekret-test`; ta sama grupa `SYNC_SEKRET_GID`, prawa 0640) i czyta go przy starcie jako
  `ZDARZENIA_KONTA_SEKRET_FILE`. Plik trzeba założyć przed pierwszym uruchomieniem stosu (`docker compose` nie ruszy bez
  niego), wartość ta sama co w Home; po rotacji `sudo systemctl restart nexus-one@<etap>`.
## Wydanie przeglądarki: katalogi i skrypty

Jedna ścieżka dla każdego pliku. Artefakty obu etapów leżą w jednym katalogu
`/danaco-nexus/danaco-projects/danaco-nexus-1.0/releases/nexus-one/repo` (zmienna `NEXUS_ONE_REPO_DIR`), który
`compose.yaml` montuje tylko do odczytu jako `/repo`; serwer aktualizacji wystawia go pod `<adres usług>/repo/`.
Katalog nie należy do wersji stosu. Katalog wydań Omaha jest osobny dla etapu: `<DATA_DIR>/update/releases.json`
(`RELEASES_FILE: /data/releases.json`), czyli `environments/staging|production/nexus-one/data/update/releases.json`.
Nowe wydanie trafia najpierw do katalogu przedsionka, po kontroli do katalogu produkcji.

| Plik | Co | Kto zapisuje |
|---|---|---|
| `repo/dists`, `repo/pool`, `repo/rpm`, `repo/nexus-one.asc`, `repo/nexus-one.repo` | repozytoria apt i dnf podpisane kluczem pakietów | `../publish-packages.sh` |
| `repo/linux/nexus-one-<wersja>-amd64.tar.xz` | archiwum Linux | `../publish-packages.sh` |
| `repo/windows/NexusOneSetup.exe`, `repo/windows/SHA256SUMS-win-x64` | stały adres pobierania Windows (metainstalator aktualizatora); kopia zapisywana wyłącznie przy wydaniu na produkcję | `../publish-windows.sh produkcja` |
| `repo/windows/<etap>/NexusOneSetup.exe`, `NexusOne-<wersja>-win-x64.exe`, `SHA256SUMS-win-x64` | metainstalator, pełny instalator i sumy danego etapu (`przedsionek` albo `produkcja`) | `../publish-windows.sh` |
| `repo/windows/<etap>/nexus-one-<wersja>-win-x64.crx3` | pakiet CRX3 pobierany przez aktualizator etapu (adres w katalogu Omaha etapu) | `../publish-windows.sh` |
| `repo/wydania.json` | wykaz pobrań dla strony produktu (wersje, sumy SHA-256, adresy, zmiany dla użytkownika) | oba skrypty (`katalog-wydan.py`) |

Etapy dzielą katalog `repo/`, dlatego pliki Windows mają podkatalog etapu: wydanie na przedsionek nie nadpisuje
stałego adresu pobierania ani instalatora produkcji. Wykaz `wydania.json` (zapisywany tylko na produkcji) wskazuje
`repo/windows/NexusOneSetup.exe` i `repo/windows/produkcja/NexusOne-<wersja>-win-x64.exe`. Strona Home czyta adresy z kopii
wykazu (`strona/pobieranie/nexus-one.json`, krok 5 niżej), więc nowe adresy trafiają tam z kopią i sama strona nie ma adresów
do zmiany; plików Home nie edytowano.

Adresy publiczne (produkcja): `https://api.danaco-nexus.pl/nexus-one2/update/repo/…`. Prefiks `/nexus-one2` zostaje:
jest wkompilowany w wydane przeglądarki, a nazwa pliku instalatora go nie dotyczy, więc plik nie ma już członu „2”.

Kolejność wydania (każdy krok przez właściciela, żaden nie jest wykonywany w ramach prac nad kodem):
1. Budowa wersji `linux-x64` i `win-x64`, pakowanie: `przegladarka/scripts/package.sh linux-x64 ../dist`,
   `przegladarka/scripts/package-windows.sh [--require-signature] ../dist` (podpis Authenticode, gdy jest certyfikat).
2. Linux: `../publish-packages.sh ../../dist` (apt, dnf, archiwum, wpis w `wydania.json`).
3. Windows na przedsionek: `../publish-windows.sh przedsionek ../../dist/windows`; sprawdzenie w maszynie Windows
   (instalacja `NexusOneSetup.exe`, potem aktualizacja poprzedniej wersji do nowej przez `updater --wake`, CUP).
4. Windows na produkcję: `../publish-windows.sh produkcja ../../dist/windows` (zapisuje też `wydania.json`).
5. Strona produktu: skopiowanie `repo/wydania.json` do `strona/pobieranie/nexus-one.json` w repozytorium Nexus Home
   (ścieżka spoza `/nexus-one/*`, bo brama przedsionka odpowiada tam 404) i wydanie Home. Dopóki wykaz jest pusty, strona pokazuje pobieranie jako niedostępne.

Wycofanie wydania Windows: w katalogu etapu ustaw `"pulled": true` we wpisie (ponowna publikacja tej wersji zachowuje znacznik) i wyślij `SIGHUP` do `nexus-one-<etap>-update-server-1`.

Jednorazowo klucz wydań CRX (ADR-0050):
`openssl genrsa 4096 | openssl pkcs8 -topk8 -nocrypt -outform DER -out /etc/danaco/secrets/danaco-nexus-1.0/nexus-one/crx-wydania.der`
(`root:admin 0640`). Podpis Authenticode: certyfikat PKCS#12 `authenticode.pfx` i plik hasła `authenticode-haslo` w tym
samym katalogu sekretów (`root:admin 0640`), gdy właściciel dostarczy certyfikat (`BLOCKERS.md`, B-05).

## Konta w Nexus Home (ADR-0051)
Konta prowadzi wyłącznie Nexus Home; stos tylko je weryfikuje i pyta o dostęp.

| Zmienna | Gdzie | Znaczenie |
|---|---|---|
| `NEXUS_HOME_ISSUER` | `<etap>.env` (dawniej `NEXUS_ISSUER`) | wystawca Home: `https://danaco-nexus.pl` (produkcja), `https://test.danaco-nexus.pl` (przedsionek) |
| `NEXUS_HOME_API_URL` | `<etap>.env`, opcjonalnie | adres `/api/dostep/*`, gdy wystawca nie jest osiągalny z hosta; domyślnie wystawca |
| `NEXUS_HOME_APP_KEY` | `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/<etap>.env` (sekret, `nxa_…`) | klucz aplikacji Nexus One z `nexus-home-cli klucz-aplikacji nexus-one`; bez niego `docker compose` nie ruszy |
| `NEXUS_HOME_JWKS_URL`, `NEXUS_HOME_CLIENT_IDS` | nie ustawiane | domyślnie `<wystawca>/.well-known/jwks.json` i `nexus-one-desktop,nexus-one-android` |

Usunięte z konfiguracji: `WEBAUTHN_RP_ID` (plik publiczny), `CSRF_SECRET` (plik sekretów — wiersz można zostawić,
nic go nie czyta), poczta, portal i adresy usług Cloud/asystenta (zaszyte w compose).

Kolejność wdrożenia etapu:
1. Nexus Home działa na etapie, z `/.well-known/jwks.json`, `/oauth/*` i `/api/dostep/*` (pod adresem wystawcy).
2. Konta przeniesione do Home z zachowaniem identyfikatorów (`przeniesienie_kont`), by `sub` zgadzał się z
   powiązaniami `external_identities` w bazie Sync.
3. Klucz aplikacji `nexus-one` w Home; wiersz `NEXUS_HOME_APP_KEY=…` w `/etc/danaco/secrets/danaco-nexus-1.0/nexus-one/<etap>.env`
   (`root:admin 0640`).
4. W `<etap>.env` zmiana `NEXUS_ISSUER` → `NEXUS_HOME_ISSUER`, usunięcie `WEBAUTHN_RP_ID`.
5. Wersja z `main` (`zbuduj.sh nexus-one`, migracje bez zmian) wypchnięta na etap.
6. Przedsionek: test dymny z `nexus-staging-smoke.py`; dopiero potem produkcja.
Sesje Chromium kont niepowiązanych z Home kończą się przy najbliższym odświeżeniu (ok. 10 min); osoba loguje się
w przeglądarce kontem Home, a dane Sync wracają do niej przez powiązanie po potwierdzonym adresie e-mail.
Sync dostaje usunięcia kont od Home na `POST /wewnetrzne/konta/<sub>/usun` (sekret `SYNC_SEKRET_PLIK`): Home kolejkuje
je przy usunięciu konta (`nexus_home/konta.py`, `sync_usuwanie.py`, polecenie `nexus-home-cli usuwanie-sync`).
Pełny przebieg na przedsionku nie został sprawdzony na żywo.
