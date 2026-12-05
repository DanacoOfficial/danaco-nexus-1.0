<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/mockups/signage/billboard/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# billboard

Billboard 6×3 m na słupie: plakat z arkuszy papieru z widocznymi łączeniami, rama, pomost i naświetlacze; dzień albo wieczór.

## Opcje
`--billboard` (grafika 2:1), `--pora dzien|wieczor`, `--arkusze` (liczba kolumn arkuszy), `--kolor-konstrukcji`, `--rozmycie-tla`; wspólne — README główne.

## Przykład
`mockup billboard --billboard $W/billboard-6x3.png --pora wieczor --ujecie oba -o billboard.png`

## Stan
Render końcowy gotowy. Uwaga techniczna: `mk.zaokraglony_prostopadloscian` przenosi punkt odniesienia do (0,0,0), więc obrót przez `rotation_euler` przesuwa obiekt — scena obraca samą siatkę.

## Czas renderu
28.09.2026, 1600×1067, 160 próbek, Cycles CPU 32 wątki (serwer mocno obciążony): całość 75 s, detal 282 s.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
