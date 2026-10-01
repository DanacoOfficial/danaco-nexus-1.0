# Usługi Nexus One (obszar nexus-one2) na przedsionku Danaco Nexus

Publiczne adresy (trasy Caddy po stronie Danaco Nexus, prefiks zdejmowany, bez Basic Auth):

| Adres | Usługa | Lokalnie |
|---|---|---|
| `https://test.danaco-nexus.pl/nexus-one2/konto/*` | Nexus One Account: fasada OAuth/Gaia dla Chromium, wymiana tokenu Nexusa (RFC 8693) | 127.0.0.1:8980 |
| `https://test.danaco-nexus.pl/nexus-one2/sync/*` | serwer Chromium Sync | 127.0.0.1:8981 |
| `https://test.danaco-nexus.pl/nexus-one2/update/*` | serwer aktualizacji (Omaha 4 + CUP), lista zagrożeń `/protection/hosts.txt` | 127.0.0.1:8982 |

- Uruchamia `nexus-one2-przedsionek.service` (`docker compose up -d --wait` w tym katalogu);
  `nexus-one2-zagrozenia.timer` odświeża listę zagrożeń codziennie o 03:20.
- Sekrety: `/etc/danaco/nexus-one2/przedsionek.env` (hasło bazy, KEK, CSRF), klucz CUP
  `cup-2.pem` (publiczny `cup-2.spki.b64` jest w `nexus_cup_public_key` przeglądarki), klucz OpenPGP
  repozytoriów pakietów w `gpg/` (publiczny: `../../update-server/nexus-one-pakiety.asc`). Wszystko
  `root:admin 0640`, poza gitem.
- Dane: `/danaco/uslugi/nexus-one2/przedsionek/` (PostgreSQL, katalog serwera aktualizacji).
- Obrazy: `docker build -f nexus-account/apps/api/Dockerfile -t nexus-account-api:przedsionek .`
  i `docker build -t nexus-update-server:przedsionek nexus-infra/update-server` z katalogu obszaru,
  potem `sudo systemctl restart nexus-one2-przedsionek`.
- Sprawdzenie na żywo: `python3 nexus-infra/e2e/nexus-staging-smoke.py`.
