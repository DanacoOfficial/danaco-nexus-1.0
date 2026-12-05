<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/mockups/danaco-group-nexus-subpage/README.md -->
<!-- Responsibility:   Opisuje makietę podstrony Danaco Nexus serwisu www.danaco-group.pl. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.1.0 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->

# Podstrona Danaco Nexus serwisu www.danaco-group.pl

| Pole | Wartość |
|---|---|
| Ścieżka dokumentu | `design/mockups/danaco-group-nexus-subpage/README.md` |
| Klasa dokumentu | Specyfikacja |
| Wersja | 1.1 |
| Data | 2026-12-05 |
| Status | Projekt |
| Odbiorcy | Danaco Official, autorzy serwisu www.danaco-group.pl |

## Spis treści

1. Przeznaczenie
2. Parametry
3. Zachowanie
4. Pliki i formaty
5. Polecenia
6. Kryteria odbioru

## 1. Przeznaczenie

Katalog zawiera makietę podstrony produktu Danaco Nexus w serwisie grupy `https://www.danaco-group.pl`:
statyczną stronę `index.html` z obrazami produktu. Strona nie jest opublikowana. Układ, nagłówek i stopka
odpowiadają podstronie `danaco-console.html` serwisu grupy.

**Makieta** — strona pokazująca wygląd i treść podstrony przed publikacją w serwisie.
**Zasoby podglądu** — kopia arkusza stylów, skryptu, logo i kroju serwisu grupy w katalogu `design/mockups/danaco-group-nexus-subpage/assets/`, używana wyłącznie do podglądu makiety.

Wyłączenia: kod serwisu www.danaco-group.pl, serwer nginx serwisu grupy, publikacja podstrony.

## 2. Parametry

| Nazwa | Typ | Wartość w makiecie | Wartość przy publikacji | Skutek zmiany |
|---|---|---|---|---|
| nazwa pliku strony | tekst | `index.html` | `danaco-nexus.html` w katalogu głównym serwisu | adres zgodny z `canonical`, `og:url` i `@id` |
| `<meta name="robots">` | tekst | `noindex,nofollow` | `index,follow,max-image-preview:large` | indeksowanie strony przez wyszukiwarki |
| `og:image` | adres | adres względny pliku `og-danaco-nexus.jpg` | adres bezwzględny `https://www.danaco-group.pl/.../og-danaco-nexus.jpg` | obraz podglądu odnośnika |
| `image` w JSON-LD | adres | `https://www.danaco-group.pl/images/nexus-window-computer.webp` | adres opublikowanego obrazu | obraz w danych strukturalnych |
| pasek `p.demo-banner.nx-proba` | element HTML | obecny | usunięty | komunikat o makiecie |
| ścieżki obrazów | ścieżka | katalog obrazów makiety | katalog obrazów Nexus w serwisie grupy | położenie obrazów w serwisie |

## 3. Zachowanie

| Warunek | Skutek |
|---|---|
| podstrona publikowana w serwisie grupy | zasoby podglądu nie są kopiowane; strona używa arkusza stylów i skryptu serwisu |
| podstrona publikowana w serwisie grupy | odnośnik „Danaco Nexus” jest dodany w menu Portfolio, w menu Danaco Share i w kolumnie „Działalność” stopki na każdej stronie serwisu |
| podstrona publikowana w serwisie grupy | adres podstrony jest dodany do mapy witryny serwisu |
| serwis grupy publikuje węzeł `Organization` z `@id` `https://www.danaco-group.pl/#organization` | JSON-LD podstrony zawiera samo odwołanie `{"@id": ...}` do tego węzła |

Otwarte pytania treści:

- [DO DECYZJI] Liczba zadań naraz w planie Pro: 4 czy 8? Makieta nie podaje liczby przy planie Pro (Osobisty 4, Grupa 8).
- [DO DECYZJI] Identyfikator marki w JSON-LD: `https://danaco-nexus.pl/#marka` czy `https://danaco-nexus.pl/#organizacja`, publikowany przez stronę produktu?
- [DO DECYZJI] Jedno określenie dla limitu równoległej pracy: „zadania w tle” czy „zadania naraz”?
- [DO DECYZJI] Czy makiety z danymi przykładowymi „Dariusz N.” i „Kowalczyk — biuro rachunkowe” pozostają na stronie?
- [DO DECYZJI] Czy sekcja bezpieczeństwa wymienia Argon2 i HTTPS?
- [DO DECYZJI] Czy strona zawiera odnośniki pobrania aplikacji Windows, Android i rozszerzenia przeglądarki?

## 4. Pliki i formaty

| Ścieżka | Konto:grupa | Tryb | Format | Rola |
|---|---|---|---|---|
| `design/mockups/danaco-group-nexus-subpage/index.html` | repozytorium git | 0644 | HTML5, UTF-8 | strona makiety z JSON-LD i stylami klas `nx-*` |
| `design/mockups/danaco-group-nexus-subpage/assets/` | repozytorium git | 0755 | CSS, JS, OTF, WOFF2, PNG | zasoby podglądu |
| `design/mockups/danaco-group-nexus-subpage/images/` | repozytorium git | 0755 | WebP, AVIF, SVG, JPEG | obrazy treści podstrony |

Obrazy w katalogu `design/mockups/danaco-group-nexus-subpage/images/`:

| Pliki | Rodzaj |
|---|---|
| `nexus-window-computer.webp`, `nexus-window-computer.avif`, `plan-window-computer.webp`, `invoice-window-computer.webp` | grafika sklepowa, okno komputera |
| `nexus-phone-welcome.webp`, `card-phone.webp`, `conversation-voice-phone.webp`, `invoice-phone.webp`, `every-step-phone.webp` | grafika sklepowa, telefon |
| `scan-before.webp`, `scan-after.webp`, `photo-before.webp`, `photo-after.webp` | przykład przed i po przetworzeniu |
| `conversation-in-progress.webp`, `drop-files.webp`, `palette-commands.webp`, `module-files.webp`, `module-knowledge.webp`, `module-automations.webp`, `settings-autonomy.webp`, `theme-light.webp`, `conversation-tablet.webp`, `phone-list-conversations.webp`, `phone-menu.webp`, `phone-attachments.webp` | makieta interfejsu aplikacji |
| `website-home-computer.webp`, `website-home-phone.webp`, `portal-tools.webp`, `portal-knowledge.webp`, `portal-documentation.webp`, `portal-pricing-phone.webp` | zrzut publicznej strony danaco-nexus.pl |
| `film-one-day.webp` | okładka filmu |
| `film-nexus-in-work.webp`, `nexus-brand.webp` | okładki nieużyte na stronie |
| `og-danaco-nexus.jpg` | obraz Open Graph 1200×630 px |
| `nexus-logo.svg`, `nexus-logo-dark-background.svg` | logo Nexus na jasnym i ciemnym tle |

## 5. Polecenia

| Polecenie | Kody wyjścia | Skutek |
|---|---|---|
| `python3 -m http.server 8766 --bind 127.0.0.1 --directory design/mockups/danaco-group-nexus-subpage` | 0 po zatrzymaniu, 1 przy zajętym porcie | podgląd makiety pod `http://127.0.0.1:8766/` |

## 6. Kryteria odbioru

| Kryterium | Polecenie kontrolne | Wynik oczekiwany |
|---|---|---|
| poprawny HTML | `vnu design/mockups/danaco-group-nexus-subpage/index.html` | jedyny błąd: kolejność nagłówka `h5` stopki skopiowanej z serwisu grupy |
| dostępność | `axe http://127.0.0.1:8766/` przy działającym podglądzie | 0 naruszeń WCAG 2.2 A i AA |
| brak przewijania w poziomie przy 390 px | pomiar `document.documentElement.scrollWidth` w przeglądarce o szerokości 390 px | `390` |
| komplet obrazów | `ls design/mockups/danaco-group-nexus-subpage/images \| wc -l` | `37` |

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
