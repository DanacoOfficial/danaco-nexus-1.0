# Usługi Nexus One (obszar nexus-one2) obok Danaco Nexus

Jeden stos na etap; ustawienia publiczne w `../<etap>.env`, sekrety w
`/etc/danaco/nexus-one2/<etap>.env` (hasło bazy, KEK, klucz aplikacji Nexus Home), dane w
`/danaco-projects/danaco-nexus-1.0/nexus-one/<etap>/`.
Trasy Caddy (po stronie Danaco Nexus, prefiks zdejmowany, bez Basic Auth):

| Etap | Konto/Gaia + wymiana tokenu | Sync | Aktualizacje + lista zagrożeń |
|---|---|---|---|
| produkcja (wystawca `https://danaco-nexus.pl`) | `https://api.danaco-nexus.pl/nexus-one2/konto` → :8990 | `…/nexus-one2/sync` → :8991 | `…/nexus-one2/update` → :8992 |
| przedsionek (wystawca `https://test.danaco-nexus.pl`) | `https://test.danaco-nexus.pl/nexus-one2/konto` → :8980 | `…/nexus-one2/sync` → :8981 | `…/nexus-one2/update` → :8982 |

- Jednostki: `nexus-one2@<etap>.service` (`docker compose -p nexus-one2-<etap> … up -d --wait`),
  `nexus-one2-zagrozenia@<etap>.timer` (lista zagrożeń codziennie o 03:20). Pliki jednostek w tym
  katalogu; instalacja: `sudo install -m 0644 nexus-one2*@.* /etc/systemd/system/`.
- Klucz CUP `cup-2.pem` (publiczny w `nexus_cup_public_key` przeglądarki) i klucz OpenPGP
  repozytoriów (`gpg/`, publiczny `../../update-server/nexus-one-pakiety.asc`): `/etc/danaco/nexus-one2/`,
  `root:admin 0640`.
- Obrazy (z katalogu obszaru): `docker build -f sync/apps/api/Dockerfile -t nexus-account-api:nexus-one2 .`
  i `docker build -t nexus-update-server:nexus-one2 infrastruktura/update-server`, potem
  `sudo systemctl restart nexus-one2@przedsionek nexus-one2@produkcja`.
- Usuwanie danych Sync kont usuniętych w Nexusie (`POST 127.0.0.1:<port Sync>/wewnetrzne/konta/<sub>/usun`,
  karta 64 audytu 03.10.2026): kontener Sync montuje kopię sekretu Nexusa `SYNC_SEKRET_PLIK`
  (`/etc/danaco/nexus-one/sync-sekret`, w przedsionku `sync-sekret-test`; `root:nexus-one-sync` 0640, grupa
  `SYNC_SEKRET_GID` dołączana do kontenera). Sekret jest czytany przy starcie: po
  `deploy/nexus-one/sekret-sync.sh rotuj` w repozytorium Nexusa `sudo systemctl restart nexus-one2@<etap>`.
  Brama zwraca 404 na `/nexus-one2/sync/wewnetrzne/*`.
- Sprawdzenie na żywo: `python3 infrastruktura/e2e/nexus-staging-smoke.py`.
- Pakiety Linux: `../publish-packages.sh` (apt + dnf w `dist/repo`, serwowane pod `/repo/`).
- Wydania Windows dla Nexus One Updatera (ADR-0050, po wdrożeniu): jednorazowo klucz wydań CRX
  `openssl genrsa 4096 | openssl pkcs8 -topk8 -nocrypt -outform DER -out /etc/danaco/nexus-one2/crx-wydania.der`
  (`root:admin 0640`), katalog `releases.json` w `dist/repo` (w compose `RELEASES_FILE: /repo/releases.json`);
  każde wydanie: `../publish-windows.sh out/win-x64/mini_installer.exe <wersja>` (CRX3 + wpis, SIGHUP
  serwerów aktualizacji).

## Konta w Nexus Home (ADR-0051)
Konta prowadzi wyłącznie Nexus Home; stos tylko je weryfikuje i pyta o dostęp.

| Zmienna | Gdzie | Znaczenie |
|---|---|---|
| `NEXUS_HOME_ISSUER` | `../<etap>.env` (dawniej `NEXUS_ISSUER`) | wystawca Home: `https://danaco-nexus.pl` (produkcja), `https://test.danaco-nexus.pl` (przedsionek) |
| `NEXUS_HOME_API_URL` | `../<etap>.env`, opcjonalnie | adres `/api/dostep/*`, gdy wystawca nie jest osiągalny z hosta; domyślnie wystawca |
| `NEXUS_HOME_APP_KEY` | `/etc/danaco/nexus-one2/<etap>.env` (sekret, `nxa_…`) | klucz aplikacji Nexus One z `nexus-home-cli klucz-aplikacji nexus-one`; bez niego `docker compose` nie ruszy |
| `NEXUS_HOME_JWKS_URL`, `NEXUS_HOME_CLIENT_IDS` | nie ustawiane | domyślnie `<wystawca>/.well-known/jwks.json` i `nexus-one-desktop,nexus-one-android` |

Usunięte z konfiguracji: `WEBAUTHN_RP_ID` (plik publiczny), `CSRF_SECRET` (plik sekretów — wiersz można zostawić,
nic go nie czyta), poczta, portal i adresy usług Cloud/asystenta (zaszyte w compose).

Kolejność wdrożenia etapu:
1. Nexus Home działa na etapie, z `/.well-known/jwks.json`, `/oauth/*` i `/api/dostep/*` (pod adresem wystawcy).
2. Konta przeniesione do Home z zachowaniem identyfikatorów (`przeniesienie_kont`), by `sub` zgadzał się z
   powiązaniami `external_identities` w bazie Sync.
3. Klucz aplikacji `nexus-one` w Home; wiersz `NEXUS_HOME_APP_KEY=…` w `/etc/danaco/nexus-one2/<etap>.env`
   (`root:admin 0640`).
4. W `../<etap>.env` zmiana `NEXUS_ISSUER` → `NEXUS_HOME_ISSUER`, usunięcie `WEBAUTHN_RP_ID`.
5. Obraz `nexus-account-api:nexus-one2` z gałęzi `konta/home` (migracje bez zmian), potem
   `sudo systemctl restart nexus-one2@<etap>`.
6. Przedsionek: `python3 infrastruktura/e2e/nexus-staging-smoke.py`; dopiero potem produkcja.
Sesje Chromium kont niepowiązanych z Home kończą się przy najbliższym odświeżeniu (ok. 10 min); osoba loguje się
w przeglądarce kontem Home, a dane Sync wracają do niej przez powiązanie po potwierdzonym adresie e-mail.
Sync dostaje usunięcia kont od Home na `POST /wewnetrzne/konta/<sub>/usun` (sekret `SYNC_SEKRET_PLIK`) dopiero,
gdy Home zacznie je wysyłać.
