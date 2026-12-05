<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/brand-mockups/scenes/merchandise/README.md -->
<!-- Responsibility:   Opisuje grupę scen merchandise generatora makiet. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.1.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Sceny grupy gadżety firmowe

| Pole | Wartość |
|---|---|
| Ścieżka dokumentu | `tools/brand-mockups/scenes/merchandise/README.md` |
| Klasa dokumentu | Wykaz |
| Wersja | 1.1 |
| Data | 2026-12-05 |
| Status | Obowiązujący |
| Odbiorcy | projektanci identyfikacji wizualnej Danaco Nexus |

## Spis treści

1. Wykaz scen

## 1. Wykaz scen

**Scena** — skrypt `scene.py` uruchamiany w Blenderze, który buduje od zera przedmiot (gadżety firmowe) z otoczeniem, światłem i kamerą i zapisuje render PNG. Nazwa sceny w poleceniu `mockup` jest nazwą jej katalogu. Opcje, ujęcia i polecenie przykładu zawiera plik `README.md` w katalogu sceny. Gotowe rendery leżą w `design/mockups/brand-applications/merchandise/`.

| Scena | Skrypt | Przedmiot |
|---|---|---|
| `badge` | `tools/brand-mockups/scenes/merchandise/badge/scene.py` | Identyfikator na smyczy ułożony na blacie: karta PVC 54×86 mm (CR80, grubość 0,76 mm, zaokrąglone rogi, rdzeń widoczny na krawędzi, satynowy połysk) z wyciętym … |
| `devices` | `tools/brand-mockups/scenes/merchandise/devices/scene.py` | Laptop 14" (16:10) i telefon na biurku: aluminiowe obudowy z zaokrągleniami i piaskowaną fakturą, klawiatura w czarnej studni, gładzik, zawias, klapa otwarta … |
| `sticker` | `tools/brand-mockups/scenes/merchandise/sticker/scene.py` | Naklejki winylowe wycięte po obrysie znaku (die-cut): obrys z kanału alfa `--logo` poszerzony o `--margines` mm (odległość euklidesowa, zaokrąglone narożniki), … |
| `t-shirt` | `tools/brand-mockups/scenes/merchandise/t-shirt/scene.py` | Koszulka (t-shirt, rozmiar M: 52 cm w klatce, 72 cm długości) ułożona płasko na blacie (flat lay) |

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
