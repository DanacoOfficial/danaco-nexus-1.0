# Wydania aplikacji Nexus 1.0

## Cel

Jeden zestaw skryptów wydań dla wszystkich aplikacji Nexus 1.0: budowa wersji, przedsionek
(test end-to-end), produkcja, cofnięcie, sprzątanie. Aplikację wybiera pierwszy argument,
a jej ustawienia leżą w `<aplikacja>.conf`.

## Kto korzysta

Operator wydań (konto `admin`, promocje przez `sudo`) i sesje Claude prowadzące wydania.
Jednostki systemd aplikacji czytają dowiązania `produkcja/biezaca` i `przedsionek/wersja`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `uklad.sh` | konfiguracja aplikacji, układ katalogów, blokada etapów, haki domyślne | człowiek | tak |
| `zbuduj.sh` | budowa wersji w kopii do budowy (bramka, artefakt, manifest, utwardzenie, twarde dowiązania) | człowiek | tak |
| `wypchnij.sh` | wersja do przedsionka albo na produkcję; po produkcji tag i `git subtree pull` do tego repozytorium | człowiek | tak |
| `cofnij.sh` | produkcja na punkt przywracania `przywracanie/N` | człowiek | tak |
| `sprzataj.sh` | usuwanie starych wersji (z hakiem aplikacji po usunięciu) i przycinanie dzienników promocji | człowiek | tak |
| `wersje.sh` | stan: przedsionek, produkcja, punkty przywracania, wersje | człowiek | tak |
| `kopia-budowy.sh` | czysta kopia repozytorium aplikacji (git worktree) do budowy | człowiek | tak |
| `dym.sh` | test dymny etapu po przeładowaniu | człowiek | tak |
| `migracja-ukladu.sh` | jednorazowe przeniesienie aplikacji z dawnego układu (`produkcja/poprzednie`, `produkcja/bazowa`, `kontrola/`) na układ tych skryptów; bez `--wykonaj` tylko plan | człowiek | tak |
| `e2e.sh` | testy E2E platformy na etapie (`testy-e2e/`); w przedsionku warunek promocji na produkcję | człowiek | tak |
| `nexus.conf` | ustawienia wydań aplikacji Nexus | człowiek | tak |
| `nexus-home.conf` | ustawienia wydań aplikacji Nexus Home (instalacja etapów: `nexus-home/kod/deploy/README.md`) | człowiek | tak |
| `nexus-witryna.conf` | ustawienia wydań witryny Nexusa (`nexus.danaco-nexus.pl`): kod w `nexus/kod/witryna`, haki `witryna/wydania/aplikacja.sh` | człowiek | tak |
| `nexus-one.conf` | ustawienia wydań usług serwerowych Nexus One: obrazy Docker i stos compose wersji (instalacja etapów: `nexus-one/kod/infrastruktura/deploy/stos/README.md`) | człowiek | tak |
| `nexus-mail.conf` | ustawienia wydań Nexus Mail: obrazy Docker i stos Compose wersji (instalacja etapów: `nexus-mail/kod/infrastruktura/deploy/stos/README.md`) | człowiek | tak |
| `testy/` | testy skryptów na aplikacji próbnej (pytest, `bramka`) | człowiek | tak |

## Sprzątanie

Katalog nie zbiera plików roboczych. Wersje aplikacji sprząta `sprzataj.sh <aplikacja> --wykonaj`.

## Użycie

```bash
W=/danaco-projects/danaco-nexus-1.0/repozytorium/wydania
NEXUS_BRAMKA_PELNA=1 NEXUS_PATH_USLUGI='…' $W/zbuduj.sh nexus   # wersja z origin/main, ostatni wiersz: znacznik
sudo $W/wypchnij.sh nexus przedsionek                          # najnowsza wersja do przedsionka + test dymny + E2E
sudo $W/wypchnij.sh nexus produkcja                            # to, co w przedsionku (E2E zielone), na produkcję
$W/e2e.sh przedsionek|produkcja                                # same testy E2E platformy
sudo $W/cofnij.sh nexus 1                                      # produkcja na przywracanie/1
$W/wersje.sh nexus
$W/sprzataj.sh nexus [--ile N] [--wykonaj]
```

Przedsionek służy wyłącznie testowi end-to-end: `wypchnij.sh … przedsionek` po teście dymnym uruchamia
`e2e.sh przedsionek` (inne polecenie: `WYDANIA_E2E`), a zielony wynik zapisuje znacznik wersji
w `przedsionek/e2e-zielone` dzienników aplikacji. Po udanym teście wersja idzie na produkcję bez okresu oczekiwania.
Na produkcję trafia tylko wersja z gałęzi źródłowej, z pełną bramką (`bramka=pelna` w `WYDANIE-ZRODLO`)
i z zielonymi testami E2E w przedsionku; `--pilne` omija te warunki z wpisem w dzienniku.

## Układ aplikacji

| Ścieżka | Co |
|---|---|
| `<KATALOG_APLIKACJI>/kod` | repozytorium aplikacji |
| `<KATALOG_APLIKACJI>/wersje/<znacznik>` | niezmienne wersje, nazwa `RRRR-MM-DD_GGMM_nr-N` (czas Europe/Warsaw) |
| `<KATALOG_APLIKACJI>/przedsionek/wersja` | dowiązanie do wersji w przedsionku |
| `<KATALOG_APLIKACJI>/produkcja/biezaca` | dowiązanie do wersji na produkcji |
| `<KATALOG_APLIKACJI>/przywracanie/1…20` | wersje sprzed bieżącej, 1 = ostatnia |
| `<KATALOG_APLIKACJI>/przywracanie/bazowa` | wersja wybrana przez właściciela, poza listą; wystawia ją `wypchnij.sh <aplikacja> produkcja <znacznik>` |
| `<KATALOG_APLIKACJI>/przywracanie/.blokada` | blokada zmian etapów (flock) |
| `<kod>/.logs/.bramka.lock` | blokada budowy (flock) i dane przyrostowych testów aplikacji |
| `/danaco-services/logs/danaco-nexus-1.0/<aplikacja>/budowa/wydanie-<znacznik>.log` | dziennik budowy |
| `/danaco-services/logs/danaco-nexus-1.0/<aplikacja>/{przedsionek,produkcja}/promocje.log` | dzienniki promocji i cofnięć |
| `/danaco-services/logs/danaco-nexus-1.0/<aplikacja>/przedsionek/e2e-zielone` | znacznik wersji z ostatnimi zielonymi testami E2E w przedsionku |

Dawne punkty cofnięcia (`produkcja/poprzednie/N`, `produkcja/bazowa`) przenosi do `przywracanie/`
jednorazowo `migracja-ukladu.sh <aplikacja> --wykonaj` (bez `--wykonaj` pokazuje plan); dopóki
istnieją, `wypchnij.sh`, `cofnij.sh` i `sprzataj.sh` odmawiają.

Każda wersja ma `WYDANIE-COMMIT`, `WYDANIE-ZRODLO` (commit, gałąź źródłowa, `podglad`,
`bramka=pelna|czesciowa|pominieta`), `WYDANIE-ZMIANY`, `WYDANIE-DATA` i `MANIFEST.sha256`.
Pliki identyczne z innymi wersjami są twardymi dowiązaniami (`hardlink --keep-oldest --ignore-time`).

## Wersje z obrazów Docker (Nexus One)

Wersja `nexus-one` to obrazy `nexus-account-api:<znacznik>` i `nexus-update-server:<znacznik>` oraz
katalog `wersje/<znacznik>` ze stosem compose, ustawieniami publicznymi etapów, plikiem znacznika obrazów
(`obrazy.env`) i identyfikatorami obrazów (`obrazy.id`). Promocja i cofnięcie przestawiają dowiązanie etapu
i restartują `nexus-one@<etap>`, a ta jednostka uruchamia stos z wersji, na którą wskazuje etap — zmiana
znacznika obrazów to zmiana wersji. Sprzątanie usuwa obrazy usuniętych wersji (hak
`po_usunieciu_wersji_aplikacji`). Szczegóły: `nexus-one/kod/infrastruktura/deploy/stos/README.md`.

## Witryna Nexusa

Aplikacja `nexus-witryna` to strona statyczna Astro z repozytorium Nexusa (`nexus/kod/witryna`);
wersje i etapy leżą w `nexus/witryna`. Wersja: `strona/` (katalog WWW), `caddy/witryna.caddy`
(fragment, który importuje brama `/etc/caddy/witryny/danaco-nexus-witryna.caddy`), `zrodla/`
(eksport treści portalu), `kontrola/` (raporty bramki), `WYDANIE-TRESCI` i haki. Bramka budowy:
cennik zgodny z aplikacją, odnośniki i mapa witryny, cele starych adresów, HTML (vnu), język
(LanguageTool, bramka i wyjątki portalu aplikacji), adresy na podglądzie Caddy (strona główna,
przekierowania 301, 404) i dostępność (axe). Jednostek nie ma: po zmianie etapu hak przeładowuje
bramę (`danaco-caddy`). Tagi `wydanie-witryny-<znacznik>` w repozytorium Nexusa; repozytorium główne
dostaje kod przy wydaniu aplikacji Nexus (`SCAL_DO_REPOZYTORIUM=0`). Parametry budowy:
`nexus/kod/witryna/wydania/aplikacja.sh`.

## Konfiguracja `<aplikacja>.conf`

| Zmienna | Domyślnie | Co |
|---|---|---|
| `KATALOG_APLIKACJI` | — | katalog z `kod`, `wersje`, `przedsionek`, `produkcja`, `przywracanie` |
| `KOD` | `$KATALOG_APLIKACJI/kod` | repozytorium aplikacji |
| `GALAZ_ZRODLOWA` | `origin/main` | gałąź, z której powstają wersje produkcyjne; bez zdalnego repozytorium np. `main` |
| `HAKI` | — | plik haków w repozytorium aplikacji (ścieżka względna) |
| `KOPIA_PODPIETE` | `()` | ścieżki drzewa głównego dowiązywane w kopii do budowy (np. `.venv`) |
| `JEDNOSTKI_PRZEDSIONKA`, `JEDNOSTKI_PRODUKCJI` | `()` | jednostki systemd przeładowywane po zmianie etapu |
| `ADRES_PRZEDSIONKA`, `ADRES_PRODUKCJI` | — | adresy w komunikatach |
| `UTWARDZ` | `1` | wersja na własność root bez prawa zapisu (`sudo -n chown/chmod`) |
| `ILE_PUNKTOW` | `20` | liczba punktów przywracania |
| `SPRAWDZ_PLATFORME` | `0` | porównanie jednostek systemd i Caddy z `platforma/` przed promocją (ostrzeżenie) |
| `REPOZYTORIUM_GLOWNE`, `PREFIKS_REPOZYTORIUM` | to repozytorium, nazwa aplikacji | cel `git subtree pull` po produkcji |
| `SCAL_DO_REPOZYTORIUM` | `1` | `0`: produkcja bez `git subtree pull` do repozytorium głównego |
| `PREFIKS_TAGU` | `wydanie-` | początek nazwy tagu wersji na produkcji w repozytorium aplikacji |

## Haki aplikacji

Plik `HAKI` definiuje funkcje bash; brakujące mają wartości domyślne z `uklad.sh`. Przy budowie
haki pochodzą z drzewa budowy, przy promocji, cofnięciu, teście dymnym i sprzątaniu — z wersji
(zapasowo z gałęzi źródłowej, gdy wersja ich nie ma).

| Funkcja | Kiedy | Domyślnie |
|---|---|---|
| `przygotuj_kopie_aplikacji KATALOG` | po założeniu kopii do budowy | nic |
| `sprawdz_parametry_aplikacji` | przed bramką; brak parametru = `exit 2` | nic |
| `odcisk_aplikacji` | odcisk źródeł przed bramką i po niej | suma plików śledzonych |
| `zbuduj_aplikacji` | bramka i budowa; ustawia `RODZAJ_BRAMKI` | `bramka <kopia> --pelna` |
| `podpowiedz_zmian_aplikacji ZMIENIONE` | gdy bramka zmieniła pliki śledzone | brak |
| `artefakt_aplikacji KATALOG` | skład wersji | `git archive HEAD` |
| `kontrole_etapu_aplikacji ZNACZNIK` | przed wystawieniem na `$ETAP` | nic |
| `przed_przelaczeniem_aplikacji ZNACZNIK` | tuż przed przełączeniem produkcji | nic |
| `po_przelaczeniu_aplikacji ZNACZNIK` | po przełączeniu etapu `$ETAP` i restarcie jego jednostek, także po cofnięciu (np. przeładowanie bramy); porażka jak nieudany test dymny | nic |
| `dym_aplikacji ETAP` | test dymny po aktywnych jednostkach | nic |
| `po_usunieciu_wersji_aplikacji ZNACZNIK` | po usunięciu wersji przez `sprzataj.sh --wykonaj` (np. obrazy Docker wersji); błąd to ostrzeżenie | nic |

## Zmienne środowiska

`WYDANIA_CZEKAJ_S` (oczekiwanie na blokadę etapów, 900 s), `WYDANIA_UTWARDZ=0`,
`WYDANIA_REPOZYTORIUM=0` (bez subtree po produkcji; `1` wymusza je mimo `SCAL_DO_REPOZYTORIUM=0`), `WYDANIA_KOSZ_RM`, `WYDANIA_PROMOCJE_DNI` (90),
`WYDANIA_JEDNOSTKI_SYSTEMD`, `WYDANIA_CADDY_WITRYNY`, `WYDANIA_SERWER` (`ns341156`),
`WYDANIA_KONFIGURACJA` (katalog konfiguracji), `DZIENNIKI_WYDAN`, `BRAMKA_LOCK`, `DYM_LIMIT_S` (60),
`WYDANIA_E2E` (polecenie testów E2E zamiast `e2e.sh`, np. atrapa w testach).
