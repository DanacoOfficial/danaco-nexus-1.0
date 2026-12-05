<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           tools/brand-mockups/scenes/signage/sign/README.md -->
<!-- Responsibility:   Opisuje scenę sign generatora makiet. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.1.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Scena sign

Szyld na elewacji nad witryną: litery przestrzenne 3D ze znaku SVG/PNG (`mk.logo_3d`) z licem świecącym, halo albo bez podświetlenia, lub kaseton świetlny z grafiką; pora dzień albo zmierzch.

## Opcje
`--znak`, `--kaseton`, `--pora dzien|zmierzch`, `--podswietlenie lico|halo|brak`, `--kolor-liter`, `--kolor-bokow`, `--kolor-swiatla`, `--elewacja beton|tynk|cegla|plyty|okladzina`, `--szer-znaku`, `--grubosc-liter`, `--wys-kasetonu`, `--rozmycie-tla`; wspólne — README główne.

## Przykład
`mockup sign --znak tools/brand-mockups/examples/inputs/logo-horizontal-mono-white.svg --pora zmierzch --podswietlenie lico --ujecie oba -o sign.png`

## Stan
Render końcowy gotowy. Znana usterka: przy porze zmierzch na ścianie na lewo od symbolu jaśniejsza plama od oświetlenia HDRI (przyczyna nieustalona). Skrypt zmieniony po renderze końcowym (satynowe boki liter, tylna warstwa muru) — sprawdzone tylko w podglądzie.

## Czas renderu
Pomiar: 1600×1067, 160 próbek, Cycles CPU 32 wątki (serwer mocno obciążony): całość 348 s, detal 191 s.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
