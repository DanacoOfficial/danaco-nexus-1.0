---
status: superseded by ADR-0042 (2026-10-01)
date: 2026-09-29
decision-makers: Nexus One Engineering
supersedes: ADR-0017
---

# ADR-0020. Znak Nexus One w rodzinie Danaco Nexus: kierunek „Brama”

## Kontekst i problem

Właściciel marki polecił opracować nowy logotyp Nexus One spójny z tożsamością logotypu Danaco Nexus.
Znak z ADR-0017 („Ciągła N”, kafel `rect rx=116`, gradient violet → blue, Manrope) nie ma żadnej cechy
znaku rodzica. Źródło normatywne rodzica: `/danaco-nexus/danaco-projects/danaco-nexus-1.0/repositories/nexus/marka/logo/LOGO_CONCEPTS.md`
(rozdz. 4 geometria, 5 logotyp, 8 kolory) i generator `logo/zrodla/generuj.py`.

## Cechy wspólne rodziny (niezmienne we wszystkich kierunkach)

| Cecha | Wartość przejęta z Danaco Nexus |
|---|---|
| Kafel | superelipsa \|x\|ⁿ + \|y\|ⁿ = 42ⁿ, n = 4,6, siatka 84 j. (w plikach ×512/84) |
| Gradient | Aurora 135°: `#FF8A5B` 0, `#F2528F` 0,38, `#7B5CFF` 0,72, `#3BA7FF` 1 |
| Blask | radialny (25%; 12%), r 75%, biel 30% → 0; tylko ≥ 24 px (favicon bez blasku) |
| Figura | biała, jedna grubość 12 j., zakończenia półkoliste r 6 |
| Punkt | r 6,5, współśrodkowy z łukiem; odstęp od łuku = promień punktu |
| Wersje jednobarwne | kafel pełny (biel / `brand.ink`), figura wycięta regułą even-odd |
| Napis | Figtree, małe litery, światło −25/1000 em; marka parasolowa Medium 500 w kolorze drugorzędnym, nazwa produktu Bold 700 w kolorze podstawowym |

W napisie „nexus one” rolę marki parasolowej pełni *nexus* (ekosystem: Account, Cloud, Sync), a nazwy
produktu — *one*; to przeniesienie reguły „danaco (Medium) / nexus (Bold)” o jeden poziom niżej.

## Kierunki

Źródła: `system-projektowy/packages/brand/src/draw.ts` (funkcja `figure`), makiety:
`system-projektowy/docs/design-system/mockups/*.png` (128/64/32/16 px na jasnym i ciemnym tle,
monochrom, karta przeglądarki).

| # | Nazwa | Figura | Koncepcja |
|---|---|---|---|
| 1 | Jedna noga | łuk rodzica z jedną (prawą) nogą | „One” — jedna noga zamiast dwóch |
| 2 | Otwarta orbita | łuk 302° wokół punktu, przerwa od północnego wschodu | sieć wokół użytkownika |
| 3 | Brama | łuk rodzica domknięty podstawą; punkt w środku łuku | okno / brama do sieci; ta sama konstrukcja co rodzic |
| 4 | Pierścień | pełny pierścień z punktem | centrum i zasięg |

## Ocena (1–5; oceny 16 px i monochromu z obejrzenia renderów rsvg-convert)

| Kryterium (waga) | 1 Jedna noga | 2 Otwarta orbita | 3 Brama | 4 Pierścień |
|---|---|---|---|---|
| Rozpoznawalność 16 px (0,30) | 3 — czyta się jak „a” / „9” | 4 — pierścień czytelny, przerwa zanika | 5 — zwarta sylwetka, otwór i punkt widoczne | 4 |
| Monochrom (0,20) | 5 | 5 | 5 | 5 |
| Unikalność wobec Edge / Chrome / Brave / Arc / Opera (0,20) | 4 | 2 — okrąg z przerwą: Opera, ikony „odśwież” | 4 — łuk jak w Arc, ale zamknięty podstawą i z punktem; bliski ikonom „dom” / „kłódka” | 1 — okrąg jak Opera |
| Skalowalność (0,10) | 4 | 5 | 5 | 5 |
| Spójność z Danaco Nexus (0,20) | 5 | 3 — traci nogi rodzica | 5 — łuk, nogi i punkt rodzica bez zmian | 2 |
| **Wynik ważony** | **4,10** | **3,70** | **4,80** | **3,30** |

## Decyzja

Wybrano kierunek 3 „Brama”. Znak różni się od rodzica jednym elementem (podstawa domykająca nogi), więc
w każdym rozmiarze jest odrębny, a jednocześnie należy do tej samej rodziny. Źródła SVG są generowane
z geometrii (`pnpm -C packages/brand build` → `draw.ts` → `src/logo/*` → 119 assetów i nadpisania Chromium);
ręczna edycja SVG jest niedozwolona.

## Konsekwencje

- Dobre: jedna rodzina wizualna z Danaco Nexus (kafel, Aurora, grubość, punkt, krój), odtwarzalna z kodu.
- Dobre: w 16 px sylwetka zwarta; wersje jednobarwne działają przez wycięcie, bez przezroczystości.
- Złe: gradient Aurora nie jest akcentem interfejsu Nexus Design System (violet/blue) — akcent UI pozostaje
  bez zmian, bo biel na Apricot (2,32:1) i Rose (3,29:1) nie spełnia WCAG AA dla tekstu; Aurora jest
  wyłącznie kolorem znaku.
- Złe: sylwetka zbliżona do ogólnych ikon „dom” / „kłódka”; kafel i gradient rozstrzygają rozpoznanie.
