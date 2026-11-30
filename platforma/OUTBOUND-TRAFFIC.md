<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Ruch wychodzący Nexus 1.0 przez bramę `danaco-api-gateway`

| | |
|---|---|
| **Nazwa** | Ruch wychodzący Nexus 1.0 — ścieżka połączeń przez bramę API |
| **Grupa** | Danaco Nexus 1.0 / platforma |
| **Opis** | Jak usługi Nexus 1.0 łączą się z modelem, Stripe, Google (OAuth, FCM, mowa), usługami push i serwerami SMTP; które połączenia przechodzą przez bramę, gdzie jest konfiguracja, jakie są ograniczenia i jak sprawdzić ścieżkę. |
| **Decyzja** | D18 planu wykonawczego (15.11.2026): ruch do Stripe, Google, usług push i SMTP idzie przez `danaco-api-gateway`, ścieżka opisana w jednym dokumencie. D29 (15.11.2026): kontenery Nexus Mail stagingu (sieć Docker inna niż sieć hosta) łączą się przez nasłuch proxy na adresie hosta w swojej sieci z ograniczeniem do sieci źródłowej stagingu; produkcja (sieć hosta) przez zmienne stosu i wpis UID. D31 (runda 4): reguła ufw dla nasłuchu proxy w sieci stagingu i stała podsieć `172.20.0.0/16` w `compose.host-staging.yaml`. D32 (runda 4): kontenery Nexus Mail produkcji działają jako osobne konto `danaco-nexus-mail` (UID 1076, bez wyjątku reguły `danaco_api_egress`), wpisane w `clients` proxy. |
| **Ścieżka** | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/OUTBOUND-TRAFFIC.md` |
| **Data** | 2026-11-18 |

## 1. Terminy

| Termin | Znaczenie |
|---|---|
| brama modelu | Proces `danaco-api-gateway serve` (`danaco-api-gateway.service`, `127.0.0.1:18480`): jedyna droga do API dostawcy modelu, z poświadczeniami sesji i pulą kont modelu. |
| proxy ruchu wychodzącego | Proces `danaco-api-gateway egress` (`danaco-api-gateway-egress.service`, `127.0.0.1:18482`): tunele HTTP `CONNECT` usług Nexus do usług zewnętrznych. Ten sam program bramy, osobny proces i osobna jednostka; brama modelu działa bez zmian. |
| tunel | Połączenie TCP zestawione przez proxy po żądaniu `CONNECT nazwa:port`; treść (TLS) przechodzi bez odszyfrowania. |
| nasłuch sieci kontenerów | Dodatkowy nasłuch proxy na prywatnym adresie hosta w sieci Docker (pole `networks` w `egress.json`), np. `172.20.0.1:18482` w sieci `nexus-mail-staging_internal`. Klienta rozpoznaje adres źródłowy (lista `sources`), nie UID: procesy kontenerów w sieci Docker nie występują w tablicach gniazd hosta. |
| grupa celów | Nazwana lista nazw i portów w `egress.json` (`stripe`, `google`, `push`, `smtp`); nazwa grupy trafia do dziennika. |
| cele pozostałe | Cele spoza grup; przy `other.allowed: true` dopuszczone na porcie 443 (grupa `other` w dzienniku). |

## 2. Ścieżki połączeń

| Połączenie | Ścieżka | Wymuszenie |
|---|---|---|
| Usługa Nexus → model | `ANTHROPIC_BASE_URL=http://127.0.0.1:18480` → brama modelu → API dostawcy | Reguła nftables `danaco_api_egress` (`/etc/nftables.d/danaco-api-egress.nft`) odrzuca połączenia z adresami dostawcy modelu wszystkich kont poza UID 1087 (`danaco-api-gateway`) i 1000 (`danaco-breakglass`). |
| Usługa Nexus → Stripe, Google, push, SMTP 465/587, inne HTTPS | `HTTPS_PROXY=http://127.0.0.1:18482` → proxy ruchu wychodzącego → cel | Zmienne środowiska z pliku `egress-proxy.conf` jednostki; proxy przyjmuje tylko konta z `clients` (UID z `/proc/net/tcp`), łączy się tylko z adresami publicznymi. |
| Kontener Nexus Mail produkcji (sieć hosta) → FCM, Google i Microsoft (konta zewnętrzne) | `NODE_USE_ENV_PROXY=1`, `HTTPS_PROXY=http://127.0.0.1:18482` (kontener `control-plane`, `compose.host-mail.yaml`) → proxy ruchu wychodzącego → cel | Usługi produkcji w sieci hosta działają jako konto hosta `danaco-nexus-mail` (UID i GID 1076, `user: '1076:1076'`); proxy przyjmuje je z `clients`, sieć hosta daje ten UID w tablicach gniazd hosta. UID 1076 nie ma wyjątku reguły `danaco_api_egress`, więc proces kontenera nie połączy się z API dostawcy modelu z pominięciem bramy (D32). |
| Kontener Nexus Mail stagingu (sieć `nexus-mail-staging_internal`, stała podsieć `172.20.0.0/16`) → cele HTTPS | `NODE_USE_ENV_PROXY=1`, `HTTPS_PROXY=http://172.20.0.1:18482` (kontener `control-plane`, `compose.host-staging.yaml`) → nasłuch sieci kontenerów proxy → cel | Reguła ufw (D31) dopuszcza `172.20.0.0/16` → `172.20.0.1:18482`; nasłuch przyjmuje tylko adresy źródłowe `172.20.0.0/16`, inna sieć kontenerów dostaje 403. Zmienne obowiązują od wydania stagingu Nexus Mail z tym plikiem (ograniczenie O3). |
| Usługa Nexus → domeny Nexus i adresy lokalne | bezpośrednio | `NO_PROXY=localhost,127.0.0.1,::1,danaco-nexus.pl,.danaco-nexus.pl,nexus.mail.pl,.nexus.mail.pl` |
| Proxy → API dostawcy modelu | odrzucone | Proces proxy działa na koncie dynamicznym systemd (UID spoza 1000 i 1087), więc reguła `danaco_api_egress` odrzuca takie połączenie: proxy nie omija bramy modelu. |

## 3. Elementy Nexus 1.0 i ich połączenia

| Element | Jednostki (konto) | Cele zewnętrzne | Biblioteka klienta | Przez proxy |
|---|---|---|---|---|
| Nexus Home | `danaco-nexus-home`, `danaco-nexus-home-staging` (`danaco-nexus`) | Stripe (`api.stripe.com`), Google i Microsoft (logowanie SSO), CAPTCHA | `httpx` (czyta `HTTPS_PROXY` i `NO_PROXY`, gdy kod nie podaje `transport=`) | tak |
| Nexus API, worker, media | `danaco-nexus-{api,worker,media}`, `danaco-nexus-{staging,worker-staging,media-staging}` (`danaco-nexus-agent`) | Google mowa (`texttospeech.googleapis.com`, `speech.googleapis.com`), kalendarze, źródła naukowe | `httpx` | tak; wyjątek O5 |
| Nexus — etap 4 (druga replika API, drugi proces roboczy, indeksowanie, mowa) | `danaco-nexus-{api-replika,worker-2,indexer,mowa}` (`danaco-nexus-agent`) | jak Nexus API | `httpx` | tak (pliki `egress-proxy.conf` wdrożone; obowiązują od pierwszego uruchomienia jednostek) |
| Powiadomienia web push Nexusa | `danaco-nexus-notify`, `danaco-nexus-notify-staging` (`danaco-nexus`) | `fcm.googleapis.com`, `*.push.services.mozilla.com`, `web.push.apple.com`, `*.notify.windows.com` | `pywebpush` (`requests`) | tak |
| Program kont Nexus Home | `danaco-nexus-accounts`, `danaco-nexus-accounts-staging` (`danaco-nexus-auth`) | jak Nexus Home | `httpx` | tak (konto w `clients`, pliki `egress-proxy.conf` wdrożone przed jednostkami; obowiązują od pierwszego uruchomienia) |
| Nexus Mail — płaszczyzna sterowania | kontener `control-plane` stosu `danaco-nexus-mail@<etap>` (produkcja: konto hosta `danaco-nexus-mail`, UID 1076; staging: UID 1000, konto `node` obrazu w sieci mostu) | FCM (`fcm.googleapis.com`, `oauth2.googleapis.com`), APNs (`api.push.apple.com`), Google i Microsoft (konta zewnętrzne) | `fetch` Node 24 (zmienne proxy tylko z `NODE_USE_ENV_PROXY=1`), APNs przez `node:http2` | produkcja: tak (`compose.host-mail.yaml`, od wydania produkcji Nexus Mail); staging: tak (`compose.host-staging.yaml`, od wydania stagingu Nexus Mail; nasłuch i reguła ufw działają od 18.11.2026) — O3; APNs nie (O4) |
| Nexus One Sync | kontenery `danaco-nexus-one@<etap>` | brak połączeń z Google (`googleapis.com` w kodzie to wyłącznie nazwy zakresów Chromium) | — | nie dotyczy |
| Poczta systemowa Nexusa i Nexus Home | jak wyżej | serwer SMTP z pliku `system-mail.json` etapu | `smtplib` | nie (ograniczenie O1) |

## 4. Pliki konfiguracji

| Plik na serwerze | Źródło w repozytorium | Zawartość |
|---|---|---|
| `/etc/systemd/system/danaco-api-gateway-egress.service` | `/danaco-nexus/danaco-config/danaco-server-config/systemd/danaco-api-gateway-egress.service` | Jednostka proxy: konto dynamiczne systemd, plik `egress.json` przez `LoadCredential`, kontrola konfiguracji przed startem (`egress --check`), ponowne uruchomienie po awarii. Włączenie: wiersz `multi-user.target.wants/danaco-api-gateway-egress.service` w `/danaco-nexus/danaco-config/danaco-server-config/systemd/nexus/enabled.tsv`. |
| `/danaco-nexus/danaco-services/danaco-api-gateway/config/egress.json` | `/danaco-nexus/danaco-config/danaco-server-config/api-gateway/config/egress.json` | Adres `127.0.0.1`, port `18482`, `clients` (`danaco-nexus-agent`, `danaco-nexus`, `danaco-nexus-auth`, `danaco-nexus-mail` — kontenery Nexus Mail produkcji, UID 1076), `networks` (`nexus-mail-staging`: adres `172.20.0.1`, źródła `172.20.0.0/16`), grupy `stripe`, `google`, `push`, `smtp` (każda nazwa, porty 465 i 587), `other` (`allowed: true`, port 443), limity czasu 10 s i 300 s, `max_connections` 512. |
| `/danaco-nexus/danaco-services/danaco-api-gateway/lib/danaco_api_gateway/gateway_egress.py` | `/danaco-nexus/danaco-config/danaco-server-config/api-gateway/src/danaco_api_gateway/gateway_egress.py` | Kod proxy; specyfikacja w rozdziale 16 `/danaco-nexus/danaco-config/danaco-server-config/api-gateway/README.md`. |
| `/etc/systemd/system/<jednostka>.service.d/egress-proxy.conf` dla 16 jednostek z rozdziału 3 | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/jednostki/overlays/egress-proxy.conf`, kopia identyczna `/danaco-nexus/danaco-config/danaco-server-config/systemd/nexus/danaco-nexus/egress-proxy.conf` (16 wierszy `deploy/manifest.tsv`) | `HTTPS_PROXY`, `https_proxy`, `NO_PROXY`, `no_proxy`; `Wants=` i `After=danaco-api-gateway-egress.service`. |
| — | `/danaco-nexus/danaco-config/danaco-server-config/services/ports.tsv` | Wiersz portu `18482` (`danaco-api-gateway-egress`). |
| kontener `control-plane` stosu `nexus-mail-production` | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/internal-repositories/nexus-mail/infrastruktura/compose/compose.host-mail.yaml` (eksport w `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/nexus-mail/infrastruktura/compose/compose.host-mail.yaml`) | `NODE_USE_ENV_PROXY=1`, `HTTPS_PROXY=http://127.0.0.1:18482`, `NO_PROXY` jak w `egress-proxy.conf`; `user: '1076:1076'` we wszystkich usługach w sieci hosta. |
| kontener `control-plane` stosu `nexus-mail-staging` | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/internal-repositories/nexus-mail/infrastruktura/compose/compose.host-staging.yaml` (eksport w `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/nexus-mail/infrastruktura/compose/compose.host-staging.yaml`) | `NODE_USE_ENV_PROXY=1`, `HTTPS_PROXY=http://172.20.0.1:18482`, `NO_PROXY` jak w `egress-proxy.conf`; sieć `internal` z `ipam.config: [{subnet: 172.20.0.0/16, gateway: 172.20.0.1}]`. |
| konto `danaco-nexus-mail` (UID i GID 1076) | wiersz w `/danaco-nexus/danaco-config/danaco-users-config/accounts.tsv` (rodzaj `program`, `dom=/nonexistent,bez-ssh,mechaniczny`), zakłada `danaco-accounts create danaco-nexus-mail` | Konto procesów kontenerów Nexus Mail produkcji w sieci hosta; wpisy ACL sekretów produkcji (`infrastruktura/deploy/stos/uprawnienia-sekretow.sh production`). |
| reguła ufw `172.20.0.1 18482/tcp` z `172.20.0.0/16` | wykaz reguł w `/danaco-nexus/danaco-config/danaco-server-config/network/nexus/ufw/README.md` (reguły ufw nie mają kopii w repozytorium) | `ufw allow proto tcp from 172.20.0.0/16 to 172.20.0.1 port 18482 comment 'danaco-api-gateway-egress nexus-mail-staging'` (D31). |

Wdrożenie: `danaco-config-deploy --deploy` z klonu `/danaco-nexus/danaco-config` po scaleniu do `main`. Zmiana pliku
`egress-proxy.conf` obowiązuje po ponownym uruchomieniu jednostki usługi; zmiana `egress.json` po ponownym uruchomieniu
jednostki `danaco-api-gateway-egress`.

## 5. Dziennik

`journalctl -u danaco-api-gateway-egress` — jeden wiersz JSON na połączenie: `time`, `uid`, `account`, `host`, `port`,
`group`, `status` (200 tunel; 400, 403, 405, 408, 502, 503, 504 odmowa albo błąd), `reason` (przy odmowie), `sent`,
`received`, `seconds`; dla nasłuchu sieci kontenerów `account` jest nazwą sieci z `networks`, `uid` jest puste,
a `source` podaje adres kontenera. Przykłady:

```
{"time": "2026-11-15T11:17:50Z", "uid": 1075, "account": "danaco-nexus", "host": "api.stripe.com", "port": 443, "group": "stripe", "status": 200, "sent": 1790, "received": 9810, "seconds": 0.082}
{"time": "2026-11-15T12:58:20Z", "uid": null, "account": "nexus-mail-staging", "host": "", "port": 0, "group": "", "status": 403, "sent": 0, "received": 0, "source": "5.39.69.152", "reason": "adres źródłowy spoza sieci nexus-mail-staging", "seconds": 0.0}
```

Zestawienie celów z ostatniej doby:
`journalctl -u danaco-api-gateway-egress --since -24h -o cat | jq -r 'select(.group != null) | "\(.group) \(.host) \(.status)"' | sort | uniq -c`.

## 6. Ograniczenia

| # | Ograniczenie | Skutek | Rozwiązanie |
|---|---|---|---|
| O1 | `smtplib` (Python) nie obsługuje proxy; poczta systemowa Nexusa (`nexus/backend/nexus/mail.py`) i Nexus Home (`nexus-home/backend/nexus_home/poczta/smtp.py`) łączy się z serwerem SMTP bezpośrednio. | SMTP 465/587 aplikacji omija proxy, choć grupa `smtp` jest gotowa. | Prośby do P1 i P3 w `dokumentacja/plan-wykonawczy/stan/P2.md`: gniazdo z tunelu `CONNECT` przekazane do `smtplib`, gdy `HTTPS_PROXY` jest ustawione, a serwer nie jest w `NO_PROXY`. |
| O2 | Doręczanie poczty do serwerów MX (port 25) wykonuje serwer poczty hosta (Stalwart, `danaco-mail-server.service`), który nie obsługuje proxy; adres nadawczy i rekord PTR muszą być adresem serwera. | Ruch MTA (25) idzie bezpośrednio. | Decyzja D-R3-1 w `dokumentacja/plan-wykonawczy/stan/P2.md`. |
| O3 | Staging Nexus Mail (sieć Docker `nexus-mail-staging_internal`): regułę ufw dla `172.20.0.1:18482` dodano 18.11.2026 (D31), a zmienne `NODE_USE_ENV_PROXY=1`, `HTTPS_PROXY=http://172.20.0.1:18482`, `NO_PROXY` i stała podsieć `172.20.0.0/16` są w `compose.host-staging.yaml`; działający stos stagingu (wydanie `nr-10`) przejmie je dopiero z następnym wydaniem stagingu. Przy pierwszym `up` z tym plikiem Compose zakłada sieć `internal` od nowa (zatrzymuje kontenery projektu), a sieć z kontenerem spoza projektu (`nexus-mail-staging-clamd-d19`) kończy `up` błędem „network has active endpoints” — ten kontener usuwa się przed wydaniem. Proxy nie wymusza drogi: kontenery w sieci mostu mogą łączyć się bezpośrednio (łańcuch `forward`, poza regułą `danaco_api_egress`). | Do wydania stagingu FCM i logowanie kont zewnętrznych Nexus Mail stagingu idą bezpośrednio. | Wydanie stagingu Nexus Mail (etap następny planu) poprzedzone `docker rm -f nexus-mail-staging-clamd-d19`; kontrola: kryterium „Zmienne stosu stagingu Nexus Mail” w rozdziale 8 na działającym kontenerze. |
| O4 | APNs przez `node:http2` nie korzysta ze zmiennych proxy. | Powiadomienia iOS (wersja 1.1, decyzja D9) poza proxy. | Przy pracy nad iOS: sesja HTTP/2 przez tunel `CONNECT`. |
| O5 | Wyszukiwanie WWW badań Nexusa (`nexus/backend/nexus/research/web.py`) ma `trust_env=False` i własną kontrolę adresów prywatnych. | Pobieranie stron idzie bezpośrednio. | Bez zmian w 1.0; przejście przez proxy wymaga zmiany kodu P3. |
| O6 | Rozwiązane decyzją D32 (18.11.2026): usługi Nexus Mail produkcji w sieci hosta (płaszczyzna sterowania, admin-api, `maintenance`, web, account-center, admin i asystent — `compose.host-mail-assistant.yaml`) działają jako `danaco-nexus-mail` (UID 1076) zamiast UID 1000 obrazu, któremu reguła `danaco_api_egress` przepuszcza połączenia z API dostawcy modelu (`danaco-breakglass`). Zostają kontenery produkcji w sieci mostu (`postgres`, `valkey` — obrazy dostawców bez kodu Nexus Mail): ich ruch przechodzi łańcuchem `forward`, którego reguła `danaco_api_egress` nie obejmuje; tak samo wszystkie kontenery stagingu. | Wymuszenie dotyczy procesów w sieci hosta; kontenery w sieci mostu nie łączą się z modelem z kodu (asystent pyta API Nexusa `NEXUS_API_URL`, w kodzie Nexus Mail nie ma adresów dostawcy modelu — kryterium „Brak adresów modelu w kodzie Nexus Mail”). | Objęcie łańcucha `forward` regułą `danaco_api_egress` należy do konfiguracji nftables serwera (poza tym dokumentem). |

## 7. Zmiana listy celów i kont

1. Zmiana `api-gateway/config/egress.json` na gałęzi repozytorium `/danaco-nexus/danaco-config` i test
   `cd <drzewo>/danaco-server-config && /usr/bin/python3 -m unittest discover -s tests/api-gateway -t tests/api-gateway -p 'test_egress.py'`.
2. Scalenie do `main`, wdrożenie `danaco-config-deploy --deploy --area api-gateway/config/egress.json`.
3. Ponowne uruchomienie jednostki `danaco-api-gateway-egress`; kontrola `systemctl is-active danaco-api-gateway-egress`
   i wierszy dziennika.

Nowa sieć kontenerów: wpis `{"name", "address", "sources"}` w `networks` (adres hosta w sieci Docker z
`docker network inspect <sieć> --format '{{json .IPAM.Config}}'`), reguła ufw dla adresu i portu `18482`, zmienne
`HTTPS_PROXY=http://<adres>:18482` w stosie, kroki 1–3.

Wyłączenie celów pozostałych (`other.allowed: false`) zatrzymuje ruch HTTPS usług do celów spoza grup; przed zmianą
zestawienie z rozdziału 5 nie może zawierać potrzebnych celów w grupie `other`.

## 8. Kryteria odbioru

| Kryterium | Polecenie | Wynik |
|---|---|---|
| Testy proxy | `cd /danaco-nexus/danaco-config/danaco-server-config && /usr/bin/python3 -m unittest discover -s tests/api-gateway -t tests/api-gateway -p 'test_egress.py'` | `OK` |
| Testy platformy | `cd /danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0 && pytest -n 4 platforma/testy/test_outbound_traffic.py` | kod 0 |
| Proxy działa | `systemctl is-active danaco-api-gateway-egress` | `active` |
| Tunel Stripe z konta usługi | `curl -sS -o /dev/null -w '%{http_code}' -x http://127.0.0.1:18482 https://api.stripe.com/v1/charges` z konta `danaco-nexus` | `401` i wiersz `"group": "stripe", "status": 200` w dzienniku |
| Odmowa konta spoza listy | to samo polecenie z konta `nobody` | `CONNECT tunnel failed, response 403` |
| Odmowa adresu lokalnego | `curl -sS -o /dev/null -x http://127.0.0.1:18482 https://localhost/` z konta `danaco-nexus` | `CONNECT tunnel failed, response 403` |
| Zmienne w usłudze | `systemctl show danaco-nexus-home-staging -p Environment` | zawiera `HTTPS_PROXY=http://127.0.0.1:18482` |
| Brak drogi do modelu z pominięciem bramy | `curl -sS -o /dev/null -x http://127.0.0.1:18482 https://api.anthropic.com/` z konta `danaco-nexus` | odpowiedź proxy inna niż 200 (reguła `danaco_api_egress` odrzuca połączenie procesu proxy) |
| Nasłuch sieci kontenerów | `ss -ltn 'sport = :18482'` | `127.0.0.1:18482` i `172.20.0.1:18482` |
| Odmowa procesu hosta na nasłuchu sieci | `curl -sS -o /dev/null -x http://172.20.0.1:18482 https://api.stripe.com/v1/charges` z konta `nobody` | `CONNECT tunnel failed, response 403`, w dzienniku `adres źródłowy spoza sieci nexus-mail-staging` |
| Reguła zapory nasłuchu sieci stagingu (D31) | `LANG=C sudo ufw show added` | wiersz `ufw allow proto tcp from 172.20.0.0/16 to 172.20.0.1 port 18482 comment 'danaco-api-gateway-egress nexus-mail-staging'` |
| Tunel z kontenera stagingu (D31) | `docker exec -e NODE_USE_ENV_PROXY=1 -e HTTPS_PROXY=http://172.20.0.1:18482 nexus-mail-staging-control-plane-1 node -e "fetch('https://api.stripe.com/v1/charges').then(r => console.log(r.status))"` | `401` i wiersz `"account": "nexus-mail-staging", "group": "stripe", "status": 200` w dzienniku |
| Zmienne stosu stagingu Nexus Mail | `docker compose … -f compose.host-staging.yaml … config --format json` z sekretami zastępczymi (wzór: funkcja `sprawdz_stos_compose` w `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/internal-repositories/nexus-mail/infrastruktura/deploy/wydania/aplikacja.sh`), `jq '.services["control-plane"].environment, .networks.internal.ipam'`; po wydaniu stagingu `docker exec nexus-mail-staging-control-plane-1 printenv HTTPS_PROXY` | `NODE_USE_ENV_PROXY=1`, `HTTPS_PROXY=http://172.20.0.1:18482`, `NO_PROXY` jak w `egress-proxy.conf`; podsieć `172.20.0.0/16`, brama `172.20.0.1` |
| Zmienne stosu produkcji Nexus Mail | to samo dla `compose.host-mail.yaml`, `jq '.services["control-plane"].environment'` | `NODE_USE_ENV_PROXY=1`, `HTTPS_PROXY=http://127.0.0.1:18482`, `NO_PROXY` jak w `egress-proxy.conf` |
| Konto procesów produkcji Nexus Mail (D32) | `getent passwd danaco-nexus-mail`; `jq -r '.services[] \| select(.network_mode == "host") \| .user'` na wyniku `config --format json` produkcji | `danaco-nexus-mail:x:1076:1076:…`; każda usługa w sieci hosta `1076:1076` |
| Tunel z konta produkcji Nexus Mail | `sudo -u danaco-nexus-mail curl -sS -o /dev/null -w '%{http_code}' -x http://127.0.0.1:18482 https://api.stripe.com/v1/charges` | `401` i wiersz `"account": "danaco-nexus-mail", "group": "stripe", "status": 200` w dzienniku |
| Konto produkcji Nexus Mail bez drogi do modelu | `sudo -u danaco-nexus-mail curl -sS -o /dev/null --max-time 10 https://api.anthropic.com/` | błąd połączenia (reguła `danaco_api_egress` odrzuca UID 1076) |
| Brak adresów modelu w kodzie Nexus Mail | `rg -il 'anthropic\|ANTHROPIC_BASE_URL' serwer administracja asystent aplikacja --glob '!**/node_modules/**'` w `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/internal-repositories/nexus-mail` | brak plików (kod 1) |
| Pliki nadpisania jednostek etapu 4 i programu kont | `ls /etc/systemd/system/danaco-nexus-{api-replika,worker-2,indexer,mowa,accounts,accounts-staging}.service.d/egress-proxy.conf` | sześć plików |
