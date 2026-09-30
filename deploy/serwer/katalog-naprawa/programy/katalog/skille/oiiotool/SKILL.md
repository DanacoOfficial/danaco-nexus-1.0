---
name: oiiotool
description: >-
  OpenImageIO 2.5 na serwerze Danaco: oiiotool – obróbka obrazów z wiersza poleceń, zwłaszcza HDR i EXR
  (konwersja formatów i głębi bitowej, skalowanie, kadrowanie, kanały, kolor przez OpenColorIO, informacje o
  pliku), maketx – tekstury kafelkowe z mipmapami .tx dla rendererów, ociocheck – kontrola konfiguracji
  OpenColorIO. Użyj, gdy pada: zamień EXR na PNG z poprawnym kolorem, sprawdź kanały i rozmiar pliku EXR, zrób
  teksturę .tx, dodaj kanał alfa do EXR, sprawdź plik config.ocio. Do zdjęć i miniatur na strony – vips;
  do profilów ICC i druku – transicc; do tonowania renderu pbrt – pbrt-imgtool.
license: OpenImageIO – Apache 2.0; OpenColorIO – BSD-3-Clause; użycie komercyjne dozwolone.
---

# oiiotool, maketx, ociocheck – obrazy HDR i kolor

## 1. Kiedy które polecenie

| Zadanie | Polecenie |
|---|---|
| konwersja, skalowanie, kadrowanie, kanały, kolor, informacje o pliku | `oiiotool` |
| tekstura kafelkowa z mipmapami dla rendererów (Blender, pbrt, RenderMan) | `maketx` |
| walidacja konfiguracji kolorów `config.ocio` | `ociocheck` |

Polecenia są w `/danaco/programy/bin` (`oiiotool --version` daje `2.5.19.1`). Kolejność argumentów `oiiotool`
ma znaczenie: operacje stosuje się do obrazu z lewej strony, a wynik zapisuje `-o`.

## 2. Przepisy (sprawdzone)

```bash
# informacje o pliku (rozmiar, kanały, format); -v dodaje szczegóły i poziomy mipmap
oiiotool --info -v render.exr

# EXR liniowy na PNG 8-bit z krzywą sRGB
oiiotool render.exr --colorconvert linear sRGB -d uint8 -o render.png

# skalowanie i kadrowanie (rozmiar x wysokość + przesunięcie)
oiiotool render.exr --resize 128x96 -o mala.exr
oiiotool render.exr --crop 100x100+10+10 -o wycinek.png

# dodanie kanału alfa o wartości 1 (kanały R,G,B oraz A=1)
oiiotool render.exr --ch R,G,B,A=1 -o z-alfa.exr

# tekstura .tx z mipmapami (9 poziomów dla 256x192, wynik jako TIFF kafelkowy)
maketx --filter lanczos3 tekstura.exr -o tekstura.tx

# kontrola konfiguracji kolorów: wbudowana albo własna
ociocheck --iconfig ocio://default
ociocheck --iconfig config.ocio
```

Próba na obrazie 256×192: `--colorconvert linear sRGB` dał PNG uint8, `maketx` – teksturę z poziomami
`256x192 128x96 64x48 32x24 16x12 8x6 4x3 2x1 1x1`, a `ociocheck` na `ocio://default` zakończył się słowami
`Tests complete.` i kodem 0.

## 3. Kolor

Bez własnej konfiguracji działa wbudowana (OpenColorIO 2.5.1). Nazwy `linear` i `sRGB` są jej aliasami; pełne nazwy
przestrzeni pokazuje `maketx --help` przy opcji `--colorconvert` (np. `Linear Rec.709 (sRGB)`,
`sRGB Encoded Rec.709 (sRGB)`, `ACEScg`, `ACES2065-1`). Gdy głębia bitowa wyniku ma się różnić od wejścia,
podaje się ją jawnie opcją `-d` (`uint8`, `uint16`, `half`, `float`).

## 4. Pułapki

- **`--text` nie działa** – `Could not set default font face`, bo na serwerze nie ma domyślnej czcionki;
  napisy na obrazie dodaje się przez `magick` albo `vips`.
- **`-o` na końcu polecenia** – bez niego `oiiotool` niczego nie zapisuje.
- **EXR do wyświetlenia** trzeba przekonwertować kolorem (`--colorconvert linear sRGB`), inaczej PNG wyjdzie ciemny.
- **Format wyniku `maketx` wynika z rozszerzenia**: `.tx` daje kafelkowy TIFF (float), `.exr` – EXR z mipmapami.
- Pliki zapisuj w katalogu projektu albo w `$TMPDIR`, nie w `~`.

## 5. Próby poleceń

`oiiotool --version 2>&1 | grep -q '^2'`, `maketx --help 2>&1 | grep -q OpenImageIO`,
`ociocheck --help 2>&1 | grep -q OpenColorIO` – kod 0.
