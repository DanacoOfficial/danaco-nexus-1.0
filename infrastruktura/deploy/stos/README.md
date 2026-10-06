# Usługi Nexus One (obszar nexus-one2) obok Danaco Nexus

Jeden stos na etap; ustawienia publiczne w `../<etap>.env`, sekrety w
`/etc/danaco/nexus-one2/<etap>.env` (hasło bazy, KEK, CSRF), dane w `/danaco-projects/danaco-nexus-1.0/nexus-one/<etap>/`.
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
