<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/brand-mockups/scenes/signage/README.md -->
<!-- Responsibility:   Opisuje grupę scen signage generatora makiet. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.1.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Sceny grupy oznakowanie

| Pole | Wartość |
|---|---|
| Ścieżka dokumentu | `tools/brand-mockups/scenes/signage/README.md` |
| Klasa dokumentu | Wykaz |
| Wersja | 1.1 |
| Data | 2026-12-05 |
| Status | Obowiązujący |
| Odbiorcy | projektanci identyfikacji wizualnej Danaco Nexus |

## Spis treści

1. Wykaz scen

## 1. Wykaz scen

**Scena** — skrypt `scene.py` uruchamiany w Blenderze, który buduje od zera przedmiot (oznakowanie) z otoczeniem, światłem i kamerą i zapisuje render PNG. Nazwa sceny w poleceniu `mockup` jest nazwą jej katalogu. Opcje, ujęcia i polecenie przykładu zawiera plik `README.md` w katalogu sceny. Gotowe rendery leżą w `design/mockups/brand-applications/signage/`.

| Scena | Skrypt | Przedmiot |
|---|---|---|
| `billboard` | `tools/brand-mockups/scenes/signage/billboard/scene.py` | Billboard 6×3 m na słupie: plakat z arkuszy papieru z widocznymi łączeniami, rama, pomost i naświetlacze; dzień albo wieczór |
| `city-light` | `tools/brand-mockups/scenes/signage/city-light/scene.py` | Citylight (MUPI) na chodniku: gablota 1185×1750 mm w ramie aluminiowej, szyba z odbiciami, podświetlany plakat; tło — rozmyte miasto z HDRI, chodnik płynnie … |
| `poster` | `tools/brand-mockups/scenes/signage/poster/scene.py` | Plakat na ścianie (A3, A2, A1, B2, B1, 50×70): w ramie z szybą (szyba jako warstwa coat, bez osobnej tafli), przyklejony taśmą albo na klipsach; papier lekko … |
| `reception` | `tools/brand-mockups/scenes/signage/reception/scene.py` | Ściana za ladą recepcji w biurze: znak przestrzenny 3D na dystansach (metal szczotkowany, akryl albo drewno) z cieniem na ścianie, lada, rośliny, oświetlenie … |
| `sign` | `tools/brand-mockups/scenes/signage/sign/scene.py` | Szyld na elewacji nad witryną: litery przestrzenne 3D ze znaku SVG/PNG (`mk.logo_3d`) z licem świecącym, halo albo bez podświetlenia, lub kaseton świetlny z … |

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
