<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
# Zimny start serwera ns341156

Po restarcie serwera (awaria, aktualizacja jądra, przeniesienie) usługi wstają same z celu
`danaco-nexus.target` (`WantedBy=multi-user.target`). Ten dokument mówi, co ma działać i jak to sprawdzić
jednym poleceniem; kroki próbnego restartu są na końcu.

## Stan bieżący

- Cel `danaco-nexus.target` jest włączony i aktywowany przy rozruchu (`systemctl show -p ActiveEnterTimestamp danaco-nexus.target`).
- Zależności: API, worker i staging startują po PostgreSQL (`Requires=`) i po Valkey (`Wants=`, `After=`); worker i staging także po Qdrant
  i LanguageTool (`Wants=`). Wszystkie usługi wymagają montowania `/danaco-nexus` (`RequiresMountsFor=`).
- Przy zmianach ścieżek programów usług (na przykład serwera Caddy w `/danaco-nexus/danaco-services`) przed restartem sprawdzić
  `systemctl cat danaco-caddy | grep ExecStart`: jednostka ze ścieżką do nieistniejącego programu pada przy rozruchu.

## Lista kontrolna

| Co | Sprawdzenie (w `platforma/kontrole/po-starcie.sh`) |
|---|---|
| `/danaco-nexus` zamontowany | `findmnt -n /danaco-nexus` |
| cel i usługi Nexusa | `systemctl is-active danaco-nexus.target` i każda jednostka z `systemctl show -p Wants danaco-nexus.target` (PostgreSQL, Valkey, Qdrant, LanguageTool, API, worker, chmura, zegar chmury, staging, jego worker, chmura testowa i jej zegar) |
| serwer Caddy, poczta | `danaco-caddy.service`, `danaco-mail-server.service`, `danaco-mail-cert.path` aktywne |
| zegary | `danaco-nexus-monitor.timer`, `danaco-nexus-alerts.timer`, `danaco-nexus-home-check.timer`, `danaco-mail-cert.timer`, `danaco-mail-logs-cleanup.timer` |
| nic nie padło | `systemctl --failed` bez jednostek `danaco*` |
| aplikacja | `http://127.0.0.1:8930/api/health` → 2xx; przez serwer Caddy `https://app.danaco-nexus.pl/api/health` → 2xx |
| staging | `http://127.0.0.1:8950/api/health` → 2xx (gdy włączony) |
| chmura | `http://127.0.0.1:8940/status.php` → `"installed":true` |
| chmura testowa stagingu | `http://127.0.0.1:8945/status.php` → `"installed":true` (gdy `danaco-nexus-cloud-staging` włączona) |
| certyfikat poczty | `danaco-mail-cert --check`: porty 25/465/587/993 podają certyfikat z magazynu Caddy, ≥ 21 dni ważności |
| kolejka i baza (po liście) | `deploy/nexus-cli.sh doctor --cykliczny` jako administrator |

## Po rozruchu

```
sudo /danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/kontrole/po-starcie.sh --czekaj 900
/danaco-nexus/danaco-projects/danaco-nexus-1.0/environments/production/nexus/current/deploy/nexus-cli.sh doctor --cykliczny
```

Kod 0 i wiersz „wszystko działa — N s od rozruchu jądra” to czas powrotu usługi. Przy kodzie 1 skrypt wypisuje
listę problemów; dziennik jednostki: `journalctl -b -u <jednostka>`.

## Próbny restart (Operator, okno serwisowe)

1. Komunikat do klientów, `sudo /danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/danaco-nexus-1.0/platforma/kontrole/po-starcie.sh` → kod 0 (stan
   wyjściowy; wymaga aktywnego celu — `systemctl start danaco-nexus.target`, który niczego nie restartuje).
2. Okno: `sudo systemctl reboot`; czas rozpoczęcia do protokołu.
3. Po zalogowaniu: `po-starcie.sh --czekaj 900`, potem test dymny i `doctor`.
4. Rozbieżności → poprawka jednostek przed kolejnym restartem.
