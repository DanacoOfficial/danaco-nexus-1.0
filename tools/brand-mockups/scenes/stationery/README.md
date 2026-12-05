<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/brand-mockups/scenes/stationery/README.md -->
<!-- Responsibility:   Opisuje grupę scen stationery generatora makiet. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.1.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Sceny grupy materiały biurowe

| Pole | Wartość |
|---|---|
| Ścieżka dokumentu | `tools/brand-mockups/scenes/stationery/README.md` |
| Klasa dokumentu | Wykaz |
| Wersja | 1.1 |
| Data | 2026-12-05 |
| Status | Obowiązujący |
| Odbiorcy | projektanci identyfikacji wizualnej Danaco Nexus |

## Spis treści

1. Wykaz scen

## 1. Wykaz scen

**Scena** — skrypt `scene.py` uruchamiany w Blenderze, który buduje od zera przedmiot (materiały biurowe) z otoczeniem, światłem i kamerą i zapisuje render PNG. Nazwa sceny w poleceniu `mockup` jest nazwą jej katalogu. Opcje, ujęcia i polecenie przykładu zawiera plik `README.md` w katalogu sceny. Gotowe rendery leżą w `design/mockups/brand-applications/stationery/`.

| Scena | Skrypt | Przedmiot |
|---|---|---|
| `business-card` | `tools/brand-mockups/scenes/stationery/business-card/scene.py` | Wizytówka 85×55 mm na blacie: karta przodem na wierzchu, karta tyłem obok i stosik siedmiu kart z widoczną grubością papieru |
| `envelope-dl` | `tools/brand-mockups/scenes/stationery/envelope-dl/scene.py` | Koperta DL 110×220 mm z papieru 120 g: pierwsza leży przodem (adres, znak nadawcy), druga tyłem z otwartą klapką trójkątną (albo prostą) i zadrukowanym wnętrzem |
| `folder` | `tools/brand-mockups/scenes/stationery/folder/scene.py` | Teczka ofertowa A4 220×310 mm z kartonu 350 g (0,5 mm) z grzbietem 4 mm: zamknięta teczka okładką do góry i obok druga, otwarta (lewa strona uniesiona o 18°), … |
| `letterhead` | `tools/brand-mockups/scenes/stationery/letterhead/scene.py` | Papier firmowy A4 na biurku: arkusz z listem leży na drugim arkuszu, prawy dolny róg lekko uniesiony, papier delikatnie faluje |
| `notepad` | `tools/brand-mockups/scenes/stationery/notepad/scene.py` | Notes A5 w twardej oprawie (okładka 152×214 mm, tektura 2,4 mm, blok 146×208×11 mm) z zaokrąglonymi rogami, pionową gumką zamykającą z połyskiem i splotem, … |
| `stamp` | `tools/brand-mockups/scenes/stationery/stamp/scene.py` | Pieczątka stojąca na dokumencie obok swojego odcisku |

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
