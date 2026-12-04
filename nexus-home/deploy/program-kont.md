<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Wdrożenie programu kont Nexus Home

| | |
|---|---|
| **Produkt** | Danaco Nexus 1.0 — Nexus Home, program kont (`nexus_accounts`) |
| **Klasa dokumentu** | Procedura wdrożenia |
| **Status** | Przygotowana (plan wykonawczy, P1 kroki 4–5); wykonanie w etapie wdrożenia po zamknięciu planu |
| **Data** | 2026-11-15 |
| **Decyzje** | D3–D6 planu wykonawczego; ADR-0021 (`/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/internal-repositories/nexus-home/dokumentacja/adr/0021-program-kont.md`) |

## 1. Cel i warunek wejścia

Program kont obsługuje konta klientów, logowanie, sesje, drugi składnik, dostawcę OpenID Connect, SSO i SAML jako usługa `danaco-nexus-accounts` na koncie `danaco-nexus-auth` (UID i GID 1070), z bazą `nexus_accounts`. Nexus Home zostaje usługą planów, płatności, `/api/dostep` i strony.

Warunek wejścia przed krokiem 5 tej procedury (przełączenie ruchu): (a) wewnętrzne API między programami (dane konta dla płatności, zakończenie subskrypcji przed usunięciem konta, zdarzenia lejka, organizacja konta dla SAML) — scalone (`nexus_home/service_auth.py`, trasy `/wewnetrzne/program-kont/…` i `/wewnetrzne/home/…`, test `backend/tests/test_internal_api.py`); (b) moduły Home czytające konta (`nexus_home/api/platnosci.py`, `api/rodzina_firma.py`, `api/administracja.py` — sesja konta po ciasteczku przez `account_directory.wymagaj_konta`; `dostep.py`, `api/dostep.py` — token dostępu i akceptacja powierzenia; `aplikacje.py`; zgody zakupu; hasło przy czyszczeniu Sync z limitem prób; `cli.py` — polecenia planów i płatności łączą `account_directory` z programem kont przy `NEXUS_HOME_ACCOUNTS_URL`) — scalone: trasy `/wewnetrzne/program-kont/{sesja,token-dostepu,konta/<id>/powierzenie,konta/<id>/zgody-zakupu,konta/<id>/haslo}`, test granicy `backend/tests/test_account_boundary.py` (`MODULY_HOME`) i test `test_trasy_home_czytaja_konta_z_programu_kont`; polecenia kont `nexus-home-cli` (`konto pokaz|blokuj|odblokuj|mfa-wylacz`, `poczta`, `wylogowania-zaplecza`, `zdarzenia-aplikacji`, `usuwanie-sync`, `oidc-klucze`, `mfa-klucz`, `konta-startowe`, `przenies-konta`, `zmiana-dokumentow`) działają na bazie Home; po kroku 5 `konto pokaz|blokuj|odblokuj|mfa-wylacz` wykonuje się przez `deploy/nexus-accounts-cli.sh <etap>`, a pozostałe polecenia kont trzeba przenieść do `nexus-accounts-cli` przed rewizją (c); (c) rewizja Home usuwająca tabele kont z `nexus_home` po przeniesieniu danych — scalona jako osobny łańcuch Alembic poza hakiem wydania (`nexus_home/migrations/account_tables`, `nexus_home/account_tables_removal.py`, polecenie `schemat --usun-tabele-kont`, krok 7 niżej; wyjątek opisany w `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/wydania/COFNIECIE-PO-MIGRACJI.md`). Do spełnienia (b) i (c) kroki 1–4 wolno wykonać na stagingu, a ruch obsługuje `danaco-nexus-home-staging`.

Wewnętrzne API włączają trzy ustawienia: `NEXUS_HOME_ACCOUNTS_URL` (Home → program kont, np. `http://127.0.0.1:8923` na stagingu), `NEXUS_ACCOUNTS_HOME_URL` (program kont → Home, np. `http://127.0.0.1:8921`) i plik klucza `secrets/internal-api-key` w katalogu sekretów obu programów etapu (ta sama treść, co najmniej 32 bajty, prawa `0600`, konto pliku jak pozostałych sekretów programu). Żądania niosą nagłówek `X-Nexus-Podpis` (HMAC-SHA256 czasu, metody, ścieżki i skrótu treści; okno 300 s); bez pliku klucza trasy `/wewnetrzne/…` odpowiadają 404, a bez adresu programy działają jak jeden proces na wspólnej bazie. Caddy nie przekazuje ścieżek `/wewnetrzne/…` na zewnątrz.

## 2. Układ na serwerze

| Element | Produkcja | Staging |
|---|---|---|
| Usługa | `danaco-nexus-accounts.service`, 127.0.0.1:8922 | `danaco-nexus-accounts-staging.service`, 127.0.0.1:8923 |
| Szablon jednostki | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/jednostki/szablony/danaco-nexus-accounts.service.szablon` | `…/danaco-nexus-accounts-staging.service.szablon` |
| Kod wersji | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus-accounts/current` | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus-accounts/current` |
| Dane (zapis usługi, dzienniki `data/logs`) | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus-accounts/data` | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/staging/nexus-accounts/data` |
| Konfiguracja i sekrety | `/etc/danaco/secrets/danaco-nexus-1.0/nexus-accounts/production` | `/etc/danaco/secrets/danaco-nexus-1.0/nexus-accounts/staging` |
| Baza PostgreSQL | `nexus_accounts` (rola `nexus_accounts`) | `nexus_accounts_staging` (rola `nexus_accounts_staging`) |
| Wydania | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/releases/nexus-accounts/<znacznik>` (element `nexus-accounts`, plik `wydania/nexus-accounts.conf`) | jak produkcja |

Katalogi `releases/nexus-accounts` i `environments/<etap>/nexus-accounts` powstają przy pierwszym wydaniu.

## 3. Pliki konfiguracji etapu

Katalog `/etc/danaco/secrets/danaco-nexus-1.0/nexus-accounts/<etap>`, konto i grupa pliku `danaco-nexus-auth`, prawa katalogu `0700`, plików `0600`:

| Plik | Treść |
|---|---|
| `nexus-accounts.env` | zmienne `NEXUS_ACCOUNTS_*` (pola jak `NEXUS_HOME_*` Nexus Home): `NEXUS_ACCOUNTS_DATABASE_URL`, `NEXUS_ACCOUNTS_DATA_DIR`, `NEXUS_ACCOUNTS_PUBLIC_URL`, `NEXUS_ACCOUNTS_OIDC_WYSTAWCA` (`https://danaco-nexus.pl`, staging `https://test.danaco-nexus.pl`), `NEXUS_ACCOUNTS_COOKIE_DOMAIN`, adresy klientów OIDC i wylogowania zaplecza (jak w `nexus-home.env`), `NEXUS_ACCOUNTS_HOME_DATABASE_URL` tylko na czas przeniesienia danych |
| `secrets.env` | hasło roli bazy i inne wartości poufne zmiennych (`0600`) |
| `secrets/mfa-klucz` | klucz szyfrujący sekrety TOTP (32 bajty); przy przeniesieniu kopia klucza Nexus Home, inaczej sekrety TOTP są nieczytelne |
| `secrets/turnstile-sekret` | sekret Cloudflare Turnstile |
| `secrets/system-mail.json` | konto SMTP poczty systemowej (format `poczta-systemowa.json`) |
| `secrets/zdarzenia-nexus`, `secrets/zdarzenia-sync`, `secrets/zdarzenia-mail` | sekrety podpisu zdarzeń konta dla aplikacji |
| `secrets/nexus-one-sync-secret`, `secrets/nexus-mail-sekret-usluga`, `secrets/nexus-sekret-wewnetrzny` | sekrety wywołań Sync, Nexus Mail i Nexusa |
| `secrets/sso-google-sekret`, `secrets/sso-microsoft-sekret` | sekrety klientów SSO |
| `config/oidc-klucze/` (w katalogu danych etapu, obok `data`) | klucze ES256 wystawcy — kopia kluczy Nexus Home (ten sam wystawca, te same `kid`) |
| `secrets/internal-api-key` | klucz wewnętrznego API (co najmniej 32 bajty) — ta sama treść co `secrets/internal-api-key` Nexus Home etapu |

Ruch wychodzący (SMTP, Google, Microsoft) idzie przez proxy `danaco-api-gateway` (`HTTPS_PROXY`, D18): plik `egress-proxy.conf` jednostek programu kont dopisuje się w `/danaco-nexus/danaco-config/danaco-server-config/deploy/manifest.tsv` przy wdrożeniu; konto `danaco-nexus-auth` jest już na liście `clients` proxy.

## 4. Kroki (staging, potem produkcja)

1. Baza: rola i baza `nexus_accounts_staging` w klastrze `danaco-nexus-postgres`, połączenie TCP z hasłem z `secrets.env`.
2. Konfiguracja etapu z rozdz. 3 (kopie `mfa-klucz` i kluczy OIDC z Nexus Home etapu).
3. Wydanie: `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/wydania/zbuduj.sh nexus-accounts`, potem promocja na staging; hak `deploy/wydania/nexus-accounts.sh` wykonuje `deploy/nexus-accounts-cli.sh staging schemat --migruj` przed przełączeniem.
4. Dane: przy zatrzymanym zapisie kont w Home (okno serwisowe) `sudo deploy/nexus-accounts-cli.sh staging przenies-dane` z `NEXUS_ACCOUNTS_HOME_DATABASE_URL` bazy Home etapu; polecenie odmawia (kod 1), gdy baza kont ma już dane.
5. Jednostki: wiersze `danaco-nexus-accounts-staging.service` w `/danaco-nexus/danaco-config/danaco-server-config/systemd/nexus/enabled.tsv` i pliki z `renderuj.py`, wdrożenie `danaco-config-deploy`; trasy: w bloku `test.danaco-nexus.pl` pliku `platforma/caddy/danaco-nexus-home.caddy` wiersz `import danaco-nexus-accounts-trasy 127.0.0.1:8923` przed `import danaco-nexus-home-zaplecze 127.0.0.1:8921`, kopia w `services/caddy/nexus/sites`, `caddy validate`, przeładowanie Caddy.
6. Kontrola (rozdz. 5); przy błędzie: usunięcie wiersza `import danaco-nexus-accounts-trasy`, przeładowanie Caddy (ruch wraca do Home, którego tabele kont nie zostały zmienione).
7. Tabele kont w bazie Home (po kontroli z rozdz. 5 i przeniesieniu pozostałych poleceń kont do `nexus-accounts-cli`): `sudo deploy/nexus-home-cli.sh staging schemat --usun-tabele-kont --baza-kont <adres bazy programu kont>` — porównanie liczby wierszy każdej tabeli kont i liczba kont z Home nieobecnych w bazie programu kont (kod 0 zgodne, 1 różnice); przy zgodności to samo z `--wykonaj`. Od tej chwili Home etapu startuje wyłącznie z `NEXUS_HOME_ACCOUNTS_URL` i kluczem wewnętrznego API, a cofnięcie ruchu do Home (krok 6) wymaga `schemat --odtworz-tabele-kont --wykonaj` i kopii danych kont z bazy programu kont.
8. Produkcja: kroki 1–7 z adresami produkcji (8922, `danaco-nexus.pl`).

## 5. Kryteria odbioru

| Kryterium | Polecenie | Wynik |
|---|---|---|
| Schemat bazy kont aktualny | `sudo deploy/nexus-accounts-cli.sh staging schemat --stan` | kod 0 |
| Usługa działa | `systemctl is-active danaco-nexus-accounts-staging` | `active` |
| Zdrowie i OIDC | `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8923/api/konto/stan` oraz `…/.well-known/jwks.json` | `200` i `200` |
| Test dymny wydania | `wydania/dym.sh nexus-accounts staging` | kod 0 |
| Trasy przez Caddy | `curl -s -o /dev/null -w '%{http_code}' https://test.danaco-nexus.pl/.well-known/openid-configuration` | `200`, `issuer` = `https://test.danaco-nexus.pl` |
| Scenariusze end-to-end | `wydania/e2e.sh staging` | kod 0 |
| Tabele kont usunięte z bazy Home (po kroku 7) | `sudo deploy/nexus-home-cli.sh staging schemat --usun-tabele-kont --baza-kont <adres>` | kod 0, `Tabele kont są już usunięte z bazy Nexus Home.` |
