# Zimny start serwera ns341156 (zadanie „zależność aplikacji od Valkey, lista kontrolna i sprawdzenie po zimnym starcie”)

Po restarcie serwera (awaria, aktualizacja jądra, przeniesienie — Z56) usługi wstają same z celu
`danaco-nexus.target` (`WantedBy=multi-user.target`). Ten dokument mówi, co ma działać i jak to sprawdzić
jednym poleceniem; wzór protokołu próbnego restartu jest na końcu.

## Stan na 29.09.2026

- **Pełnego zimnego startu Nexusa na ns341156 jeszcze nie było.** Ostatni rozruch serwera: 28.09.2026 04:40 UTC
  (userspace 7,96 s, `multi-user.target` po 7,9 s), a usługi Nexusa zainstalowano później (ok. 11:16). Cel
  `danaco-nexus.target` jest włączony, ale od rozruchu nie był aktywowany (`ActiveEnterTimestamp` puste) — usługi
  działają, bo uruchomiono je pojedynczo. Pierwszy restart serwera będzie pierwszą próbą kolejności startu.
- Zależności (zadanie „zależność aplikacji od Valkey, lista kontrolna i sprawdzenie po zimnym starcie”): API, worker i staging startują po PostgreSQL (`Requires=`) i po Valkey (`Wants=`, `After=`
  — przed tym zadaniem Valkey nie było w ich zależnościach); worker i staging także po Qdrant i LanguageTool (`Wants=`).
  Wszystkie usługi wymagają montowania `/danaco-nexus` (`RequiresMountsFor=`).
- W tym samym rozruchu 28.09 serwer Caddy (`danaco-caddy`) padał przez kilka sekund na nieistniejącej ścieżce programu
  (przeniesienie Caddy do `/danaco-nexus/danaco-services`) — przy zmianach ścieżek programów usług po instalacji sprawdzić
  `systemctl cat danaco-caddy | grep ExecStart` przed restartem.

## Lista kontrolna

| Co | Sprawdzenie (w `platforma/kontrole/po-starcie.sh`) |
|---|---|
| `/danaco` zamontowany | `findmnt -n /danaco` |
| cel i usługi Nexusa | `systemctl is-active danaco-nexus.target` i każda jednostka z `systemctl show -p Wants danaco-nexus.target` (PostgreSQL, Valkey, Qdrant, LanguageTool, API, worker, chmura, zegar chmury, staging, jego worker, chmura testowa i jej zegar) |
| serwer Caddy, poczta | `danaco-caddy.service`, `danaco-mail-server.service`, `danaco-mail-cert.path` aktywne |
| zegary (jeśli włączone) | `danaco-nexus-kontrola.timer`, `danaco-mail-cert.timer` |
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

## Próbny restart (Operator, okno serwisowe z decyzji o próbnym restarcie)

1. Tydzień wcześniej: komunikat do klientów o oknie serwisowym, `sudo platforma/kontrole/po-starcie.sh` → kod 0 (stan
   wyjściowy; wymaga aktywnego celu — `systemctl start danaco-nexus.target`, który niczego nie restartuje).
   Serwer nie ma kopii zapasowej — próbny restart odbywa się bez niej.
2. Okno: `sudo systemctl reboot`; czas rozpoczęcia do protokołu.
3. Po zalogowaniu: `po-starcie.sh --czekaj 900`, potem test dymny (zadanie „promocja tylko z origin/main, test dymny z automatycznym cofnięciem, obserwacja, brama, indeksy, tagi”) i `doctor`.
4. Protokół niżej; rozbieżności → poprawka jednostek przed kolejnym restartem.

| Data (UTC) | Kto | Rozruch jądra → wszystko działa | Uwagi |
|---|---|---|---|
| — | — | — | pierwsza próba po decyzji o próbnym restarcie |
