# caddy

Serwer WWW i odwrotne proxy Caddy z automatycznym HTTPS (na serwerze jako danaco-caddy).

Osobna kopia narzędzi agenta w /danaco/programy/serwery (jej sumy i wersja: `WERSJA`); usługa danaco-caddy działa z własnej instalacji w /danaco/uslugi/caddy, a zmiany jednej nie dotykają drugiej. Piaskownica `run_program` nie montuje /danaco/uslugi.

## Polecenia

- `caddy` — Serwer WWW i odwrotne proxy Caddy z automatycznym HTTPS (na serwerze jako danaco-caddy). Kiedy: podglad konfiguracji Caddyfile; nowa domena wymaga zgody Operatora.

Polecenia uruchamiaj z `/danaco/programy/bin` (są w PATH); nie wołaj plików z tego katalogu wprost.

## Zawartość


## Sprawdzenie działania

```bash
/danaco/programy/bin/caddy --help >/dev/null 2>&1 || /danaco/programy/bin/caddy --version >/dev/null 2>&1
```
