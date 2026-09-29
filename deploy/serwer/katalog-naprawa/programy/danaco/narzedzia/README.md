# narzedzia

Narzędzia Danaco do zasobów: jedno wyszukiwanie we wszystkich bibliotekach zasobów oraz ikony Iconify
z lokalnego zbioru, bez internetu.

## Polecenia

- `danaco-zasoby` — Jedno wyszukiwanie we wszystkich bibliotekach zasobów: npm, szablony, bloki, ikony, kroje,
  grafika, 3D, Lottie. Kiedy: szukasz zasobu do projektu (`danaco-zasoby szukaj <słowa>`, `danaco-zasoby statystyki`).
- `danaco-ikona` — Wstawia ikony Iconify z lokalnego zbioru, bez internetu. Kiedy: potrzebna ikona na stronie.

Polecenia uruchamiaj z `/danaco/programy/bin` (są w PATH); nie wołaj plików z tego katalogu wprost.

## Zawartość

- `danaco_zasoby.py` — program polecenia `danaco-zasoby`,
- `danaco-ikona.mjs` — program polecenia `danaco-ikona`.

## Sprawdzenie działania

```bash
danaco-zasoby statystyki >/dev/null 2>&1
danaco-ikona --help >/dev/null 2>&1
```
