<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Powiadomienia o awariach usług Nexus 1.0 (serwer ns341156)

## Cel

Awaria usługi Nexus 1.0, czerwona kontrola cykliczna albo nieudane zadanie okresowe kończy się wpisem w dzienniku
i wiadomością e-mail do Danaco Official. Mechanizm jest wspólny dla całego serwera danaco-nexus i ma źródło
w repozytorium konfiguracji serwera `/danaco-nexus/danaco-config`; ten dokument opisuje, jak korzystają z niego
jednostki Nexus 1.0.

## Elementy

| Element | Plik źródłowy | Rola |
|---|---|---|
| `danaco-notify@.service` | `/danaco-nexus/danaco-config/danaco-server-config/systemd/nexus/notify/danaco-notify@.service` | cel `OnFailure=`; uruchamia `/usr/local/sbin/danaco-notify %i` jako `root` |
| `/usr/local/sbin/danaco-notify` | `/danaco-nexus/danaco-config/danaco-server-config/bin/nexus/sbin/danaco-notify` | wpis „awaria: …” w dzienniku (`journalctl -t danaco-notify`; panel danaco-diagnostic robi z niego alarm krytyczny) i e-mail do Danaco Official, najwyżej jeden na jednostkę na godzinę |
| konto wysyłki | `/danaco-nexus/danaco-config/danaco-server-config/systemd/nexus/notify/danaco-notify-smtp.conf` (kopia w `/danaco-nexus/danaco-services/danaco-diagnostic/config/`) | serwer poczty, konto, plik hasła (`0600` w `/etc/danaco/secrets`), adresat |
| `OnFailure=` dla `danaco-*.service` | `/danaco-nexus/danaco-config/danaco-server-config/systemd/nexus/notify/danaco-.service.d/danaco-notify.conf` | każda jednostka o przedrostku `danaco-` dostaje `OnFailure=danaco-notify@%n.service` bez wpisu we własnym pliku |
| `OnFailure=` w szablonach Nexus 1.0 | `platforma/jednostki/szablony/*.szablon` i nadpisania `szablony/<jednostka>.service.d/notify.conf.szablon` | ten sam cel zapisany wprost (dokumentacja jednostki; powtórzony cel systemd uruchamia raz) |
| kontrole cykliczne | `danaco-nexus-monitor.{service,timer}` (Nexus, co 15 min), `danaco-nexus-alerts.{service,timer}` (alarmy progowe, co 2 min), `danaco-nexus-home-check.{service,timer}` (Nexus Home, co godzinę) | problem kończy przebieg kodem 1 → `OnFailure=` |

Usługa z `Restart=` przechodzi przez stan „failed” przy każdym upadku (`RestartMode=normal`), więc powiadomienie
przychodzi, a samoczynny restart zostaje.

## Wdrożenie

Jednostki Nexus 1.0: render szablonów do gałęzi roboczej repozytorium konfiguracji
(`/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/jednostki/README.md`),
scalenie do `main`, `sudo flock /run/lock/danaco-config-wdroz.lock danaco-config-deploy --deploy --area systemd`.
`OnFailure=` działa od `systemctl daemon-reload`, bez restartu usług. Mechanizm `danaco-notify` wdraża
`danaco-config-deploy --deploy --area systemd/nexus/notify` oraz `--area bin/nexus/sbin/danaco-notify`.

## Sprawdzenie

```bash
systemctl show -p OnFailure danaco-nexus-api.service danaco-nexus-home-check.service   # danaco-notify@….service
N=danaco-proba-onfailure-$(date +%s)
sudo systemd-run --unit=$N -p OnFailure=danaco-notify@$N.service.service /bin/false    # e-mail z tematem [PRÓBA]
journalctl -t danaco-notify -n 5                                                       # wpis „awaria: danaco-proba-onfailure-…”
sudo systemctl reset-failed $N.service
systemctl list-timers danaco-nexus-monitor.timer danaco-nexus-alerts.timer danaco-nexus-home-check.timer
```

## Wycofany mechanizm

Dawny cel `danaco-powiadom@.service` (program `/usr/local/sbin/danaco-powiadom`, `msmtp` roota, `/etc/aliases`)
nie jest zainstalowany; jego szablon i program usunięto z repozytorium. Wpis `OnFailure=danaco-powiadom@…`
w szablonie jednostki to błąd do poprawy (systemd zgłasza brak jednostki, powiadomienie przychodzi tylko przez
`danaco-.service.d/danaco-notify.conf`).

## Kryteria odbioru

| Kryterium | Polecenie | Wynik |
|---|---|---|
| cel w jednostkach | `systemctl show -p OnFailure danaco-nexus-api.service` | zawiera `danaco-notify@` |
| droga powiadomienia | próba `systemd-run` z rozdziału „Sprawdzenie” | wpis `journalctl -t danaco-notify` i e-mail |
| brak dawnego celu | `grep -rl danaco-powiadom@ platforma/jednostki/szablony` | tylko pliki zgłoszone do poprawy w stanie pakietu |
