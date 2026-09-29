# Opengrep 1.30.0

Skaner wzorców w kodzie (otwarta odmiana Semgrep, LGPL): własne reguły YAML, wiele języków, SARIF/JSON.

## Polecenia

- `opengrep` — `opengrep scan --config reguly.yml KATALOG`, `--sarif`, `--json`

Polecenia są w `/danaco/programy/bin` (w PATH).

```bash
opengrep scan --config reguly.yml src/
opengrep scan --config /danaco/programy/bezpieczenstwo/semgrep/reguly/… --sarif -o wynik.sarif .
```

## Zawartość

`program/opengrep` — binarka manylinux z GitHub.

## Sprawdzenie działania

Dwie reguły (SQL sklejany `%`, `shell=True`) → 2 trafienia w app.py.

Zweryfikowano 2026-09-28 na ns341156 (przykłady w `/danaco/uzytkownik/admin/tmp/proby-instalacji/dodatki-web-kod-p2a/proby`).

## Uwagi

Reguły Semgrep z `/danaco/programy/bezpieczenstwo/semgrep/reguly` są zgodne. Nie ma opcji `--metrics` (brak telemetrii).

## Licencja

LGPL-2.1
