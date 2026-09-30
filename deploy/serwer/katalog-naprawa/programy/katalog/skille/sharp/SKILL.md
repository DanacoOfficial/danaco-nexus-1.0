---
name: sharp
description: >-
  sharp-cli 6.1 (biblioteka sharp, libvips) na serwerze Danaco: szybka konwersja i obróbka obrazów z wiersza
  poleceń – zmiana rozmiaru, kadrowanie, obrót, wyostrzanie, nakładanie obrazów (composite), skala szarości,
  wiele plików naraz albo stdin i stdout; JPEG, PNG, WebP, AVIF, HEIF, GIF, TIFF. Użyj, gdy pada: zmniejsz
  zdjęcia do WebP na stronę, miniatury kwadratowe z kadrowaniem, seria obrazów do AVIF, obróbka w skrypcie
  Node. Do zaawansowanych kolejek i metadanych – vips i exiftool; do obrazów HDR – oiiotool; do jednego
  najmniejszego pliku AVIF – avifenc.
license: sharp – Apache 2.0; libvips – LGPL 2.1 lub nowsza; użycie komercyjne dozwolone.
---

# sharp – obróbka obrazów w wierszu poleceń

## 1. Co jest na serwerze

Polecenie `sharp` (w `/danaco/programy/bin`, program w środowisku Node pod `/danaco/programy/kod/node/bin`).
Wersja: `sharp --version` daje `6.1.0`. Wejście: JPEG, PNG, WebP, AVIF, HEIF, GIF, TIFF, SVG. Wyjście: `avif`, `gif`,
`heif`, `jpeg`, `png`, `tiff`, `webp`. Lista poleceń i opcji: `sharp --help`.

## 2. Przepisy (sprawdzone)

```bash
# seria zdjęć do WebP, szerokość 1600 px; {name} w szablonie to nazwa pliku wejściowego bez rozszerzenia
sharp -i 'zdjecia/*.jpg' -o 'web/{name}.webp' -f webp -q 80 resize 1600

# kwadratowa miniatura z kadrowaniem do środka
sharp -i zdjecie.jpg -o miniatura.png resize 100 100 --fit cover

# dwa pliki naraz do AVIF, szerokość 64 px
sharp -i 'a.jpg' 'b.png' -o 'multi/{name}.avif' -f avif resize 64

# skala szarości; obrót o 90 stopni
sharp -i zdjecie.jpg -o szare.jpg greyscale
sharp -i zdjecie.jpg -o obrocone.jpg rotate 90

# kilka poleceń w jednym wywołaniu oddziela się „--”
sharp -i zdjecie.jpg -o wycinek.jpg -q 70 resize 300 -- extract 10 10 100 100

# potok: stdin na stdout
sharp -f webp resize 8 < ikona.png > ikona.webp
```

Próba: JPEG 400×300 przeszedł na WebP 200×150 (3,9 kB), miniatura `--fit cover` miała 100×100, `rotate 90` zamieniło
wymiary na 300×400, a dwa pliki weszły do katalogu `multi/` jako `a.avif` i `b.avif`.
Opcje `--print` (metadane JSON) i `-n` (bez zapisu) trzeba łączyć z `-o`; bez `-o` polecenie kończy się komunikatem `Założenia nie zostały spełnione: input -> output`.

## 3. Pułapki

- **Kilka poleceń po sobie** (`resize 300 extract …`) bez `--` kończy się komunikatem `Specify --help for available options`.
  Między poleceniami stawia się `--`.
- **`-o` to szablon albo katalog**, a nie tylko nazwa pliku; przy wielu wejściach używaj `{name}`, inaczej pliki
  nadpiszą się nawzajem.
- **Skalowanie z jednym argumentem** (`resize 1600`) zachowuje proporcje; z dwoma i `--fit cover` kadruje.
- **Obrót EXIF**: zdjęcia z telefonu wymagają `--autoOrient`, inaczej wyjdą obrócone.
- **Jakość**: `-q` dotyczy formatów stratnych (JPEG, WebP, AVIF); dla PNG służy `-c` (poziom kompresji zlib).
- **Rozmiar wejścia** ogranicza `--limitInputPixels` (domyślnie ok. 268 mln pikseli).
- Pliki zapisuj w katalogu projektu albo w `$TMPDIR`, nie w `~`.

## 4. Próba polecenia

Próba z rejestru: `sharp -f webp resize 8 < ilustracja.png | grep -c WEBP` (kod 0). Sama pomoc: `sharp --help`.
