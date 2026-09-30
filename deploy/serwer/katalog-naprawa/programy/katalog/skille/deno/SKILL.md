---
name: deno
description: Deno 2.9.7 (silnik V8, TypeScript 6.0) – środowisko JavaScript i TypeScript z modelem uprawnień (--allow-read, --allow-net, --allow-write) i wbudowanymi narzędziami: run, eval, check, fmt, lint, test, bench, compile (samodzielny plik wykonywalny), serve, task, add i install. Importuje pakiety z npm: i jsr: bez package.json. Sięgaj po ten skill, gdy trzeba uruchomić skrypt TypeScript bez konfiguracji, uruchomić mały serwer HTTP, sformatować lub sprawdzić kod projektu Deno albo zbudować jeden plik wykonywalny z TypeScriptu. Projekty Node z package.json obsługuje node i pnpm.
license: Deno – licencja MIT. Bez ograniczeń użycia komercyjnego.
---

# deno – TypeScript z uprawnieniami, bez konfiguracji

## 1. Do czego służy i kiedy sięgać

`deno` (`/danaco/programy/bin/deno`) to pojedyncza binarka: uruchamia `.ts`, `.tsx`, `.js` bez kroku budowy i ma w sobie formatter, linter, runner testów i typechecker. Kod domyślnie nie ma dostępu do plików, sieci ani zmiennych środowiskowych – każdy dostęp trzeba przyznać flagą. Katalog pamięci podręcznej wskazuje zmienna `DENO_DIR` (ustawiona w `/danaco/cache/…`, nie w katalogu domowym konta).

Kiedy NIE używać: projekt z `package.json`, zależnościami natywnymi i skryptami npm – lepszy `node` z `pnpm`; testy komponentów przeglądarkowych – `vitest`.

## 2. Polecenia

| Polecenie | Zastosowanie |
|---|---|
| `deno run PLIK.ts` | uruchomienie skryptu (uprawnienia flagami) |
| `deno eval 'kod'` | jednorazowe wyrażenie |
| `deno check PLIK.ts` | sprawdzenie typów bez uruchamiania |
| `deno fmt`, `deno fmt --check` | formatowanie i sprawdzenie formatu |
| `deno lint` | lint projektu |
| `deno test` | testy (`Deno.test`, asercje z `jsr:@std/assert`) |
| `deno task NAZWA` | zadanie z `deno.json` |
| `deno compile PLIK.ts -o program` | samodzielny plik wykonywalny |
| `deno serve PLIK.ts` | serwer z domyślnym eksportem `fetch` |
| `deno add jsr:@std/assert`, `deno install` | zależności projektu |
| `deno info`, `deno doc`, `deno audit`, `deno outdated` | informacje o pamięci podręcznej, dokumentacja, audyt i przestarzałe pakiety |

Uprawnienia: `--allow-read=KATALOG`, `--allow-write=KATALOG`, `--allow-net=127.0.0.1:8000`, `--allow-env=ZMIENNA`, `--allow-run=polecenie`; `-A` przyznaje wszystko i w pracy z cudzym kodem nie jest używane. Importy: `npm:pakiet`, `jsr:@zakres/pakiet`, adresy `https://…`.

## 3. Próby na serwerze

- `deno --version` → `deno 2.9.7`, V8 15.0, TypeScript 6.0.3; `deno eval 'console.log(6*7)'` → `42`.
- `deno run a.ts` z typowaną tablicą liczb i `map` → `2,4,6`; `deno check a.ts` kończy się bez błędów.
- Odczyt pliku bez uprawnienia: `deno run r.ts` → `NotCapable: Requires read access to "./a.ts", run again with the --allow-read flag`; z `--allow-read=.` skrypt działa (wypisał długość pliku).
- `deno fmt --check a.ts` wskazuje różnice (dopisuje spacje w tablicy) i kończy się kodem różnym od zera; `deno lint a.ts` → „Checked 1 file”.
- `deno test a_test.ts` z `jsr:@std/assert` → „1 passed | 0 failed” (pierwsze uruchomienie pobiera pakiet z rejestru JSR i wymaga sieci; później działa z pamięci).

## 4. Pułapki

- Uprawnienia sprawdzane są w czasie działania; błąd `NotCapable` znaczy brak flagi, nie błąd kodu.
- `deno compile` osadza środowisko wykonawcze, więc plik ma dziesiątki megabajtów; wynik zapisuje się w katalogu projektu.
- `deno upgrade` zmienia binarkę serwera – nie uruchamia się go; wersję zmienia właściciel serwera.
- Serwer (`deno serve`, `Deno.serve`) uruchamia się z `--allow-net=127.0.0.1:PORT` i zatrzymuje po pracy.
- Jednorazowe skrypty i wyniki – w katalogu projektu lub `/danaco/cache/konta/<konto>/tmp`, nie w katalogu domowym.
