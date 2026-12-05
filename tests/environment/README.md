<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tests/environment/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Kontrola wartości zależnych od środowiska

Kod nie zawiera wartości zależnych od środowiska: ścieżek, nazw hostów, adresów, portów ani adresów baz.
Wartości pochodzą z konfiguracji, czyli ze zmiennych środowiskowych opisanych w `.env.example` składnika.

## Zakres

Kontrola obejmuje pliki śledzone przez git z rozszerzeniami `.py`, `.ts`, `.tsx`, `.js`, `.mjs`, `.cjs`, `.sh`, `.kt`,
`.java`, `.rs`, `.html`, `.json`, `.yaml`, `.yml`, `.toml`. Pomija katalogi `docs/`, `design/`, `tests/`, `contracts/`,
`tools/standard/`, `.github/`, `environments/`, pliki testów i przykładów (`*.test.*`, `test-support/`, `fixtures/`),
wygenerowane szablony wiadomości i `deploy/release.conf` (adapter dla `danaco-release`). Wiersze komentarzy są pomijane.

## Reguły

| Poziom | Wzorzec | Dopuszczalna liczba trafień |
| --- | --- | --- |
| Ścieżki serwera | bezwzględne ścieżki katalogów danaco, katalogu domowego konta usługi, `srv` i katalogów stanu usług (wzorzec `LEVEL_ZERO`) | 0, bez wyjątków |
| Adresy z portem | `localhost:PORT`, `127.0.0.1:PORT`, `0.0.0.0:PORT` | wiersz z `baseline.tsv` |
| Adresy baz | `postgresql://`, `postgresql+asyncpg://` | wiersz z `baseline.tsv` |
| Domeny własne | `danaco-nexus.pl`, `nexus.mail.pl`, `danaco-group.pl` | wiersz z `baseline.tsv` |

`baseline.tsv` jest zapadką: kolumny to plik, kategoria, liczba trafień i uzasadnienie. Liczba trafień w pliku nie może
przekroczyć wartości z wiersza. Nowy plik z trafieniem jest błędem. Gdy liczba spada, test żąda obniżenia wiersza
(`python3 -I tests/environment/check_environment_values.py --write-baseline` zapisuje bieżący stan). Wiersze oznaczają dług
do spłaty: wartość przenosi się do konfiguracji, a wiersz znika z pliku.

## Uruchomienie

```
python3 -I tests/environment/check_environment_values.py
python3 -I -m unittest discover -s tests/environment -p 'test_*.py'
bash tools/run-tests.sh environment
```

Kontrolę wykonuje także `bash tools/run-tests.sh fast`, który uruchamia hak `.githooks/pre-push`.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
