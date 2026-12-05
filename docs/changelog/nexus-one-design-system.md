<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           docs/changelog/nexus-one-design-system.md -->
<!-- Responsibility:   Documents nexus-one-design-system.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Dziennik zmian

Istotne zmiany systemu projektowego Nexus One według [Keep a Changelog](https://keepachangelog.com/) i [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Zmieniono

- System projektowy objęty kontrolą wydań Nexus One (lint, typy, testy z progiem pokrycia 95%); `typecheck` najpierw buduje tokeny, więc przechodzi w czystym drzewie.
- Dokumenty Markdown w formacie Prettier.

### Naprawiono

- Generator marki czyta i usuwa w `src/logo/directions` tylko pliki `.svg` (wcześniej `README.md` katalogu przerywał wczytanie źródeł i byłby usunięty przy rysowaniu); test tokenów czyta tylko pliki `.json`; pokrycie pomija pliki Markdown.

## [1.0.0] - 2026-09-29

### Dodano

- Tokeny projektowe W3C: paleta OKLCH, typografia, odstępy, promienie, cienie, elewacja, ruch, z-index, nieprzezroczystość.
- Motywy Light, Dark, AMOLED i Midnight z automatyczną kontrolą kontrastu WCAG 2.2 AA.
- Budowa do zmiennych CSS, motywu Tailwind 4, TypeScript i nagłówka C++ dla Chromium.
- System ruchu ograniczony do `transform` i `opacity`, z obsługą ograniczenia ruchu.
- 18 komponentów w Lit i React o identycznym wyglądzie (testy zgodności wizualnej) i kontrolą axe.
- Znak Nexus One (cztery kierunki; kierunek wybrany później zmieniono na „Satelita” na gradiencie „Laguna”) oraz generowane zasoby platform, sklepów i Chromium.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
