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

Jednostka `nexus-one@<etap>` uruchamia `stack.sh` z wersji, na którą wskazuje etap
(`produkcja/biezaca`, `przedsionek/wersja`). Promocja (`wypchnij.sh`) i cofnięcie (`cofnij.sh`) przestawiają
dowiązanie i restartują jednostkę, więc zmiana obrazów etapu to zawsze zmiana wersji. Projekt compose:
`nexus-one-<etap>`, kontenery `nexus-one-<etap>-<usługa>-1`.

Test dymny po restarcie (`dym.sh nexus-one <etap>`): `/health/ready` konta i Sync (baza i Valkey), `/healthz`
serwera aktualizacji, klucze `/.well-known/jwks.json`, kontenery na obrazach wersji, a gdy jest plik konta
testowego `/danaco-nexus/danaco-config/secrets/danaco-nexus-1.0/nexus-one/<etap>-konto-testowe.env` — `nexus-staging-smoke.py` przez bramę.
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
| sekrety etapu | `/danaco-nexus/danaco-config/secrets/danaco-nexus-1.0/nexus-one/<etap>.env` (`root:admin 0640`): `POSTGRES_PASSWORD`, `NEXUS_KEK`, `NEXUS_HOME_APP_KEY` |
| klucze | `/danaco-nexus/danaco-config/secrets/danaco-nexus-1.0/nexus-one/cup-2.pem` (CUP; publiczny w `nexus_cup_public_key` przeglądarki), `gpg/` i `gpg-odcisk` (OpenPGP repozytoriów pakietów, publiczny `../../update-server/nexus-one-pakiety.asc`), `crx-wydania.der` (ADR-0050); `root:admin 0640` |
| dane etapu | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/<production|staging>/nexus-one/data/{postgres,update}` |
| konto testowe (opcjonalnie) | `/danaco-nexus/danaco-config/secrets/danaco-nexus-1.0/nexus-one/<etap>-konto-testowe.env` (`NEXUS_ONE_TEST_ADRES`, `_EMAIL`, `_HASLO`, na przedsionku `_BASIC_UZYTKOWNIK`, `_BASIC_HASLO`, na produkcji `NEXUS_ONE_TEST_USLUGI=https://api.danaco-nexus.pl`) |

Przełączenie z dawnych nazw `nexus-one2` i usunięcie starego toru Sync przedsionka: `PRZELACZENIE.md`.

## Usuwanie danych Sync i pakiety

- Usuwanie danych Sync kont usuniętych w Nexusie (`POST 127.0.0.1:<port Sync>/wewnetrzne/konta/<sub>/usun`,
  karta 64 audytu 03.10.2026): kontener Sync montuje kopię sekretu `SYNC_SEKRET_PLIK`
  (`/danaco-nexus/danaco-config/secrets/danaco-nexus-1.0/nexus-one/sync-sekret`, w przedsionku `sync-sekret-test`; `root:nexus-one-sync` 0640, grupa
  `SYNC_SEKRET_GID` dołączana do kontenera). Sekret jest czytany przy starcie: po
  `deploy/nexus-one/sekret-sync.sh rotuj` w repozytorium Nexusa `sudo systemctl restart nexus-one@<etap>`.
- Pakiety Linux: `../publish-packages.sh` (apt + dnf w `dist/repo`, serwowane pod `/repo/`). Katalog `dist/repo`
  repozytorium jest montowany do serwera aktualizacji obu etapów i nie należy do wersji.
- Wydania Windows dla Nexus One Updatera (ADR-0050): jednorazowo klucz wydań CRX
  `openssl genrsa 4096 | openssl pkcs8 -topk8 -nocrypt -outform DER -out /danaco-nexus/danaco-config/secrets/danaco-nexus-1.0/nexus-one/crx-wydania.der`
  (`root:admin 0640`), katalog `releases.json` w `dist/repo` (w compose `RELEASES_FILE: /repo/releases.json`);
  każde wydanie: `../publish-windows.sh out/win-x64/mini_installer.exe <wersja>` (CRX3 + wpis, SIGHUP
  serwerów aktualizacji).

## Konta w Nexus Home (ADR-0051)
Konta prowadzi wyłącznie Nexus Home; stos tylko je weryfikuje i pyta o dostęp.

| Zmienna | Gdzie | Znaczenie |
|---|---|---|
| `NEXUS_HOME_ISSUER` | `<etap>.env` (dawniej `NEXUS_ISSUER`) | wystawca Home: `https://danaco-nexus.pl` (produkcja), `https://test.danaco-nexus.pl` (przedsionek) |
| `NEXUS_HOME_API_URL` | `<etap>.env`, opcjonalnie | adres `/api/dostep/*`, gdy wystawca nie jest osiągalny z hosta; domyślnie wystawca |
| `NEXUS_HOME_APP_KEY` | `/danaco-nexus/danaco-config/secrets/danaco-nexus-1.0/nexus-one/<etap>.env` (sekret, `nxa_…`) | klucz aplikacji Nexus One z `nexus-home-cli klucz-aplikacji nexus-one`; bez niego `docker compose` nie ruszy |
| `NEXUS_HOME_JWKS_URL`, `NEXUS_HOME_CLIENT_IDS` | nie ustawiane | domyślnie `<wystawca>/.well-known/jwks.json` i `nexus-one-desktop,nexus-one-android` |

Usunięte z konfiguracji: `WEBAUTHN_RP_ID` (plik publiczny), `CSRF_SECRET` (plik sekretów — wiersz można zostawić,
nic go nie czyta), poczta, portal i adresy usług Cloud/asystenta (zaszyte w compose).

Kolejność wdrożenia etapu:
1. Nexus Home działa na etapie, z `/.well-known/jwks.json`, `/oauth/*` i `/api/dostep/*` (pod adresem wystawcy).
2. Konta przeniesione do Home z zachowaniem identyfikatorów (`przeniesienie_kont`), by `sub` zgadzał się z
   powiązaniami `external_identities` w bazie Sync.
3. Klucz aplikacji `nexus-one` w Home; wiersz `NEXUS_HOME_APP_KEY=…` w `/danaco-nexus/danaco-config/secrets/danaco-nexus-1.0/nexus-one/<etap>.env`
   (`root:admin 0640`).
4. W `<etap>.env` zmiana `NEXUS_ISSUER` → `NEXUS_HOME_ISSUER`, usunięcie `WEBAUTHN_RP_ID`.
5. Wersja z `main` (`zbuduj.sh nexus-one`, migracje bez zmian) wypchnięta na etap.
6. Przedsionek: test dymny z `nexus-staging-smoke.py`; dopiero potem produkcja.
Sesje Chromium kont niepowiązanych z Home kończą się przy najbliższym odświeżeniu (ok. 10 min); osoba loguje się
w przeglądarce kontem Home, a dane Sync wracają do niej przez powiązanie po potwierdzonym adresie e-mail.
Sync dostaje usunięcia kont od Home na `POST /wewnetrzne/konta/<sub>/usun` (sekret `SYNC_SEKRET_PLIK`) dopiero,
gdy Home zacznie je wysyłać.
