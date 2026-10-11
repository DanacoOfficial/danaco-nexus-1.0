# Znak Nexus Mail: kierunki do wyboru

Stan na 2026-10-11: **znak nie jest wybrany**. Ten dokument opisuje pięć kierunków, ich ocenę i wyniki pomiarów. Plansze,
SVG i makiety: `aplikacja/packages/brand/dokumentacja/kierunki-2026-10/`. Decyzja należy do właściciela.

## Rozstrzygnięcie dotychczasowe i jego granice

| Fakt | Źródło |
|---|---|
| Gradient Aurora zatwierdził właściciel tylko dla znaku Danaco Nexus (koncepcja C3) | `repositories/nexus/marka/logo/LOGO_CONCEPTS.md`, rozdz. 2 |
| Paleta Nexus One (Satelita na Lagunie) jest decyzją właściciela z 1.10.2026 | ADR-0046 w nexus-one |
| Znak Nexus Mail (dwa łuki jako m na Aurorze) wybrał agent 29.09.2026, bez zapisu zgody | ADR-0013 |
| Właściciel: Nexus Mail nie ma logotypu | audyt 2026-10-11, ustalenie przekrojowe 10 |
| Cztery kierunki z ADR-0013 to warianty jednego pomysłu | audyt, MK-001 |

## Metoda

Praca poszła ścieżką budowania znaku produktu w rodzinie marek: gramatyka rodziny wypisana ze wszystkich znaków
(Danaco Nexus, Nexus One, dotychczasowy znak Mail), strategia w karcie (założenia, bo wywiadu z właścicielem nie było),
przegląd 72 wzorców (logotypy, ikony aplikacji), kierunki różniące się ideą, test czytelności i test rodziny. Niezależność przebiegów
była symulowana (kolejne przebiegi w jednej sesji, bez podagentów). Karta strategii i lista banałów: `kierunki-2026-10/README.md`.

Z rodziny wynikają dwa pytania, na które każdy kierunek odpowiada inaczej:

1. Czy Nexus Mail ma zostać w gramatyce rodziny (kafel, linia 12 j., zakończenia r 6, punkt r 6,5 j., blask, gradient własny z jednym wspólnym przystankiem)?
2. Czy gradient i łuk Nexusa są potrzebne, żeby produkt był rozpoznawalny jako część Nexusa? Właściciel żąda wprost co najmniej dwóch kierunków bez nich.

## Kierunki

| Nr | Nazwa | Idea | Wobec rodziny | Odczyt bez nazwy |
|---|---|---|---|---|
| 1 | Adres | pierścień, punkt i jeden trzon; a oraz @; Twoja AI w środku adresu | zachowuje kafel, linię, punkt; gradient własny (czerwień, róż, fiolet; przystanek końcowy `#5932FF` wspólny z Nexus One) | a lub @ |
| 2 | Odebrane | łuk obrócony otworem do góry, punkt wpada do środka | zachowuje kafel, linię, punkt; łuk rodzica odwrócony; ten sam gradient własny | u, pobieranie |
| 3 | Gołąb powrotny | gołąb pocztowy wraca do domu; skrzydło jest klapką koperty | poza rodziną formalną; tusz i róż, bez kafla | ptak z klapką |
| 4 | Znaczek | znaczek z przebitym stemplem; kropka jako punkt rodziny | poza rodziną formalną; płaski róż i fiolet, perforowany kwadrat | znaczek |
| 5 | Dwa kafle | dwa kafle Nexusa nachodzą na siebie; część wspólna to wątek | poza rodziną formalną; tylko sylwetka kafla i barwy Iris oraz Rose | dwa nakładające się kafle |

## Pomiary (arkusz podglądu studia)

Pomiar maszynowy znaku jasnego (SSIM względem wzorca w pełnym rozmiarze, tło białe).

| Kierunek | 16 px | 32 px | Jeden kolor (pokrycie) | Uwaga |
|---|---|---|---|---|
| 1 Adres | czytelny z ubytkami, SSIM 0,69 | czytelny, 0,83 | 0,94 | ubytki wynikają z zaokrąglonych narożników kafla w skali 16 px |
| 2 Odebrane | czytelny z ubytkami, 0,69 | czytelny, 0,85 | 0,94 | j.w. |
| 3 Gołąb powrotny | czytelny, 0,75 | czytelny, 0,89 | 0,22 | sylwetka cienka w jednym kolorze; ptak czyta się po konturze |
| 4 Znaczek | czytelny z ubytkami, 0,65 | czytelny, 0,86 | 0,60 | perforacja znika poniżej 24 px |
| 5 Dwa kafle | czytelny, 0,75 | czytelny, 0,90 | 0,71 | w jednym kolorze potrzebna przerwa między kaflami |

Miara jest pomocnicza; podstawą oceny jest obejrzenie planszy (rzędy 16, 32 i 64 px w powiększeniu i w rozmiarze rzeczywistym).

## Test rodziny (plansza `rodzina.png`)

- Kierunek 1 jest odróżnialny od Nexus One (trzon i punkt w środku, nie w przerwie), ale jest blisko pod względem pierścienia z punktem; w szarości trzy znaki rozróżnia się po trzonie.
- Kierunek 2 różni się od znaku macierzystego położeniem punktu i obrotem; w szarości nie da się go pomylić z łukiem rodzica.
- Kierunki 3, 4, 5 nie dzielą ani gradientu, ani łuku; w szarości są od razu odrębne.

## Kryteria zlecenia (F3) i oceny

Pełna ocena każdego kierunku jest na jego planszy (16 px, ikona mobilna, jeden kolor, spójność z Nexusem, odrębność, test sygnetu bez nazwy).
Zestawienie zbiorcze:

| Kierunek | 16 px | Ikona mobilna | Jeden kolor | Spójność z Nexusem | Odrębność |
|---|---|---|---|---|---|
| 1 Adres | z ubytkami | dobra | dobra | wysoka | średnia (Nexus One) |
| 2 Odebrane | z ubytkami | dobra | dobra | wysoka | średnia (łuk rodzica) |
| 3 Gołąb powrotny | czytelny | dobra | dobra | niska (celowo) | wysoka |
| 4 Znaczek | z ubytkami | dobra | średnia | niska | wysoka |
| 5 Dwa kafle | czytelny | dobra | dobra | średnia | niska (ikona kopiowania) |

## Co zostaje po wyborze

Generator (`packages/brand`) buduje komplet zasobów dla dowolnego kierunku; po decyzji wystarczy ustawić `directions/aktywny.txt`.
Do wykonania po wyborze: księga znaku (pole ochronne, rozmiary minimalne, zakazy użycia, rysunek 16 px osobny jeśli kierunek tego wymaga),
nowe ADR zastępujące ADR-0013, wdrożenie plików do `apps/*` (MK-007, MK-008, MK-004…006), komponent `Logo` z wybranym znakiem.
