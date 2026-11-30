<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Serwer Caddy Nexus 1.0 – pliki witryn i wdrożenie

## Cel

Katalog `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/caddy` jest jedynym
źródłem plików witryn Caddy usług Nexus 1.0 (decyzja D7). Na serwerze działa ich kopia w repozytorium konfiguracji
serwera `/danaco-nexus/danaco-config`, katalog
`/danaco-nexus/danaco-config/danaco-server-config/services/caddy/nexus/sites`. Pliki w obu miejscach mają te same nazwy
i tę samą treść; różnicę wykrywa `wydania/wypchnij.sh` (porównanie przed promocją) i kryterium `diff -r` planu
wykonawczego.

## Usługa i plik główny

| Element | Wartość |
|---|---|
| Jednostka | `danaco-caddy.service` (konto `caddy`, binarka `/danaco-nexus/danaco-programs/bin/caddy`, Caddy 2.11) |
| Plik główny | `/etc/caddy/Caddyfile`, kopia z `danaco-server-config/services/caddy/nexus/Caddyfile` (`danaco-config-deploy`) |
| Import witryn | `import /danaco-nexus/danaco-config/danaco-server-config/services/caddy/nexus/sites/*.caddy` (alfabetycznie), potem `services/caddy/sites/default.caddy` (nieznane hosty → 404, wyzwania ACME) |
| API administracyjne | gniazdo `unix//run/caddy/admin.sock` (nie port 2019) |
| Dziennik serwera | `/danaco-nexus/danaco-services/logs/caddy/caddy.log` |
| Dzienniki witryn | `/danaco-nexus/danaco-services/logs/danaco-nexus-1.0/<produkt>/<etap>/caddy/*.access.log`, JSON, rotacja 50 MiB (staging 20 MiB), najwyżej 30 dni |

Plik główny importuje katalog `sites` wprost z gałęzi `main` repozytorium konfiguracji: scalenie zmiany do `main`
zmienia treść, którą Caddy wczyta przy najbliższym przeładowaniu.

## Układ domen

| Adres | Co | Plik |
|---|---|---|
| `danaco-nexus.pl` | Nexus Home: strona `environments/production/nexus-home/current/strona` (w tym regulamin, polityka prywatności, cookies, kontakt), zaplecze `127.0.0.1:8920` (`/api/konto`, `/api/dostep/*`, `/oauth/*`, `/saml/*`, `/.well-known/openid-configuration`, `/.well-known/jwks.json`); `/.well-known/assetlinks.json` i zgodność wsteczna (`/api/*`, `/marka/e-mail/*`) do aplikacji `127.0.0.1:8930`; stare adresy aplikacji 301 na `app.`, witryny 301 na `nexus.` | `danaco-nexus-home.caddy` |
| `www.` (https i http) | jedno 301 na `https://danaco-nexus.pl{uri}` | `danaco-nexus-home.caddy` |
| `test.` | staging Nexus Home (`127.0.0.1:8921`, strona `environments/staging/nexus-home/current/strona`), hasło; usługi Nexus One stagingu (`/nexus-one2/*`), API stagingu aplikacji (`/api/*`), chmura testowa (`/chmura/*`) | `danaco-nexus-home.caddy` |
| `app.` | aplikacja Nexus na replikach API `127.0.0.1:8930` i `127.0.0.1:8931` (bez powinowactwa, `health_uri /api/ready`; replika wyłączona wypada z rotacji) | `danaco-nexus-app.caddy` |
| `test-app.` | staging aplikacji `127.0.0.1:8950`, hasło (bez hasła: rozmowy i chmura z tokenem Bearer) | `danaco-nexus-app.caddy` |
| `api.` | samo API `8930` i usługi Nexus One drugiego toru `8990–8992` (`/nexus-one2/*`); reszta 301 na `danaco-nexus.pl` | `danaco-nexus-app.caddy` |
| `nexus.`, `test-nexus.` | strona produktu z aplikacji Nexus (`8930`, staging `8950` z hasłem); ekrany aplikacji 301 na `app.`/`test-app.`; dokumenty platformy (`/regulamin`, `/prywatnosc`, `/cookies`, `/kontakt`) 301 na `danaco-nexus.pl`/`test.` | `danaco-nexus-website.caddy` |
| `one.` | 302 na `https://danaco-nexus.pl/#nexus-one` | `danaco-nexus-products.caddy` |
| `poczta.` | 302 na `https://danaco-nexus.pl/#nexus-mail` do wydania produkcji Nexus Mail (rozdział niżej) | `danaco-nexus-products.caddy` |
| `test-one.` | hasło, potem 302 na `https://test.danaco-nexus.pl/#nexus-one` | `danaco-nexus-products.caddy` |
| `test-poczta.` | staging Nexus Mail: webmail `8900`, `/ustawienia` `8901`, `/admin` `8902`, płaszczyzna sterowania `8903`, JMAP i DAV do serwera poczty stagingu `8907`, asystent `8908`; hasło (bez hasła: token Bearer do `/v1/*` i JMAP, decyzja 40) | `danaco-nexus-products.caddy` |
| `cloud.` | Nextcloud `127.0.0.1:8940` | `danaco-nexus-cloud.caddy` |
| `mail.`, `mta-sts.`, `autoconfig.`, `nexus.mail.pl` | poczta hosta: `mail.` 404, polityka MTA-STS, autokonfiguracja klientów, strona `nexus.mail.pl` | `mail.caddy` |
| fragmenty wspólne | nagłówki, nagłówki bezpieczeństwa, zakaz ramek, dziennik bez poświadczeń, Nexus One, zaplecze i strona Nexus Home, adres klienta, pomiar `danaco-metrics`, proxy aplikacji i repliki, Nexus Mail, cechy witryn stagingu | `00-nexus-common.caddy` |

`00-nexus-common.caddy` musi sortować się przed pozostałymi plikami: fragment wczytany po bloku, który go importuje,
kończy wczytanie błędem `File to import not found`. Pliki `danaco-nexus-ziko.caddy` i `danaco-too.caddy` w katalogu
`sites` należą do innych projektów i nie mają źródła w tym katalogu.

## Zasady wspólne fragmentów

| Fragment | Zasada |
|---|---|
| `danaco-nexus-naglowki`, `danaco-nexus-bez-indeksu` | HSTS, `-Server`; nagłówki bezpieczeństwa `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` z przedrostkiem `?` (wartość zaplecza wygrywa) |
| `danaco-nexus-bez-ramek` | `X-Frame-Options: DENY` i `frame-ancestors 'none'` dla ekranów logowania Home (`/oauth/authorize`, `/zaloguj*`, `/zaloz-konto*`, `/konto*`) |
| `danaco-nexus-dziennik-bez-kodu` | `code`, `id_token_hint` i token adresu podglądu projektu (`/api/kod/podglad/<token>/…`) w dzienniku zastąpione gwiazdkami |
| `danaco-nexus-adres-klienta` | `X-Forwarded-For` i `X-Real-IP` = `{client_ip}`; usunięte `Forwarded`, `X-Client-IP`, `True-Client-IP`, `CF-Connecting-IP`, `X-Original-Forwarded-For`, `X-Nexus-Sekret`; usługi ufają im tylko od `127.0.0.1` |
| `X-Nexus-Sekret` | sekret zdarzeń konta Home usuwany z każdego żądania z zewnątrz (aplikacja, repliki, Home, Nexus One, Nexus Mail) |
| ścieżki wewnętrzne | `/api/wewnetrzne/…` (Nexus), `/nexus-one2/*/wewnetrzne/…` (Nexus One), `/wewnetrzne/…` i `/v1/service/…` (Nexus Mail) → 404; wzorzec `(\W|$)` łapie też `;` i `.` po nazwie |
| repozytorium Linuksa Nexus One | `/nexus-one2/update/repo/{dists,pool,rpm,linux}`, `nexus-one.asc`, `nexus-one.repo` → 404 do wydania Linuksa (ADR-0078 Nexus One) |
| limity ciał żądań | Home: 4 MB na hoście poza `/api/*` i `/marka/e-mail/*` (te 2 GB), zaplecze Home 4 MB, strona 64 KB; Nexus One: konto 4 MB, Sync i aktualizacje 16 MB; Nexus Mail: trasy płaszczyzny sterowania 64 KB, odbiornik push 1 MB, klucze OpenPGP 256 KB, konta zewnętrzne i asystent 16 MB, JMAP i webmail bez limitu Caddy |
| `danaco-metrics` | `/_o.js` z `/danaco-nexus/danaco-services/danaco-diagnostic/app/metrics` i odbiór `/_o` (204) na hostach Home, `app.`, `test-app.`, `nexus.`, `test-nexus.` |

## Sekrety

Caddy czyta je wprost z `/etc/danaco/secrets/danaco-nexus-1.0/caddy/` (`caddy:caddy`, `0600`):

| Plik | Użycie |
|---|---|
| `staging-password` | `import` w `basic_auth` każdej witryny stagingu (wpis `użytkownik skrót-bcrypt`) |
| `cloud-sso-secret` | `{file.…}` w bloku `cloud.` |
| `cloud-sso-secret-staging` | `{file.…}` w trasie `/chmura/*` bloku `test.` (brak pliku = pusty nagłówek, bez błędu wczytania) |

Brak pliku wskazanego przez `import` przerywa wczytanie całej konfiguracji. Rotacja:
`/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/kontrole/ROTACJA-SEKRETOW.md`.

## Zmiana i wdrożenie

Zmianę wprowadza się w tym katalogu (gałąź, testy, scalenie do `main` repozytorium głównego), a potem w repozytorium
konfiguracji serwera:

```bash
R=/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/caddy
C=/danaco-nexus/danaco-projects/danaco-nexus-1.0/worktrees/danaco-config/<drzewo gałęzi roboczej>
S=$C/danaco-server-config/services/caddy/nexus/sites
for f in "$R"/*.caddy; do cp "$f" "$S/"; done
diff -r -x README.md -x danaco-nexus-ziko.caddy -x danaco-too.caddy "$R" "$S" | grep -v '^Only in .*: README.md'   # brak różnic
```

Walidacja konfiguracji z gałęzi roboczej (kopia pliku głównego z importem katalogu kopii, konto `caddy`, bo pliki
sekretów są `0600`):

```bash
V=$(mktemp -d /tmp/caddy-proba-XXXXXX); chmod 755 "$V"; mkdir "$V/sites"; cp "$S"/*.caddy "$V/sites/"; chmod 644 "$V"/sites/*
sed "s#/danaco-nexus/danaco-config/danaco-server-config/services/caddy/nexus/sites/\*.caddy#$V/sites/*.caddy#; s#^\tadmin unix//run/caddy/admin.sock#\tadmin off#" /etc/caddy/Caddyfile > "$V/Caddyfile"
cd /tmp && sudo -u caddy /danaco-nexus/danaco-programs/bin/caddy validate --config "$V/Caddyfile" --adapter caddyfile   # Valid configuration, kod 0
```

Wdrożenie: scalenie gałęzi roboczej do `main` repozytorium `/danaco-nexus/danaco-config`, `sudo danaco-config-deploy
--deploy`, `sudo systemctl reload danaco-caddy`, lista kontrolna niżej. Punkt przywracania: rewizja `main`
repozytorium konfiguracji sprzed scalenia; powrót = `git reset` do tej rewizji (repozytorium należy do `root`, więc
`sudo git -C /danaco-nexus/danaco-config …`) i ponowne przeładowanie.

## Lista kontrolna po przeładowaniu (tylko GET i HEAD)

```bash
c() { curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" "$@"; }
systemctl is-active danaco-caddy                                  # active
for p in / /zaloguj /zaloz-konto /regulamin /prywatnosc /cookies /kontakt; do printf '%s ' $p; c https://danaco-nexus.pl$p; done   # 200
c https://danaco-nexus.pl/.well-known/openid-configuration       # 200
c https://danaco-nexus.pl/.well-known/assetlinks.json            # 200
for p in /cennik /zastosowania /nexus /start /portal; do printf '%s ' $p; c https://danaco-nexus.pl$p; done   # 301 na nexus.
c https://nexus.danaco-nexus.pl/regulamin                        # 301 https://danaco-nexus.pl/regulamin
c https://danaco-nexus.pl/api/wewnetrzne/x                       # 404
c https://app.danaco-nexus.pl/api/wewnetrzne/x                   # 404
c https://app.danaco-nexus.pl/                                   # 200
c https://api.danaco-nexus.pl/nexus-one2/sync/wewnetrzne/x       # 404
c https://api.danaco-nexus.pl/nexus-one2/update/repo/nexus-one.asc   # 404
c https://one.danaco-nexus.pl/; c https://poczta.danaco-nexus.pl/   # 302 na danaco-nexus.pl/#…
c https://cloud.danaco-nexus.pl/status.php                       # 200
for h in test test-app test-nexus test-one test-poczta; do printf '%s ' $h; c https://$h.danaco-nexus.pl/; done   # 401 ×5
c -H 'Authorization: Bearer x' https://test-poczta.danaco-nexus.pl/v1/me/push-devices   # 401 płaszczyzny sterowania (nie Basic Auth Caddy)
c https://test-poczta.danaco-nexus.pl/v1/service/accounts        # 404
curl -sI https://danaco-nexus.pl/ | grep -ci '^server:'          # 0
```

## Wydanie produkcji Nexus Mail

Do pierwszego wydania produkcji Nexus Mail (`danaco-nexus-mail@production`, porty `8910–8913`, asystent `8917`)
`poczta.` przekierowuje na sekcję produktu w Nexus Home. Wydanie zastępuje w `danaco-nexus-products.caddy` blok
`poczta.danaco-nexus.pl` treścią bloku `test-poczta.` bez hasła i bez `danaco-nexus-staging`, z nagłówkami
`danaco-nexus-bez-indeksu`, dziennikiem
`/danaco-nexus/danaco-services/logs/danaco-nexus-1.0/nexus-mail/production/caddy/poczta.access.log` i wierszem
`import danaco-nexus-mail 127.0.0.1:8910 127.0.0.1:8911 127.0.0.1:8912 127.0.0.1:8913 127.0.0.1:8080 127.0.0.1:8917`,
po czym przechodzi drogę „Zmiana i wdrożenie”.

## Kryteria odbioru

| Kryterium | Polecenie | Wynik |
|---|---|---|
| treść zgodna z serwerem | `diff -r` z rozdziału „Zmiana i wdrożenie” | brak różnic |
| konfiguracja poprawna | `caddy validate` z rozdziału „Zmiana i wdrożenie” | `Valid configuration`, kod 0 |
| testy plików | `pytest -n 4 platforma/testy` w repozytorium głównym | kod 0 |
| działanie | lista kontrolna po przeładowaniu | kody jak w komentarzach |
