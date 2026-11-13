# Znak Nexus Mail: cztery warianty litery m (pierwszy zestaw litery m, 2026-10)

Stan: **odrzucony przez właściciela (zestaw historyczny)**; zatwierdzono później kierunek „Wysyłka” w palecie „Głębia” (`directions/wysylka-glebia.json`). Poniższy opis zostaje jako historia wyboru. Pierwotny stan: propozycja; wybór należał do właściciela (12.10.2026). Obecny znak (dwa łuki Nexusa złączone w m, ADR-0013) pozostaje do przerobienia.

## Polecenie właściciela i jego sens

„Znak oznaczony jako obecny do przerobienia, bo pokazuje złączone dwie litery n i wygląda beznadziejnie; opracować literę m, ale w sposób niebanalny, a ma być spójny technicznie z logo rodziny Nexus; dodatkowo zgodnie ze standardem rodziny Nexus osobna aplikacja ma swój własny gradient kolorów tła, a nie taki sam jak główne logo Nexus.”

Z tego wynikają trzy wymagania, według których oceniono każdy wariant: (1) litera m, której nie da się odczytać jako dwa n; (2) konstrukcja z gramatyki rodziny; (3) własny gradient, inny niż Aurora (Danaco Nexus) i Laguna (Nexus One).

## Przegląd

`przeglad.png`: cztery warianty i, dla porównania, obecny znak: znak na jasnej i ciemnej powierzchni, w jednym kolorze, test 16/24/32 px, ikona aplikacji, logo poziome z napisem „nexus mail”, nazwa gradientu. `rodzina.png`: test dwustronny (Danaco Nexus, Nexus One, wariant, wersja w szarości).

![Przegląd](przeglad.png)

## Gramatyka rodziny, z której wyszły warianty

Wypisana ze znaków Danaco Nexus (`repositories/danaco-nexus-1.0/nexus/marka/logo/LOGO_CONCEPTS.md`, rozdziały od „Geometria sygnetu” do „Wersje barwne i ich zastosowania”) i Nexus One (ADR-0042, ADR-0046; `reference/nexus-one.json`), przed pierwszym szkicem.

| Klasa | Cecha | Warianty |
|---|---|---|
| niezmiennik znaczeniowy | punkt r 6,5 j. („Twoja AI”) w roli, którą daje znakowi sens; konstrukcja „cyrklem” (punkt w środku okręgu garbu albo w styku garbów) | każdy ma punkt, w każdym leży w punkcie wynikającym z konstrukcji |
| niezmiennik formalny | kafel superelipsa n = 4,6 (84 j.), linia o stałej grubości 12 j., zakończenia półkoliste r 6, blask 30% z lewego górnego rogu, gradient 135°, napis Figtree małymi literami (nexus Bold, mail Medium), biały znak | zachowane we wszystkich czterech |
| budżet i abstrakcja | jedna linia i jeden punkt; litera jako skrót, nie dosłownie | trzy warianty mieszczą się w budżecie; **Przegródka** odstępuje (zamknięte sklepienie zamiast linii), zapisano w jej opisie |
| zmienna | glif z idei produktu, własny gradient, nazwa produktu w logotypie | cztery różne idee, cztery różne gradienty |

Napis „nexus mail” składa ten sam generator co dotychczas (`scripts/mark.py`): krzywe Figtree, nexus ciemny, mail Medium w szarości, odstęp 22 j. od kafla.

## Wspólna uwaga o szerokości

Litera m ma trzy nogi, więc przy grubości 12 j. znak zajmuje 62 do 64 j. szerokości (74 do 76% kafla) wobec 50 j. łuku Nexusa (60%). Grubości nie zmniejszono, bo jest niezmiennikiem rodziny; różnica wynika z samej litery.

## Cztery warianty

### 1. Rodzic i dziecko (gradient Lak)

- **Idea**: m z dwóch garbów różnej wielkości. Duży to łuk Nexusa (R 15,5) z punktem w środku okręgu, mały (R 9,5) wyrasta z jego nogi. Poczta rośnie z Twojej przestrzeni Nexus.
- **Dlaczego nie dwa n**: garby są różne, a punkt jest w jednym z nich; m czyta się z różnicy, nie z powtórzenia.
- **Gradient Lak**: `#E8591C`, `#C81E3A`, `#8C1B5E`, `#4A2096`. Barwa lakowej pieczęci na liście: pomarańcz, czerwień, wino, głęboki fiolet. Biel znaku ma kontrast 3,6:1 do 10,8:1.
- **Spójność**: łuk i punkt w środku okręgu jak w Nexusie; odstęp 3 j. punkt–linia; linia 12, zakończenia r 6; kafel, blask, kąt 135° bez zmian.
- **Ryzyko**: wąskie światło małego garbu (7 j.); w 16 i 24 px jest osobny rysunek z szerszym garbem. Punkt w garbie bywa czytany jak oczko.

### 2. Jedna linia (gradient Jagoda)

- **Idea**: m napisane jednym pociągnięciem: wejściowy łuk z lewej zastępuje pierwszą nogę, dwa garby, linia kończy się w punkcie. Wiadomość idzie jednym ruchem i dociera do Ciebie.
- **Dlaczego nie dwa n**: nie ma osadzonych nóg ani powtórzonego łuku; to jedna ciągła linia (przykład poziomu w galerii wzorców: ciągła linia znaku Airbnb).
- **Gradient Jagoda**: `#D3216B`, `#A5208C`, `#7122A6`, `#4B2A9E`. Malina, śliwka, fiolet w jednej ciemnej rodzinie barw, bez brzoskwini i błękitu Aurory. Kontrast bieli 5,0:1 do 9,9:1.
- **Spójność**: budżet „jedna linia i jeden punkt” wykorzystany dosłownie; linia 12, zakończenia r 6, punkt r 6,5 jako koniec linii.
- **Ryzyko**: punkt różni się od końca linii tylko o 0,5 j. (r 6,5 wobec r 6), więc rozpoznaje go położenie na końcu. Z czterech jest najdalej od łuku-drzwi Nexusa.

### 3. Zawias (gradient Szałwia)

- **Idea**: m bez środkowej nogi: dwa garby (R 12,5) opierają się o siebie, a punkt leży w ich styku, tam, gdzie stałaby noga. AI łączy nadawcę z odbiorcą.
- **Dlaczego nie dwa n**: nie ma środkowej nogi, jest wcięcie z punktem; sylwetka ma wcięcie, którego nie ma żaden znak rodziny.
- **Gradient Szałwia**: `#0B7C68`, `#1E9253`, `#4E9B2F`, `#6C9A22`. Jadeit, zieleń, oliwka: spokojny i chłodny, jedyny z zielenią; zieleń znaczy „wysłane”. Kontrast bieli 5,0:1 do 3,2:1.
- **Spójność**: dwa łuki i punkt, bez dodatkowych elementów; punkt w roli konstrukcyjnej jak w Nexusie.
- **Ryzyko**: pierwsze spojrzenie to m z guzkiem; w 16 px punkt zlewa się z garbami.

### 4. Przegródka (gradient Stal)

- **Idea**: m jako pełne sklepienie (półokrąg łuku Nexusa) z dwiema szczelinami, jak skrytki na listy; w prawej leży punkt. Wiadomość leży w przegródce, a przegródka jest Twoja.
- **Dlaczego nie dwa n**: powstaje z jednej bryły i dwóch szczelin zamkniętych półkoliście; nie ma dwóch łuków.
- **Gradient Stal**: `#1E2B4D`, `#2F4C7C`, `#4F78A6`, `#6C93B8`. Granat, stal, błękit w niskim nasyceniu: poważny i ciemny, przeciwieństwo jaskrawych gradientów rodziny. Kontrast bieli 13,9:1 do 3,2:1.
- **Spójność**: półokrąg, nogi 12, szczeliny 12 i 16, punkt r 6,5 na linii stóp z luzem 1,5 j.; zakończenia r 6.
- **Odstępstwo od budżetu rodziny**: sklepienie jest bryłą, nie linią (wymaga zgody właściciela). Ryzyko: największy znak z czterech; część odbiorców widzi grzyb lub arkady.

## Testy

| Wariant | 16 px (arkusz, SSIM) | 32 px (arkusz, SSIM) | Jeden kolor | WCAG: najsłabszy przystanek |
|---|---|---|---|---|
| 1 Rodzic i dziecko | z ubytkami (0,59) | czytelny (0,81) | tak, przerwy rozdzielają garby i punkt | 3,6:1 |
| 2 Jedna linia | z ubytkami (0,66) | czytelny (0,83) | tak | 5,0:1 |
| 3 Zawias | z ubytkami (0,67) | czytelny (0,84) | tak | 3,2:1 |
| 4 Przegródka | z ubytkami (0,64) | czytelny (0,81) | tak, szczeliny i punkt wycięte | 3,2:1 |
| (dla porównania) Adres z zestawu kierunków 2026-10 | z ubytkami (0,69) | | | |

Pomiar arkusza dotyczy pliku `znak-jasny.svg` w 16 i 32 px; w ikonach 16 i 24 px używany jest osobny rysunek (`glyphSmall`), co dotyczy wariantu „Rodzic i dziecko”. Gradienty Aurora (najsłabszy przystanek 2,3:1) i Laguna (1,8:1) mają słabszy kontrast bieli niż każdy z czterech nowych (najsłabszy 3,2:1).

**Odczyt bez nazwy** to odczyt agenta z planszy, nie badanie na ludziach: wszystkie cztery czytają się jako litera m; Rodzic i dziecko bywa czytany jak „m z oczkiem”, Zawias jak „m z guzkiem”, Przegródka jak „m z kropką” lub grzyb. Prawdziwy test rozpoznania wymaga pytania osób niezwiązanych z projektem.

**Test dwustronny** (`rodzina.png`): żaden wariant nie da się pomylić z Danaco Nexus (łuk „n” na Aurorze) ani z Nexus One (pierścień „o” na Lagunie) w kolorze, w 32 px ani w szarości; w szarości odróżnia je sylwetka glifu.

## Odrzucone drogi (z odczytem niepożądanym)

| Droga | Powód |
|---|---|
| dwa jednakowe garby z trzema nogami | to zarzut właściciela: dwa n obok siebie |
| szeroki łuk ze środkowym trzonem | czyta się jak n lub Ω, nie jak m |
| pełne m z kwadratowym dachem (blok z dwiema szczelinami) | banalne m na kaflu |
| m z kropką w prawym górnym rogu (powiadomienie) lub z wcięciem | czyta się jak „mi” |
| kropka obok lub pod nogą (m z kropką po lewej, pod prawą nogą) | czyta się jak „:m” lub „m!” |
| koperta, litera V jako klapka, litera M z dwoma ukośnymi nogami | banały poczty, znak Gmail |

## Decyzje potrzebne od właściciela

1. Który wariant (lub żaden; wtedy następna runda z wytycznymi).
2. Zgoda na gradient własny wybranego wariantu (wspólny przystanek z rodziną jest opcjonalny: Lak i Jagoda kończą się fioletem Nexus One, Szałwia i Stal nie).
3. Dla wariantu „Przegródka”: zgoda na odstępstwo od budżetu rodziny (bryła zamiast linii).
4. Po wyborze: wdrożenie do aplikacji i księga znaku (pole ochronne, rozmiary minimalne, zakazy). Do tego czasu `directions/aktywny.txt` zostaje bez zmian.

## Zawartość

| Plik/katalog | Rola |
|---|---|
| `przeglad.png` | plansza zbiorcza (taki układ jak w `kierunki-2026-10/`) |
| `rodzina.png` | test dwustronny: Danaco Nexus, Nexus One, wariant |
| `1-rodzic-i-dziecko/`, `2-jedna-linia/`, `3-zawias/`, `4-przegrodka/` | `plansza.png`; SVG: znak jasny, ciemny, jednobarwny czarny i biały, logo poziome jasne, ciemne i jednobarwne czarne, logo pionowe; `logo-mark.json` dla komponentu `Logo` |
| `zrodla/*.json` | definicje wariantów (geometria w siatce 84 j., gradient, opis); jedyne źródło prawdy dla plików wyżej |

## Odtworzenie

```bash
python3 packages/brand/scripts/build-directions.py packages/brand/dokumentacja/kierunki-2026-10-m \
  --directions packages/brand/dokumentacja/kierunki-2026-10-m/zrodla \
  --title "Nexus Mail · cztery warianty litery m obok siebie" --tag "wariant litery m"
```

Generator wymaga `rsvg-convert`; katalog roboczy `.robocze` powstaje obok wyników i nie jest przechowywany. Plansze i SVG powstały w studiu projektowym (profil grafika) i były oglądane na arkuszu podglądu.
