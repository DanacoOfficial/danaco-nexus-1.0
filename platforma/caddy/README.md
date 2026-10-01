# Brama Caddy – pliki i wdrożenie

Usługa: `danaco-caddy` (jednostka systemd, binarka `/danaco/uslugi/caddy/caddy`, użytkownik `caddy`).
Główny plik `/etc/caddy/Caddyfile` importuje `/etc/caddy/witryny/*.caddy`; ten katalog repozytorium
to źródło plików witryn.

| Plik w repozytorium | Na serwerze | Uwagi |
|---|---|---|
| `danaco-nexus.caddy` | `/etc/caddy/witryny/danaco-nexus.caddy` | domena główna, `api.`, `www.`, `test.` (przedsionek z usługami Nexus One `/nexus-one/*`, `/nexus-one2/*` i chmurą testową `/chmura/*`), `cloud.`; od 1.10.2026 zgodny z serwerem co do bajtu |
| `poczta.caddy` | `/etc/caddy/witryny/poczta.caddy` | witryny poczty (MTA-STS, autokonfiguracja) |
| `rozdzial-app.caddy.projekt` | `/etc/caddy/witryny/danaco-nexus.rozdzial-app.caddy` | hosty `app.` i `test-app.`; wdrożony pod inną nazwą |
| `przelaczenie-domeny.caddy.projekt` | brak | projekt, nie instalować bez decyzji właściciela |
| brak | `/etc/caddy/witryny/00-domyslna.caddy` | tylko na serwerze: nieznane hosty → 404, wyzwania ACME |

## Sekrety

Caddy czyta je wprost z `/etc/danaco/caddy/` (`root:caddy`, `0640`): `przedsionek-haslo`
(`import` w bloku `test.`), `chmura-sso-sekret` (`{file.…}` w bloku `cloud.`) i `chmura-sso-sekret-przedsionek`
(`{file.…}` w trasie `/chmura/*` bloku `test.`; zakłada go `deploy/chmura/przedsionek.sh`, bez dowiązania
w `/etc/danaco/`; brak pliku daje pusty nagłówek, czyli brak logowania jednokrotnego, a nie błąd wczytania). Ścieżki
`/etc/danaco/<nazwa>` są tylko dowiązaniami do tych plików. Treści sekretów nie ma w repozytorium.
Brak pliku z `import` to błąd wczytania całej konfiguracji, więc plik musi istnieć przed wdrożeniem:
`sudo test -f /etc/danaco/caddy/przedsionek-haslo && sudo test -f /etc/danaco/caddy/chmura-sso-sekret`.
`deploy/instalacja.sh` i `deploy/serwer/ROTACJA-SEKRETOW.md` zapisują sekrety pod `/etc/danaco/<nazwa>`,
więc dowiązania muszą istnieć (`sudo test -L /etc/danaco/chmura-sso-sekret && sudo test -L /etc/danaco/przedsionek-haslo`).
Na nowym hoście `deploy/instalacja.sh` zakłada zwykły plik `/etc/danaco/chmura-sso-sekret`: potem
`sudo install -d -o root -g caddy -m 0750 /etc/danaco/caddy`, przenieść oba pliki (`sudo mv /etc/danaco/<nazwa>
/etc/danaco/caddy/`) i założyć dowiązania (`sudo ln -s /etc/danaco/caddy/<nazwa> /etc/danaco/<nazwa>`).
Przy rotacji nie zastępuj dowiązania zwykłym plikiem (`install`, `mv`) – pisz wprost do `/etc/danaco/caddy/`.

## Procedura wdrożenia

Wdrożenie wykonuje orkiestrator na polecenie właściciela.

1. Kopia zapasowa i porównanie:
   ```bash
   K=/danaco/nexus/aplikacja/kopie-caddy-$(date +%Y%m%d-%H%M)
   sudo mkdir -p "$K" && sudo cp -a /etc/caddy/. "$K"/
   diff -u /etc/caddy/witryny/danaco-nexus.caddy deploy/caddy/danaco-nexus.caddy
   diff -u /etc/caddy/witryny/danaco-nexus.rozdzial-app.caddy deploy/caddy/rozdzial-app.caddy.projekt
   ```
   Repozytorium jest źródłem: przed zmianą oba pliki są zgodne co do bajtu (stan z 1.10.2026), więc
   różnica to wyłącznie zmiana z tej gałęzi. Różnica, której nie ma w repozytorium (ręczna poprawka na
   serwerze), najpierw trafia do repozytorium. `deploy/wydania/wypchnij.sh` ostrzega przed promocją,
   gdy `deploy/caddy/*.caddy` wydania różni się od `/etc/caddy/witryny`.
2. Próba na kopii (nie na żywym katalogu): skopiować `/etc/caddy` do katalogu tymczasowego,
   podmienić plik, w kopii przestawić `import /etc/caddy/witryny/…` oraz ścieżki dzienników
   `output file /var/log/caddy/…` (walidacja jako root otworzyłaby dzienniki i mogłaby założyć
   pliki należące do roota), `admin off`, po czym:
   ```bash
   sudo /danaco/uslugi/caddy/caddy validate --config <kopia>/Caddyfile --adapter caddyfile
   ```
   Oczekiwane: `Valid configuration`, kod 0.
3. Instalacja i przeładowanie:
   ```bash
   sudo install -m 0644 -o root -g root deploy/caddy/danaco-nexus.caddy /etc/caddy/witryny/danaco-nexus.caddy
   sudo -u caddy /danaco/uslugi/caddy/caddy validate --config /etc/caddy/Caddyfile
   sudo systemctl reload danaco-caddy
   systemctl is-active danaco-caddy
   ```
4. Kontrola reguł (tylko `GET`/`HEAD`):
   ```bash
   for u in /portal/szukaj /portal/konto /portal/panel /portal/admin /czat /zaloguj /api/auth/me; do
     printf '%s ' "$u"; curl -sI "https://danaco-nexus.pl$u" | grep -i '^x-robots-tag' || echo brak; done
   curl -sI https://danaco-nexus.pl/ | grep -ci '^x-robots-tag'      # 0: strona produktu indeksowana
   curl -sI https://danaco-nexus.pl/portal/blog | grep -ci '^x-robots-tag'   # 0: blog indeksowany
   curl -sI http://api.danaco-nexus.pl/x | grep -i '^HTTP\|^location'
   curl -sI https://api.danaco-nexus.pl/x | grep -i '^HTTP\|^location'
   ```
   Oczekiwane: `X-Robots-Tag: noindex, nofollow` dla `/portal/szukaj`, `/portal/konto`, `/portal/panel`,
   `/portal/admin`, `/czat` i `/zaloguj`; brak nagłówka dla `/` i `/portal/blog`;
   `http://api…` → jedno `301` na `https://danaco-nexus.pl/x` (bez pośredniego `308`);
   `https://api…` → `301` na `https://danaco-nexus.pl/x`. Dodatkowo `https://test.danaco-nexus.pl/` → `401`
   (hasło przedsionka działa) i `https://cloud.danaco-nexus.pl/` odpowiada. Chmura testowa przedsionka
   (`deploy/chmura/README.md`): z zewnątrz `https://test.danaco-nexus.pl/chmura/` → `401` (hasło przedsionka),
   `/chmura/status.php` → `200`, `/chmura/remote.php/dav/` → `401` z `WWW-Authenticate: Basic realm="Nextcloud"`
   (uwierzytelnia Nextcloud, nie Caddy); z serwera (`curl --resolve test.danaco-nexus.pl:443:127.0.0.1`)
   `/chmura` → `308` na `/chmura/`.
5. Wycofanie: `sudo cp -a "$K"/witryny/. /etc/caddy/witryny/`, `sudo -u caddy /danaco/uslugi/caddy/caddy validate
   --config /etc/caddy/Caddyfile`, `sudo systemctl reload danaco-caddy`, ponowna kontrola z punktu 4.
