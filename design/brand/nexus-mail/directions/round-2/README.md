<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- https://github.com/DanacoOfficial | support@danaco-group.pl -->
<!-- -->
<!-- Module:           design/brand/nexus-mail/directions/round-2/README.md -->
<!-- Responsibility:   Documents README.md. -->
<!-- Dependencies:     none -->
<!-- Author:           Danaco Official -->
<!-- Version:          1.0.0, 2026-12-05 -->
<!-- License:          see the LICENSE file or https://www.danaco-group.pl -->
# Znak Nexus Mail: cztery pomysły w gramatyce rodziny Nexus (runda trzecia litery, 2026-10)

Stan: **wybrano pomysł 4 „Wysyłka” w palecie „Głębia” (12.10.2026)**: kierunek `directions/dispatch-depth.json` jest zatwierdzony i aktywny. Pozostałe trzy pomysły i pozostałe palety są odrzucone i zostają jako historia wyboru. Pierwotny stan: propozycja do wyboru przez właściciela.

Poprzedni zestaw (cztery konstrukcje litery m z paletami, usunięty z repozytorium po odrzuceniu) właściciel odrzucił w tych słowach: „żaden, bo odchodzi od tożsamości rodziny Nexus”. Spójne mają być **koncept kształtu linii, jej grubość i pole ochronne**, a różnić się mają **gradient** i **forma pomysłu**: litera m, @ albo symbol bezpośrednio odwołujący się do poczty, ale jako litera lub symbol, tak jak w głównym logo i w logo One.

Ten zestaw zaczyna się od rozbioru geometrii obu znaków rodziny. Rozdział 2 zapisuje ją jako reguły twarde; wszystkie cztery pomysły są narysowane wyłącznie tymi regułami.

![Przegląd](przeglad.png)

## 1. Źródła rozbioru

| Źródło | Co z niego wzięto |
|---|---|
| `repository/nexus/brand/logo/LOGO_CONCEPTS.md`, rozdz. 4 i 9; `sources/generate.py` w tym samym katalogu | geometria znaku Danaco Nexus (koncepcja „Przestrzeń”), pole ochronne, gradient Aurora i blask |
| `repository/nexus-one/docs/adr/0020-logo-danaco-nexus-family.md` | cechy wspólne rodziny „niezmienne we wszystkich kierunkach”; kierunek „Okno” |
| `repository/nexus-one/docs/adr/0042-start-page-and-toolbar-design.md` | decyzja z 1.10.2026: znak „Satelita” na gradiencie Laguna zastępuje „Okno” |
| `repository/nexus-one/docs/adr/0053-webui-visual-pattern.md` | potwierdzenie Lagun i Satelity jako obowiązującego wzorca |
| `packages/nexus-mail-brand/reference/danaco-nexus.json`, `reference/nexus-one.json` | współrzędne obu znaków w siatce 84 × 84 (z nich policzono liczby w rozdz. 2) |

Obowiązującym znakiem Nexus One jest „Satelita” (pierścień z przerwą i punktem w przerwie), a nie „Okno”: ADR-0042 zastąpiła ADR-0020. Rozbiór opiera się na pliku `reference/nexus-one.json`, czyli na Satelicie.

## 2. Gramatyka rodziny: reguły twarde

Liczby w jednostkach (j.) siatki 84 × 84, w której kafel zajmuje całe pole. Dokument rodzica podaje te same wartości w siatce 96 (kafel od 6 do 90).

| Nr | Reguła | Danaco Nexus | Nexus One (Satelita) | Wymóg dla Nexus Mail |
|---|---|---|---|---|
| 1 | Kafel | superelipsa n = 4,6 na całe pole 84 × 84 | ta sama | ta sama, bez zmian |
| 2 | Linia: grubość | 12, stała na całej długości | 12, stała | 12, stała; bez modulacji grubości, wstęg i obrysów |
| 3 | Linia: zakończenia | półkoliste r 6, osie zakończeń na końcach nóg | półkoliste r 6 na obu końcach łuku | półkoliste r 6 na każdym wolnym końcu linii |
| 4 | Linia: łuk | półokrąg o osi R 19 (krawędź zewnętrzna 25, wewnętrzna 13) | pierścień o osi R 19, ta sama oś, przerwa ok. 93° w ćwiartce północno-wschodniej | łuki o osi R 19; tam, gdzie litera wymaga mniejszego łuku, oś R 10 (wewnętrzna 4) jest dolną granicą |
| 5 | Linia: odcinki proste | dwie nogi pionowe na osiach x = 23 i 61, długość 22 od środka łuku do środka zakończenia | brak | tylko odcinki pionowe i ukośne łączone zaokrągleniem r 6; nogi 22 j. tam, gdzie powstają z łuku |
| 6 | Ciągłość | jedna ciągła linia (łuk z dwiema nogami) | jedna ciągła linia (pierścień z przerwą) | jedna linia (może się rozgałęziać, nie może się przecinać z kreską o innej grubości) |
| 7 | Punkt | koło r 6,5 w środku łuku (48; 47 w siatce 96), współśrodkowe z łukiem | koło r 6,5 na osi pierścienia, w środku przerwy | koło r 6,5; jeden na znak; odstęp od linii co najmniej 3,5 j. |
| 8 | Odstęp punkt–linia | 6,5 (równy promieniowi punktu) | 3,5 do zakończeń łuku | od 3,5 do 6,5 |
| 9 | Budżet | jedna linia i jeden punkt | jedna linia i jeden punkt | jedna linia i jeden punkt; punkt może być zastąpiony częścią linii (Łuk i oś) |
| 10 | Wymiar znaku | 50 × 53, 59,5% szerokości kafla | 50 × 50 | do 52 × 57; margines od krawędzi kafla co najmniej 13 |
| 11 | Barwa znaku | biel, pełne krycie | biel | biel, bez cieni, obrysów i półprzezroczystości |
| 12 | Gradient | liniowy 135°, przystanki 0, 38, 72 i 100% (Aurora) | ten sam układ (Laguna) | ten sam układ i kąt; **barwy własne**, nie Aurora ani Laguna |
| 13 | Blask | radialny, środek (25%; 12%) kafla, promień 75%, biel od 30% do 0; tylko od 24 px | ten sam | bez zmian |
| 14 | Wersja jednobarwna | pełny kafel, figura wycięta | to samo | to samo |
| 15 | Pole ochronne | **1/4 boku kafla** (21 j. przy kaflu 84 j.) z każdej strony | to samo | to samo; rozmiary minimalne jak w rodzicu (ekran 24 px, poniżej rysunek 16 px) |
| 16 | Napis | Figtree, małe litery, światło −25/1000 em; *danaco* Medium, *nexus* Bold | *nexus* Medium, *one* Bold | *nexus* Bold, *mail* Medium (jak dotąd) |

Co z rozbioru wynika dla wyboru formy:

- tożsamość rodziny to **linia o jednej grubości z półkolistymi końcami, łuk o osi R 19, punkt r 6,5 i kafel**; barwa gradientu jest jedynym elementem, który ma się różnić;
- znaki rodziny są literami albo symbolami zbudowanymi z jednej linii: n z łuku (Nexus), o z przerwą i satelitą (One);
- żaden z dwóch znaków nie ma modulacji grubości, wypełnień ani drugiej figury, więc pióro, wstęga, matryca i cięcie z poprzedniej rundy łamały regułę grubości linii lub 9.

## 3. Cztery pomysły

Każdy pomysł ma dwie palety (rozdział „Palety (po dwie na pomysł)”). Plansze: `1-koperta/plansza.png`, `2-pierscien/plansza.png`, `3-luk-i-os/plansza.png`, `4-wysylka/plansza.png`.

| Nr | Pomysł | Forma | Odniesienie do poczty |
|---|---|---|---|
| 1 | Koperta | wielkie M: dwa boki i klapka jako jedna linia; punkt pod klapką | koperta narysowana jedną linią; punkt to list w środku |
| 2 | Pierścień | @: pierścień o osi R 19, którego prawa strona schodzi w dół jako ogon; punkt w środku | znak @ (adres); punkt to Twoja AI w środku adresu |
| 3 | Łuk i oś | małe m z jednego łuku Nexusa i trzeciej nogi z jego szczytu; bez punktu | m bez dwóch garbów: ten sam łuk co w Nexusie |
| 4 | Wysyłka | małe m z dwóch łuków o osi R 10; prawa noga skrócona, a punkt stoi tam, gdzie była jej stopa | list wychodzi z litery: poczta jako ruch |

### 3.1 Koperta

- **Konstrukcja**: linia 12 j. z zaokrąglonymi końcami i zgięciami; nogi na osiach x = 23 i 61 (jak nogi Nexusa, więc światło między nimi 26 j.); klapka z wierzchołków nóg do osi w y = 44; punkt r 6,5 na osi, 4,5 j. pod klapką.
- **Zgodność**: reguły 1 do 3, 5 do 9, 11 do 16. Odstępstwo: zgięcie klapki zamiast półokręgu (łuk R 19 nie występuje).
- **Ryzyko**: M z klapką kojarzy się z logo Gmail; wcześniejsza runda odrzuciła takie M jako zbyt bliskie. Odróżniają je kafel, linia o zaokrąglonych zgięciach i punkt. To ryzyko jest do oceny właściciela.

### 3.2 Pierścień

- **Konstrukcja**: pierścień o osi R 19 (wnętrze 13) i noga 22 j. na osi x = 61 jako ogon; punkt w środku pierścienia, 6,5 j. od linii.
- **Zgodność**: pełna (reguły 1 do 16); jedyna zmiana wobec Nexusa to pierścień zamiast łuku, a wobec Nexus One brak przerwy i ogon.
- **Ryzyko**: blisko Nexus One (pierścień z punktem); w małych rozmiarach ogon zlewa się z pierścieniem i znak czyta się jak g.

### 3.3 Łuk i oś

- **Konstrukcja**: łuk Nexusa bez zmian (nogi na x = 23 i 61); trzecia noga na x = 42 od szczytu łuku do poziomu stóp; światła po 7 j. Bez punktu: oś zajmuje jego miejsce.
- **Zgodność**: reguły 1 do 8, 10 do 16; budżet (9) spełniony przez zastąpienie punktu osią.
- **Ryzyko**: wąskie światła w 16 px; podobieństwo do Nexusa (to ten sam łuk).

### 3.4 Wysyłka

- **Konstrukcja**: dwa łuki o osi R 10 na trzech nogach (x = 22, 42, 62), światła po 8 j.; prawa noga kończy się 3,5 j. przed punktem r 6,5 na jej osi.
- **Zgodność**: reguły 1 do 3, 5 do 9, 11 do 16; łuk R 10 zamiast R 19 (dolna granica z reguły 4).
- **Ryzyko**: dwa garby, które właściciel odrzucał jako zwykły układ; w jednym kolorze punkt oddzielony od nogi 3,5 j. wymaga przerwy w wycięciu (sprawdzone: wersja jednobarwna jest czytelna).

## 4. Palety (po dwie na pomysł)

Gradient 135°, przystanki 0, 38, 72, 100% (reguła 12). Palety dobrano tak, aby nie powtarzać układu Aurory (morela, róż, fiolet, błękit) ani Laguny (mięta, turkus, błękit, fiolet): kilka jest jednobarwnych, inne łączą barwy, których rodzina nie ma (czerwień, oliwka, bursztyn). Kontrast bieli znaku wobec przystanków (WCAG 1.4.11 wymaga 3:1 dla elementów graficznych).

| Paleta | Pomysł | Przystanki | Kontrast bieli | Charakter |
|---|---|---|---|---|
| Rubin | Koperta | `#E5352B` `#C2185B` `#8E1B9C` `#4A1C96` | 11,1 do 4,3:1 | czerwień skrzynki pocztowej |
| Zmierzch | Koperta | `#1B2A6B` `#3F2A9B` `#8B2AA0` `#D02A7A` | 13,2 do 4,9:1 | granat przechodzący w róż |
| Las | Pierścień | `#8A9B0F` `#4F9D2D` `#1F8A5A` `#0B6E73` | 6,0 do 3,1:1 | oliwka i szmaragd |
| Jesień | Pierścień | `#C77700` `#D9480F` `#A61E4D` `#5F1B3D` | 12,3 do 3,5:1 | bursztyn i jagoda |
| Kobalt | Łuk i oś | `#4B7BEC` `#3454D1` `#2A3CA6` `#1B2570` | 13,6 do 3,9:1 | jedna barwa, spokój |
| Morwa | Łuk i oś | `#B0398F` `#8A2A8E` `#5B2285` `#2E1A63` | 14,5 do 5,5:1 | jedna barwa, orchidea i indygo |
| Zachód | Wysyłka | `#E86A1C` `#D6402E` `#B02F6A` `#6B2A86` | 9,1 do 3,2:1 | pomarańcz i śliwka |
| Głębia | Wysyłka | `#0F8F8A` `#0C7A7E` `#0A6070` `#08475C` | 10,2 do 4,0:1 | jedna barwa, turkus |

Dla porównania Aurora ma najsłabszy przystanek 2,3:1, Laguna 1,8:1.

## 5. Test rodziny

`rodzina.png`: na górze wspólny rząd (Danaco Nexus, Nexus One i cztery pomysły), niżej dla każdego pomysłu wiersz z rodzicem, Nexus One i kandydatem w 110, 64, 32 i 16 px oraz w szarości.

| Pytanie | Odpowiedź (odczyt agenta z planszy, nie badanie na ludziach) |
|---|---|
| Czy w jednym rzędzie wyglądają jak jedna rodzina? | tak: ta sama grubość linii, te same końce, ten sam kafel i blask; różni je gradient i forma litery |
| Czy w szarości da się je pomylić z rodzicem lub z Nexus One? | Koperta i Wysyłka nie; Łuk i oś jest bliski Nexusowi (ten sam łuk), Pierścień Nexus One (pierścień z punktem), ale ogon i brak przerwy rozdzielają je |
| Czy któryś pomysł łamie regułę 2 lub 9? | nie |

## 6. Testy

| Pomysł | 16 px (arkusz, SSIM) | 32 px (arkusz, SSIM) | Jeden kolor |
|---|---|---|---|
| Koperta | z ubytkami (0,60) | czytelny (0,79) | tak |
| Pierścień | z ubytkami (0,69) | czytelny (0,84) | tak |
| Łuk i oś | z ubytkami (0,64) | czytelny (0,80) | tak |
| Wysyłka | z ubytkami (0,66) | czytelny (0,83) | tak |
| (dla porównania) Adres z `kierunki-2026-10/` | z ubytkami (0,69) | | |

Pomiar dotyczy `znak-jasny.svg` w pierwszej palecie. Nie przygotowano osobnych rysunków dla 16 i 24 px: wszystkie cztery używają tego samego rysunku.

## 7. Decyzje potrzebne od właściciela

1. Który pomysł (lub żaden; wtedy następna runda z wytycznymi) i w której palecie.
2. Czy Koperta może pozostać mimo skojarzenia z Gmailem.
3. Czy Łuk i oś bez punktu spełnia warunek rodziny (oś zastępuje punkt).
4. Po wyborze: wdrożenie do aplikacji i księga znaku. Do tego czasu `directions/active.txt` zostaje bez zmian.

## 8. Zawartość

| Plik/katalog | Rola |
|---|---|
| `przeglad.png` | plansza zbiorcza (cztery pomysły w pierwszej palecie, pod nimi druga paleta) |
| `rodzina.png` | test rodziny z wspólnym rzędem |
| `1-koperta/`, `2-pierscien/`, `3-luk-i-os/`, `4-wysylka/` | `plansza.png` (obie palety, kontrast bieli, testy, zastosowania) i SVG: znak jasny, ciemny, jednobarwny czarny i biały, logo poziome jasne, ciemne i jednobarwne czarne, logo pionowe, `logo-mark.json` |
| `sources/generate.py`, `zrodla/*.json` | generator definicji (znaki rysowane kreską o grubości 12, zakończenia i zgięcia okrągłe) i definicje; palety w polach `gradient` i `gradientB` |

## 9. Odtworzenie

```bash
python3 design/brand/nexus-mail/directions/round-2/sources/generate.py
python3 packages/nexus-mail-brand/scripts/build-directions.py packages/nexus-mail-brand/documentation/kierunki-2026-10-m3 \
  --directions packages/nexus-mail-brand/documentation/kierunki-2026-10-m3/sources --razem \
  --title "Nexus Mail · cztery pomysły w gramatyce rodziny" --tag "pomysł na znak"
```

Plansze i SVG powstały w studiu projektowym (profil grafika) i były oglądane na arkuszu podglądu. Palety `gradient` i `gradientB` nie mają osobnych plików SVG: to ten sam rysunek z innym gradientem, a plansza pokazuje obie.

<!-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved. -->
<!-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl -->
<!-- Support: support@danaco-group.pl -->
