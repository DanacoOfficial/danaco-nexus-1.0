<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           CONTRIBUTING.md -->
<!-- Responsibility:   Documents CONTRIBUTING.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Zasady pracy w repozytorium

## Gałęzie i zmiany
- `main` jest gałęzią chronioną; zmiany trafiają przez pull request i kolejkę scaleń.
- Nazwa gałęzi: `<typ>/<opis>`, typ jak w komunikatach commitów.
- Komunikaty commitów według Conventional Commits: `<typ>(<zakres>): <opis>`; typy: `feat`, `fix`, `docs`, `style`,
  `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`. Zakres to nazwa składnika (na przykład `nexus-api`,
  `nexus-mail-web`) albo `repo`.
- Pull request opisuje zmianę, wynik kontroli i wpływ na kontrakty, migracje oraz wdrożenie.
- Zmiana widoczna dla użytkowników trafia do `CHANGELOG.md` w sekcji `Niewydane`.

## Hooki
```sh
git config core.hooksPath .githooks
```
- `pre-commit` sprawdza białe znaki, wykonuje analizę statyczną zmienionych plików (ruff, shellcheck) i skanuje
  sekrety (gitleaks, `tools/secret-scan.sh`);
- `pre-push` odrzuca push do `main`, nadpisanie historii i zakresy z trafieniem gitleaks, a następnie uruchamia
  `tools/run-tests.sh fast`.

## Układ i zależności
Układ katalogów opisuje `README.md`. Składnik (`apps/*`, `services/*`, `packages/*`) buduje się i testuje niezależnie
od pozostałych; polecenia każdego składnika są w jego `README.md`. Reguły zależności:

- aplikacja nie importuje innej aplikacji ani usługi; usługa nie importuje aplikacji;
- pakiet nie importuje aplikacji ani usługi;
- komunikacja między aplikacją a usługą przechodzi przez umowy w `contracts/`;
- kod używany przez jeden składnik zostaje w tym składniku, do `packages/` trafia kod używany przez co najmniej dwa;
- zależności zewnętrzne są przypięte plikiem blokady w repozytorium (`pnpm-lock.yaml`, `package-lock.json`, `uv.lock`,
  `Cargo.lock`).

## Nazewnictwo
Identyfikatory (nazwy plików i katalogów, zmiennych, funkcji, tras, pól JSON, kodów błędów, zmiennych środowiska,
nazw baz) są po angielsku i opisują funkcję. Komentarze, dokumentacja i teksty interfejsu są po polsku. Nazwy własne
(Danaco, Nexus, Nexus Home, Nexus Mail, Nexus One) zostają bez zmian.

## Kontrole przed pull requestem
```sh
bash tools/run-tests.sh fast     # lint i testy jednostkowe wszystkich składników
bash tools/run-tests.sh full     # dodatkowo testy kontraktów i integracyjne
bash tools/secret-scan.sh --tree # wzorce sekretów w całym drzewie
gitleaks git --redact --no-banner .
```

Kontrole egzekwują haki git (`.githooks/pre-commit`, `.githooks/pre-push`; bez `--no-verify`) oraz program `danaco-release`; GitHub Actions są wyłączone.

## Konfiguracja środowiska
Konfiguracja zależna od środowiska pochodzi ze zmiennych środowiska opisanych w `.env.example` (korzeń i składniki).
Kod nie zawiera ścieżek serwera ani innych wartości zależnych od środowiska; kontrolę wykonuje `tests/environment` (`bash tools/run-tests.sh environment`), opisaną w `tests/environment/README.md`.

## Testy i pliki tymczasowe
Test, który tworzy katalog albo plik tymczasowy, usuwa go sam: `onTestFinished` albo `afterAll` w testach vitest, `test.after` w testach `node:test`, `tmp_path`, `finally` albo fixture w testach pytest. Przebieg testów nie zostawia nowych wpisów w katalogu tymczasowym; kontrola polega na porównaniu jego zawartości przed przebiegiem i po nim.
Wartości sekretne nie trafiają do repozytorium.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
