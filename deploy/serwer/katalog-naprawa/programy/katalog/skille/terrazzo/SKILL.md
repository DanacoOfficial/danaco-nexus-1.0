---
name: terrazzo
description: >-
  Terrazzo CLI 2.7 na serwerze Danaco: walidacja i lint tokenów projektowych w formacie DTCG (tokens.json –
  kolory, wymiary, aliasy), formatowanie pliku tokenów oraz import zmiennych z Figmy. Użyj, gdy pada: sprawdź
  plik tokens.json, czy alias tokenu prowadzi do istniejącego tokenu, ujednolić format tokenów DTCG, tokeny
  projektowe z Figmy. Build do CSS i Tailwind wymaga w projekcie pliku terrazzo.config i wtyczek @terrazzo/plugin-*,
  których na serwerze nie ma – do generowania CSS z tokenów użyj style-dictionary.
license: Terrazzo – MIT; użycie komercyjne dozwolone.
---

# terrazzo – walidacja tokenów projektowych DTCG

## 1. Co jest na serwerze

Polecenie `terrazzo` (skrót `tz`) w `/danaco/programy/bin` uruchamia pakiet `@terrazzo/cli` z zestawu Node w
`/danaco/programy/grafika/mermaid/program/node_modules/@terrazzo/cli/bin/cli.js`. Wersja: `terrazzo --version`
daje `2.7.1`. Działają polecenia `check` (alias `lint`), `format` (alias `normalize`) i `import`. Polecenie `build`
kończy się komunikatem `No config file found`, bo wymaga pliku konfiguracji z wtyczkami, których tu nie ma.

## 2. Przepisy (sprawdzone)

Plik `tokens.json` w formacie DTCG:

```json
{
  "color": { "$type": "color",
    "iris": { "$value": { "colorSpace": "srgb", "components": [0.294, 0.231, 1] } } },
  "space": { "$type": "dimension", "m": { "$value": "16px" } }
}
```

```bash
terrazzo check tokens.json                  # walidacja i lint; kod 0 przy braku błędów
terrazzo format tokens.json -o tokeny-fmt.json   # przepisanie pliku w ujednoliconej postaci (-o albo --output)
terrazzo import PLIK_FIGMA -o tokeny.json   # zmienne z Figmy (nie sprawdzone: wymaga dostępu do pliku Figma)
```

Próby na serwerze:
- kolory w zapisie tekstowym (`"#4b3bff"`) przechodzą, ale wypisują ostrzeżenie
  `string colors will be deprecated in a future version` i kończą się kodem 0 – docelowo używa się zapisu obiektowego
  z `colorSpace` i `components`;
- alias do nieistniejącego tokenu (`{color.brak}`) daje `parser:init: Could not resolve alias {color.brak}` i kod 1;
- poprawny plik daje `No errors` i kod 0;
- `terrazzo format plik -o wynik.json` zapisuje sformatowany plik.

## 3. Pułapki

- **Opcja wyjścia to `-o` lub `--output`**, a pomoc (`--o [file]`) wprowadza w błąd: `--o` kończy się błędem
  `Unknown option '--o'` i śladem stosu Node.
- **Ostrzeżenia nie są błędami**: kod wyjścia 0 przy ostrzeżeniu; w CI sprawdzaj też treść wyniku albo użyj `--quiet` tylko
  świadomie.
- **`build` bez konfiguracji** nie działa; do generowania CSS z tokenów – `style-dictionary` (osobny skill).
- **Sprawdzanie kolorów** w formie tekstowej jest łagodne – wartość spoza składni koloru (`nie-kolor`) nie jest
  błędem, tylko ostrzeżeniem; poprawność barw kontroluje się osobno.
- Pliki zapisuj w katalogu projektu albo w `$TMPDIR`, nie w `~`.

## 4. Próba polecenia

`terrazzo --version >/dev/null 2>&1` – kod 0.
