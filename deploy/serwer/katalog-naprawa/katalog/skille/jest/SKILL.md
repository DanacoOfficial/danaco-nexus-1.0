---
name: jest
description: Jest 30.5.0 – runner testów jednostkowych JavaScript (TypeScript przez ts-jest lub babel-jest z projektu) z wbudowanymi asercjami expect, mockami (jest.fn, jest.mock), testami migawkowymi, licznikiem pokrycia i trybem obserwacji zmian. Sięgaj po ten skill przy testach w projekcie, który już używa Jesta (konfiguracja w package.json lub jest.config), przy naprawie jego testów i przy pokryciu kodu; dla nowych projektów Vite i TypeScript wybiera się vitest.
license: Jest – licencja MIT. Bez ograniczeń użycia komercyjnego.
---

# jest – testy jednostkowe JavaScript

## 1. Do czego służy i kiedy sięgać

`jest` (`/danaco/programy/kod/node/bin/jest`, katalog w `PATH`) uruchamia testy z plików `*.test.js`, `*.spec.js` i katalogów `__tests__`. Zawiera asercje (`expect(...).toBe`, `toEqual`, `toHaveBeenCalledTimes`), mocki (`jest.fn`, `jest.mock`, `jest.spyOn`), migawki (`toMatchSnapshot`) i pokrycie kodu bez dodatkowych pakietów. TypeScript wymaga w projekcie `ts-jest` albo `babel-jest` z presetem; bez nich Jest zrozumie tylko zwykły JavaScript.

Kiedy NIE używać: nowy projekt na Vite lub z modułami ES – `vitest` (kompatybilny z API Jesta, szybszy); testy przeglądarkowe – `playwright`; testy Pythona – `pytest`.

## 2. Polecenia i opcje

| Wywołanie | Znaczenie |
|---|---|
| `jest` | wszystkie testy projektu |
| `jest src/suma.test.js` | jeden plik (albo wzorzec ścieżki) |
| `jest -t 'dodaje'` | testy o pasującej nazwie |
| `jest --coverage` | tabela pokrycia (instrukcje, gałęzie, funkcje, linie) |
| `jest --listTests` | lista plików testowych bez uruchamiania |
| `jest --watch` | obserwacja zmian (wymaga git i terminala) |
| `jest --ci`, `--runInBand`, `--maxWorkers=N` | tryb CI, kolejno w jednym procesie, liczba procesów |
| `jest --json --outputFile=wynik.json` | wynik maszynowy |
| `jest --config jest.config.js` | konfiguracja poza `package.json` |

Konfiguracja (`"jest": {"testEnvironment": "node"}` w `package.json` lub `jest.config.js`) wskazuje środowisko (`node`, `jsdom` – ten wymaga pakietu `jest-environment-jsdom` w projekcie), transformacje i wzorce. Pomoc `jest --help` jest po polsku.

## 3. Próby na serwerze

Projekt z `package.json` (`"jest": {"testEnvironment": "node"}`) i plikiem `src/suma.test.js` z dwoma testami (dodawanie oraz `jest.fn` z licznikiem wywołań):

- `jest --version` → `30.5.0`.
- `jest` → „Test Suites: 1 passed, Tests: 2 passed”, czas ok. 0,5 s.
- `jest --listTests` → ścieżka jednego pliku testowego.
- `jest --coverage` → tabela „All files 100 | 100 | 100 | 100” bez instalowania dodatkowych pakietów.

## 4. Pułapki

- Bez pliku konfiguracyjnego Jest szuka testów w całym katalogu projektu (`node_modules` pomija domyślnie); katalogi z wynikami (`dist`, `build`) warto wykluczyć przez `testPathIgnorePatterns`.
- Testy modułów ES wymagają transformacji (babel) albo uruchomienia z `NODE_OPTIONS=--experimental-vm-modules`; sam `"type": "module"` w projekcie nie wystarcza.
- Mocki (`jest.mock`) są podnoszone na początek pliku – zmienne użyte w fabryce muszą mieć nazwę zaczynającą się od `mock`.
- Migawki zapisują się obok testów; zmianę migawek zatwierdza się jawnie (`jest -u`) i tylko po przejrzeniu różnic.
- `--watch` w skryptach i bramkach nie ma sensu – tam używa się `--ci`.
- Wyniki (`coverage/`, pliki JSON) trafiają do katalogu projektu, nie do katalogu domowego konta.
