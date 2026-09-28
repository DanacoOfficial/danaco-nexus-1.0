# Uwagi porcji w2c-1 dla koordynatora (Stalwart, deploy/poczta)

Pliki: `deploy/poczta/` (opis i kolejność w `deploy/poczta/README.md`), `deploy/caddy/poczta.caddy`,
test `backend/tests/test_poczta_stalwart.py`. Porcja nie zmienia plików czytanych na żywo przez
stary serwer ani jednostek i szablonów fali W2.

## Do scalenia i do innych porcji
- **W3c pkt 7:** `stalwart` i `stalwart-cli` do `UKRYTE` w `backend/nexus/programy_serwera.py`.
  ~~`instaluj.sh` zapisuje wpis `/danaco/programy/katalog/rejestr/poczta.json`~~ — nieaktualne
  od W2-18: usługi z `/danaco/uslugi` nie należą do katalogu programów agenta, `instaluj.sh`
  wpisu nie zapisuje ani indeksu nie przebudowuje; `UKRYTE` zostaje jako zabezpieczenie.
- **W3c pkt 1:** hasło `noreply@danaco-nexus.pl` powstaje w
  `/danaco/poczta/konfiguracja/hasla/noreply@danaco-nexus.pl` (przy pierwszym `zastosuj.sh`);
  koordynator przepisuje je do konta poczty Nexusa w `aplikacja/{przedsionek,produkcja}/konfiguracja/`.
  Limity MtaInboundThrottle (100 adresatów / h, 400 / d) obejmują też `noreply@`.
- **W3c pkt 4 (skrzynki):** klient API Stalwarta zakłada `MemoryLookupKey` w przestrzeni
  `nowe-skrzynki` (klucz = adres) i po każdej zmianie `Action/ReloadLookupStores`; wyrażenie
  limitu nowych skrzynek do potwierdzenia na serwerze (README, „Do potwierdzenia” pkt 5).
- **P-01 (poza porcją):** API zarządzania 127.0.0.1:8080 bez ograniczenia według uid — reguła
  nft z P-01 do dopisania w W2b/W1, zanim konto danaco-nexus uruchomi agentów na ns341156.

## Stan ns341156 a te pliki (przebieg.md, 28.09)
- Na serwerze działają ręczne odpowiedniki z `.tmp/przeprowadzka/w3/` (jednostki, skrypt
  certyfikatu, `witryny/poczta.caddy`). Pliki z repozytorium są ich rozwinięciem:
  `instaluj.sh` nadpisuje jednostki i `/usr/local/sbin/danaco-poczta-cert` (teraz przeładowanie
  przez API zamiast restartu, czekanie na zgodną parę klucz–certyfikat), a `--caddy` zastępuje
  `/etc/caddy/witryny/poczta.caddy` wersją z tą samą witryną `nexus.mail.pl` i nowymi `mta-sts.`,
  `autoconfig.` (pliki w `/var/www/{mta-sts,autoconfig,nexus-mail-pl}`).
- `/danaco/programy/stalwart/0.16.24/` nie ma `SHA256SUMS`, więc pierwszy `instaluj.sh` pobierze
  i zainstaluje Stalwart od nowa (z prawami 0755) oraz doda `stalwart-cli` 1.0.12.
- `danaco-poczta.service` dostała utwardzenie (`ProtectSystem=strict`, `ReadWritePaths=/danaco/poczta`,
  `NoNewPrivileges`, `PrivateTmp`, `CapabilityBoundingSet=CAP_NET_BIND_SERVICE`). Gdyby Stalwart
  potrzebował zapisu poza `/danaco/poczta`, dziennik jednostki pokaże błąd EROFS.
- `mta-sts.` i `autoconfig.` obu domen nie mają rekordów A do W5 — `instaluj.sh --caddy` najlepiej
  w W5 razem z `ustaw-dns.py --etap w5`; wcześniej Caddy tylko ponawia próby wystawienia.
- Nazwa konta człowieka na ns341156 to `admin` (przebieg.md); pliki tej porcji jej nie używają.
