<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/mockups/stationery/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Mockupy – grupa PAPIER (archiwum, 28.09.2026)

Sceny Blendera 5.2 (Cycles CPU) dla biblioteki `mockup`. Każda scena to `<scena>/scena.py` (importuje `wspolne/mk.py` z biblioteki, której tu nie ma) plus `README.md` z opcjami, poleceniem przykładu, ujęciami i czasami. Plików .blend nie było: sceny powstają ze skryptu przy każdym renderze. Tekstury i HDRI pochodzą z zasobów serwera (Poly Haven, CC0) i nie są kopiowane.

Końcowe podglądy (1600×1067, 160 próbek) są w `podglady/`.

| Scena | Stan | Czas całość / detal |
|---|---|---|
| koperta-dl | gotowa: koperta DL przodem i tyłem z otwartą klapką, wzór wnętrza, klapka trójkątna/prosta | 194 / 163 s |
| teczka | gotowa: teczka A4 zamknięta i otwarta, kieszeń z dokumentem i wizytówką, folia z maski, softtouch | 107 / 139 s |
| notes | gotowa: stos dwóch notesów A5, gumka, zakładka, tłoczenie wklęsłe | 108 / 141 s |
| pieczatka | gotowa: pieczątka drewniana/akrylowa, odcisk z nierównym tuszem | 197 / 276 s |

Czasy zmierzono na współdzielonym serwerze (load ~30). Znane ograniczenia każdej sceny opisuje jej README. Wersje `scena.py` w tym archiwum są najnowsze: po ostatnim renderze zmieniły się tylko docstring koperty i usunięta opcja `--tyl` teczki.

Wpisów w `$DANACO_NEXUS_1_PROGRAMS_DIR` ani w rejestrze nie było.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
