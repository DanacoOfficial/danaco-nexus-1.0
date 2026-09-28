# Uwagi W2c-2…6 dla koordynatora (skrypty przeprowadzki)

Skrypty: `przenies-dane.sh`, `przenies-baze.sh`, `przenies-chmure.sh`, `przenies-certyfikaty.sh`,
`sprawdz-przeniesienie.sh`, wspólne `mapowanie-danych.tsv` i `tabele-przeniesienia.tsv`.
Domyślny cel we wszystkich: `admin@10.10.0.2` (vRack), klucz `/danaco/uzytkownik/admin/.ssh/admin`,
`known_hosts` konta admin ze `StrictHostKeyChecking=yes` — klucz hosta 10.10.0.2 trzeba dopisać
przed pierwszym biegiem (po porównaniu odcisku).

## Kolejność kroków

| Kiedy | Gdzie | Krok |
|---|---|---|
| W4 pkt 2 | stary, `sudo` | `przenies-dane.sh --wstepnie --sprawdz`, potem `--wstepnie` |
| W4 pkt 2 | koordynator | klucze według `przenies-dane.sh --lista` (sekcja „klucze”) |
| W4 pkt 3 | stary, admin | `przenies-certyfikaty.sh --sprawdz`, potem bez `--sprawdz` |
| G3 | stary | zatrzymanie usług Nexusa (także `danaco-nexus-postgres`), Nextcloud w trybie serwisowym |
| G3 | stary, `sudo` | `przenies-dane.sh --dosylka`, `przenies-certyfikaty.sh` (od ok. 18.11 stary Caddy mógł odnowić) |
| G3 | stary, `sudo` | `przenies-baze.sh --sprawdz`, potem `przenies-baze.sh [--usun-nexus-audyt]` |
| G3 | ns341156 | `przenies-chmure.sh --sprawdz`, potem `przenies-chmure.sh` |
| G3 | stary | `danaco-nexus-postgres` sam (bez API i procesu roboczego), `sprawdz-przeniesienie.sh` = 0 |
| G3 | ns341156 | start usług, testy dymne |

## Do rozstrzygnięcia przez koordynatora

1. **`instalacja.sh` na ns341156 przed G3 a przeniesiony `config.php`.** `przenies-dane.sh --wstepnie`
   kopiuje `dane/nextcloud` razem z `config.php` (W4 pkt 2 — inaczej instalacja założyłaby nową
   instancję). `konfiguracja.sh` woła wtedy `occ` z `dbhost` starego serwera i na świeżym klastrze
   bez tabel Nextcloud — krok „Chmura osobista” w `instalacja.sh` się nie powiedzie. `occ` bez bazy
   nie wstaje, a `przenies-chmure.sh` zmienia klucze wyłącznie przez `occ config:system:set`, więc
   poprawić je da się dopiero w G3, po `przenies-baze.sh`. Przed G3 chmura na ns341156 nie działa
   (przedsionek i testy dymne W4 pkt 4 bez chmury), a `konfiguracja.sh` trzeba pominąć albo
   uruchomić ponownie po `przenies-chmure.sh`.
2. **Świeży klaster z `instalacja.sh`.** `przenies-baze.sh` zatrzymuje go i odsuwa
   (`<klaster>.przed-przenosinami-<czas>`, `mv`, bez usuwania) — po udanej przeprowadzce można go
   usunąć ręcznie.
3. **Przedsionek na ns341156.** Mapowanie zakłada `NEXUS_DATA_DIR` przedsionka =
   `/danaco/nexus/aplikacja/przedsionek/dane/app` (domyślne `--dane-aplikacji` w
   `deploy/wydania/przedsionek-zaloz.sh`); baza `nexus_przedsionek` jedzie z klastrem. Inna decyzja
   = zmiana dwóch wierszy `wydania/dane-przedsionek/…` w `mapowanie-danych.tsv`.
4. **Zmienne produkcji na ns341156** zgodne z mapowaniem: `NEXUS_UZYTKOWNICY_DIR=…/produkcja/uzytkownicy`,
   `NEXUS_PRACA_DIR=…/produkcja/dane/praca`, `NEXUS_CACHE_DIR=…/produkcja/dane/cache`,
   `NEXUS_POBIERANIE_DIR=…/produkcja/dane/pobieranie`, `NEXUS_CLAUDE_PROFILE_DIR=…/produkcja/dane/claude-profil`,
   `NEXUS_LOGI_DIR=…/produkcja/logi`; dla chmury `NEXUS_CHMURA_DANE=…/produkcja/uzytkownicy/chmura`
   (datadirectory ustawiany przez `przenies-chmure.sh`).
5. **`config.php` Nextcloud jedzie z `przenies-dane.sh`** (z `instanceid`, `passwordsalt`, `secret`),
   `db-haslo` i `admin-haslo-poczatkowe` — nie (klucze). Koordynator kładzie `db-haslo` w
   `…/produkcja/dane/nextcloud/db-haslo` (tam czyta go `konfiguracja.sh`); `--delete` go nie usunie.
6. **Liczby wierszy** w `sprawdz-przeniesienie.sh` wymagają działającego klastra po obu stronach:
   po `przenies-baze.sh` na starym serwerze trzeba uruchomić sam `danaco-nexus-postgres`.
7. **Caddy na ns341156:** skrypt certyfikatów zakłada magazyn `/var/lib/caddy`
   (`XDG_DATA_HOME=/var/lib`, jak na starym serwerze), konto `caddy`, gniazdo API
   `/run/caddy/admin.sock` i jednostkę `danaco-caddy` — to ustala instalacja Caddy (W1); inne
   wartości podaje się opcjami `--cel-magazyn`, `--gniazdo`, `--usluga`.
