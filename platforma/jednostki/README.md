<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Jednostki systemd platformy

## Cel

Szablony jednostek systemd usług Nexus 1.0 (`szablony/<jednostka>.szablon`), szablony ich plików nadpisań
(`szablony/<jednostka>.d/<plik>.conf.szablon`) i renderer, który zastępuje symbole `@NAZWA@` wartościami serwera.
To jedyne źródło jednostek Nexus 1.0 (decyzja D7): na serwerze działają kopie z repozytorium konfiguracji
`/danaco-nexus/danaco-config`, katalog `/danaco-nexus/danaco-config/danaco-server-config/systemd/nexus/danaco-nexus`.

## Kto korzysta

Konto `danaco-official` (renderowanie do gałęzi roboczej repozytorium konfiguracji) i `danaco-config-deploy`
(kopie w `/etc/systemd/system`, stan włączenia z `danaco-server-config/systemd/nexus/enabled.tsv`).

```bash
R=/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0
C=<drzewo gałęzi roboczej /danaco-nexus/danaco-config>/danaco-server-config/systemd/nexus/danaco-nexus
python3 $R/platforma/jednostki/renderuj.py --wartosci $R/platforma/kontrole/wartosci-ns341156.env --do $C
python3 $R/platforma/jednostki/renderuj.py --wartosci $R/platforma/kontrole/wartosci-ns341156.env --do $C --sprawdz   # kod 0 = zgodne
```

Nowa jednostka albo nowy plik nadpisania wymaga też wiersza w `danaco-server-config/deploy/manifest.tsv`
(tryb `copy`), a jednostka włączana — wiersza w `enabled.tsv`.

## Wykaz

| Plik/katalog | Rola | Kto tworzy | Trwały |
|---|---|---|---|
| `README.md` | ten opis | danaco-official | tak |
| `overlays/` | pliki nadpisań wspólne dla wielu jednostek, bez renderowania (jeden plik, wiele wierszy `deploy/manifest.tsv`): `egress-proxy.conf` (zmienne `HTTPS_PROXY` i `NO_PROXY` proxy ruchu wychodzącego bramy dla 10 jednostek, opis w `../OUTBOUND-TRAFFIC.md`); kopia identyczna w `/danaco-nexus/danaco-config/danaco-server-config/systemd/nexus/danaco-nexus/`, wdraża `danaco-config-deploy` | danaco-official | tak |
| `renderuj.py` | renderuje jednostki i pliki nadpisań z szablonów i pliku `../kontrole/wartosci-ns341156.env`; `--sprawdz` porównuje z katalogiem docelowym | danaco-official | tak |
| `szablony/` | szablony jednostek i zegarów (w tym `danaco-nexus-home-check.{service,timer}` — kontrola cykliczna Nexus Home, D21) | danaco-official | tak |
| `szablony/<jednostka>.service.d/` | szablony plików nadpisań: `api-gateway.conf` (adres bramy API), `logs.conf` (katalog dzienników), `notify.conf` (`OnFailure=danaco-notify@`) | danaco-official | tak |

## Sprzątanie

Zmiany wyłącznie commitem w tym repozytorium; zbędny plik usuwa się `git rm` i wpisem w tym wykazie, a jego kopię
w repozytorium konfiguracji razem z wierszem `manifest.tsv`. Plików roboczych, kopii i wyników uruchomień tu się
nie zostawia.
