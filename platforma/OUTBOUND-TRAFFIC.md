<!-- Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official -->
# Ruch wychodzący Nexus 1.0 przez bramę `danaco-api-gateway`

| | |
|---|---|
| **Nazwa** | Ruch wychodzący Nexus 1.0 — ścieżka połączeń przez bramę API |
| **Grupa** | Danaco Nexus 1.0 / platforma |
| **Opis** | Jak usługi Nexus 1.0 łączą się z modelem, Stripe, Google (OAuth, FCM, mowa), usługami push i serwerami SMTP; które połączenia przechodzą przez bramę, gdzie jest konfiguracja, jakie są ograniczenia i jak sprawdzić ścieżkę. |
| **Decyzja** | D18 planu wykonawczego (15.11.2026): ruch do Stripe, Google, usług push i SMTP idzie przez `danaco-api-gateway`, ścieżka opisana w jednym dokumencie. |
| **Ścieżka** | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/OUTBOUND-TRAFFIC.md` |
| **Data** | 2026-11-15 |

## 1. Terminy

| Termin | Znaczenie |
|---|---|
| brama modelu | Proces `danaco-api-gateway serve` (`danaco-api-gateway.service`, `127.0.0.1:18480`): jedyna droga do API dostawcy modelu, z poświadczeniami sesji i pulą kont modelu. |
| proxy ruchu wychodzącego | Proces `danaco-api-gateway egress` (`danaco-api-gateway-egress.service`, `127.0.0.1:18482`): tunele HTTP `CONNECT` usług Nexus do usług zewnętrznych. Ten sam program bramy, osobny proces i osobna jednostka; brama modelu działa bez zmian. |
| tunel | Połączenie TCP zestawione przez proxy po żądaniu `CONNECT nazwa:port`; treść (TLS) przechodzi bez odszyfrowania. |
| grupa celów | Nazwana lista nazw i portów w `egress.json` (`stripe`, `google`, `push`, `smtp`); nazwa grupy trafia do dziennika. |
| cele pozostałe | Cele spoza grup; przy `other.allowed: true` dopuszczone na porcie 443 (grupa `other` w dzienniku). |

## 2. Ścieżki połączeń

| Połączenie | Ścieżka | Wymuszenie |
|---|---|---|
| Usługa Nexus → model | `ANTHROPIC_BASE_URL=http://127.0.0.1:18480` → brama modelu → API dostawcy | Reguła nftables `danaco_api_egress` (`/etc/nftables.d/danaco-api-egress.nft`) odrzuca połączenia z adresami dostawcy modelu wszystkich kont poza UID 1087 (`danaco-api-gateway`) i 1000 (`danaco-breakglass`). |
| Usługa Nexus → Stripe, Google, push, SMTP 465/587, inne HTTPS | `HTTPS_PROXY=http://127.0.0.1:18482` → proxy ruchu wychodzącego → cel | Zmienne środowiska z pliku `egress-proxy.conf` jednostki; proxy przyjmuje tylko konta z `clients` (UID z `/proc/net/tcp`), łączy się tylko z adresami publicznymi. |
| Usługa Nexus → domeny Nexus i adresy lokalne | bezpośrednio | `NO_PROXY=localhost,127.0.0.1,::1,danaco-nexus.pl,.danaco-nexus.pl,nexus.mail.pl,.nexus.mail.pl` |
| Proxy → API dostawcy modelu | odrzucone | Proces proxy działa na koncie dynamicznym systemd (UID spoza 1000 i 1087), więc reguła `danaco_api_egress` odrzuca takie połączenie: proxy nie omija bramy modelu. |

## 3. Elementy Nexus 1.0 i ich połączenia

| Element | Jednostki (konto) | Cele zewnętrzne | Biblioteka klienta | Przez proxy |
|---|---|---|---|---|
| Nexus Home | `danaco-nexus-home`, `danaco-nexus-home-staging` (`danaco-nexus`) | Stripe (`api.stripe.com`), Google i Microsoft (logowanie SSO), CAPTCHA | `httpx` (czyta `HTTPS_PROXY` i `NO_PROXY`, gdy kod nie podaje `transport=`) | tak |
| Nexus API, worker, media | `danaco-nexus-{api,worker,media}`, `danaco-nexus-{staging,worker-staging,media-staging}` (`danaco-nexus-agent`) | Google mowa (`texttospeech.googleapis.com`, `speech.googleapis.com`), kalendarze, źródła naukowe | `httpx` | tak; wyjątek O5 |
| Powiadomienia web push Nexusa | `danaco-nexus-notify`, `danaco-nexus-notify-staging` (`danaco-nexus`) | `fcm.googleapis.com`, `*.push.services.mozilla.com`, `web.push.apple.com`, `*.notify.windows.com` | `pywebpush` (`requests`) | tak |
| Program kont Nexus Home | `danaco-nexus-accounts*` (`danaco-nexus-auth`, powstaje w pakiecie P1) | jak Nexus Home | `httpx` | konto jest na liście `clients`; wiersze `egress-proxy.conf` jednostek dopisuje się w `deploy/manifest.tsv` przy ich wdrożeniu |
| Nexus Mail — płaszczyzna sterowania | kontener `control-plane` stosu `danaco-nexus-mail@<etap>` | FCM (`fcm.googleapis.com`, `oauth2.googleapis.com`), APNs (`api.push.apple.com`), Google i Microsoft (konta zewnętrzne) | `fetch` Node 24 (zmienne proxy tylko z `NODE_USE_ENV_PROXY=1`), APNs przez `node:http2` | nie (ograniczenia O3, O4) |
| Nexus One Sync | kontenery `danaco-nexus-one@<etap>` | brak połączeń z Google (`googleapis.com` w kodzie to wyłącznie nazwy zakresów Chromium) | — | nie dotyczy |
| Poczta systemowa Nexusa i Nexus Home | jak wyżej | serwer SMTP z pliku `system-mail.json` etapu | `smtplib` | nie (ograniczenie O1) |

## 4. Pliki konfiguracji

| Plik na serwerze | Źródło w repozytorium | Zawartość |
|---|---|---|
| `/etc/systemd/system/danaco-api-gateway-egress.service` | `/danaco-nexus/danaco-config/danaco-server-config/systemd/danaco-api-gateway-egress.service` | Jednostka proxy: konto dynamiczne systemd, plik `egress.json` przez `LoadCredential`, kontrola konfiguracji przed startem (`egress --check`), ponowne uruchomienie po awarii. Włączenie: wiersz `multi-user.target.wants/danaco-api-gateway-egress.service` w `/danaco-nexus/danaco-config/danaco-server-config/systemd/nexus/enabled.tsv`. |
| `/danaco-nexus/danaco-services/danaco-api-gateway/config/egress.json` | `/danaco-nexus/danaco-config/danaco-server-config/api-gateway/config/egress.json` | Adres `127.0.0.1`, port `18482`, `clients` (`danaco-nexus-agent`, `danaco-nexus`, `danaco-nexus-auth`), grupy `stripe`, `google`, `push`, `smtp` (każda nazwa, porty 465 i 587), `other` (`allowed: true`, port 443), limity czasu 10 s i 300 s, `max_connections` 512. |
| `/danaco-nexus/danaco-services/danaco-api-gateway/lib/danaco_api_gateway/gateway_egress.py` | `/danaco-nexus/danaco-config/danaco-server-config/api-gateway/src/danaco_api_gateway/gateway_egress.py` | Kod proxy; specyfikacja w rozdziale 16 `/danaco-nexus/danaco-config/danaco-server-config/api-gateway/README.md`. |
| `/etc/systemd/system/<jednostka>.service.d/egress-proxy.conf` dla 10 jednostek z rozdziału 3 | `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/jednostki/overlays/egress-proxy.conf`, kopia identyczna `/danaco-nexus/danaco-config/danaco-server-config/systemd/nexus/danaco-nexus/egress-proxy.conf` (10 wierszy `deploy/manifest.tsv`) | `HTTPS_PROXY`, `https_proxy`, `NO_PROXY`, `no_proxy`; `Wants=` i `After=danaco-api-gateway-egress.service`. |
| — | `/danaco-nexus/danaco-config/danaco-server-config/services/ports.tsv` | Wiersz portu `18482` (`danaco-api-gateway-egress`). |

Wdrożenie: `danaco-config-deploy --deploy` z klonu `/danaco-nexus/danaco-config` po scaleniu do `main`. Zmiana pliku
`egress-proxy.conf` obowiązuje po ponownym uruchomieniu jednostki usługi; zmiana `egress.json` po ponownym uruchomieniu
jednostki `danaco-api-gateway-egress`.

## 5. Dziennik

`journalctl -u danaco-api-gateway-egress` — jeden wiersz JSON na połączenie: `time`, `uid`, `account`, `host`, `port`,
`group`, `status` (200 tunel; 400, 403, 405, 408, 502, 503, 504 odmowa albo błąd), `reason` (przy odmowie), `sent`,
`received`, `seconds`. Przykład:

```
{"time": "2026-11-15T11:17:50Z", "uid": 1075, "account": "danaco-nexus", "host": "api.stripe.com", "port": 443, "group": "stripe", "status": 200, "sent": 1790, "received": 9810, "seconds": 0.082}
```

Zestawienie celów z ostatniej doby:
`journalctl -u danaco-api-gateway-egress --since -24h -o cat | jq -r 'select(.group != null) | "\(.group) \(.host) \(.status)"' | sort | uniq -c`.

## 6. Ograniczenia

| # | Ograniczenie | Skutek | Rozwiązanie |
|---|---|---|---|
| O1 | `smtplib` (Python) nie obsługuje proxy; poczta systemowa Nexusa (`nexus/backend/nexus/mail.py`) i Nexus Home (`nexus-home/backend/nexus_home/poczta/smtp.py`) łączy się z serwerem SMTP bezpośrednio. | SMTP 465/587 aplikacji omija proxy, choć grupa `smtp` jest gotowa. | Prośby do P1 i P3 w `dokumentacja/plan-wykonawczy/stan/P2.md`: gniazdo z tunelu `CONNECT` przekazane do `smtplib`, gdy `HTTPS_PROXY` jest ustawione, a serwer nie jest w `NO_PROXY`. |
| O2 | Doręczanie poczty do serwerów MX (port 25) wykonuje serwer poczty hosta (Stalwart, `danaco-mail-server.service`), który nie obsługuje proxy; adres nadawczy i rekord PTR muszą być adresem serwera. | Ruch MTA (25) idzie bezpośrednio. | Decyzja D-R3-1 w `dokumentacja/plan-wykonawczy/stan/P2.md`. |
| O3 | Kontenery Nexus Mail: `fetch` Node 24 korzysta z `HTTPS_PROXY` dopiero z `NODE_USE_ENV_PROXY=1`; stos stagingu działa w sieci mostu Docker, z której `127.0.0.1:18482` hosta jest nieosiągalny; proces kontenera ma UID 1000 spoza `clients`. | FCM i logowanie kont zewnętrznych Nexus Mail idą bezpośrednio. | Prośba do P4: zmienne `NODE_USE_ENV_PROXY=1`, `HTTPS_PROXY`, `NO_PROXY` w stosie produkcji (sieć hosta, `compose.host-mail.yaml`); konto kontenera w `clients` i nasłuch dla sieci mostu — decyzja D-R3-2. |
| O4 | APNs przez `node:http2` nie korzysta ze zmiennych proxy. | Powiadomienia iOS (wersja 1.1, decyzja D9) poza proxy. | Przy pracy nad iOS: sesja HTTP/2 przez tunel `CONNECT`. |
| O5 | Wyszukiwanie WWW badań Nexusa (`nexus/backend/nexus/research/web.py`) ma `trust_env=False` i własną kontrolę adresów prywatnych. | Pobieranie stron idzie bezpośrednio. | Bez zmian w 1.0; przejście przez proxy wymaga zmiany kodu P3. |

## 7. Zmiana listy celów i kont

1. Zmiana `api-gateway/config/egress.json` na gałęzi repozytorium `/danaco-nexus/danaco-config` i test
   `cd <drzewo>/danaco-server-config && /usr/bin/python3 -m unittest discover -s tests/api-gateway -t tests/api-gateway -p 'test_egress.py'`.
2. Scalenie do `main`, wdrożenie `danaco-config-deploy --deploy --area api-gateway/config/egress.json`.
3. Ponowne uruchomienie jednostki `danaco-api-gateway-egress`; kontrola `systemctl is-active danaco-api-gateway-egress`
   i wierszy dziennika.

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
