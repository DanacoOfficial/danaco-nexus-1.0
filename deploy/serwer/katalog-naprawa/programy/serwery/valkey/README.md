# valkey

Serwer Valkey (zgodny z Redis): pamiec podreczna, kolejki, sesje.

Osobna kopia narzędzi agenta w /danaco/programy/serwery (jej sumy i wersja: `WERSJA`); usługa danaco-nexus-valkey działa z własnej instalacji w /danaco/uslugi/valkey, a zmiany jednej nie dotykają drugiej. Piaskownica `run_program` nie montuje /danaco/uslugi.

## Polecenia

- `valkey-server` — Serwer Valkey (zgodny z Redis): pamiec podreczna, kolejki, sesje. Kiedy: cache lub kolejka zadan; zamiennik Redis.
- `valkey-cli` — Klient wiersza polecen dla Valkey i Redis. Kiedy: podglad kluczy w cache; diagnoza Valkey/Redis.

Polecenia uruchamiaj z `/danaco/programy/bin` (są w PATH); nie wołaj plików z tego katalogu wprost.

## Zawartość


## Sprawdzenie działania

```bash
valkey-server --version
valkey-cli --version
```

## Uwagi

- rozmiar przy valkey-server
