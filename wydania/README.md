<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Wydania aplikacji Nexus 1.0

## Cel

Jeden zestaw skryptów wydań dla wszystkich aplikacji Nexus 1.0: budowa wersji, staging
(test end-to-end), production, cofnięcie, sprzątanie. Etapy nazywają się `staging` i `production`;
dawne nazwy `przedsionek` i `produkcja` są nadal przyjmowane jako argumenty. Aplikację wybiera pierwszy argument,
a jej ustawienia leżą w `<aplikacja>.conf`.

## Kto korzysta

Operator wydań (konto `danaco-official`, promocje przez `sudo`) i sesje Danaco Code CLI prowadzące wydania.
Jednostki systemd aplikacji czytają dowiązania `environments/production/<aplikacja>/current`
i `environments/staging/<aplikacja>/current`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `uklad.sh` | konfiguracja aplikacji, układ katalogów, blokada etapów, haki domyślne | człowiek | tak |
| `zbuduj.sh` | budowa wersji w kopii do budowy (kontrola, artefakt, manifest, utwardzenie, twarde dowiązania) | człowiek | tak |
| `wypchnij.sh` | wersja na staging albo na production; po production tag `wydanie-<aplikacja>-<znacznik>` na commicie wersji | człowiek | tak |
| `cofnij.sh` | production na punkt przywracania `releases/<aplikacja>/rollback/N` | człowiek | tak |
| `sprzataj.sh` | usuwanie starych wersji (z hakiem aplikacji po usunięciu) i przycinanie dzienników promocji | człowiek | tak |
| `wersje.sh` | stan: staging, production, punkty przywracania, wersje | człowiek | tak |
| `kopia-budowy.sh` | czysta kopia repozytorium aplikacji (git worktree) do budowy; przed nią kontrola rozjazdu aplikacji z repozytorium wewnętrznym (`tools/sync-wewnetrzne sprawdz --rewizja`) | człowiek | tak |
| `dym.sh` | test dymny etapu po przeładowaniu | człowiek | tak |
| `e2e.sh` | testy E2E platformy na etapie (`testy-e2e/`); na stagingu warunek promocji na production | człowiek | tak |
| `nexus.conf` | ustawienia wydań aplikacji Nexus | człowiek | tak |
| `nexus-home.conf` | ustawienia wydań aplikacji Nexus Home (instalacja etapów: `nexus-home/deploy/README.md` w tym repozytorium) | człowiek | tak |
| `nexus-one.conf` | ustawienia wydań usług serwerowych Nexus One: obrazy Docker i stos compose wersji (instalacja etapów: `nexus-one/infrastruktura/deploy/stos/README.md` w tym repozytorium) | człowiek | tak |
| `nexus-mail.conf` | ustawienia wydań Nexus Mail: obrazy Docker i stos Compose wersji (instalacja etapów: `nexus-mail/infrastruktura/deploy/stos/README.md` w tym repozytorium) | człowiek | tak |
| `wydanie-nexus-1.0.sh` | fazy listy kroków wydania Nexus 1.0 dla sesji z prawami roota (rozdział „Lista kroków wydania Nexus 1.0”) | człowiek | tak |
| `COFNIECIE-PO-MIGRACJI.md` | cofnięcie wersji po migracji schematu bazy (Nexus, Nexus Home, Nexus Mail, Nexus One) | człowiek | tak |
| `testy/` | testy skryptów na aplikacji próbnej (pytest, `danaco-quality-check`) | człowiek | tak |

## Sprzątanie

Katalog nie zbiera plików roboczych. Wersje aplikacji sprząta `sprzataj.sh <aplikacja> --wykonaj`.

## Użycie

```bash
W=/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/wydania
NEXUS_KONTROLA_PELNA=1 NEXUS_PATH_USLUGI='…' $W/zbuduj.sh nexus   # wersja z origin/main, ostatni wiersz: znacznik
sudo $W/wypchnij.sh nexus staging                              # najnowsza wersja na staging + test dymny + E2E
sudo $W/wypchnij.sh nexus production                           # to, co na stagingu (E2E zielone), na production
$W/e2e.sh staging|production                                   # same testy E2E platformy
sudo $W/cofnij.sh nexus 1                                      # production na rollback/1
$W/wersje.sh nexus
$W/sprzataj.sh nexus [--ile N] [--wykonaj]
```

Staging służy wyłącznie testowi end-to-end: `wypchnij.sh … staging` po teście dymnym uruchamia
`e2e.sh staging` (inne polecenie: `WYDANIA_E2E`), a zielony wynik zapisuje znacznik wersji
w `staging/e2e-zielone` dzienników aplikacji. Po udanym teście wersja idzie na production bez okresu oczekiwania.
Na production trafia tylko wersja z gałęzi źródłowej, z pełną kontrolą (`kontrola=pelna` w `WYDANIE-ZRODLO`)
i z zielonymi testami E2E na stagingu; `--pilne` omija te warunki z wpisem w dzienniku.

Haki aplikacji wersji w oknie przywracania dostają zmienną `ETAP` w dawnej postaci (`przedsionek`, `produkcja`),
a obok niej `ETAP_EN` (`staging`, `production`); nowe haki powinny czytać `ETAP_EN`, jeśli jest ustawiona.

## Układ aplikacji

Ścieżki względem `KATALOG_PROJEKTU` (`/danaco-nexus/danaco-projects/danaco-nexus-1.0`):

| Ścieżka | Co |
|---|---|
| `repositories/danaco-nexus-1.0/<aplikacja>` | kod aplikacji: katalog w repozytorium projektu (monorepo), z którego powstają wersje |
| `releases/<aplikacja>/<znacznik>` | niezmienne wersje, nazwa `RRRR-MM-DD_GGMM_nr-N` (czas Europe/Warsaw) |
| `environments/staging/<aplikacja>/current` | dowiązanie do wersji na stagingu; obok `config/` i `data/` etapu |
| `environments/production/<aplikacja>/current` | dowiązanie do wersji na production; obok `config/` i `data/` etapu |
| `releases/<aplikacja>/rollback/1…20` | wersje sprzed bieżącej, 1 = ostatnia |
| `releases/<aplikacja>/rollback/bazowa` | wersja wybrana przez właściciela, poza listą; wystawia ją `wypchnij.sh <aplikacja> production <znacznik>` |
| `releases/<aplikacja>/rollback/.blokada` | blokada zmian etapów (flock) |
| `repositories/danaco-nexus-1.0/<aplikacja>/.logs/.kontrola.lock` | blokada budowy aplikacji (flock) i dane przyrostowych testów |
| `repositories/danaco-nexus-1.0/<aplikacja>/.tmp/budowa-<commit>` | kopia do budowy: worktree całego repozytorium, usuwana po budowie |
| `/etc/danaco/secrets/danaco-nexus-1.0/<aplikacja>/{staging,production}` | pliki `*.env` i sekrety etapów |
| `/danaco-nexus/danaco-services/logs/danaco-nexus-1.0/<aplikacja>/build/wydanie-<znacznik>.log` | dziennik budowy |
| `/danaco-nexus/danaco-services/logs/danaco-nexus-1.0/<aplikacja>/{staging,production}/promocje.log` | dzienniki promocji i cofnięć |
| `/danaco-nexus/danaco-services/logs/danaco-nexus-1.0/<aplikacja>/staging/e2e-zielone` | znacznik wersji z ostatnimi zielonymi testami E2E na stagingu |

Skrypty znają wyłącznie ten układ: projekt bez `releases/<aplikacja>` kończy skrypt błędem (kod 1).

Każda wersja ma `WYDANIE-COMMIT`, `WYDANIE-ZRODLO` (commit, gałąź źródłowa, `podglad`,
`kontrola=pelna|czesciowa|pominieta`), `WYDANIE-ZMIANY`, `WYDANIE-DATA` i `MANIFEST.sha256`.
Pliki identyczne z innymi wersjami są twardymi dowiązaniami (`hardlink --keep-oldest --ignore-time`).

## Wersje z obrazów Docker (Nexus One)

Wersja `nexus-one` to obrazy `nexus-account-api:<znacznik>` i `nexus-update-server:<znacznik>` oraz
katalog `releases/nexus-one/<znacznik>` ze stosem compose, ustawieniami publicznymi etapów, plikiem znacznika obrazów
(`obrazy.env`) i identyfikatorami obrazów (`obrazy.id`). Promocja i cofnięcie przestawiają dowiązanie etapu
i restartują `danaco-nexus-one@<etap>`, a ta jednostka uruchamia stos z wersji, na którą wskazuje etap — zmiana
znacznika obrazów to zmiana wersji. Sprzątanie usuwa obrazy usuniętych wersji (hak
`po_usunieciu_wersji_aplikacji`). Szczegóły: `nexus-one/infrastruktura/deploy/stos/README.md` w tym repozytorium.

## Konfiguracja `<aplikacja>.conf`

| Zmienna | Domyślnie | Co |
|---|---|---|
| `KATALOG_PROJEKTU` | — | katalog projektu z `repositories/`, `releases/` i `environments/` |
| `ELEMENT` | nazwa aplikacji | nazwa katalogu aplikacji w `releases/` i etapach |
| `KOD` | `REPOZYTORIUM_GLOWNE` | repozytorium z kodem aplikacji (monorepo) |
| `KATALOG_APLIKACJI` | — | dawny zapis `<projekt>/<element>`; wyznacza `KATALOG_PROJEKTU` i `ELEMENT` |
| `GALAZ_ZRODLOWA` | `origin/main` | gałąź, z której powstają wersje produkcyjne; bez zdalnego repozytorium np. `main` |
| `HAKI` | — | plik haków (ścieżka względem katalogu aplikacji) |
| `KOPIA_PODPIETE` | `()` | ścieżki katalogu aplikacji drzewa głównego dowiązywane w kopii do budowy (np. `.venv`) |
| `STAGING_UNITS`, `PRODUCTION_UNITS` | `()` | jednostki systemd przeładowywane po zmianie etapu (dawne nazwy `JEDNOSTKI_PRZEDSIONKA`, `JEDNOSTKI_PRODUKCJI` są nadal czytane) |
| `STAGING_URL`, `PRODUCTION_URL` | — | adresy w komunikatach (dawne nazwy `ADRES_PRZEDSIONKA`, `ADRES_PRODUKCJI` są nadal czytane) |
| `UTWARDZ` | `1` | wersja na własność root bez prawa zapisu (`sudo -n chown/chmod`) |
| `ILE_PUNKTOW` | `20` | liczba punktów przywracania |
| `SPRAWDZ_PLATFORME` | `0` | porównanie jednostek systemd i Caddy z `platforma/` przed promocją (ostrzeżenie) |
| `REPOZYTORIUM_GLOWNE` | to repozytorium | repozytorium projektu (`platforma/` do porównania, domyślny `KOD`) |
| `PREFIKS_REPOZYTORIUM` | nazwa aplikacji | katalog aplikacji w repozytorium (ścieżka względna); w nim stoi drzewo budowy |
| `PREFIKS_TAGU` | `wydanie-<aplikacja>-` | początek nazwy tagu wersji na produkcji w repozytorium |

## Haki aplikacji

Plik `HAKI` definiuje funkcje bash; brakujące mają wartości domyślne z `uklad.sh`. Przy budowie
haki pochodzą z drzewa budowy, przy promocji, cofnięciu, teście dymnym i sprzątaniu — z wersji
(zapasowo z gałęzi źródłowej, gdy wersja ich nie ma).

| Funkcja | Kiedy | Domyślnie |
|---|---|---|
| `przygotuj_kopie_aplikacji KATALOG` | po założeniu kopii do budowy | nic |
| `sprawdz_parametry_aplikacji` | przed kontrolą; brak parametru = `exit 2` | nic |
| `odcisk_aplikacji` | odcisk źródeł przed kontrolą i po niej | suma plików śledzonych |
| `zbuduj_aplikacji` | kontrola i budowa; ustawia `RODZAJ_KONTROLI` | `danaco-quality-check <kopia> --full` |
| `podpowiedz_zmian_aplikacji ZMIENIONE` | gdy kontrola zmieniła pliki śledzone | brak |
| `artefakt_aplikacji KATALOG` | skład wersji | `git archive HEAD` |
| `kontrole_etapu_aplikacji ZNACZNIK` | przed wystawieniem na `$ETAP` | nic |
| `przed_przelaczeniem_aplikacji ZNACZNIK` | tuż przed przełączeniem produkcji | nic |
| `po_przelaczeniu_aplikacji ZNACZNIK` | po przełączeniu etapu `$ETAP` i restarcie jego jednostek, także po cofnięciu (np. przeładowanie serwera Caddy); porażka jak nieudany test dymny | nic |
| `dym_aplikacji ETAP` | test dymny po aktywnych jednostkach | nic |
| `po_usunieciu_wersji_aplikacji ZNACZNIK` | po usunięciu wersji przez `sprzataj.sh --wykonaj` (np. obrazy Docker wersji); błąd to ostrzeżenie | nic |

## Zmienne środowiska

`WYDANIA_CZEKAJ_S` (oczekiwanie na blokadę etapów, 900 s), `WYDANIA_UTWARDZ=0`,
`WYDANIA_KOSZ_RM`, `WYDANIA_PROMOCJE_DNI` (90),
`WYDANIA_JEDNOSTKI_SYSTEMD`, `WYDANIA_CADDY_WITRYNY`, `WYDANIA_SERWER` (`ns341156`),
`WYDANIA_KONFIGURACJA` (katalog konfiguracji), `DZIENNIKI_WYDAN`, `KONTROLA_LOCK`, `DYM_LIMIT_S` (60),
`WYDANIA_E2E` (polecenie testów E2E zamiast `e2e.sh`, np. atrapa w testach).

## Lista kroków wydania Nexus 1.0 (sesja z prawami roota)

Kroki wykonuje Danaco Official (sesja z `sudo`) programem
`/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/wydania/wydanie-nexus-1.0.sh`.
Każda faza ma warunek przejścia (znacznik poprzedniej fazy w `/var/lib/danaco/wydanie-nexus-1.0/<faza>.ok`),
dziennik `/var/log/danaco/wydanie-nexus-1.0/<data>-<faza>.log` i kod wyjścia 0 albo 1. `--sucho` wypisuje
polecenia i wymagane znaczniki bez wykonania.

| Nr | Faza | Wymaga | Działanie | Warunek przejścia | Powrót |
|---|---|---|---|---|---|
| 1 | `stan` | — | repozytorium główne i wewnętrzne na `main` bez zmian, `sync-wewnetrzne sprawdz`, commity przed `origin/main`, jednostki `danaco-nexus*` w stanie failed | repozytoria czyste | brak zmian |
| 2 | `konfiguracja` | `stan` | gałąź `pw/p2-jedno-zrodlo` scalona do `main` repozytorium `/danaco-nexus/danaco-config` (scala Danaco Official), `danaco-server-config/tests/danaco-config-tests`, `renderuj.py --sprawdz`, `danaco-config-deploy --check`, `--deploy`, `--check`, `caddy validate --config /etc/caddy/Caddyfile`, `systemctl reload danaco-caddy` | dokumenty witryny 200, `update/healthz` 200, brak jednostek Nexusa w stanie failed | `git -C /danaco-nexus/danaco-config revert <scalenie>`, `danaco-config-deploy --deploy`, `systemctl reload danaco-caddy` |
| 3 | `sekrety` | `konfiguracja` | obecność, prawa (bez dostępu dla innych) i konto plików w `/etc/danaco/secrets/danaco-nexus-1.0`; wartości nie są czytane | wszystkie pliki wymagane obecne | uzupełnienie plików przez skrypty `zapisz-*` elementów |
| 4 | `wydanie nexus-accounts` | `sekrety` | `zbuduj.sh nexus-accounts --ref <origin/main>`, `wypchnij.sh nexus-accounts staging`, `wypchnij.sh nexus-accounts production` (wymaga `wydania/nexus-accounts.conf`) | test dymny i E2E stagingu, jednostki production nie są failed | `cofnij.sh nexus-accounts 1` |
| 5 | `wydanie nexus-home` | `wydanie-nexus-accounts` | jak w kroku 4 dla Nexus Home | jak w kroku 4 | `cofnij.sh nexus-home 1` |
| 6 | `wydanie nexus` | `wydanie-nexus-home` | jak w kroku 4 dla Nexusa | jak w kroku 4 | `cofnij.sh nexus 1` |
| 7 | `poczta-host` | `wydanie-nexus` | plan hosta serwera poczty: `nexus/deploy/poczta/instaluj.sh`, `zastosuj.sh --sprawdz`, `zastosuj.sh --recovery --start` | `danaco-mail-server.service` aktywna, porty 25, 465, 587, 993 | plan hosta (`nexus/deploy/poczta/README.md`) |
| 8 | `wydanie nexus-mail` | `wydanie-nexus`, `poczta-host` | jak w kroku 4 dla Nexus Mail; włączenie `danaco-nexus-mail@staging` i `@production` wynika z `enabled.tsv` repozytorium konfiguracji (krok 2) | jak w kroku 4 | `cofnij.sh nexus-mail 1` |
| 9 | `wydanie nexus-one` | `wydanie-nexus-mail` | jak w kroku 4 dla usług serwerowych Nexus One | jak w kroku 4 | `cofnij.sh nexus-one 1` |
| 10 | `dns-odkrywanie` | `poczta-host` | `platforma/domeny/ustaw-dns.py --etap odkrywanie --sprawdz`; zmiana tylko z `--wykonaj` | `--sprawdz` kod 0 po zmianie | rekordy poprzednie z `--sprawdz` |
| 11 | `stripe-proba`, `stripe-wykonaj --potwierdzam <skrót>` | `wydanie-nexus-home` | `nexus-home-cli.sh produkcja subskrypcje-brutto` (lista i skrót sha256), wykonanie po przeglądzie, `platnosci kontrola` | skrót zgodny z listą, kontrola płatności kod 0 | `stripe-cofnij --wykonaj` |
| 12 | `konta-startowe` | `wydanie-nexus-home`, `wydanie-nexus-mail` | `nexus-home-cli.sh produkcja konta-startowe` | pliki haseł 0600 | usunięcie kont w panelu Nexus Home |
| 13 | `zamkniecie` | `wydanie-nexus-one`, `konfiguracja` | `danaco-config-deploy --check`, `renderuj.py --sprawdz`, brak jednostek Nexusa w stanie failed, zapis `/etc/danaco/platforma-zainstalowana` | wszystkie kontrole kod 0 | — |

Wysyłka repozytorium głównego nie należy do skryptu: po przeglądzie `git log origin/main..main` wykonuje się
`sudo danaco-git-push /danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0 origin main`.
Przeglądarka Nexus One (budowa Chromium, próby na urządzeniach) i strona pobierania nie należą do skryptu.
Cofnięcie wersji po migracji schematu opisuje `wydania/COFNIECIE-PO-MIGRACJI.md`.

Testy skryptu: `pytest -n 4 wydania/testy/test_wydanie_nexus.py` (tryb `--sucho` i odmowy bez znaczników).
