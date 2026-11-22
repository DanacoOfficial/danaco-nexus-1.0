<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Platforma Nexus 1.0

## Cel

Wspólna platforma serwera danaco-nexus dla aplikacji Nexus 1.0: domeny (DNS), serwer Caddy, jednostki systemd, kontrole serwera i testy tych elementów.

## Kto korzysta

Konto `danaco-official` (instalacja i zmiany), skrypty wydań (`/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/wydania`), instalacja `nexus/deploy/instalacja.sh`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | danaco-official | tak |
| `OUTBOUND-TRAFFIC.md` | ruch wychodzący Nexus 1.0 przez bramę `danaco-api-gateway` (model, Stripe, Google, push, SMTP): ścieżki, pliki konfiguracji, ograniczenia, kryteria odbioru | danaco-official | tak |
| `caddy/` | pliki witryn serwera Caddy (źródło plików z `/etc/caddy/witryny`); opis `caddy/README.md` | danaco-official | tak |
| `domeny/` | rekordy DNS domen platformy i skrypt `ustaw-dns.py`; opis `domeny/README.md` | danaco-official | tak |
| `jednostki/` | szablony jednostek systemd i renderer; opis `jednostki/README.md` | danaco-official | tak |
| `kontrole/` | kontrole serwera, powiadomienia, rotacja sekretów, wartości serwera; opis `kontrole/README.md` | danaco-official | tak |
| `testy/` | testy platformy (pytest); opis `testy/README.md` | danaco-official | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie. Plików roboczych, kopii i wyników uruchomień tu się nie zostawia.
