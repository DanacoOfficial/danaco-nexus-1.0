# Wzorzec wizualny stron Nexus One: nowa karta

Obowiązuje od 11.10.2026 (ADR-0053). Zastępuje makiety `docs/design/propozycje-2026-10-01/`, których nie ma w repozytorium.

## Cel
Jeden opis wyglądu stron WebUI, wyprowadzony z nowej karty (`chrome://nexus-newtab`), którą właściciel uznał za wzorzec
(ADR-0042). Każda strona poza nową kartą (ustawienia, powitanie, historia, notatki, kolekcje, asystent, Cloud, ostrzeżenie
ochrony) jest zbudowana według tego opisu.

## Kto korzysta
Wykonawca stron WebUI, kontrola wyglądu przed scaleniem, projektant kolejnych widoków.

## Co jest wzorcem
| Element | Zasada | Gdzie w kodzie |
|---|---|---|
| Tło | trzy rozmyte plamy w kolorach „Laguna” (morski, indygo, fiolet), wyłączane przy `prefers-reduced-motion`; ciemne motywy mają je słabsze | `page.css` (`.ambient`) |
| Znak | „Satelita” na gradiencie „Laguna” z krążącym satelitą; obok napis `nexus one` (`nexus` średnią wagą w kolorze przygaszonym, `one` pogrubione) | `brand-mark.ts`, `ui/page-head.ts` |
| Karta | szkło: powierzchnia motywu w 72% przezroczystości, obrys 10% koloru tekstu, rozmycie tła 18 px, promień 18 px, cień z tokenów | `brand.css` (`--nexus-glass*`), `ui/surface.css` |
| Rytm | odstępy 4, 8, 12, 16, 24 px z tokenów; kolumna do 62 rem (ustawienia), 40 rem (powitanie), 34 rem (ostrzeżenie); panele boczne w pełnej szerokości | `pages/*/…css` |
| Typografia | krój systemowy z tokenów; tytuł strony 28 px / 700, tytuł karty 15 px / 600, tekst 14 px, podpis 13 px w kolorze przygaszonym | tokeny `--nx-font-*` |
| Akcja główna | jeden przycisk w kolorze akcentu (`--nx-color-accent-default`, tekst `--nx-color-fg-on-accent`); gradient Laguna zostaje na znaku i tle, nie na przyciskach z tekstem (kontrast) | `nx-button variant="primary"` |
| Wybór jednej wartości | grupa przycisków radiowych pod kapsułą (`segmented`) albo karty z miniaturą (`appearance`, `welcome-kind`) | `ui/segmented.css`, `pages/collections/appearance.css`, `pages/welcome/welcome.css` |
| Stan | kapsuła ze znacznikiem i słowem w kolorach statusu (`pill`) | `ui/pill.css` |
| Lista w panelu | wiersze z kafelkiem (litera strony albo ikona), tytułem, podpisem i działaniami; podświetlenie szkłem po najechaniu i fokusie | `ui/pane.css` |
| Stan pusty | kafelek z ikoną w kolorze akcentu i jedno zdanie; bez ilustracji | `ui/pane.css` (`pane-empty`) |
| Ruch | wejście strony 0,6–0,7 s (`translateY` 12–14 px, krzywa `--nexus-ease-rise`); satelita 14 s; przy `prefers-reduced-motion` bez ruchu | `*.css` |
| Fokus | obrys 2 px w `--nx-color-border-focus`, odstęp 2 px | wszędzie |

## Motywy
Strony pokazują cztery motywy Design Systemu: jasny, ciemny, AMOLED i Północ (Midnight). Jasny i ciemny wynikają ze
schematu systemu (`prefers-color-scheme`); odmiana ciemna jest wyborem w ustawieniach (`getDarkVariant`) i trafia na
stronę jako `data-nx-theme` (`theme.ts`). Do 11.10 strony znały tylko jasny i zwykły ciemny, więc AMOLED i Północ
działały w ramie okna, a nie na stronach.

Kolory tekstu, obrysu, statusu i powierzchni pochodzą wyłącznie z tokenów. Wyjątek to paleta marki „Laguna”
(`brand.css`: `--nexus-laguna-*`), która jest stała w każdym motywie.

## Czego unikać
- gradientów na przyciskach i kartach (kontrast tekstu, przypadkowy kolor);
- emoji i ikon w kafelkach zamiast rysunku liniowego z `ui/icons.ts`;
- kart o jednakowej wadze w siatce „ikona, tytuł, zdanie”: strona ma jeden element główny (pole rozmowy, plan, decyzja);
- obrysów w kolorze powierzchni (w AMOLED znikają): obrys szkła liczy się od koloru tekstu.

## Zrzuty
`docs/design/zrzuty-2026-10/<strona>-<motyw>-<język>.png`: strony `newtab`, `welcome`, `settings`, `history`, `notes`,
`collections`, `assistant`, `cloud`, `protection-warning`; motywy `light`, `dark`, `amoled`, `midnight`; języki `pl`, `en`.
Zrzuty powstają z serwera podglądu (`przegladarka/webui/podglad`, README tam), z danymi pokazowymi i usługami
podstawionymi w `fetch`. Nie są zrzutami zbudowanej przeglądarki: układ okna (ramę, pasek modułów) pokazuje dopiero
przebieg w Chromium.

## Sprzątanie
Zrzuty odtwarza się po każdej zmianie wyglądu strony; stare nie zostają obok nowych.
