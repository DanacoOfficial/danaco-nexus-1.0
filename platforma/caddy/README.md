# Serwer Caddy – pliki i wdrożenie

Usługa: `danaco-caddy` (jednostka systemd, binarka `/danaco-nexus/danaco-services/caddy/caddy`, użytkownik `caddy`).
Główny plik `/etc/caddy/Caddyfile` importuje `/etc/caddy/witryny/*.caddy` alfabetycznie; ten katalog
repozytorium to źródło plików witryn. Układ domen z kroku 5.1 planu Nexus 1.0: jeden plik na logiczną grupę.

## Układ domen

| Adres | Co | Plik |
|---|---|---|
| `danaco-nexus.pl` | Nexus Home: strona `environments/production/nexus-home/current/strona`, zaplecze `127.0.0.1:8920` (`/api/konto`, `/api/dostep/*`, `/oauth/*`, `/.well-known/*`); zgodność wsteczna: pozostałe `/api/*` i `/marka/e-mail/*` do aplikacji `127.0.0.1:8930`; stare adresy aplikacji 301 na `app.`, witryny 301 na `nexus.` | `danaco-nexus-home.caddy` |
| `www.` (https i http) | 301 na `https://danaco-nexus.pl{uri}` | `danaco-nexus-home.caddy` |
| `test.` | przedsionek Nexus Home (`127.0.0.1:8921`, strona `environments/staging/nexus-home/current/strona`), hasło; zgodność wsteczna: usługi Nexus One przedsionka (`/nexus-one2/*`; wycofany tor `/nexus-one/*` → 404), API przedsionka aplikacji (`/api/*`) i chmura testowa (`/chmura/*`) | `danaco-nexus-home.caddy` |
| `app.` | aplikacja Nexus `127.0.0.1:8930` | `danaco-nexus-aplikacja.caddy` |
| `test-app.` | przedsionek aplikacji `127.0.0.1:8950`, hasło | `danaco-nexus-aplikacja.caddy` |
| `api.` | samo API `8930` i usługi Nexus One drugiego toru `8990–8992`; reszta 301 na `danaco-nexus.pl` (bez zmian) | `danaco-nexus-aplikacja.caddy` |
| `nexus.`, `test-nexus.` | strona produktu z aplikacji Nexus (`127.0.0.1:8930`, przedsionek `127.0.0.1:8950`, hasło); adresy aplikacji (czat, moduły, pobieranie, logowanie) 301 na `app.` i `test-app.`; konta, plany i dokumenty prawne na `danaco-nexus.pl` (`test.`) | `danaco-nexus-witryna.caddy` |
| `one.` | 302 na `https://danaco-nexus.pl/#nexus-one` | `danaco-nexus-produkty.caddy` |
| `poczta.` | Nexus Mail: webmail `127.0.0.1:8910`, `/ustawienia` 8911, `/admin` 8912, wymiana tokenu poczty 8913, JMAP i DAV do serwera poczty `127.0.0.1:8080` | `danaco-nexus-produkty.caddy` |
| `test-one.` | hasło, potem 302 na `https://test.danaco-nexus.pl/#nexus-one` | `danaco-nexus-produkty.caddy` |
| `test-poczta.` | hasło; przedsionek Nexus Mail 8900–8903, JMAP do serwera poczty przedsionka 8907 | `danaco-nexus-produkty.caddy` |
| `cloud.` | Nextcloud `127.0.0.1:8940` (bez zmian) | `danaco-nexus-cloud.caddy` |
| `mail.`, `mta-sts.`, `autoconfig.`, `nexus.mail.pl` | poczta (bez zmian) | `mail.caddy` |
| fragmenty wspólne | nagłówki, dziennik, Nexus One, zaplecze i strona Nexus Home, proxy aplikacji, wspólne cechy przedsionków | `00-nexus-wspolne.caddy` |

Na serwerze jest też `00-domyslna.caddy` (nieznane hosty → 404, wyzwania ACME), `diagnostyka.caddy` i
`nexus-2-indeks-python.caddy` — pochodzą spoza tego katalogu i przełączenie ich nie dotyka.

Plik `00-nexus-wspolne.caddy` musi sortować się przed pozostałymi: fragment wczytany po bloku, który go
importuje, kończy się błędem `File to import not found`.

## Sekrety

Caddy czyta je wprost z `/etc/danaco/secrets/danaco-nexus-1.0/caddy/` (`caddy:caddy`, `0600`; katalogi root 0711): `staging-password` (`import` w
`basic_auth` każdego przedsionka), `cloud-sso-secret` (`{file.…}` w bloku `cloud.`) i
`cloud-sso-secret-staging` (`{file.…}` w trasie `/chmura/*` bloku `test.`; brak pliku daje pusty
nagłówek, czyli brak logowania jednokrotnego, a nie błąd wczytania). Treści sekretów nie ma w repozytorium.
Brak pliku z `import` to błąd wczytania całej konfiguracji, więc plik musi istnieć przed wdrożeniem.
Rotacja: `platforma/kontrole/ROTACJA-SEKRETOW.md`.

## Przełączenie (koordynator, na polecenie właściciela)

Wymagania wstępne (poza Caddy):

- Nexus Home działa lokalnie na `127.0.0.1:8920` (produkcja) i `127.0.0.1:8921` (przedsionek), z kluczami OIDC
  przeniesionymi z Nexusa (`nexus-home/deploy/README.md`); inaczej logowanie aplikacji przestanie działać
  w chwili przełączenia.
- Aplikacja Nexus (`8930`) i jej przedsionek (`8950`) mają skonfigurowane nowe adresy publiczne i ciasteczka
  sesji (aplikacja stoi teraz pod `app.`); patrz „Decyzje do potwierdzenia” w raporcie kroku 5.1.
- Rekordy DNS wszystkich nazw (`platforma/domeny/danaco-nexus.pl.json`) wskazują na serwer. Przy pierwszym
  przeładowaniu Caddy zamawia certyfikaty dla nowych nazw; do ich wystawienia nowa nazwa nie odpowiada
  poprawnie po https, pozostałe działają.

```bash
N=/danaco-nexus/danaco-projects/danaco-nexus-1.0
R=$N/repositories/danaco-nexus-1.0/platforma/caddy        # ten katalog po scaleniu gałęzi domeny/przelaczenie do main
```

### 1. Kontrola wstępna i punkt powrotu

```bash
sudo test -f /etc/danaco/secrets/danaco-nexus-1.0/caddy/staging-password && sudo test -f /etc/danaco/secrets/danaco-nexus-1.0/caddy/cloud-sso-secret && echo sekrety-ok
K=$N/nexus/kopie-caddy-$(date +%Y%m%d-%H%M)
sudo mkdir -p "$K" && sudo cp -a /etc/caddy/. "$K"/
for f in "$R"/*.caddy; do
  p=${f##*/}
  diff -u "/etc/caddy/witryny/$p" <(git -C "$N/repositories/danaco-nexus-1.0" show "main:platforma/caddy/$p") || true
done
```

Pętla porównuje każdy plik z `platforma/caddy/` na gałęzi `main` z plikiem na serwerze. Pliki, których jeszcze nie ma
w `/etc/caddy/witryny/` (nowy układ domen, przed pierwszym przełączeniem), zgłaszają tylko brak pliku. Dla plików
istniejących różnica ogranicza się do wierszy komentarza (ścieżki procedury); inna różnica to ręczna poprawka
na serwerze, którą trzeba najpierw ustalić.

### 2. Próba na kopii (nie na żywym katalogu)

```bash
T=$(mktemp -d)                 # $TMPDIR/…
sudo cp -a /etc/caddy/. $T/ && sudo chown -R "$USER": $T
rm $T/witryny/danaco-nexus.caddy $T/witryny/danaco-nexus.rozdzial-app.caddy
cp $R/*.caddy $T/witryny/
sed -i "s#^import /etc/caddy/witryny/#import $T/witryny/#; s#^\tadmin unix//run/caddy/admin.sock#\tadmin off#; s#/danaco-nexus/danaco-services/logs/#$T/logi/#" $T/Caddyfile
sed -i "s#/danaco-nexus/danaco-services/logs/#$T/logi/#" $T/witryny/*.caddy
sudo /danaco-nexus/danaco-services/caddy/caddy validate --config $T/Caddyfile --adapter caddyfile    # oczekiwane: Valid configuration, kod 0
for f in $R/*.caddy; do caddy fmt $f | diff -q - $f; done        # brak wyjścia = zgodne z caddy fmt
```

Ścieżki dzienników i `admin` są przestawione, bo walidacja jako root otworzyłaby dzienniki i mogłaby założyć
pliki należące do roota. Sekrety w kopii zostają pod `/etc/danaco/secrets/danaco-nexus-1.0/caddy/` (walidacja je czyta, więc `sudo`).

### 3. Instalacja i przeładowanie

```bash
for f in 00-nexus-wspolne danaco-nexus-aplikacja danaco-nexus-cloud danaco-nexus-home danaco-nexus-produkty danaco-nexus-witryna; do
  sudo install -m 0644 -o root -g root $R/$f.caddy /etc/caddy/witryny/$f.caddy
done
sudo mv /etc/caddy/witryny/danaco-nexus.caddy /etc/caddy/witryny/danaco-nexus.rozdzial-app.caddy "$K"/
sudo -u caddy /danaco-nexus/danaco-services/caddy/caddy validate --config /etc/caddy/Caddyfile      # Valid configuration
sudo systemctl reload danaco-caddy
systemctl is-active danaco-caddy                                                     # active
```

Stare pliki muszą zniknąć z `/etc/caddy/witryny/` (przeniesienie do `$K`), inaczej bloki `danaco-nexus.pl`, `app.`,
`test.`, `cloud.` zostaną zdefiniowane dwa razy i wczytanie się nie uda.

### 4. Lista kontrolna po przełączeniu (tylko `GET`/`HEAD`)

`c()` wypisuje kod i adres przekierowania. Hasło przedsionków podaje koordynator ze zmiennej, bez wpisywania go w polecenie:
`read -rs HASLO` i `-u "przedsionek:$HASLO"` (nazwa użytkownika jak w pliku `staging-password`).

```bash
c() { curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" "$@"; }
# Nexus Home (200)
for p in / /zaloguj /konto /zaloz-konto; do printf '%s ' $p; c https://danaco-nexus.pl$p; done
c https://danaco-nexus.pl/.well-known/openid-configuration     # 200 (OIDC z Nexus Home)
c https://danaco-nexus.pl/.well-known/jwks.json                # 200
c https://danaco-nexus.pl/oauth/authorize                      # odpowiedź Nexus Home (nie 404 z witryny)
curl -s https://danaco-nexus.pl/.well-known/openid-configuration | grep -o '"issuer":"[^"]*"'   # https://danaco-nexus.pl
curl -sI https://danaco-nexus.pl/ | grep -i '^content-security-policy\|^strict-transport'
curl -sI https://danaco-nexus.pl/ | grep -ci '^server:'        # 0
# stare adresy witryny → nexus. (301)
for p in /cennik /zastosowania /kontakt /prywatnosc /regulamin /cookies /nexus /start /portal /portal/blog; do printf '%s ' $p; c https://danaco-nexus.pl$p; done
# stare adresy aplikacji → app. (301)
for p in /czat /c/x /m/x /pobierz/x /wyprobuj /s/x /assets/x /portal/konto /portal/panel '/?widok=panel'; do printf '%s ' $p; c "https://danaco-nexus.pl$p"; done
# zgodność wsteczna klientów: bez przekierowania
c https://danaco-nexus.pl/api/auth/me                          # 401 z aplikacji (nie 301)
c https://danaco-nexus.pl/api/nexus-one/x                      # odpowiedź aplikacji (nie 301)
# pozostałe nazwy
c http://www.danaco-nexus.pl/x?y=1; c https://www.danaco-nexus.pl/x?y=1      # jedno 301 na https://danaco-nexus.pl/x?y=1
c https://app.danaco-nexus.pl/; curl -sI https://app.danaco-nexus.pl/portal/blog | grep -i x-robots-tag      # noindex
c https://nexus.danaco-nexus.pl/; c https://nexus.danaco-nexus.pl/cennik; c https://nexus.danaco-nexus.pl/nie-ma   # 200 200 404
c https://one.danaco-nexus.pl/                                 # 302 https://danaco-nexus.pl/#nexus-one
c https://poczta.danaco-nexus.pl/signed-out                    # 200 (webmail Nexus Mail)
c https://mail.danaco-nexus.pl/                                # 404 (jak dotąd)
c http://api.danaco-nexus.pl/x; c https://api.danaco-nexus.pl/x      # 301 na https://danaco-nexus.pl/x (jedno)
c https://api.danaco-nexus.pl/nexus-one2/sync/wewnetrzne/x     # 404
c https://danaco-nexus.pl/api/wewnetrzne/konta/x/rodzina       # 404 (trasy Nexusa dla panelu Home tylko z pętli zwrotnej)
c https://api.danaco-nexus.pl/nexus-one2/konto/x               # odpowiedź usługi (nie 301, nie 404 serwera Caddy)
c https://cloud.danaco-nexus.pl/status.php                     # 200
# przedsionki: bez hasła 401, z hasłem 200
for h in test test-app test-nexus test-one test-poczta; do printf '%s ' $h; c https://$h.danaco-nexus.pl/; done          # 401 ×5
for h in test test-app test-nexus; do printf '%s ' $h; c -u "przedsionek:$HASLO" https://$h.danaco-nexus.pl/; done      # 200 ×3
c -u "przedsionek:$HASLO" https://test-one.danaco-nexus.pl/                                # 302 na test.…/#nexus-one
c -u "przedsionek:$HASLO" https://test-poczta.danaco-nexus.pl/signed-out                     # 200 (webmail przedsionka Nexus Mail)
# przedsionek: wyjątki bez hasła i zgodność wsteczna
c https://test.danaco-nexus.pl/.well-known/openid-configuration   # 200 (Nexus Home, bez hasła)
c https://test.danaco-nexus.pl/nexus-one2/sync/wewnetrzne/x       # 404
c https://test.danaco-nexus.pl/chmura/status.php                  # 200
c https://test.danaco-nexus.pl/chmura/                            # 401
c https://test-app.danaco-nexus.pl/api/nexus-one/x                # odpowiedź aplikacji przedsionka, bez hasła
```

Nexus Home po przełączeniu: test dymny `NEXUS_HOME_SMOKE_SITE_URL=https://danaco-nexus.pl` (`nexus-home/deploy/README.md`).
Dziennik serwera Caddy: `/danaco-nexus/danaco-services/logs/caddy/caddy.log`; błędy certyfikatów nowych nazw pojawiają się tam,
a nie w odpowiedziach.

### 5. Powrót do poprzedniej konfiguracji

```bash
for f in 00-nexus-wspolne danaco-nexus-aplikacja danaco-nexus-cloud danaco-nexus-home danaco-nexus-produkty danaco-nexus-witryna; do
  sudo mv /etc/caddy/witryny/$f.caddy "$K"/
done
sudo cp -a "$K"/danaco-nexus.caddy "$K"/danaco-nexus.rozdzial-app.caddy /etc/caddy/witryny/
sudo -u caddy /danaco-nexus/danaco-services/caddy/caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload danaco-caddy
```

Dawny układ jest też w `main` (`danaco-nexus.caddy` i `rozdzial-app.caddy.projekt` jako
`danaco-nexus.rozdzial-app.caddy`), gdyby punktu `$K` zabrakło. Po powrocie `https://danaco-nexus.pl/` znów podaje
aplikację Nexus, a `https://test.danaco-nexus.pl/` — jej przedsionek; nazwy `nexus.`, `one.`, `poczta.` i `test-nexus.`,
`test-one.`, `test-poczta.` przestają odpowiadać (serwer Caddy zwraca 404). Przeglądarki i wyszukiwarki mogły zapamiętać
przekierowania 301 na `app.` i `nexus.`, więc przez jakiś czas klienci trafiają pod te adresy; `app.` i `test-app.`
dalej działają z dawnego pliku, a `nexus.` — nie. Kontrola po powrocie: `curl -sI https://danaco-nexus.pl/api/auth/me`
(401 z aplikacji) i `https://test.danaco-nexus.pl/` (401 bez hasła).
